# Skill Protect

Skill 保护封装：上传 SKILL.md 与附带文档，生成分章领取的受保护技能 ZIP。

## 在线体验

[打开 Skill Protect 在线 Demo](https://ful-bee.github.io/Skill-Protect/)

发布到 GitHub Pages 时，`npm run build`（`scripts/build.mjs`）会在构建前探测 ValueJS 保护服务，将结果写入 `VITE_VALUEJS_PACK_SERVICE_OK`；浏览器端不会请求 `/api/valuejs/status`。

## 功能说明

- **Skill 封装**：解析 SKILL.md 章节，生成 `skill_runtime` + 加固入口 `scripts/a.js`。
- **ValueJS 加固**：经本机或云上 Ful-ValueJsServer 打包入口脚本（需配置 `VITE_VALUEJS_API_ORIGIN`）。
- **产物下载**：封装完成后下载 ZIP，解压即可供 Agent 使用 `python -m skill_runtime`。

## 安全声明

在线 Demo 会上传你选择或拖拽的 Skill 内容到保护服务，仅用于当次封装与加固。请勿上传密钥、客户数据或不可对外传输的正式源码。

## 与主仓库

本目录为 **GitHub Pages 用 Demo**（与 ValueJS 的 `github-demo` 同构）。推送到 [Skill-Protect](https://github.com/Ful-Bee/Skill-Protect) 的仅为本目录内容，不含主仓库的 `test/`、`docs/` 等。

为在浏览器内完成「解析 + 生成入口」，Demo 内附带一份 `lib/` 与 `examples/` 副本。主工程迭代后请同步：

```bash
# 在 skill-protect 仓库根目录
rsync -a src/ github-demo/src/
rsync -a lib/ github-demo/lib/
rsync -a examples/ github-demo/examples/
```