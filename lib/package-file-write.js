/**
 * Node 落盘：解码 built.files（含 base64 侧车）。勿从浏览器打包链引用。
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { builtFileBytes } from './package-file-encoding.js';

/**
 * @param {string} dest
 * @param {{ path: string, content: string, encoding?: string }} f
 */
export function writeBuiltFile(dest, f) {
  mkdirSync(dirname(dest), { recursive: true });
  const bytes = builtFileBytes(f);
  if (typeof Buffer !== 'undefined') {
    writeFileSync(dest, Buffer.from(bytes));
  } else {
    writeFileSync(dest, bytes);
  }
}

/** @param {string} root @param {Array<{ path: string, content: string, encoding?: string }>} files */
export function writeBuiltTree(root, files) {
  for (const f of files) {
    writeBuiltFile(join(root, f.path), f);
  }
}