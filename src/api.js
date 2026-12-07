/** 封装 / 加固：线上用 VITE_VALUEJS_API_ORIGIN 直连阿里云；本地 dev 留空走 Vite 代理 :3100。 */
export function apiOrigin() {
  return String(import.meta.env.VITE_VALUEJS_API_ORIGIN || "").replace(/\/$/, "");
}

function apiUrl(path) {
  const origin = apiOrigin();
  return origin ? `${origin}${path}` : path;
}

function isFcGatewayPayload(data) {
  return Boolean(
    data &&
      typeof data === "object" &&
      typeof data.Code === "string" &&
      typeof data.RequestId === "string" &&
      data.success === undefined &&
      data.ok === undefined,
  );
}

function gatewayErrorMessage(data, status) {
  const code = String(data.Code || "gateway_error");
  const msg = String(data.Message || "").trim();
  if (code === "ExternalRedirectForbidden") {
    return "保护服务网关拒绝外部重定向（多为瞬时故障，请稍后重试）";
  }
  return msg ? `${code}: ${msg}` : `保护服务网关错误 (${status || code})`;
}

function isTransientGatewayError(data) {
  if (!isFcGatewayPayload(data)) return false;
  const code = String(data.Code || "");
  return (
    code === "ExternalRedirectForbidden" ||
    code === "InternalError" ||
    code === "ServiceUnavailable" ||
    code === "Throttling.User"
  );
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
  }).catch(() => {});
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

async function postJson(path, body, timeoutMs = 180000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  let res;
  try {
    res = await fetch(apiUrl(path), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
  } catch (e) {
    const err =
      e?.name === "AbortError" || ctrl.signal.aborted
        ? new Error("请求超时，请确认保护服务仍在运行")
        : e instanceof Error
          ? e
          : new Error(String(e));
    err.serviceDown = true;
    throw err;
  } finally {
    clearTimeout(timer);
  }
  const data = await res.json().catch(() => ({}));
  return { res, data };
}

export async function skillProtectAnalyze({ skillText, references }) {
  const { res, data } = await postJson("/api/skill-protect/analyze", {
    skillText,
    references,
  });
  if (!res.ok || data.ok === false) {
    const gateway = isFcGatewayPayload(data);
    const err = new Error(
      gateway
        ? gatewayErrorMessage(data, res.status)
        : data.error || `解析失败 (${res.status})`,
    );
    err.serviceDown = res.status >= 502 || gateway;
    throw err;
  }
  return data;
}

export async function skillProtectPackage({ skillText, references, callProtect }) {
  const { res, data } = await postJson("/api/skill-protect/package", {
    skillText,
    references,
    callProtect,
  });
  if (!res.ok || data.success === false) {
    const gateway = isFcGatewayPayload(data);
    const err = new Error(
      gateway
        ? gatewayErrorMessage(data, res.status)
        : data.error || data.Message || `封装失败 (${res.status})`,
    );
    err.code = data.code || data.Code || "";
    err.serviceDown = res.status >= 502 || Boolean(err.code) || gateway;
    throw err;
  }
  return data;
}

/** @deprecated 仅供兼容；Demo 使用 skillProtectPackage */
export async function packSource(payload) {
  const { res, data } = await postJson("/api/valuejs/pack", payload);
  if (!res.ok || data.success === false || typeof data.result?.outputContent !== "string") {
    const gateway = isFcGatewayPayload(data);
    const err = new Error(
      gateway
        ? gatewayErrorMessage(data, res.status)
        : data.error || data.Message || `加固失败 (${res.status})`,
    );
    err.code = data.code || data.Code || "";
    err.serviceDown = res.status >= 502 || Boolean(err.code) || gateway;
    throw err;
  }
  return data.result;
}

import {
  packPayloadBuilderForTier,
  VALUEJS_SECURITY_TIER_SANDBOX,
} from "@skill-protect-lib/valuejs-pack-preset.js";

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