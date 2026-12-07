/**
 * 仅对 Vite 拆出的 skill-protect 核心 chunk 走 ValueJS（不加固整站 Vue 壳）。
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const assetsDir = path.join(root, "dist", "assets");

const CORE_CHUNK = "skill-protect-core.js";

const PACK_TARGET = String(
  process.env.VALUEJS_PACK_TARGET || "http://127.0.0.1:3100",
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
  const { buildSkillProtectValueJsPackPayloadNoHostRequire } = await import(
    "../lib/valuejs-pack-preset.js"
  );
  const payload = buildSkillProtectValueJsPackPayloadNoHostRequire({
    sourceName,
    sourceContent,
  });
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
  const corePath = path.join(assetsDir, CORE_CHUNK);
  if (!fs.existsSync(corePath)) {
    console.error(
      `[protect-github-dist] 未找到 ${CORE_CHUNK}，请确认 vite manualChunks 已拆出 lib/`,
    );
    process.exit(1);
  }
  const source = fs.readFileSync(corePath, "utf8");
  console.log("[protect-github-dist] 打包服务:", PACK_TARGET);
  console.log("[protect-github-dist] 加固核心", CORE_CHUNK, `(${source.length} B)…`);
  const out = await packFile("skill-protect-core.js", source);
  fs.writeFileSync(corePath, out, "utf8");
  console.log("[protect-github-dist] 完成", CORE_CHUNK, `→ ${out.length} B`);
  const extras = fs
    .readdirSync(assetsDir)
    .filter((n) => n.endsWith(".js") && n !== CORE_CHUNK);
  if (extras.length) {
    console.log("[protect-github-dist] 未加固 UI 壳:", extras.join(", "));
  }
}

main().catch((e) => {
  console.error("[protect-github-dist] 失败:", e.message || e);
  process.exit(1);
});