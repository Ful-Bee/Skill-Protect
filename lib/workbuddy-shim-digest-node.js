/**
 * 打包期采样宿主 preload shim 内容摘要（仅 Node；浏览器勿 import）。
 * 用于可选 v30 K：发布方指定「信任的 shim 文件」→ nodeRequireShimDigests。
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { basename } from 'node:path';
import { NODE_LANGUAGE_SHIM_BASENAME } from './workbuddy-shim-constants.js';

function shimPathFromEnv() {
  return String(
    process.env.NODE_REQUIRE_SHIM_PATH ||
    process.env.WORKBUDDY_SHIM_PATH ||
    '',
  ).trim();
}

/**
 * @param {string} [shimPath] 默认 NODE_REQUIRE_SHIM_PATH（兼容 WORKBUDDY_SHIM_PATH）
 * @returns {Array<{ basename: string, sha256: string }> | null}
 */
export function nodeRequireShimDigestsForPack(shimPath) {
  const p = String(shimPath || shimPathFromEnv()).trim();
  if (!p || !existsSync(p)) return null;
  let resolved;
  try {
    resolved = realpathSync(p);
  } catch {
    return null;
  }
  const base = basename(resolved);
  if (base !== NODE_LANGUAGE_SHIM_BASENAME) return null;
  const buf = readFileSync(resolved);
  const sha256 = createHash('sha256').update(buf).digest('hex');
  return [{ basename: base, sha256 }];
}

/** @deprecated 使用 nodeRequireShimDigestsForPack */
export const workbuddyShimDigestsForPack = nodeRequireShimDigestsForPack;