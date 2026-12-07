/**
 * 产物文件元数据（浏览器可打包）：侧车等二进制以 base64 挂在 built.files。
 */
import { base64ToBytes, bytesToBase64, utf8ToBytes } from './binary-bytes.js';

/**
 * @param {{ path: string, content: string, encoding?: string }} f
 * @returns {Uint8Array}
 */
export function builtFileBytes(f) {
  if (!f) return new Uint8Array(0);
  if (f.encoding === 'base64') return base64ToBytes(f.content);
  return utf8ToBytes(f.content);
}

/** @param {string} path @param {Uint8Array} body */
export function sidecarBuiltFileEntry(path, body) {
  return {
    path,
    content: bytesToBase64(body),
    encoding: 'base64',
  };
}