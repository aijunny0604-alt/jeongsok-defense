// three.js 와 글꼴을 node_modules 에서 vendor/ 로 옮긴다. 버전을 올릴 때만 실행하면 된다 (npm run vendor)
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), nm = (...a) => path.join(app, 'node_modules', ...a), V = path.join(app, 'vendor');
fs.rmSync(V, { recursive: true, force: true }); fs.mkdirSync(path.join(V, 'fonts'), { recursive: true }); fs.mkdirSync(path.join(V, 'licenses'), { recursive: true });
fs.copyFileSync(nm('three/build/three.min.js'), path.join(V, 'three.min.js')); fs.copyFileSync(nm('three/LICENSE'), path.join(V, 'licenses/three-MIT.txt'));
const list = [];
for (const [pkg, weights, lic] of [['black-han-sans', [400], 'BlackHanSans-OFL.txt'], ['noto-sans-kr', [500, 700], 'NotoSansKR-OFL.txt']]) {
  const d = nm('@fontsource', pkg); fs.copyFileSync(path.join(d, 'LICENSE'), path.join(V, 'licenses', lic));
  for (const w of weights) for (const m of fs.readFileSync(path.join(d, w + '.css'), 'utf8').matchAll(/@font-face\s*{([^}]*)}/g)) {
    const g = r => (m[1].match(r) || [])[1], file = g(/files\/([\w.-]+\.woff2)/), family = g(/font-family:\s*'([^']+)'/), range = g(/unicode-range:\s*([^;]+);/);
    if (!file || !family || !range) throw Error('글꼴 CSS 를 읽지 못했다: ' + pkg);
    if (/-(cyrillic|vietnamese|latin-ext)-/.test(file)) continue;
    fs.copyFileSync(path.join(d, 'files', file), path.join(V, 'fonts', file)); list.push({ family, weight: w, file, range: range.replace(/\s+/g, '') });
  }
}
fs.writeFileSync(path.join(V, 'fonts.json'), JSON.stringify(list, null, 1)); console.log('vendor: 글꼴 조각', list.length, '개');
