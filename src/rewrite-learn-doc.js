/** 方案二学习文档：以「团队周报汇总」缺口样例枚举不能保护的原文形态与目标结构。 */

export const REWRITE_LEARN_INTRO =
  "按本文约定写完，应可直接保护（待优化项 0）。对照「团队周报汇总」样例看清不能怎么写、应改成什么结构；与 skillprotect转化skill 共用同一套打包规则。";

/** @type {{ title: string, paragraphs: string[] }} */
export const REWRITE_LEARN_WHY = {
  title: "保护范围（产品约定）",
  paragraphs: [
    "方案二：按「照着写清单」完成 → 待优化项 0 → **直接保护**。方案一：转化 skill **文件夹进、文件夹出**（ZIP 解压为目录），按同清单交付 → **同样直接保护**。",
    "约定：每个要保护的入口 = 路由表一行 `` `python scripts/….py` `` + 对应 `scripts/*.py` 内 `def apply(ctx)`；或 MD 内 ```skill-protect``` 围栏（见标准演示）。",
    "上传稿可写 `python scripts/…`；保护后表内变为官方 run（预览「保护后-变更」）。无可执行逻辑的技能不必黑盒。",
  ],
};

/**
 * @typedef {{ label?: string, code: string }} LearnSnippet
 * @typedef {{
 *   label: string,
 *   from: string,
 *   to: string,
 *   sectionTitle?: string,
 *   paragraphs: string[],
 *   snippets: LearnSnippet[],
 * }} LearnMigrationRow
 * @typedef {{
 *   heading: string,
 *   paragraphs?: string[],
 *   snippets?: LearnSnippet[],
 *   rows?: LearnMigrationRow[],
 * }} LearnSection
 */

/** @type {Array<{ id: string, title: string, sections: LearnSection[] }>} */
export const REWRITE_LEARN_EXAMPLES = [
  {
    id: "write-checklist",
    title: "照着写清单（写完即可保护）",
    sections: [
      {
        heading: "SKILL.md",
        snippets: [
          {
            label: "必备结构",
            code: `## 执行方式
| 场景（=保护后 run 节名） | 条件（写清 ctx 键名与类型） | 调用 \`python scripts/xxx.py\` |

叙事章节：不要放 \`\`\`python\`\`\` 真代码
references/：只要 .md / .json 等，不要 .py`,
          },
        ],
      },
      {
        heading: "scripts/*.py",
        snippets: [
          {
            label: "每个出现在路由表的文件",
            code: `def apply(ctx):
    ...  # 从原 main/argparse 迁入，用 ctx.get("键")
    return {...}  # 必须 JSON 可序列化`,
          },
        ],
      },
      {
        heading: "完工自检",
        paragraphs: ["与 Demo 分析对齐；任一条不满足就对照下文「不能保护」或交给转化 skill。"],
        snippets: [
          {
            label: "待优化项应为 0",
            code: `✓ 每个要保护的 .py 都在表内（python scripts/…），不在正文单喊
✓ 每个被路由的 .py 都有 apply(ctx)（不要指望打包器猜）
✓ 无节内 python 示例块；无 references/*.py
✓ 可执行 .py 只在 scripts/ 下（根目录其它 .py 也会拦）`,
          },
        ],
      },
    ],
  },
  {
    id: "gap-catalog",
    title: "不能保护的原文（全量枚举）",
    sections: [
      {
        heading: "1. 打包器如何判定「待优化」",
        paragraphs: [
          "任一命中即无法「开始保护」（可仍下原文 ZIP）。与目录色标、分析结论芯片一致。",
        ],
        snippets: [
          {
            label: "待优化项类型",
            code: `待转脚本   scripts/*.py 未进入约定路由（见下 2、3）
需调整     某 ## 节内有 \`\`\`python\`\`\` / 像可执行代码，却无 skill-protect 围栏
路径告警   references/*.py（或其它产物路径）出现在上传包
缺 apply     路由已写但 .py 无 apply(ctx) → 须补全（见 §5），否则不应视为写完`,
          },
        ],
      },
      {
        heading: "2. scripts 未进约定路由",
        paragraphs: [
          "保护单元靠路由表扫描：整份 SKILL 里须出现 `` `python… scripts/<名>.py` ``（可在表格第三列）。",
          "以下都不算进边界：",
        ],
        snippets: [
          {
            label: "不认作路由的原文",
            code: `| 出图 | … | \`uv run scripts/chart.py\` |          ← 非 python scripts 前缀
| 导出 | … | \`scripts/layout.py --title x\` |   ← 裸脚本路径
正文：请执行 **scripts/layout.py** …            ← 仅叙述，无表行
正文：运行 python tools/foo.py（不在 scripts/）  ← 路径不在 scripts/*.py`,
          },
          {
            label: "应改成的结构（每个要保护的脚本一行）",
            code: `## 执行方式

| 场景     | 条件              | 调用                                        |
| -------- | ----------------- | ------------------------------------------- |
| 合并正文 | member_paths 就绪 | \`python scripts/rollup.py\`               |
| 出趋势图 | 需 series_json    | \`python scripts/chart.py --series-json '[]'\` |
| 排附件   | 有 title/body     | \`python scripts/layout.py --title …\`      |

规则：第三列反引号内以 python 开头，且含 scripts/某.py；多参数可写在同格作 Agent 示意。`,
          },
        ],
      },
      {
        heading: "3. 节内 ```python``` 示例（无围栏）",
        paragraphs: [
          "「口径示例」里若放了 def / import，打包器视为未标界的可执行片段。",
          "二选一：删掉代码块，只留文字说明；或拆成独立 ## + ```skill-protect```（与路由场景列标题一致）。",
        ],
        snippets: [
          {
            label: "不能保护的原文（节选）",
            code: `## 口径示例

\`\`\`python
def word_count(text: str) -> int:
    return len(text.split())
\`\`\``,
          },
          {
            label: "改写 A：纯说明（推荐作示例）",
            code: `## 口径示例

周报字数可用「按空白分词后的 token 数」估算，无需单独脚本入口。`,
          },
          {
            label: "改写 B：真要可执行则进围栏",
            code: `## 字数统计

公开说明：ctx.text 为周报正文，返回 {"words": n}。

\`\`\`skill-protect
def apply(ctx):
    text = str(ctx.get("text") or "")
    return {"words": len(text.split())}
\`\`\`

（并在路由表增加一行：\`python scripts/word_count.py\`；场景列「字数统计」= 保护后 run --section 节名。）`,
          },
        ],
      },
      {
        heading: "4. references 里的 .py",
        paragraphs: [
          "references/ 只放契约、说明、样例 JSON；可执行逻辑放 scripts/ 并写进路由，或进 skill-protect。",
        ],
        snippets: [
          {
            label: "不能保护的原文",
            code: `references/word_count.py   # 上传包内存在 → 路径告警`,
          },
          {
            label: "应改成的结构",
            code: `删除 references/word_count.py
若仍需要计数：合并进 scripts/rollup.py 或单独 scripts/word_count.py
                       + 路由表 \`python scripts/word_count.py\`
若仅需文档：把函数说明写进 references/format_rules.md（无 .py）`,
          },
        ],
      },
      {
        heading: "5. 路由已写，但脚本缺 apply(ctx)",
        paragraphs: [
          "清单要求每个被路由的 py **必须**自带 `def apply(ctx):`；不要依赖打包器启发式（续增 demo 里虽有特例，作者仍应按必写处理）。",
          "CLI 参数全部改为 ctx 键，在「条件」列写清。",
        ],
        snippets: [
          {
            label: "不能保护到位的原文（节选）",
            code: `# scripts/chart.py — 只有 argparse + main，无 apply(ctx)`,
          },
          {
            label: "应改成的 scripts 结构（节选）",
            code: `def apply(ctx):
    rows = ctx.get("series") or []
    metric = str(ctx.get("metric") or "完成率")
    # 原 main() 中的画图/计算逻辑
    return {"metric": metric, "points": [...]}`,
          },
        ],
      },
    ],
  },
  {
    id: "gap-demo",
    title: "样例「团队周报汇总」逐项对照",
    sections: [
      {
        heading: "上传稿里四条与改法",
        paragraphs: [
          "与 demo/py-skill-gap-source 一致；改完参照 demo/py-skill-gap-resolved，待优化项应为 0。",
        ],
        rows: [
          {
            label: "① rollup.py（已基本合格）",
            from: "`python scripts/rollup.py`",
            to: "保持；确认 scripts/rollup.py 含 apply(ctx)，ctx.member_paths 与表内「条件」一致",
            paragraphs: [
              "场景列「合并正文」= 打包后 run --section 用的节名（与自动 ingest 标题一致）。",
            ],
            snippets: [
              {
                label: "apply 与条件对齐（节选）",
                code: `def apply(ctx):
    paths = list(ctx.get("member_paths") or [])
    ...`,
              },
            ],
          },
          {
            label: "② chart.py（表内调用不可解析）",
            from: "`uv run scripts/chart.py`",
            to: "`python scripts/chart.py --series-json '[]'`（示例参数）",
            paragraphs: [
              "改表后打包器才能 ingest；并补 apply(ctx)，用 ctx 承接 --series-json / --metric。",
            ],
            snippets: [],
          },
          {
            label: "③ layout.py（仅正文提及）",
            from: "正文：执行 scripts/layout.py",
            to: "路由表新增一行：`python scripts/layout.py --title … --body-file …`",
            paragraphs: [
              "任一在包里要保护的 scripts/*.py 都必须出现在路由表，不能只在正文叫 Agent 跑。",
            ],
            snippets: [],
          },
          {
            label: "④ 口径示例 + references/word_count.py",
            from: "```python def …```；references/*.py",
            to: "删示例代码或迁入围栏；删除或迁出 references 下 .py",
            paragraphs: [
              "见上一节「不能保护的原文」第 3、4 条。",
            ],
            snippets: [],
          },
        ],
      },
      {
        heading: "改完后的整体骨架（寻常 Skill，仍无需写 Skill Protect 话术）",
        snippets: [
          {
            label: "SKILL.md 结构清单",
            code: `# 标题 + 何时使用（纯叙事）

## 执行方式
| 场景 | 条件（写清 ctx 字段） | 调用 \`python scripts/….py\` … |

## 其它叙事节（无 \`\`\`python\`\`\` 真逻辑）

## 参考资料
references/*.md / *.json  only`,
          },
          {
            label: "scripts/ 清单",
            code: `每个出现在路由表的 .py：
  - def apply(ctx):
  - return 可 JSON 序列化的 dict/list
  - 不再依赖购买者磁盘上独立跑 python scripts/…（保护后由官方 CLI run）`,
          },
        ],
      },
    ],
  },
  {
    id: "ok-reference",
    title: "对照：可直接保护的寻常写法",
    sections: [
      {
        heading: "客户续增洞察（py-skill-source）",
        paragraphs: [
          "MD 路由表第三列全是 `` `python scripts/…` ``；每个 scripts 含 `apply(ctx)`；无节内 python、无 references/*.py。",
          "上传稿不必手写 skill-protect 围栏；点保护后表内命令变为 run，scripts 进黑盒。",
        ],
        snippets: [
          {
            label: "路由表示例（合格）",
            code: `| 导出字段契约 | 对接前要字段类型约定 | \`python scripts/schema.py\` |
| 单行洞察     | 已有一行 dict        | \`python scripts/lookup.py --row '<json>'\` |`,
          },
        ],
      },
      {
        heading: "标准围栏 Skill（template-source）",
        paragraphs: [
          "无 scripts/：逻辑直接在 ```skill-protect``` 内，每节一个 apply(ctx)。适合从零按 Skill Protect 写的技能。",
        ],
      },
    ],
  },
  {
    id: "ctx-argparse",
    title: "附录：原 CLI → ctx → apply（大脚本用方案一）",
    sections: [
      {
        heading: "自助改法摘要",
        paragraphs: [
          "下面「原 → ctx 约定 → apply」是同一件事的三层，不是三种任选其一的写法。",
          "原：上传稿路由表里的 python 命令（可保留，打包器仍能识别）。",
          "ctx 约定：保护后没有磁盘上的 argparse，须在 MD「条件」列写清 Agent 要组哪些键。",
          "apply：受保护的可执行体（多在 scripts/*.py 里补 def apply(ctx)，打包抽取进黑盒；从零写的 Skill 也可直接写在 skill-protect 围栏里）。",
          "子命令多、文件上千行：下载 skillprotect转化skill，在 AI 助手里附文件夹改写后重传。",
        ],
        snippets: [
          {
            label: "同一脚本，三层对照（举例）",
            code: `① 原（上传稿路由表第三列，示例）
   python scripts/chart.py --series-json '[…]' --metric 完成率

② ctx 约定（写进「条件」或节说明，保护后 Agent 组参）
   {"series": [...], "metric": "完成率"}

③ apply（scripts/*.py 或 skill-protect 围栏内，打包后加密）
   def apply(ctx):
       ...
       return {"points": [...]}`,
          },
        ],
      },
    ],
  },
];