import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import vue from "@vitejs/plugin-vue";

const __dirname = dirname(fileURLToPath(import.meta.url));

// GitHub Project Pages: https://ful-bee.github.io/Skill-Protect/（CI 注入 VITE_BASE）
export default defineConfig({
  base: process.env.VITE_BASE || "./",
  root: __dirname,
  plugins: [vue()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: undefined,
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
      },
      "/api/skill-protect": {
        target: "http://127.0.0.1:3100",
        changeOrigin: true,
      },
    },
  },
});