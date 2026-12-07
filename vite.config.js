import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";
import { viteEnrichValueJsPackPlugin } from "./lib/vite-enrich-valuejs-pack.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: "./",
  root: __dirname,
  plugins: [vue(), viteEnrichValueJsPackPlugin()],
  resolve: {
    alias: {
      "@skill-protect-lib": resolve(__dirname, "lib"),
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
          const pathOnly = (req.url || "").split("?")[0];
          if (req.method === "POST" && pathOnly === "/api/valuejs/pack") {
            return false;
          }
        },
      },
      "/api/skill-protect": {
        target: "http://127.0.0.1:3100",
        changeOrigin: true,
      },
    },
  },
});