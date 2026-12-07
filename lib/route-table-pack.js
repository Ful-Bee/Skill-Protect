/**
 * 保护后公开 SKILL：将路由表里的 python scripts/… 换成官方 run（上传稿可保持不变）。
 */
import { bytesToBase64, utf8ToBytes } from './binary-bytes.js';
import { parseScriptRouteEntries } from './skill-migrate-assist.js';

/** @param {{ scenario?: string, scriptPath: string }} entry */
function sectionTitleForRoute(entry) {
  const s = String(entry.scenario || '').trim();
  if (s) return s;
  return String(entry.scriptPath || '')
    .replace(/^.*\//, '')
    .replace(/\.py$/i, '');
}

/** @param {string} title @param {string} invoke */
function exampleCtxForInvoke(invoke) {
  const inv = String(invoke || '');
  if (inv.includes('--row')) return '{"row":{...}}';
  if (inv.includes('--data')) return '{"data_path":"...","codes":["..."]}';
  return '{}';
}

function runCellForSection(title, invoke) {
  const ctx = exampleCtxForInvoke(invoke);
  return `node SkillProtect/skillProtect.js run --section ${JSON.stringify(title)} --ctx '${ctx}'`;
}

/** @param {string} before @param {string} after */
function routeChangeToken(before, after) {
  const payload = bytesToBase64(
    utf8ToBytes(JSON.stringify({ before, after })),
  );
  return `\u2063RTCHG${payload}\u2063`;
}

/**
 * 逐行改写路由表第三列（产物用：仅 run，无预览标签）。
 * @param {string} markdown
 * @returns {string}
 */
export function rewriteRouteTableCallsInMarkdown(markdown) {
  const routes = parseScriptRouteEntries(markdown);
  if (!routes.length) return String(markdown || '');

  const lines = String(markdown || '').split(/\r?\n/);
  const out = lines.map((line) => {
    if (!/^\s*\|/.test(line)) return line;
    if (!/scripts\/[^`\s|]+\.py/i.test(line)) return line;
    let row = line;
    for (const r of routes) {
      const tick = row.match(/`([^`]*scripts\/[^`]+\.py[^`]*)`/i);
      if (!tick) continue;
      if (!tick[1].includes(r.scriptPath)) continue;
      const title = sectionTitleForRoute(r);
      const run = runCellForSection(title, r.invoke);
      row = row.replace(tick[0], '`' + run + '`');
      break;
    }
    return row;
  });

  let joined = out.join('\n');
  joined = joined.replace(/(\|\s*)调用(\s*\|)/, '$1执行$2');
  return joined;
}

/**
 * 分析预览用：第三列嵌「保护后-变更」占位（renderMarkdown 展开为原文/变更后）。
 * @param {string} markdown
 * @returns {string}
 */
export function rewriteRouteTableCallsForPreview(markdown) {
  const routes = parseScriptRouteEntries(markdown);
  if (!routes.length) return String(markdown || '');

  const lines = String(markdown || '').split(/\r?\n/);
  const out = lines.map((line) => {
    if (!/^\s*\|/.test(line)) return line;
    if (!/scripts\/[^`\s|]+\.py/i.test(line)) return line;
    let row = line;
    for (const r of routes) {
      const tick = row.match(/`([^`]*scripts\/[^`]+\.py[^`]*)`/i);
      if (!tick) continue;
      if (!tick[1].includes(r.scriptPath)) continue;
      const title = sectionTitleForRoute(r);
      const after = runCellForSection(title, r.invoke);
      row = row.replace(tick[0], routeChangeToken(tick[1], after));
      break;
    }
    return row;
  });

  let joined = out.join('\n');
  joined = joined.replace(/(\|\s*)调用(\s*\|)/, '$1执行$2');
  return joined;
}