/**
 * Skill Protect 产品围栏（Markdown ```…``` 语言标签）。
 * `skill-protect` 为当前标准；`sp-exec` 为历史别名，打包/盘点仍识别。
 */
export const SKILL_PROTECT_FENCE = 'skill-protect';
export const LEGACY_SP_EXEC_FENCE = 'sp-exec';

/** @deprecated 使用 SKILL_PROTECT_FENCE */
export const SP_EXEC_FENCE = SKILL_PROTECT_FENCE;

export const SKILL_PROTECT_FENCE_MARKDOWN = '```skill-protect```';

export const SKILL_PROTECT_FENCE_ALIASES = [
  SKILL_PROTECT_FENCE,
  LEGACY_SP_EXEC_FENCE,
];

/** @param {string} [flags] */
export function skillProtectFenceBlockRegex(flags = 'g') {
  const tags = SKILL_PROTECT_FENCE_ALIASES.map((t) =>
    t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  ).join('|');
  return new RegExp('```(?:' + tags + ')\\r?\\n([\\s\\S]*?)```', flags);
}

/** 开启围栏行（用于计数） */
export function skillProtectFenceOpenRegex(flags = 'g') {
  const tags = SKILL_PROTECT_FENCE_ALIASES.map((t) =>
    t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'),
  ).join('|');
  return new RegExp('```(?:' + tags + ')\\r?\\n', flags);
}