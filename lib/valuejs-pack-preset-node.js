/**
 * Node 侧 ValueJS 打包参数（可选 NODE_REQUIRE_SHIM_PATH 摘要采样）。
 */
export {
  VALUEJS_SECURITY_TIER_SANDBOX,
  VALUEJS_SECURITY_TIER_HIGH,
  VALUEJS_SANDBOX_SHIM_BASENAMES,
  buildSkillProtectValueJsPackPayloadNoHostRequire,
  buildSkillProtectValueJsPackPayloadHighSecurity,
  packPayloadBuilderForTier,
} from './valuejs-pack-preset.js';
import { buildSkillProtectValueJsPackPayload as buildSandboxBase } from './valuejs-pack-preset.js';
import { nodeRequireShimDigestsForPack } from './workbuddy-shim-digest-node.js';

export function buildSkillProtectValueJsPackPayload({
  sourceName,
  sourceContent,
  nodeRequireShimPath,
  workbuddyShimPath,
  nodeRequireShimDigests,
} = {}) {
  const shimPath = nodeRequireShimPath ?? workbuddyShimPath;
  const fromEnv =
    nodeRequireShimDigests?.length
      ? nodeRequireShimDigests
      : nodeRequireShimDigestsForPack(shimPath);
  return buildSandboxBase({
    sourceName,
    sourceContent,
    ...(fromEnv?.length ? { nodeRequireShimDigests: fromEnv } : {}),
  });
}