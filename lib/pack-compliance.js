/**
 * 上传稿是否满足「可直接黑盒封装」的合规判断（与保护后-隐藏/新增配额无关）。
 * @param {{
 *   tree: Array<{ tone?: string }>;
 *   summary: {
 *     pendingScriptCount?: number;
 *     needsFenceSectionCount?: number;
 *   };
 * }} input
 */
export function buildPackCompliance({ tree, summary }) {
  const pendingScriptCount = Math.max(0, summary?.pendingScriptCount ?? 0);
  const needsFenceSectionCount = Math.max(
    0,
    summary?.needsFenceSectionCount ?? 0,
  );
  const warnFileCount = (tree || []).filter((r) => r.tone === 'warn').length;
  const optimize =
    pendingScriptCount > 0 ||
    warnFileCount > 0 ||
    needsFenceSectionCount > 0;
  const optimizeItemCount =
    pendingScriptCount + warnFileCount + needsFenceSectionCount;
  return {
    status: optimize ? 'optimize' : 'pass',
    optimizeItemCount,
    pendingScriptCount,
    warnFileCount,
    needsFenceSectionCount,
  };
}