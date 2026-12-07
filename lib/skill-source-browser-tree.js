/**
 * 将扁平上传路径行转为可折叠文件夹 + 文件的浏览列表。
 * @param {Array<{ path: string, tone: string, role: string, label: string }>} rows
 * @param {Record<string, boolean>} collapsedFolders key 为文件夹路径，true 表示折叠
 * @returns {Array<
 *   | { kind: 'folder', path: string, name: string, depth: number }
 *   | { kind: 'file', path: string, name: string, depth: number, tone: string, role: string, label: string }
 * >}
 */
export function buildSourceBrowserFlatList(rows, collapsedFolders = {}) {
  const root = { children: new Map(), files: [] };

  for (const row of rows || []) {
    if (!row?.path || row.tone === 'skip') continue;
    const parts = String(row.path).replace(/\\/g, '/').split('/').filter(Boolean);
    if (!parts.length) continue;
    let node = root;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const isFile = i === parts.length - 1;
      if (isFile) {
        node.files.push({ ...row, name: part });
      } else {
        if (!node.children.has(part)) {
          node.children.set(part, { name: part, children: new Map(), files: [] });
        }
        node = node.children.get(part);
      }
    }
  }

  const out = [];
  /** @param {typeof root} node @param {string} prefix @param {number} depth */
  function walk(node, prefix, depth) {
    const folderNames = [...node.children.keys()].sort((a, b) => a.localeCompare(b, 'zh'));
    for (const name of folderNames) {
      const child = node.children.get(name);
      const folderPath = prefix ? `${prefix}/${name}` : name;
      out.push({ kind: 'folder', path: folderPath, name, depth });
      if (!collapsedFolders[folderPath]) {
        walk(child, folderPath, depth + 1);
      }
    }
    const files = [...node.files].sort((a, b) =>
      String(a.name).localeCompare(String(b.name), 'zh'),
    );
    for (const file of files) {
      out.push({
        kind: 'file',
        path: file.path,
        name: file.name,
        depth,
        tone: file.tone,
        role: file.role,
        label: file.label,
      });
    }
  }

  walk(root, '', 0);
  return out;
}