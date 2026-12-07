import skillText from '../../demo/py-skill-source/SKILL.md?raw';
import fieldsMd from '../../demo/py-skill-source/references/fields.md?raw';
import lookupPy from '../../demo/py-skill-source/scripts/lookup.py?raw';
import schemaPy from '../../demo/py-skill-source/scripts/schema.py?raw';

/** 浏览器 Demo：Py 体系「原文」文件夹（MD 路由 + scripts/*.py）。 */
export const pySkillSourceBundle = {
  skillText,
  references: [{ path: 'fields.md', content: fieldsMd }],
  files: [
    { path: 'SKILL.md', content: skillText },
    { path: 'references/fields.md', content: fieldsMd },
    { path: 'scripts/lookup.py', content: lookupPy },
    { path: 'scripts/schema.py', content: schemaPy },
  ],
};