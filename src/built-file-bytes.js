/** 浏览器 ZIP：与 lib/package-file-encoding 行为一致，避免公开仓依赖 lib/ */

function base64ToBytes(b64) {
  const raw = atob(String(b64 || ""));
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

function utf8ToBytes(text) {
  return new TextEncoder().encode(String(text ?? ""));
}

/** @param {{ path: string, content: string, encoding?: string }} f */
export function builtFileBytes(f) {
  if (!f) return new Uint8Array(0);
  if (f.encoding === "base64") return base64ToBytes(f.content);
  return utf8ToBytes(f.content);
}