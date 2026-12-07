import {
  normalizeSkillBodyForPack,
  parseSkill,
  splitSections,
} from './core.js';
import { wrapPackAddBlock } from './pack-add-markers.js';
import { skillProtectFenceOpenRegex } from './skill-protect-fence.js';

/** 与 buildPublicSkillMd 封装导读一致 */
export const PACK_SKILL_LEAD =
  '**给人看的正文在下文各节。** 终端用户用自然语言与 Agent 交流即可；各节 skill-protect 围栏内的**可执行逻辑**已加密保护在 `SkillProtect/skillProtect.js`，由 Agent 按文末「宿主说明」调用。';

const HOST_PREVIEW =
  '## Skill Protect 宿主说明\n\n' +
  '本技能包采用 **Skill Protect**；**官方入口**为 `SkillProtect/skillProtect.js`（Node CLI）。\n\n' +
  '```bash\nnode SkillProtect/skillProtect.js intro\nnode SkillProtect/skillProtect.js list\n```';

function runPackAddBlock(sectionTitle) {
  return wrapPackAddBlock(
    [
      '```bash',
      `node SkillProtect/skillProtect.js run --section ${JSON.stringify(sectionTitle)} --ctx '{}'`,
      '```',
    ].join('\n'),
  );
}

/**
 * @param {number} execSectionCount
 * @param {number} existingPackAddMarkerCount
 */
export function projectedPackAddBlockCount(
  execSectionCount,
  existingPackAddMarkerCount,
  opts = {},
) {
  if ((existingPackAddMarkerCount || 0) > 0) return 0;
  const skip = Math.max(0, opts.skipRunSectionCount || 0);
  const n = Math.max(0, (execSectionCount || 0) - skip);
  if (!n && skip <= 0) return 0;
  if (!n) return 2;
  return 1 + n + 1;
}

/**
 * 分析预览：在与封装产物相同的位置插入 pack-add 示意（非文末堆叠）。
 * @param {string} skillText
 * @param {{ skipRunSectionTitles?: string[] }} [opts]
 */
export function mergeProjectedPackAddIntoSkillMarkdown(skillText, opts = {}) {
  const raw = String(skillText || '');
  if (!raw || raw.includes('skill-protect:pack-add')) return raw;
  const skipRunForTitles = new Set(
    (opts.skipRunSectionTitles || []).map((t) => String(t || '').trim()).filter(Boolean),
  );

  const { meta, body } = parseSkill(raw);
  const bodyNorm = normalizeSkillBodyForPack(body, meta.name).trim();
  const sections = splitSections(bodyNorm);
  const execTitles = new Set(
    sections
      .filter((s) => skillProtectFenceOpenRegex('').test(s.text))
      .map((s) => s.title),
  );
  const forcePackAddWithoutFences = opts.forcePackAddWithoutFences === true;
  if (!execTitles.size && !forcePackAddWithoutFences) return raw;

  const fenceOpen = skillProtectFenceOpenRegex('');
  const injectRunBeforeFence = (sectionText, title) => {
    const idx = sectionText.search(fenceOpen);
    const run = `${runPackAddBlock(title)}\n\n`;
    if (idx >= 0) {
      return `${sectionText.slice(0, idx).trimEnd()}\n\n${run}${sectionText.slice(idx)}`;
    }
    return `${sectionText.trimEnd()}\n\n${run}`;
  };

  const chunks = [];
  let leadEmitted = false;
  for (const s of sections) {
    if (s.id === 'p') {
      chunks.push(s.text, '', wrapPackAddBlock(PACK_SKILL_LEAD), '');
      leadEmitted = true;
      continue;
    }
    if (!leadEmitted) {
      chunks.push(wrapPackAddBlock(PACK_SKILL_LEAD), '');
      leadEmitted = true;
    }
    chunks.push(`## ${s.title}`, '');
    let sectionBody = s.text;
    if (execTitles.has(s.title) && !skipRunForTitles.has(s.title)) {
      sectionBody = injectRunBeforeFence(sectionBody, s.title);
    }
    chunks.push(sectionBody, '');
  }
  chunks.push(wrapPackAddBlock(HOST_PREVIEW), '');

  const bodyOut = chunks.join('\n').trimEnd() + '\n';

  const fm = /^---\r?\n[\s\S]*?\r?\n---\r?\n?/.exec(raw);
  const prefix = fm ? `${fm[0].trimEnd()}\n\n` : '';
  return prefix + bodyOut;
}