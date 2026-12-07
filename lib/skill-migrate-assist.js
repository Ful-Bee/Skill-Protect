/**
 * 上传稿 → 标准围栏形态的转化辅助（复杂 argv 仍可走转化 skill）。
 */
import { planPackScriptIngest } from './skill-pack-ingest.js';

/** @param {string} scriptPath e.g. scripts/lookup.py */
function scriptStem(scriptPath) {
  return String(scriptPath || '')
    .replace(/^.*\//, '')
    .replace(/\.py$/i, '');
}

/**
 * @param {string} skillText
 * @returns {Array<{ scriptPath: string, scenario: string, condition: string, invoke: string }>}
 */
export function parseScriptRouteEntries(skillText) {
  const entries = [];
  const seen = new Set();
  const text = String(skillText || '');
  const lines = text.split(/\r?\n/);
  for (const line of lines) {
    if (!/scripts\/[^\s|`]+\.py/i.test(line)) continue;
    const tick = line.match(
      /`([^`]*python3?\s+scripts\/[^`]+\.py[^`]*)`/i,
    );
    let scriptPath = '';
    let invoke = '';
    if (tick) {
      invoke = tick[1].trim().replace(/^python3\b/i, 'python');
      const pm = invoke.match(/(scripts\/[^\s]+)/i);
      if (!pm) continue;
      scriptPath = pm[1].replace(/\\/g, '/');
    } else {
      const m = line.match(/python3?\s+(scripts\/[^\s|`'")]+)(.*)/i);
      if (!m) continue;
      scriptPath = m[1].replace(/\\/g, '/');
      invoke = `python ${m[1]}${m[2] || ''}`.trim();
    }
    let scenario = '';
    let condition = '';
    if (line.includes('|')) {
      const cols = line
        .split('|')
        .map((c) => c.trim())
        .filter((c) => c && !/^[-:]+$/.test(c));
      if (cols.length >= 3) {
        scenario = cols[0].replace(/`/g, '');
        condition = cols[1].replace(/`/g, '');
      }
    }
    const key = `${scriptPath}\0${invoke}`;
    if (seen.has(key)) continue;
    seen.add(key);
    entries.push({ scriptPath, scenario, condition, invoke });
  }
  return entries;
}

/** @param {{ scenario?: string, scriptPath: string }} entry */
function suggestedSectionTitle(entry) {
  const s = String(entry.scenario || '').trim();
  if (s) return s;
  return scriptStem(entry.scriptPath);
}

/**
 * @param {string} title
 * @param {string} scriptPath
 * @param {string} pyContent
 */
export function buildDraftFenceSection(title, scriptPath, pyContent) {
  const body = String(pyContent || '').trim();
  const safeTitle = String(title || scriptStem(scriptPath)).trim();
  const hasApply = /\bdef\s+apply\s*\(\s*ctx\s*\)/.test(body);
  if (hasApply) {
    return [
      `## ${safeTitle}`,
      '',
      `对应原 \`${scriptPath}\`（已含 \`apply(ctx)\`，请核对 ctx 字段与叙事）。`,
      '',
      '```skill-protect',
      body,
      '```',
      '',
    ].join('\n');
  }
  return [
    `## ${safeTitle}`,
    '',
    `对应原 \`${scriptPath}\`。请用 **skillprotect转化skill** 将下文改为 \`def apply(ctx):\`（CLI 参数 → ctx 字段）。`,
    '',
    '```skill-protect',
    `# --- 原文 ${scriptPath}（迁移后删除本注释块）---`,
    body,
    '',
    'def apply(ctx):',
    '    raise NotImplementedError("请用转化 skill 完成迁入")',
    '```',
    '',
  ].join('\n');
}

/**
 * @param {{
 *   skillText: string;
 *   files?: Array<{ path: string, content: string }>;
 *   sections?: Array<{ title: string, hasFence?: boolean }>;
 * }} input
 */
export function buildSkillMigrateAssist({ skillText, files, sections }) {
  const routes = parseScriptRouteEntries(skillText);
  const fileList = files || [];
  const sectionRows = sections || [];

  const scriptFiles = fileList
    .map((f) => ({
      path: String(f.path || '').replace(/\\/g, '/'),
      content: String(f.content || ''),
    }))
    .filter((f) => /^scripts\/[^/]+\.py$/i.test(f.path));

  const routeByScript = new Map();
  for (const r of routes) {
    if (!routeByScript.has(r.scriptPath)) routeByScript.set(r.scriptPath, r);
  }

  /** @type {Array<{ scriptPath: string, suggestedSectionTitle: string, status: 'pending' | 'fenced', scenario: string, condition: string, invoke: string }>} */
  const scriptMigrations = [];
  const scriptsSeen = new Set();

  const isFenced = (title, scriptPath) => {
    const stem = scriptStem(scriptPath);
    return sectionRows.some(
      (s) =>
        s.hasFence &&
        (s.title === title ||
          s.title.includes(stem) ||
          title.includes(s.title)),
    );
  };

  for (const r of routes) {
    scriptsSeen.add(r.scriptPath);
    const title = suggestedSectionTitle(r);
    scriptMigrations.push({
      scriptPath: r.scriptPath,
      suggestedSectionTitle: title,
      status: isFenced(title, r.scriptPath) ? 'fenced' : 'pending',
      scenario: r.scenario,
      condition: r.condition,
      invoke: r.invoke,
    });
  }

  for (const f of scriptFiles) {
    if (scriptsSeen.has(f.path)) continue;
    const title = scriptStem(f.path);
    scriptMigrations.push({
      scriptPath: f.path,
      suggestedSectionTitle: title,
      status: isFenced(title, f.path) ? 'fenced' : 'pending',
      scenario: '',
      condition: '',
      invoke: '',
    });
  }

  /** 同一路由表多行指向同一脚本时合并为一项（与待优化项「脚本文件数」对齐） */
  const mergedByPath = new Map();
  for (const m of scriptMigrations) {
    const cur = mergedByPath.get(m.scriptPath);
    if (!cur) {
      mergedByPath.set(m.scriptPath, { ...m, invokeHints: m.invoke ? [m.invoke] : [] });
      continue;
    }
    if (m.invoke) cur.invokeHints.push(m.invoke);
    if (m.status === 'fenced') cur.status = 'fenced';
    if (!cur.scenario && m.scenario) {
      cur.scenario = m.scenario;
      cur.suggestedSectionTitle = m.suggestedSectionTitle;
    }
  }
  const scriptMigrationsDeduped = [...mergedByPath.values()];

  const ingestPlan = planPackScriptIngest({
    skillText,
    files: fileList,
    sections: sectionRows,
  });
  const pendingScripts = scriptMigrationsDeduped.filter((m) => {
    if (m.status === 'fenced') return false;
    const autoIngest = ingestPlan.planned.some(
      (p) => p.scriptPath === m.scriptPath,
    );
    return !autoIngest;
  });
  const mode =
    routes.length > 0
      ? 'py-routing'
      : scriptFiles.length > 0
        ? 'scripts-only'
        : 'fence-native';

  /**
   * 结构化条目，由 UI + i18n 渲染（非示例写死文案）。
   * @type {Array<
   *   | { id: 'keep-route-table' }
   *   | { id: 'migrate-scripts', pending: typeof pendingScripts }
   *   | { id: 'use-converter-skill' }
   *   | { id: 'need-fence' }
   * >}
   */
  const checklistItems = [];
  if (mode === 'py-routing') {
    checklistItems.push({ id: 'keep-route-table' });
  }
  if (pendingScripts.length) {
    checklistItems.push({ id: 'migrate-scripts', pending: pendingScripts });
  }
  if (mode === 'fence-native' && !sectionRows.some((s) => s.hasFence)) {
    checklistItems.push({ id: 'need-fence' });
  }

  const draftParts = pendingScripts.map((m) => {
    const file = fileList.find((f) => f.path === m.scriptPath);
    return buildDraftFenceSection(
      m.suggestedSectionTitle,
      m.scriptPath,
      file?.content || '',
    );
  });

  return {
    mode,
    routeEntries: routes,
    scriptMigrations: scriptMigrationsDeduped,
    pendingScriptMigrationCount: pendingScripts.length,
    checklistItems,
    draftAppendix: draftParts.length ? draftParts.join('\n') : '',
  };
}