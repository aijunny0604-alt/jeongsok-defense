# 정속충 박살내기: 아이폰 앱

웹게임을 아이폰 앱으로 감싼 폴더다. 게임 파일을 고치면 앱에도 그대로 들어간다.
기준 날짜는 2026년 12월 24일. 스토어 규칙은 자주 바뀌니 올리기 전에 아래 링크를 다시 보자.

## 1. 지금 어디까지 됐나

| 항목 | 상태 |
|---|---|
| 게임을 앱 폴더로 모으기, 인터넷 없이 실행 | 윈도우 크롬에서 확인함 (바깥 요청 0건) |
| 진동, 광고, 멈춤, 저장 복구 코드 | **가짜 아이폰 연결로만** 확인함 |
| 앱 아이콘, 시작 그림 | 만들고 눈으로 확인함 |
| 아이폰 프로젝트 파일 (`ios/`) | 만들었음. **아직 한 번도 빌드해 보지 않았다** |
| 깃허브 자동 빌드 (`.github/workflows/ios.yml`) | 적어 두었음. **아직 한 번도 돌려 보지 않았다** |
| 진짜 아이폰에서 속도, 발열, 소리, 진동 | **확인 못 함** |
| TestFlight 자동 올리기 | **확인 못 함** (애플 계정이 있어야 시험할 수 있다) |

이 PC는 윈도우라 아이폰 앱을 직접 빌드할 수 없다. 첫 빌드에서 오류가 한두 번 나는 것은 흔하니, 그때 빌드 기록을 보고 고치면 된다.

앱에 들어간 기능
- 세로 고정, 상태 막대 숨김, 싸우는 동안 화면 안 꺼짐, 앱을 나가면 자동 멈춤
- 카드 보관함을 앱 저장소에 한 벌 더 복사. 아이폰이 웹 저장소를 비워도 되살린다. 앱을 지우면 함께 지워진다
- 보상형 광고. 지금은 구글 **시험용 번호**라 수익이 없다. 맞춤형이 아닌 광고만 요청하고 추적 허용 창은 띄우지 않는다
- 광고를 못 불러와도 게임은 그대로 된다

## 2. 돈과 준비물

| 무엇 | 비용 |
|---|---|
| 애플 개발자 프로그램 | 1년 99달러 ([애플](https://developer.apple.com/programs/enroll/)) |
| 깃허브 자동 빌드 | 공개 저장소는 무료. 비공개는 매달 12달러어치 무료, 맥은 1분에 0.062달러라 약 190분 ([깃허브](https://docs.github.com/en/billing/concepts/product-billing/github-actions)) |
| AdMob 가입 | 무료 |
| 맥 컴퓨터 | 없어도 되게 만들었다. 있으면 문제 찾기가 훨씬 쉽다 |

공개 저장소로 하면 게임 코드를 누구나 볼 수 있다. 싫으면 비공개로 하자.

## 3. TestFlight 까지 가는 순서

**가. 빌드가 되는지 먼저 본다 (돈 안 듦)**
1. 이 프로젝트 전체를 깃허브 저장소에 올린다. `ARCHITECTURE.md` 가 맨 위에 보여야 한다.
2. 저장소의 **Actions** > **iOS** > **Run workflow** 를 누른다. `testflight` 는 끈 채로 둔다.
3. 끝나면 맨 아래 `iphone-simulator` 를 내려받아 화면 사진 두 장을 본다. 게임 첫 화면이 보이면 성공이다.
4. 실패하면 같은 묶음의 `build.log` 를 보고 고친다.

**나. 애플 쪽 준비 (본인만 할 수 있다)**
1. [애플 개발자 프로그램](https://developer.apple.com/programs/enroll/)에 가입한다. 개인으로 가입하면 스토어 판매자 이름에 **본인 실명**이 보인다.
2. 앱 고유 이름(번들 ID)을 정한다. 예: `com.내영문이름.jeongsok`. 지금 값 `com.example.jeongsok` 은 **예시라서 반드시 바꿔야 하고**, 스토어에 올린 뒤에는 못 바꾼다.
3. 개발자 사이트의 Certificates, Identifiers & Profiles > Identifiers 에서 그 이름을 등록한다.
4. [App Store Connect](https://appstoreconnect.apple.com) > 앱 > + 에서 새 앱을 만든다. 언어는 한국어, 번들 ID는 방금 만든 것.
5. App Store Connect > 사용자 및 액세스 > 통합 > App Store Connect API 에서 **관리(Admin)** 권한 키를 만들고 `.p8` 파일을 받는다. 한 번만 받을 수 있다.

**다. 깃허브에 비밀 값 넣기**
저장소 Settings > Secrets and variables > Actions

| 칸 | 이름 | 값 |
|---|---|---|
| Secrets | `APPLE_TEAM_ID` | 개발자 사이트 멤버십 화면의 팀 ID 10자리 |
| Secrets | `ASC_KEY_ID` | API 키 ID |
| Secrets | `ASC_ISSUER_ID` | API 키 화면 위쪽의 Issuer ID |
| Secrets | `ASC_KEY_P8` | `.p8` 파일을 메모장으로 열어 전부 복사한 것 |
| Variables | `APP_BUNDLE_ID` | 정한 번들 ID |

`.p8` 파일과 키는 채팅, 메일, 저장소 파일에 절대 넣지 말자. 하나라도 비어 있으면 올리기는 자동으로 건너뛴다.

**라. 올리기**
1. Actions > iOS > Run workflow 에서 `testflight` 를 켜고 실행한다.
2. App Store Connect 의 TestFlight 에 뜨면 내부 테스터로 자신을 넣고, 아이폰에 TestFlight 앱을 깔아 해 본다.
3. 볼 것: 첫 화면이 뜨는 시간, 10분 했을 때 끊김과 발열, 소리, 진동, 전화가 왔다가 돌아올 때, 비행기 모드.

## 4. 앱스토어 심사까지

1. **진짜 광고로 바꾸거나 끄기.** `ads.config.js` 한 파일만 고친다. [AdMob](https://admob.google.com) 가입, 앱 등록, 보상형 광고 단위 만들기는 본인이 한다. 유럽에도 낼 거면 AdMob 의 "개인 정보 보호 및 메시지"에서 동의 문구도 만든다. 시험용 번호로 스토어에 내면 수익이 없다.
2. **개인정보 처리방침 주소.** 모든 앱에 필요하다([심사 지침 5.1.1](https://developer.apple.com/app-store/review/guidelines/#privacy)). 이 앱은 자체 서버가 없지만 광고 SDK가 정보를 모은다.
3. **앱 개인정보 질문.** 구글이 정리한 [수집 항목](https://developers.google.com/admob/ios/privacy/data-disclosure)대로 답한다: 기기 ID, 광고 데이터, 대략적 위치(IP), 사용 기록, 충돌과 성능 정보. "수집 안 함"으로 답하면 안 된다. 광고를 껐을 때도 SDK는 앱에 남아 있으니, 완전히 빼려면 따로 작업해야 한다.
4. **스크린샷.** 필요한 크기는 App Store Connect 화면과 [애플 표](https://developer.apple.com/help/app-store-connect/reference/app-information/screenshot-specifications/)를 따른다.
5. **연령 등급 질문.** 아래 5번 참고.
6. 심사에 제출한다. 웹사이트를 그대로 싼 것처럼 보이면 [지침 4.2](https://developer.apple.com/app-store/review/guidelines/#minimum-functionality)로 거절될 수 있다. 심사 메모에 "오프라인으로 도는 3D 게임이고 진동과 저장 기능이 있다"고 적어 두자.

## 5. 스토어 규칙 확인한 것

| 규칙 | 내용 | 이 프로젝트 |
|---|---|---|
| 빌드 도구 | 2026년 4월 28일부터 Xcode 26 이상, iOS 26 SDK 필수 ([애플](https://developer.apple.com/news/upcoming-requirements/)) | 자동 빌드가 macOS 26 기계의 Xcode 26 계열을 쓴다 |
| Capacitor 8 | Xcode 26, Node 22 이상 ([공식 문서](https://capacitorjs.com/docs/v8/getting-started/environment-setup)) | 맞춤. 최신 Capacitor 9는 Node 24가 필요해 쓰지 않았다 |
| 뽑기 확률 | **돈으로 사는** 무작위 아이템은 사기 전에 확률을 보여야 한다 ([지침 3.1.1](https://developer.apple.com/app-store/review/guidelines/#in-app-purchase)) | 지금은 결제가 없다. 결제를 넣는 순간 의무가 된다. 미리 보여 두는 편이 안전하다 |
| 한국 확률 표시 | 직접이든 간접이든 돈을 내고 얻는 확률형 아이템이 대상. 최근 3년 연평균 매출 1억원 이하 중소기업 게임은 제외 ([시행령 제19조의2](https://law.go.kr/lsLinkCommonInfo.do?lspttninfSeq=56615), [쉬운 설명](https://www.easylaw.go.kr/CSA/template/hwp/csm/2858/1-2-2-1/parsed/content.view.html)) | 광고를 보고 받는 카드팩이 "간접"에 드는지는 **확인하지 못했다.** 개인이 "중소기업" 조건에 드는지도 게임물관리위원회에 물어보자 |
| 한국 게임 등급 | 앱스토어의 게임은 연령 질문에 답하면 한국 등급이 자동으로 나온다. 게임위에서 따로 받은 등급번호로 바꿀 수도 있다 ([애플 공지](https://developer.apple.com/kr/news/?id=oj3r9pvw)) | 보통은 질문에 답하는 것으로 시작한다 |
| 도박 내용 | 도박 내용이 잦거나 심하면 한국에서는 게임위 등급번호가 있어야 낼 수 있다 ([애플 등급표](https://developer.apple.com/kr/help/app-store-connect/reference/app-information/age-ratings-values-and-definitions/)) | **가장 조심할 곳.** 아래 설명 |

**연령 질문에서 조심할 답**
- **모의 도박**: 슬롯머신, 룰렛, 즉석복권은 심사 위험 때문에 뺐다. 남은 것은 인형뽑기와 세차장이고, 판돈이나 현금 결제는 없다. 다시 넣으면 나이 등급이 크게 오를 수 있다.
- **만화 또는 판타지 폭력**: 차를 부수는 게임이라 "자주"가 맞아 보인다. 세계 13+, 한국 12+.
- **전리품 상자**: 애플 정의는 "구매"하는 무작위 아이템이다. 결제를 넣으면 "예".
- **광고**: "예".

모두 합치면 세계 13+, 한국 12+ 정도를 예상하지만 최종 등급은 애플이 정한다. 법률 자문은 아니다.

## 6. 본인만 할 수 있는 일
- 애플, AdMob, 깃허브 가입과 본인 확인, 비용 결제, 약관 동의
- 세금과 정산 계좌 입력
- 번들 ID 결정, API 키 만들기와 깃허브에 넣기
- 연령, 개인정보 질문에 답하고 심사 제출 누르기
- 진짜 아이폰으로 해 보기

## 7. 자주 쓰는 명령
Node 22 이상. 이 폴더(`ios-app`)에서 실행한다.

| 명령 | 하는 일 |
|---|---|
| `npm ci` | 처음 한 번 준비 |
| `npm run sync-web` | 게임을 `www/` 로 모은다. 빠진 파일이 있으면 이름을 알려 주고 멈춘다 |
| `npm run ios` | 위 작업 + 아이폰 프로젝트에 넣기 |
| `npm run set-id -- com.내이름.jeongsok` | 번들 ID 바꾸기 |
| `npm run test:offline` | 인터넷 없이 도는지 확인 (Playwright 필요) |
| `npm run test:native` | 가짜 아이폰 연결로 광고, 진동, 저장 확인 (Playwright 필요) |
| `npm run icons` | 아이콘과 시작 그림 다시 만들기 |

맥이 있으면 `npm run ios` 뒤에 `npx cap open ios` 로 Xcode 를 열어 바로 실행할 수 있다.

### 만드는 사람을 위한 메모
- `@capacitor-community/admob` 은 **8.2.1 로 고정**했다. 8.3.1부터 네이티브 광고용으로 새 외부 Swift 패키지(2026년 10월에 생긴 곳)를 함께 받는데, 이 게임에는 필요 없다. 구글 광고 SDK 는 13.11.0 으로 같다.
- 광고가 준비되거나 없어지면 `native-ad` 이벤트가 창에 온다. `Native.hasAd` 를 다시 읽어 버튼을 고치면 된다.
- 유럽처럼 동의 변경 단추가 필요한 곳에서는 멈춤 메뉴에 "광고 동의 바꾸기"가 자동으로 붙는다.
- 글꼴은 게임 글자가 들어 있는 조각만 담는다. Black Han Sans 와 Noto Sans KR 은 OFL, three.js 는 MIT. 사용 조건 글은 `vendor/licenses` 와 앱 안에 들어 있다.
