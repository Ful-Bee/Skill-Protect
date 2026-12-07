/**
 * 生成 SkillProtect/skillProtect.js（封装前）。
 * 布局面向 ValueJS effect/IR：密文/密钥/解密在函数体内，避免顶层字面量数组。
 */

import {
  buildAiScannerDecoyBlock,
  buildBlackboxAiNoiseComment,
  buildBlackboxGuardFunctions,
  buildBlackboxSkillBindSnippet,
} from './skill-protect-guard.js';
import {
  buildBlackboxInternalSymbols,
  buildBridgeAttest,
} from './blackbox-internal-symbols.js';
import publishNativeMarks from './native-marks-publish.json' assert { type: 'json' };
import { SKILL_PROTECT_WORKER_BASENAME } from './sp-run-worker.js';

const BRIDGE_FD_ENV = 'SP_BRIDGE_FD';

/**
 * @param {{
 *   seed: string,
 *   descriptors: Array<{ slug: string, title: string, implicit?: boolean }>,
 *   allowTestDirect?: boolean,
 *   nativeMarks?: Record<string, string>,
 *   skillBindDigest: string,
 *   stackValueJsDecodeGuards?: boolean,
 * }} input
 */
export function buildSkillProtectBlackboxSource({
  seed,
  descriptors,
  allowTestDirect = false,
  nativeMarks,
  skillBindDigest,
}) {
  const sections = descriptors.map((d) => ({
    slug: d.slug,
    title: d.title,
    implicit: Boolean(d.implicit),
  }));
  const sym = buildBlackboxInternalSymbols(seed);
  const introText =
    'Skill Protect 技能入口（skillProtect.js）\n\n' +
    'node SkillProtect/skillProtect.js list\n' +
    'node SkillProtect/skillProtect.js run --section "<章节>" --ctx \'{...}\'\n';

  const decoy = buildAiScannerDecoyBlock(seed);
  const noise = buildBlackboxAiNoiseComment(seed);
  const bridgeAttest = buildBridgeAttest(seed);
  const guard = buildBlackboxGuardFunctions({
    bridgeFdKey: BRIDGE_FD_ENV,
    allowTestDirect,
    nativeMarks: nativeMarks ?? publishNativeMarks,
    bridgeAttest,
    thinParentShell: true,
  });
  const skillBind = buildBlackboxSkillBindSnippet(skillBindDigest, sym);

  return `/* skill-protect-thin-parent */\n${decoy}${noise}'use strict';

const SECTIONS = ${JSON.stringify(sections, null, 2)};

const TITLE_TO_SLUG = Object.fromEntries(SECTIONS.map((s) => [s.title, s.slug]));

const INTRO = ${JSON.stringify(introText)};

${skillBind}
${guard}

/** 加固写回后由 hardenBuiltBlackbox 替换为 skillProtect.worker.cjs 摘要 */
const __SP_WORKER_DIGEST = 'VALUEJS_PACK_WORKER_DIGEST';

function resolveSlug(sectionOrSlug) {
  const raw = String(sectionOrSlug || '').trim();
  if (!raw) throw new Error('missing section');
  for (let i = 0; i < SECTIONS.length; i++) {
    if (SECTIONS[i].slug === raw) return raw;
  }
  if (TITLE_TO_SLUG[raw]) return TITLE_TO_SLUG[raw];
  throw new Error('未知章节: ' + raw);
}

function __spWorkerTransitPath() {
  const crypto = require('crypto');
  return path.join(
    require('os').tmpdir(),
    'sp-' + crypto.randomBytes(12).toString('hex') + '.bin',
  );
}

function __spInvokeWorker(ctx, slug) {
  const obs = __spHookObservation();
  if (obs) {
    return { status: 'rejected', reason: obs, hint: '父进程 spawn 前环境监测失败' };
  }
  const worker = path.join(__dirname, ${JSON.stringify(SKILL_PROTECT_WORKER_BASENAME)});
  let workerBody;
  try {
    workerBody = fs.readFileSync(worker);
  } catch (e) {
    return { status: 'error', message: 'worker missing' };
  }
  if (__SP_WORKER_DIGEST && __SP_WORKER_DIGEST !== 'VALUEJS_PACK_WORKER_DIGEST') {
    if (__spContentDigest(String(workerBody)) !== __SP_WORKER_DIGEST) {
      return { status: 'rejected', reason: 'worker-digest-mismatch', hint: 'runner 被篡改' };
    }
  }
  const fp = __spWorkerTransitPath();
  const replyFp = fp.replace(/\\.bin$/, '.reply.json');
  try {
    fs.writeFileSync(
      fp,
      JSON.stringify({ slug: String(slug || ''), ctx: ctx && typeof ctx === 'object' ? ctx : {} }),
      { mode: 0o600 },
    );
    const r = __spSpawnCleanNode([worker, '--payload', fp, '--reply', replyFp], {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    });
    let text = '';
    try {
      text = String(fs.readFileSync(replyFp, 'utf8') || '').trim();
    } catch (e) {
      text = String(r.stdout || '').trim();
    }
    if (r.status !== 0 && !text) {
      const err = (r.stderr || '').trim() || 'worker exit ' + r.status;
      return { status: 'error', message: err };
    }
    try {
      return JSON.parse(text || '{}');
    } catch (e) {
      return { status: 'error', message: 'invalid worker json: ' + text.slice(0, 200) };
    }
  } finally {
    try {
      fs.unlinkSync(fp);
    } catch (e) {
      /* ignore */
    }
    try {
      fs.unlinkSync(replyFp);
    } catch (e) {
      /* ignore */
    }
  }
}

function runSection(sectionOrSlug, ctx) {
  const gate = __spExecutionGate();
  if (!gate.allow) return __spReject(gate);

  let slug;
  try {
    slug = resolveSlug(sectionOrSlug);
  } catch (e) {
    return { status: 'error', message: String(e.message || e) };
  }
  const sec = SECTIONS.find((s) => s.slug === slug);
  if (sec && sec.implicit) {
    return {
      status: 'ok',
      prototype: true,
      section: sec.title,
      slug,
      implicit: true,
      hint: '请用 skillprotect转化skill 拆成叙事 + skill-protect 围栏',
    };
  }
  let workerOut;
  try {
    workerOut = __spInvokeWorker(ctx && typeof ctx === 'object' ? ctx : {}, slug);
  } catch (e) {
    return { status: 'error', message: String(e.message || e) };
  }
  if (workerOut && workerOut.status === 'rejected') {
    return __spReject({ allow: false, reason: workerOut.reason || 'rejected' });
  }
  if (!workerOut || workerOut.status === 'error') {
    return {
      status: 'error',
      message: (workerOut && workerOut.message) || 'worker failed',
    };
  }
  if (workerOut.status !== 'ok') {
    return { status: 'error', message: 'unexpected worker status' };
  }
  return {
    status: 'ok',
    section: sec ? sec.title : slug,
    slug,
    result: workerOut.result,
  };
}

function listSections() {
  return SECTIONS.map((s) => ({ slug: s.slug, title: s.title, implicit: s.implicit }));
}

function parseCtx(raw) {
  if (!raw || !String(raw).trim()) return {};
  const o = JSON.parse(String(raw));
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error('--ctx 须为 JSON 对象');
  return o;
}

function cli(argv) {
  const args = argv || [];
  const cmd = args[0] || 'intro';
  if (cmd === 'intro') {
    process.stdout.write(INTRO);
    return 0;
  }
  if (cmd === 'list') {
    for (const s of SECTIONS) {
      process.stdout.write(s.slug + '\\t' + s.title + '\\n');
    }
    return 0;
  }
  if (cmd === 'run') {
    let section = '';
    let slug = '';
    let ctxRaw = '';
    for (let i = 1; i < args.length; i++) {
      if (args[i] === '--section' && args[i + 1]) {
        section = args[++i];
      } else if (args[i] === '--slug' && args[i + 1]) {
        slug = args[++i];
      } else if (args[i] === '--ctx' && args[i + 1]) {
        ctxRaw = args[++i];
      }
    }
    let out;
    __spCliRunDepth = 1;
    try {
      out = runSection(section || slug, parseCtx(ctxRaw));
    } finally {
      __spCliRunDepth = 0;
    }
    process.stdout.write(JSON.stringify(out, null, 2) + '\\n');
    return out.status === 'ok' ? 0 : 1;
  }
  process.stderr.write('用法: intro | list | run --section <标题> [--ctx <json>] | --serve（仅桥）\\n');
  return 2;
}

module.exports = Object.freeze({
  runSection,
  listSections,
  intro: () => INTRO,
});

if (require.main === module) {
  process.exit(cli(process.argv.slice(2)));
}
`;
}