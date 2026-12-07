/**
 * Node 构建机：解析本机 python3 并生成钉扎（勿被 Vite 浏览器入口引用）。
 */
import { createHash } from 'node:crypto';
import { existsSync, openSync, readSync, closeSync, realpathSync, statSync } from 'node:fs';
import { join } from 'node:path';
import {
  SP_PYTHON_HEAD_BYTES,
  SP_PYTHON_MIN_BYTES,
  trustedPythonSearchDirsForSnippet,
} from './python-trusted-exe-snippets.js';

/** @returns {string[]} */
export function trustedPythonSearchDirs() {
  return trustedPythonSearchDirsForSnippet();
}

/**
 * @param {string} exePath
 * @returns {boolean}
 */
export function pythonBinaryLooksNative(exePath) {
  let st;
  try {
    st = statSync(exePath);
  } catch {
    return false;
  }
  if (!st.isFile() || st.size < SP_PYTHON_MIN_BYTES) return false;
  let fd;
  try {
    fd = openSync(exePath, 'r');
    const buf = Buffer.alloc(4);
    readSync(fd, buf, 0, 4, 0);
    if (buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) return true;
    if (buf.readUInt32BE(0) === 0xcafebabe) return true;
    const le = buf.readUInt32LE(0);
    if (le === 0xfeedface || le === 0xfeedfacf || le === 0xcefaedfe) return true;
    return false;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) closeSync(fd);
  }
}

/**
 * @returns {{ exe: string, size: number, headDigest: string } | null}
 */
export function resolveTrustedPythonAtBuild() {
  const names = process.platform === 'win32' ? ['python.exe', 'python3.exe'] : ['python3'];
  for (const dir of trustedPythonSearchDirs()) {
    if (!dir || !existsSync(dir)) continue;
    for (const name of names) {
      const cand = join(dir, name);
      if (!existsSync(cand)) continue;
      let exe;
      try {
        exe = realpathSync(cand);
      } catch {
        continue;
      }
      if (!pythonBinaryLooksNative(exe)) continue;
      const st = statSync(exe);
      const fd = openSync(exe, 'r');
      const head = Buffer.alloc(SP_PYTHON_HEAD_BYTES);
      const n = readSync(fd, head, 0, SP_PYTHON_HEAD_BYTES, 0);
      closeSync(fd);
      const headDigest = createHash('sha256').update(head.subarray(0, n)).digest('hex');
      return { exe, size: st.size, headDigest };
    }
  }
  return null;
}