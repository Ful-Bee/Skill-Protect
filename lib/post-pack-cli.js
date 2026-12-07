import { countPackAddMarkersInMarkdown } from './pack-add-markers.js';

/**
 * 封装后写入 SKILL 的 Node CLI 示例（list / run）与 pack-add 标记块，与预览蓝标同一规则。
 */

const SHELL_FENCE_RE = /```(?:bash|sh|shell|zsh)\s*\n([\s\S]*?)```/gi;

/** @param {string} text */
export function looksLikePostPackCliSource(text) {
  const s = String(text || '');
  return (
    /skillProtect\.js/i.test(s) ||
    /run\s+--section/i.test(s)
  );
}

/** @param {string} markdown */
export function countPostPackCliFencesInMarkdown(markdown) {
  const src = String(markdown || '');
  const re = new RegExp(SHELL_FENCE_RE.source, 'gi');
  let n = 0;
  let m;
  while ((m = re.exec(src))) {
    if (looksLikePostPackCliSource(m[1])) n += 1;
  }
  return n;
}

/**
 * @param {{
 *   sectionPostAddBlocks: number[];
 *   packAddMarkerCount?: number;
 *   projectedPackAddCount?: number;
 * }} input
 */
export function computePostAddCliSummary({
  sectionPostAddBlocks,
  packAddMarkerCount = 0,
  projectedPackAddCount = 0,
}) {
  const inSections = (sectionPostAddBlocks || []).reduce((a, b) => a + b, 0);
  const postAddCliCount =
    inSections +
    Math.max(0, packAddMarkerCount) +
    Math.max(0, projectedPackAddCount);
  return { postAddCliCount };
}