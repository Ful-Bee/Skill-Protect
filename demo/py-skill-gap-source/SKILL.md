---
name: 团队周报汇总
description: 把各成员周报合并成一份、可选生成趋势图并排版权式。可执行文件在 scripts/；版式说明见 references/。
---

# 团队周报汇总

## 这能帮你干什么

把多人提交的 Markdown 周报合成一份总览；需要时对指标画折线图；最后按模板排出可发群的附件。

## 何时使用

- 周五收齐 `members/*.md` 后要出「本周汇总」
- 经理要看近四周某个指标走势
- 要把汇总导出成固定版式的 HTML/PDF（见排版脚本）

## 执行方式

| 场景       | 条件                         | 调用                          |
| ---------- | ---------------------------- | ----------------------------- |
| 合并正文   | 成员稿路径列表已准备好       | `python scripts/rollup.py`    |
| 出趋势图   | 本机已装 matplotlib          | `uv run scripts/chart.py`     |

附件排版不走上表：在项目根执行 **scripts/layout.py**，具体参数见该文件顶部注释（依赖较多，未写进表）。

## 口径示例

统计周报字数时可参考：

```python
def word_count(text: str) -> int:
    return len(text.split())
```

仅作说明，不是 Agent 的正式调用入口。

## 参考资料

- `references/format_rules.md`：标题层级与禁用语
- `references/word_count.py`：历史遗留的计数函数（部分老环境仍会 import）