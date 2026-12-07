/** 浏览器核心 barrel：发布时单独拆 chunk 再走 ValueJS 加固。 */
export { analyzeSkillForDemo, packageSkillForDemo } from "../lib/demo-pack.js";
export { builtFileBytes } from "../lib/package-file-encoding.js";
export { normalizeUploadPaths } from "../lib/normalize-upload-paths.js";
export {
  referencesFromUploadFiles,
  buildSkillSourceInventory,
} from "../lib/skill-source-inventory.js";
export { buildSourceBrowserFlatList } from "../lib/skill-source-browser-tree.js";
export { hardenBuiltBlackbox } from "../lib/pack-blackbox-entry.js";
export { mergePackChangePreviewIntoSkillMarkdown } from "../lib/pack-change-preview.js";
export { base64ToBytes } from "../lib/binary-bytes.js";
export { extractPackAddBlocksForRender } from "../lib/pack-add-markers.js";
export { looksLikePostPackCliSource } from "../lib/post-pack-cli.js";