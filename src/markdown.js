import { marked } from "marked";
import { base64ToBytes } from "../lib/binary-bytes.js";
import { extractPackAddBlocksForRender } from "../lib/pack-add-markers.js";
import { looksLikePostPackCliSource } from "../lib/post-pack-cli.js";

const ROUTE_CHG_TOKEN_RE = /\u2063RTCHG([A-Za-z0-9+/=]+)\u2063/g;

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function unescapeHtml(s) {
  return String(s)
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

/** @param {string} innerHtml */
function looksLikePostPackCli(innerHtml) {
  return looksLikePostPackCliSource(unescapeHtml(innerHtml));
}

marked.use({
  breaks: true,
  gfm: true,
  renderer: {
    html(token) {
      return escapeHtml(token.text);
    },
  },
});

const SKILL_FENCE_RE =
  /<pre><code class="language-(skill-protect|sp-exec)">([\s\S]*?)<\/code><\/pre>/gi;

const SHELL_FENCE_RE =
  /<pre><code class="language-(?:bash|sh|shell|zsh)">([\s\S]*?)<\/code><\/pre>/gi;

/**
 * @param {string} html
 * @param {{ fenceTeach?: string; fenceBadgeLabel?: string }} [opts]
 */
function enhanceSkillProtectFences(html, opts = {}) {
  const teach = escapeHtml(String(opts.fenceTeach || "").trim());
  const label = escapeHtml(
    String(opts.fenceBadgeLabel || "skill-protect").trim(),
  );
  return html.replace(SKILL_FENCE_RE, (_m, _lang, inner) => {
    const titleAttr = teach ? ` title="${teach}"` : "";
    return (
      `<div class="md-sp-fence">` +
      `<div class="md-sp-fence-head">` +
      `<span class="inv-badge tone-pack"${titleAttr}>${label}</span>` +
      `</div>` +
      `<pre class="md-sp-fence-pre"><code>${inner}</code></pre>` +
      `</div>`
    );
  });
}

/** @param {string} html @param {number} beforeIndex */
function lastParagraphHtmlBefore(html, beforeIndex) {
  const before = String(html).slice(0, beforeIndex);
  const close = before.lastIndexOf("</p>");
  if (close === -1) return "";
  const open = before.lastIndexOf("<p", close);
  if (open === -1) return "";
  return before.slice(open, close + 4);
}

/** @param {string} pHtml */
function paragraphIntroducesPostPackCli(pHtml) {
  const text = unescapeHtml(String(pHtml).replace(/<[^>]+>/g, " ")).replace(
    /\s+/g,
    " ",
  ).trim();
  return /如何调用|执行本节|由你或宿主|不是让用户事先写进\s*SKILL/i.test(text);
}

/**
 * @param {string} introHtml
 * @param {string} blockHtml full <pre>…</pre>
 * @param {{ label: string; titleAttr: string }} meta
 */
/** 保护后-新增：统一亮色卡片（导读、run、宿主说明与裸 bash 同一套） */
function wrapPackAddFence(bodyHtml, meta) {
  return (
    `<div class="md-post-pack-fence md-pack-add-block">` +
    `<div class="md-post-pack-fence-head">` +
    `<span class="inv-badge tone-post-add"${meta.titleAttr}>${meta.label}</span>` +
    `</div>` +
    `<div class="md-post-pack-fence-body">${bodyHtml}</div>` +
    `</div>`
  );
}

function wrapPostPackCliBlock(introHtml, blockHtml, meta) {
  return wrapPackAddFence(introHtml + blockHtml, meta);
}

/** @param {{ before: string, after: string }} pair @param {{ label: string, titleAttr: string, beforeK: string, afterK: string }} meta */
function wrapRouteTableChangeCell(pair, meta) {
  const before = escapeHtml(String(pair.before || "").trim());
  const after = escapeHtml(String(pair.after || "").trim());
  return (
    `<div class="md-route-pack-change">` +
    `<div class="md-route-pack-change-head">` +
    `<span class="inv-badge tone-pack-change"${meta.titleAttr}>${meta.label}</span>` +
    `</div>` +
    `<div class="md-route-change-body">` +
    `<p class="md-route-change-line"><span class="md-route-change-k">${meta.beforeK}</span><code>${before}</code></p>` +
    `<p class="md-route-change-line"><span class="md-route-change-k">${meta.afterK}</span><code>${after}</code></p>` +
    `</div></div>`
  );
}

/**
 * @param {string} html
 * @param {{ packChangeBadge?: string, packChangeTeach?: string, packChangeBeforeK?: string, packChangeAfterK?: string }} opts
 */
function enhanceRouteTableChangeTokens(html, opts = {}) {
  const label = escapeHtml(String(opts.packChangeBadge || "").trim());
  if (!label) return html;
  const teach = escapeHtml(String(opts.packChangeTeach || "").trim());
  const titleAttr = teach ? ` title="${teach}"` : "";
  const beforeK = escapeHtml(String(opts.packChangeBeforeK || "原文").trim());
  const afterK = escapeHtml(String(opts.packChangeAfterK || "变更后").trim());
  const meta = { label, titleAttr, beforeK, afterK };
  return String(html).replace(ROUTE_CHG_TOKEN_RE, (_m, b64) => {
    try {
      const json = new TextDecoder().decode(base64ToBytes(b64));
      const pair = JSON.parse(json);
      return wrapRouteTableChangeCell(pair, meta);
    } catch {
      return "";
    }
  });
}

/**
 * @param {string} html
 * @param {{ postAddBadge?: string; postAddTeach?: string }} [opts]
 */
function enhancePostPackCliFences(html, opts = {}) {
  const label = escapeHtml(String(opts.postAddBadge || "").trim());
  if (!label) return html;
  const teach = escapeHtml(String(opts.postAddTeach || "").trim());
  const titleAttr = teach ? ` title="${teach}"` : "";
  const meta = { label, titleAttr };

  const re = new RegExp(SHELL_FENCE_RE.source, "gi");
  const matches = [...html.matchAll(re)];
  let out = html;
  for (let i = matches.length - 1; i >= 0; i--) {
    const m = matches[i];
    const inner = m[1];
    if (!looksLikePostPackCli(inner)) continue;
    const end = m.index + m[0].length;
    const start = m.index;
    const introHtmlRaw = lastParagraphHtmlBefore(out, start);
    let introHtml = "";
    let cutStart = start;
    if (introHtmlRaw && paragraphIntroducesPostPackCli(introHtmlRaw)) {
      introHtml = introHtmlRaw;
      cutStart = start - introHtml.length;
    }
    const blockHtml = out.slice(start, end);
    const wrapped = wrapPostPackCliBlock(introHtml, blockHtml, meta);
    out = out.slice(0, cutStart) + wrapped + out.slice(end);
  }
  return out;
}

/**
 * @param {string} text
 * @param {{
 *   fenceTeach?: string;
 *   fenceBadgeLabel?: string;
 *   postAddBadge?: string;
 *   postAddTeach?: string;
 *   packChangeBadge?: string;
 *   packChangeTeach?: string;
 *   packChangeBeforeK?: string;
 *   packChangeAfterK?: string;
 * }} [opts]
 */
/** @param {string} title ## 章节标题（纯文本） */
export function markdownSectionHeadingId(title) {
  const t = String(title || "").trim();
  if (!t) return "md-sec-0";
  return `md-sec-${encodeURIComponent(t).replace(/%/g, "_")}`;
}

/** @param {string} html */
function anchorMarkdownSectionHeadings(html) {
  return String(html).replace(
    /<h2(?![^>]*\bid=)([^>]*)>([\s\S]*?)<\/h2>/gi,
    (_m, attrs, inner) => {
      const text = unescapeHtml(inner.replace(/<[^>]+>/g, " ")).replace(
        /\s+/g,
        " ",
      ).trim();
      const id = escapeHtml(markdownSectionHeadingId(text));
      return `<h2 id="${id}"${attrs}>${inner}</h2>`;
    },
  );
}

/** @param {string} html @param {string[]} blocks @param {{ postAddBadge?: string; postAddTeach?: string }} opts */
function applyPackAddBlockSlots(html, blocks, opts) {
  const label = escapeHtml(String(opts.postAddBadge || "").trim());
  if (!label || !blocks.length) return html;
  const teach = escapeHtml(String(opts.postAddTeach || "").trim());
  const titleAttr = teach ? ` title="${teach}"` : "";
  let out = html;
  for (let i = 0; i < blocks.length; i++) {
    const token = `\u2063SPPACK${i}\u2063`;
    const innerHtml = marked.parse(blocks[i], { async: false });
    const wrapped = wrapPackAddFence(innerHtml, { label, titleAttr });
    const inPara = new RegExp(`<p>\\s*${token}\\s*</p>`, "g");
    if (inPara.test(out)) out = out.replace(inPara, wrapped);
    else out = out.split(token).join(wrapped);
  }
  return out;
}

export function renderMarkdown(text, opts = {}) {
  if (!text) return "";
  try {
    const { markdown: md, blocks } = extractPackAddBlocksForRender(text);
    let html = marked.parse(md, { async: false });
    html = anchorMarkdownSectionHeadings(html);
    html = enhanceSkillProtectFences(html, opts);
    html = enhancePostPackCliFences(html, opts);
    html = enhanceRouteTableChangeTokens(html, opts);
    html = applyPackAddBlockSlots(html, blocks, opts);
    return html;
  } catch {
    return `<pre class="md-fallback">${escapeHtml(text)}</pre>`;
  }
}

/** @param {string} path */
export function isMarkdownPath(path) {
  return /\.(?:md|markdown)$/i.test(String(path || ""));
}