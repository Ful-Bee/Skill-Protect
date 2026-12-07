/**
 * 浏览器可打包：仅生成嵌入产物的字符串片段（勿 import node:*）。
 */

export const SP_PYTHON_HEAD_BYTES = 4096;
export const SP_PYTHON_MIN_BYTES = 100_000;

/** @returns {string[]} */
export function trustedPythonSearchDirsForSnippet() {
  if (typeof process !== 'undefined' && process.platform === 'win32') {
    const root =
      typeof process !== 'undefined' && process.env && process.env.SystemRoot
        ? process.env.SystemRoot
        : 'C:\\Windows';
    return [root + '\\System32'];
  }
  return ['/usr/bin', '/bin', '/usr/sbin', '/sbin', '/opt/homebrew/bin', '/usr/local/bin'];
}

/** 主黑盒拉起 worker 时用的受信 PATH（不含 python 钉扎）。 */
export function buildTrustedPathRuntimeSnippet() {
  const dirsLit = JSON.stringify(trustedPythonSearchDirsForSnippet());
  return `
const __SP_TRUSTED_BIN_DIRS = ${dirsLit};

function __spTrustedPathString() {
  const out = [];
  for (let i = 0; i < __SP_TRUSTED_BIN_DIRS.length; i++) {
    const d = __SP_TRUSTED_BIN_DIRS[i];
    if (!d) continue;
    try {
      if (fs.statSync(d).isDirectory()) out.push(d);
    } catch (e) {
      /* skip */
    }
  }
  return out.join(process.platform === 'win32' ? ';' : ':');
}
`;
}

/**
 * 写入 worker 的运行时片段。
 * @param {{ exe: string, size: number, headDigest: string } | null} pin
 */
export function buildPythonTrustedRuntimeSnippet(pin) {
  const pinLit = pin
    ? JSON.stringify({ exe: pin.exe, size: pin.size, head: pin.headDigest })
    : 'null';
  const dirsLit = JSON.stringify(trustedPythonSearchDirsForSnippet());
  return `
const __SP_PYTHON_PIN = ${pinLit};
const __SP_TRUSTED_BIN_DIRS = ${dirsLit};
const __SP_PYTHON_HEAD_LEN = ${SP_PYTHON_HEAD_BYTES};
const __SP_PYTHON_MIN_BYTES = ${SP_PYTHON_MIN_BYTES};

function __spTrustedPathString() {
  const out = [];
  for (let i = 0; i < __SP_TRUSTED_BIN_DIRS.length; i++) {
    const d = __SP_TRUSTED_BIN_DIRS[i];
    if (!d) continue;
    try {
      if (fs.statSync(d).isDirectory()) out.push(d);
    } catch (e) {
      /* skip */
    }
  }
  return out.join(process.platform === 'win32' ? ';' : ':');
}

function __spPythonRunEnv() {
  return {
    PATH: __spTrustedPathString(),
    PYTHONIOENCODING: 'UTF-8',
  };
}

function __spPythonBinaryLooksOk(exePath) {
  let st;
  try {
    st = fs.statSync(exePath);
  } catch (e) {
    return false;
  }
  if (!st.isFile() || st.size < __SP_PYTHON_MIN_BYTES) return false;
  let fd;
  try {
    fd = fs.openSync(exePath, 'r');
    const buf = Buffer.alloc(4);
    fs.readSync(fd, buf, 0, 4, 0);
    if (buf[0] === 0x7f && buf[1] === 0x45 && buf[2] === 0x4c && buf[3] === 0x46) return true;
    if (buf.readUInt32BE(0) === 0xcafebabe) return true;
    const le = buf.readUInt32LE(0);
    if (le === 0xfeedface || le === 0xfeedfacf || le === 0xcefaedfe) return true;
    return false;
  } catch (e) {
    return false;
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch (e2) { /* ignore */ }
  }
}

function __spPythonHeadDigest(exePath) {
  const crypto = require('crypto');
  let fd;
  try {
    fd = fs.openSync(exePath, 'r');
    const head = Buffer.alloc(__SP_PYTHON_HEAD_LEN);
    const n = fs.readSync(fd, head, 0, __SP_PYTHON_HEAD_LEN, 0);
    return crypto.createHash('sha256').update(head.subarray(0, n)).digest('hex');
  } catch (e) {
    return '';
  } finally {
    if (fd !== undefined) try { fs.closeSync(fd); } catch (e2) { /* ignore */ }
  }
}

function __spResolveTrustedPython() {
  const names = process.platform === 'win32' ? ['python.exe', 'python3.exe'] : ['python3'];
  const tryPin = function (exe) {
    if (!__spPythonBinaryLooksOk(exe)) return '';
    if (__SP_PYTHON_PIN && __SP_PYTHON_PIN.exe) {
      let rp = exe;
      try { rp = fs.realpathSync(exe); } catch (e) { return ''; }
      if (rp !== __SP_PYTHON_PIN.exe) return '';
      try {
        const st = fs.statSync(rp);
        if (st.size !== __SP_PYTHON_PIN.size) return '';
      } catch (e) {
        return '';
      }
      const hd = __spPythonHeadDigest(rp);
      if (hd !== __SP_PYTHON_PIN.head) return '';
    }
    return exe;
  };
  if (__SP_PYTHON_PIN && __SP_PYTHON_PIN.exe) {
    const pinned = tryPin(__SP_PYTHON_PIN.exe);
    if (pinned) return pinned;
  }
  for (let i = 0; i < __SP_TRUSTED_BIN_DIRS.length; i++) {
    const dir = __SP_TRUSTED_BIN_DIRS[i];
    for (let j = 0; j < names.length; j++) {
      const cand = require('path').join(dir, names[j]);
      let exe = cand;
      try {
        if (!fs.statSync(cand).isFile()) continue;
        exe = fs.realpathSync(cand);
      } catch (e) {
        continue;
      }
      const ok = tryPin(exe);
      if (ok) return ok;
    }
  }
  return '';
}
`;
}