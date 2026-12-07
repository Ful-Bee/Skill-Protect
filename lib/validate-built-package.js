/**
 * 打包产物自检：避免黑盒与桥摘要错配、Skill 与 layout 不一致。
 */
import { contentDigest } from './core.js';
import { plaintextPythonLeakMessage } from './blackbox-plaintext-audit.js';
import {
  blackboxHasHostNodeRequirePolicy,
  blackboxHasShimBasenameWhitelist,
} from './valuejs-host-require-policy.js';
import {
  normalizeValueJsSecurityTier,
  VALUEJS_SECURITY_TIER_HIGH,
} from './valuejs-security-tier.js';
import { SKILL_PROTECT_BLACKBOX } from './skill-protect-layout.js';
import { SKILL_PROTECT_RUN_WORKER } from './sp-run-worker.js';
import { SIDECAR_EMBED_MARKER } from './sp-payload-sidecar.js';

/**
 * @param {{
 *   files: Array<{ path: string, content: string }>,
 *   pythonBridge?: boolean,
 *   mode?: string,
 *   valueJsSecurityTier?: 'sandbox' | 'high',
 * }} built
 * @param {{ hardened?: boolean }} opts hardened=true 为 ValueJS 写回后（标识符已混淆，不做字面量体检）
 */
export function validateBuiltPackage(built, opts = {}) {
  const hardened = opts.hardened === true;
  const tier = normalizeValueJsSecurityTier(built.valueJsSecurityTier);
  if (built.mode === 'script-protect-local') {
    return { ok: true, errors: [] };
  }
  const errors = [];
  const paths = (built.files || []).map((f) => f.path);
  const box = built.files?.find((f) => f.path === SKILL_PROTECT_BLACKBOX);
  const worker = built.files?.find((f) => f.path === SKILL_PROTECT_RUN_WORKER);
  const skill = built.files?.find((f) => f.path === 'SKILL.md');

  if (!paths.includes('SKILL.md')) errors.push('缺少 SKILL.md');
  if (!paths.includes('package.json')) errors.push('缺少 package.json');
  if (!box) errors.push('缺少 ' + SKILL_PROTECT_BLACKBOX);
  if (built.mode !== 'script-protect-local' && !paths.includes(SKILL_PROTECT_RUN_WORKER)) {
    errors.push('缺少 ' + SKILL_PROTECT_RUN_WORKER + '（binding spawn 子进程解密）');
  }
  if (built.mode !== 'script-protect-local') {
    // ValueJS 加固后字面量标记会被混淆，侧车存在性在 harden 前已验（见 hardenBuiltBlackbox）
    if (!hardened && !worker?.content?.includes(SIDECAR_EMBED_MARKER)) {
      errors.push(
        'worker 须内嵌加密侧车（' + SIDECAR_EMBED_MARKER + '，与 ValueJS 同一加固单元）',
      );
    }
    if (paths.some((p) => /sp_payloads\.bin$/i.test(p))) {
      errors.push('勿再单独交付 sp_payloads.bin（侧车已内嵌 skillProtect.worker.cjs）');
    }
  }

  const hasRuntime = paths.some((p) => p.startsWith('skill_runtime/'));
  const bridge = built.files?.find((f) => /^skill_runtime\/sp_.*\.cjs$/.test(f.path));

  if (built.pythonBridge) {
    if (!hasRuntime) errors.push('pythonBridge 已启用但无 skill_runtime/');
    if (!bridge) errors.push('pythonBridge 已启用但无 sp_*.cjs');
  } else if (hasRuntime) {
    errors.push('默认黑盒不应含 skill_runtime/（除非 pythonBridge: true）');
  }

  if (box) {
    const pyLeak = plaintextPythonLeakMessage(box.content);
    if (pyLeak) errors.push(pyLeak);

    if (hardened) {
      if (/\/\*VJSTBI1\*\//.test(box.content)) {
        errors.push('VALUEJS_PARENT_MUST_BE_THIN: 父 skillProtect.js 不得含 ValueJS 壳');
      }
      if (!box.content.includes('skill-protect-thin-parent')) {
        errors.push('VALUEJS_PARENT_THIN_MARKER_MISSING');
      }
    } else {
      const marks = box.content.match(/const __NATIVE_MARKS = ([\s\S]*?);\n/);
      if (marks) {
        try {
          const parsed = JSON.parse(marks[1]);
          if (!parsed.spawnSync) {
            errors.push('黑盒缺少 spawnSync 指纹（请用 Node 侧打包并传入 nativeMarks）');
          }
          if (!parsed.fromCharCode) {
            errors.push('黑盒缺少 fromCharCode 指纹');
          }
        } catch {
          errors.push('无法解析黑盒 __NATIVE_MARKS');
        }
      }
      if (!/__SP_SKILL_BIND\s*=/.test(box.content)) {
        errors.push('黑盒缺少 SKILL.md 摘要绑定 __SP_SKILL_BIND');
      }
      if (!box.content.includes('__spSkillBindCheck')) {
        errors.push('黑盒缺少 __spSkillBindCheck');
      }
    }
  }

  if (worker && hardened) {
    if (worker.content.length < 2048) {
      errors.push('加固后 worker 体积异常偏小');
    }
    const hasHostRequire = blackboxHasHostNodeRequirePolicy(worker.content);
    if (tier === VALUEJS_SECURITY_TIER_HIGH) {
      if (hasHostRequire) {
        errors.push(
          'VALUEJS_HOST_REQUIRE_SHOULD_BE_OFF: 高安档（J）worker 不应钉扎宿主 require',
        );
      }
    } else {
      if (!hasHostRequire) {
        errors.push(
          'VALUEJS_HOST_REQUIRE_POLICY_MISSING: 沙箱档 worker 须钉扎宿主 require（父为薄壳）',
        );
      }
      if (!blackboxHasShimBasenameWhitelist(worker.content)) {
        errors.push(
          'VALUEJS_SHIM_BASENAME_WHITELIST_MISSING: 沙箱档 worker 须钉 _valuejsNodeRequireShimBasenames',
        );
      }
    }
  }

  if (bridge && box) {
    const digest = contentDigest(box.content);
    const m = bridge.content.match(/const ENTRY_DIGEST = ["']([^"']+)["'];/);
    if (!m) errors.push('桥 cjs 缺少 ENTRY_DIGEST');
    else if (m[1] !== digest) {
      errors.push(`桥摘要与黑盒不一致：cjs=${m[1]} 黑盒=${digest}`);
    }
  }

  if (skill && !hasRuntime) {
    const md = skill.content || '';
    if (/python3?\s+-m\s+skill_runtime/.test(md)) {
      errors.push('SKILL.md 仍主推 python -m skill_runtime，与 Node 官方路径不一致');
    }
    if (!/node\s+SkillProtect\/skillProtect\.js/.test(md)) {
      errors.push('SKILL.md 未写明 node SkillProtect/skillProtect.js 入口');
    }
  }

  return { ok: errors.length === 0, errors };
}