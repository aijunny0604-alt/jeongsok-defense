// 아이폰 다리를 가짜로 만들어 native.js 의 동작을 본다 (진짜 아이폰 시험을 대신하지는 못한다). 저장소 맨 위 폴더에서:
// node tools/run.mjs ios-app/scripts/native-test.mjs --dir=ios-app/www --out=<그림 폴더>
export default async ({ page, ctx, ev, sleep, start, shot }) => {
  const outside = []; await ctx.route(u => !['127.0.0.1', 'localhost'].includes(u.hostname) && /^https?:$/.test(u.protocol), r => { outside.push(r.request().url()); r.abort(); });
  await page.addInitScript(() => {
    const log = window.__log = [], L = window.__L = {}, mode = window.__mode = { ad: 'reward', load: true };
    const M = { App: ['addListener', 'removeListener'], Haptics: ['impact', 'notification'], Preferences: ['get', 'set'], SplashScreen: ['hide', 'show'], KeepAwake: ['keepAwake', 'allowSleep'], AdMob: ['initialize', 'requestConsentInfo', 'showConsentForm', 'showPrivacyOptionsForm', 'requestTrackingAuthorization', 'prepareRewardVideoAd', 'showRewardVideoAd', 'addListener', 'removeListener'] };
    window.webkit = { messageHandlers: { bridge: { postMessage() {} } } };
    const fire = window.__fire = (p, e, d) => (L[p + e] || []).forEach(f => f(d));
    window.Capacitor = {
      PluginHeaders: Object.entries(M).map(([name, m]) => ({ name, methods: m.map(n => ({ name: n, rtype: n === 'addListener' ? 'callback' : 'promise' })) })),
      nativeCallback(p, m, o, cb) { (L[p + o.eventName] = L[p + o.eventName] || []).push(cb); return 'id' + Math.random(); },
      async nativePromise(p, m, o) {
        log.push([p, m, o]); const pf = JSON.parse(sessionStorage.getItem('pf') || '{}');
        if (p === 'Preferences') { if (m === 'set') { pf[o.key] = o.value; sessionStorage.setItem('pf', JSON.stringify(pf)); } else return { value: pf[o.key] ?? null }; }
        if (m === 'requestConsentInfo') return { status: 'NOT_REQUIRED', canRequestAds: true, privacyOptionsRequirementStatus: 'REQUIRED' };
        if (m === 'prepareRewardVideoAd' && !mode.load) throw Error('no fill');
        if (m === 'showRewardVideoAd') { if (mode.ad === 'reject') throw Error('x'); return new Promise(r => { setTimeout(() => { if (mode.ad === 'reward') { fire(p, 'onRewardedVideoAdReward', {}); r({}); } fire(p, 'onRewardedVideoAdDismissed'); }, 100); }); }
        return {};
      }
    };
  });
  await start({ play: false }); await sleep(2600);
  const ok = (n, v) => { console.log(v ? '통과' : '실패', n); if (!v) bad++; }; let bad = 0;
  const calls = m => ev(m => __log.filter(l => l[1] === m), m);
  ok('앱으로 인식', await ev(() => Native.app === true && Native === window.Native)); ok('시작 그림 닫기', (await calls('hide')).length === 1); ok('광고 준비됨', await ev(() => Native.hasAd));
  const pr = (await calls('prepareRewardVideoAd'))[0][2]; ok('시험용 광고, 맞춤형 아님', pr.adId === 'ca-app-pub-3940256099942544/1712485313' && pr.npa === true); ok('추적 창 요청 없음', !(await calls('requestTrackingAuthorization')).length);
  ok('광고 끝까지 보면 true', await ev(() => Native.ad('free')) === true); ok('본 뒤 잠시 광고 없음', await ev(() => !Native.hasAd)); await sleep(1300); ok('다음 광고 준비', await ev(() => Native.hasAd));
  ok('중간에 닫으면 false', await ev(() => { __mode.ad = 'close'; return Native.ad(); }) === false); await sleep(1300);
  ok('두 번 눌러도 하나만', JSON.stringify(await ev(() => { __mode.ad = 'reward'; return Promise.all([Native.ad(), Native.ad()]); })) === '[true,false]'); await sleep(1300);
  ok('표시 실패는 false', await ev(() => { __mode.ad = 'reject'; __mode.load = false; return Native.ad(); }) === false); await sleep(1300); ok('못 불러오면 hasAd false', await ev(() => !Native.hasAd && true) && await ev(() => Native.ad()) === false);
  await ev(() => { Snd.mute(true); begin(); Vault.addCoin(777); }); await sleep(2300); ok('싸울 때 화면 켜 둠', (await calls('keepAwake')).length === 1);
  await ev(() => { __log.length = 0; buzz(6); }); await sleep(80); await ev(() => buzz(20)); await sleep(80); await ev(() => buzz(40)); await sleep(80); await ev(() => buzz([40, 30, 40, 30, 200])); await sleep(400);
  const h = await ev(() => __log.filter(l => l[0] === 'Haptics').map(l => l[2].style || l[2].type).join()); console.log('진동', h); ok('진동 세기', h === 'LIGHT,MEDIUM,HEAVY,HEAVY,HEAVY,ERROR');
  await ev(() => __fire('App', 'appStateChange', { isActive: false })); ok('나가면 멈춤', await ev(() => G.mode) === 'pause'); await sleep(200); ok('동의 바꾸기 단추', await ev(() => !!document.getElementById('adPrivacy'))); await shot('native-pause');
  const coin = await ev(() => Vault.coin); ok('앱 저장소에 복사', await ev(() => (sessionStorage.getItem('pf') || '').includes('vault')));
  await ev(() => localStorage.clear()); await page.reload(); await sleep(4000); ok('지워진 카드 보관함 되살림', await ev(() => Vault.coin) === coin && coin >= 777);
  ok('바깥 요청 없음', !outside.length); if (bad) throw Error(bad + '개 실패');
};
