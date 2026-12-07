<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from "vue";
import JSZip from "jszip";
import {
  analyzeSkillForDemo,
  packageSkillForDemo,
  builtFileBytes,
  normalizeUploadPaths,
  referencesFromUploadFiles,
  buildSourceBrowserFlatList,
  hardenBuiltBlackbox,
  mergePackChangePreviewIntoSkillMarkdown,
} from "./skill-protect-core.js";
import { spTemplateDemoBundle } from "../examples/sp-template-demo/demo-bundle.js";
import { pySkillSourceBundle } from "../examples/py-skill-source/demo-bundle.js";
import { pySkillGapBundle } from "../examples/py-skill-gap-source/demo-bundle.js";
import { converterSkillBundle } from "../examples/skillprotect-converter-skill/demo-bundle.js";
import { englishDemoBundle } from "./english-demo-bundle.js";
import { COPY, initialLang } from "./i18n.js";
import {
  buildFixedPackPayload,
  formatBytes,
  packServiceEnabled,
  packSource,
  recordDemoVisit,
  submitDemoIntent,
} from "./api.js";
import { delay, fireConfetti } from "./confetti.js";
import { isMarkdownPath, markdownSectionHeadingId } from "./markdown.js";
import MdView from "./MdView.vue";
import {
  REWRITE_LEARN_EXAMPLES,
  REWRITE_LEARN_INTRO,
  REWRITE_LEARN_WHY,
} from "./rewrite-learn-doc.js";

const lang = ref(initialLang());
const t = computed(() => COPY[lang.value] || COPY.zh);

const INV_TONE_BADGE = {
  pack: "invBadgePack",
  plain: "invBadgePlain",
  narrative: "invBadgeNarrative",
  pending: "invBadgePending",
  warn: "invBadgeWarn",
};
const INV_TONE_TEACH = {
  pack: "invTeachPack",
  plain: "invTeachPlain",
  narrative: "invTeachNarrative",
  pending: "invTeachPending",
  warn: "invTeachWarn",
};
/** @param {string} tone */
function invBadgeShort(tone) {
  const key = INV_TONE_BADGE[tone];
  return key ? t.value[key] : "";
}

/** @param {string} tone @param {string} [detail] */
function invBadgeTeach(tone, detail = "") {
  const key = INV_TONE_TEACH[tone];
  const base = key ? t.value[key] : "";
  const extra = String(detail || "").trim();
  if (base && extra) return `${base}\n${extra}`;
  return extra || base;
}

const STEPS = computed(() => [
  { id: "work", label: t.value.stepWork, desc: t.value.stepWorkDesc },
  { id: "done", label: t.value.stepDone, desc: t.value.stepDoneDesc },
]);

const step = ref("work");
const protecting = ref(false);
const packing = ref(false);
const ingesting = ref(false);
const stepIndex = computed(() =>
  STEPS.value.findIndex((s) => s.id === step.value),
);
const sourceName = ref("");
const skillText = ref("");
const sourceRefs = ref([]);
const originalFiles = ref([]);
const inputKind = ref("");
const parsed = ref(null);
const result = ref(null);
const error = ref("");
const notice = ref("");
const protectInfo = ref("");
const serviceDown = ref(false);
const packReady = computed(() => packServiceEnabled() && !serviceDown.value);
const dragOver = ref(false);
const showOriginalRaw = ref(false);
const donePreviewRaw = ref(false);
const sourceFocusPath = ref("");
/** @type {import('vue').Ref<'overview' | 'browse'>} */
const analyzeView = ref("overview");
/** @type {import('vue').Ref<null | 'exec' | 'plain' | 'pending' | 'postAdd' | 'packChange' | 'warn'>} */
const analyzeMetricFocus = ref(null);
const activeFile = ref("SKILL.md");
const folderInput = ref(null);
const zipInput = ref(null);
const mdInput = ref(null);
const progress = ref(0);
const progressLabel = computed(() => {
  if (packing.value) return t.value.packingWait;
  if (progress.value < 25) return t.value.progressRead;
  if (progress.value < 55) return t.value.progressAnalyze;
  if (progress.value < 80) return t.value.progressBuild;
  return t.value.progressWrite;
});
const packCelebrate = ref(false);
const highlightDownload = ref(false);
const intent = ref("");
const partnerKind = ref("consult");
const person = ref("");
const org = ref("");
const contact = ref("");
const note = ref("");
const intentSent = ref("");
const intentHint = ref("");
const plan1FigureZoomOpen = ref(false);

function openPlan1FigureZoom() {
  plan1FigureZoomOpen.value = true;
  nextTick(() => {
    document.querySelector(".figure-lightbox")?.focus();
  });
}

function closePlan1FigureZoom() {
  plan1FigureZoomOpen.value = false;
}

function onPlan1FigureZoomKey(e) {
  if (e.key === "Escape") closePlan1FigureZoom();
}
const isLocalDev = computed(() => {
  if (typeof window === "undefined") return false;
  const h = window.location.hostname;
  return h === "localhost" || h === "127.0.0.1";
});

const publicEmail = computed(
  () =>
    String(import.meta.env.VITE_VALUEJS_CONTACT_EMAIL || "").trim() ||
    "634688344@qq.com",
);
const wechatQrUrl = `${import.meta.env.BASE_URL}wechat.jpg`;
const rewritePlanFigureUrl = `${import.meta.env.BASE_URL}rewrite-plan1-assistant-example.jpg`;
const showPackOverlay = computed(() => protecting.value || packCelebrate.value);
const overlayTitle = computed(() => {
  if (packCelebrate.value) return t.value.protectSuccess;
  if (packing.value) return t.value.progressPack;
  return t.value.protecting;
});
const overlayAriaLabel = computed(() => {
  if (packCelebrate.value) return t.value.protectSuccess;
  if (packing.value) return t.value.packing;
  return overlayTitle.value;
});
const showOverlaySub = computed(() => {
  if (packCelebrate.value || packing.value) return false;
  return Boolean(protectInfo.value);
});
const sourceBytes = computed(() => new Blob([skillText.value]).size);
const sourcePreviewPath = computed(() => sourceFocusPath.value || "SKILL.md");
const sourcePreviewContent = computed(() => {
  if (sourceFocusPath.value) {
    const f = originalFiles.value.find((x) => x.path === sourceFocusPath.value);
    return f?.content ?? "";
  }
  return skillText.value;
});
const sourcePreviewMarkdown = computed(() => {
  const base = sourcePreviewContent.value;
  if (showOriginalRaw.value || step.value !== "work") return base;
  if (!isMarkdownPath(sourcePreviewPath.value)) return base;
  if (!/(^|\/)SKILL\.md$/i.test(sourcePreviewPath.value)) return base;
  return mergePackChangePreviewIntoSkillMarkdown(base, originalFiles.value);
});
const sourcePreviewIsMd = computed(() =>
  isMarkdownPath(sourcePreviewPath.value),
);
const activePreviewIsMd = computed(() => isMarkdownPath(activeFile.value));
const inventorySummary = computed(
  () => parsed.value?.inventory?.summary ?? null,
);
const packBlocked = computed(
  () => (inventorySummary.value?.packCompliance?.optimizeItemCount ?? 0) > 0,
);
const rewriteLearnOpen = ref(false);
const rewriteSuggestPulse = ref(false);
/** @type {ReturnType<typeof setTimeout> | null} */
let rewriteSuggestPulseTimer = null;

watch(parsed, () => {
  rewriteLearnOpen.value = false;
  rewriteSuggestPulse.value = false;
  if (rewriteSuggestPulseTimer) {
    clearTimeout(rewriteSuggestPulseTimer);
    rewriteSuggestPulseTimer = null;
  }
});

/** @type {import('vue').ComputedRef<Array<{ kind: 'summary' | 'path' | 'fence', text: string }>>} */
const migrateDetectLines = computed(() => {
  const assist = parsed.value?.inventory?.migrationAssist;
  if (!assist) return [];
  const out = [];
  const pendingCount = assist.pendingScriptMigrationCount ?? 0;
  if (pendingCount > 0) {
    out.push({
      kind: "summary",
      text: t.value.rewriteDetectPending.replace("{n}", String(pendingCount)),
    });
    for (const m of assist.scriptMigrations ?? []) {
      if (m.status === "pending") {
        out.push({ kind: "path", text: m.scriptPath });
      }
    }
  }
  const items = assist.checklistItems ?? [];
  if (items.some((i) => i.id === "need-fence")) {
    out.push({ kind: "fence", text: t.value.rewriteDetectNeedFence });
  }
  const c = parsed.value?.inventory?.summary?.packCompliance;
  if (c?.needsFenceSectionCount && !items.some((i) => i.id === "need-fence")) {
    out.push({
      kind: "fence",
      text: t.value.rewriteDetectNeedFenceInline.replace(
        "{n}",
        String(c.needsFenceSectionCount),
      ),
    });
  }
  if (c?.warnFileCount) {
    out.push({
      kind: "warn",
      text: t.value.rewriteDetectRefPy.replace("{n}", String(c.warnFileCount)),
    });
  }
  return out;
});

const hasRewriteWork = computed(() => {
  if (migrateDetectLines.value.length > 0) return true;
  const c = parsed.value?.inventory?.summary?.packCompliance;
  return c?.status === "optimize";
});
const packComplianceTeach = computed(() => {
  const c = inventorySummary.value?.packCompliance;
  if (!c) return "";
  if (c.status === "pass") return t.value.invPackComplianceTeachPass;
  const parts = [];
  if (c.pendingScriptCount) {
    parts.push(`${t.value.invPendingShort} ×${c.pendingScriptCount}`);
  }
  if (c.needsFenceSectionCount) {
    parts.push(`缺围栏章节 ×${c.needsFenceSectionCount}`);
  }
  if (c.warnFileCount) {
    parts.push(`路径告警 ×${c.warnFileCount}`);
  }
  return parts.length
    ? `${t.value.invPackComplianceTeachOptimize} ${parts.join("；")}`
    : t.value.invPackComplianceTeachOptimize;
});
/** @type {import('vue').Ref<Record<string, boolean>>} */
const collapsedFolders = ref({});
const sourceBrowserRows = computed(() => {
  const tree = parsed.value?.inventory?.tree;
  if (!tree?.length) return [];
  return buildSourceBrowserFlatList(tree, collapsedFolders.value);
});

function isSourceFolderCollapsed(folderPath) {
  return !!collapsedFolders.value[folderPath];
}

function toggleSourceFolder(folderPath) {
  collapsedFolders.value = {
    ...collapsedFolders.value,
    [folderPath]: !collapsedFolders.value[folderPath],
  };
}

const ORIGINAL = "__original__";

function setAnalyzeView(view) {
  analyzeView.value = view;
  analyzeMetricFocus.value = null;
  if (view === "browse") {
    sourceFocusPath.value = "";
    showOriginalRaw.value = false;
  }
}

/** @param {{ role?: string; postAddCliBlocks?: number }} section @param {'exec' | 'plain' | 'pending' | 'postAdd' | 'warn'} key */
function sectionMatchesMetric(section, key) {
  if (key === "exec") return section.role === "section-exec";
  if (key === "postAdd") return (section.postAddCliBlocks || 0) > 0;
  if (key === "warn") return section.role === "section-needs-fence";
  return false;
}

/** @param {{ tone?: string }} node @param {'exec' | 'plain' | 'pending' | 'warn'} key */
function fileMatchesMetric(node, key) {
  if (key === "plain") return node.tone === "plain";
  if (key === "pending") return node.tone === "pending";
  if (key === "warn") return node.tone === "warn";
  return false;
}

/** @param {'plain' | 'pending' | 'warn'} tone */
function expandFoldersForFileTone(tone) {
  const tree = parsed.value?.inventory?.tree || [];
  const next = { ...collapsedFolders.value };
  for (const row of tree) {
    if (row.tone !== tone) continue;
    const parts = String(row.path).split("/").filter(Boolean);
    for (let i = 1; i < parts.length; i++) {
      const folderPath = parts.slice(0, i).join("/");
      next[folderPath] = false;
    }
  }
  collapsedFolders.value = next;
}

function scrollAnalyzeTarget(id) {
  nextTick(() => {
    document.getElementById(id)?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  });
}

function skillMdPath() {
  const f = originalFiles.value.find((x) =>
    /(^|\/)SKILL\.md$/i.test(String(x.path || "")),
  );
  return f?.path || "SKILL.md";
}

/** @param {'exec' | 'postAdd'} key */
function sectionTitlesForMetric(key) {
  const sections = parsed.value?.inventory?.sections || [];
  if (key === "exec") {
    return sections
      .filter((s) => s.role === "section-exec")
      .map((s) => s.title);
  }
  if (key === "postAdd") {
    return sections
      .filter((s) => (s.postAddCliBlocks || 0) > 0)
      .map((s) => s.title);
  }
  return [];
}

function clearMetricScrollHighlights() {
  document
    .querySelectorAll(".metric-scroll-target")
    .forEach((el) => el.classList.remove("metric-scroll-target"));
}

function scrollSkillPreviewToFirstPackAdd() {
  nextTick(() => {
    nextTick(() => {
      clearMetricScrollHighlights();
      const el = document.querySelector(".md-body .md-pack-add-block");
      if (!el) return;
      el.classList.add("metric-scroll-target");
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

/** @param {string} title @param {'exec' | 'postAdd'} kind */
function scrollSkillPreviewToSection(title, kind) {
  if (!title) return;
  nextTick(() => {
    nextTick(() => {
      clearMetricScrollHighlights();
      const id = markdownSectionHeadingId(title);
      const head = document.getElementById(id);
      let target = head;
      if (head) {
        const want = kind === "postAdd" ? "md-post-pack-fence" : "md-sp-fence";
        let sib = head.nextElementSibling;
        while (sib && !sib.classList?.contains(want)) {
          sib = sib.nextElementSibling;
        }
        if (sib) target = sib;
      }
      if (!target) return;
      target.classList.add("metric-scroll-target");
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    });
  });
}

function focusPackCompliance() {
  const c = inventorySummary.value?.packCompliance;
  if (!c || c.status !== "optimize") return;
  if (c.pendingScriptCount > 0) {
    focusAnalyzeMetric("pending");
    return;
  }
  if (c.warnFileCount > 0) {
    focusAnalyzeMetric("warn");
    return;
  }
  if (c.needsFenceSectionCount > 0) {
    analyzeView.value = "browse";
    analyzeMetricFocus.value = "warn";
    focusSourcePath(skillMdPath());
    const sec = parsed.value?.inventory?.sections?.find(
      (s) => s.role === "section-needs-fence",
    );
    if (sec?.title) scrollSkillPreviewToSection(sec.title, "exec");
    return;
  }
}

function packChangeSectionTitles() {
  const planned = parsed.value?.inventory?.packIngest?.planned;
  if (!planned?.length) return [];
  return planned.map((p) => p.sectionTitle);
}

/** @param {'exec' | 'plain' | 'pending' | 'postAdd' | 'packChange' | 'warn'} key */
function focusAnalyzeMetric(key) {
  if (analyzeMetricFocus.value === key) {
    analyzeMetricFocus.value = null;
    clearMetricScrollHighlights();
    return;
  }
  analyzeMetricFocus.value = key;
  if (key === "exec" || key === "postAdd" || key === "packChange") {
    analyzeView.value = "browse";
    focusSourcePath(skillMdPath());
    if (key === "postAdd") {
      scrollSkillPreviewToFirstPackAdd();
    } else if (key === "packChange") {
      scrollSkillPreviewToSection(packChangeSectionTitles()[0], "exec");
    } else {
      scrollSkillPreviewToSection(sectionTitlesForMetric(key)[0], key);
    }
    return;
  }
  if (key === "warn") {
    analyzeView.value = "browse";
    const c = inventorySummary.value?.packCompliance;
    if (c?.warnFileCount) {
      expandFoldersForFileTone("warn");
      const first = parsed.value?.inventory?.tree?.find(
        (r) => r.tone === "warn",
      );
      if (first?.path) focusSourcePath(first.path);
      scrollAnalyzeTarget("analyze-focus-tree");
      return;
    }
    focusSourcePath(skillMdPath());
    const sec = parsed.value?.inventory?.sections?.find(
      (s) => s.role === "section-needs-fence",
    );
    if (sec?.title) scrollSkillPreviewToSection(sec.title, "exec");
    return;
  }
  analyzeView.value = "browse";
  expandFoldersForFileTone(key);
  const first = parsed.value?.inventory?.tree?.find((r) => r.tone === key);
  if (first?.path) focusSourcePath(first.path);
  scrollAnalyzeTarget("analyze-focus-tree");
}

function focusSourcePath(path) {
  if (!originalFiles.value.some((f) => f.path === path)) return;
  sourceFocusPath.value = path;
  showOriginalRaw.value = false;
}
let progressTimer = null;

watch(
  () => parsed.value?.inventory?.tree,
  () => {
    collapsedFolders.value = {};
    analyzeMetricFocus.value = null;
  },
);

watch(
  lang,
  (value) => {
    localStorage.setItem("skill-protect.lang", value);
    document.documentElement.lang = value === "zh" ? "zh-CN" : "en";
    document.title =
      value === "zh" ? "Skill Protect · 加密保护" : "Skill Protect";
    if (
      inputKind.value === "example" &&
      (sourceName.value === "客户续增洞察" ||
        sourceName.value === "Customer Renewal Insights")
    ) {
      loadExamplePyRaw();
    }
  },
  { immediate: true },
);

function setLang(next) {
  lang.value = next;
}

function setStep(id) {
  const next = STEPS.value.findIndex((s) => s.id === id);
  if (next >= 0 && next <= stepIndex.value) step.value = id;
}

function startProgress() {
  progress.value = 6;
  clearInterval(progressTimer);
  progressTimer = setInterval(() => {
    if (progress.value >= 96 || !showPackOverlay.value) return;
    const remaining = 97 - progress.value;
    progress.value += Math.max(1, Math.round(remaining * 0.06));
  }, 360);
}

const INGEST_SKIP_RE =
  /(?:^|\/)(?:node_modules|\.git|dist|\.cursor|coverage|__pycache__)(?:\/|$)/i;
const INGEST_MAX_FILES = 800;
const INGEST_MAX_FILE_BYTES = 2 * 1024 * 1024;

function shouldIngestPath(rel) {
  const p = String(rel || "").replace(/\\/g, "/");
  if (!p || INGEST_SKIP_RE.test(p)) return false;
  const base = p.split("/").pop() || "";
  if (base.startsWith(".")) return false;
  return true;
}

async function ingest(pairs) {
  error.value = "";
  notice.value = "";
  result.value = null;
  parsed.value = null;
  showOriginalRaw.value = false;
  sourceFocusPath.value = "";
  analyzeView.value = "overview";
  originalFiles.value = [];
  skillText.value = "";
  sourceRefs.value = [];
  sourceName.value = "";
  const filtered = pairs.filter(({ path, file }) =>
    shouldIngestPath(path || file?.name || ""),
  );
  if (!filtered.length) {
    error.value =
      "未找到可读取的文件（已跳过 node_modules / .git / dist 等）。";
    return;
  }
  if (filtered.length > INGEST_MAX_FILES) {
    error.value = `文件过多（${filtered.length}），请只选择 Skill 根目录或压缩为 ZIP（上限 ${INGEST_MAX_FILES}）。`;
    return;
  }

  let zip = null;
  inputKind.value =
    pairs.length === 1 && /\.zip$/i.test(pairs[0].file.name)
      ? "zip"
      : pairs.length === 1 && /\.md$/i.test(pairs[0].file.name)
        ? "single"
        : "folder";
  if (inputKind.value === "zip") {
    try {
      zip = await JSZip.loadAsync(await pairs[0].file.arrayBuffer());
    } catch (e) {
      error.value = "ZIP 解析失败：" + e.message;
      return;
    }
  }

  let skillFile = null;
  if (zip) {
    for (const [p, entry] of Object.entries(zip.files)) {
      if (entry.dir) continue;
      if (!shouldIngestPath(p)) continue;
      const content = await entry.async("string");
      originalFiles.value.push({ path: p.replace(/^\/+/, ""), content });
      if (/(^|\/)SKILL\.md$/i.test(p))
        skillFile = { name: p.split("/").pop(), content };
    }
    sourceName.value = pairs[0].file.name.replace(/\.zip$/i, "");
  } else {
    for (const { file, path } of filtered) {
      const rel = path || file.name;
      if (file.size > INGEST_MAX_FILE_BYTES) continue;
      const content = await file.text();
      originalFiles.value.push({ path: rel, content });
      if (/(^|\/)SKILL\.md$/i.test(rel))
        skillFile = { name: file.name, content };
    }
    const first = filtered[0].path || filtered[0].file.name;
    sourceName.value = first.includes("/")
      ? first.split("/")[0]
      : pairs.length === 1
        ? pairs[0].file.name
        : "skill";
  }

  if (!skillFile) {
    error.value = "未找到 SKILL.md，请选择包含 SKILL.md 的文件夹或 ZIP。";
    return;
  }
  originalFiles.value = normalizeUploadPaths(originalFiles.value);
  const skillNorm = originalFiles.value.find((f) =>
    /^SKILL\.md$/i.test(f.path),
  );
  if (skillNorm) skillFile = { name: "SKILL.md", content: skillNorm.content };
  skillText.value = skillFile.content;
  sourceRefs.value = referencesFromUploadFiles(originalFiles.value);
  try {
    await Promise.resolve();
    parsed.value = analyzeSkillForDemo({
      skillText: skillText.value,
      references: sourceRefs.value,
      files: originalFiles.value,
    });
    analyzeView.value = "overview";
  } catch (e) {
    error.value = e.message;
    sourceName.value = "";
    skillText.value = "";
  }
}

async function readFiles(fileList) {
  ingesting.value = true;
  try {
    await ingest(
      Array.from(fileList || []).map((file) => ({
        file,
        path: file.webkitRelativePath || file.name,
      })),
    );
  } catch (e) {
    error.value = e?.message || String(e);
  } finally {
    ingesting.value = false;
  }
}

async function onPick(e) {
  await readFiles(e.target.files);
  e.target.value = "";
}

function walkEntry(entry, prefix, out) {
  return new Promise((resolve) => {
    const rel = prefix ? prefix + "/" + entry.name : entry.name;
    if (entry.isFile) {
      entry.file(
        (file) => {
          out.push({ file, path: rel });
          resolve();
        },
        () => resolve(),
      );
    } else if (entry.isDirectory) {
      const reader = entry.createReader();
      const readBatch = () =>
        reader.readEntries(
          async (batch) => {
            if (!batch.length) {
              resolve();
              return;
            }
            for (const child of batch) await walkEntry(child, rel, out);
            readBatch();
          },
          () => resolve(),
        );
      readBatch();
    } else resolve();
  });
}

async function onDrop(e) {
  dragOver.value = false;
  const entries = Array.from(e.dataTransfer.items || [])
    .map((i) => (i.webkitGetAsEntry ? i.webkitGetAsEntry() : null))
    .filter(Boolean);
  if (entries.some((en) => en.isDirectory)) {
    const out = [];
    for (const entry of entries) await walkEntry(entry, "", out);
    if (!out.length) {
      error.value = "拖入的文件夹为空。";
      return;
    }
    ingesting.value = true;
    try {
      await ingest(out);
    } catch (e) {
      error.value = e?.message || String(e);
    } finally {
      ingesting.value = false;
    }
  } else {
    await readFiles(e.dataTransfer.files);
  }
}

function applyExampleBundle(bundle, label) {
  error.value = "";
  notice.value = "";
  result.value = null;
  showOriginalRaw.value = false;
  sourceFocusPath.value = "";
  analyzeView.value = "overview";
  sourceName.value = label;
  inputKind.value = "example";
  skillText.value = bundle.skillText;
  originalFiles.value = bundle.files.slice();
  sourceRefs.value = bundle.references.slice();
  try {
    parsed.value = analyzeSkillForDemo({
      skillText: skillText.value,
      references: sourceRefs.value,
      files: originalFiles.value,
    });
  } catch (e) {
    error.value = e.message;
    sourceName.value = "";
    skillText.value = "";
  }
}

function loadExampleStandard() {
  applyExampleBundle(spTemplateDemoBundle, "销售商机打分");
}

function loadExamplePyRaw() {
  if (lang.value === "en") {
    applyExampleBundle(englishDemoBundle, "Customer Renewal Insights");
    return;
  }
  applyExampleBundle(pySkillSourceBundle, "客户续增洞察");
}

function loadExamplePyGap() {
  applyExampleBundle(pySkillGapBundle, "团队周报汇总");
}

async function doProtect(forceOriginal = false) {
  error.value = "";
  notice.value = "";
  protecting.value = true;
  if (forceOriginal) {
    await downloadOriginalZip();
    notice.value = t.value.originalDone;
    protecting.value = false;
    return;
  }
  result.value = null;
  protectInfo.value = t.value.protecting;
  progress.value = 0;
  startProgress();
  try {
    await delay(80);
    progress.value = Math.max(progress.value, 42);
    const out = packageSkillForDemo({
      skillText: skillText.value,
      references: sourceRefs.value,
      files: originalFiles.value,
    });
    let built = out.result;
    let packInfo = out.packInfo || {};
    if (packServiceEnabled() && !serviceDown.value) {
      progress.value = Math.max(progress.value, 62);
      packing.value = true;
      packInfo = await hardenBuiltBlackbox(built, packSource, (p) =>
        buildFixedPackPayload({
          ...p,
          valueJsSecurityTier: built.valueJsSecurityTier,
        }),
      );
      packing.value = false;
    }
    result.value = built;
    activeFile.value = "SkillProtect/skillProtect.js";
    const tierNote = packInfo.shimPolicyPinned
      ? ` · ${t.value.shimPinned}`
      : "";
    protectInfo.value = `${formatBytes(packInfo.outputBytes || 0)} · ${packInfo.durationMs || 0} ms${tierNote}`;
    progress.value = 100;
    packCelebrate.value = true;
    try {
      fireConfetti();
      await delay(2600);
    } finally {
      packCelebrate.value = false;
      highlightDownload.value = true;
      step.value = "done";
    }
  } catch (e) {
    error.value = e?.message || String(e);
    result.value = null;
    if (e?.serviceDown) serviceDown.value = true;
    packCelebrate.value = false;
    progress.value = 0;
    nextTick(() => {
      document
        .querySelector(".banner-error")
        ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    });
  } finally {
    packing.value = false;
    protecting.value = false;
    clearInterval(progressTimer);
  }
}

const activeContent = computed(() => {
  if (activeFile.value === ORIGINAL) return skillText.value;
  if (!result.value) return "";
  const f = result.value.files.find((f) => f.path === activeFile.value);
  return f ? f.content : "";
});

const totalBytes = computed(() =>
  result.value
    ? result.value.files.reduce((n, f) => n + new Blob([f.content]).size, 0)
    : 0,
);

const baseName = computed(() =>
  (result.value?.meta.name || sourceName.value || "skill").replace(
    /（.*?）|\s/g,
    "",
  ),
);

const wrapDir = computed(() => {
  const name = (result.value?.meta.name || sourceName.value || "skill").replace(
    /（.*?）|\s/g,
    "",
  );
  return (inputKind.value === "folder" || inputKind.value === "example") && name
    ? name.replace(/[\\/:*?"<>|]/g, "_") + "/"
    : "";
});

function saveBlob(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

async function downloadZip() {
  if (!result.value) return;
  highlightDownload.value = false;
  const zip = new JSZip();
  for (const f of result.value.files)
    zip.file(wrapDir.value + f.path, builtFileBytes(f), { binary: true });
  saveBlob(
    await zip.generateAsync({ type: "blob" }),
    baseName.value + "-protected.zip",
  );
}

async function downloadOriginalZip() {
  if (!originalFiles.value.length) {
    error.value = "没有可输出的原文文件，请重新上传。";
    return;
  }
  const zip = new JSZip();
  for (const f of originalFiles.value)
    zip.file(wrapDir.value + f.path, f.content);
  saveBlob(
    await zip.generateAsync({ type: "blob" }),
    baseName.value + "-original.zip",
  );
}

async function downloadConverterSkillZip() {
  const zip = new JSZip();
  const root = String(
    converterSkillBundle.zipFolderName || "skillprotect转化skill",
  )
    .replace(/\/+$/, "")
    .replace(/\\/g, "/");
  for (const f of converterSkillBundle.files || []) {
    const rel = String(f.path || "").replace(/^\/+/, "");
    if (!rel) continue;
    zip.file(`${root}/${rel}`, f.content ?? "");
  }
  saveBlob(
    await zip.generateAsync({ type: "blob" }),
    `${converterSkillBundle.zipBaseName}.zip`,
  );
}

function focusRewriteSuggest() {
  if (!parsed.value || !hasRewriteWork.value) return;
  analyzeView.value = "overview";
  rewriteLearnOpen.value = false;
  analyzeMetricFocus.value = null;
  if (rewriteSuggestPulseTimer) clearTimeout(rewriteSuggestPulseTimer);
  rewriteSuggestPulse.value = false;
  nextTick(() => {
    rewriteSuggestPulse.value = true;
    document
      .querySelector(".migrate-assist.overview-block")
      ?.scrollIntoView({ behavior: "smooth", block: "center" });
    rewriteSuggestPulseTimer = setTimeout(() => {
      rewriteSuggestPulse.value = false;
      rewriteSuggestPulseTimer = null;
    }, 4200);
  });
}

function onBuildStartClick() {
  if (packBlocked.value) {
    focusRewriteSuggest();
    return;
  }
  doProtect();
}

function openRewriteLearnDoc() {
  analyzeView.value = "overview";
  rewriteLearnOpen.value = true;
  nextTick(() => {
    document
      .querySelector(".rewrite-learn-doc")
      ?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  });
}

function closeRewriteLearnDoc() {
  rewriteLearnOpen.value = false;
}

function downloadSingleMd() {
  if (!result.value) return;
  const f = result.value.files.find((x) => x.path === "SKILL.md");
  if (f)
    saveBlob(
      new Blob([f.content], { type: "text/markdown" }),
      baseName.value + "-protected.md",
    );
}

function resetIntent() {
  intent.value = "";
  intentSent.value = "";
  intentHint.value = "";
  note.value = "";
  person.value = "";
  org.value = "";
  contact.value = "";
  partnerKind.value = "consult";
}

function openIntent(id) {
  intent.value = id;
  intentSent.value = "";
  intentHint.value = "";
}

async function submitIntent() {
  intentHint.value = "";
  try {
    await submitDemoIntent({
      intent: intent.value,
      kind: intent.value === "partner" ? partnerKind.value : "",
      name: person.value,
      org: org.value,
      contact: contact.value,
      note: note.value,
      sourceName: sourceName.value,
    });
    intentSent.value = intent.value;
  } catch (e) {
    intentHint.value = e?.message || String(e);
  }
}

function again() {
  step.value = "work";
  sourceName.value = "";
  skillText.value = "";
  sourceRefs.value = [];
  originalFiles.value = [];
  parsed.value = null;
  result.value = null;
  error.value = "";
  notice.value = "";
  protectInfo.value = "";
  progress.value = 0;
  showOriginalRaw.value = false;
  donePreviewRaw.value = false;
  sourceFocusPath.value = "";
  analyzeView.value = "overview";
  activeFile.value = "SKILL.md";
  packCelebrate.value = false;
  highlightDownload.value = false;
  resetIntent();
}

onMounted(() => {
  recordDemoVisit();
});

onUnmounted(() => clearInterval(progressTimer));
</script>

<template>
  <div class="flow wide">
    <header class="card hero">
      <div>
        <h1>{{ t.title }}</h1>
        <p class="muted sub">{{ t.subLead }}</p>
      </div>
      <div class="hero-side">
        <div class="langs" role="group">
          <button
            type="button"
            :class="{ on: lang === 'zh' }"
            @click="setLang('zh')"
          >
            中文
          </button>
          <button
            type="button"
            :class="{ on: lang === 'en' }"
            @click="setLang('en')"
          >
            EN
          </button>
        </div>
        <div class="pill" :class="{ bad: !packReady }">
          {{ packReady ? t.ready : t.unavailable }}
        </div>
      </div>
    </header>

    <div class="content">
      <div class="workspace">
        <div class="main-col">
          <ol class="stepper">
            <li
              v-for="(s, i) in STEPS"
              :key="s.id"
              :class="{ active: s.id === step, done: i < stepIndex }"
            >
              <button
                type="button"
                :disabled="i > stepIndex"
                @click="setStep(s.id)"
              >
                <span class="idx">{{ i + 1 }}</span>
                <span
                  ><strong>{{ s.label }}</strong
                  ><small>{{ s.desc }}</small></span
                >
              </button>
            </li>
          </ol>

          <main class="card stage">
            <div class="panel-scroll">
              <section
                v-if="step === 'work'"
                class="panel work-flow"
                :class="{ 'panel-analyze': parsed }"
              >
                <article
                  class="biz-zone"
                  :class="{ 'biz-zone-compact': parsed }"
                >
                  <header class="biz-zone-head">
                    <div>
                      <h2 class="biz-zone-title">{{ t.zoneImportTitle }}</h2>
                      <p class="muted biz-zone-lead">{{ t.chooseLead }}</p>
                    </div>
                  </header>
                  <div
                    class="biz-zone-body"
                    :class="{ 'biz-zone-body-compact': parsed }"
                  >
                    <div class="work-upload">
                      <div
                        class="drop"
                        :class="{ over: dragOver, filled: !!skillText }"
                        @dragenter.prevent="dragOver = true"
                        @dragover.prevent="dragOver = true"
                        @dragleave.prevent="dragOver = false"
                        @drop.prevent="onDrop"
                      >
                        <strong>{{ sourceName || t.dropEmpty }}</strong>
                        <span class="muted">{{
                          sourceName ? formatBytes(sourceBytes) : t.dropHint
                        }}</span>
                      </div>
                      <div class="actions">
                        <button
                          class="btn btn-has-icon"
                          type="button"
                          @click="folderInput?.click()"
                        >
                          <svg
                            class="btn-icon"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            aria-hidden="true"
                          >
                            <path
                              d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            />
                          </svg>
                          {{ t.pickFolder }}
                        </button>
                        <button
                          class="btn btn-has-icon"
                          type="button"
                          @click="zipInput?.click()"
                        >
                          <svg
                            class="btn-icon"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            aria-hidden="true"
                          >
                            <path
                              d="M21 8v11a2 2 0 01-2 2H5a2 2 0 01-2-2V8"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            />
                            <path
                              d="M3 8h18V6a2 2 0 00-2-2H5a2 2 0 00-2 2v2z"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            />
                            <path d="M10 12h4M12 10v4" stroke-linecap="round" />
                          </svg>
                          {{ t.pickZip }}
                        </button>
                        <button
                          class="btn btn-has-icon"
                          type="button"
                          @click="mdInput?.click()"
                        >
                          <svg
                            class="btn-icon"
                            width="16"
                            height="16"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            stroke-width="2"
                            aria-hidden="true"
                          >
                            <path
                              d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            />
                            <path
                              d="M14 2v6h6M8 13h2l1 3 1-3h2"
                              stroke-linecap="round"
                              stroke-linejoin="round"
                            />
                          </svg>
                          {{ t.pickMd }}
                        </button>
                      </div>
                      <div class="sample-row">
                        <span class="sample-row-label">{{
                          t.sampleRowLabel
                        }}</span>
                        <div class="sample-chips">
                          <button
                            class="btn-sample"
                            type="button"
                            @click="loadExamplePyRaw"
                          >
                            {{ t.samplePy }}
                          </button>
                          <button
                            class="btn-sample"
                            type="button"
                            @click="loadExamplePyGap"
                          >
                            {{ t.samplePyGap }}
                          </button>
                          <button
                            class="btn-sample"
                            type="button"
                            @click="loadExampleStandard"
                          >
                            {{ t.sampleStandard }}
                          </button>
                        </div>
                      </div>
                      <div class="hidden-inputs">
                        <input
                          ref="folderInput"
                          class="hidden"
                          type="file"
                          webkitdirectory
                          directory
                          multiple
                          @change="onPick"
                        />
                        <input
                          ref="zipInput"
                          class="hidden"
                          type="file"
                          accept=".zip"
                          @change="onPick"
                        />
                        <input
                          ref="mdInput"
                          class="hidden"
                          type="file"
                          accept=".md"
                          @change="onPick"
                        />
                      </div>
                    </div>
                  </div>
                </article>

                <article
                  v-if="parsed?.inventory"
                  class="biz-zone biz-zone-analyze"
                >
                  <div class="biz-zone-body biz-zone-analyze-body">
                    <div
                      class="analyze-toolbar"
                      role="toolbar"
                      :aria-label="t.invAnalyzeTitle"
                    >
                      <h2 class="biz-zone-title analyze-toolbar-title">
                        {{ t.invAnalyzeTitle }}
                      </h2>
                      <div class="analyze-segments" role="tablist">
                        <button
                          type="button"
                          role="tab"
                          :class="{ on: analyzeView === 'overview' }"
                          :aria-selected="analyzeView === 'overview'"
                          @click="setAnalyzeView('overview')"
                        >
                          {{ t.invTabOverview }}
                        </button>
                        <button
                          type="button"
                          role="tab"
                          :class="{ on: analyzeView === 'browse' }"
                          :aria-selected="analyzeView === 'browse'"
                          @click="setAnalyzeView('browse')"
                        >
                          {{ t.invTabSections }}
                        </button>
                      </div>
                      <button
                        v-if="
                          inventorySummary?.packCompliance?.optimizeItemCount
                        "
                        type="button"
                        class="metric-chip optimize-items"
                        :class="{
                          on:
                            analyzeMetricFocus === 'pending' ||
                            analyzeMetricFocus === 'warn',
                        }"
                        :title="packComplianceTeach"
                        :aria-pressed="
                          analyzeMetricFocus === 'pending' ||
                          analyzeMetricFocus === 'warn'
                        "
                        @click="focusPackCompliance"
                      >
                        <span class="metric-k">{{ t.invOptimizeItems }}</span>
                        <strong>{{
                          inventorySummary.packCompliance.optimizeItemCount
                        }}</strong>
                      </button>
                      <div
                        v-if="inventorySummary"
                        class="analyze-metrics"
                        aria-label="summary"
                      >
                        <button
                          type="button"
                          class="metric-chip pack"
                          :class="{ on: analyzeMetricFocus === 'exec' }"
                          :title="t.invExecSegments"
                          :aria-pressed="analyzeMetricFocus === 'exec'"
                          @click="focusAnalyzeMetric('exec')"
                        >
                          <span class="metric-k">{{ t.invExecShort }}</span>
                          <strong>{{
                            inventorySummary.execSegmentCount
                          }}</strong>
                        </button>
                        <button
                          type="button"
                          class="metric-chip packchange"
                          :class="{ on: analyzeMetricFocus === 'packChange' }"
                          :title="t.invPackChangeSegments"
                          :aria-pressed="analyzeMetricFocus === 'packChange'"
                          @click="focusAnalyzeMetric('packChange')"
                        >
                          <span class="metric-k">{{
                            t.invPackChangeShort
                          }}</span>
                          <strong>{{
                            inventorySummary.packChangeCount ?? 0
                          }}</strong>
                        </button>
                        <button
                          type="button"
                          class="metric-chip postadd"
                          :class="{ on: analyzeMetricFocus === 'postAdd' }"
                          :title="t.invPostAddSegments"
                          :aria-pressed="analyzeMetricFocus === 'postAdd'"
                          @click="focusAnalyzeMetric('postAdd')"
                        >
                          <span class="metric-k">{{ t.invPostAddShort }}</span>
                          <strong>{{
                            inventorySummary.postAddCliCount ?? 0
                          }}</strong>
                        </button>
                      </div>
                    </div>

                    <div
                      v-if="analyzeView === 'overview'"
                      class="analyze-pane overview-pane overview-only"
                    >
                      <div class="analyze-preview-body overview-body">
                        <p class="overview-line">
                          <span class="overview-k">{{ t.name }}</span>
                          <span>{{ parsed.meta.name || "—" }}</span>
                        </p>
                        <p class="overview-line overview-desc">
                          <span class="overview-k">{{
                            t.invOverviewDesc
                          }}</span>
                          <span>{{ parsed.meta.description || "—" }}</span>
                        </p>
                        <div
                          class="migrate-assist overview-block"
                          :class="{
                            'rewrite-suggest-breathe': rewriteSuggestPulse,
                          }"
                        >
                          <h3 class="overview-rewrite-title">
                            {{ t.invAnalyzeRewrite }}
                          </h3>
                          <p v-if="!hasRewriteWork" class="overview-rewrite-ok">
                            {{ t.invAnalyzeRewriteNone }}
                          </p>
                          <template v-else-if="!rewriteLearnOpen">
                            <p class="rewrite-detect-lead">
                              {{ t.rewriteDetectLead }}
                            </p>
                            <ul class="migrate-assist-list rewrite-detect-list">
                              <li
                                v-for="(line, i) in migrateDetectLines"
                                :key="'det-' + i"
                                :class="{
                                  'rewrite-detect-path': line.kind === 'path',
                                }"
                              >
                                {{ line.text }}
                              </li>
                            </ul>
                            <div class="rewrite-plan-cards">
                              <article
                                class="rewrite-plan-card rewrite-plan-recommended"
                              >
                                <h4 class="rewrite-plan-head">
                                  {{ t.rewritePlan1Title }}
                                </h4>
                                <p class="rewrite-plan-body">
                                  {{ t.rewritePlan1Body }}
                                </p>
                                <figure class="rewrite-plan-figure">
                                  <button
                                    type="button"
                                    class="rewrite-plan-figure-btn"
                                    :aria-label="t.rewritePlan1FigureZoom"
                                    @click="openPlan1FigureZoom"
                                  >
                                    <img
                                      class="rewrite-plan-figure-img"
                                      :src="rewritePlanFigureUrl"
                                      :alt="t.rewritePlan1FigureAlt"
                                      width="1024"
                                      height="270"
                                      loading="lazy"
                                      decoding="async"
                                    />
                                  </button>
                                  <figcaption class="rewrite-plan-figure-cap">
                                    {{ t.rewritePlan1FigureCaption }}
                                  </figcaption>
                                </figure>
                                <button
                                  type="button"
                                  class="btn rewrite-plan-btn"
                                  @click="downloadConverterSkillZip"
                                >
                                  {{ t.rewritePlan1Download }}
                                </button>
                              </article>
                              <article class="rewrite-plan-card">
                                <h4 class="rewrite-plan-head">
                                  {{ t.rewritePlan2Title }}
                                </h4>
                                <p class="rewrite-plan-body">
                                  {{ t.rewritePlan2Body }}
                                </p>
                                <button
                                  type="button"
                                  class="btn rewrite-plan-btn"
                                  @click="openRewriteLearnDoc"
                                >
                                  {{ t.rewritePlan2Action }}
                                </button>
                              </article>
                            </div>
                          </template>
                          <div v-else class="rewrite-learn-doc">
                            <button
                              type="button"
                              class="btn-link rewrite-learn-back"
                              @click="closeRewriteLearnDoc"
                            >
                              {{ t.rewriteLearnBack }}
                            </button>
                            <p class="rewrite-learn-intro">
                              {{ REWRITE_LEARN_INTRO }}
                            </p>
                            <aside class="rewrite-learn-why">
                              <h4 class="rewrite-learn-why-title">
                                {{ REWRITE_LEARN_WHY.title }}
                              </h4>
                              <p
                                v-for="(
                                  para, wi
                                ) in REWRITE_LEARN_WHY.paragraphs"
                                :key="'why-' + wi"
                                class="rewrite-learn-p"
                              >
                                {{ para }}
                              </p>
                            </aside>
                            <article
                              v-for="ex in REWRITE_LEARN_EXAMPLES"
                              :key="ex.id"
                              class="rewrite-learn-example"
                            >
                              <h4 class="rewrite-learn-example-title">
                                {{ ex.title }}
                              </h4>
                              <section
                                v-for="(sec, bi) in ex.sections"
                                :key="ex.id + '-sec-' + bi"
                                class="rewrite-learn-section"
                              >
                                <h5 class="rewrite-learn-section-head">
                                  {{ sec.heading }}
                                </h5>
                                <p
                                  v-for="(para, pi) in sec.paragraphs || []"
                                  :key="ex.id + '-p-' + bi + '-' + pi"
                                  class="rewrite-learn-p"
                                >
                                  {{ para }}
                                </p>
                                <div
                                  v-for="(row, ri) in sec.rows || []"
                                  :key="ex.id + '-row-' + bi + '-' + ri"
                                  class="rewrite-learn-mig"
                                >
                                  <p class="rewrite-learn-mig-label">
                                    {{ row.label }}
                                  </p>
                                  <dl class="rewrite-learn-mig-dl">
                                    <div>
                                      <dt>原文第三列</dt>
                                      <dd>
                                        <code>{{ row.from }}</code>
                                      </dd>
                                    </div>
                                    <div>
                                      <dt>改写第三列</dt>
                                      <dd>
                                        <code>{{ row.to }}</code>
                                      </dd>
                                    </div>
                                  </dl>
                                  <p
                                    v-for="(para, mpi) in row.paragraphs"
                                    :key="
                                      ex.id + '-mp-' + bi + '-' + ri + '-' + mpi
                                    "
                                    class="rewrite-learn-p rewrite-learn-p-tight"
                                  >
                                    {{ para }}
                                  </p>
                                  <div
                                    v-for="(sn, si) in row.snippets"
                                    :key="
                                      ex.id + '-rsn-' + bi + '-' + ri + '-' + si
                                    "
                                    class="rewrite-learn-snippet"
                                  >
                                    <p
                                      v-if="sn.label"
                                      class="rewrite-learn-snippet-label"
                                    >
                                      {{ sn.label }}
                                    </p>
                                    <pre class="rewrite-learn-pre">{{
                                      sn.code
                                    }}</pre>
                                  </div>
                                </div>
                                <div
                                  v-for="(sn, si) in sec.snippets || []"
                                  :key="ex.id + '-sn-' + bi + '-' + si"
                                  class="rewrite-learn-snippet"
                                >
                                  <p
                                    v-if="sn.label"
                                    class="rewrite-learn-snippet-label"
                                  >
                                    {{ sn.label }}
                                  </p>
                                  <pre class="rewrite-learn-pre">{{
                                    sn.code
                                  }}</pre>
                                </div>
                              </section>
                            </article>
                            <details
                              v-if="
                                parsed.inventory.migrationAssist?.draftAppendix
                              "
                              class="migrate-assist-draft"
                            >
                              <summary>{{ t.migrateAssistDraft }}</summary>
                              <pre class="migrate-draft-pre">{{
                                parsed.inventory.migrationAssist.draftAppendix
                              }}</pre>
                            </details>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div v-else-if="skillText" class="analyze-explorer">
                      <aside
                        id="analyze-focus-tree"
                        class="analyze-tree-pane analyze-focus-anchor"
                      >
                        <p class="file-browser-label">
                          {{ t.invTreeTitle }}
                        </p>
                        <ul class="source-tree analyze-tree" role="tree">
                          <li
                            v-for="node in sourceBrowserRows"
                            :key="node.kind + ':' + node.path"
                            class="source-tree-line"
                            :class="{
                              'source-tree-folder': node.kind === 'folder',
                              'source-tree-row': node.kind === 'file',
                            }"
                            :style="{
                              paddingLeft: 0.5 + node.depth * 0.9 + 'rem',
                            }"
                            role="treeitem"
                            :aria-expanded="
                              node.kind === 'folder'
                                ? !isSourceFolderCollapsed(node.path)
                                : undefined
                            "
                          >
                            <button
                              v-if="node.kind === 'folder'"
                              type="button"
                              class="tree-folder-btn"
                              @click="toggleSourceFolder(node.path)"
                            >
                              <span
                                class="tree-chevron"
                                :class="{
                                  collapsed: isSourceFolderCollapsed(node.path),
                                }"
                                aria-hidden="true"
                              ></span>
                              <span class="tree-folder-name">{{
                                node.name
                              }}</span>
                            </button>
                            <button
                              v-else
                              type="button"
                              class="tree-file-btn"
                              :class="[
                                'tone-' + node.tone,
                                {
                                  'tree-previewable': originalFiles.some(
                                    (f) => f.path === node.path,
                                  ),
                                  'tree-active':
                                    sourcePreviewPath === node.path,
                                  'metric-highlight':
                                    (analyzeMetricFocus === 'pending' ||
                                      analyzeMetricFocus === 'warn') &&
                                    fileMatchesMetric(node, analyzeMetricFocus),
                                  'metric-dim':
                                    (analyzeMetricFocus === 'pending' ||
                                      analyzeMetricFocus === 'warn') &&
                                    !fileMatchesMetric(
                                      node,
                                      analyzeMetricFocus,
                                    ),
                                },
                              ]"
                              @click="focusSourcePath(node.path)"
                            >
                              <span class="tree-file-name">{{
                                node.name
                              }}</span>
                            </button>
                          </li>
                        </ul>
                      </aside>

                      <div class="source-doc-preview analyze-preview">
                        <div class="source-doc-head">
                          <span class="source-doc-kicker muted">{{
                            t.previewReading
                          }}</span>
                          <span class="source-doc-path">{{
                            sourcePreviewPath
                          }}</span>
                          <button
                            v-if="sourcePreviewIsMd"
                            type="button"
                            class="btn-link"
                            @click="showOriginalRaw = !showOriginalRaw"
                          >
                            {{ showOriginalRaw ? t.viewRendered : t.viewRaw }}
                          </button>
                        </div>
                        <div class="analyze-preview-body">
                          <MdView
                            v-if="sourcePreviewIsMd && !showOriginalRaw"
                            :content="sourcePreviewMarkdown"
                            :fence-teach="t.invTeachFence"
                            :fence-badge-label="t.invBadgePack"
                            :post-add-badge="t.invBadgePostAdd"
                            :post-add-teach="t.invTeachPostAdd"
                            :pack-change-badge="t.invBadgePackChange"
                            :pack-change-teach="t.invTeachPackChange"
                            :pack-change-before-k="t.invPackChangeBeforeK"
                            :pack-change-after-k="t.invPackChangeAfterK"
                          />
                          <pre
                            v-else
                            class="source-preview source-preview-plain"
                            >{{ sourcePreviewContent }}</pre
                          >
                        </div>
                      </div>
                    </div>
                  </div>
                </article>

                <p v-if="ingesting" class="banner banner-info">
                  {{ t.ingesting }}
                </p>
                <p v-if="notice" class="banner banner-info">{{ notice }}</p>
                <p v-if="error" class="banner banner-error" role="alert">
                  {{ error }}
                </p>
              </section>

              <section v-else class="panel done-panel">
                <header class="done-hero">
                  <div class="done-badge" aria-hidden="true">
                    <svg
                      width="28"
                      height="28"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2.5"
                    >
                      <path
                        d="M20 6L9 17l-5-5"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                  </div>
                  <div class="done-hero-text">
                    <h2>{{ t.doneTitle }}</h2>
                    <p class="muted">{{ t.doneLead }}</p>
                  </div>
                </header>

                <div
                  v-if="highlightDownload"
                  class="download-cta"
                  role="status"
                >
                  <span class="download-cta-icon" aria-hidden="true">↓</span>
                  {{ t.downloadCta }}
                </div>

                <div class="stat-row">
                  <div class="stat-card">
                    <span class="stat-label">{{ t.artifact }}</span>
                    <strong class="stat-value"
                      >{{ baseName }}-protected.zip</strong
                    >
                  </div>
                  <div class="stat-card">
                    <span class="stat-label">{{ t.files }}</span>
                    <strong class="stat-value">{{
                      result?.files.length || 0
                    }}</strong>
                  </div>
                  <div class="stat-card">
                    <span class="stat-label">{{ t.size }}</span>
                    <strong class="stat-value">{{
                      formatBytes(totalBytes)
                    }}</strong>
                  </div>
                </div>

                <div class="done-browser">
                  <p class="file-browser-label">{{ t.previewFiles }}</p>
                  <div class="done-browser-grid">
                    <ul class="file-list" role="listbox">
                      <li
                        v-for="f in result?.files || []"
                        :key="f.path"
                        role="option"
                        :class="{ active: activeFile === f.path }"
                        :aria-selected="activeFile === f.path"
                        @click="
                          activeFile = f.path;
                          donePreviewRaw = false;
                        "
                      >
                        <span class="file-path">{{ f.path }}</span>
                        <span class="file-size">{{
                          formatBytes(f.content.length)
                        }}</span>
                      </li>
                    </ul>
                    <div class="preview-pane">
                      <div class="preview-pane-head">
                        <span>{{ activeFile }}</span>
                        <button
                          v-if="activePreviewIsMd"
                          type="button"
                          class="btn-link"
                          @click="donePreviewRaw = !donePreviewRaw"
                        >
                          {{ donePreviewRaw ? t.viewRendered : t.viewRaw }}
                        </button>
                      </div>
                      <div class="preview-pane-body">
                        <MdView
                          v-if="activePreviewIsMd && !donePreviewRaw"
                          :content="activeContent"
                          :fence-teach="t.invTeachFence"
                          :fence-badge-label="t.invBadgePack"
                          :post-add-badge="t.invBadgePostAdd"
                          :post-add-teach="t.invTeachPostAdd"
                        />
                        <pre
                          v-else
                          class="source-preview done-preview source-preview-plain"
                          >{{ activeContent }}</pre
                        >
                      </div>
                    </div>
                  </div>
                </div>
                <p v-if="protectInfo" class="muted pack-meta">
                  {{ protectInfo }}
                </p>
              </section>
            </div>

            <div class="stage-footer">
              <template v-if="step === 'work' && !parsed">
                <span
                  class="stage-footer-disabled-wrap"
                  :title="t.pickFileFirst"
                >
                  <button class="btn primary" type="button" disabled>
                    {{ t.buildStart }}
                  </button>
                </span>
              </template>
              <template v-else-if="step === 'work' && parsed">
                <button
                  class="btn primary"
                  :class="{ 'btn-pack-gated': packBlocked }"
                  type="button"
                  :disabled="!packBlocked && (ingesting || protecting)"
                  :title="packBlocked ? t.invPackBlockedClickTeach : ''"
                  @click="onBuildStartClick"
                >
                  {{ protecting ? t.protecting : t.buildStart }}
                </button>
                <button
                  v-if="error && !protecting"
                  class="btn"
                  type="button"
                  @click="doProtect()"
                >
                  {{ t.retry }}
                </button>
                <button
                  v-if="isLocalDev"
                  class="btn"
                  type="button"
                  :disabled="protecting"
                  @click="doProtect(true)"
                >
                  {{ t.buildOriginal }}
                </button>
              </template>
              <template v-else-if="step !== 'work'">
                <button
                  class="btn primary"
                  :class="{ 'btn-pulse': highlightDownload }"
                  type="button"
                  @click="downloadZip"
                >
                  {{ t.downloadZip }}
                </button>
                <button
                  v-if="inputKind === 'single'"
                  class="btn"
                  type="button"
                  @click="downloadSingleMd"
                >
                  {{ t.downloadMd }}
                </button>
                <button class="btn" type="button" @click="again">
                  {{ t.again }}
                </button>
              </template>
            </div>
          </main>
        </div>

        <aside class="side">
          <section v-if="step !== 'done'" class="card preview">
            <p class="kicker">{{ t.previewKicker }}</p>
            <div class="preview-leads">
              <p class="preview-lead" v-html="t.securityLead1"></p>
              <p
                class="preview-lead notice-emphasis"
                v-html="t.securityLead2"
              ></p>
            </div>
            <div class="notice">
              <strong>{{ t.securityTitle }}</strong>
              <ol class="protocol-points">
                <li v-html="t.securityPoint1"></li>
                <li>{{ t.securityPoint2 }}</li>
                <li>{{ t.securityPoint3 }}</li>
              </ol>
              <strong>{{ t.compatTitle }}</strong>
              <p>{{ t.compatBody }}</p>
              <strong>{{ t.protocolTitle }}</strong>
              <p>{{ t.protocolBody }}</p>
            </div>
            <div class="roadmap">
              <p class="future-label">{{ t.futureTitle }}</p>
              <ul class="future">
                <li>{{ t.futureLocal }}</li>
              </ul>
            </div>
          </section>
          <section
            class="card next side-intent"
            :class="{ 'done-side': step === 'done' }"
          >
            <div
              class="intent-list"
              role="radiogroup"
              :aria-label="t.intentGroupAria"
            >
              <button
                type="button"
                :class="{ on: intent === 'useful' }"
                role="radio"
                :aria-checked="intent === 'useful'"
                @click="openIntent('useful')"
              >
                <strong>{{ t.usefulTitle }}</strong>
                <small>{{ t.usefulDesc }}</small>
              </button>
              <button
                type="button"
                :class="{ on: intent === 'feedback' }"
                role="radio"
                :aria-checked="intent === 'feedback'"
                @click="openIntent('feedback')"
              >
                <strong>{{ t.feedbackTitle }}</strong>
                <small>{{ t.feedbackDesc }}</small>
              </button>
              <button
                type="button"
                :class="{ on: intent === 'partner' }"
                role="radio"
                :aria-checked="intent === 'partner'"
                @click="openIntent('partner')"
              >
                <strong>{{ t.partnerTitle }}</strong>
                <small>{{ t.partnerDesc }}</small>
              </button>
            </div>

            <form
              v-if="intent && intentSent !== intent"
              class="intent-form"
              @submit.prevent="submitIntent"
            >
              <div v-if="intent === 'partner'" class="kinds">
                <label>
                  <input v-model="partnerKind" type="radio" value="consult" />
                  {{ t.intentConsult }}
                </label>
                <label>
                  <input v-model="partnerKind" type="radio" value="partner" />
                  {{ t.intentPartner }}
                </label>
                <label>
                  <input v-model="partnerKind" type="radio" value="invest" />
                  {{ t.intentInvest }}
                </label>
              </div>
              <label v-if="intent === 'partner'" class="field">
                <span>{{ t.personName }}</span>
                <input v-model="person" required type="text" />
              </label>
              <label v-if="intent === 'partner'" class="field">
                <span>{{ t.org }}</span>
                <input v-model="org" type="text" />
              </label>
              <label v-if="intent !== 'useful'" class="field">
                <span>{{ t.contact }}</span>
                <input
                  v-model="contact"
                  :required="intent === 'partner'"
                  type="text"
                />
              </label>
              <label class="field">
                <span>{{ intent === "feedback" ? t.problem : t.note }}</span>
                <textarea
                  v-model="note"
                  :required="intent === 'feedback'"
                  rows="4"
                />
              </label>
              <button class="btn primary" type="submit">{{ t.send }}</button>
              <p v-if="intentHint" class="banner">{{ intentHint }}</p>
            </form>

            <p v-if="intentSent === intent && intent" class="sent">
              {{
                intent === "feedback"
                  ? t.sentFeedback
                  : intent === "useful"
                    ? t.sentUseful
                    : t.sentPartner
              }}
            </p>

            <div class="contact-card">
              <strong>{{ t.contactTitle }}</strong>
              <a :href="`mailto:${publicEmail}`">{{ publicEmail }}</a>
              <span class="muted">{{ t.contactEmailHint }}</span>
              <details class="wechat">
                <summary>{{ t.contactWechat }}</summary>
                <img :src="wechatQrUrl" :alt="t.scanWechat" />
                <small>{{ t.scanWechat }}</small>
              </details>
            </div>
          </section>
        </aside>
      </div>
    </div>

    <footer class="site-footer">
      <span>{{ t.footerCompany }}</span>
      <span class="footer-separator">·</span>
      <span>{{ t.poweredBy }}</span>
    </footer>

    <Teleport to="body">
      <Transition name="pack-overlay-fade">
        <div
          v-if="showPackOverlay"
          class="pack-overlay"
          role="dialog"
          aria-modal="true"
          :aria-label="overlayAriaLabel"
        >
          <div
            class="pack-overlay-card"
            :class="{ 'pack-overlay-success': packCelebrate }"
          >
            <template v-if="packCelebrate">
              <div class="pack-success-icon" aria-hidden="true">✓</div>
              <p class="pack-overlay-title pack-success-title">
                {{ t.protectSuccess }}
              </p>
              <p class="pack-success-hint">{{ t.protectSuccessHint }}</p>
              <div class="bar bar-ok">
                <span style="width: 100%"></span>
              </div>
            </template>
            <template v-else>
              <p class="pack-overlay-title">{{ overlayTitle }}</p>
              <div class="progress-head">
                <span>{{ progressLabel }}</span>
                <strong>{{ progress }}%</strong>
              </div>
              <div class="bar">
                <span :style="{ width: progress + '%' }"></span>
              </div>
              <p v-if="showOverlaySub" class="muted pack-overlay-sub">
                {{ protectInfo }}
              </p>
            </template>
          </div>
        </div>
      </Transition>
    </Teleport>

    <Teleport to="body">
      <Transition name="pack-overlay-fade">
        <div
          v-if="plan1FigureZoomOpen"
          class="figure-lightbox"
          role="dialog"
          aria-modal="true"
          tabindex="-1"
          :aria-label="t.rewritePlan1FigureZoom"
          @click.self="closePlan1FigureZoom"
          @keydown="onPlan1FigureZoomKey"
        >
          <button
            type="button"
            class="figure-lightbox-close"
            :aria-label="t.rewritePlan1FigureClose"
            @click="closePlan1FigureZoom"
          >
            ×
          </button>
          <img
            class="figure-lightbox-img"
            :src="rewritePlanFigureUrl"
            :alt="t.rewritePlan1FigureAlt"
            width="1024"
            height="270"
            decoding="async"
            @click.stop
          />
        </div>
      </Transition>
    </Teleport>
  </div>
</template>

<style scoped>
.flow {
  max-width: 1040px;
  height: 100%;
  margin: 0 auto;
  padding: 28px 20px 16px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  overflow: hidden;
}
.content {
  flex: 1;
  min-height: 0;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.flow.wide {
  max-width: 1180px;
}
.hero {
  padding: 14px 20px;
  display: flex;
  justify-content: space-between;
  gap: 16px;
}
.hero-side {
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 10px;
}
.langs {
  display: flex;
  border: 1px solid var(--fv-line);
  border-radius: 999px;
  overflow: hidden;
  background: #fff;
}
.langs button {
  border: 0;
  background: transparent;
  padding: 6px 12px;
  cursor: pointer;
  color: var(--fv-muted);
}
.langs button.on {
  background: var(--fv-ink);
  color: #fff;
}
.eyebrow {
  margin: 0 0 6px;
  font-size: 12px;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--fv-accent);
  font-weight: 700;
}
h1 {
  margin: 0;
  font-size: 24px;
}
h2 {
  margin: 0;
  font-size: 18px;
}
.sub {
  margin: 4px 0 0;
  max-width: 40rem;
  line-height: 1.5;
}
.sub strong {
  color: var(--fv-ink);
  font-weight: 600;
}
.pill {
  border-radius: 999px;
  padding: 6px 12px;
  font-size: 12px;
  font-weight: 600;
  background: rgba(36, 138, 61, 0.12);
  color: var(--fv-ok);
}
.pill.bad {
  background: rgba(201, 52, 0, 0.12);
  color: var(--fv-danger);
}
.preview {
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.preview-leads {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.preview-lead {
  margin: 0;
  font-size: 13px;
  font-weight: 500;
  line-height: 1.55;
  color: #1d1d1f;
}
.preview-lead code {
  font-size: 12px;
  font-weight: 600;
  padding: 0 4px;
  border-radius: 4px;
  background: #f5f5f7;
}
.kicker {
  margin: 0;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: var(--fv-accent);
}
.notice {
  border-radius: 10px;
  padding: 10px 12px;
  background: rgba(201, 52, 0, 0.05);
}
.protocol-points {
  margin: 4px 0 10px;
  padding-left: 18px;
  font-size: 12px;
  line-height: 1.55;
  color: #3a3a3c;
}
.protocol-points li + li {
  margin-top: 6px;
}
.notice-emphasis :deep(strong) {
  font-weight: 600;
}
.protocol-points :deep(strong) {
  font-weight: 600;
}
.notice strong {
  display: block;
  font-size: 12px;
  font-weight: 600;
}
.notice strong + p {
  margin-top: 2px;
}
.notice p + strong {
  margin-top: 8px;
}
.notice p {
  margin: 0;
  font-size: 12px;
  line-height: 1.5;
  color: #3a3a3c;
}
.roadmap {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
}
.future-label {
  margin: 0;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #fff;
  background: var(--fv-accent);
  border-radius: 999px;
  padding: 4px 10px;
}
.future {
  display: grid;
  grid-template-columns: 1fr;
  gap: 8px;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
}
.future li {
  border-radius: 12px;
  border: 1px solid rgba(0, 113, 227, 0.28);
  background: linear-gradient(180deg, rgba(0, 113, 227, 0.1), #fff 70%);
  padding: 10px 12px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--fv-ink);
}
.stepper {
  list-style: none;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
}
.stepper button {
  width: 100%;
  text-align: left;
  display: flex;
  gap: 10px;
  align-items: center;
  border: 0;
  background: #fff;
  border-radius: 12px;
  padding: 12px;
  box-shadow: var(--fv-shadow);
  cursor: pointer;
}
.stepper button:disabled {
  cursor: default;
  opacity: 0.55;
}
.stepper .idx {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: #eef3f8;
  font-weight: 700;
  flex: none;
}
.stepper li.active .idx {
  background: var(--fv-accent);
  color: #fff;
}
.stepper small {
  display: block;
  color: var(--fv-muted);
  font-size: 12px;
  font-weight: 400;
}
.workspace {
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) 340px;
  gap: 18px;
  align-items: stretch;
}
.main-col,
.side {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  min-height: 0;
}
.side {
  overflow-y: auto;
  padding-right: 4px;
}
.stage,
.next {
  padding: 22px 24px;
}
.stage {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.panel-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding-right: 6px;
  overscroll-behavior: contain;
}
.panel-scroll .source-preview {
  max-height: none;
  overflow: visible;
}
.source-doc-preview {
  border: 1px solid var(--fv-line);
  border-radius: 12px;
  overflow: hidden;
  background: #fff;
}
.source-doc-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--fv-line);
  background: #f6f7f9;
  font-size: 12px;
}
.source-doc-kicker {
  font-weight: 600;
}
.source-doc-path {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  word-break: break-all;
}
.btn-link {
  margin-left: auto;
  border: 0;
  background: none;
  padding: 0;
  font-size: 12px;
  color: var(--fv-accent);
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;
}
.work-flow {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-height: 0;
}
.biz-zone {
  border: 1px solid var(--fv-line);
  border-radius: 14px;
  overflow: hidden;
  background: #fff;
  flex: none;
}
.biz-zone-compact .biz-zone-lead {
  display: none;
}
.biz-zone-head {
  display: flex;
  gap: 12px;
  align-items: flex-start;
  padding: 12px 16px;
  border-bottom: 1px solid var(--fv-line);
  background: linear-gradient(180deg, #f8f9fb 0%, #fff 100%);
}
.biz-zone-head-tight {
  align-items: center;
  padding: 10px 16px;
}
.biz-zone-head-tight .biz-zone-title {
  margin: 0;
}
.biz-zone-title {
  margin: 0;
  font-size: 15px;
  font-weight: 650;
}
.biz-zone-lead {
  margin: 4px 0 0;
  font-size: 12px;
  line-height: 1.45;
}
.biz-zone-body {
  padding: 14px 16px;
}
.biz-zone-body-compact {
  padding-top: 10px;
  padding-bottom: 10px;
}
.biz-zone-analyze-body {
  padding: 0;
}
.biz-zone-analyze-body .analyze-toolbar {
  border: 0;
  border-radius: 0;
  background: #fff;
}
.biz-zone-analyze-body .overview-only {
  border: 0;
  border-radius: 0;
}
.analyze-toolbar-title {
  flex: none;
  margin: 0;
  font-size: 14px;
  white-space: nowrap;
}
.stage-footer-disabled-wrap {
  display: inline-flex;
  cursor: not-allowed;
}
.stage-footer-disabled-wrap .btn:disabled {
  pointer-events: none;
}
.biz-zone-analyze-body .overview-body {
  padding: 12px 16px 16px;
}
.analyze-toolbar {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 10px;
  padding: 8px 12px;
  border: 1px solid var(--fv-line);
  border-radius: 12px;
  background: linear-gradient(180deg, #fafbfc 0%, #fff 100%);
  overflow-x: auto;
  scrollbar-width: thin;
}
.analyze-title {
  flex: none;
  margin: 0;
  font-size: 13px;
  font-weight: 650;
  white-space: nowrap;
}
.analyze-segments {
  flex: none;
  display: inline-flex;
  border: 1px solid var(--fv-line);
  border-radius: 999px;
  padding: 2px;
  background: #eceef2;
}
.analyze-segments button {
  border: 0;
  background: transparent;
  padding: 4px 11px;
  border-radius: 999px;
  font-size: 12px;
  cursor: pointer;
  color: var(--fv-muted);
  white-space: nowrap;
}
.analyze-segments button.on {
  background: #fff;
  color: var(--fv-ink);
  font-weight: 600;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
}
.analyze-metrics {
  flex: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  margin-left: auto;
}
.metric-chip {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  margin: 0;
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 11px;
  line-height: 1.2;
  border: 1px solid var(--fv-line);
  background: #fff;
  white-space: nowrap;
  font: inherit;
  cursor: pointer;
}
.metric-chip.on {
  box-shadow: 0 0 0 2px rgba(34, 139, 58, 0.35);
}
.metric-chip.pending.on {
  box-shadow: 0 0 0 2px rgba(199, 124, 0, 0.4);
}
.metric-chip:focus-visible {
  outline: 2px solid var(--fv-accent);
  outline-offset: 2px;
}
.metric-highlight {
  background: rgba(34, 139, 58, 0.12) !important;
}
.tree-file-btn.metric-highlight {
  background: rgba(34, 139, 58, 0.16) !important;
}
.metric-dim {
  opacity: 0.38;
}
.analyze-focus-anchor {
  scroll-margin-top: 12px;
}
.metric-chip strong {
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.metric-k {
  color: var(--fv-muted);
  font-weight: 500;
}
.metric-chip.pack {
  color: #0b5e28;
  background: rgba(34, 139, 58, 0.14);
  border-color: rgba(34, 139, 58, 0.32);
}
.metric-chip.pack .metric-k {
  color: #1a6b34;
}
.metric-chip.plain {
  color: #0f6b3d;
  background: rgba(61, 186, 109, 0.12);
  border-color: rgba(46, 155, 95, 0.3);
}
.metric-chip.plain .metric-k {
  color: #1d7a48;
}
.metric-chip.pending {
  color: #8a4f00;
  background: rgba(199, 124, 0, 0.1);
  border-color: rgba(199, 124, 0, 0.35);
}
.metric-chip.packchange {
  border-color: rgba(180, 120, 0, 0.35);
  background: rgba(255, 247, 230, 0.95);
}
.metric-chip.packchange .metric-k {
  color: #8a4f00;
}
.metric-chip.packchange.on {
  box-shadow: 0 0 0 2px rgba(199, 124, 0, 0.35);
}
.metric-chip.postadd {
  color: #3d5c4a;
  background: rgba(72, 110, 88, 0.1);
  border-color: rgba(72, 110, 88, 0.26);
}
.metric-chip.postadd .metric-k {
  color: #4a6b57;
}
.metric-chip.postadd.on {
  box-shadow: 0 0 0 2px rgba(72, 110, 88, 0.28);
}
.metric-chip.postadd strong {
  color: #2d4a3a;
}
.metric-chip.optimize-items {
  flex: none;
  color: #8a4f00;
  background: rgba(199, 124, 0, 0.1);
  border-color: rgba(199, 124, 0, 0.35);
}
.metric-chip.optimize-items .metric-k {
  color: #9a5500;
}
.metric-chip.optimize-items.on {
  box-shadow: 0 0 0 2px rgba(199, 124, 0, 0.4);
}
.section-inv-title-plain {
  grid-column: 2 / -1;
}
.overview-sections li.tone-narrative {
  border-left-color: transparent;
  padding-left: 10px;
}
.source-tree-line {
  list-style: none;
}
.tree-folder-btn,
.tree-file-btn {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  margin: 0;
  padding: 5px 8px 5px 4px;
  border: 0;
  border-left: 3px solid transparent;
  background: transparent;
  font: inherit;
  text-align: left;
  color: inherit;
}
.tree-file-btn.tree-previewable {
  cursor: pointer;
}
.tree-file-btn.tree-previewable:hover {
  background: rgba(0, 0, 0, 0.04);
}
.tree-file-btn.tree-previewable.tone-pack:hover {
  background: rgba(36, 138, 61, 0.08);
}
.tree-file-btn.tree-active {
  background: rgba(0, 0, 0, 0.06);
}
.tree-file-btn.tree-active.tone-pack {
  background: rgba(36, 138, 61, 0.14);
}
.tree-file-btn.tone-pack {
  border-left-color: #228b3a;
}
.tree-file-btn.tone-plain {
  border-left-color: transparent;
}
.tree-file-btn.tone-pending {
  border-left-color: #c77c00;
}
.tree-file-btn.tone-warn {
  border-left-color: #c93434;
}
.tree-file-btn.tree-active.tone-pack {
  border-left-color: #228b3a;
}
.tree-file-btn.tree-active.tone-plain {
  border-left-color: #d0d0d5;
}
.tree-folder-btn {
  cursor: pointer;
  font-weight: 600;
  color: var(--fv-ink);
}
.tree-folder-btn:hover {
  background: rgba(0, 0, 0, 0.04);
}
.tree-chevron {
  flex: none;
  width: 1rem;
  text-align: center;
  font-size: 10px;
  line-height: 1;
  color: var(--fv-muted);
}
.tree-chevron::before {
  content: "▾";
}
.tree-chevron.collapsed::before {
  content: "▸";
}
.tree-folder-name {
  font-size: 12px;
}
.tree-file-name {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  word-break: break-all;
}
.tree-hint {
  font-weight: 400;
  margin-left: 4px;
}
.analyze-pane {
  min-height: 0;
  min-width: 0;
  display: flex;
  flex-direction: column;
  border: 1px solid var(--fv-line);
  border-radius: 12px;
  overflow: hidden;
  background: #fff;
}
.overview-only {
  flex: none;
}
.overview-only .overview-body {
  max-height: none;
}
.overview-sections {
  border: 1px solid var(--fv-line);
  border-radius: 10px;
  margin-top: 4px;
}
.pane-head .source-doc-kicker {
  color: var(--fv-ink);
}
.overview-body {
  padding: 12px 14px;
  font-size: 13px;
  line-height: 1.5;
}
.overview-line {
  margin: 0 0 8px;
  display: flex;
  gap: 8px;
  align-items: flex-start;
}
.overview-k {
  flex: none;
  font-size: 11px;
  font-weight: 600;
  color: var(--fv-muted);
  min-width: 3.5rem;
}
.overview-desc span:last-child {
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.block-k {
  margin: 10px 0 6px;
}
.overview-block {
  margin: 12px 0 4px;
}
.overview-rewrite-title {
  margin: 14px 0 10px;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--fv-ink, #1d1d1f);
}
.overview-rewrite-ok {
  margin: 0;
  font-size: 13px;
  font-weight: 650;
  line-height: 1.55;
  color: #065f46;
}
.btn-pack-gated {
  opacity: 0.52;
  cursor: pointer;
  filter: grayscale(0.15);
}
.btn-pack-gated:hover {
  opacity: 0.68;
}
.migrate-assist.overview-block.rewrite-suggest-breathe {
  border-radius: 12px;
  animation: rewrite-suggest-breathe 1.35s ease-in-out 3;
}
@keyframes rewrite-suggest-breathe {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(0, 113, 227, 0);
  }
  50% {
    box-shadow: 0 0 0 5px rgba(0, 113, 227, 0.28);
  }
}
.rewrite-plan-cards {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
  margin: 12px 0 10px;
}
@media (max-width: 720px) {
  .rewrite-plan-cards {
    grid-template-columns: 1fr;
  }
}
.rewrite-plan-card {
  margin: 0;
  padding: 12px 12px 10px;
  border: 1px solid var(--fv-line, #e8e8ed);
  border-radius: 12px;
  background: #fafbfc;
}
.rewrite-plan-card.rewrite-plan-recommended {
  border-color: rgba(16, 185, 129, 0.45);
  background: rgba(236, 253, 245, 0.65);
  box-shadow: 0 1px 0 rgba(16, 185, 129, 0.12);
}
.rewrite-plan-head {
  margin: 0 0 6px;
  font-size: 13px;
  font-weight: 700;
}
.rewrite-plan-body {
  margin: 0 0 10px;
  font-size: 12px;
  line-height: 1.5;
  color: var(--fv-muted, #6e6e73);
}
.rewrite-plan-figure {
  margin: 0 0 10px;
}
.rewrite-plan-figure-btn {
  display: block;
  width: 100%;
  margin: 0;
  padding: 0;
  border: none;
  background: none;
  cursor: zoom-in;
  border-radius: 10px;
}
.rewrite-plan-figure-btn:focus-visible {
  outline: 2px solid var(--fv-accent, #0071e3);
  outline-offset: 2px;
}
.rewrite-plan-figure-img {
  display: block;
  width: 100%;
  max-width: 100%;
  height: auto;
  border: 1px solid var(--fv-line, #e8e8ed);
  border-radius: 10px;
  background: #fff;
}
.figure-lightbox {
  position: fixed;
  inset: 0;
  z-index: 10050;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px 16px;
  background: rgba(0, 0, 0, 0.72);
}
.figure-lightbox-img {
  max-width: min(1024px, 100%);
  max-height: min(90vh, 100%);
  width: auto;
  height: auto;
  border-radius: 12px;
  box-shadow: 0 12px 48px rgba(0, 0, 0, 0.35);
}
.figure-lightbox-close {
  position: absolute;
  top: 16px;
  right: 16px;
  width: 40px;
  height: 40px;
  border: none;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.92);
  color: #1d1d1f;
  font-size: 26px;
  line-height: 1;
  cursor: pointer;
}
.figure-lightbox-close:hover {
  background: #fff;
}
.rewrite-plan-figure-cap {
  margin: 6px 0 0;
  font-size: 11px;
  line-height: 1.45;
  color: var(--fv-muted, #86868b);
}
.rewrite-plan-card.rewrite-plan-recommended .rewrite-plan-body {
  color: #33443c;
}
.rewrite-plan-btn {
  width: 100%;
  font-size: 12px;
  padding: 6px 10px;
}
.migrate-assist-list {
  margin: 6px 0 8px;
  padding-left: 1.25em;
  font-size: 13px;
  line-height: 1.5;
}
.migrate-assist-list li.migrate-sub {
  list-style: circle;
  color: var(--fv-muted, #6e6e73);
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
}
.rewrite-detect-lead {
  margin: 0 0 6px;
  font-size: 13px;
  line-height: 1.5;
  color: var(--fv-muted, #6e6e73);
}
.rewrite-detect-list li.rewrite-detect-path {
  list-style: none;
  margin-left: -1.25em;
  padding-left: 1.25em;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 12px;
  color: #9a3412;
}
.rewrite-learn-doc {
  margin-top: 8px;
}
.rewrite-learn-back {
  margin: 0 0 10px;
  padding: 0;
  font-size: 13px;
}
.rewrite-learn-intro {
  margin: 0 0 14px;
  font-size: 13px;
  line-height: 1.55;
}
.rewrite-learn-why {
  margin: 0 0 16px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid rgba(0, 113, 227, 0.22);
  background: rgba(0, 113, 227, 0.05);
}
.rewrite-learn-why-title {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 700;
}
.rewrite-learn-example {
  margin: 0 0 18px;
  padding: 12px 12px 4px;
  border: 1px solid var(--fv-line, #e8e8ed);
  border-radius: 12px;
  background: #fafbfc;
}
.rewrite-learn-example-title {
  margin: 0 0 12px;
  font-size: 14px;
  font-weight: 700;
}
.rewrite-learn-section {
  margin: 0 0 16px;
  padding-bottom: 14px;
  border-bottom: 1px solid var(--fv-line, #e8e8ed);
}
.rewrite-learn-section:last-child {
  margin-bottom: 0;
  padding-bottom: 0;
  border-bottom: none;
}
.rewrite-learn-section-head {
  margin: 0 0 8px;
  font-size: 13px;
  font-weight: 700;
  color: var(--fv-ink, #1d1d1f);
}
.rewrite-learn-p {
  margin: 0 0 8px;
  font-size: 13px;
  line-height: 1.55;
  color: var(--fv-ink, #1d1d1f);
}
.rewrite-learn-p-tight {
  margin-top: 4px;
}
.rewrite-learn-mig {
  margin: 10px 0 12px;
  padding: 10px 12px;
  border: 1px solid var(--fv-line, #e8e8ed);
  border-radius: 10px;
  background: #fff;
}
.rewrite-learn-mig-label {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 700;
  color: #9a3412;
}
.rewrite-learn-mig-dl {
  margin: 0 0 8px;
  display: grid;
  gap: 6px;
  font-size: 12px;
}
.rewrite-learn-mig-dl dt {
  margin: 0;
  font-weight: 650;
  color: var(--fv-muted, #6e6e73);
}
.rewrite-learn-mig-dl dd {
  margin: 2px 0 0;
}
.rewrite-learn-mig-dl code {
  font-size: 11px;
  word-break: break-all;
}
.rewrite-learn-snippet {
  margin: 0 0 10px;
}
.rewrite-learn-snippet-label {
  margin: 0 0 4px;
  font-size: 11px;
  font-weight: 650;
  letter-spacing: 0.02em;
  text-transform: none;
  color: var(--fv-muted, #6e6e73);
}
.rewrite-learn-pre {
  margin: 0;
  padding: 10px 12px;
  font-size: 11px;
  line-height: 1.45;
  border-radius: 8px;
  background: #f0f2f5;
  border: 1px solid #e2e5ea;
  white-space: pre-wrap;
  overflow-x: auto;
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
}
.migrate-assist-hint {
  font-size: 12px;
  margin: 0 0 8px;
}
.migrate-assist-draft {
  font-size: 12px;
}
.migrate-assist-draft summary {
  cursor: pointer;
  color: var(--fv-accent, #0071e3);
}
.migrate-draft-pre {
  margin: 8px 0 0;
  padding: 10px 12px;
  max-height: 240px;
  overflow: auto;
  font-size: 11px;
  line-height: 1.45;
  border-radius: 8px;
  background: #f6f7f9;
  white-space: pre-wrap;
}
.section-inv-compact li {
  display: grid;
  grid-template-columns: auto 1fr auto;
  gap: 4px 8px;
  align-items: center;
  padding: 8px 12px;
}
.section-inv-compact .section-inv-title {
  font-weight: 600;
  grid-column: 2;
  grid-row: 1;
}
.section-inv-compact .section-inv-badge {
  grid-column: 3;
  grid-row: 1;
}
.section-inv-compact .tree-dot {
  grid-row: 1;
  align-self: center;
  margin-top: 0;
}
.analyze-explorer {
  display: grid;
  grid-template-columns: minmax(200px, 30%) minmax(0, 1fr);
  gap: 12px;
  align-items: start;
}
.analyze-tree-pane {
  display: flex;
  flex-direction: column;
  min-width: 0;
  border: 1px solid var(--fv-line);
  border-radius: 12px;
  background: #fafafa;
}
.analyze-tree-pane .file-browser-label {
  flex: none;
  margin: 0;
  padding: 8px 10px;
  border-bottom: 1px solid var(--fv-line);
  background: #f6f7f9;
}
.analyze-tree {
  border: 0;
  border-radius: 0;
}
.analyze-preview {
  min-width: 0;
  display: flex;
  flex-direction: column;
}
.analyze-preview-body {
  overflow: visible;
}
.work-upload-compact .drop {
  padding: 10px 14px;
}
.work-upload-compact .drop strong {
  font-size: 13px;
}
.work-upload-compact .actions {
  flex-wrap: wrap;
  gap: 6px;
}
.work-upload-compact .actions .btn {
  padding: 6px 10px;
  font-size: 12px;
}
.source-preview-plain {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  max-height: none;
  border: 0;
  border-radius: 0;
}
.preview-pane-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.preview-pane-head .btn-link {
  margin-left: auto;
}
.preview-pane-body {
  flex: 1;
  min-height: 0;
  overflow: auto;
}
.preview-pane-body .md-body {
  border-radius: 0;
}
.stage-footer {
  flex: none;
  margin-top: 12px;
  padding-top: 14px;
  border-top: 1px solid var(--fv-line);
  display: flex;
  justify-content: flex-end;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  background: var(--fv-surface);
}
.stage-footer:empty {
  display: none;
  margin: 0;
  padding: 0;
  border: 0;
}
.next {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
}
.sep {
  width: 100%;
  height: 1px;
  border: 0;
  background: var(--fv-line);
}
.progress-box {
  display: flex;
  flex-direction: column;
  gap: 10px;
  border-radius: 12px;
  border: 1px solid rgba(0, 113, 227, 0.28);
  background: rgba(0, 113, 227, 0.04);
  padding: 14px 16px;
}
.drop {
  border: 1.5px dashed rgba(0, 0, 0, 0.16);
  border-radius: 12px;
  min-height: 140px;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  text-align: center;
  padding: 16px;
}
.drop.over,
.drop.filled {
  border-color: var(--fv-accent);
  background: rgba(0, 113, 227, 0.04);
}
.actions,
.footer {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}
.sample-row {
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  margin-top: 2px;
}
.sample-row-label {
  font-size: 12px;
  line-height: 1.3;
  color: var(--fv-muted);
  font-weight: 500;
}
.sample-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  width: 100%;
}
.btn-sample {
  border: 1px dashed #c8cdd6;
  background: #f4f6f9;
  color: #3d4552;
  border-radius: 8px;
  padding: 6px 12px;
  font-size: 12px;
  line-height: 1.35;
  cursor: pointer;
  text-align: left;
  max-width: 100%;
}
.btn-sample:hover {
  border-color: var(--fv-accent);
  border-style: solid;
  background: rgba(0, 113, 227, 0.07);
  color: #1d2430;
}
.work-upload-compact .sample-row {
  margin-top: 4px;
  gap: 6px;
}
.work-upload-compact .btn-sample {
  padding: 5px 10px;
  font-size: 11px;
}
.action-footer {
  justify-content: flex-end;
}
.site-footer {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 7px;
  padding: 8px 0 4px;
  color: var(--fv-muted);
  font-size: 12px;
}
.site-footer a {
  color: var(--fv-accent);
  text-decoration: none;
}
.site-footer a:hover {
  text-decoration: underline;
}
.footer-separator {
  opacity: 0.55;
}
.hidden {
  display: none;
}
.inventory-preset {
  margin: 10px 0 0;
  font-size: 12px;
  line-height: 1.45;
}
.inventory-stats {
  margin-top: 10px;
}
.stat-card-pack {
  border-color: rgba(34, 139, 58, 0.35);
  background: rgba(34, 139, 58, 0.06);
}
.stat-card-pending {
  border-color: rgba(199, 124, 0, 0.4);
  background: rgba(199, 124, 0, 0.08);
}
.source-tree-wrap,
.section-inventory {
  margin-top: 12px;
}
.source-tree,
.section-inv-list {
  list-style: none;
  margin: 0;
  padding: 6px 0;
  border: 1px solid #e8e8ed;
  border-radius: 10px;
  font-size: 12px;
}
.source-tree-row,
.section-inv-list li {
  display: flex;
  align-items: baseline;
  gap: 8px;
  padding: 4px 10px 4px 0;
  border-left: 3px solid transparent;
}
.tree-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  flex-shrink: 0;
  margin-left: 6px;
  background: #c7c7cc;
}
.tone-pack .tree-dot,
.tone-pack {
  border-left-color: #228b3a;
}
.tone-pack .tree-dot {
  background: #228b3a;
}
.tone-narrative .tree-dot,
.tone-narrative {
  border-left-color: #8a9ba3;
}
.tone-narrative .tree-dot {
  background: #a8b5bc;
}
.tone-pending .tree-dot,
.tone-pending {
  border-left-color: #c77c00;
}
.tone-pending .tree-dot {
  background: #c77c00;
}
.tone-warn .tree-dot,
.tone-warn {
  border-left-color: #c93434;
}
.tone-warn .tree-dot {
  background: #c93434;
}
.tone-skip {
  opacity: 0.45;
}
.source-preview {
  margin: 0;
  max-height: 220px;
  overflow: auto;
  padding: 12px;
  border-radius: 10px;
  background: #f6f7f9;
  font-size: 12px;
}
.progress-head {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
  font-size: 13px;
}
.progress-head strong {
  font-variant-numeric: tabular-nums;
}
.bar {
  height: 8px;
  border-radius: 999px;
  background: #e8e8ed;
  overflow: hidden;
}
.bar span {
  display: block;
  height: 100%;
  background: var(--fv-accent);
}
.banner {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
}
.banner-info {
  color: var(--fv-muted, #6e6e73);
}
.banner-error {
  color: var(--fv-danger);
  font-weight: 600;
}
.pack-overlay {
  position: fixed;
  inset: 0;
  z-index: 2000;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(248, 249, 252, 0.78);
  backdrop-filter: blur(6px);
}
.pack-overlay-card {
  width: min(420px, 100%);
  padding: 22px 24px 20px;
  border-radius: 16px;
  border: 1px solid var(--fv-line);
  background: #fff;
  box-shadow: 0 16px 48px rgba(0, 0, 0, 0.1);
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.pack-overlay-title {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--fv-text, #1d1d1f);
}
.pack-overlay-sub {
  margin: 4px 0 0;
  font-size: 12px;
}
.pack-overlay-success {
  text-align: center;
  align-items: center;
  padding-top: 26px;
  padding-bottom: 24px;
  border-color: rgba(36, 138, 61, 0.35);
  background: linear-gradient(180deg, rgba(36, 138, 61, 0.08), #fff 55%);
}
.pack-success-icon {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 26px;
  font-weight: 700;
  color: #fff;
  background: var(--fv-ok);
  box-shadow: 0 8px 24px rgba(36, 138, 61, 0.35);
  animation: success-pop 0.45s ease-out;
}
.pack-success-title {
  font-size: 18px;
  font-weight: 700;
  color: var(--fv-ok);
}
.pack-success-hint {
  margin: 0;
  font-size: 13px;
  line-height: 1.55;
  color: var(--fv-muted);
  max-width: 28rem;
}
.bar-ok span {
  background: var(--fv-ok);
}
@keyframes success-pop {
  0% {
    transform: scale(0.6);
    opacity: 0;
  }
  70% {
    transform: scale(1.06);
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}
.done-panel {
  gap: 16px;
}
.done-hero {
  display: flex;
  align-items: flex-start;
  gap: 14px;
  padding: 4px 0 2px;
}
.done-badge {
  flex: none;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  color: var(--fv-ok);
  background: rgba(36, 138, 61, 0.12);
  border: 1px solid rgba(36, 138, 61, 0.25);
}
.work-badge {
  flex: none;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: grid;
  place-items: center;
  color: var(--fv-accent);
  background: rgba(0, 113, 227, 0.1);
  border: 1px solid rgba(0, 113, 227, 0.22);
}
.work-badge-settings {
  width: 44px;
  height: 44px;
  border-radius: 12px;
}
.done-hero-compact {
  padding-top: 0;
}
.work-upload {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.parse-meta {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
/* 解析页章节清单：跟随 .panel-scroll 单滚动，不嵌套滚动条 */
.file-list.file-list-static {
  max-height: none;
  overflow: visible;
}
.file-list-static li {
  cursor: default;
}
.file-list-static li:hover {
  background: transparent;
  background: rgba(36, 138, 61, 0.12);
  border: 1px solid rgba(36, 138, 61, 0.25);
}
.done-hero-text h2 {
  margin: 0 0 4px;
}
.done-hero-text .muted {
  margin: 0;
  font-size: 13px;
}
.download-cta {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 12px 14px;
  border-radius: 12px;
  font-size: 13px;
  font-weight: 600;
  line-height: 1.45;
  color: var(--fv-ink);
  background: rgba(0, 113, 227, 0.08);
  border: 1px solid rgba(0, 113, 227, 0.22);
  animation: cta-glow 2s ease-in-out infinite;
}
.download-cta-icon {
  flex: none;
  width: 28px;
  height: 28px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  font-weight: 700;
  color: #fff;
  background: var(--fv-accent);
}
@keyframes cta-glow {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(0, 113, 227, 0);
  }
  50% {
    box-shadow: 0 0 0 3px rgba(0, 113, 227, 0.12);
  }
}
.stat-row {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;
}
.stat-card {
  padding: 12px 14px;
  border-radius: 12px;
  background: #f6f7f9;
  border: 1px solid var(--fv-line);
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-width: 0;
}
.stat-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--fv-muted);
}
.stat-value {
  font-size: 14px;
  line-height: 1.35;
  word-break: break-all;
}
.file-browser-label {
  margin: 0 0 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--fv-muted);
}
.done-browser-grid {
  display: grid;
  grid-template-columns: minmax(200px, 34%) minmax(0, 1fr);
  gap: 12px;
  min-height: 260px;
}
.file-list {
  margin: 0;
  padding: 6px;
  list-style: none;
  border-radius: 12px;
  border: 1px solid var(--fv-line);
  background: #fafafa;
  overflow-y: auto;
  max-height: 320px;
}
.file-list li {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 8px 10px;
  border-radius: 8px;
  cursor: pointer;
  border: 1px solid transparent;
  background: transparent;
  font-weight: 500;
  transition: background 0.15s ease;
}
.file-list li:hover {
  background: rgba(0, 113, 227, 0.06);
}
.file-list li.active {
  background: rgba(0, 113, 227, 0.1);
  border-color: rgba(0, 113, 227, 0.28);
}
.file-path {
  font-size: 12px;
  line-height: 1.35;
  word-break: break-all;
  color: var(--fv-ink);
}
.file-size {
  font-size: 11px;
  color: var(--fv-muted);
  font-variant-numeric: tabular-nums;
}
.preview-pane {
  display: flex;
  flex-direction: column;
  min-height: 0;
  border-radius: 12px;
  border: 1px solid var(--fv-line);
  overflow: hidden;
  background: #fff;
}
.preview-pane-head {
  flex: none;
  padding: 8px 12px;
  font-size: 12px;
  font-weight: 600;
  color: var(--fv-muted);
  background: #f6f7f9;
  border-bottom: 1px solid var(--fv-line);
  word-break: break-all;
}
.source-preview.done-preview,
.preview-pane-body .source-preview-plain {
  flex: 1;
  min-height: 220px;
  max-height: none;
  border: 0;
  border-radius: 0;
  resize: none;
}
.preview-pane-body {
  display: flex;
  flex-direction: column;
}
.pack-meta {
  margin: 0;
  font-size: 12px;
}
.side-download-tip {
  padding: 12px 14px;
  border-radius: 12px;
  background: rgba(0, 113, 227, 0.08);
  border: 1px solid rgba(0, 113, 227, 0.22);
}
.side-download-tip strong {
  font-size: 13px;
  line-height: 1.45;
  color: var(--fv-accent);
}
.next-tip-line {
  margin: 0;
  font-size: 13px;
  line-height: 1.5;
}
.intent-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.intent-list button {
  text-align: left;
  border: 1px solid var(--fv-line);
  background: #fff;
  border-radius: 12px;
  padding: 12px;
  cursor: pointer;
}
.intent-list button.on {
  border-color: var(--fv-accent);
  background: rgba(0, 113, 227, 0.05);
}
.intent-list small {
  display: block;
  margin-top: 4px;
  font-size: 12px;
  font-weight: 400;
  line-height: 1.45;
  color: var(--fv-muted);
}
.intent-form,
.field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.field span {
  font-size: 13px;
  color: var(--fv-muted);
}
.field input,
.field textarea {
  border: 1px solid var(--fv-line);
  border-radius: 10px;
  padding: 8px 10px;
  background: #fff;
}
.kinds {
  display: flex;
  gap: 12px;
  flex-wrap: wrap;
  font-size: 14px;
}
.sent {
  margin: 0;
  line-height: 1.5;
}
.contact-card {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 4px;
  padding-top: 14px;
  border-top: 1px solid var(--fv-line);
}
.contact-card a {
  color: var(--fv-accent);
  text-decoration: none;
}
.contact-card a:hover {
  text-decoration: underline;
}
.wechat {
  margin-top: 4px;
}
.wechat summary {
  cursor: pointer;
  color: var(--fv-accent);
  font-size: 13px;
}
.wechat img {
  display: block;
  width: min(220px, 100%);
  margin-top: 8px;
  border-radius: 8px;
}
.side-intent {
  display: flex;
  flex-direction: column;
  gap: 14px;
  flex-shrink: 0;
}
.side-intent:not(.done-side) {
  margin-top: auto;
}
.done-side {
  border-color: var(--fv-line);
  background: #fafafa;
}
.card.preview {
  flex-shrink: 0;
}
.btn-pulse {
  animation: btn-pulse 1.6s ease-in-out infinite;
}
@keyframes btn-pulse {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(0, 113, 227, 0.45);
  }
  50% {
    box-shadow: 0 0 0 8px rgba(0, 113, 227, 0);
  }
}
.pack-overlay-fade-enter-active,
.pack-overlay-fade-leave-active {
  transition: opacity 0.2s ease;
}
.pack-overlay-fade-enter-from,
.pack-overlay-fade-leave-to {
  opacity: 0;
}
.summary {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.summary div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}
.report.ok {
  background: rgba(36, 138, 61, 0.08);
}
.report ul {
  margin: 8px 0 0;
  padding-left: 18px;
}
.report summary {
  cursor: pointer;
  margin-top: 8px;
}
@media (max-width: 860px) {
  .stepper {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}
@media (max-width: 720px) {
  .content {
    overflow-y: auto;
  }
  .workspace {
    grid-template-columns: 1fr;
    flex: none;
  }
  .stage {
    min-height: 62vh;
  }
  .side {
    overflow: visible;
  }
  .stat-row {
    grid-template-columns: 1fr;
  }
  .done-browser-grid {
    grid-template-columns: 1fr;
  }
  .file-list {
    max-height: 160px;
  }
}
@media (max-width: 600px) {
  .hero {
    flex-direction: column;
    align-items: flex-start;
  }
  .hero-side {
    flex-direction: column;
    align-items: flex-start;
  }
}

.summary div strong {
  text-align: right;
  word-break: break-all;
}
.done-panel .future li,
.file-list li {
  cursor: pointer;
}
.check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-weight: 600;
}
textarea.source-preview {
  width: 100%;
  min-height: 130px;
  resize: vertical;
  font-family: inherit;
}
</style>
<style src="./inv-teach.css"></style>
