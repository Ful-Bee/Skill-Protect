import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = join(fileURLToPath(new URL('.', import.meta.url)), '..');

export const DEMO_PATHS = {
  templateSource: join(REPO_ROOT, 'demo/template-source'),
  freeSample: join(REPO_ROOT, 'demo/free-skill-sample'),
  freeConverted: join(REPO_ROOT, 'demo/free-skill-converted'),
  pySkillSource: join(REPO_ROOT, 'demo/py-skill-source'),
  pySkillGapSource: join(REPO_ROOT, 'demo/py-skill-gap-source'),
  pySkillGapResolved: join(REPO_ROOT, 'demo/py-skill-gap-resolved'),
  pySkillConverted: join(REPO_ROOT, 'demo/py-skill-converted'),
  converterSkill: join(REPO_ROOT, 'demo/skillprotect-converter-skill'),
};

function collectReferences(refRoot) {
  const refs = [];
  function walk(dir) {
    for (const name of readdirSync(dir)) {
      const p = join(dir, name);
      if (statSync(p).isDirectory()) walk(p);
      else {
        const rel = relative(refRoot, p).replace(/\\/g, '/');
        refs.push({ path: rel, content: readFileSync(p, 'utf8') });
      }
    }
  }
  if (statSync(refRoot).isDirectory()) walk(refRoot);
  return refs;
}

/** @param {keyof DEMO_PATHS | string} demoKeyOrAbs */
export function loadDemoSkillSource(demoKeyOrAbs) {
  const dir =
    typeof demoKeyOrAbs === 'string' && demoKeyOrAbs in DEMO_PATHS
      ? DEMO_PATHS[demoKeyOrAbs]
      : demoKeyOrAbs;
  const skillText = readFileSync(join(dir, 'SKILL.md'), 'utf8');
  const refRoot = join(dir, 'references');
  let references = [];
  try {
    if (statSync(refRoot).isDirectory()) references = collectReferences(refRoot);
  } catch {
    /* no references */
  }
  return { skillText, references, dir };
}