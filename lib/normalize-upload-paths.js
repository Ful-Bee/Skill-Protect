/**
 * 上传路径若统一套在单一目录下（如 ZIP 内 `技能名/SKILL.md`），剥掉该前缀，
 * 使 `scripts/…` 与 SKILL.md 路由表一致。
 * @param {Array<{ path: string, content?: string }>} files
 * @returns {Array<{ path: string, content?: string }>}
 */
export function normalizeUploadPaths(files) {
  if (!Array.isArray(files) || files.length === 0) return files;
  const norm = (p) => String(p || '').replace(/\\/g, '/').replace(/^\/+/, '');
  const skill = files.find((f) => /(^|\/)SKILL\.md$/i.test(norm(f.path)));
  if (!skill) return files;
  const skillPath = norm(skill.path);
  const slash = skillPath.lastIndexOf('/');
  if (slash < 0) return files;
  const root = skillPath.slice(0, slash + 1);
  if (
    !files.every((f) => {
      const p = norm(f.path);
      return p === root.slice(0, -1) || p.startsWith(root);
    })
  ) {
    return files;
  }
  return files.map((f) => ({
    ...f,
    path: norm(f.path).slice(root.length),
  }));
}