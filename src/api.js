/** 加固请求走同源 /api/valuejs，由 Vite 转发到本机保护服务。 */
export function apiOrigin() {
  return String(import.meta.env.VITE_VALUEJS_API_ORIGIN || "").replace(/\/$/, "");
}

function apiUrl(path) {
  const origin = apiOrigin();
  return origin ? `${origin}${path}` : path;
}

export function packServiceEnabled() {
  return String(import.meta.env.VITE_VALUEJS_PACK_SERVICE_OK ?? "true") === "true";
}

export function recordDemoVisit() {
  if (typeof fetch !== "function") return;
  fetch(apiUrl("/api/valuejs/visit"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ demo: "skill-protect" }),
    keepalive: true,
  }).catch(() => { });
}

export async function submitDemoIntent(payload) {
  const res = await fetch(apiUrl("/api/valuejs/intent"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ...payload, demo: "skill-protect" }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.ok === false) {
    throw new Error(data.error || `提交失败 (${res.status})`);
  }
  return data;
}

export async function packSource(payload) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 180000);
  let res;
  try {
    res = await fetch(apiUrl("/api/valuejs/pack"), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: ctrl.signal,
    });
  } catch (e) {
    const err =
      e?.name === "AbortError" || ctrl.signal.aborted
        ? new Error("请求超时，请确认本机保护服务仍在运行")
        : e instanceof Error
          ? e
          : new Error(String(e));
    err.serviceDown = true;
    throw err;
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false || typeof data.result?.outputContent !== "string") {
    const err = new Error(data.error || data.Message || `加固失败 (${res.status})`);
    err.code = data.code || data.Code || "";
    err.serviceDown = res.status >= 502 || Boolean(err.code);
    throw err;
  }
  return data.result;
}

import {
  packPayloadBuilderForTier,
  VALUEJS_SECURITY_TIER_SANDBOX,
} from "../lib/valuejs-pack-preset.js";

/** Skill Protect 黑盒：档位决定 allowNodeRequireShim（见 valuejs-security-tier.js）。 */
export function buildFixedPackPayload({
  sourceName,
  sourceContent,
  valueJsSecurityTier = VALUEJS_SECURITY_TIER_SANDBOX,
}) {
  const build = packPayloadBuilderForTier(valueJsSecurityTier);
  return build({ sourceName, sourceContent });
}

export function formatBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return `${v} B`;
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(1)} KB`;
  return `${(v / 1024 / 1024).toFixed(2)} MB`;
}