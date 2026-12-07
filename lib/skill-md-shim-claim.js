import { blackboxHasHostNodeRequirePolicy } from './valuejs-host-require-policy.js';

/** Skill Protect 业务：沙箱常见 shim 文件名（仅文案/排障，不传给 ValueJS API）。 */
export const SANDBOX_SHIM_BASENAME = 'node-language-shim.cjs';

/**
 * SKILL.md 宿主说明。「启动允许 require」看 ValueJS 钉扎；「是不是 WorkBuddy」看宿主 NODE_OPTIONS。
 */
/** 高安档 J：产物 SKILL 说明用。 */
export const HIGH_SECURITY_CLAIM_DOC =
  '本包为 **高安档（J）**：ValueJS **未**开启宿主 `NODE_OPTIONS --require`，WorkBuddy/Cursor 注入 shim 时可能 **无法启动**；适合无沙箱或可控终端。与沙箱档诚实边界见 `docs/COORDINATED-ANTI-EXTRACTION.md`。';

export const SHIM_CLAIM_DOC =
  '须先完成 **ValueJS 加固**。受保护入口须含宿主 require 策略钉扎（`_valuejsAllowHostNodeRequire` 或 `_valuejsAllowNodeRequireShim`），否则带 `NODE_OPTIONS=--require` 的沙箱会在 `boot:consistency` 启动失败。' +
  `Cursor / WorkBuddy 通常注入 \`${SANDBOX_SHIM_BASENAME}\`（见环境 \`NODE_OPTIONS\`）。` +
  ' ValueJS 只做「是否允许宿主 require」，不识别具体沙箱；`--loader` / `--inspect` 仍会在启动阶段拒绝。' +
  ' **沙箱档诚实边界：** 不可信 preload 仍可能观测 ValueJS 解包流量（conforming decode 包装）；要高安请用 **关宿主 require** 封装档位（见 `docs/COORDINATED-ANTI-EXTRACTION.md`）。';

export function blackboxHasNodeRequireShimPolicy(blackboxContent) {
  return blackboxHasHostNodeRequirePolicy(blackboxContent);
}