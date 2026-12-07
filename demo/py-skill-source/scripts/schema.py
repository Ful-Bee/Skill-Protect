#!/usr/bin/env python3
"""客户续增洞察：输出字段契约 JSON。"""
import json

SCHEMA = {
    "客户编码": "string",
    "产品清单": "string",
    "续增策略": "string",
    "加购潜力预测": "string",
}

if __name__ == "__main__":
    print(json.dumps(SCHEMA, ensure_ascii=False, indent=2))