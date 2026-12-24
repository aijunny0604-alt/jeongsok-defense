// 앱 아이콘과 시작 그림을 게임의 3D 유도탄과 80 표지판으로 그린다. 저장소 맨 위 폴더에서 (sync-web 다음에):
// node tools/run.mjs ios-app/scripts/make-icons.mjs --dir=ios-app/www --size=1024x1024 --touch=0 --dpr=1 --out=<그림 폴더>
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const SETS = path.join(path.dirname(fileURLToPath(import.meta.url)), '../ios/App/App/Assets.xcassets');
export default async ({ ev, start }) => {
  await start({ play: false });
  await ev(() => {
    G.mode = 'meta';
    // 게임에 쓰는 유도탄(msl1)의 탄두 부분만 크게 그린다
    const rocket = S => {
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }); r.setSize(S, S, false); r.outputEncoding = THREE.sRGBEncoding; r.setClearColor(0, 0);
      const sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 100), g = Models.group('msl1', 0), part = g.children.map(c => { const b = new THREE.Box3().setFromObject(c), s = b.getSize(new THREE.Vector3()); return { c, s, m: b.getCenter(new THREE.Vector3()) }; }).filter(p => p.s.x > 2.6 && p.s.z < 1.6 && p.s.x < 3.6)[0];
      if (!part) throw Error('유도탄 모양을 찾지 못했다: ' + g.children.length);
      const h = new THREE.Group(); h.add(part.c); part.c.position.sub(part.m); const spin = new THREE.Group(); spin.add(h); h.rotation.x = .35; spin.rotation.set(0, -.42, .84); sc.add(spin); sc.add(new THREE.HemisphereLight('#fff6e0', '#9c8f9e', .85)); const d = new THREE.DirectionalLight('#ffffff', .75); d.position.set(-3, 5, 6); sc.add(d); cam.position.set(0, 0, 6.2); cam.lookAt(0, 0, 0); r.render(sc, cam); return r.domElement;
    };
    const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
    const outline = (img, S, w, col) => { const [c, x] = cv(S); for (let i = 0; i < 40; i++) { const a = i / 40 * Math.PI * 2; x.drawImage(img, Math.cos(a) * w, Math.sin(a) * w, S, S); } x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, S, S); return c; };
    const INK = '#16211b', S = 1024, crack = [[-1.15, .82], [-.42, .44], [-.2, .4], [-.06, .02], [.1, -.06], [.02, -.42], [.24, -.62], [.2, -1.25]];
    const sign = (R) => { // 깨진 80 표지판 한 장
      const [c, x] = cv(R * 2 + 40); x.translate(R + 20, R + 20); const disc = (r, f) => { x.fillStyle = f; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); };
      disc(R, INK); disc(R * .95, '#e8281c'); disc(R * .7, '#ffffff'); x.fillStyle = INK; x.font = R * .92 + 'px "Black Han Sans"'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('80', 0, R * .05); return c;
    };
    const art = (x, S, R, cx, cy) => { // x 에 표지판+유도탄
      const s = sign(R), D = s.width; for (const k of [-1, 1]) { x.save(); x.translate(cx + k * R * .045, cy + k * R * .04); x.rotate(k * .045); x.beginPath(); crack.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * R, b * R)); for (const [a, b] of k < 0 ? [[-1.6, -1.25], [-1.6, .82]] : [[1.6, -1.25], [1.6, 1.4], [-1.15, 1.4]]) x.lineTo(a * R, b * R); x.closePath(); x.save(); x.clip(); x.drawImage(s, -D / 2, -D / 2); x.restore(); x.save(); x.beginPath(); x.arc(0, 0, R, 0, 7); x.clip(); x.lineWidth = R * .035; x.strokeStyle = INK; x.lineJoin = 'round'; x.beginPath(); crack.forEach(([a, b], i) => x[i ? 'lineTo' : 'moveTo'](a * R, b * R)); x.stroke(); x.restore(); x.restore(); }
      const q = Math.round(R * 1.72), tx = cx - R * .36, ty = cy + R * .4, mx = tx - q * .345, my = ty + q * .405; // tx,ty 탄두 끝이 박히는 곳
      const star = (r, col) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2 + .2, d = i % 2 ? r * .5 : r * (i % 4 ? 1 : .8); x[i ? 'lineTo' : 'moveTo'](tx + Math.cos(a) * d, ty + Math.sin(a) * d); } x.closePath(); x.fill(); }; star(R * .43, INK); star(R * .36, '#ff5a1c'); star(R * .24, '#ffe14d');
      const flame = (l, w, col) => { x.save(); x.translate(mx - q * .25, my + q * .29); x.rotate(-.86 + Math.PI); x.fillStyle = col; x.beginPath(); x.moveTo(-R * .1, -w); x.quadraticCurveTo(l * .55, -w * 1.25, l, 0); x.quadraticCurveTo(l * .55, w * 1.25, -R * .1, w); x.fill(); x.restore(); };
      flame(R * .72, R * .2, INK); flame(R * .62, R * .155, '#ff5a1c'); flame(R * .4, R * .09, '#ffe14d');
      const m = rocket(q * 2), o = outline(m, q, R * .04, INK); x.drawImage(o, mx - q / 2, my - q / 2); x.drawImage(m, mx - q / 2, my - q / 2, q, q);
      const rnd = (i => () => (i = (i * 16807) % 2147483647) / 2147483647)(77); for (let i = 0; i < 9; i++) { const a = -2.5 + i * .52 + rnd() * .2, d = R * (1.1 + rnd() * .16), z = R * (.05 + rnd() * .05); if ((a > 1.6 && a < 2.9)) continue; x.save(); x.translate(cx + Math.cos(a) * d, cy + Math.sin(a) * d); x.rotate(rnd() * 6); x.beginPath(); x.moveTo(-z, z * .7); x.lineTo(z, z * .5); x.lineTo(0, -z); x.closePath(); x.lineWidth = z * .7; x.strokeStyle = INK; x.stroke(); x.fillStyle = i % 2 ? '#ffffff' : '#e8281c'; x.fill(); x.restore(); }
    };
    const rays = (x, w, h, cx, cy, a, b, c) => { const g = x.createRadialGradient(cx, cy, 0, cx, cy, Math.hypot(w, h) * .6); g.addColorStop(0, a); g.addColorStop(1, b); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = c; for (let i = 0; i < 14; i++) { const t = i / 14 * Math.PI * 2 + .1; x.beginPath(); x.moveTo(cx, cy); x.arc(cx, cy, w + h, t, t + Math.PI / 14); x.fill(); } };
    { const [c, x] = cv(S); rays(x, S, S, S / 2, S / 2, '#ffe45a', '#ff9d0a', '#fff3a044'); art(x, S, 418, 556, 460); window.__icon = c; }
    { const Z = 2732, [c, x] = cv(Z); x.fillStyle = '#24463a'; x.fillRect(0, 0, Z, Z); const cx = Z / 2, cy = Z / 2 - 130; art(x, Z, 330, cx + 40, cy - 40); x.font = '118px "Black Han Sans"'; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 34; x.strokeStyle = INK; ['1차선 정속충', '박살내기'].forEach((t, i) => { x.strokeText(t, cx, cy + 610 + i * 140); x.fillStyle = '#fff'; x.fillText(t, cx, cy + 610 + i * 140); }); window.__splash = c; }
  });
  // 투명 정보가 없는 PNG(색 형식 2)로 직접 쓴다. 투명 정보가 있으면 앱스토어가 거절한다
  const zlib = await import('zlib'), crcT = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; }), crc = b => { let c = ~0 >>> 0; for (const v of b) c = crcT[(c ^ v) & 255] ^ (c >>> 8); return ~c >>> 0; };
  const save = async (k, files) => {
    const { w, h, d } = await ev(k => { const c = window[k], a = c.getContext('2d').getImageData(0, 0, c.width, c.height).data, o = new Uint8Array(c.width * c.height * 3); for (let i = 0, j = 0; i < a.length; i += 4) { o[j++] = a[i]; o[j++] = a[i + 1]; o[j++] = a[i + 2]; } let s = ''; for (let i = 0; i < o.length; i += 32768) s += String.fromCharCode.apply(null, o.subarray(i, i + 32768)); return { w: c.width, h: c.height, d: btoa(s) }; }, k);
    const px = Buffer.from(d, 'base64'), raw = Buffer.alloc((w * 3 + 1) * h); for (let y = 0; y < h; y++) { const at = y * (w * 3 + 1), row = y * w * 3; raw[at] = 1; for (let i = 0; i < w * 3; i++) raw[at + 1 + i] = px[row + i] - (i > 2 ? px[row + i - 3] : 0); }
    const chunk = (t, b) => { const o = Buffer.alloc(12 + b.length); o.writeUInt32BE(b.length, 0); o.write(t, 4, 'latin1'); b.copy(o, 8); o.writeUInt32BE(crc(o.subarray(4, 8 + b.length)), 8 + b.length); return o; }, ih = Buffer.alloc(13); ih.writeUInt32BE(w, 0); ih.writeUInt32BE(h, 4); ih[8] = 8; ih[9] = 2;
    const png = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
    for (const f of files) { fs.writeFileSync(path.join(SETS, f), png); console.log(f, w + 'x' + h, (png.length / 1024 | 0) + 'KB'); }
  };
  await save('__icon', ['AppIcon.appiconset/AppIcon-512@2x.png']); await save('__splash', ['', '-1', '-2'].map(s => `Splash.imageset/splash-2732x2732${s}.png`));
};
