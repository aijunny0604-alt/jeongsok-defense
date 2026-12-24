// 화면 점검: node tools/run.mjs <시나리오.mjs> [--dir=work/pack] [--size=390x844]
// 시나리오는 export default async ({ page, shot, ev, sleep, start, size }) => {}
import { createRequire } from 'module'; import { pathToFileURL } from 'url'; import path from 'path'; import fs from 'fs'; import http from 'http';
const arg = (k, d) => (process.argv.find(a => a.startsWith('--' + k + '=')) || '=' + d).split('=').slice(1).join('=');
const roots = [process.env.PLAYWRIGHT_DIR, ...(() => { try { const b = path.join(process.env.LOCALAPPDATA || '', 'npm-cache/_npx'); return fs.readdirSync(b).map(d => path.join(b, d, 'node_modules/playwright')); } catch { return []; } })()].filter(d => d && fs.existsSync(path.join(d, 'package.json')));
const req = createRequire(import.meta.url); let pw; try { pw = req('playwright'); } catch { pw = req(roots[0]); }
const root = path.resolve(arg('dir', '.')), out = path.resolve(arg('out', path.join(root, 'shots'))); fs.mkdirSync(out, { recursive: true });
const MT = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]).replace(/\/$/, '/index.html')); if (!f.startsWith(root) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': (MT[path.extname(f)] || 'application/octet-stream') + ';charset=utf-8', 'cache-control': 'no-store' }); fs.createReadStream(f).pipe(r); }); await new Promise(r => srv.listen(0, '127.0.0.1', r));
const [w, h] = arg('size', '390x844').split('x').map(Number), touch = arg('touch', w < 900 ? '1' : '0') === '1';
const b = await pw.chromium.launch({ channel: 'chromium', headless: true, ignoreDefaultArgs: arg('bars', '0') === '1' ? ['--hide-scrollbars'] : [], args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +arg('dpr', w < 900 ? 2 : 1), hasTouch: touch, isMobile: touch, reducedMotion: 'no-preference' }), page = await ctx.newPage(), errs = [];
page.on('pageerror', e => errs.push('PAGEERROR ' + e.message + ' ' + (e.stack || '').split('\n').slice(1, 3).join(' '))); page.on('console', m => m.type() === 'error' && !/favicon|404/.test(m.text()) && errs.push('CONSOLE ' + m.text())); page.on('response', r => r.status() > 399 && !r.url().endsWith('favicon.ico') && errs.push(r.status() + ' ' + r.url()));
const sleep = ms => page.waitForTimeout(ms), ev = (f, a) => page.evaluate(f, a), shot = async n => { await page.screenshot({ path: path.join(out, n + '.png') }); console.log('shot', path.join(out, n + '.png')); };
const start = async (o = {}) => { await page.goto(`http://127.0.0.1:${srv.address().port}/index.html`); await page.waitForFunction(() => typeof G !== 'undefined' && G && document.getElementById('loading').hidden, null, { timeout: 40000 }); if (o.play !== false) await ev(() => { Snd.mute(true); begin(); }); };
let code = 0; const kill = setTimeout(() => { console.log('시간 초과'); process.exit(2); }, +arg('limit', 110) * 1000);
try { const sc = (await import(pathToFileURL(path.resolve(process.argv[2])).href)).default; await sc({ page, ctx, shot, ev, sleep, start, size: { w, h } }); } catch (e) { code = 1; console.log('FAIL', e.message); }
console.log(errs.length ? 'ERRORS\n' + [...new Set(errs)].join('\n') : '콘솔 오류 없음'); clearTimeout(kill); await b.close(); srv.close(); process.exit(code || (errs.length ? 3 : 0));
