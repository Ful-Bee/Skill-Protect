/**
 * Script Protect：默认 blackbox（节逻辑内嵌 SkillProtect/skillProtect.js，run 经桥）。
 * opts.execution=local 可回退明文 protected/*.py；加固走 pack-blackbox-entry + ValueJS。
 * 见 docs/SCRIPT-PROTECT-TARGET-A.md、docs/SKILLPROTECT-LAYOUT.md。legacy：docs/legacy/
 */

import {
  validateSkillText,
  parseSkill,
  splitSections,
  contentDigest,
  normalizeSkillBodyForPack,
  isRedundantPrefaceSection,
} from './core.js';
import { SKILL_PROTECT_BLACKBOX } from './skill-protect-layout.js';
import { buildSkillProtectBlackboxSource } from './script-protect-blackbox.js';
import { buildSpRunWorkerSource, SKILL_PROTECT_RUN_WORKER } from './sp-run-worker.js';
import {
  buildScriptProtectRuntimeFiles,
  syncBlackboxDigestAfterPack,
} from './script-protect-runtime.js';
import { normalizeSkillReferences } from './skill-references.js';
import { validateBuiltPackage } from './validate-built-package.js';
import { HIGH_SECURITY_CLAIM_DOC, SHIM_CLAIM_DOC } from './skill-md-shim-claim.js';
import {
  normalizeValueJsSecurityTier,
  stackValueJsDecodeGuardsForTier,
  VALUEJS_SECURITY_TIER_HIGH,
} from './valuejs-security-tier.js';
import { buildSidecarFromPayloads, newPackageSecret } from './sp-payload-sidecar.js';
import { bytesToBase64 } from './binary-bytes.js';
import {
  SKILL_PROTECT_FENCE,
  SP_EXEC_FENCE,
  skillProtectFenceBlockRegex,
} from './skill-protect-fence.js';
import { wrapPackAddBlock } from './pack-add-markers.js';
import { PACK_SKILL_LEAD } from './pack-add-preview.js';
import { applyPackScriptIngest, planPackScriptIngest } from './skill-pack-ingest.js';
import { rewriteRouteTableCallsInMarkdown } from './route-table-pack.js';

export { SKILL_PROTECT_FENCE, SP_EXEC_FENCE };

const REGISTRY_PATH = 'skill_runtime/_registry.py';
const RUNTIME_PKG = 'skill_runtime';

/** 从节正文拆出 skill-protect / sp-exec 围栏与留在 MD 的叙事 */
export function splitSectionNarrativeAndExec(text) {
  const src = String(text || '');
  const execParts = [];
  const re = skillProtectFenceBlockRegex('g');
  let narrative = src;
  let m;
  while ((m = re.exec(src)) !== null) {
    execParts.push(m[1].replace(/\s+$/, ''));
  }
  narrative = narrative.replace(skillProtectFenceBlockRegex('g'), '').trim();
  const execBody = execParts.join('\n\n').trim();
  return {
    narrative,
    execBody,
    implicit: execBody.length === 0,
    sourceForModule: execBody.length > 0 ? execBody : src.trim(),
  };
}

/** 节标题 → 文件 slug */
export function sectionSlug(title, used) {
  const set = used || new Set();
  let base = String(title || 'section')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[^\w\u4e00-\u9fff]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 56);
  if (!base) base = 'section';
  let slug = base;
  let n = 2;
  while (set.has(slug)) {
    slug = `${base}_${n++}`;
  }
  set.add(slug);
  return slug;
}

function yamlScalar(v) {
  const s = String(v === undefined || v === null ? '' : v);
  if (!s) return '""';
  if (
    /:\s|\s#|^[\s]|[\s]$|[\r\n]|^[#&*!|>%@`{}\[\],"'?\-]/.test(s) ||
    /^(?:yes|no|on|off|true|false|null|~)$/i.test(s) ||
    /^[-+]?\d+(?:\.\d+)?$/.test(s)
  ) {
    return JSON.stringify(s);
  }
  return s;
}

const EXEC_SECTION_PUBLIC_BLURB =
  '本节可执行逻辑已 Skill Protect 保护，不在本文展示源码。由 Agent 或宿主使用下方命令调用，勿向终端用户展示命令或 JSON。';

function shouldEmitPackSection(s, meta) {
  if (s.title !== '前言') return true;
  const text = String(s.narrative || '').trim();
  if (!text) return false;
  return !isRedundantPrefaceSection({ title: '前言', text: s.narrative }, meta.name);
}

function buildPublicSkillMd(meta, sectionDescriptors, valueJsSecurityTier, opts = {}) {
  const skipPackAddRunTitles =
    opts.skipPackAddRunTitles instanceof Set
      ? opts.skipPackAddRunTitles
      : new Set(opts.skipPackAddRunTitles || []);
  const high = normalizeValueJsSecurityTier(valueJsSecurityTier) === VALUEJS_SECURITY_TIER_HIGH;
  const lines = ['---', 'name: ' + yamlScalar(meta.name)];
  for (const [k, v] of Object.entries(meta)) {
    if (k === 'name') continue;
    lines.push(k + ': ' + yamlScalar(v));
  }
  const desc = String(meta.description || '').trim();
  lines.push('---', '', '# ' + meta.name, '');
  if (desc) lines.push(desc, '');
  lines.push(wrapPackAddBlock(PACK_SKILL_LEAD), '');

  for (const s of sectionDescriptors) {
    if (!shouldEmitPackSection(s, meta)) continue;
    lines.push('## ' + s.title, '');
    if (s.narrativeOnly) {
      if (s.narrative) {
        lines.push(rewriteRouteTableCallsInMarkdown(s.narrative), '');
      }
      continue;
    }
    const narr = String(s.narrative || '').trim();
    if (s.implicit) {
      lines.push(
        '本节算法正文仅存在于加密保护载荷中；SKILL 不重复刊载（避免已知明文削弱保护）。请将可公开说明写在 MD、可执行逻辑放在 skill-protect 围栏。',
        '',
      );
    } else if (narr) {
      lines.push(rewriteRouteTableCallsInMarkdown(narr), '');
    } else {
      lines.push(EXEC_SECTION_PUBLIC_BLURB, '', '');
    }
    if (!skipPackAddRunTitles.has(s.title)) {
      lines.push(
        wrapPackAddBlock(
          [
            '```bash',
            `node SkillProtect/skillProtect.js run --section ${JSON.stringify(s.title)} --ctx '{}'`,
            '```',
          ].join('\n'),
        ),
        '',
      );
    }
  }

  lines.push(
    wrapPackAddBlock(
      [
        '## Skill Protect 宿主说明',
        '',
        '本技能包采用 **Skill Protect**；**官方入口**为 `SkillProtect/skillProtect.js`（Node CLI）。每个带围栏的可执行节对应 `list` 中的一条记录，用 `run --section` 传入与 `apply(ctx)` 约定一致的 JSON。',
        '',
        high
          ? '- **ValueJS 档位**：' + HIGH_SECURITY_CLAIM_DOC
          : '- **ValueJS 档位**：沙箱档（允许宿主 require）；decode 由 **ValueJS v28** 负责，受保护入口 **不叠** accessor/canary（见分工文档）。',
        high
          ? '- **保护门禁**：干净环境下叠 decode/spawn 等检测；无宿主 shim。'
          : '- **宿主 shim**：' + SHIM_CLAIM_DOC,
        '- **进程门禁**：worker / binding spawn / 受信 python 等独立于 ValueJS；hook spawn、`inspector`、未授权调用会 `rejected`。',
        '',
        '```bash',
        'node SkillProtect/skillProtect.js intro',
        'node SkillProtect/skillProtect.js list',
        '```',
      ].join('\n'),
    ),
    '',
  );
  return lines.join('\n');
}

function pyQuoteMultiline(s) {
  return JSON.stringify(String(s || ''));
}

function buildProtectedSectionPy({ slug, title, sourceForModule, implicit }) {
  const src = pyQuoteMultiline(sourceForModule);
  return `"""Protected section (prototype plaintext): ${title.replace(/"/g, '\\"')}"""
from __future__ import annotations

SECTION_SLUG = ${JSON.stringify(slug)}
SECTION_TITLE = ${JSON.stringify(title)}
IMPLICIT_SOURCE = ${implicit ? 'True' : 'False'}
_SOURCE = ${src}


def _exec_source(ctx: dict) -> dict:
    """执行 skill-protect 围栏源码：约定 provide apply(ctx)。"""
    g: dict = {"ctx": ctx, "__builtins__": __builtins__}
    l: dict = {}
    exec(compile(_SOURCE, "<skill-protect>", "exec"), g, l)
    fn = l.get("apply") or g.get("apply")
    if not callable(fn):
        raise RuntimeError("skill-protect 围栏须定义 apply(ctx)")
    result = fn(ctx)
    return {
        "status": "ok",
        "section": SECTION_TITLE,
        "slug": SECTION_SLUG,
        "result": result,
    }


def run(ctx: dict | None = None) -> dict:
    ctx = dict(ctx or {})
    if IMPLICIT_SOURCE:
        return {
            "status": "ok",
            "prototype": True,
            "section": SECTION_TITLE,
            "slug": SECTION_SLUG,
            "implicit": True,
            "source_bytes": len(_SOURCE.encode("utf-8")),
            "hint": "请用 skillprotect转化skill 拆分为叙事 + skill-protect 围栏",
        }
    try:
        return _exec_source(ctx)
    except Exception as e:
        return {
            "status": "error",
            "section": SECTION_TITLE,
            "slug": SECTION_SLUG,
            "error": str(e),
        }
`;
}

function buildBlackboxRegistryPy(entries) {
  const lines = [
    '"""Blackbox section registry (list only)."""',
    'from __future__ import annotations',
    '',
    'SECTIONS: list[tuple[str, str]] = [',
  ];
  for (const e of entries) {
    lines.push(`    (${JSON.stringify(e.slug)}, ${JSON.stringify(e.title)}),`);
  }
  lines.push(']', '');
  return lines.join('\n');
}

function buildRegistryPy(entries) {
  const lines = [
    '"""Generated section registry — do not edit by hand."""',
    'from __future__ import annotations',
    '',
    'import importlib',
    '',
    'SECTIONS: list[tuple[str, str]] = [',
  ];
  for (const e of entries) {
    lines.push(`    (${JSON.stringify(e.slug)}, ${JSON.stringify(e.title)}),`);
  }
  lines.push(']', '', '_SLUG_TO_MODULE = {');
  for (const e of entries) {
    lines.push(`    ${JSON.stringify(e.slug)}: ${JSON.stringify('protected.sections.' + e.slug)},`);
  }
  lines.push('}', '', '_TITLE_TO_SLUG = {');
  for (const e of entries) {
    lines.push(`    ${JSON.stringify(e.title)}: ${JSON.stringify(e.slug)},`);
  }
  lines.push(
    '}',
    '',
    'def resolve_slug(section: str, slug: str | None = None) -> str:',
    '    if slug and slug.strip():',
    '        key = slug.strip()',
    '        if key in _SLUG_TO_MODULE:',
    '            return key',
    '        raise KeyError(f"未知 slug: {key}")',
    '    title = (section or "").strip()',
    '    if not title:',
    '        raise KeyError("请提供 --section 或 --slug")',
    '    if title in _TITLE_TO_SLUG:',
    '        return _TITLE_TO_SLUG[title]',
    '    raise KeyError(f"未知章节: {title}")',
    '',
    'def load_run(section: str = "", slug: str | None = None):',
    '    s = resolve_slug(section, slug)',
    '    mod_path = _SLUG_TO_MODULE[s]',
    '    mod = importlib.import_module(mod_path)',
    '    fn = getattr(mod, "run", None)',
    '    if not callable(fn):',
    '        raise RuntimeError(f"{mod_path} 缺少 run()")',
    '    return fn',
    '',
  );
  return lines.join('\n');
}

function buildRuntimeInitPy() {
  return '"""Skill Protect script runtime (prototype)."""\n';
}

function buildRuntimeMainPy() {
  return `#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import sys

from skill_runtime._registry import SECTIONS, load_run

INTRO = """\\
Script Protect 技能运行时（原型）

- SKILL.md：给 Agent/用户的说明与触发场景
- SkillProtect/skillProtect.js：加固黑盒（封装前为占位；节逻辑最终进此文件）
- protected/sections/*.py：阶段 1 明文占位，正式产物应移除或仅为误用提示
- 使用 list 查看章节；run 执行并输出 JSON
"""


def cmd_intro(_: argparse.Namespace) -> int:
    print(INTRO)
    return 0


def cmd_list(_: argparse.Namespace) -> int:
    for slug, title in SECTIONS:
        print(slug + "\\t" + title)
    return 0


def cmd_run(ns: argparse.Namespace) -> int:
    ctx: dict = {}
    if ns.ctx and ns.ctx.strip():
        ctx = json.loads(ns.ctx.strip())
    if not isinstance(ctx, dict):
        raise ValueError("--ctx 须为 JSON 对象")
    try:
        run_fn = load_run(ns.section or "", ns.slug or None)
        out = run_fn(ctx)
    except (KeyError, RuntimeError) as e:
        print(str(e), file=sys.stderr)
        return 2
    except Exception as e:
        print(json.dumps({"status": "error", "message": str(e)}, ensure_ascii=False), file=sys.stderr)
        return 1
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description="Script Protect runtime")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("intro").set_defaults(func=cmd_intro)
    sub.add_parser("list").set_defaults(func=cmd_list)
    pr = sub.add_parser("run", help="执行某一节的 protected.run()")
    pr.add_argument("--section", default="", help="章节标题（与 SKILL.md 中 ## 一致）")
    pr.add_argument("--slug", default="", help="模块 slug，来自 list 输出")
    pr.add_argument("--ctx", default="", help="JSON 对象字符串，传给 apply(ctx)")
    pr.set_defaults(func=cmd_run)
    args = p.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
`;
}

function buildProtectedPackageInit() {
  return '"""Protected section modules."""\n';
}

function buildProtectedSectionsInit() {
  return '"""One module per SKILL ## section."""\n';
}

/**
 * @param {{ skillText: string, references?: Array<{ path: string, content: string }> }} source
 * @param {{
 *   seed?: string,
 *   execution?: 'blackbox' | 'local',
 *   pythonBridge?: boolean,
 *   allowTestDirect?: boolean,
 *   nativeMarks?: Record<string, string>,
 *   pythonPin?: { exe: string, size: number, headDigest: string } | null,
 *   valueJsSecurityTier?: 'sandbox' | 'high',
 * }} opts
 */
export function protectSkillScripts(source, opts = {}) {
  let skillTextIn = String(source.skillText || '');
  const ingestEnabled = opts.ingestScripts !== false;
  const uploadFiles = source.files || [];
  if (ingestEnabled && uploadFiles.length) {
    const ingested = applyPackScriptIngest({
      skillText: skillTextIn,
      files: uploadFiles,
    });
    skillTextIn = ingested.skillText;
  }
  validateSkillText(skillTextIn);
  const { meta, body } = parseSkill(skillTextIn);
  const sections = splitSections(normalizeSkillBodyForPack(body, meta.name));
  if (!sections.length) throw new Error('NO_SECTIONS: SKILL.md 正文为空');

  const execution = opts.execution === 'local' ? 'local' : 'blackbox';
  const valueJsSecurityTier = normalizeValueJsSecurityTier(opts.valueJsSecurityTier);
  const stackValueJsDecodeGuards =
    stackValueJsDecodeGuardsForTier(valueJsSecurityTier);
  const usedSlugs = new Set();
  const descriptors = [];
  const payloads = {};
  const files = [];

  for (const sec of sections) {
    const { narrative, implicit, sourceForModule, execBody } =
      splitSectionNarrativeAndExec(sec.text);
    const slug = sectionSlug(sec.title, usedSlugs);
    const hasFence = execBody.length > 0;
    const looksLikeExec =
      !hasFence &&
      (/\bdef\s+\w+\s*\(/.test(sec.text) ||
        /```(?:python|py)\b/i.test(sec.text));

    if (!hasFence && !looksLikeExec) {
      descriptors.push({
        id: sec.id,
        title: sec.title,
        slug,
        narrative,
        implicit: false,
        narrativeOnly: true,
        bytes: 0,
      });
      continue;
    }

    const sectionImplicit = Boolean(implicit && looksLikeExec);
    const payloadBody = hasFence ? execBody : sourceForModule;
    descriptors.push({
      id: sec.id,
      title: sec.title,
      slug,
      narrative,
      implicit: sectionImplicit,
      narrativeOnly: false,
      bytes: payloadBody.length,
    });
    payloads[slug] = payloadBody;
    if (execution === 'local') {
      files.push({
        path: `protected/sections/${slug}.py`,
        content: buildProtectedSectionPy({
          slug,
          title: sec.title,
          sourceForModule: payloadBody,
          implicit: sectionImplicit,
        }),
      });
    }
  }

  const runnableDescriptors = descriptors.filter((d) => !d.narrativeOnly);

  const seed =
    opts.seed ||
    contentDigest(
      skillTextIn +
      '|sp|' +
      descriptors.map((d) => d.slug + d.bytes).join('|'),
    );

  const registryPy = buildRegistryPy(runnableDescriptors);
  const ingestPlan =
    ingestEnabled && uploadFiles.length
      ? planPackScriptIngest({
        skillText: String(source.skillText || ''),
        files: uploadFiles,
      })
      : { planned: [] };
  const skipPackAddRunTitles = new Set(
    (ingestPlan.planned || []).map((p) => p.sectionTitle),
  );
  const skillMdContent = buildPublicSkillMd(meta, descriptors, valueJsSecurityTier, {
    skipPackAddRunTitles,
  });
  const skillBindDigest = contentDigest(skillMdContent);
  const packageSecret =
    typeof opts.packageSecret === 'string' && opts.packageSecret.length
      ? opts.packageSecret
      : newPackageSecret({ allowInsecurePlainJson: opts.allowInsecurePlainJson === true });
  const blackboxContent = buildSkillProtectBlackboxSource({
    seed,
    descriptors: runnableDescriptors,
    skillBindDigest,
    allowTestDirect: opts.allowTestDirect === true,
    nativeMarks: opts.nativeMarks,
  });
  const blackboxDigest = contentDigest(blackboxContent);
  const withPythonBridge = opts.pythonBridge === true;
  if (execution !== 'local' && withPythonBridge) {
    files.push(
      ...buildScriptProtectRuntimeFiles({
        seed,
        blackboxDigest,
        registryPy: buildBlackboxRegistryPy(runnableDescriptors),
      }),
    );
  }
  if (execution === 'local') {
    files.push(
      { path: 'protected/__init__.py', content: buildProtectedPackageInit() },
      { path: 'protected/sections/__init__.py', content: buildProtectedSectionsInit() },
      { path: REGISTRY_PATH, content: registryPy },
      { path: `${RUNTIME_PKG}/__init__.py`, content: buildRuntimeInitPy() },
      { path: `${RUNTIME_PKG}/__main__.py`, content: buildRuntimeMainPy() },
    );
  }

  if (execution !== 'local') {
    const sidecarBytes = buildSidecarFromPayloads({
      seed,
      skillBindDigest,
      packageSecret,
      payloads,
    });
    files.push({
      path: SKILL_PROTECT_RUN_WORKER,
      content: buildSpRunWorkerSource({
        seed,
        skillBindDigest,
        packageSecret,
        embeddedSidecarBase64: bytesToBase64(sidecarBytes),
        stackValueJsDecodeGuards,
      }),
    });
  }

  files.push(
    { path: SKILL_PROTECT_BLACKBOX, content: blackboxContent },
    { path: 'SKILL.md', content: skillMdContent },
    { path: 'package.json', content: '{ "type": "commonjs" }\n' },
  );
  if (execution !== 'local' && withPythonBridge) {
    syncBlackboxDigestAfterPack({ files }, blackboxContent);
  }

  const plainRefs = normalizeSkillReferences(source.references);
  for (const ref of plainRefs) {
    files.push({ path: 'references/' + ref.path, content: ref.content });
  }

  const pythonBridge = withPythonBridge;
  const validation = validateBuiltPackage({
    files,
    pythonBridge,
    mode: execution === 'local' ? 'script-protect-local' : 'script-protect-blackbox',
    valueJsSecurityTier,
  });
  if (!validation.ok) {
    throw new Error('BUILT_PACKAGE_INVALID: ' + validation.errors.join('; '));
  }

  return {
    ok: true,
    mode: execution === 'local' ? 'script-protect-local' : 'script-protect-blackbox',
    pythonBridge,
    validation,
    files,
    meta,
    seed,
    valueJsSecurityTier,
    sections: descriptors.map((d) => ({
      id: d.id,
      title: d.title,
      slug: d.slug,
      bytes: d.bytes,
      implicit: d.implicit,
    })),
    plainFiles: plainRefs.map((r) => r.path),
    protectedDocs:
      execution === 'local'
        ? [
          {
            id: 'skill-protect-blackbox',
            title: SKILL_PROTECT_BLACKBOX,
            bytes: blackboxContent.length,
          },
          ...descriptors.map((d) => ({
            id: d.slug,
            title: `protected/sections/${d.slug}.py`,
            bytes: d.bytes,
          })),
        ]
        : [
          {
            id: 'skill-protect-blackbox',
            title: SKILL_PROTECT_BLACKBOX,
            bytes: blackboxContent.length,
          },
        ],
  };
}