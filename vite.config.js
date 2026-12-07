import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { viteEnrichValueJsPackPlugin } from "./lib/vite-enrich-valuejs-pack.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

// GitHub Project Pages: https://ful-bee.github.io/Skill-Protect/
export default defineConfig({
  base: process.env.VITE_BASE || "./",
  root: __dirname,
  plugins: [vue(), viteEnrichValueJsPackPlugin()],
  build: {
    minify: process.env.VITE_BUILD_MINIFY === "0" ? false : "esbuild",
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes("/lib/") ||
            id.includes("\\lib\\") ||
            id.includes("skill-protect-core")
          ) {
            return "skill-protect-core";
          }
        },
        chunkFileNames: (chunkInfo) => {
          if (chunkInfo.name === "skill-protect-core") {
            return "assets/skill-protect-core.js";
          }
          return "assets/[name]-[hash].js";
        },
      },
    },
  },
  server: {
    host: "127.0.0.1",
    port: 5192,
    strictPort: true,
    proxy: {
      "/api/valuejs": {
        target: "http://127.0.0.1:3100",
        changeOrigin: true,
        bypass(req) {
          const p = (req.url || "").split("?")[0];
          if (req.method === "POST" && p === "/api/valuejs/pack") {
            return false;
          }
        },
      },
    },
  },
});