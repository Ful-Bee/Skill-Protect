const skillText = `---
name: Customer Renewal Insights
description: Export field contracts, summarize one customer row, or query a CSV/JSON file by customer codes.
---

# Customer Renewal Insights

## What this does

Given customer codes and renewal signals, provide a field contract, a concise insight for one customer row, or batch results from a CSV/JSON file.

## When to use it

- An external system needs field meanings and types.
- You have one customer dictionary whose fields are listed in \`references/fields.md\`.
- You have a data file and a list of customer codes.

## How to run

The executable logic lives in \`scripts/schema.py\` and \`scripts/lookup.py\`.

| Scenario | Command |
| --- | --- |
| Export the field contract | \`python scripts/schema.py\` |
| Inspect one row | \`python scripts/lookup.py --row '<json>'\` |
| Query a file | \`python scripts/lookup.py --data <path> --codes 74067,2nq4jov2\` |

Do not invent fields when no data file or \`--row\` is provided.

## Business rules

- A renewal strategy is a demand signal; it does not mean the customer already purchased.
- Never tell a customer that they are already using a product unless the data proves it.
`;

const fieldsMd = `# Field contract

| Field | Type | Meaning |
| --- | --- | --- |
| customer_code | string | Customer identifier |
| renewal_strategy | string | Renewal or expansion signal |
| purchased_products | list | Products already recorded as purchased |
`;

const schemaPy = `def apply(ctx):
    return {
        "fields": [
            {"name": "customer_code", "type": "string"},
            {"name": "renewal_strategy", "type": "string"},
            {"name": "purchased_products", "type": "list"},
        ]
    }
`;

const lookupPy = `def apply(ctx):
    row = ctx.get("row", {})
    return {
        "customer_code": row.get("customer_code", ""),
        "renewal_signal": row.get("renewal_strategy", ""),
        "purchased_products": row.get("purchased_products", []),
    }
`;

export const englishDemoBundle = {
  skillText,
  references: [{ path: "fields.md", content: fieldsMd }],
  files: [
    { path: "SKILL.md", content: skillText },
    { path: "references/fields.md", content: fieldsMd },
    { path: "scripts/schema.py", content: schemaPy },
    { path: "scripts/lookup.py", content: lookupPy },
  ],
};
