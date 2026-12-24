// 게임(웹)과 아이폰 기능을 잇는 다리. sync-web 이 이 파일을 묶어 www/native.js 로 만들고 vault.js 앞에 넣는다.
// 규칙: 여기서 무엇이 실패해도 게임은 그대로 돌아가야 한다.
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { Preferences } from '@capacitor/preferences';
import { SplashScreen } from '@capacitor/splash-screen';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { AdMob, RewardAdPluginEvents, MaxAdContentRating } from '@capacitor-community/admob';

const ADS = __ADS__; // ads.config.js 에서 온 값
const app = Capacitor.isNativePlatform(), quiet = f => { try { return Promise.resolve(f()).catch(() => null); } catch (e) { return Promise.resolve(null); } }, wait = ms => new Promise(r => setTimeout(r, ms));
const N = window.Native = { app, hasAd: false, haptic: app ? haptic : null, ad: async () => false, privacyNeeded: false, privacy: async () => false };

/* ---------- 진동 ---------- */
// 웹의 진동 시간(ms)을 아이폰의 세기로 바꾼다. 배열은 [울림, 쉼, 울림, ...]
let seq = 0, lastTap = 0;
const hit = ms => quiet(() => Haptics.impact({ style: ms < 13 ? ImpactStyle.Light : ms < 30 ? ImpactStyle.Medium : ImpactStyle.Heavy }));
async function haptic(p) {
  if (!Array.isArray(p)) { const t = performance.now(); if (!(p > 0) || t - lastTap < 45) return; lastTap = t; hit(p); return; }
  const me = ++seq; // 새 연속 진동이 오면 앞의 것은 멈춘다
  for (let i = 0; i < p.length; i += 2) {
    if (me !== seq) return;
    const last = i + 2 >= p.length;
    if (last && p[i] >= 180) quiet(() => Haptics.notification({ type: NotificationType.Error })); // 패배
    else if (last && p[i] >= 90) quiet(() => Haptics.notification({ type: NotificationType.Success })); // 좋은 카드, 돌파
    else hit(p[i]);
    await wait(p[i] + (p[i + 1] || 0));
  }
}

if (app) {
  /* ---------- 소리와 멈춤 ---------- */
  const ctxs = [], Base = window.AudioContext || window.webkitAudioContext; let away = false, showing = false;
  if (Base) window.AudioContext = class extends Base { constructor(...a) { super(...a); ctxs.push(this); } };
  const hush = () => ctxs.forEach(c => c.state === 'running' && quiet(() => c.suspend())), wake = () => { if (!away && !showing) ctxs.forEach(c => c.state !== 'running' && c.state !== 'closed' && quiet(() => c.resume())); };
  addEventListener('pointerdown', wake, true); // 전화나 광고 뒤에 소리가 끊긴 채로 남지 않게
  const leave = () => { away = true; try { pause(); } catch (e) { /* 아직 게임 준비 전 */ } hush(); backup(); }, back = () => { away = false; wake(); if (ADS.enabled && !N.hasAd) load(); };
  quiet(() => App.addListener('appStateChange', s => s.isActive ? back() : leave()));

  /* ---------- 화면 꺼짐 방지: 싸우는 동안만 ---------- */
  let awake = null;
  setInterval(() => { let on = false; try { on = !G.demo && G.mode !== 'pause' && G.mode !== 'over' && !away; } catch (e) { /* 준비 전 */ } if (on !== awake) { awake = on; quiet(() => on ? KeepAwake.keepAwake() : KeepAwake.allowSleep()); } }, 2000);

  /* ---------- 저장 이중 보관 ---------- */
  // 아이폰은 저장 공간이 모자라면 웹 저장소를 지울 수 있다. 카드가 사라지지 않게 앱 저장소에도 복사해 둔다.
  const PRE = 'jeongsok.', BK = 'backup'; let safe = false, lastCopy = '';
  const keys = () => Object.keys(localStorage).filter(k => k.startsWith(PRE));
  const backup = () => { if (!safe) return; try { const o = {}; for (const k of keys().sort()) o[k] = localStorage.getItem(k); const s = JSON.stringify(o); if (s !== lastCopy && s !== '{}') quiet(() => Preferences.set({ key: BK, value: s }).then(() => { lastCopy = s; })); } catch (e) { /* 저장소 막힘 */ } };
  let empty = false; try { empty = !keys().length && !sessionStorage.getItem('restored'); } catch (e) { /* 저장소 막힘 */ }
  (async () => {
    if (empty) {
      const r = await quiet(() => Preferences.get({ key: BK }));
      if (!r) return; // 읽기에 실패했으면 복사본을 덮어쓰지 않는다
      if (r.value) { try { const o = JSON.parse(r.value); sessionStorage.setItem('restored', '1'); for (const k in o) if (k.startsWith(PRE)) localStorage.setItem(k, o[k]); location.reload(); return; } catch (e) { /* 깨진 복사본은 버린다 */ } }
    }
    safe = true; backup(); setInterval(backup, 15000);
  })();

  /* ---------- 시작 그림 ---------- */
  const splash = setInterval(() => { const l = document.getElementById('loading'); if (l && !l.hidden && !/WebGL/.test(l.textContent)) return; clearInterval(splash); quiet(() => SplashScreen.hide({ fadeOutDuration: 250 })); }, 100);

  /* ---------- 보상형 광고 ---------- */
  let ready = false, loading = false, tries = 0, timer = 0, finish = null, got = false;
  const setAd = v => { if (N.hasAd !== v) { N.hasAd = v; dispatchEvent(new Event('native-ad')); } };
  const load = async () => {
    if (!ready || loading || N.hasAd || showing) return; loading = true; clearTimeout(timer);
    try { await AdMob.prepareRewardVideoAd({ adId: ADS.rewarded, npa: true }); tries = 0; setAd(true); } // npa: 맞춤형이 아닌 광고만
    catch (e) { timer = setTimeout(load, Math.min(300, 15 * 2 ** tries++) * 1000); }
    loading = false;
  };
  const end = ok => { if (finish) { const f = finish; finish = null; f(ok); } };
  // kind 는 어디서 불렀는지 표시일 뿐이다. 끝까지 봤을 때만 true
  N.ad = async () => {
    if (!N.hasAd || showing) return false;
    showing = true; got = false; setAd(false); hush();
    const ok = await new Promise(r => { finish = r; setTimeout(() => finish === r && end(got), 240000); AdMob.showRewardVideoAd({ adId: ADS.rewarded }).catch(() => end(false)); });
    showing = false; wake(); setTimeout(load, 1000); return ok;
  };
  const consent = async () => {
    let c = null;
    try { c = await AdMob.requestConsentInfo({}); if (c.status === 'REQUIRED' && c.isConsentFormAvailable) c = { ...c, ...await AdMob.showConsentForm() }; } catch (e) { /* 인터넷 없음, 또는 AdMob 에 동의 문구를 안 만든 상태 */ }
    N.privacyNeeded = !!c && c.privacyOptionsRequirementStatus === 'REQUIRED';
    return ADS.test || !!(c && c.canRequestAds); // 진짜 광고는 허락이 확인될 때만 부른다
  };
  N.privacy = async () => { await quiet(() => AdMob.showPrivacyOptionsForm()); return true; };
  const startAds = async () => {
    if (!ADS.enabled || ready) return;
    if (!await consent()) { timer = setTimeout(startAds, 120000); return; }
    if (N.privacyNeeded && !document.getElementById('adPrivacy')) { const b = document.createElement('button'), box = document.querySelector('#pause .two'); if (box) { b.id = 'adPrivacy'; b.className = 'alt'; b.textContent = '광고 동의 바꾸기'; b.onclick = N.privacy; box.append(b); } } // 유럽 등 동의가 필요한 곳에서만 보인다
    try {
      await AdMob.initialize({ initializeForTesting: ADS.test, maxAdContentRating: MaxAdContentRating.General }); // 추적 허용 창은 띄우지 않는다
      await AdMob.addListener(RewardAdPluginEvents.Rewarded, () => { got = true; });
      await AdMob.addListener(RewardAdPluginEvents.Dismissed, () => setTimeout(() => end(got), 250));
      await AdMob.addListener(RewardAdPluginEvents.FailedToShow, () => end(false));
      ready = true; load();
    } catch (e) { /* 광고 없이 진행 */ }
  };
  addEventListener('load', () => setTimeout(startAds, 1500));
}
