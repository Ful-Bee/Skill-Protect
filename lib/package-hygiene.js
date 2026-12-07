/**
 * 受保护技能包落盘收尾：去掉试跑残留、删除过期的 sp_*.cjs 桥启动器。
 */
import { mkdirSync, writeFileSync, readdirSync, unlinkSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { builtFileBytes } from './package-file-encoding.js';

const BRIDGE_LAUNCHER_RE = /^sp_[a-z0-9]+\.cjs$/i;
const RUNTIME_EPHEMERAL = new Set(['.bridge.pid']);

/**
 * @param {Array<{ path: string, content: string }>} files protectCore 输出
 * @returns {Set<string>} skill_runtime/ 下应保留的 basename
 */
export function skillRuntimeKeepBasenames(files) {
  const keep = new Set();
  for (const f of files) {
    if (!f.path.startsWith('skill_runtime/')) continue;
    const base = f.path.slice('skill_runtime/'.length);
    if (base && !base.includes('/')) keep.add(base);
  }
  return keep;
}

/**
 * @param {string} runtimeDir 绝对路径 …/skill_runtime
 * @param {Set<string>} keepBasenames
 */
export function pruneSkillRuntimeDir(runtimeDir, keepBasenames) {
  let names;
  try {
    names = readdirSync(runtimeDir);
  } catch {
    return { removed: [] };
  }
  const removed = [];
  for (const name of names) {
    const full = join(runtimeDir, name);
    if (RUNTIME_EPHEMERAL.has(name)) {
      try {
        unlinkSync(full);
        removed.push(name);
      } catch {
        /* ignore */
      }
      continue;
    }
    if (!BRIDGE_LAUNCHER_RE.test(name)) continue;
    if (keepBasenames.has(name)) continue;
    try {
      if (statSync(full).isFile()) {
        unlinkSync(full);
        removed.push(name);
      }
    } catch {
      /* ignore */
    }
  }
  return { removed };
}

export function writePackageFiles(pkgRoot, files) {
  for (const f of files) {
    const dest = join(pkgRoot, f.path);
    mkdirSync(dirname(dest), { recursive: true });
    writeFileSync(dest, f.content, 'utf8');
  }
}

/** 写入产物并清理 skill_runtime 试跑残留与过期桥 launcher。 */
export function writeProtectedPackageToDisk(pkgRoot, files) {
  writePackageFiles(pkgRoot, files);
  const keep = skillRuntimeKeepBasenames(files);
  return pruneSkillRuntimeDir(join(pkgRoot, 'skill_runtime'), keep);
}