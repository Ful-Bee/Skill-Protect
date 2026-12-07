/**
 * 打包时 references/ 附件路径约定：ref.path 为相对 references/ 的路径（不含 references/ 前缀）。
 * @param {Array<{ path: string, content: string }> | undefined} refs
 * @returns {Array<{ path: string, content: string }>}
 */
export function normalizeSkillReferences(refs) {
  const out = [];
  for (const ref of refs || []) {
    let p = String(ref.path || '').replace(/\\/g, '/').replace(/^\/+/, '');
    if (!p) continue;
    if (/^(SkillProtect|protected|skill_runtime|scripts)\//i.test(p)) continue;
    if (p === 'package.json') continue;
    if (p.startsWith('references/')) p = p.slice('references/'.length);
    if (!p) continue;
    out.push({ path: p, content: ref.content });
  }
  return out;
}