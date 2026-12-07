/** 封装写入 SKILL.md 的块：预览时用「保护后-新增」标出；上传分析时可计数。 */

export const PACK_ADD_START = '<!-- skill-protect:pack-add -->';
export const PACK_ADD_END = '<!-- /skill-protect:pack-add -->';

/** @param {string} body */
export function wrapPackAddBlock(body) {
  const inner = String(body || '').trim();
  if (!inner) return '';
  return `${PACK_ADD_START}\n${inner}\n${PACK_ADD_END}`;
}

const MARKER_RE = new RegExp(
  `${PACK_ADD_START.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*([\\s\\S]*?)\\s*${PACK_ADD_END.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`,
  'g',
);

/** @param {string} markdown */
export function countPackAddMarkersInMarkdown(markdown) {
  const re = new RegExp(MARKER_RE.source, 'g');
  let n = 0;
  while (re.exec(String(markdown || ''))) n += 1;
  return n;
}

/** @param {string} markdown @returns {{ markdown: string, blocks: string[] }} */
export function extractPackAddBlocksForRender(markdown) {
  const blocks = [];
  const text = String(markdown || '').replace(MARKER_RE, (_m, inner) => {
    const i = blocks.length;
    blocks.push(String(inner).trim());
    return `\n\n\u2063SPPACK${i}\u2063\n\n`;
  });
  return { markdown: text, blocks };
}