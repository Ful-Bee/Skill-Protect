# Skill Protect · GitHub Pages Demo

与主站 [`skill-protect`](../) 同能力：**浏览器内**解析/封装；用户黑盒加固走 **`/api/valuejs/pack`**（线上默认香港 FC）。**不是** `/api/skill-protect` 远程封装。

## 在线

https://ful-bee.github.io/Skill-Protect/

## 发布（在主仓执行）

```bash
cd skill-protect
# 需本机 Ful-ValueJsServer :3100（dist 加固与试打包）
npm run publish:github-protected
```

流程：同步 `lib/`（不 commit）+ 源码 → 构建 → **本机 ValueJS 加固 `dist`**（失败可 `SKIP_PROTECT_GITHUB_DIST=1`）→ `gh-pages` 分支。

公开仓 `main` 只提交源码与 `demo/` 示例，勿 `git add lib/`。

```bash
cd github-demo && git add -A && git status   # 确认无 lib/
git commit && git push origin main
```

| 变量 | 说明 |
|------|------|
| `VALUEJS_PACK_TARGET` | 加固 dist / 试打包（默认 `http://127.0.0.1:3100`） |
| `SKIP_PROTECT_GITHUB_DIST=1` | 跳过 dist ValueJS（整包 Vite 产物词法门禁未全时） |
| `SKIP_GH_PAGES_DEPLOY=1` | 不推 gh-pages，仅本地 dist |

## 本地仿真

```bash
cd skill-protect && node scripts/sync-github-demo.mjs
cd github-demo && npm run dev    # :5192，/api/valuejs 代理 :3100
```