/**
 * 父进程经 binding spawn 拉起的子 runner：解密 + python3（仅 PATH，不继承 NODE_OPTIONS）。
 */

import {
  buildBlackboxDecodeSnippet,
  buildBlackboxGuardFunctions,
  buildDecodeCanaryFromSeed,
  buildBlackboxKeyMaterial,
  buildBlackboxSkillBindSnippet,
  buildBlackboxPayloadEmbeddedSnippet,
} from './skill-protect-guard.js';
import { buildBlackboxInternalSymbols } from './blackbox-internal-symbols.js';
import publishNativeMarks from './native-marks-publish.json' assert { type: 'json' };
import { buildPythonTrustedRuntimeSnippet } from './python-trusted-exe-snippets.js';

export const SKILL_PROTECT_WORKER_BASENAME = 'skillProtect.worker.cjs';
export const SKILL_PROTECT_RUN_WORKER = `SkillProtect/${SKILL_PROTECT_WORKER_BASENAME}`;

/**
 * @param {{
 *   seed: string,
 *   skillBindDigest: string,
 *   nativeMarks?: Record<string, string>,
 *   allowTestDirect?: boolean,
 *   pythonPin?: { exe: string, size: number, headDigest: string } | null,
 *   stackValueJsDecodeGuards?: boolean,
 *   packageSecret: string,
 *   embeddedSidecarBase64: string,
 * }} input
 */
export function buildSpRunWorkerSource({
  seed,
  skillBindDigest,
  packageSecret,
  embeddedSidecarBase64,
  nativeMarks,
  allowTestDirect = false,
  pythonPin = null,
  stackValueJsDecodeGuards = true,
}) {
  if (!embeddedSidecarBase64) {
    throw new Error('buildSpRunWorkerSource: embeddedSidecarBase64 required');
  }
  const sym = buildBlackboxInternalSymbols(seed);
  const decodeGuards = stackValueJsDecodeGuards === true;
  const decryptBufName = `${sym.decryptPayload}Buf`;
  const payloadSidecar = buildBlackboxPayloadEmbeddedSnippet(
    sym,
    embeddedSidecarBase64,
    packageSecret,
    seed,
    skillBindDigest,
  );
  const payloadGet = sym.payloadGet;
  const pyRunStub = [
    'import json,sys',
    'with open(sys.argv[1],"r",encoding="utf-8") as _cf:',
    '    ctx=json.load(_cf)',
    'with open(sys.argv[2],"r",encoding="utf-8") as _sf:',
    '    src=_sf.read()',
    'ns={}',
    'exec(compile(src,"<sp>","exec"),ns,ns)',
    'print(json.dumps(ns["apply"](ctx),ensure_ascii=False))',
    '',
  ].join('\n');

  const guard = buildBlackboxGuardFunctions({
    bridgeFdKey: 'SP_BRIDGE_FD',
    allowTestDirect,
    nativeMarks: nativeMarks ?? publishNativeMarks,
    bridgeAttest: '',
    stackValueJsDecodeGuards: decodeGuards,
    decodeCanaries: decodeGuards ? buildDecodeCanaryFromSeed(seed) : undefined,
  });
  const skillBind = buildBlackboxSkillBindSnippet(skillBindDigest, sym);
  const keyMat = buildBlackboxKeyMaterial(seed, sym, packageSecret);
  const decodeFn = buildBlackboxDecodeSnippet(sym, seed, skillBindDigest, packageSecret);
  const pythonTrusted = buildPythonTrustedRuntimeSnippet(pythonPin);

  return `'use strict';

const __SP_PY_RUN_STUB = ${JSON.stringify(pyRunStub)};

${skillBind}
${payloadSidecar}
${keyMat}
${guard}
${decodeFn}
${pythonTrusted}

function __spWorkerTmp(suffix) {
  const crypto = require('crypto');
  const os = require('os');
  const path = require('path');
  return path.join(os.tmpdir(), 'sp-' + crypto.randomBytes(12).toString('hex') + suffix);
}

function runPythonApplyFromBuf(pyBuf, ctx) {
  const pre = __spWorkerEnvProbe();
  if (pre) return { status: 'rejected', reason: pre, hint: 'worker 不允许 preload' };
  const obs = __spHookObservation();
  if (obs) {
    return { status: 'rejected', reason: obs, hint: 'worker 环境监测失败' };
  }
  const pyExe = __spResolveTrustedPython();
  if (!pyExe) {
    return { status: 'rejected', reason: 'observed-hooks:python-path', hint: 'python 路径不可信' };
  }
  const ctxFp = __spWorkerTmp('.ctx.json');
  const srcFp = __spWorkerTmp('.py');
  try {
    fs.writeFileSync(ctxFp, JSON.stringify(ctx || {}), { mode: 0o600, encoding: 'utf8' });
    fs.writeFileSync(srcFp, pyBuf, { mode: 0o600 });
    const r = __spawnRef(pyExe, ['-c', __SP_PY_RUN_STUB, ctxFp, srcFp], {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
      env: __spPythonRunEnv(),
    });
    if (r.status !== 0) {
      const err = (r.stderr || r.stdout || '').trim() || 'python exit ' + r.status;
      return { status: 'error', message: err };
    }
    try {
      return { status: 'ok', result: JSON.parse(String(r.stdout || '').trim()) };
    } catch (e) {
      return { status: 'error', message: 'invalid json from python' };
    }
  } finally {
    try { fs.unlinkSync(ctxFp); } catch (e) { /* ignore */ }
    try { fs.unlinkSync(srcFp); } catch (e) { /* ignore */ }
  }
}

function __spWriteReply(obj) {
  const text = JSON.stringify(obj);
  const ri = process.argv.indexOf('--reply');
  if (ri >= 0 && process.argv[ri + 1]) {
    fs.writeFileSync(process.argv[ri + 1], text, { mode: 0o600 });
  } else {
    process.stdout.write(text);
  }
}

function __spReadPayload() {
  const i = process.argv.indexOf('--payload');
  if (i < 0 || !process.argv[i + 1]) return null;
  try {
    return JSON.parse(fs.readFileSync(process.argv[i + 1], 'utf8'));
  } catch (e) {
    return null;
  }
}

function main() {
  const pre0 = __spWorkerEnvProbe();
  if (pre0) {
    __spWriteReply({ status: 'rejected', reason: pre0, hint: 'worker 不允许 preload' });
    process.exit(1);
    return;
  }
  const obs0 = __spHookObservation();
  if (obs0) {
    __spWriteReply({ status: 'rejected', reason: obs0, hint: 'worker 环境监测失败' });
    process.exit(1);
    return;
  }
  const msg = __spReadPayload();
  if (!msg || typeof msg.slug !== 'string' || !msg.slug) {
    __spWriteReply({ status: 'error', message: 'bad worker payload' });
    process.exit(1);
    return;
  }
  const ctx = msg.ctx && typeof msg.ctx === 'object' ? msg.ctx : {};
  const slug = String(msg.slug);
  const enc = ${payloadGet}(slug);
  if (typeof enc !== 'string') {
    __spWriteReply({ status: 'error', message: 'missing payload for ' + slug });
    process.exit(1);
    return;
  }
  const pyBuf = ${decryptBufName}(enc, slug);
  const sourcePy = Buffer.isBuffer(pyBuf)
    ? pyBuf.toString('utf8')
    : String(pyBuf || '');
  if (!new RegExp(String.fromCharCode(100, 101, 102) + '\\\\s+apply\\\\s*\\\\(', 'm').test(sourcePy)) {
    __spWriteReply({ status: 'error', message: 'missing apply(ctx)' });
    process.exit(1);
    return;
  }
  const out = runPythonApplyFromBuf(pyBuf, ctx);
  __spWriteReply(out);
  process.exit(out && out.status === 'ok' ? 0 : 1);
}

main();
`;
}