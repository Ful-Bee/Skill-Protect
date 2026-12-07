/**
 * 打包期从 scripts/*.py + MD 路由表抽取可保护节，并入 SKILL 正文（与手写围栏同管道）。
 */
import {
  normalizeSkillBodyForPack,
  parseSkill,
  splitSections,
} from './core.js';
import { splitSectionNarrativeAndExec } from './script-protect.js';
import {
  buildDraftFenceSection,
  parseScriptRouteEntries,
} from './skill-migrate-assist.js';
import { pythonFenceBodyForIngest } from './ingest-py-apply.js';
import {
  rewriteRouteTableCallsForPreview,
  rewriteRouteTableCallsInMarkdown,
} from './route-table-pack.js';

/** @param {string} scriptPath */
function scriptStem(scriptPath) {
  return String(scriptPath || '')
    .replace(/^.*\//, '')
    .replace(/\.py$/i, '');
}

/** @param {{ scenario?: string, scriptPath: string }} entry */
export function sectionTitleForRoute(entry) {
  const s = String(entry.scenario || '').trim();
  if (s) return s;
  return scriptStem(entry.scriptPath);
}

/** @param {string} skillText */
function skillFrontmatterPrefix(skillText) {
  const m = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(skillText || '');
  return m ? m[0] : '';
}

/** @param {Array<{ id: string, title: string, text: string }>} sections */
function joinSectionBodies(sections) {
  const parts = [];
  for (const s of sections) {
    if (s.id === 'p') parts.push(String(s.text || '').trim());
    else parts.push(`## ${s.title}\n\n${String(s.text || '').trim()}`);
  }
  return `${parts.filter(Boolean).join('\n\n')}\n`;
}

/** @param {Array<{ id: string, title: string, text: string }>} sections */
function findRouteAnchorSectionIndex(sections) {
  let anchor = -1;
  for (let i = 0; i < sections.length; i++) {
    const routes = parseScriptRouteEntries(sections[i].text || '');
    if (routes.length > 0) anchor = i;
  }
  return anchor;
}

/**
 * @param {string} skillText
 * @param {string} title
 */
function skillHasFencedSection(skillText, title) {
  const { body } = parseSkill(skillText || '');
  for (const sec of splitSections(body)) {
    if (sec.title !== title) continue;
    const { execBody } = splitSectionNarrativeAndExec(sec.text);
    if (execBody.length > 0) return true;
  }
  return false;
}

/** @param {string} draftMd from buildDraftFenceSection */
function parseIngestSectionDraft(draftMd) {
  const m = /^##\s+(.+?)\s*\n+([\s\S]*)$/m.exec(String(draftMd || '').trim());
  if (!m) return null;
  return { id: 'ing', title: m[1].trim(), text: m[2].trim() };
}

/**
 * @param {{
 *   skillText: string,
 *   files?: Array<{ path: string, content: string }>,
 *   sections?: Array<{ title: string, hasFence?: boolean }>,
 * }} input
 */
export function planPackScriptIngest(input) {
  const skillText = String(input.skillText || '');
  const fileList = (input.files || []).map((f) => ({
    path: String(f.path || '').replace(/\\/g, '/'),
    content: String(f.content || ''),
  }));
  const routes = parseScriptRouteEntries(skillText);
  const scriptFiles = fileList.filter((f) => /^scripts\/[^/]+\.py$/i.test(f.path));

  /** @type {Array<{ scriptPath: string, sectionTitle: string, invoke: string, scenario: string, reason?: string }>} */
  const planned = [];
  /** @type {Array<{ scriptPath: string, reason: string }>} */
  const blocked = [];

  const seenSection = new Set();
  for (const route of routes) {
    const sectionTitle = sectionTitleForRoute(route);
    const key = `${route.scriptPath}\0${sectionTitle}`;
    if (seenSection.has(key)) continue;
    seenSection.add(key);

    if (skillHasFencedSection(skillText, sectionTitle)) continue;

    const file = fileList.find((f) => f.path === route.scriptPath);
    if (!file) {
      blocked.push({
        scriptPath: route.scriptPath,
        reason: '路由指向的脚本不在上传文件中',
      });
      continue;
    }
    planned.push({
      scriptPath: route.scriptPath,
      sectionTitle,
      invoke: route.invoke,
      scenario: route.scenario,
    });
  }

  for (const f of scriptFiles) {
    const onRoute = routes.some((r) => r.scriptPath === f.path);
    if (!onRoute) {
      blocked.push({
        scriptPath: f.path,
        reason: '未在 MD 路由表中声明（不纳入自动保护）',
      });
    }
  }

  return {
    routeCount: routes.length,
    planned,
    blocked,
    ingestScriptPaths: [...new Set(planned.map((p) => p.scriptPath))],
  };
}

/**
 * @param {{
 *   skillText: string,
 *   files?: Array<{ path: string, content: string }>,
 *   sections?: Array<{ title: string, hasFence?: boolean }>,
 * }} input
 */
export function applyPackScriptIngest(input) {
  const skillText = String(input.skillText || '');
  const fileList = input.files || [];
  const routeTablePreview = input.routeTablePreview === true;
  /** 分析预览：只改路由表，不把 scripts 再抄进正文（逻辑仍在 scripts/ 与打包管道）。 */
  const skipSectionInsert = input.skipSectionInsert === true;
  const plan = planPackScriptIngest(input);

  if (!plan.planned.length) {
    return { skillText, plan, inserted: [], anchorTitle: '' };
  }

  if (skipSectionInsert) {
    const { meta, body } = parseSkill(skillText);
    const sections = splitSections(normalizeSkillBodyForPack(body, meta.name));
    const anchorIdx = findRouteAnchorSectionIndex(sections);
    if (anchorIdx < 0) {
      return { skillText, plan, inserted: [], anchorTitle: '' };
    }
    const anchorTitle = sections[anchorIdx].title;
    const mergedSections = sections.map((s, i) => {
      if (i !== anchorIdx) return s;
      return {
        ...s,
        text: routeTablePreview
          ? rewriteRouteTableCallsForPreview(s.text || '')
          : rewriteRouteTableCallsInMarkdown(s.text || ''),
      };
    });
    const prefix = skillFrontmatterPrefix(skillText);
    return {
      skillText: prefix + joinSectionBodies(mergedSections),
      plan,
      inserted: [],
      anchorTitle,
    };
  }

  const { meta, body } = parseSkill(skillText);
  const sections = splitSections(normalizeSkillBodyForPack(body, meta.name));

  /** @type {Array<{ id: string, title: string, text: string }>} */
  const ingestSections = [];
  /** @type {Array<{ sectionTitle: string, scriptPath: string }>} */
  const inserted = [];

  for (const row of plan.planned) {
    const file = fileList.find(
      (f) => String(f.path || '').replace(/\\/g, '/') === row.scriptPath,
    );
    const pyBody = pythonFenceBodyForIngest(
      row.scriptPath,
      file?.content || '',
      { invoke: row.invoke, scenario: row.scenario },
    );
    const draft = buildDraftFenceSection(
      row.sectionTitle,
      row.scriptPath,
      pyBody,
    );
    const parsed = parseIngestSectionDraft(draft);
    if (!parsed) continue;
    ingestSections.push(parsed);
    inserted.push({
      sectionTitle: row.sectionTitle,
      scriptPath: row.scriptPath,
    });
  }

  const anchorIdx = findRouteAnchorSectionIndex(sections);
  const ingestTitles = new Set(ingestSections.map((s) => s.title));

  let mergedSections;
  let anchorTitle = '';

  if (anchorIdx >= 0) {
    anchorTitle = sections[anchorIdx].title;
    const anchor = { ...sections[anchorIdx] };
    anchor.text = routeTablePreview
      ? rewriteRouteTableCallsForPreview(anchor.text || '')
      : rewriteRouteTableCallsInMarkdown(anchor.text || '');
    const tail = sections.slice(anchorIdx + 1).filter((s) => {
      if (!ingestTitles.has(s.title)) return true;
      const { execBody } = splitSectionNarrativeAndExec(s.text || '');
      return execBody.length > 0;
    });
    mergedSections = [
      ...sections.slice(0, anchorIdx),
      anchor,
      ...ingestSections,
      ...tail,
    ];
  } else {
    mergedSections = [...sections, ...ingestSections];
  }

  const prefix = skillFrontmatterPrefix(skillText);
  const merged = prefix + joinSectionBodies(mergedSections);
  return { skillText: merged, plan, inserted, anchorTitle };
}

/**
 * scripts/*.py 中尚未被路由覆盖、也未手写入围栏的，计入待优化。
 * @param {ReturnType<typeof planPackScriptIngest>} plan
 */
export function pendingScriptCountAfterIngest(plan) {
  return (plan.blocked || []).filter((b) =>
    /^scripts\//.test(b.scriptPath),
  ).length;
}