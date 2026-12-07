/**
 * 技能包内 Skill Protect 黑盒目录与入口文件名（产物约定）。
 * 与旧 legacy `scripts/a.js`（protectCore）区分：新 Py 体系统一用本布局。
 */

/** 包根下黑盒目录名 */
export const SKILL_PROTECT_DIR = 'SkillProtect';

/** 加固前/后的黑盒入口（相对技能包根） */
export const SKILL_PROTECT_BLACKBOX = `${SKILL_PROTECT_DIR}/skillProtect.js`;

export {
  SKILL_PROTECT_RUN_WORKER,
  SKILL_PROTECT_WORKER_BASENAME,
} from './sp-run-worker.js';

/** legacy protectCore 入口，仅维护旧包 */
export const LEGACY_BLACKBOX = 'scripts/a.js';

export function skillProtectBlackboxPath() {
  return SKILL_PROTECT_BLACKBOX;
}