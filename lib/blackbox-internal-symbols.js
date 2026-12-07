import { contentDigest } from './core.js';

/** 每包随机构造的核心符号名，抬高固定断点/脚本复用成本。 */
export function buildBlackboxInternalSymbols(seed) {
  const tag = contentDigest(String(seed || 'sp') + '|sym')
    .replace(/[^a-z0-9]/gi, '')
    .slice(0, 12);
  const p = `__sp${tag}`;
  return {
    payloadTable: `${p}Pt`,
    payloadGet: `${p}Pg`,
    keyMaskB64: `${p}Km`,
    bindMixB64: `${p}Bm`,
    decryptPayload: `${p}Dp`,
    decoderTplB64: `${p}Dt`,
    decoderBuild: `${p}Db`,
  };
}

export function buildBridgeAttest(seed) {
  return contentDigest(String(seed || 'sp') + '|bridge-attest');
}