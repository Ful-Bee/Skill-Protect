---
name: 销售商机打分
description: 给潜在客户或商机打 0–100 分，分成优先跟进、正常培育、可暂缓三档。
---

## 这能帮你干什么

客户或商机进来后，常要问：**要不要马上跟？还是可以缓一缓？**

按五个方面估分，加总成 **0–100 分**，再对应三档跟进节奏。这里的「商机」即潜在客户、待跟进客户（CRM 里一条记录也行）。

## 何时使用

- 「这条客户要不要优先跟？」「算不算热单？」
- 需要一条清晰结论：多少分、哪一档、建议多快联系

## 日常使用（给人看的）

**不用提前写命令，也不用自己填 JSON。**

1. 用自然语言说明这条客户/商机（或贴上 CRM 摘要）。
2. 由 **Agent** 根据下文五个维度理解情况并算出总分、档位。
3. 听 Agent 用大白话说明：分数、**优先跟进 / 正常培育 / 可暂缓**，以及跟进节奏。

如需对照字段含义，可打开附件 `references/contract.json`（给 Agent 读即可，不必背）。

## 五个维度（子分）

| 方面       | 关注点             | 满分 |
| ---------- | ------------------ | ---- |
| 产品匹配   | 需求与产品有多合拍 | 30   |
| 购买意向   | 想买的力度         | 25   |
| 决策影响力 | 对接人能否推动决策 | 20   |
| 时机       | 现在是否适合推进   | 15   |
| 互动       | 近期联系是否活跃   | 10   |

加总最高 100 分，三档：

- **优先跟进**：75–100，建议尽快联系
- **正常培育**：40–74，按计划保持触达
- **可暂缓**：0–39，优先级靠后

（保护后技能内部用 HOT / WARM / COLD 与上表对应，对外说中文即可。）

## 商机打分

本节根据五个子分计算 0–100 分与跟进档位；具体实现由 Skill Protect 保护，不在正文展示。

```skill-protect
def apply(ctx):
    lead = dict(ctx.get("lead") or {})
    fit = float(lead.get("fit", 0) or 0)
    intent = float(lead.get("intent", 0) or 0)
    authority = float(lead.get("authority", 0) or 0)
    timing = float(lead.get("timing", 0) or 0)
    engagement = float(lead.get("engagement", 0) or 0)
    fit = max(0.0, min(fit, 30.0))
    intent = max(0.0, min(intent, 25.0))
    authority = max(0.0, min(authority, 20.0))
    timing = max(0.0, min(timing, 15.0))
    engagement = max(0.0, min(engagement, 10.0))
    score = round(fit + intent + authority + timing + engagement, 1)
    if score >= 75:
        category = "HOT"
    elif score >= 40:
        category = "WARM"
    else:
        category = "COLD"
    return {
        "score": score,
        "category": category,
        "components": {
            "fit": fit,
            "intent": intent,
            "authority": authority,
            "timing": timing,
            "engagement": engagement,
        },
    }
```

## 给 Agent 的说明

**你的职责**：根据对话或 CRM 信息估五个子分，触发受保护算分，再用口语回报结论；不要向终端用户展示 JSON、命令或代码。

**何时算分**：五个子分心里已经有数时（字段含义见上表与 `references/contract.json`）。

**怎么回报**：用口语说清分数和三档跟进建议即可。
