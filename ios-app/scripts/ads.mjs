// 광고 설정을 검사하고 실제로 쓸 값으로 바꾼다
import ads from '../ads.config.js';
export const TEST_APP = 'ca-app-pub-3940256099942544~1458002511', TEST_REWARDED = 'ca-app-pub-3940256099942544/1712485313';
export function resolveAds() {
  if (ads.TEST !== false) return { enabled: !!ads.ENABLED, test: true, appId: TEST_APP, rewarded: TEST_REWARDED };
  if (!/^ca-app-pub-\d{16}~\d{10}$/.test(ads.APP_ID)) throw Error('ads.config.js 의 APP_ID 모양이 틀렸다 (ca-app-pub-숫자16개~숫자10개)');
  if (!/^ca-app-pub-\d{16}\/\d{10}$/.test(ads.REWARDED)) throw Error('ads.config.js 의 REWARDED 모양이 틀렸다 (ca-app-pub-숫자16개/숫자10개)');
  if ((ads.APP_ID + ads.REWARDED).includes('3940256099942544')) throw Error('ads.config.js 에 TEST: false 인데 구글 시험용 번호가 남아 있다');
  return { enabled: !!ads.ENABLED, test: false, appId: ads.APP_ID, rewarded: ads.REWARDED };
}
