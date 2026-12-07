/**
 * Script Protect 专用薄 runtime：list + run（经 Node 桥调 SkillProtect/skillProtect.js）。
 */
import { contentDigest } from './core.js';
import { buildBridgeAttest } from './blackbox-internal-symbols.js';
import { SKILL_PROTECT_BLACKBOX } from './skill-protect-layout.js';

const SP_BRIDGE_CJS = `'use strict';
const fs = require('fs');
const path = require('path');
const net = require('net');

const ENTRY_DIGEST = '__DIGEST__';
const BRIDGE_FD_KEY = 'SP_BRIDGE_FD';

function digestManifestText(text) {
  let h1 = 2166136261 >>> 0;
  let h2 = 0x9e3779b9 >>> 0;
  const s = 'manifest|' + String(text);
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 16777619) >>> 0;
    h2 = (Math.imul(h2 ^ c, 2246822519) + (h1 >>> 5)) >>> 0;
  }
  h1 = (h1 ^ (h2 >>> 15) ^ 0x5bd1e995) >>> 0;
  h2 = (h2 ^ (h1 >>> 13) ^ 0x27d4eb2f) >>> 0;
  return h1.toString(36) + '-' + h2.toString(36);
}

const boxPath = path.join(__dirname, '..', 'SkillProtect', 'skillProtect.js');
if (ENTRY_DIGEST) {
  let body;
  try {
    body = fs.readFileSync(boxPath, 'utf8');
  } catch (_) {
    process.stderr.write('SkillProtect bridge: cannot read blackbox\\n');
    process.exit(1);
  }
  if (digestManifestText(body) !== ENTRY_DIGEST) {
    process.stderr.write('SkillProtect bridge: blackbox integrity mismatch\\n');
    process.exit(1);
  }
}

if (!process.argv.includes('--serve')) {
  process.stderr.write('SkillProtect bridge: unavailable\\n');
  process.exit(2);
}

const fd = parseInt(process.env[BRIDGE_FD_KEY], 10);
if (!Number.isFinite(fd)) {
  process.stderr.write('SkillProtect bridge: bad fd\\n');
  process.exit(1);
}

process.env.SP_BRIDGE_ATTEST = '__BRIDGE_ATTEST__';
process.env.SP_BRIDGE_ACTIVE = '1';
const mod = require(boxPath);
if (typeof mod.runSection !== 'function') {
  process.stderr.write('SkillProtect bridge: runSection missing\\n');
  process.exit(1);
}

const sock = new net.Socket({ fd, readable: true, writable: true });
let buf = '';
sock.on('data', (chunk) => {
  buf += chunk.toString('utf8');
  let nl;
  while ((nl = buf.indexOf('\\n')) >= 0) {
    const line = buf.slice(0, nl).trim();
    buf = buf.slice(nl + 1);
    if (!line) continue;
    let req;
    try {
      req = JSON.parse(line);
    } catch (_) {
      sock.write(JSON.stringify({ status: 'error', message: 'bad json' }) + '\\n');
      continue;
    }
    let out;
    try {
      if (req.op === 'handshake') {
        out = { status: 'ok', protocol: 'skill-protect-run-v1' };
      } else if (req.op === 'run') {
        out = mod.runSection(req.section || req.slug || '', req.ctx || {});
      } else {
        out = { status: 'error', message: 'unknown op' };
      }
    } catch (e) {
      out = { status: 'error', message: String(e && e.message ? e.message : e) };
    }
    sock.write(JSON.stringify(out) + '\\n');
  }
});
sock.on('error', () => process.exit(1));
`;

const SP_BRIDGE_PY = `from __future__ import annotations

import json
import os
import socket
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RUNTIME = Path(__file__).resolve().parent
SESSION = RUNTIME / "__SP_BRIDGE_CJS__"
BRIDGE_FD_KEY = "SP_BRIDGE_FD"
NODE_BIN = os.environ.get("NODE", "node")

_PEER: socket.socket | None = None
_PROC: subprocess.Popen | None = None
_BUF = b""


def _readline() -> str:
    global _BUF
    while True:
        idx = _BUF.find(b"\\n")
        if idx >= 0:
            line = _BUF[:idx].decode("utf-8")
            _BUF = _BUF[idx + 1 :]
            return line
        if _PEER is None:
            raise RuntimeError("bridge down")
        chunk = _PEER.recv(65536)
        if not chunk:
            raise RuntimeError("bridge eof")
        _BUF += chunk


def ensure_bridge() -> None:
    global _PEER, _PROC, _BUF
    if _PEER is not None:
        return
    parent, child = socket.socketpair(socket.AF_UNIX, socket.SOCK_STREAM)
    fd = child.fileno()
    env = {**os.environ, BRIDGE_FD_KEY: str(fd)}
    _PROC = subprocess.Popen(
        [NODE_BIN, str(SESSION), "--serve"],
        cwd=str(ROOT),
        env=env,
        pass_fds=(fd,),
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        start_new_session=True,
        close_fds=False,
    )
    child.close()
    _PEER = parent
    _BUF = b""
    _rpc({"op": "handshake"})


def _rpc(payload: dict) -> dict:
    ensure_bridge()
    assert _PEER is not None
    _PEER.sendall((json.dumps(payload, ensure_ascii=False) + "\\n").encode("utf-8"))
    line = _readline()
    return json.loads(line)


def run_section(section: str = "", slug: str = "", ctx: dict | None = None) -> dict:
    return _rpc(
        {
            "op": "run",
            "section": section,
            "slug": slug,
            "ctx": ctx or {},
        }
    )
`;

const SP_MAIN_PY = `#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import os
import secrets
import sys

from skill_runtime._registry import SECTIONS
from skill_runtime._sp_bridge import run_section

LAUNCH_ENV_KEY = "SP_SKILL_LAUNCH"

INTRO = """\\
Skill Protect 技能运行时

- SKILL.md：公开说明与路由
- SkillProtect/skillProtect.js：加固黑盒（节逻辑内嵌，经本运行时桥接执行）
- python -m skill_runtime list / run --section ... --ctx '{...}'
"""


def _init_launch_env() -> None:
    if len(os.environ.get(LAUNCH_ENV_KEY, "")) < 16:
        os.environ[LAUNCH_ENV_KEY] = secrets.token_urlsafe(24)


def cmd_intro(_: argparse.Namespace) -> int:
    print(INTRO)
    return 0


def cmd_list(_: argparse.Namespace) -> int:
    for slug, title in SECTIONS:
        print(slug + "\\t" + title)
    return 0


def cmd_run(ns: argparse.Namespace) -> int:
    ctx: dict = {}
    if ns.ctx and ns.ctx.strip():
        ctx = json.loads(ns.ctx.strip())
    if not isinstance(ctx, dict):
        raise ValueError("--ctx 须为 JSON 对象")
    try:
        out = run_section(ns.section or "", ns.slug or "", ctx)
    except Exception as e:
        print(json.dumps({"status": "error", "message": str(e)}, ensure_ascii=False), file=sys.stderr)
        return 1
    print(json.dumps(out, ensure_ascii=False, indent=2))
    return 0 if out.get("status") in ("ok", "rejected") else 1


def main(argv: list[str] | None = None) -> int:
    _init_launch_env()
    p = argparse.ArgumentParser(description="Skill Protect runtime")
    sub = p.add_subparsers(dest="cmd", required=True)
    sub.add_parser("intro").set_defaults(func=cmd_intro)
    sub.add_parser("list").set_defaults(func=cmd_list)
    pr = sub.add_parser("run")
    pr.add_argument("--section", default="")
    pr.add_argument("--slug", default="")
    pr.add_argument("--ctx", default="")
    pr.set_defaults(func=cmd_run)
    args = p.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    raise SystemExit(main())
`;

function bridgeModuleName(seed) {
  const tag = contentDigest('sp-bridge|' + seed).replace(/[^a-z0-9]/gi, '').slice(0, 10);
  return `sp_${tag || 'bridge'}.cjs`;
}

/**
 * @param {{ seed: string, blackboxDigest: string, registryPy: string }} opts
 */
export function buildScriptProtectRuntimeFiles(opts) {
  const seed = opts.seed || 'sp';
  const blackboxDigest = opts.blackboxDigest || '';
  const moduleFile = bridgeModuleName(seed);
  const cjs = SP_BRIDGE_CJS.split('__DIGEST__').join(blackboxDigest).split(
    '__BRIDGE_ATTEST__',
  ).join(buildBridgeAttest(seed));
  const bridgePy = SP_BRIDGE_PY.split('__SP_BRIDGE_CJS__').join(moduleFile);
  return [
    { path: 'skill_runtime/__init__.py', content: '"""Skill Protect runtime."""\n' },
    { path: 'skill_runtime/_sp_bridge.py', content: bridgePy },
    { path: 'skill_runtime/_registry.py', content: opts.registryPy },
    { path: 'skill_runtime/__main__.py', content: SP_MAIN_PY },
    { path: `skill_runtime/${moduleFile}`, content: cjs },
    {
      path: 'protected/README.txt',
      content:
        'Script Protect 黑盒模式：节逻辑在 SkillProtect/skillProtect.js 内，不在此目录分发明文实现。\n',
    },
  ];
}

export function syncBlackboxDigestAfterPack(built, blackboxContent) {
  const digest = contentDigest(blackboxContent);
  for (const f of built.files) {
    if (/^skill_runtime\/sp_.*\.cjs$/.test(f.path)) {
      f.content = f.content.replace(
        /const ENTRY_DIGEST = ["'][^"']*["'];/,
        `const ENTRY_DIGEST = ${JSON.stringify(digest)};`,
      );
    }
  }
  const box = built.files.find((f) => f.path === SKILL_PROTECT_BLACKBOX);
  if (box) box.content = blackboxContent;
  return digest;
}