#!/usr/bin/env python3
"""排版导出（仅在正文提及，未进路由表）。"""
import argparse
import json


def layout_html(title: str, body_md: str) -> str:
    safe_title = title.replace("<", "")
    return f"<!doctype html><title>{safe_title}</title><article>{body_md}</article>"


def main() -> int:
    p = argparse.ArgumentParser()
    p.add_argument("--title", required=True)
    p.add_argument("--body-file", required=True)
    args = p.parse_args()
    body = open(args.body_file, encoding="utf-8").read()
    html = layout_html(args.title, body)
    print(html[:200])
    return 0


if __name__ == "__main__":
    raise SystemExit(main())