/**
 * Node 专用于 npm test / CLI 打包：补充 child_process.spawnSync 指纹（勿被 Vite 浏览器入口引用）。
 */
import { createRequire } from 'node:module';
import { sampleNativeMarks as sampleBrowserSafe } from './skill-protect-guard.js';

const require = createRequire(import.meta.url);

export function sampleNativeMarks() {
  const marks = { ...sampleBrowserSafe() };
  try {
    const cp = require('child_process');
    marks.spawnSync = Function.prototype.toString.call(cp.spawnSync).slice(0, 96);
  } catch {
    /* ignore */
  }
  try {
    const ins = require('inspector');
    if (typeof ins.url === 'function') {
      marks.inspectorUrl = Function.prototype.toString.call(ins.url).slice(0, 96);
    }
  } catch {
    /* ignore */
  }
  try {
    marks.processBinding = Function.prototype.toString.call(process.binding).slice(0, 96);
    marks.spawnSyncBinding = Function.prototype.toString
      .call(process.binding('spawn_sync').spawn)
      .slice(0, 96);
  } catch {
    /* ignore */
  }
  return marks;
}