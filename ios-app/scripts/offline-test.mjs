// 앱에 들어갈 웹 폴더가 인터넷 없이 도는지 본다. 저장소 맨 위 폴더에서:
// node tools/run.mjs ios-app/scripts/offline-test.mjs --dir=ios-app/www --out=<그림 폴더>
export default async ({ page, ctx, shot, ev, sleep, start }) => {
  const outside = []; await ctx.route(u => !['127.0.0.1', 'localhost'].includes(u.hostname) && /^(https?|wss?):$/.test(u.protocol), r => { outside.push(r.request().url()); r.abort('internetdisconnected'); });
  await start({ play: false }); await sleep(800); await shot('off-title');
  await ev(() => { Snd.mute(true); begin(); }); await sleep(3000); await shot('off-play');
  await ev(() => { G.gold = 999; Pack.buy(); }); await sleep(900); await shot('off-pack');
  const r = await ev(() => ({ native: window.Native && { app: Native.app, hasAd: Native.hasAd, haptic: typeof Native.haptic, ad: typeof Native.ad }, three: THREE.REVISION, hanSans: document.fonts.check('20px "Black Han Sans"', '정속충'), noto: document.fonts.check('700 18px "Noto Sans KR"', '정속충'), loaded: [...document.fonts].filter(f => f.status === 'loaded').length, failed: [...document.fonts].filter(f => f.status === 'error').length, wave: G.wave, mode: G.mode }));
  console.log(JSON.stringify(r)); console.log('바깥 요청', outside.length, outside.join(' '));
  if (outside.length || r.failed || !r.native) throw Error('오프라인 점검 실패');
};
