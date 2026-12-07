/**
 * Skill Protect 专用 ValueJS 打包参数（调用 :3100 API）。
 * 目标：security 优先级 + 尽量多字面量进 effect 分片 IR；
 * 档位见 lib/valuejs-security-tier.js、docs/COORDINATED-ANTI-EXTRACTION.md（J / 沙箱）。
 */
import {
  VALUEJS_SECURITY_TIER_HIGH,
  VALUEJS_SECURITY_TIER_SANDBOX,
  normalizeValueJsSecurityTier,
} from './valuejs-security-tier.js';
import { NODE_LANGUAGE_SHIM_BASENAME } from './workbuddy-shim-constants.js';

export { VALUEJS_SECURITY_TIER_SANDBOX, VALUEJS_SECURITY_TIER_HIGH };

/** 沙箱档常见 preload basename；内容摘要 nodeRequireShimDigests 为可选（见 LAUNCH-AND-TRUST-MODEL.md K）。 */
export const VALUEJS_SANDBOX_SHIM_BASENAMES = [NODE_LANGUAGE_SHIM_BASENAME];

const BASE_PACK_FIELDS = {
  packMode: 'security',
  effectProtectPriority: 'security',
  effectProtectStringMinLength: 0,
  effectProtectStringFragmentMinLength: 1,
  effectProtectStringFragmentChunkSize: 384,
  sizeMode: 'standard',
  compressBusinessPayload: false,
  effectForceLoopIr: false,
  effectWorldDrive: false,
  removeComments: false,
  enableTimeLimit: false,
  enablePrivate: false,
  outputFormat: 'cjs',
  umdGlobalName: 'Lib',
};

/**
 * 沙箱档（默认）：允许宿主 NODE_OPTIONS --require；诚实边界见 COORDINATED-ANTI-EXTRACTION.md。
 */
/**
 * 浏览器/Vite 可安全 import；可选 shim 摘要由 Node（valuejs-pack-preset-node / Vite enrich）在配置路径时注入。
 * @param {{ nodeRequireShimDigests?: Array<{ basename: string, sha256: string }> }} [opts]
 */
export function buildSkillProtectValueJsPackPayload({
  sourceName,
  sourceContent,
  nodeRequireShimDigests,
} = {}) {
  return {
    sourceContent,
    sourceName: sourceName || 'skillProtect.js',
    downloadFileName: sourceName || 'skillProtect.js',
    ...BASE_PACK_FIELDS,
    allowNodeRequireShim: true,
    nodeRequireShimBasenames: [...VALUEJS_SANDBOX_SHIM_BASENAMES],
    ...(nodeRequireShimDigests?.length
      ? { nodeRequireShimDigests }
      : {}),
  };
}

/** 高安档 J（已落地）：不传 allowNodeRequireShim。 */
export function buildSkillProtectValueJsPackPayloadNoHostRequire({
  sourceName,
  sourceContent,
}) {
  return {
    sourceContent,
    sourceName: sourceName || 'skillProtect.js',
    downloadFileName: sourceName || 'skillProtect.js',
    ...BASE_PACK_FIELDS,
  };
}

export const buildSkillProtectValueJsPackPayloadHighSecurity =
  buildSkillProtectValueJsPackPayloadNoHostRequire;

/**
 * @param {'sandbox' | 'high'} tier
 * @returns {typeof buildSkillProtectValueJsPackPayload}
 */
export function packPayloadBuilderForTier(tier) {
  return normalizeValueJsSecurityTier(tier) === VALUEJS_SECURITY_TIER_HIGH
    ? buildSkillProtectValueJsPackPayloadNoHostRequire
    : buildSkillProtectValueJsPackPayload;
}