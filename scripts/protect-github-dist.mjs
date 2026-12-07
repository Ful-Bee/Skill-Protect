/**
 * 对 github-demo/dist/assets/*.js 走 ValueJS（发布前加固静态壳，不含 skill-protect/lib）。
 * 需已 build 且 VITE_VALUEJS_API_ORIGIN 或 VALUEJS_PACK_TARGET 指向可用打包服务。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const assetsDir = path.join(root, "dist", "assets");

/** 发布加固 dist 默认本机 ValueJS（与 pack 接口一致，不是 skill-protect 远程封装）。 */
const PACK_TARGET = String(
  process.env.VALUEJS_PACK_TARGET ||
  "http://127.0.0.1:3100",
).replace(/\/$/, "");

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

async function packFile(sourceName, sourceContent) {
  const payload = {
    sourceContent,
    sourceName,
    downloadFileName: sourceName,
    packMode: "balanced",
    effectProtectPriority: "perf",
    sizeMode: "standard",
    compressBusinessPayload: false,
    effectForceLoopIr: false,
    removeComments: true,
    enableTimeLimit: false,
    enablePrivate: false,
    outputFormat: "esm",
  };
  const res = await fetch(`${PACK_TARGET}/api/valuejs/pack`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(300000),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || data.success === false || typeof data.result?.outputContent !== "string") {
    const msg = isFcGatewayPayload(data)
      ? `${data.Code}: ${data.Message || res.status}`
      : data.error || data.Message || `HTTP ${res.status}`;
    throw new Error(`${sourceName}: ${msg}`);
  }
  return data.result.outputContent;
}

async function main() {
  if (!fs.existsSync(assetsDir)) {
    console.error("[protect-github-dist] 无 dist/assets，请先 npm run build");
    process.exit(1);
  }
  const jsFiles = fs
    .readdirSync(assetsDir)
    .filter((name) => name.endsWith(".js") && !name.includes(".protected."));
  if (!jsFiles.length) {
    console.warn("[protect-github-dist] 无可加固 JS，跳过");
    return;
  }
  console.log("[protect-github-dist] 打包服务:", PACK_TARGET);
  for (const name of jsFiles) {
    const filePath = path.join(assetsDir, name);
    const source = fs.readFileSync(filePath, "utf8");
    console.log("[protect-github-dist] 加固", name, `(${source.length} B)…`);
    const out = await packFile(name, source);
    fs.writeFileSync(filePath, out, "utf8");
    console.log("[protect-github-dist] 完成", name, `→ ${out.length} B`);
  }
}

main().catch((e) => {
  console.error("[protect-github-dist] 失败:", e.message || e);
  process.exit(1);
});