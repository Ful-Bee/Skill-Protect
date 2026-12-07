/**
 * GitHub 公开 Demo：封装/解析只走 FC，不 import skill-protect/lib。
 */
import { skillProtectAnalyze, skillProtectPackage } from "./api.js";

export async function analyzeSkillForDemo({ skillText, references, files }) {
  const res = await skillProtectAnalyze({
    skillText,
    references,
    files,
  });
  return res;
}

export async function packageSkillForDemo({
  skillText,
  references,
  callProtect = true,
}) {
  return skillProtectPackage({
    skillText,
    references,
    callProtect,
  });
}