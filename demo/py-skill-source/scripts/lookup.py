#!/usr/bin/env python3
"""客户续增洞察：按 row 或数据文件检索。"""
import argparse
import csv
import json
from pathlib import Path


def insight_from_row(row: dict) -> dict:
    code = str(row.get("客户编码", "") or "")
    growth = str(row.get("续增策略", "") or "")
    return {
        "客户编码": code,
        "续增策略": growth,
        "续增产品数": len([p for p in growth.split("/") if p.strip()]),
    }


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--row", default="", help="单行 JSON")
    p.add_argument("--data", default="", help="csv/json 路径")
    p.add_argument("--codes", default="", help="逗号分隔编码")
    args = p.parse_args()
    if args.row.strip():
        row = json.loads(args.row)
        print(json.dumps(insight_from_row(row), ensure_ascii=False))
        return
    if args.data and args.codes:
        path = Path(args.data)
        codes = {c.strip() for c in args.codes.split(",") if c.strip()}
        if path.suffix.lower() == ".csv":
            with path.open(encoding="utf-8") as f:
                for r in csv.DictReader(f):
                    if str(r.get("客户编码", "")) in codes:
                        print(json.dumps(insight_from_row(r), ensure_ascii=False))
        return
    raise SystemExit("需要 --row 或 --data + --codes")


if __name__ == "__main__":
    main()