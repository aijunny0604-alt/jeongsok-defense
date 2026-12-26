// 게임 파일을 ios-app/www 로 모은다. 인터넷 없이 돌아가도록 three.js 와 글꼴을 앱 안의 것으로 바꾼다.
// 쓰는 법: npm run sync-web   (게임 파일이 다른 곳에 있으면 --src=폴더)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url'; import { build } from 'esbuild'; import { resolveAds } from './ads.mjs';
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), arg = process.argv.find(a => a.startsWith('--src=')), root = arg ? path.resolve(arg.slice(6)) : path.resolve(app, '..'), www = path.join(app, 'www'), V = path.join(app, 'vendor');
const die = m => { console.error('\n[실패] ' + m + '\n'); process.exit(1); }, read = f => fs.readFileSync(f, 'utf8');
const src = path.join(root, 'index.html'); if (!fs.existsSync(src)) die('index.html 이 없다: ' + src);
for (const f of ['three.min.js', 'fonts.json']) if (!fs.existsSync(path.join(V, f))) die('vendor/' + f + ' 가 없다. npm run vendor 를 먼저 실행');
let ads; try { ads = resolveAds(); } catch (e) { die(e.message); }

let html = read(src); const files = new Set(), need = (rel, from) => { // 게임 폴더 안의 파일만, 없으면 바로 멈춘다
  const f = decodeURIComponent(rel.split(/[?#]/)[0]).replace(/^\.\//, ''), full = path.resolve(root, f);
  if (path.isAbsolute(f) || path.relative(root, full).startsWith('..')) die(`${from} 이 게임 폴더 밖을 가리킨다: ${rel}`);
  if (!fs.existsSync(full)) die(`${from} 에서 쓰는 파일이 없다: ${f}`); files.add(f); return f;
}, isUrl = u => /^(https?:)?\/\//i.test(u);

/* index.html 의 script, link */
let three = false, native = false; const fontUrls = [];
html = html.replace(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>\s*<\/script>/gi, (tag, u) => {
  if (isUrl(u)) { const v = u.match(/three@([\d.]+)\/build\/three(\.min)?\.js/); if (!v) die('앱에 넣을 방법을 모르는 외부 스크립트: ' + u); const have = JSON.parse(read(path.join(app, 'package.json'))).devDependencies.three; if (v[1] !== have) die(`three.js 버전이 다르다. index.html ${v[1]}, 앱 ${have}. package.json 을 맞추고 npm install, npm run vendor`); three = true; return '<script src="three.min.js"></script>'; }
  const f = need(u, 'index.html'); if (f === 'vault.js') { native = true; return '<script src="native.js"></script>' + tag; } return tag;
});
html = html.replace(/<link\b[^>]*>/gi, tag => {
  const u = (tag.match(/\bhref\s*=\s*["']([^"']+)["']/i) || [])[1], rel = (tag.match(/\brel\s*=\s*["']([^"']+)["']/i) || [])[1] || ''; if (!u || u.startsWith('data:')) return tag;
  if (/preconnect|dns-prefetch/i.test(rel)) return ''; if (/^(https?:)?\/\/fonts\.googleapis\.com\//.test(u)) { fontUrls.push(u.replace(/&amp;/g, '&')); return fontUrls.length > 1 ? '' : '<link rel="stylesheet" href="fonts.css">'; }
  if (isUrl(u)) die('앱에 넣을 방법을 모르는 외부 파일: ' + u); need(u, 'index.html'); return tag;
});
if (!three) die('index.html 에서 three.js 를 찾지 못했다'); if (!native) die('index.html 에서 vault.js 를 찾지 못했다 (native.js 를 넣을 자리)');

/* 코드와 스타일이 직접 부르는 그림, 소리 파일 */
let text = html;
for (const f of files) if (/\.(js|css)$/.test(f)) {
  const s = read(path.join(root, f)); text += s;
  if (f.endsWith('.css')) for (const m of s.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)|@import\s+["']([^"']+)["']/g)) { const u = m[1] || m[2]; if (/^(data:|#|blob:)/.test(u)) continue; if (isUrl(u)) die(`${f} 가 외부 파일을 부른다: ${u}`); need(path.posix.join(path.posix.dirname(f), u), f); }
  if (f.endsWith('.js')) for (const m of s.matchAll(/["'`]([\w./-]+\.(?:png|jpe?g|webp|svg|gif|mp3|ogg|wav|m4a|glb|gltf|json|woff2?|wasm))["'`]/g)) need(m[1], f);
}
// 외부 주소가 남아 있으면 비행기 모드에서 깨진다 (이름표일 뿐인 w3.org 는 괜찮다)
const left = [...new Set(text.match(/https?:\/\/[^\s"'`<>)]+/gi) || [])].filter(u => !/^https?:\/\/www\.w3\.org\//.test(u)); if (left.length) die('외부 주소가 남아 있다: ' + left.join(', '));

/* 글꼴: 게임 글자가 들어 있는 조각만 담는다 */
const want = []; for (const u of fontUrls) for (const f of new URL(u, 'https://x').searchParams.getAll('family')) { const [n, w] = f.split(':wght@'); for (const x of (w || '400').split(';')) want.push([n, +x]); }
const all = JSON.parse(read(path.join(V, 'fonts.json'))); for (const [n, w] of want) if (!all.some(q => q.family === n && q.weight === w)) die(`글꼴이 vendor 에 없다: ${n} ${w}. scripts/fetch-vendor.mjs 에 더하고 npm run vendor`);
const chars = new Set([...text].map(c => c.codePointAt(0)).filter(c => c > 126)); for (let c = 32; c < 127; c++) chars.add(c);
const uses = r => r.split(',').some(p => { const [a, b] = p.slice(2).split('-').map(h => parseInt(h, 16)); for (const c of chars) if (c >= a && c <= (b || a)) return true; return false; });
const pickF = all.filter(q => want.some(([n, w]) => n === q.family && w === q.weight) && uses(q.range));

/* 쓰기 */
fs.rmSync(www, { recursive: true, force: true }); fs.mkdirSync(path.join(www, 'fonts'), { recursive: true });
for (const f of files) { const to = path.join(www, f); fs.mkdirSync(path.dirname(to), { recursive: true }); fs.copyFileSync(path.join(root, f), to); }
fs.cpSync(path.join(root, 'music.js'), path.join(www, 'music.js')); // 뒤에서 따로 받는 기본 곡
fs.cpSync(path.join(root, 'tunes'), path.join(www, 'tunes'), { recursive: true }); // 맵 곡은 게임 중에 불러오므로 따로 옮긴다
fs.writeFileSync(path.join(www, 'index.html'), html); fs.copyFileSync(path.join(V, 'three.min.js'), path.join(www, 'three.min.js')); fs.cpSync(path.join(V, 'licenses'), path.join(www, 'licenses'), { recursive: true });
for (const q of pickF) fs.copyFileSync(path.join(V, 'fonts', q.file), path.join(www, 'fonts', q.file));
fs.writeFileSync(path.join(www, 'fonts.css'), pickF.map(q => `@font-face{font-family:"${q.family}";font-style:normal;font-weight:${q.weight};font-display:swap;src:url(fonts/${q.file}) format("woff2");unicode-range:${q.range}}`).join('\n') + '\n');
await build({ entryPoints: [path.join(app, 'src/native.js')], outfile: path.join(www, 'native.js'), bundle: true, format: 'iife', minify: true, target: 'safari15', define: { __ADS__: JSON.stringify(ads) }, logLevel: 'error' });

/* 앱 ID 는 Info.plist 에도 있어야 한다. 없으면 광고 SDK 가 앱을 꺼 버린다 */
const plist = path.join(app, 'ios/App/App/Info.plist');
if (fs.existsSync(plist)) { const a = read(plist), b = a.replace(/(<key>GADApplicationIdentifier<\/key>\s*<string>)[^<]*/, (m, k) => k + ads.appId); if (!b.includes(ads.appId)) die('Info.plist 에 GADApplicationIdentifier 가 없다'); if (a !== b) fs.writeFileSync(plist, b); }
let size = 0, n = 0; (function walk(d) { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); e.isDirectory() ? walk(f) : (size += fs.statSync(f).size, n++); } })(www);
console.log(`www 완성: 게임 파일 ${files.size}개, 글꼴 조각 ${pickF.length}개, 전체 ${n}개 ${(size / 1048576).toFixed(1)}MB. 광고 ${ads.enabled ? (ads.test ? '시험용' : '진짜') : '꺼짐'}`);
