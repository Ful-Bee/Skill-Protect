import skillText from '../../demo/py-skill-gap-source/SKILL.md?raw';
import formatRules from '../../demo/py-skill-gap-source/references/format_rules.md?raw';
import wordCountPy from '../../demo/py-skill-gap-source/references/word_count.py?raw';
import rollupPy from '../../demo/py-skill-gap-source/scripts/rollup.py?raw';
import chartPy from '../../demo/py-skill-gap-source/scripts/chart.py?raw';
import layoutPy from '../../demo/py-skill-gap-source/scripts/layout.py?raw';

/** 浏览器 Demo：寻常 Skill，但当前架构下尚不能直接封装的缺口样例。 */
export const pySkillGapBundle = {
  skillText,
  references: [
    { path: 'format_rules.md', content: formatRules },
    { path: 'word_count.py', content: wordCountPy },
  ],
  files: [
    { path: 'SKILL.md', content: skillText },
    { path: 'references/format_rules.md', content: formatRules },
    { path: 'references/word_count.py', content: wordCountPy },
    { path: 'scripts/rollup.py', content: rollupPy },
    { path: 'scripts/chart.py', content: chartPy },
    { path: 'scripts/layout.py', content: layoutPy },
  ],
};