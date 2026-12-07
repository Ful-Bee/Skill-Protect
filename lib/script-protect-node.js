/**
 * Node CLI / 测试：自动解析 python 钉扎后封装（勿被 Vite 浏览器入口静态引用）。
 */
import { protectSkillScripts } from './script-protect.js';
import { resolveTrustedPythonAtBuild } from './python-trusted-exe-node.js';

/**
 * @param {Parameters<typeof protectSkillScripts>[0]} source
 * @param {Parameters<typeof protectSkillScripts>[1]} opts
 */
export function protectSkillScriptsForNode(source, opts = {}) {
  const pythonPin =
    opts.pythonPin !== undefined ? opts.pythonPin : resolveTrustedPythonAtBuild();
  return protectSkillScripts(source, { ...opts, pythonPin });
}

export { protectSkillScripts };