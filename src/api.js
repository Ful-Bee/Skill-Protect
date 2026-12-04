/** 加固请求走同源 /api/valuejs，由 Vite 转发到本机保护服务。 */
export function apiOrigin() {
  return String(import.meta.env.VITE_VALUEJS_API_ORIGIN || "").replace(/\/$/, "");
}

function apiUrl(path) {
  return `${apiOrigin()}${path}`;
}

export function packServiceEnabled() {
  return String(import.meta.env.VITE_VALUEJS_PACK_SERVICE_OK ?? "true") === "true";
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

/** 入口脚本是 CommonJS，固定输出 cjs；其余选项与官方 Demo 保持一致。 */
export function buildFixedPackPayload({ sourceName, sourceContent }) {
  return {
    sourceContent,
    sourceName,
    downloadFileName: sourceName || "index.js",
    packMode: "balanced",
    effectProtectPriority: "perf",
    sizeMode: "standard",
    compressBusinessPayload: false,
    effectForceLoopIr: false,
    // 技能桥接 + 闭包会话逻辑须稳定原生 JS；世界驱动 effect 会导致出题路径 ReferenceError（12–14 号包）
    effectWorldDrive: false,
    removeComments: true,
    enableTimeLimit: false,
    enablePrivate: false,
    outputFormat: "cjs",
    umdGlobalName: "Lib",
  };
}

export function formatBytes(n) {
  const v = Number(n) || 0;
  if (v < 1024) return `${v} B`;
  if (v < 1024 * 1024) return `${(v / 1024).toFixed(1)} KB`;
  return `${(v / 1024 / 1024).toFixed(2)} MB`;
}