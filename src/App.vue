<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from "vue";
import JSZip from "jszip";
import {
  analyzeSkillForDemo,
  packageSkillForDemo,
} from "@skill-protect-lib/demo-pack.js";
import { builtFileBytes } from "@skill-protect-lib/package-file-encoding.js";
import { spTemplateDemoBundle } from "../examples/sp-template-demo/demo-bundle.js";
import { COPY, initialLang } from "./i18n.js";
import {
  buildFixedPackPayload,
  formatBytes,
  packServiceEnabled,
  packSource,
  recordDemoVisit,
  submitDemoIntent,
} from "./api.js";
import { hardenBuiltBlackbox } from "@skill-protect-lib/pack-blackbox-entry.js";
import { delay, fireConfetti } from "./confetti.js";

const lang = ref(initialLang());
const t = computed(() => COPY[lang.value] || COPY.zh);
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
const showOriginal = ref(false);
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
const ORIGINAL = "__original__";
let progressTimer = null;

watch(
  lang,
  (value) => {
    localStorage.setItem("skill-protect.lang", value);
    document.documentElement.lang = value === "zh" ? "zh-CN" : "en";
    document.title =
      value === "zh" ? "Skill Protect · 保护封装" : "Skill Protect";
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
  showOriginal.value = false;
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
  const refs = [];
  if (zip) {
    for (const [p, entry] of Object.entries(zip.files)) {
      if (entry.dir) continue;
      if (!shouldIngestPath(p)) continue;
      const content = await entry.async("string");
      originalFiles.value.push({ path: p, content });
      if (/(^|\/)SKILL\.md$/i.test(p))
        skillFile = { name: p.split("/").pop(), content };
      else refs.push({ path: p, content });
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
      else refs.push({ path: rel, content });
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
  skillText.value = skillFile.content;
  sourceRefs.value = refs.slice();
  try {
    parsed.value = analyzeSkillForDemo({
      skillText: skillText.value,
      references: sourceRefs.value,
    });
  } catch (e) {
    error.value = e?.message || String(e);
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

async function loadExample() {
  error.value = "";
  notice.value = "";
  result.value = null;
  showOriginal.value = false;
  sourceName.value = "商机打分示例";
  inputKind.value = "example";
  skillText.value = spTemplateDemoBundle.skillText;
  originalFiles.value = spTemplateDemoBundle.files.slice();
  sourceRefs.value = spTemplateDemoBundle.references.slice();
  try {
    parsed.value = analyzeSkillForDemo({
      skillText: skillText.value,
      references: sourceRefs.value,
    });
  } catch (e) {
    error.value = e?.message || String(e);
    sourceName.value = "";
    skillText.value = "";
  }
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
    });
    result.value = out.result;
    let packInfo = out.packInfo || {};
    if (packServiceEnabled() && !serviceDown.value) {
      progress.value = Math.max(progress.value, 62);
      packing.value = true;
      packInfo = await hardenBuiltBlackbox(out.result, packSource, (p) =>
        buildFixedPackPayload({
          ...p,
          valueJsSecurityTier: out.result.valueJsSecurityTier,
        }),
      );
      packing.value = false;
    }
    activeFile.value = "SkillProtect/skillProtect.js";
    const tierNote = packInfo.shimPolicyPinned
      ? ` · ${t.value.shimPinned}`
      : "";
    protectInfo.value = `${formatBytes(packInfo.outputBytes || 0)} · ${packInfo.durationMs || 0} ms${tierNote}`;
    progress.value = 100;
    packing.value = false;
    packCelebrate.value = true;
    fireConfetti();
    await delay(2600);
    packCelebrate.value = false;
    highlightDownload.value = true;
    step.value = "done";
  } catch (e) {
    error.value = e?.message || String(e);
    if (e?.serviceDown) serviceDown.value = true;
    packCelebrate.value = false;
    progress.value = 0;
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
  showOriginal.value = false;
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
              <section v-if="step === 'work'" class="panel done-panel">
                <header class="done-hero">
                  <div class="work-badge" aria-hidden="true">
                    <svg
                      width="26"
                      height="26"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      stroke-width="2"
                    >
                      <path
                        d="M22 19a2 2 0 01-2 2H4a2 2 0 01-2-2V5a2 2 0 012-2h5l2 3h9a2 2 0 012 2z"
                        stroke-linecap="round"
                        stroke-linejoin="round"
                      />
                    </svg>
                  </div>
                  <div class="done-hero-text">
                    <h2>{{ t.chooseTitle }}</h2>
                    <p class="muted">{{ t.chooseLead }}</p>
                  </div>
                </header>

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
                    <button class="btn" type="button" @click="loadExample">
                      {{ t.sample }}
                    </button>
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
                <pre v-if="skillText" class="source-preview"
                  >{{ skillText.slice(0, 900)
                  }}{{ skillText.length > 900 ? "\n…" : "" }}</pre
                >

                <p v-if="ingesting" class="banner">{{ t.ingesting }}</p>
                <p v-if="notice" class="banner">{{ notice }}</p>
                <p v-if="error" class="banner">{{ error }}</p>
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
                        @click="activeFile = f.path"
                      >
                        <span class="file-path">{{ f.path }}</span>
                        <span class="file-size">{{
                          formatBytes(f.content.length)
                        }}</span>
                      </li>
                    </ul>
                    <div class="preview-pane">
                      <div class="preview-pane-head">{{ activeFile }}</div>
                      <textarea
                        readonly
                        class="source-preview done-preview"
                        :value="activeContent"
                      ></textarea>
                    </div>
                  </div>
                </div>
                <p v-if="protectInfo" class="muted pack-meta">
                  {{ protectInfo }}
                </p>
              </section>
            </div>

            <div class="stage-footer">
              <template v-if="step === 'work'">
                <span
                  v-if="!parsed"
                  class="stage-footer-disabled-wrap"
                  :title="t.pickFileFirst"
                >
                  <button class="btn primary" type="button" disabled>
                    {{ t.buildStart }}
                  </button>
                </span>
                <button
                  v-else
                  class="btn primary"
                  type="button"
                  :disabled="ingesting || protecting"
                  @click="doProtect()"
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
                  :disabled="!parsed || protecting"
                  @click="doProtect(true)"
                >
                  {{ t.buildOriginal }}
                </button>
              </template>
              <template v-else>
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
              <p class="preview-lead">{{ t.securityLead1 }}</p>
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
          <section v-else class="card next done-side">
            <h2>{{ t.nextTitle }}</h2>
            <p class="muted">{{ t.nextLead }}</p>
            <div v-if="highlightDownload" class="side-download-tip">
              <strong>{{ t.nextDownload }}</strong>
            </div>
            <p class="muted next-tip-line">{{ t.nextTip1 }}</p>
            <div
              class="intent-list"
              role="radiogroup"
              :aria-label="t.nextTitle"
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
.notice-head + p {
  margin-top: 6px;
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
}
.stage-footer {
  flex: none;
  margin-top: 12px;
  padding-top: 14px;
  border-top: 1px solid var(--fv-line);
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  flex-wrap: wrap;
  background: var(--fv-surface);
}
.stage-footer-disabled-wrap {
  display: inline-flex;
  cursor: not-allowed;
}
.stage-footer-disabled-wrap .btn:disabled {
  pointer-events: none;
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
  color: var(--fv-danger);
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
.file-list-static li {
  cursor: default;
}
.file-list-static li:hover {
  background: transparent;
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
textarea.source-preview.done-preview {
  flex: 1;
  min-height: 220px;
  max-height: none;
  border: 0;
  border-radius: 0;
  resize: none;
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
  font-weight: 600;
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
.done-side {
  display: flex;
  flex-direction: column;
  gap: 14px;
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
