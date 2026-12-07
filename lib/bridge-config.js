/** 每产物一份桥接参数（env 名、RPC、模块文件名），避免全局固定字符串被按图索骥 */

function mixSeed(seed, tag) {
  let h = 2166136261 >>> 0;
  const s = String(seed) + '|' + tag;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h >>> 0).toString(36);
}

export function bridgeConfigFromSeed(seed) {
  const a = mixSeed(seed, 'br-a');
  const b = mixSeed(seed, 'br-b');
  const c = mixSeed(seed, 'br-c');
  const d = mixSeed(seed, 'br-d');
  const moduleFile = `sp_${a.slice(0, 10)}.cjs`;
  return {
    moduleFile,
    modulePath: `skill_runtime/${moduleFile}`,
    digestVar: `_spE${b.slice(0, 6)}`,
    fdKey: `_spF${a.slice(2, 9)}`,
    bridgeApi: `__spB${d.slice(0, 9)}`,
    pyHostEnvKey: `_spP${c.slice(2, 10)}`,
    launchEnvKey: `_spL${d.slice(2, 10)}`,
    pyCwdEnvKey: `_spW${a.slice(2, 10)}`,
    hostPinnedEnvKey: `_spH${b.slice(2, 10)}`,
    rpcInflightEnvKey: `_spR${c.slice(2, 10)}`,
  };
}

export function isBridgeCjsPath(p) {
  return String(p || '').startsWith('skill_runtime/') && String(p).endsWith('.cjs');
}