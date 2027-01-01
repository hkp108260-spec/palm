/* 별별손금 service worker — network-first app shell with offline cache fallback
 * - HTML(내비게이션) 및 같은 출처 앱 셸 요청은 항상 네트워크 우선으로 받아
 *   수정본이 캐시 때문에 가려지지 않게 합니다. 오프라인(또는 네트워크 오류)일
 *   때만 마지막으로 받아 둔 캐시로 폴백합니다.
 * - 다른 출처(외부) 요청은 가로채지 않습니다.
 * - v6: 4선 심층 분석 6섹션 고도화(v4 · 훅·시기별 흐름·강점 TOP 3·함정 2·실천 체크리스트 3·다음 선 연결 카드) 반영분이 오프라인 캐시에도 바로 담기도록 갱신.
 * - v7: 3개 앱 통일 2줄 헤더(1줄 사주·타로·손금 3탭 / 2줄 가+ 큰 글씨·언어·로그인) 반영분이 오프라인 캐시에도 바로 담기도록 갱신.
 * - v8: 1줄 3탭 브랜드 아이콘 복원(icons/tab-saju.png·tab-tarot.png·tab-palm.png 로컬 아이콘 20×20) 반영분을 오프라인 캐시에도 담기도록 갱신.
 * - v9: 4개 국어(KO·EN·JA·ZH) 확장 · 별별사주·별별타로와 같은 4개 언어 드롭다운(한국어·English·日本語·繁體中文) 반영분을 오프라인 캐시에도 담기도록 갱신.
 * - v10: 하단 교차 링크를 실제 <a href="#palm">·<a href="#daily">로 연결(2027 · 오늘의 운세 CTA · 보관함 빈 화면) + 손금 궁합 2장 비교(⭐ 별 2개 · 1,900원 · 내 손금/상대 손금 슬롯 · 다른 손금 보기) 반영분을 오프라인 캐시에도 담기도록 갱신.
 * - v11: 홈 히어로 배너 슬림화(eyebrow·서브 설명 제거 · 안심 알약 `사진 저장 안 함` 4개 국어) + 2×2 첫 줄 `오늘의 손금 운세(무료)` → `내 손금 정밀 풀이` 순서 교체 · `2027 정미년 / 운 흐름` 2줄 정리 + #daily 하단 `매일 아침 손금 운세 알림` 카드(ON/OFF·시간 선택·bbsongeum_daily_notify) 반영분을 오프라인 캐시에도 담기도록 갱신.
 * - v12: 이용약관 `3. 손금 사진 이용` 문구 정리(4개 국어 — 얼굴 사진 안 받음 · 손금 사진은 분석 후 바로 삭제) 반영분을 오프라인 캐시에도 담기도록 갱신.
 * - v13: AI 기본법 대비 `AI 기반` 고지 추가(푸터·결과 화면 면책 문구·이용약관 1항, 4개 국어) 반영분을 오프라인 캐시에도 담기도록 갱신.
 * - v14: 홈 하단 `매일 아침 손금 운세 알림` 카드 이동(#daily → view-home, 보관함·별 나눠주기 아래) + PWA 홈 화면 추가 개선(beforeinstallprompt 원탭 설치 · 인앱 브라우저/타 앱 미리보기 시 Chrome에서 열기 · manifest 절대 경로) 반영분을 오프라인 캐시에도 담기도록 갱신.
 * - v15: `#daily` 업그레이드 — `오늘의 손금 기운`(타고난 손금 × 오늘의 날씨) · 무료 3초 `내 손금 유형` 선택 칩 4종(4유형×12일, bbsongeum_daily_type) · `오늘 빛나는 손바닥 구역`(5대 언덕 · 위치·뜻·10초 루틴) 4개 국어 반영분을 오프라인 캐시에도 담기도록 갱신.
 * - v16: 재물선 심층 분석 문구를 재무설계사 톤 + 쉬운 괄호 풀이로 다듬음(선저축·고정 지출 점검·비상자금, 4개 국어) 반영분을 오프라인 캐시에도 담기도록 갱신.
 * - v17: 결과 화면 상단 요약 카드 바로 아래 `4선 심층 바로가기` 2×2 버튼(생명선·재물선·두뇌선·감정선 · ⭐ 별 1개 배지 · 탭 시 해당 심층 시트 즉시 열기, 4개 국어) 반영분을 오프라인 캐시에도 담기도록 갱신.
 * - v18: 3개 앱 아침 알림 문구·배지·시간 표시 통일(제목 `아침 손금 알림` · 켜짐/꺼짐 · 매일 {시간} 문구 · ⏰ 알림 시간 · 오전 7:00 형식 8개 시간, 4개 국어) 반영분을 오프라인 캐시에도 담기도록 갱신.
 * - v19: 손금 궁합 두 카드에 `왼손 | 오른손` 선택 토글(＋ 1줄 안내 `왼손=타고난 기질 · 오른손=현재 흐름`) · 비교 결과 리치 업그레이드(손 조합 인사이트 · 4가지 손금 케미 · 빛나는 순간 TOP 3 · 부딪히기 쉬운 순간 & 대처법 · 2027 관계 흐름 · 오늘 건네 볼 한 줄 · `반대 손으로 궁합 다시 보기` CTA) · #daily `오늘의 손금 기운`을 7대 행성 언덕 × 요일 고정 × 8주 순환(매주 같은 언덕 · 8주 순환 리딩 · 수상학 근거)으로 업그레이드, 4개 국어 반영분을 오프라인 캐시에도 담기도록 갱신.
 * - v20: #daily `📜 수상학 근거` 카드 안에 7대 행성 언덕 인라인 SVG 손바닥 다이어그램(오늘 요일 언덕 황금빛 후광 강조 · 7언덕 범례 스트립 · 탭하면 선택 언덕 1줄 요약, 4개 국어) · 개인정보처리방침에서 `얼굴 사진 안 받음` 문구 정리(`손금 사진은 분석 후 바로 삭제`, 4개 국어) · `#2027` 60갑자·12지지 연도 자동 전환(2027 정미년 丁未年 火·土 🐑 → 2028 무신년 戊申年 土·金 🐒, 홈 타일 + #2027 헤더·히어로) + `내 손금 × 년도 기운` 근거 카드(4개 국어) 반영분을 오프라인 캐시에도 담기도록 갱신.
 * - v21: 이용약관(sheetTermsBody 15개 조항) · 개인정보처리방침(sheetPrivacyBody 11개 항목 + 손금 사진 분석 후 바로 삭제 하이라이트)을 별별사주·별별타로와 같은 PG 대응 수준으로 4개 국어(KO·EN·JA·ZH) 완역 보강(시행일 2026-12-27 · 청약철회·환불·국외 이전·아동 보호·안전성 확보 조치·보관함 localStorage·쿠키/웹푸시 안내 포함) · `얼굴 사진 안 받음` 잔여 문구를 `손금 사진은 분석 후 바로 삭제`로 통일(docDesc·privacyStrip·cardFooterPrivacy·약관·meta·manifest) · 약관 링크/시행일 스타일 추가 · sw.js bbsongeum-shell-v21.
 * - v22: #daily `📜 수상학 근거` 7대 행성 언덕 다이어그램을 촬영 가이드(palmGuideSVG)와 같은 점선 손바닥 그림으로 통일(같은 손 모양·점선 테두리 rgba(15,118,110,.45) 5 5·#FFFFFF→#E4F6F0 그라디언트·바깥 점선 타원·호박색 4대 선) + 7언덕 마커·오늘 후광·알약 라벨 배치 조정(360×360) · 7언덕 범례 알약 모바일(≤420px) 간격 조정으로 KO·JA·ZH 4-3 두 줄 균형(3-3-1 해소) · #daily 하단 `✋ 내 손금 유형` 카드 삭제(4개 국어) · sw.js bbsongeum-shell-v22.
 * - v23: #daily `12개월 계절 한 줄` 레이어 추가 — DAILY[lang].months(12개월 × 라벨·계절 이모지·계절 손금 한 줄, 4개 국어 KO·EN·JA·ZH) · dc-cycle-row에 월 표시(`🔁 12월 · 매주 같은 언덕 · 8주 순환 리딩`) · 오늘의 한 줄 아래 은은한 계절 한 줄(#dcSeason) · #daily 안 면책 문구 중복 제거(전역 푸터에만 1회, 4개 국어) · sw.js bbsongeum-shell-v23.
 * - v24: 손바닥 안내선(palmGuideSVG)·#daily 7언덕 다이어그램(palmMountMapSVG)·앱 아이콘(goldPalmSVG·logoSVG·icon.svg PNG)의 4손가락을 왼쪽으로 당기고 조금 넓혀 손바닥 아치에 대칭 정렬(기울기 완화 -4/-1/+4/+10) · 결과 화면 히어로 아래 중복 `4선 심층 바로가기` 2×2 그리드 삭제(히어로 → 네 갈래 손금 → 4선 심층 분석) · `4선 심층 분석` 골드 `4선 전체 심층 묶음` 배너를 2×2 개별 카드 위(TOP)로 이동 · 개별 카드 가격 알약 `⭐ 별 1개 · 990원` 한 줄 고정(390·360px KO/EN/JA/ZH 무오버플로) · sw.js bbsongeum-shell-v24.
 * - v25: 결과 하단 `↻ 다른 손 다시 보기`를 또렷한 보조 버튼(`.btn.alt-hand` · min-height 46px · 파스텔 민트/크림 테두리 · 보관함에 저장과 같은 라운드·그림자)으로 변경 + 보던 손의 반대 손을 가리키는 동적 라벨(KO 오른손도/왼손도 보기 · EN Read Right/Left Hand · JA 右手も/左手も見る · ZH 也看看右手/左手, 4개 국어) · 탭 시 촬영 화면 기본 손도 반대로 전환 · sw.js bbsongeum-shell-v25.
 * - v26: History API 라우팅(pushState·popstate) — 화면 전환마다 엔트리를 쌓아 Android·브라우저 뒤로가기가 앱을 나가지 않고 이전 화면/#home 으로 복귀 · 모달·바텀시트는 엔트리를 하나 더 쌓아 뒤로가기 1번에 시트만 닫힘(보던 화면·스크롤 유지) · `← 홈으로`·브랜드 탭은 base #home 엔트리로 안전 복귀 · 딥링크(#daily 등)도 뒤로가기→#home · 결과 화면 중복 `.disclaimer` 제거(전역 푸터에만 1회, 4개 국어) · 홈 4번째 타일 설명을 `내 손금 × 2027 정미년(火·土)` 동적 문구로(yearGanji 연동, 4개 국어) · sw.js bbsongeum-shell-v26.
 * - v27: 홈 4번째 타일 배지를 `⭐ 별 1개 · 990원`(4개 국어 · 내 손금 정밀 풀이 타일과 같은 .tag.star 스타일)으로 통일 · `#2027`에 `📅 12개월별 운 흐름` 섹션 추가(최고의 달 TOP 2 · 조심할 달 하이라이트 칩 → 탭하면 해당 월로 부드럽게 스크롤·확장, 순수 CSS 12개월 점수 막대 그래프(최고 달 골드 강조), 1월~12월 접이식 상세 카드 12장 — 월 배지·이모지·키워드·점수·미니 바·손금 4선×연도 기운(火·土) 풀이·포인트/주의 한 줄, 4개 국어 KO·EN·JA·ZH 완역, 2028 무신년 자동 전환) · `#2027` 히어로에 `⭐ 별 1개 · 990원` 예정 요금 알약 + 미리보기 안내 · `#2027`·`#compat` 안 중복 `.disclaimer` 제거(전역 푸터 1회) · sw.js bbsongeum-shell-v27.
 * - v28: 결과 화면 하단 정리 — 바로 위 4선 심층 분석 카드와 중복이던 `✨ 4선 심층 분석` 버튼 삭제 · Row 1 `📸 결과 카드 저장`(primary) + `🗂️ 보관함에 저장`(soft) 50/50 · Row 2 `↻ 오른손도 보기 / 왼손도 보기`(동적) + `🐑 2027 정미년 운`(yearGanji(activeFortuneYear()) 연동 · 연도 자동 전환 · data-go=2027 SPA 라우터로 이동해 뒤로가기 시 #result 복귀, 4개 국어 KO·EN·JA·ZH · 390·360px·가+ 큰 글씨 무오버플로) · sw.js bbsongeum-shell-v28.
 * - v29: `4선 심층 분석` 바텀시트 안에 `🗂️ 보관함에 저장` 버튼 추가(4개 국어 KO·EN·JA·ZH · 글자만 저장·사진 저장 0 · 저장 후 `✓ 보관함에 저장됨` 상태 · 시트 안에서 바로 토스트) · 내 보관함에 심층 전용 항목(`심층 · 생명선` / `4선 전체 심층` 골드·세이지 배지, 날짜·사진 저장 0 표시)으로 렌더 · `다시 보기` 탭 시 잠금 해제된 전체 심층 풀이 시트를 바로 열기(뒤로가기 1번이면 보관함으로 복귀 · 다음 선 이동도 열린 상태 유지 · 현재 언어로 자동 번역) · sw.js bbsongeum-shell-v29.
 * - v30: `#2027 ↔ 내 손금` 연결 게이트 — 내 손금 풀이(메모리 state.result·state.lastResult 또는 보관함의 비-심층 손금 풀이)가 없으면 따뜻한 온보딩 게이트 카드(`🐑 2027 정미년 운 흐름` 배지 · `내 손금을 먼저 봐야 1년 운이 딱 맞아요` · 4선×연도 기운 설명 · `① 내 손금 보기(⭐ 별 1개) → ② 2027 12개월 매칭(⭐ 별 1개)` 흐름 알약 · 금색 주 CTA `✋ 내 손금 먼저 보기`(→ #palm) · 보조 링크 `👀 샘플 미리보기`(이번 방문 데모 12개월 풀이 펼침 · `데모 샘플 풀이` 배지 유지)) · 내 손금 풀이가 있으면 게이트를 건너뛰고 바로 12개월 운세 + 히어로 안 `✅ 내 손금(왼손 · 84점) 기준 매칭` 알약과 정직한 데모 문구 안내 · 4개 국어 KO·EN·JA·ZH · sw.js bbsongeum-shell-v30.
 * - v31: 사업자정보 반영 — 이용약관 15조·개인정보처리방침 10조에 사업자등록번호 `882-25-02271` · 사업장 주소(인천광역시 연수구 앵고개로 262, 801호/802호(동춘동, 동경프라자)) · 4개 국어 KO·EN·JA·ZH 반영(통신판매업신고번호는 발급 후 기재 예정 유지) · sw.js bbsongeum-shell-v31.
 * - v32: 고객센터 전화번호 `010-8082-9466`(EN/JA/ZH `+82-10-8082-9466`) 반영 — 이용약관 15조·개인정보처리방침 10조 4개 국어 KO·EN·JA·ZH · 앱 아이콘 v3(손 그림 66% 축소·중앙 정렬 → 66% 안전 원 안, 스쿼클/마스커블 무잘림 · icon-192/512·maskable·apple-touch·favicon·tab-palm 재생성 · 캐시버스터 `?v=3`) · sw.js bbsongeum-shell-v32.
 * - v33: 📲 `홈 화면에 앱으로 설치` 필 카드 개편(민트 테마 · 2줄 라벨 · standalone/accepted 자동 숨김 · beforeinstallprompt 원탭 prompt — accepted 숨김+토스트 / dismissed 유지) · iOS·Android Chrome/Samsung Internet·PC 2단계 안내 시트 · 4개 국어 KO·EN·JA·ZH · sw.js bbsongeum-shell-v33.
 * - v34: 📊 Google Analytics 4(GA4 · G-R2QB28SVJ1) 설치 — CSP에 googletagmanager 스크립트·google-analytics 수집 최소 허용 · 인라인 스크립트 불가라 로컬 `ga-init.js`로 초기화(셸 프리캐시 포함) · 개인정보처리방침 4개 국어 GA4 고지 반영 · sw.js bbsongeum-shell-v34.
 * - v35: 🎁 친구초대 '하루 최대 3명' 개편 — 초대 링크로 신규 첫 로그인 완료 기준 · 매일 자정(KST) 초기화 · 누적 제한 없음 · 홈 카드·시트 4개 국어 문구·약관(무상 지급 ⭐ 별) 반영.
 * - v36: 🏷️ '데모 / Demo / デモ / 示範' 문구 전체 정리 — 별별사주와 같은 `출시 전 무료 미리보기`(EN Pre-launch free preview · JA リリース前の無料プレビュー · ZH 上市前免費預覽) 톤으로 4개 국어 통일(가격 배지·촬영 안내·분석 중·결과 칩·2027 게이트·궁합·4선 심층 시트·로그인 시트·약관 제5조·개인정보처리방침 4개 국어) · 정식 오픈 시 Gemini Vision AI 안내 등 사실 고지는 유지 · sw.js bbsongeum-shell-v36.
 * - v37: 📊 익명 방문 카운터(visit-beacon.js) 추가 — 페이지 열림 1회 익명 방문 1건을 별별스튜디오 Supabase record_visit RPC 로 전송(개인정보 없음 · 하루마다 바뀌는 무작위 키 bb_vk_d · 실패해도 조용히 무시) · 셸 프리캐시에 visit-beacon.js 포함 · CSP connect-src 에 supabase.co 허용 · sw.js bbsongeum-shell-v37.
 * - v38: 🌐 언어 자동감지·?lang= 우선 적용 — 첫 방문 브라우저 언어(ko/ja/zh→해당 언어 · 그 외→en) · URL ?lang=(ko/en/ja/zh/zh-Hant/zh-TW/zh-HK/zh-MO, zh*→繁體中文) 최우선·localStorage 저장 · 상단 탭 교차 링크에 현재 언어 ?lang= 유지 · visit-beacon p_lang 반영(URL ?lang= 우선) · 셸 프리캐시 visit-beacon.js?v=2 · sw.js bbsongeum-shell-v38.
 * - v40: 🧱 하단 유틸리티 3카드 + 푸터 3개 앱 통일 (2026-12-30) — 📚 내 보관함(📚 아이콘·N개 뱃지 항상 표시·"저장한 손금 풀이 · 사진은 저장 안 해요") · 🎁 별 나눠주기(사주·타로와 같은 44px 아이콘·✦ 장식·흰 뱃지, "정식 오픈 시" 문구 유지) · 🔔 아침 손금 알림(사주·타로와 같은 간격·스위치 52×30·36px 시간 선택) · 푸터(면책·사진 안내 → 구분선 → 개인정보처리방침 · 이용약관 → 문의 help.bbstudio@gmail.com → © 2026 별별손금 (songeum.bbsaju.com)) · sw.js bbsongeum-shell-v40.
 * - v39: 🌍 언어별 공유 버튼·뒤로가기·로그인 정리 (2026-12-30) — 별 나눠주기 초대 시트에 내 초대 코드·링크 카드와 언어별 공유 버튼(ko KakaoTalk·Naver·SMS / en WhatsApp·Telegram·X / ja LINE·X·SMS / zh LINE·WhatsApp·FB + Copy·More, 5개) 추가 · 시트가 열린 채 언어를 바꾸면 새 언어로 다시 그림 · EN/JA/ZH 로그인(미리보기)에서 Kakao 칩 제거 · (뒤로가기로 시트 닫기는 v26 History 라우터 유지) · sw.js bbsongeum-shell-v39.
 * - v41: 🌍 영어 공유 카드 랜딩(/en/) 추가 — 내비게이션 응답을 루트(index.html) 셸 캐시에 저장·폴백하던 것을 루트 경로(/, /index.html)에만 적용해 /en/ 방문이 한국어 루트 셸 캐시를 덮어쓰거나 /en/에 한국어 루트 HTML을 대신 돌려주지 않게 함 · sw.js bbsongeum-shell-v41.
 * - v42: 🎁 별 초대 '하루 최대 5명' 확대 (2026-12-31) — 하루 최대 3명 → 5명 (홈 카드 inviteDesc·초대 시트 body/badge·약관 4개 국어 KO·EN·JA·ZH) · sw.js bbsongeum-shell-v42.
 * - v43: 💵 해외 가격표 현지 통화 통일 (2026-12-31) — EN \$0.99/\$1.99/\$9.99 · JA ¥150/¥300/¥1,500 · ZH NT\$30/NT\$60/NT\$300 (홈 타일 배지·가격표·결제 시트·심층 분석 카드·2027 타일·번들 안내 · 4개 국어, KO는 990원 유지) · sw.js bbsongeum-shell-v43.
 * - v44: 🛡️ 자동번역 방지·lang 동기화 (2026-12-31) — <meta name="google" content="notranslate"> + <html translate="no" class="notranslate">(index.html·en/index.html) · ?lang= 전환 시 document.documentElement.lang = ko/en/ja/zh-Hant 동기화 확인 · sw.js bbsongeum-shell-v44.
 * - v45: 🍪 공통 언어 쿠키 bb_lang(.bbsaju.com) 동기화 + 뒤로가기(bfcache·back_forward) 복귀 시 쿠키 최우선 반영 + ko 교차 링크 ?lang=ko 명시 (2027-01-01) — ① 언어 변경·부팅 확정 시 bb_lang=<ko|en|ja|zh> 쿠키 저장(Domain=.bbsaju.com·Path=/·Max-Age=1년·SameSite=Lax·Secure, 로컬 테스트는 Domain/Secure 생략) ② 새 탭/직접 진입은 ?lang= → bb_lang → localStorage → navigator.language → ko ③ 뒤로가기·pageshow(persisted) 복원 시 bb_lang 최우선으로 UI·교차 앱 링크(href ?lang=) 즉시 갱신 ④ bbsaju.com·tarot.bbsaju.com 링크는 ko 도 항상 ?lang=ko 명시 ⑤ sw.js bbsongeum-shell-v45.
 * - v46: ⭐ 별 유효기간 1년 약관·결제 안내 (2027-01-01) — 이용약관 4개 국어(⭐ 별의 충전·사용)의 "별도로 정하지 않음" 문구를 "별 유효기간은 결제·지급일로부터 1년(유료·무상 동일)"로 교체 · 결제 예정 안내 시트(paySmall)에 짧은 안내 "유효기간 1년"(EN Valid for 1 year · JA 有効期限 1年 · ZH 有效期限 1年) 추가 · sw.js bbsongeum-shell-v46.
 */
var CACHE = 'bbsongeum-shell-v46';
var SHELL = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './ga-init.js',
  './visit-beacon.js?v=2',
  './manifest.webmanifest',
  './favicon.png?v=4',
  './icons/icon-192-v2.png?v=3',
  './icons/icon-512-v2.png?v=3',
  './icons/apple-touch-icon-v2.png?v=3',
  './icons/tab-saju.png',
  './icons/tab-tarot.png',
  './icons/tab-palm.png?v=3'
];
var NETWORK_TIMEOUT_MS = 4000;
var TIMEOUT = '__BBS_TIMEOUT__';

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE).then(function (cache) { return cache.addAll(SHELL); }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

function pathnameOf(req) {
  try { return new URL(req.url).pathname; } catch (e) { return ''; }
}

function fromCache(req, isNavigate) {
  return caches.open(CACHE).then(function (cache) {
    /* 내비게이션 요청은 index.html 셸과 같은 내용이므로 쿼리스트링을 무시하고 찾습니다. */
    return cache.match(req, { ignoreSearch: isNavigate }).then(function (hit) {
      if (hit) return hit;
      /* index.html 셸 폴백은 루트(/, /index.html) 내비게이션에만 — /en/ 같은 다른 경로에 한국어 루트 HTML을 대신 돌려주지 않습니다. */
      if (isNavigate) {
        var pathname = pathnameOf(req);
        if (pathname === '/' || pathname === '/index.html') {
          return cache.match('./index.html').then(function (idx) { return idx || cache.match('./'); });
        }
      }
      return undefined;
    });
  }).catch(function () { return undefined; });
}

function storeOk(req, res, isNavigate) {
  if (res && res.ok && res.type === 'basic') {
    var key = req;
    if (isNavigate) {
      /* 내비게이션 응답은 해시(#home 등)가 붙은 요청 키를 남기지 않도록 항상 index.html 셸에 보관 — 단, 루트 외 경로(/en/ 등)는 셸 캐시를 덮어쓰지 않습니다. */
      var pathname = pathnameOf(req);
      if (pathname !== '/' && pathname !== '/index.html') return res;
      key = './index.html';
    }
    var copy = res.clone();
    caches.open(CACHE).then(function (cache) { return cache.put(key, copy); }).catch(function () {});
  }
  return res;
}

function offlineResponse() {
  return new Response(
    '<!doctype html><html lang="ko"><meta charset="utf-8"><title>별별손금</title>' +
    '<body style="font-family:sans-serif;text-align:center;padding:40px">오프라인 상태예요. 연결 후 다시 열어 주세요 ✋</body></html>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
  );
}

function networkFirst(req, isNavigate) {
  var network = fetch(req).then(function (res) { return storeOk(req, res, isNavigate); });
  network.catch(function () {}); /* 타임아웃으로 캐시를 먼저 돌려준 뒤 생길 수 있는 unhandled rejection 방지 */

  var timeout = new Promise(function (resolve) {
    setTimeout(function () { resolve(TIMEOUT); }, NETWORK_TIMEOUT_MS);
  });

  return Promise.race([network, timeout]).then(function (winner) {
    if (winner !== TIMEOUT) return winner;
    /* 네트워크가 아주 느릴 때만 캐시로 먼저 응답 */
    return fromCache(req, isNavigate).then(function (cached) { return cached || network; });
  }).catch(function () {
    return fromCache(req, isNavigate).then(function (cached) {
      if (cached) return cached;
      return offlineResponse();
    });
  });
}

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;
  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;

  var isNavigate = req.mode === 'navigate';
  event.respondWith(networkFirst(req, isNavigate));
});
