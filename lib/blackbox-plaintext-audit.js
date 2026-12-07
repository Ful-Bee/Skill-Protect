/**
 * 黑盒送入 ValueJS 前 / 加固后：业务节不得以明文 Python 出现在可 grep 的 JS 里。
 */

/** 节逻辑签名；不含 runPythonApply 薄包装里的 import json / sys.argv。 */
const PLAIN_PY_MARKERS = [/\bdef\s+apply\s*\(/m];

/** @param {string} content */
export function findPlaintextPythonLeaks(content) {
  const s = String(content || '');
  const hits = [];
  for (const re of PLAIN_PY_MARKERS) {
    if (re.test(s)) hits.push(String(re));
  }
  return hits;
}

/** @param {string} content @returns {string|null} */
export function plaintextPythonLeakMessage(content) {
  const hits = findPlaintextPythonLeaks(content);
  if (!hits.length) return null;
  return (
    'BLACKBOX_PLAINTEXT_PYTHON: 节逻辑不得以明文 Python 出现在 skillProtect.js（须 xor+base64，仅在 runSection 门禁后解密）；' +
    '命中: ' +
    hits.join(', ')
  );
}