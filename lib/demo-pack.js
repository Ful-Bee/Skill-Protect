/**
 * Demo / API 共用的 Script Protect 解析与打包（无 ValueJS、无网络）。
 */
import { protectSkillScripts } from './script-protect.js';
import { buildSkillSourceInventory } from './skill-source-inventory.js';

function utf8Bytes(s) {
  const str = String(s ?? '');
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  if (typeof Buffer !== 'undefined') {
    return Buffer.byteLength(str, 'utf8');
  }
  return str.length;
}

export function analyzeSkillForDemo({ skillText, references, files }) {
  const refs = references || [];
  const uploadFiles =
    files && files.length
      ? files
      : [
        { path: 'SKILL.md', content: skillText || '' },
        ...refs.map((r) => ({
          path: r.path.startsWith('references/')
            ? r.path
            : `references/${r.path}`,
          content: r.content,
        })),
      ];
  const inventory = buildSkillSourceInventory({ skillText, files: uploadFiles });
  const built = protectSkillScripts({
    skillText,
    references: refs,
    files: uploadFiles,
  });
  return {
    ok: true,
    meta: built.meta,
    sections: built.sections,
    protectedDocs: built.protectedDocs,
    plainFiles: built.plainFiles,
    seed: built.seed,
    mode: built.mode,
    inventory,
  };
}

export function packageSkillForDemo({
  skillText,
  references,
  files,
  execution,
  valueJsSecurityTier,
  allowInsecurePlainJson,
}) {
  if (files?.length) {
    const inv = buildSkillSourceInventory({ skillText, files });
    if (inv.summary.packCompliance?.status === 'optimize') {
      throw new Error(
        'PACK_BLOCKED_COMPLIANCE: 存在待优化项（待转脚本、路径告警或缺围栏），请先按转化建议迁入 skill-protect 后再进行保护。',
      );
    }
  }
  const t0 = Date.now();
  const built = protectSkillScripts(
    {
      skillText,
      references: references || [],
      files: files || [],
    },
    {
      execution,
      valueJsSecurityTier,
      allowInsecurePlainJson: allowInsecurePlainJson === true,
    },
  );
  const outputBytes = built.files.reduce(
    (n, f) => n + utf8Bytes(f.content),
    0,
  );
  return {
    success: true,
    result: built,
    packInfo: {
      outputBytes,
      durationMs: Date.now() - t0,
    },
    validation: built.validation,
  };
}