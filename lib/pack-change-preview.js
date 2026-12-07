/**
 * 分析预览：展示打包期变更（scripts ingest）+ 保护后-新增示意。
 */
import {
  normalizeSkillBodyForPack,
  parseSkill,
  splitSections,
} from './core.js';
import { mergeProjectedPackAddIntoSkillMarkdown } from './pack-add-preview.js';
import { splitSectionNarrativeAndExec } from './script-protect.js';
import { applyPackScriptIngest } from './skill-pack-ingest.js';

/** @param {string} skillText */
export function countExecSectionsInSkillText(skillText) {
  const { meta, body } = parseSkill(skillText || '');
  const sections = splitSections(normalizeSkillBodyForPack(body, meta.name));
  let n = 0;
  for (const sec of sections) {
    const { execBody } = splitSectionNarrativeAndExec(sec.text);
    if (execBody.length > 0) n += 1;
  }
  return n;
}

/**
 * @param {string} skillText
 * @param {Array<{ path: string, content: string }>} [files]
 */
export function mergePackChangePreviewIntoSkillMarkdown(skillText, files) {
  const raw = String(skillText || '');
  if (!raw) return raw;
  const ingested = applyPackScriptIngest({
    skillText: raw,
    files: files || [],
    routeTablePreview: true,
    skipSectionInsert: true,
  });
  const planned = ingested.plan?.planned || [];
  const skipRunSectionTitles = planned.map((p) => p.sectionTitle);
  return mergeProjectedPackAddIntoSkillMarkdown(ingested.skillText, {
    skipRunSectionTitles,
    forcePackAddWithoutFences: planned.length > 0,
  });
}