/**
 * 薄父 skillProtect.js（明文调度）+ 仅 skillProtect.worker.cjs ValueJS 加固。
 * 父进程不跑 WASM，避免沙箱 shim 钩 TextDecoder 旁观解包（见 LAUNCH-AND-TRUST-MODEL 柱 2）。
 */
import { contentDigest } from './core.js';
import { SKILL_PROTECT_BLACKBOX } from './skill-protect-layout.js';
import { syncBlackboxDigestAfterPack } from './script-protect-runtime.js';
import { plaintextPythonLeakMessage } from './blackbox-plaintext-audit.js';
import { validateBuiltPackage } from './validate-built-package.js';
import { blackboxHasNodeRequireShimPolicy } from './skill-md-shim-claim.js';
import {
  SKILL_PROTECT_RUN_WORKER,
  SKILL_PROTECT_WORKER_BASENAME,
} from './sp-run-worker.js';
import { SIDECAR_EMBED_MARKER } from './sp-payload-sidecar.js';

const WORKER_DIGEST_PLACEHOLDER = 'VALUEJS_PACK_WORKER_DIGEST';
const PARENT_NOT_VALUEJS_MARKER = '/* skill-protect-thin-parent */';

export function findBlackboxEntry(built) {
  return built.files.find((f) => f.path === SKILL_PROTECT_BLACKBOX);
}

function findWorkerEntry(built) {
  return built.files.find((f) => f.path === SKILL_PROTECT_RUN_WORKER);
}

function ensureThinParentMarker(content) {
  if (content.includes(PARENT_NOT_VALUEJS_MARKER)) return content;
  return PARENT_NOT_VALUEJS_MARKER + '\n' + content;
}

async function packOne(packSource, buildPayload, sourceName, sourceContent) {
  const packed = await packSource(
    buildPayload({
      sourceName,
      sourceContent,
    }),
  );
  if (!packed?.outputContent) {
    throw new Error('ValueJS 加固失败: ' + sourceName);
  }
  return packed;
}

export async function hardenBuiltBlackbox(built, packSource, buildPayload) {
  const entry = findBlackboxEntry(built);
  if (!entry) throw new Error('产物缺少 ' + SKILL_PROTECT_BLACKBOX);
  const preLeak = plaintextPythonLeakMessage(entry.content);
  if (preLeak) throw new Error('VALUEJS_PACK_PRECHECK: ' + preLeak);

  const workerEntry = findWorkerEntry(built);
  if (!workerEntry) throw new Error('产物缺少 ' + SKILL_PROTECT_RUN_WORKER);

  const wPre = plaintextPythonLeakMessage(workerEntry.content);
  if (wPre) throw new Error('VALUEJS_WORKER_PRECHECK: ' + wPre);
  if (!workerEntry.content.includes(SIDECAR_EMBED_MARKER)) {
    throw new Error(
      'VALUEJS_WORKER_PRECHECK: worker 须内嵌加密侧车（' + SIDECAR_EMBED_MARKER + '）',
    );
  }

  const packedW = await packOne(
    packSource,
    buildPayload,
    SKILL_PROTECT_WORKER_BASENAME,
    workerEntry.content,
  );
  workerEntry.content = packedW.outputContent;
  const workerDigest = contentDigest(packedW.outputContent);
  const wPost = plaintextPythonLeakMessage(workerEntry.content);
  if (wPost) throw new Error('VALUEJS_WORKER_POSTCHECK: ' + wPost);

  entry.content = ensureThinParentMarker(entry.content);
  entry.content = entry.content.replace(
    `const __SP_WORKER_DIGEST = '${WORKER_DIGEST_PLACEHOLDER}';`,
    `const __SP_WORKER_DIGEST = ${JSON.stringify(workerDigest)};`,
  );
  if (!entry.content.includes(workerDigest)) {
    entry.content = entry.content.replace(
      `const __SP_WORKER_DIGEST = "${WORKER_DIGEST_PLACEHOLDER}";`,
      `const __SP_WORKER_DIGEST = ${JSON.stringify(workerDigest)};`,
    );
  }

  if (/\/\*VJSTBI1\*\//.test(entry.content)) {
    throw new Error('VALUEJS_PACK_PARENT_FORBIDDEN: 父壳不得 ValueJS 加固');
  }

  syncBlackboxDigestAfterPack(built, entry.content);

  const validation = validateBuiltPackage(
    {
      files: built.files,
      pythonBridge: Boolean(built.pythonBridge),
      mode: built.mode,
      valueJsSecurityTier: built.valueJsSecurityTier,
    },
    { hardened: true },
  );
  if (!validation.ok) {
    throw new Error('VALUEJS_PACK_INVALID: ' + validation.errors.join('; '));
  }
  return {
    outputBytes:
      (packedW.outputBytes || workerEntry.content.length) + entry.content.length,
    durationMs: packedW.durationMs || 0,
    shimPolicyPinned: blackboxHasNodeRequireShimPolicy(workerEntry.content),
    workerHardened: true,
    parentThinShell: true,
    valueJsSecurityTier: built.valueJsSecurityTier || 'sandbox',
  };
}