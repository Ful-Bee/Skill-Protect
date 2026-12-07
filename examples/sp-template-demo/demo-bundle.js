import skillText from './SKILL.md?raw';
import contractJson from './references/contract.json?raw';

const references = [{ path: 'contract.json', content: contractJson }];

/** 浏览器 Demo「加载示例」用：与 demo/template-source 目录等价。 */
export const spTemplateDemoBundle = {
  skillText,
  references,
  files: [
    { path: 'SKILL.md', content: skillText },
    { path: 'references/contract.json', content: contractJson },
  ],
};