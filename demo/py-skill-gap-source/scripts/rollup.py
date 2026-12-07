#!/usr/bin/env python3
"""合并成员周报 Markdown 为单篇。"""
from __future__ import annotations

import json
from pathlib import Path


def read_member(path: str) -> str:
    return Path(path).read_text(encoding="utf-8")


def merge_bodies(paths: list[str]) -> str:
    parts = []
    for p in paths:
        parts.append(f"## {Path(p).stem}\n\n{read_member(p).strip()}")
    return "\n\n".join(parts)


def apply(ctx):
    paths = list(ctx.get("member_paths") or [])
    if not paths:
        return {"status": "error", "message": "需要 ctx.member_paths"}
    merged = merge_bodies([str(x) for x in paths])
    return {"markdown": merged, "member_count": len(paths)}