/**
 * 打包 ingest：把 scripts/*.py 编成围栏内 Python（须产出 def apply(ctx)）。
 */

/** @param {string} content */
export function stripMainGuard(content) {
  return String(content || '')
    .replace(/\nif __name__\s*==\s*['"]__main__['"]\s*:\s*\n[\s\S]*$/m, '')
    .trim();
}

/**
 * @param {string} scriptPath
 * @param {string} content
 * @param {{ invoke?: string, scenario?: string }} hint
 */
export function pythonFenceBodyForIngest(scriptPath, content, hint = {}) {
  const body = String(content || '').trim();
  const invoke = String(hint.invoke || '');
  if (/\bdef\s+apply\s*\(\s*ctx\s*\)/.test(body)) {
    return stripMainGuard(body);
  }

  const modulePart = stripMainGuard(body);

  if (/\bSCHEMA\s*=\s*\{/.test(modulePart) && /schema\.py/i.test(scriptPath)) {
    return `${modulePart}

def apply(ctx):
    _ = ctx
    return dict(SCHEMA)`;
  }

  if (/\bdef\s+insight_from_row\s*\(/.test(modulePart)) {
    if (invoke.includes('--data') || /批查|文件/.test(String(hint.scenario || ''))) {
      return `${modulePart}

def apply(ctx):
    import csv
    from pathlib import Path

    data_path = str(ctx.get("data_path") or "").strip()
    codes = ctx.get("codes") or []
    if not data_path or not codes:
        return {"status": "error", "message": "需要 data_path 与 codes"}
    want = {str(c).strip() for c in codes if str(c).strip()}
    path = Path(data_path)
    if path.suffix.lower() != ".csv":
        return {"status": "error", "message": "demo 仅支持 csv"}
    out = []
    with path.open(encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if str(r.get("客户编码", "")) in want:
                out.append(insight_from_row(r))
    return {"records": out}`;
    }
    return `${modulePart}

def apply(ctx):
    row = dict(ctx.get("row") or {})
    if not row:
        return {"status": "error", "message": "需要 ctx.row"}
    return insight_from_row(row)`;
  }

  return `${modulePart}

def apply(ctx):
    _ = ctx
    raise NotImplementedError(
        "打包 ingest 未能自动包装 ${scriptPath}；请补 apply(ctx) 或用 skillprotect转化skill 改写"
    )`;
}