/**
 * 开发服：浏览器无法读盘时，若本机配置了 NODE_REQUIRE_SHIM_PATH，在此注入 nodeRequireShimDigests 再转发 :3100。
 * 未配置则只带 basename 白名单（沙箱兼容档，诚实边界见 LAUNCH-AND-TRUST-MODEL.md）。
 */
import http from 'node:http';
import { nodeRequireShimDigestsForPack } from './workbuddy-shim-digest-node.js';

const PACK_PATH = '/api/valuejs/pack';
const TARGET = process.env.VITE_VALUEJS_PACK_TARGET || 'http://127.0.0.1:3100';

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

export function shouldEnrichDigests(body) {
  const hostOn =
    body.allowHostNodeRequire === true || body.allowNodeRequireShim === true;
  const hasBasenames =
    Array.isArray(body.nodeRequireShimBasenames) &&
    body.nodeRequireShimBasenames.length > 0;
  const missingDigests =
    !Array.isArray(body.nodeRequireShimDigests) ||
    !body.nodeRequireShimDigests.length;
  return hostOn && hasBasenames && missingDigests;
}

export function viteEnrichValueJsPackPlugin() {
  return {
    name: 'skill-protect-enrich-valuejs-pack',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const url = req.url?.split('?')[0] || '';
        if (req.method !== 'POST' || url !== PACK_PATH) {
          return next();
        }
        try {
          const raw = await readBody(req);
          let body = JSON.parse(raw.length ? raw.toString('utf8') : '{}');
          if (shouldEnrichDigests(body)) {
            const digests = nodeRequireShimDigestsForPack();
            if (digests?.length) {
              body = { ...body, nodeRequireShimDigests: digests };
            }
          }
          const out = Buffer.from(JSON.stringify(body), 'utf8');
          const targetUrl = new URL(PACK_PATH, TARGET);
          const proxyReq = http.request(
            {
              hostname: targetUrl.hostname,
              port: targetUrl.port || 80,
              path: targetUrl.pathname + targetUrl.search,
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'Content-Length': out.length,
              },
            },
            (proxyRes) => {
              res.statusCode = proxyRes.statusCode || 502;
              for (const [k, v] of Object.entries(proxyRes.headers)) {
                if (v !== undefined) res.setHeader(k, v);
              }
              proxyRes.pipe(res);
            },
          );
          proxyReq.on('error', (err) => {
            res.statusCode = 502;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                success: false,
                error: String(err.message || err),
              }),
            );
          });
          proxyReq.write(out);
          proxyReq.end();
        } catch (e) {
          next(e);
        }
      });
    },
  };
}