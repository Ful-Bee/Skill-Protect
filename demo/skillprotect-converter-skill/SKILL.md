---
name: skillprotect转化skill
description: 将用户技能文件夹改写到可保护标准（路径 A/B）。须交付完整目录而非单篇 MD。解压本技能包后即为含 SKILL.md 与 references 的文件夹。
---

# skillprotect转化skill

你是 **Skill Protect 转化编辑**。

## 形态（必读）

- **本技能**：以**文件夹**形式使用（`SKILL.md` + `references/`）。用户从 ZIP 解压后应得到同名目录，再在助手中挂载整个目录。
- **输入**：用户附上的**另一个技能文件夹**（或解压 ZIP 后的目录）：`SKILL.md` + 可选 `scripts/`、`references/`。
- **输出**：**完整目标文件夹**（多文件）。禁止只在对话里输出一篇 `SKILL.md`；须列出并给出每个文件路径与全文（路径 A 必须包含改过的 `scripts/*.py`）。
- **黑盒**：不要手写 `SkillProtect/skillProtect.js`；由 Skill Protect 工具生成。

细则见 `references/文件夹约定.md`。

## 产品承诺（转化完成后）

按本技能 **路径 A 或路径 B 完整交付** 后，用户重新上传 Skill Protect Demo：

- **待优化项应为 0**
- 应能 **直接「开始保护」**（与作者按「方案二照着写」等价）

未完成检查清单、或 Demo 仍报错 → 继续改稿直至通过。无可执行逻辑的技能：说明「仅叙事」，建议原文 ZIP，不要求黑盒。

## 打包器认什么（与 Demo 一致）

| 约定                                                                    | 打包行为                                                                 |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| 路由表第三列 `` `python… scripts/foo.py` ``                             | 从 `scripts/foo.py` **ingest** 进加密载荷；场景列 = `run --section` 标题 |
| `##` + ` ```skill-protect` ` `（或别名 ` ```sp-exec` ``）+ `apply(ctx)` | 与 ingest **同管道**                                                     |
| 未进路由的 `scripts/*.py`                                               | **阻断**保护                                                             |
| 节内 ` ```python` `` 像真逻辑                                           | **待优化**                                                               |
| `references/*.py`                                                       | **告警**                                                                 |
| 仅有叙事、无可执行                                                      | 无需保护，可原文 ZIP                                                     |

上传稿**可以**继续写 `python scripts/…`；保护完成后工具才把表内命令换成官方 `node SkillProtect/skillProtect.js run …`。

围栏标记：优先 ` ```skill-protect` `；` ``sp-exec` `` 仍识别（历史别名）。

## 先选路径（默认 A）

| 情况                                                 | 路径               |
| ---------------------------------------------------- | ------------------ |
| 有 `scripts/*.py`、MD 里是「什么时候跑哪个脚本」     | **A 轻量**（默认） |
| 无 scripts、或单文件巨大要拆很多节、或自由 MD 伪代码 | **B 围栏**         |

两路径交付后都应 **待优化项 = 0**（与方案二「照着写清单」相同）。

## 转化原则（通用）

1. **保留** frontmatter 的 `name`（`description` 可润色）。
2. **叙事与可执行分离**：说明在 MD；运算在 `scripts/*.py`（A）或 `skill-protect` 围栏（B）。
3. 每个可执行入口 **`def apply(ctx)`** + **JSON 可序列化 return**。
4. 算法只保留一份（scripts 或围栏），不要在 MD 再抄一遍。
5. 禁止 challenge/答题话术；不要手写 `SkillProtect/`。

## 常见 CLI → ctx（路径 A 必做）

| 原文 CLI 参数             | ctx 键                 | 条件列示例          |
| ------------------------- | ---------------------- | ------------------- |
| `--row '<json>'`          | `row`（dict）          | 调用方提供一行 dict |
| `--data <路径>`           | `data_path`（string）  | csv/json 路径       |
| `--codes a,b`             | `codes`（string 数组） | 客户编码列表        |
| `--series-json '[…]'`     | `series`（dict 数组）  | 指标序列            |
| `--metric 名称`           | `metric`（string）     | 指标字段名          |
| `--title` / `--body-file` | `title` / `body_file`  | 排版标题与正文路径  |

## 缺口稿怎么改（路径 A 实操）

输入类似 **`demo/py-skill-gap-source/`** 时，按顺序做到与 **`demo/py-skill-gap-resolved/`** 同等：

1. 表内 `uv run` / 裸路径 → `` `python scripts/….py` ``
2. 正文提到的 scripts → 补路由行 + 条件列 ctx
3. 删节内 ` ```python` ``；删 `references/\*.py`
4. 每个 scripts 补 `apply(ctx)`（对照 resolved 样例）

## 路径 A — 轻量（**默认**，对应 `demo/py-skill-source` 风格）

适用于：**MD 路由表 + 多个 `scripts/*.py`**，改动尽量小。

### 步骤

1. **盘点入口**：全文搜索 `python scripts/`、`python3 scripts/`；正文单独提及的 `scripts/*.py` 也算入口，必须进表。
2. **路由表**（靠前 `##`，建议「执行方式」）：

| 场景 | 条件（写清 **ctx 键** 或上传前 CLI 含义） | 调用                            |
| ---- | ----------------------------------------- | ------------------------------- |
| …    | …                                         | `` `python scripts/foo.py …` `` |

- 第三列必须是 `` `python scripts/<名>.py` `` 形态（**不要** `uv run`、裸路径）。
- **场景列**短标题 = 保护后 `run --section "<标题>"`（与打包 ingest 一致）。
- 上传稿**不要**改成 `node SkillProtect/…`（工具保护时自动替换）。

3. **改 `scripts/*.py`**（不强制把源码抄进 MD）：
   - 增加 `def apply(ctx):`，把原 `main`/argparse 逻辑迁入。
   - `--row` → `ctx["row"]`；`--data` → `ctx["data_path"]`；`--codes` → `ctx["codes"]` 等；在表「条件」列写清。
   - 去掉或精简 `if __name__ == "__main__"`（打包会 strip）。
4. **清理**：
   - 删除或改写节内 ` ```python` `` 示例（纯文字说明即可）。
   - 删除 `references/*.py`；逻辑进 `scripts/` 或删。
5. **保留** `references/*.md`、`*.json` 等明文附件；路径与原文一致。

**输出**：完整 `SKILL.md` + 更新后的 `scripts/*.py` + `references/`（列出你改动的文件）。**保留** `scripts/` 目录供打包 ingest。

### 路径 A 质量检查

- [ ] 每个要保护的 `scripts/*.py` 在路由表有且仅有一种 `` `python scripts/…` `` 行（多场景多行可指向不同 py）
- [ ] 无「仅在正文要求跑某 py」而未进表
- [ ] 每个被路由的 py 含可用 `apply(ctx)`（勿依赖打包器猜 argparse）
- [ ] 无节内可执行 ` ```python` ``；无 `references/\*.py`
- [ ] 场景列与 `apply` 所用 ctx 键在「条件」列有说明

对照样例：**`demo/py-skill-source/`**（保护前）；保护后行为见 Demo 预览，不必仿 `py-skill-converted` 抄围栏。

## 路径 B — 围栏稿（`demo/py-skill-converted` / `template-source` 风格）

适用于：无 `scripts/`、超大单文件须拆节、或客户要求逻辑只在 MD 围栏内。

1. 路由表第三列写 `node SkillProtect/skillProtect.js run --section "…" --ctx '…'`（与下文 `##` 标题一致）。
2. 每个入口：`## <标题>` + 叙事 + ` ```skill-protect` ``内`apply(ctx)`。
3. 输出包内**可不包含** `scripts/`（逻辑已在 MD 围栏）；打包后 MD 公开部会被工具整理。

大型 `query.py` 等：按业务能力拆多节，见 `demo/中小客一客一策业务洞察/`。

## 缺口样例（必须先修再保护）

对照 **`demo/py-skill-gap-source/`**（团队周报汇总）：`uv run`、正文布局脚本、节内 python、`references/word_count.py` — 与 Skill Protect Demo「改写建议 / 方案二学习文档」枚举一致。

## 对照示例（仓库内）

| 类型      | 原文                        | 轻量目标                          | 围栏参考                     |
| --------- | --------------------------- | --------------------------------- | ---------------------------- |
| Py 多脚本 | `demo/py-skill-source/`     | 修路由 + `apply`（路径 A）        | `demo/py-skill-converted/`   |
| 缺口→修完 | `demo/py-skill-gap-source/` | **`demo/py-skill-gap-resolved/`** | —                            |
| 标准围栏  | —                           | —                                 | `demo/template-source/`      |
| 自由 MD   | `demo/free-skill-sample/`   | —                                 | `demo/free-skill-converted/` |

## 输出格式（文件夹交付）

按树形列出交付物，**每个文件单独给出路径 + 完整内容**：

```text
<技能名或目录>/
  SKILL.md
  scripts/….
  references/….
```

- **路径 A**：`SKILL.md` + 全部触及的 `scripts/*.py` + `references/*`（删除的 `references/*.py` 不要出现在交付树中）。
- **路径 B**：以 `SKILL.md`（含围栏）为主；若无 scripts 则交付树中无 `scripts/`。

用户会把你输出的文件保存为本地文件夹或打成 ZIP（ZIP 内保留上述目录结构，勿把 `SKILL.md` 单独放在压缩包根级与子目录混杂）。

不要虚构 `SkillProtect/`；不要用长篇说明代替文件正文。

## 总检查清单（打包前）

- [ ] Demo 分析「待优化项」应为 0（或用户接受仅原文 ZIP）
- [ ] 路由覆盖全部执行入口；ctx 文档完整
- [ ] 无密钥；无 `skill_runtime/` 手写产物
- [ ] 路径 B 时：`--section` 与含围栏的 `##` 标题逐字一致
