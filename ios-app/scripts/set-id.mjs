// 앱 고유 이름(번들 ID)을 한 번에 바꾼다: npm run set-id -- com.내이름.jeongsok
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const app = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), id = process.argv[2] || '';
if (!/^[a-z][a-z0-9-]*(\.[a-z0-9][a-z0-9-]*){2,}$/i.test(id)) { console.error('[실패] 번들 ID 는 com.이름.앱 모양이어야 한다 (영문, 숫자, 점, 빼기만)'); process.exit(1); }
const c = path.join(app, 'capacitor.config.json'), x = path.join(app, 'ios/App/App.xcodeproj/project.pbxproj');
fs.writeFileSync(c, fs.readFileSync(c, 'utf8').replace(/("appId":\s*")[^"]*/, (m, k) => k + id));
let n = 0; fs.writeFileSync(x, fs.readFileSync(x, 'utf8').replace(/(PRODUCT_BUNDLE_IDENTIFIER = )[^;]*;/g, (m, k) => (n++, k + (/^[\w.]+$/.test(id) ? id : `"${id}"`) + ';')));
if (n !== 2) { console.error('[실패] 프로젝트 파일에서 번들 ID 자리를 찾지 못했다'); process.exit(1); } console.log('번들 ID:', id);
