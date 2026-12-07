# Skill Protect · GitHub Pages Demo

Script Protect：在浏览器内解析 SKILL.md，生成 `SKILL.md` + `SkillProtect/skillProtect.js`（可选 ValueJS 加固）技能 ZIP。

## 在线体验

[打开 Skill Protect 在线 Demo](https://ful-bee.github.io/Skill-Protect/)

**首次开通 GitHub Pages（仓库管理员一次即可）：** [Settings → Pages](https://github.com/Ful-Bee/Skill-Protect/settings/pages) → **Build and deployment** → Source 选 **Deploy from a branch** → Branch **`gh-pages`** / **`/ (root)`** → Save。然后到 [Actions](https://github.com/Ful-Bee/Skill-Protect/actions/workflows/pages.yml) 点 **Run workflow** 或推送 `main`。若 Source 仍为 “GitHub Actions” 但从未成功部署过，`deploy-pages` 会失败并导致 404。

封装在页面内完成，**不上传** SKILL 正文。构建时 `npm run build` 仍会探测云上 Intent/Visit API（`VITE_VALUEJS_API_ORIGIN`），与打包逻辑无关。

## 功能说明

- **Script Protect 封装**：章节含 ` ```sp-exec` `时拆成 MD 叙事 + Python`apply(ctx)`；无围栏时整节暂存进 `.py` 并提示改写。
- **产物下载**：解压后在包根 `node SkillProtect/skillProtect.js list` / `run --section "…" --ctx '…'`。
- **内置示例**：`examples/sp-template-demo/SKILL.md`。

## 隐私

请勿上传密钥或客户数据。打包不经过 `/api/skill-protect/package`（该 API 仍可在服务端支持旧客户端，默认同样走 Script Protect）。

## 与主仓库

本目录为独立 Git 仓库 [Ful-Bee/Skill-Protect](https://github.com/Ful-Bee/Skill-Protect)。**公开仓不包含 `lib/`**；封装与 ValueJS 加固走阿里云 FC（`/api/skill-protect/*`）。发布流程见主仓 [docs/GITHUB-PUBLISH-VALUEJS.md](../docs/GITHUB-PUBLISH-VALUEJS.md)。

```bash
# 在 skill-protect 主目录
npm run publish:github-protected
# 同步 UI/示例 → ValueJS 试打包 → 构建 → 加固 dist/assets/*.js

cd github-demo && git add -A && git commit && git push
```

- **本地** `npm run dev`：`.env.development` 中 `VITE_VALUEJS_API_ORIGIN` 留空，Vite 将 `/api/valuejs`、`/api/skill-protect` 代理到 `http://127.0.0.1:3100`。
- **GitHub Pages / CI**：`scripts/build.mjs` 探活并注入 `VITE_VALUEJS_PACK_SERVICE_OK`；构建时 `VITE_VALUEJS_API_ORIGIN` 默认与 ValueJS Demo 相同（`valuejso-server-fvpifcaoaa.cn-hongkong.fcapp.run`）。

仅同步、不试打包：`npm run sync:github-demo`。跳过试打包：`SKIP_VALUEJS_SMOKE=1 npm run publish:github-demo`。

部署 Ful-ValueJsServer 时仍将主仓 `skill-protect/lib` 打入 FC 包，见 `Ful-ValueJsServer/scripts/build-fc-zip.mjs`。
