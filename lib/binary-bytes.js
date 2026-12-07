/** 浏览器/Node 共用的字节工具（不强制依赖 Buffer）。 */

export function utf8ToBytes(text) {
  const s = String(text ?? '');
  if (typeof Buffer !== 'undefined') return Uint8Array.from(Buffer.from(s, 'utf8'));
  return new TextEncoder().encode(s);
}

export function bytesToBase64(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (typeof Buffer !== 'undefined') return Buffer.from(u8).toString('base64');
  let binary = '';
  for (let i = 0; i < u8.length; i++) binary += String.fromCharCode(u8[i]);
  return btoa(binary);
}

export function base64ToBytes(b64) {
  const s = String(b64 || '');
  if (typeof Buffer !== 'undefined') return Uint8Array.from(Buffer.from(s, 'base64'));
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

export function concatBytes(...parts) {
  let len = 0;
  for (const p of parts) len += p.length;
  const out = new Uint8Array(len);
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

export function writeUInt32BE(arr, offset, n) {
  const v = n >>> 0;
  arr[offset] = (v >>> 24) & 0xff;
  arr[offset + 1] = (v >>> 16) & 0xff;
  arr[offset + 2] = (v >>> 8) & 0xff;
  arr[offset + 3] = v & 0xff;
}
