#!/usr/bin/env python3
"""从汇总 JSON 画趋势图（CLI 入口，无 apply）。"""
import argparse
import json
import sys


def build_series(rows: list[dict], key: str) -> list[float]:
    out = []
    for row in rows:
        try:
            out.append(float(row.get(key, 0)))
        except (TypeError, ValueError):
            out.append(0.0)
    return out


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--series-json", required=True, help="JSON 数组，每项为指标 dict")
    parser.add_argument("--metric", default="完成率")
    args = parser.parse_args()
    rows = json.loads(args.series_json)
    values = build_series(rows, args.metric)
    # demo：只打印，不真正画图
    print(json.dumps({"metric": args.metric, "points": values}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    sys.exit(main())