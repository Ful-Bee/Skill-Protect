/**
 * ValueJS 产物内「允许宿主 NODE_OPTIONS --require」钉扎探测（与沙箱业务无关）。
 * Core 可能用不同字段名，本模块统一识别。
 */

const HOST_REQUIRE_POLICY_MARKERS = [
  '_valuejsAllowHostNodeRequire',
  '_valuejsAllowNodeRequireShim',
];

const SHIM_BASENAME_MARKER = '_valuejsNodeRequireShimBasenames';
const SHIM_DIGEST_MARKER = '_valuejsNodeRequireShimDigests';

/** @param {string} blackboxContent */
export function blackboxHasHostNodeRequirePolicy(blackboxContent) {
  const s = String(blackboxContent || '');
  return HOST_REQUIRE_POLICY_MARKERS.some((m) => s.includes(m));
}

/** 沙箱档：须钉白名单 basename，避免 allowHost + 空表 = 任意 preload（v29）。 */
export function blackboxHasShimBasenameWhitelist(blackboxContent) {
  const s = String(blackboxContent || '');
  return s.includes(SHIM_BASENAME_MARKER);
}

/** 沙箱发布：须钉 preload 内容摘要，防 v30 仅改名（见 LAUNCH-AND-TRUST-MODEL.md K）。 */
export function blackboxHasShimDigestWhitelist(blackboxContent) {
  const s = String(blackboxContent || '');
  return s.includes(SHIM_DIGEST_MARKER);
}