/**
 * ValueJS 封装档位（与 COORDINATED-ANTI-EXTRACTION.md J / 沙箱停叠一致）。
 */

/** 沙箱：允许宿主 require，decode 检测交给 ValueJS v28（不叠 Skill 18–20）。 */
export const VALUEJS_SECURITY_TIER_SANDBOX = 'sandbox';

/** 高安 J：关宿主 require（`allowNodeRequireShim` 不传）。 */
export const VALUEJS_SECURITY_TIER_HIGH = 'high';

/**
 * @param {unknown} tier
 * @returns {'sandbox' | 'high'}
 */
export function normalizeValueJsSecurityTier(tier) {
  return tier === VALUEJS_SECURITY_TIER_HIGH
    ? VALUEJS_SECURITY_TIER_HIGH
    : VALUEJS_SECURITY_TIER_SANDBOX;
}

/** 高安档在干净环境叠 Skill decode 门禁；沙箱档不叠（仅 ValueJS + spawn/worker）。 */
export function stackValueJsDecodeGuardsForTier(tier) {
  return normalizeValueJsSecurityTier(tier) === VALUEJS_SECURITY_TIER_HIGH;
}