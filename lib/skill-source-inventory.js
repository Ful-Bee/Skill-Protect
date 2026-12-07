/**
 * 上传文件夹/ZIP 后的「可打包盘点」：目录树 + 章节/sp-exec/脚本 统计。
 * 预设接受形态见返回字段 acceptedPreset。
 */
import {
  normalizeSkillBodyForPack,
  parseSkill,
  splitSections,
} from './core.js';
import { splitSectionNarrativeAndExec } from './script-protect.js';
import { normalizeSkillReferences } from './skill-references.js';
import {
  SKILL_PROTECT_FENCE_MARKDOWN,
  skillProtectFenceOpenRegex,
} from './skill-protect-fence.js';
import { SP_EXEC_PRODUCT_NAME } from './sp-exec-brand.js';
import { countPackAddMarkersInMarkdown } from './pack-add-markers.js';
import { projectedPackAddBlockCount } from './pack-add-preview.js';
import {
  computePostAddCliSummary,
  countPostPackCliFencesInMarkdown,
} from './post-pack-cli.js';
import { buildPackCompliance } from './pack-compliance.js';
import { buildSkillMigrateAssist } from './skill-migrate-assist.js';
import {
  applyPackScriptIngest,
  pendingScriptCountAfterIngest,
  planPackScriptIngest,
} from './skill-pack-ingest.js';
import { countExecSectionsInSkillText } from './pack-change-preview.js';

/** @typedef {'pack' | 'plain' | 'pending' | 'warn' | 'skip'} InventoryTone */

/**
 * @param {string} text
 */
function countSpExecFences(text) {
  const re = skillProtectFenceOpenRegex('g');
  let n = 0;
  const s = String(text || '');
  while (re.exec(s)) n += 1;
  return n;
}

/**
 * @param {string} relPath
 */
function classifyUploadPath(relPath) {
  const p = String(relPath || '').replace(/\\/g, '/').replace(/^\/+/, '');
  const lower = p.toLowerCase();
  if (!p) return { tone: 'skip', role: 'empty', label: '' };
  if (/(^|\/)(node_modules|\.git|dist|__pycache__)(\/|$)/.test(lower)) {
    return { tone: 'skip', role: 'ignored', label: '已忽略' };
  }
  if (/(^|\/)skill\.md$/i.test(p)) {
    return { tone: 'pack', role: 'skill-md', label: '主清单（必选）' };
  }
  if (/^scripts\/.*\.py$/i.test(p)) {
    return {
      tone: 'pending',
      role: 'script-py',
      label: `scripts/*.py（未进约定保护边界则不加密）`,
    };
  }
  if (/^references\/.*\.py$/i.test(p)) {
    return { tone: 'warn', role: 'ref-py', label: '不建议：references 内可执行 py' };
  }
  if (/^references\//i.test(p)) {
    return { tone: 'plain', role: 'ref-plain', label: '明文随包 references/' };
  }
  if (/^skillprotect\//i.test(p) || /^protected\//i.test(p) || /^skill_runtime\//i.test(p)) {
    return { tone: 'warn', role: 'runtime-leak', label: '产物路径，不应作为原文上传' };
  }
  if (/\.(md|json|txt|ya?ml)$/i.test(p) && !/^scripts\//i.test(p)) {
    return { tone: 'plain', role: 'ref-flat', label: '附件（将进 references/）' };
  }
  if (/\.py$/i.test(p)) {
    return {
      tone: 'pending',
      role: 'py-other',
      label: `待确认：请迁入 ${SKILL_PROTECT_FENCE_MARKDOWN} 或 references 说明`,
    };
  }
  return { tone: 'skip', role: 'other', label: '不参与保护' };
}

/**
 * @param {string[]} paths
 * @returns {Array<{ path: string, depth: number, tone: InventoryTone, role: string, label: string }>}
 */
export function buildUploadTreeRows(paths) {
  const unique = [...new Set((paths || []).map((p) => String(p || '').replace(/\\/g, '/')))].sort(
    (a, b) => a.localeCompare(b, 'zh'),
  );
  return unique.map((path) => {
    const depth = path.includes('/') ? path.split('/').length - 1 : 0;
    const { tone, role, label } = classifyUploadPath(path);
    return { path, depth, tone, role, label };
  });
}

/**
 * @param {Array<{ path: string, content: string }>} files
 * @param {string} skillText
 */
export function buildSkillSourceInventory({ skillText, files }) {
  const paths = (files || []).map((f) => f.path);
  const tree = buildUploadTreeRows(paths);

  const { meta, body } = parseSkill(skillText || '');
  const sections = splitSections(normalizeSkillBodyForPack(body, meta.name));

  let spExecFenceCount = 0;
  let sectionsWithExec = 0;
  let narrativeSections = 0;
  let needsFenceSections = 0;
  const sectionRows = [];

  for (const sec of sections) {
    const { execBody, narrative } = splitSectionNarrativeAndExec(sec.text);
    const fences = countSpExecFences(sec.text);
    const hasFence = execBody.length > 0;
    const looksLikeExec =
      !hasFence &&
      (/\bdef\s+\w+\s*\(/.test(sec.text) ||
        /```(?:python|py)\b/i.test(sec.text));
    spExecFenceCount += fences;
    let tone;
    let role;
    let label;
    if (hasFence) {
      sectionsWithExec += 1;
      tone = 'pack';
      role = 'section-exec';
      label = `${SP_EXEC_PRODUCT_NAME} 围栏（${fences || 1} 处，逻辑加密保护）`;
    } else if (looksLikeExec) {
      needsFenceSections += 1;
      tone = 'warn';
      role = 'section-needs-fence';
      label = `节内像可执行代码但无 ${SKILL_PROTECT_FENCE_MARKDOWN}，建议拆成说明 + 围栏`;
    } else {
      narrativeSections += 1;
      tone = 'narrative';
      role = 'section-narrative';
      label = '原文（留在 SKILL.md，无需保护）';
    }
    /** 节标题旁蓝标：仅原文里自带的 CLI 示例；围栏节封装时另插入的 run 行不计入（见汇总芯片）。 */
    const postAddCliBlocks = countPostPackCliFencesInMarkdown(sec.text);
    sectionRows.push({
      title: sec.title,
      tone,
      role,
      label,
      bytes: hasFence ? execBody.length : narrative.length,
      hasFence,
      postAddCliBlocks,
    });
  }

  const packAddMarkerCount = countPackAddMarkersInMarkdown(skillText || '');
  const packIngestEarly = planPackScriptIngest({
    skillText,
    files: files || [],
    sections: sectionRows.map((s) => ({
      title: s.title,
      hasFence: s.hasFence,
    })),
  });
  const ingestMergedText = applyPackScriptIngest({
    skillText,
    files: files || [],
  }).skillText;
  const execSectionCountAfterIngest = countExecSectionsInSkillText(
    ingestMergedText,
  );
  const postAddSummary = computePostAddCliSummary({
    sectionPostAddBlocks: sectionRows.map((s) => s.postAddCliBlocks),
    packAddMarkerCount,
    projectedPackAddCount: projectedPackAddBlockCount(
      execSectionCountAfterIngest,
      packAddMarkerCount,
      { skipRunSectionCount: packIngestEarly.planned.length },
    ),
  });

  const scriptPyFiles = tree.filter((r) => r.role === 'script-py' || r.role === 'py-other');
  const plainRefFiles = tree.filter((r) => r.role === 'ref-plain' || r.role === 'ref-flat');
  const packableFiles = tree.filter((r) => r.tone === 'pack' || r.tone === 'plain');

  const refsForPack = normalizeSkillReferences(
    (files || [])
      .filter((f) => {
        const p = String(f.path || '').replace(/\\/g, '/');
        if (/(^|\/)SKILL\.md$/i.test(p)) return false;
        if (/^scripts\//i.test(p)) return false;
        if (/^skillprotect\//i.test(p) || /^skill_runtime\//i.test(p)) return false;
        return true;
      })
      .map((f) => {
        let path = String(f.path || '').replace(/\\/g, '/');
        if (path.startsWith('references/')) path = path.slice('references/'.length);
        return { path, content: f.content };
      }),
  );

  const migrationAssist = buildSkillMigrateAssist({
    skillText,
    files: files || [],
    sections: sectionRows.map((s) => ({
      title: s.title,
      hasFence: s.hasFence,
    })),
  });

  const packIngest = packIngestEarly;
  const pendingAfterIngest = pendingScriptCountAfterIngest(packIngest);
  const ingestPlannedCount = packIngest.planned.length;

  const treeWithIngest = tree.map((row) => {
    if (row.role !== 'script-py') return row;
    const willIngest = packIngest.planned.some((p) => p.scriptPath === row.path);
    if (!willIngest) return row;
    return {
      ...row,
      tone: 'pack',
      role: 'script-py-ingest',
      label: '约定路由：打包时自动抽取进保护（不落盘明文 scripts）',
    };
  });

  return {
    acceptedPreset:
      `SKILL.md（## 章节 + 可选 ${SKILL_PROTECT_FENCE_MARKDOWN}）+ references/* 明文；路由表指向的 scripts/*.py 可在打包时自动抽取保护。`,
    meta,
    tree: treeWithIngest,
    sections: sectionRows,
    migrationAssist,
    packIngest,
    refsForPack: refsForPack.map((r) => r.path),
    summary: {
      uploadFileCount: tree.filter((r) => r.tone !== 'skip').length,
      packableFileCount: packableFiles.length,
      plainRefFileCount: plainRefFiles.length,
      scriptPyFileCount: scriptPyFiles.length,
      narrativeSectionCount: narrativeSections,
      payloadSectionCount: sectionsWithExec,
      execSectionCount: sectionsWithExec,
      needsFenceSectionCount: needsFenceSections,
      implicitSectionCount: needsFenceSections,
      execSegmentCount: spExecFenceCount || sectionsWithExec,
      pendingScriptCount: pendingAfterIngest,
      ingestPlannedCount,
      packChangeCount: ingestPlannedCount,
      postAddCliCount: postAddSummary.postAddCliCount,
      packCompliance: buildPackCompliance({
        tree: treeWithIngest,
        summary: {
          pendingScriptCount: pendingAfterIngest,
          needsFenceSectionCount: needsFenceSections,
        },
      }),
    },
  };
}

/**
 * 从上传列表拆出打包用 references（排除 scripts/）。
 * @param {Array<{ path: string, content: string }>} files
 */
export function referencesFromUploadFiles(files) {
  return normalizeSkillReferences(
    (files || [])
      .filter((f) => {
        const p = String(f.path || '').replace(/\\/g, '/');
        if (/(^|\/)SKILL\.md$/i.test(p)) return false;
        if (/^scripts\//i.test(p)) return false;
        if (/^skillprotect\//i.test(p) || /^skill_runtime\//i.test(p)) return false;
        return true;
      })
      .map((f) => {
        let path = String(f.path || '').replace(/\\/g, '/');
        if (path.startsWith('references/')) path = path.slice('references/'.length);
        return { path, content: f.content };
      }),
  );
}