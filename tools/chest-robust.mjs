export default async ({ page, ev, start, sleep, shot, size }) => {
  await start(); await sleep(500);
  await ev(() => { window.R = []; const T = window.toast; window.L = 0; const o = Chest.open; Chest.open = (g, off, cb) => { const t0 = performance.now(); window.T0 = t0; o(g, off, i => { R.push([g, off[i].key, i, Math.round(performance.now() - t0)]); cb(i); }); window.OPENMS = Math.round(performance.now() - t0); }; window.go = g => { G.mode = 'play'; G.chests = [g]; return openChest(); }; });
  const res = async n => console.log(n, await ev(() => JSON.stringify({ R, mode: G.mode, cur: !!Chest.cur, hid: document.getElementById('chest').hidden, openMs: OPENMS, mem: Stage3D.ren.info.memory })));
  const idle = () => page.waitForFunction(() => !Chest.cur, null, { timeout: 9000 });
  // 1. 계속 연타: 가운데를 초당 12번
  await ev(() => go(0)); let armed = 0; for (let i = 0; i < 34; i++) { await page.mouse.click(size.w / 2, size.h * .4); await sleep(70); } console.log('연타 직후', await ev(() => R.length + ' ' + (Chest.cur && Chest.cur.st))); await page.waitForFunction(() => Chest.cur.st === 'pick'); await sleep(500); await (await page.$('#chest .chR button:nth-child(2)')).click(); await idle(); await res('연타');
  // 2. 빨리 두드리고 바로 고르기
  await ev(() => go(1)); for (let i = 0; i < 5; i++) { await page.mouse.click(size.w / 2, size.h * .7); await sleep(130); } await page.waitForFunction(() => Chest.cur.st === 'pick'); await sleep(270); const b = await page.$('#chest .chR button:nth-child(1)'); await b.click(); await b.click({ force: true, timeout: 300 }).catch(() => {}); await idle(); await res('빠르게');
  // 3. 가만히 두면 저절로 열리고, 숫자 키로 고른다
  await ev(() => go(2)); await page.waitForFunction(() => Chest.cur.st === 'pick', null, { timeout: 9000 }); console.log('자동 열림 ms', await ev(() => Math.round(performance.now() - T0))); await page.keyboard.press('3'); await page.keyboard.press('1'); await idle(); await res('키보드');
  // 4. 키보드로만 열기
  await ev(() => go(0)); await sleep(600); for (let i = 0; i < 3; i++) { await page.keyboard.press('Space'); await sleep(150); } await page.waitForFunction(() => Chest.cur.st === 'pick'); console.log('초점', await ev(() => document.activeElement.dataset.i)); await page.keyboard.press('Tab'); await page.keyboard.press('Enter'); await idle(); await res('탭·엔터');
  // 5. 도중에 다른 화면이 끼어든다
  await ev(() => go(1)); await sleep(500); await ev(() => modal('')); await idle(); await res('창 닫힘');
  // 6. 무대를 빼앗김 → 납작한 선택창
  await ev(() => go(1)); await sleep(700); await ev(() => Chest.cur.s.close()); await sleep(800); await shot('flat-' + size.w); await (await page.$('#chest .chR button:nth-child(3)')).click(); await idle(); await res('무대 뺏김');
  // 7. 3D 무대가 아예 안 열림
  await ev(() => { const o = Stage3D.open; Stage3D.open = () => { throw Error('no gl'); }; go(2); Stage3D.open = o; }); await sleep(200); await page.keyboard.press('2'); await idle(); await res('3D 없음');
  // 8. 고르는 연출 중 화면 회전, 연속 열기
  await ev(() => go(2)); await sleep(300); await page.setViewportSize({ width: size.h, height: size.w }); await page.waitForFunction(() => Chest.cur.st === 'pick', null, { timeout: 9000 }); await page.setViewportSize({ width: size.w, height: size.h }); await sleep(500); await shot('rot-' + size.w); await page.keyboard.press('2'); await sleep(100); await ev(() => modal('')); await idle(); await res('회전');
  // 9. 여는 중 다시 열기
  await ev(() => { go(0); go(1); }); await sleep(300); await res('겹침'); await ev(() => Chest.cur.finish(1)); await res('끝');
  // 10. 움직임 줄이기
  await ev(() => { reduce = true; go(2); }); await page.waitForFunction(() => Chest.cur.st === 'pick', null, { timeout: 9000 }); await page.keyboard.press('1'); await idle(); await res('줄이기'); };
