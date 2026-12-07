/**
 * 节密文侧车（opaque）：磁盘上无 JSON/slug 明文；解包密钥含每包随机 packageSecret（仅 worker）。
 */
import { blackboxKeyByteAt, encodePayloadsForBlackbox } from './skill-protect-guard.js';
import {
  base64ToBytes,
  bytesToBase64,
  concatBytes,
  utf8ToBytes,
  writeUInt32BE,
} from './binary-bytes.js';
import { randomBytesHex } from './random-hex.js';
import { sha256 } from './sha256.js';

export const SKILL_PROTECT_PAYLOADS_SIDECAR = 'SkillProtect/sp_payloads.bin';
/** worker 内嵌密文侧车（与 skillProtect.worker ValueJS 同一加固单元） */
export const SIDECAR_EMBED_MARKER = '__SP_SIDECAR_EMBED_V1';
export const SIDECAR_MAGIC_BYTES = new Uint8Array([0x53, 0x50, 0x50, 0x42, 1]);
export const SIDECAR_MAGIC = '\x53\x50\x50\x42\x01';
export const SIDECAR_WRAP_DOMAIN = 'sidecar-wrap-v1';

/**
 * @param {{ allowInsecurePlainJson?: boolean }} [opts] 仅测试
 */
export function newPackageSecret(opts = {}) {
  if (opts.allowInsecurePlainJson) return '';
  return randomBytesHex(16);
}

function sidecarWrapDigest(seed, skillBindDigest, packageSecret, domain) {
  return sha256(
    concatBytes(
      utf8ToBytes(String(domain || SIDECAR_WRAP_DOMAIN)),
      utf8ToBytes('\0'),
      utf8ToBytes(String(seed || '')),
      utf8ToBytes('\0'),
      utf8ToBytes(String(skillBindDigest || '')),
      utf8ToBytes('\0'),
      utf8ToBytes(String(packageSecret || '')),
    ),
  );
}

function sidecarWrapKeyByte(seed, skillBindDigest, packageSecret, domain, i) {
  const h = sidecarWrapDigest(seed, skillBindDigest, packageSecret, domain);
  return h[i % h.length];
}

function xorWrap(buf, seed, skillBindDigest, packageSecret) {
  const out = new Uint8Array(buf.length);
  for (let i = 0; i < buf.length; i++) {
    out[i] = buf[i] ^ sidecarWrapKeyByte(seed, skillBindDigest, packageSecret, SIDECAR_WRAP_DOMAIN, i);
  }
  return out;
}

/** @param {Record<string, string>} encodedBase64 slug → xor+base64 */
function serializeEncodedPayloadMap(encodedBase64) {
  const slugs = Object.keys(encodedBase64 || {}).sort();
  const headCount = new Uint8Array(2);
  headCount[0] = slugs.length & 0xff;
  headCount[1] = (slugs.length >> 8) & 0xff;
  const chunks = [headCount];
  for (const slug of slugs) {
    const slugBuf = utf8ToBytes(slug);
    if (slugBuf.length > 255) throw new Error('sidecar slug too long');
    const enc = base64ToBytes(String(encodedBase64[slug] || ''));
    const head = new Uint8Array(1 + slugBuf.length + 4);
    head[0] = slugBuf.length;
    head.set(slugBuf, 1);
    writeUInt32BE(head, 1 + slugBuf.length, enc.length);
    chunks.push(head, enc);
  }
  return concatBytes(...chunks);
}

/**
 * @param {{
 *   seed: string,
 *   skillBindDigest: string,
 *   packageSecret: string,
 *   encodedPayloads: Record<string, string>,
 * }} input
 * @returns {Uint8Array}
 */
export function buildEncryptedPayloadSidecarFile(input) {
  const { seed, skillBindDigest, packageSecret, encodedPayloads } = input;
  const inner = serializeEncodedPayloadMap(encodedPayloads);
  const wrapped = xorWrap(inner, seed, skillBindDigest, packageSecret);
  return concatBytes(SIDECAR_MAGIC_BYTES, wrapped);
}

/**
 * @param {Record<string, string>} rawPyBySlug
 */
export function buildSidecarFromPayloads({
  seed,
  skillBindDigest,
  packageSecret,
  payloads,
}) {
  const encodedPayloads = encodePayloadsForBlackbox(
    seed,
    payloads,
    skillBindDigest,
    packageSecret,
  );
  return buildEncryptedPayloadSidecarFile({
    seed,
    skillBindDigest,
    packageSecret,
    encodedPayloads,
  });
}

export { encodePayloadsForBlackbox };