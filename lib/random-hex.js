/** 浏览器与带 Web Crypto 的 Node：不用 node:crypto。 */

/** @param {number} n @returns {string} */
export function randomBytesHex(n) {
  const u = new Uint8Array(n);
  const c = globalThis.crypto;
  if (!c?.getRandomValues) {
    throw new Error('randomBytesHex: crypto.getRandomValues unavailable');
  }
  c.getRandomValues(u);
  let s = '';
  for (let i = 0; i < u.length; i++) s += u[i].toString(16).padStart(2, '0');
  return s;
}