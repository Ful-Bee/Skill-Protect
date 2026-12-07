import skillText from '../../demo/skillprotect-converter-skill/SKILL.md?raw';
import folderGuide from '../../demo/skillprotect-converter-skill/references/文件夹约定.md?raw';

/** 浏览器 Demo：下载转化 skill（完整文件夹，ZIP 解压后为目录）。 */
export const converterSkillBundle = {
  skillText,
  references: [{ path: '文件夹约定.md', content: folderGuide }],
  /** ZIP 内顶层目录名（解压后得到 skillprotect转化skill/…） */
  zipFolderName: 'skillprotect转化skill',
  zipBaseName: 'skillprotect转化skill',
  files: [
    { path: 'SKILL.md', content: skillText },
    { path: 'references/文件夹约定.md', content: folderGuide },
  ],
};