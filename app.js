/* =========================================================
   별별손금 (Byeolbyeol Songeum) — prototype app logic
   - single-page hash router (#home #palm #daily #result #archive #compat #2027)
   - photos are only ever used in-memory (object URL), never stored or uploaded
   - demo readings (sample content) stand in for the future Gemini Vision API
   ========================================================= */
(function () {
  'use strict';

  /* ---------------- storage keys ---------------- */
  var LS = {
    large: 'bbsongeum_large_text',
    lang: 'bbsongeum_lang',
    archive: 'bbsongeum_archive_v1',
    notify: 'bbsongeum_daily_notify',
    type: 'bbsongeum_daily_type'
  };

  /* 매일 아침 손금 운세 알림 시간 선택지 (기본 08:00) — 3개 앱(사주·타로·손금) 동일 8개 */
  var NOTIFY_TIMES = ['07:00', '08:00', '09:00', '10:00', '12:00', '18:00', '20:00', '21:00'];
  var NOTIFY_DEFAULT_TIME = '08:00';

  var LANGS = ['ko', 'en', 'ja', 'zh'];
  var LANG_LABELS = { ko: '한국어', en: 'English', ja: '日本語', zh: '繁體中文' };
  var BIG_ICO = { ko: '가+', en: 'A+', ja: 'あ+', zh: '字+' };

  var VIEWS = ['home', 'palm', 'daily', 'result', 'archive', 'compat', '2027'];

  /* 🌐 v45 언어 초기화 우선순위
     · 새 탭/직접 진입: ① URL ?lang=(명시적으로 전달된 경우) ② 공통 쿠키 bb_lang ③ 저장된 선택(localStorage) ④ 브라우저 언어 ⑤ ko
     · 뒤로가기(bfcache 복원·back_forward 재로드): 항상 공통 쿠키 bb_lang 최우선 (다른 앱에서 바꾼 언어를 즉시 따라감) */
  function normalizeLangValue(v) {
    var s = String(v == null ? '' : v).trim().toLowerCase().replace(/_/g, '-');
    if (!s) return '';
    var base = s.split('-')[0];
    if (base === 'zh') return 'zh';
    if (base === 'ko' || base === 'ja' || base === 'en') return base;
    return '';
  }
  /* 🍪 v45: 3개 앱(사주·타로·손금) 공통 언어 쿠키 bb_lang (.bbsaju.com) — 지원값 ko|en|ja|zh 만 허용, 로컬 테스트에선 Domain/Secure 생략 */
  var BB_LANG_COOKIE = 'bb_lang';
  function setCommonLangCookie(lang) {
    var v = normalizeLangValue(lang);
    if (!v || ['ko', 'en', 'ja', 'zh'].indexOf(v) === -1) return;
    try {
      var host = String((window.location && window.location.hostname) || '');
      var isProd = host === 'bbsaju.com' || /\.bbsaju\.com$/i.test(host);
      var c = BB_LANG_COOKIE + '=' + v + '; Path=/; Max-Age=31536000; SameSite=Lax';
      if (isProd) c += '; Domain=.bbsaju.com; Secure';
      document.cookie = c;
    } catch (e) {}
  }
  function readCommonLangCookie() {
    try {
      var parts = String(document.cookie || '').split(';');
      for (var i = 0; i < parts.length; i++) {
        var kv = parts[i].trim().split('=');
        if (kv[0] === BB_LANG_COOKIE) {
          var v = normalizeLangValue(decodeURIComponent(kv.slice(1).join('=')));
          if (v && ['ko', 'en', 'ja', 'zh'].indexOf(v) !== -1) return v;
        }
      }
    } catch (e) {}
    return '';
  }
  function isBackForwardNav() {
    try {
      var nav = performance.getEntriesByType && performance.getEntriesByType('navigation');
      if (nav && nav[0] && nav[0].type === 'back_forward') return true;
    } catch (e) {}
    return false;
  }
  function detectBrowserLang() {
    var list = [];
    try {
      if (navigator && navigator.languages && navigator.languages.length) list = Array.prototype.slice.call(navigator.languages);
      else if (navigator && navigator.language) list = [navigator.language];
    } catch (e) {}
    if (!list.length) return 'ko';
    for (var i = 0; i < list.length; i++) {
      var m = normalizeLangValue(list[i]);
      if (m) return m;
    }
    return 'en';
  }
  function resolveBootLang() {
    var cookieLang = readCommonLangCookie();
    var urlLang = '';
    try { urlLang = normalizeLangValue(new URLSearchParams(window.location.search).get('lang')); } catch (e) {}
    /* 🔙 뒤로가기로 돌아온 경우: URL ?lang= 보다 공통 쿠키 bb_lang 이 항상 최우선 */
    if (isBackForwardNav() && cookieLang && LANGS.indexOf(cookieLang) !== -1) return cookieLang;
    if (urlLang && LANGS.indexOf(urlLang) !== -1) return urlLang;
    if (cookieLang && LANGS.indexOf(cookieLang) !== -1) return cookieLang;
    var saved = '';
    try { saved = normalizeLangValue(localStorage.getItem(LS.lang)); } catch (e) {}
    if (saved && LANGS.indexOf(saved) !== -1) return saved;
    return detectBrowserLang();
  }
  /* 🌐 다른 별별 앱으로 이동할 때 현재 언어를 ?lang= 로 이어 준다
     v45: ko 도 절대 생략하지 않고 항상 명시한다 — 저장된 옛 언어(예: zh)를 ?lang=ko 가 덮어쓴다 */
  function sisterLangQuery() {
    return '?lang=' + encodeURIComponent(state.lang || 'ko');
  }
  function syncSisterLinks() {
    var q = sisterLangQuery();
    var s1 = document.getElementById('sib1');
    if (s1) s1.setAttribute('href', 'https://bbsaju.com' + q);
    var s2 = document.getElementById('sib2');
    if (s2) s2.setAttribute('href', 'https://tarot.bbsaju.com' + q);
  }
  /* 사용자가 언어 메뉴에서 직접 바꾸면 주소의 ?lang= 는 치운다(다른 쿼리·해시는 유지) */
  function dropUrlLangParam() {
    try {
      var u = new URL(window.location.href);
      if (!u.searchParams.has('lang')) return;
      u.searchParams.delete('lang');
      window.history.replaceState(window.history.state, '', u.pathname + (u.search || '') + (u.hash || ''));
    } catch (e) {}
  }

  var state = {
    lang: 'ko',
    large: false,
    view: null,
    mode: 'palm',
    hand: 'left',
    photo: null,        // { url, name, quality, src, proc } — memory only, never persisted
    enhance: 'enhance', // 'original' | 'enhance' | 'edge' (canvas preview mode, memory only)
    issueAck: false,
    manualOpen: false,
    manualPicks: { life: null, head: null, heart: null },
    result: null,
    lastResult: null,   // v30 : 마지막으로 본 손금 풀이 — #2027 연결 게이트 판별용(메모리)
    y2027Sample: false, // v30 : #2027 에서 '샘플 미리보기' 를 누른 이번 방문 플래그
    saved: false,
    lastCard: null,
    compat: { me: null, other: null }, // 두 사람 손금 궁합 미리보기 — 메모리 전용, 저장 안 함
    compatMyHand: 'right',   // 궁합 '내 손금' 선택 손 — 'left' | 'right'
    compatOtherHand: 'right', // 궁합 '상대 손금' 선택 손 — 'left' | 'right'
    dailyMountSel: null      // #daily 7대 행성 언덕 다이어그램 선택 (0=일 … 6=토, 기본=오늘 요일)
  };

  /* ---------------- tiny helpers ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function todayISO() {
    var d = new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }
  function dotDate(iso) { return String(iso || '').replace(/-/g, '.'); }

  /* =========================================================
     i18n dictionary
     ========================================================= */
  var T = {
    ko: {
      htmlLang: 'ko',
      docTitle: '별별손금 — 정밀 손금 풀이',
      docDesc: '손바닥에 적힌 나만의 별 — 손금 사진 한 장으로 보는 정밀 손금 풀이. 손금 사진은 분석 후 바로 삭제 · 서버에 저장하지 않아요.',
      brand: '별별손금',
      langBtn: '한국어',
      login: '로그인',
      sibLabel: '별별 패밀리',
      switchAria: '별별 앱 전환',
      langAria: '언어 선택',
      sib1: '별별사주',
      sib2: '별별타로',
      sib3: '별별손금',
      backHome: '홈으로',
      home: '홈으로',
      /* hero */
      heroTitle1: '손바닥에 적힌',
      heroTitle2: '나만의 별',
      heroTitle3: '을 읽어요',
      privacyChip: '사진 저장 안 함',
      /* large text */
      bigTitle: '큰 글씨',
      bigDesc: '메뉴는 한 줄로, 글씨도 1.2배',
      bigOn: '켜짐',
      bigOff: '꺼짐',
      bigAria: '큰 글씨 모드 켜기·끄기',
      /* menu */
      menuHead: '무엇을 읽어볼까요?',
      menuHeadSub: '오늘도 가볍게 ✦',
      palmTitle: '내 손금 정밀 풀이',
      palmDesc: '생명선·재물선·두뇌선·감정선 4선 정밀 풀이',
      dailyTitle: '오늘의 손금 기운',
      dailyDesc: '월~일 × 손바닥 7대 행성 언덕 · 오늘의 손금 기운 무료',
      compatTitle: '손금 궁합',
      compatDesc: '두 사람의 손금으로 보는 케미',
      y2027Title: '2027 정미년\n운 흐름',
      y2027Desc: '손금으로 보는 새해 강점·주의점',
      tagFree: '무료',
      tagStar1: '⭐ 별 1개 · 990원',
      tagCompat: '⭐ 별 2개 · 1,900원',
      tagY2027: '⭐ 별 1개 · 990원',
      archiveTitle: '내 보관함',
      archiveCountFmt: '{n}개',
      archiveHomeSub: '저장한 손금 풀이 · 사진은 저장 안 해요',
      archiveDesc: function (n) { return n > 0 ? '저장한 풀이 ' + n + '개 · 사진은 저장 안 해요' : '저장한 풀이를 여기서 다시 볼 수 있어요'; },
      inviteTitle: '별 나눠주기',
      inviteDesc: '친구 1명당 둘 다 ⭐ 별 1개! · 하루 최대 5명',
      inviteBadge: '정식 오픈 시',
      installTitle: '홈 화면에 앱으로 설치',
      installSub: '메뉴 찾을 필요 없이 한 번에 바로 열기',
      installBtn: '📲 홈 화면에 앱으로 설치',
      installSheetDesc: '메뉴 찾을 필요 없이 한 번에 바로 열기',
      guideIosTitle: '아이폰(Safari)에서 설치하기',
      guideIos1: '하단 ‘공유’ 버튼 탭',
      guideIos2: '‘홈 화면에 추가’ 탭',
      guideIosNote: '오른쪽 위 ‘추가’를 누르면 홈 화면에 생겨요.',
      guideIosInApp: '카카오톡·인스타 등 앱 안이라면 먼저 ‘Safari로 열기’를 눌러 주세요.',
      guideAndroidTitle: '안드로이드에서 설치하기',
      guideAndroid1: '오른쪽 위 ‘⋮’ 또는 아래 ‘≡’ 메뉴',
      guideAndroid2: '‘설치 및 바로가기 만들기’ 또는 ‘홈 화면에 추가’',
      guideAndroidNote: '메뉴 이름은 브라우저마다 조금 다를 수 있어요.',
      guideDesktopTitle: 'PC 브라우저에서 설치하기',
      guideDesktop1: '주소창 오른쪽 설치 아이콘 또는 ‘⋮’ 메뉴',
      guideDesktop2: '‘앱 설치’ 선택',
      guideDesktopNote: '설치하면 앱처럼 열 수 있어요.',
      /* footer */
      footerTerms: '이용약관',
      footerPrivacy: '개인정보처리방침',
      footerDisclaimer: '본 손금 풀이는 AI 기반 전통 해석 참고용 콘텐츠이며, 의학적·과학적 진단이 아닙니다.',
      footerPrivacyNote: '손금 사진은 분석 직후 바로 삭제 · 저장하지 않아요',
      footerContact: '문의 help.bbstudio@gmail.com',
      footerCopy: '© 2026 별별손금 (songeum.bbsaju.com)',
      /* capture */
      palmEyebrow: '✋ 내 손금 정밀 풀이',
      palmCaptureH: '손바닥을 안내선에 맞춰 주세요',
      palmCaptureSub: '손금 선이 잘 보이게 손을 펴 주세요',
      priceLabel: '⭐ 별 1개 · 990원',
      priceNote: '출시 전 무료 미리보기 · 정식 오픈 시 결제',
      priceAria: '내 손금 정밀 풀이 요금 안내 보기',
      payTitle: '⭐ 내 손금 정밀 풀이 · 결제 예정 안내',
      payHeroPrice: '⭐ 별 1개 <small>(990원)</small>',
      payHeroText: '정식 오픈 시 ⭐ 별 1개(990원)로 내 손금 정밀 풀이가 열려요.',
      payDraftNote: '지금은 출시 전 <strong>무료 미리보기</strong>라 실제 결제 없이 그대로 체험할 수 있어요.',
      payItems: ['생명선·재물선·두뇌선·감정선 4선 정밀 풀이', '손금 사진은 분석 직후 바로 사라져요', '별별사주·별별타로와 같은 ⭐ 별 지갑을 함께 써요'],
      paySmall: '정식 오픈 시 ⭐ 별은 1개 990원 · 10+1개 9,900원이에요. 4선 심층 분석은 선별 각 별 1개(990원), 전체 묶음은 별 2개(1,900원)예요. · 유효기간 1년',
      payContinue: '무료 미리보기로 계속 보기',
      resPriceChip: '⭐ 별 1개 (990원) · 무료 미리보기',
      handLabel: '어느 손을 볼까요?',
      leftHand: '왼손',
      leftHandSub: '타고난 기질',
      rightHand: '오른손',
      rightHandSub: '현재·미래',
      privacyBadge: '손금 사진은 서버에 저장하지 않고 분석 직후 바로 사라져요',
      previewOnlyChip: '내 기기에서만 미리 보기',
      photoPreviewAlt: '선택한 사진 미리보기 (서버 전송 없음)',
      takePhoto: '사진 찍기',
      pickPhoto: '앨범에서 고르기',
      analyzeThisPhoto: '이 사진으로 풀이 보기',
      clearPhoto: '사진 바로 지우기',
      demoBtn: '사진 없이 예시로 체험하기',
      demoBtnSub: '예시 손금으로 바로 결과 보기',
      protoNote: '지금은 출시 전 <strong>무료 미리보기</strong>라 예시 손금 풀이로 보여드려요 · 정식 오픈 시 Gemini Vision AI가 손금 사진을 읽어요',
      privacyStrip: '손금 사진은 분석 후 바로 삭제 · 핸드폰 안에서만 미리 보기 · 출시 전 무료 미리보기 단계에서는 서버로 보내지 않아요 · 페이지를 나가면 사진은 즉시 삭제',
      palmTips: ['손바닥을 펴고 손가락 끝까지 사각 안에 맞춰요.', '밝은 곳에서 그늘지지 않게 찍어요.', '손금 선이 선명하게 보이면 가장 좋아요.'],
      guidePalm: { heart: '감정선', head: '두뇌선', life: '생명선', wealth: '재물선' },
      toastNotImage: '사진 파일(jpg·png)을 골라 주세요',
      anPalmTitle: '손금 선을 따라 읽고 있어요…',
      anPhotoSub: '사진은 분석이 끝나면 바로 사라져요',
      anDemoSub: '사진 없이 예시 손금으로 읽는 중이에요',
      /* result */
      scoreSmall: '종합',
      scoreUnit: '점',
      palmBreakTitle: '네 갈래 손금',
      scoreHint: '100점 만점',
      resCompatBars: '세 가지 케미',
      demoChip: '출시 전 무료 미리보기',
      resultDemoNote: '✨ 지금은 <strong>출시 전 무료 미리보기</strong>라 예시 손금 풀이로 보여드려요 · 정식 오픈 시 Gemini Vision AI가 실제 사진을 분석해요',
      saveCard: '결과 카드 저장',
      saveArchive: '보관함에 저장',
      savedArchive: '보관함에 저장됨',
      yearGo: '{emoji} {yearShort} 운',
      deepArcBadge: '심층 · {name}',
      deepArcBundle: '4선 전체 심층',
      deepArcNote: '보관함에 저장한 심층 풀이를 다시 열었어요 · 사진은 저장하지 않아요',
      deepArcNames: { life: '생명선', money: '재물선', head: '두뇌선', heart: '감정선' },
      deepQuickTitle: "4선 심층 바로가기", deepQuickSub: "보고 싶은 선을 바로 열어요", deepQuickBadge: "⭐ 별 1개 · 990원", deepQuickNames: {life:"생명선", money:"재물선", head:"두뇌선", heart:"감정선"},
      goDeep: '4선 심층 분석',
      goDeepSub: '선별 별 1개 · 990원부터',
      retakePalm: '다른 손 다시 보기',
      retakeOtherRight: '오른손도 보기', retakeOtherLeft: '왼손도 보기',
      disclaimer: '본 손금 풀이는 AI 기반 전통 해석 참고용 콘텐츠이며, 의학적·과학적 진단이 아닙니다.',
      toastArchived: '보관함에 저장했어요 · 사진은 저장하지 않았어요',
      toastCardSaved: '결과 카드를 저장했어요',
      toastCardReady: '결과 카드를 만들었어요',
      /* share sheet */
      shareSheetTitle: '📸 결과 카드',
      shareCardNote: '사진은 담지 않고, 오늘의 풀이 결과만 담은 카드예요 (1080×1350 PNG).',
      shareCardSave: '이미지 저장',
      shareCardTip: '저장이 안 되면 이미지를 길게 눌러 사진에 저장해 보세요.',
      cardEmptyTag: '사진 저장 0 · 결과만 담은 카드',
      cardModePalm: '손금 풀이',
      cardLeft: '왼손',
      cardRight: '오른손',
      cardOverall: '종합',
      cardFooterPrivacy: '손금 사진은 분석 후 바로 삭제 · 사진 저장 0',
      cardBrandSub: '별별스튜디오 · 정밀 손금 풀이',
      close: '닫기',
      /* archive */
      archiveHeadTitle: '🗂️ 내 보관함',
      archiveHead: '저장한 풀이',
      archiveSub: '저장한 풀이는 이 기기에만 보관돼요. 사진은 저장하지 않아요.',
      archiveEmpty: '아직 저장한 풀이가 없어요',
      archiveEmptySub: '손금을 본 뒤 보관함에 저장해 보세요.',
      archiveEmptyBtn: '손금 보러 가기',
      archiveOpen: '다시 보기',
      archiveDel: '삭제',
      archiveDeleted: '보관함에서 지웠어요',
      archiveNoPhoto: '사진 없는 풀이',
      archiveCount: function (n) { return '총 ' + n + '개 · 최대 50개'; },
      /* compat */
      compat: {
        eyebrow: '💞 손금 궁합',
        chip: '무료 미리보기',
        heading: '두 사람의 손금으로 보는 케미',
        sub: '한 사람은 먼저 웃고, 한 사람은 한 박자 늦게 웃는 조합',
        priceBadge: '⭐ 별 2개 · 1,900원',
        priceSub: '두 사람 손금 2장 비교 · 정식 오픈 시 결제 · 사진 저장 0',
        slotsTitle: '두 사람 손금 2장',
        slotMe: '내 손금',
        slotMeSub: '먼저 내 손바닥 사진',
        slotOther: '상대 손금',
        slotOtherSub: '궁합 볼 상대의 손바닥 사진',
        slotEmpty: '사진을 올리면 여기에 보여요',
        cam: '촬영',
        album: '앨범',
        remove: '지우기',
        photoAlt: '선택한 손금 사진 미리보기 (서버 전송 없음)',
        previewChip: '내 기기에서만 미리 보기',
        privacyLine: '손금 사진은 핸드폰 안에서만 미리 보기 · 분석이 끝나거나 페이지를 나가면 바로 삭제',
        compare: '두 사람 궁합 비교하기',
        compareSub: '⭐ 별 2개 · 1,900원 · 정식 오픈 시 결제',
        comparedToast: '무료 미리보기로 두 사람 궁합을 풀었어요',
        needBoth: '두 사람 손금 사진을 올리면 비교를 시작해요',
        otherGuide: '상대 손금 사진을 올려 주세요',
        payTitle: '⭐ 손금 궁합 · 결제 예정 안내',
        payHeroPrice: '⭐ 별 2개 <small>(1,900원)</small>',
        payHeroText: '정식 오픈 시 ⭐ 별 2개(1,900원)로 두 사람 손금 궁합이 열려요.',
        payItems: ['내 손금 + 상대 손금 2장 비교', '손금 사진은 핸드폰 안에서만 미리 보기 · 저장 안 해요', '별별사주·별별타로와 같은 ⭐ 별 지갑을 함께 써요'],
        score: 87,
        summary: '손금은 서로 다른 리듬을 갖고 있어요. 한 사람이 챙기면 다른 사람이 편해지는 — 함께할수록 편안해지는 인연이에요.',
        bars: [
        {
          emoji: '💗',
          name: '감정선 케미',
          sub: '애정·표현 방식',
          score: 89,
          me: '마음을 솔직하게 표현하고 먼저 다가가는 편',
          other: '받은 마음을 오래 곱씹고 천천히 답하는 편',
          text: '표현 속도가 조금 달라도 방향은 같아요 — 한 사람이 먼저 열면 다른 사람이 오래 담아 둬요.'
        },
        {
          emoji: '🧠',
          name: '두뇌선 케미',
          sub: '생각·결정 속도',
          score: 86,
          me: '핵심부터 빠르게 정하고 바로 움직이는 결정',
          other: '경우의 수를 꼼꼼히 따져 보고 안전하게 정하는 결정',
          text: '빠른 결단과 신중한 검토가 짝을 이뤄요 — 급할수록 서로의 방식이 서로의 실수를 막아 줘요.'
        },
        {
          emoji: '🌿',
          name: '생명선·생활 리듬',
          sub: '에너지·하루 페이스',
          score: 85,
          me: '아침형에 가깝고 일정을 촘촘히 채우는 에너지',
          other: '저녁에 기운이 오르고 느긋하게 쉬며 채우는 에너지',
          text: '하루의 리듬은 다르지만 쉬는 방식이 비슷해요 — 주말 한 번은 함께 아무것도 안 하기로 정해 보세요.'
        },
        {
          emoji: '💰',
          name: '재물선·경제관',
          sub: '소비·저축 호흡',
          score: 83,
          me: '쓰고 싶은 곳에는 아끼지 않고 먼저 쓰는 편',
          other: '비상금을 챙기고 미래를 위해 차곡차곡 모으는 편',
          text: '쓰는 쪽과 모으는 쪽이 만나 균형을 이뤄요 — 큰 지출 전에만 서로 한 번 확인해 주세요.'
        }
      ],
        goodTitle: '함께하면 좋은 것',
        goodText: '저녁 산책, 여행 계획 세우기, 작은 집안일 나누기',
        cautionTitle: '조심할 것',
        cautionText: '피곤할 때 말이 짧아져요. 한 박자 쉬고 말해요',
        note: '정식 오픈 시 두 사람의 손금 사진으로 풀어드려요. 사진은 저장되지 않아요.',
        btnPalm: '내 손금 먼저 보기',
        btnOther: '다른 손금 보기',
        handHint: '왼손=타고난 기질 · 오른손=현재 흐름',
        insightLabel: '손 조합 인사이트',
        barsTitle: '네 가지 손금 케미',
        combos: {
          RR: {
            score: 87,
            lines: [89, 86, 85, 83],
            title: '현재의 현실 케미',
            text: '둘 다 현재의 흐름을 보는 오른손 — 지금의 생활·감정·목표가 같은 방향이라 데이트, 동거, 결혼처럼 “오늘의 현실”을 함께 그리는 힘이 좋아요.',
            summary: '손금은 서로 다른 리듬을 갖고 있어요. 한 사람이 챙기면 다른 사람이 편해지는 — 함께할수록 편안해지는 인연이에요.'
          },
          LL: {
            score: 88,
            lines: [87, 88, 86, 84],
            title: '타고난 본성 케미',
            text: '둘 다 타고난 기질을 보는 왼손 — 꾸미지 않은 본래의 결이 닮아 있어 오래 볼수록 편안하고, 서로의 어린 시절까지 이해하게 돼요.',
            summary: '뿌리가 닮은 두 사람이에요. 설명하지 않아도 통하는 결이 있어 — 시간이 갈수록 더 편안해지는 인연이에요.'
          },
          LR: {
            score: 91,
            lines: [90, 88, 89, 87],
            title: '타고난 기질 × 현재 흐름, 보완하는 케미',
            text: '내 왼손(타고난 기질)을 상대의 오른손(현재의 흐름)이 이끌어 줘요 — 내가 가진 결을 상대가 지금의 모습으로 끌어내 주는 조합이에요.',
            summary: '내 타고난 결을 상대의 지금이 깨워 주는 조합이에요. 함께 있으면 내 안의 가능성이 현실로 움직여요.'
          },
          RL: {
            score: 90,
            lines: [89, 90, 88, 86],
            title: '현재 흐름 × 타고난 기질, 받쳐 주는 케미',
            text: '내 오른손(현재의 흐름)을 상대의 왼손(타고난 기질)이 받쳐 줘요 — 지금 내가 달리는 속도를 상대의 깊은 본성이 안정시켜 주는 조합이에요.',
            summary: '지금 달리는 내 속도를 상대의 깊은 본성이 잡아 주는 조합이에요. 앞서가도 중심이 흔들리지 않아요.'
          }
        },
        momentsTitle: '✨ 둘이 붙으면 빛나는 순간 TOP 3',
        momentsSub: '일상에서 자주 나오는 장면',
        moments: [
          {
            t: '저녁 8시, 오늘 있었던 일을 나누는 순간',
            d: '한 사람이 떠들면 다른 사람이 고개 끄덕이며 웃어 주는 — 하루의 끝이 포근해지는 조합'
          },
          {
            t: '여행 계획을 짜는 순간',
            d: '큰 그림은 한 사람이, 세부 동선은 다른 사람이 — 척척 맞아떨어지는 역할 분담'
          },
          {
            t: '다툰 뒤 화해하는 순간',
            d: '먼저 손 내미는 쪽과 금방 웃어 주는 쪽이 자연스레 자리 잡아요'
          }
        ],
        frictionTitle: '⚡ 부딪히기 쉬운 순간 & 대처법',
        frictions: [
          {
            t: '피곤할 때 말수가 줄어드는 순간',
            d: '서운함이 생기기 쉬워요',
            fix: '묻기 전에 10분 쉬게 두고 “나중에 이야기해도 돼” 한마디 건네기'
          },
          {
            t: '결정 속도가 다를 때',
            d: '금방 정하는 쪽과 천천히 고르는 쪽이 부딪혀요',
            fix: '“내일 아침까지 생각할 시간 줘”처럼 기한을 정해 두기'
          }
        ],
        fixLabel: '대처법',
        flowTitle: '🗓️ 2027 관계 흐름',
        flow: [
          {
            label: '상반기',
            text: '3~5월, 함께 새로운 계획을 세우기 좋은 때 — 작은 여행이나 공동 목표가 관계를 데워요.'
          },
          {
            label: '하반기',
            text: '9~11월, 서로의 속도를 맞추는 시기 — 말보다 행동으로 마음을 확인하게 돼요.'
          }
        ],
        oneLineTitle: '💬 오늘 바로 건네 볼 한 줄',
        oneLineSub: '그대로 복사해서 보내 보세요',
        oneLineText: '오늘 네가 웃어 주는 얼굴이 제일 좋았어. 내일도 옆에 있어 줘.',
        flipCta: '반대 손으로 궁합 다시 보기',
        flipSub: '지금: {cur} → 다음: {next}'
      },
      /* 2027 */
      y2027: {
        eyebrow: '🐑 2027 정미년 운 흐름',
        heading: '차분히 밀어붙이면 결실이 보이는 한 해',
        score: 82,
        summary: '손금의 꾸준함과 차분한 회복 탄력이 {year}년에 잘 어울리는 흐름이에요. 서두르는 봄보다 가을에 빛이 나요.',
        seasons: [
          { name: '봄', score: 84, text: '씨앗을 심는 때 — 배움과 시작에 좋아요' },
          { name: '여름', score: 76, text: '속도보다 체력 — 컨디션 관리가 우선이에요' },
          { name: '가을', score: 88, text: '수확과 인연 — 미뤄 둔 일이 결실로 이어져요' },
          { name: '겨울', score: 80, text: '정리하고 내실 — 새 계획은 차분히 준비해요' }
        ],
        strengthsTitle: '올해의 강점',
        strengths: [
          '꾸준함이 무기예요 — 손금 두뇌선이 곧게 뻗어 있어요',
          '사람이 따라오는 편안한 힘 — 감정선이 부드럽게 이어져 있어요',
          '새는 돈을 잡아요 — 재물선이 안정적이어요'
        ],
        cautionsTitle: '올해의 주의점',
        cautions: [
          '참다가 한 번에 터지는 말투 — 작은 마음도 바로 말로 꺼내요',
          '가을철 일정 과부하 — 한 달에 하루는 비워 두세요'
        ],
        note: '출시 전 무료 미리보기 · 정식 오픈 시 내 손금으로 맞춤 분석해요',
        seasonHead: '계절별 흐름',
        btnPalm: '내 손금 보기',
        gate: {
          badge: '{emoji} {year} {stem}{branch}년 운 흐름',
          headline: '내 손금을 먼저 봐야 1년 운이 딱 맞아요',
          explain: '내 손금 4선(생명선·재물선·두뇌선·감정선)에 {yearShort}({elPair}) 기운을 겹쳐 12개월 흐름을 읽어 드려요.',
          step1: '① 내 손금 보기',
          step2: '② {year} 12개월 매칭',
          star: '(⭐ 별 1개)',
          cta: '✋ 내 손금 먼저 보기',
          sample: '👀 무료 미리보기',
          note: '정식 오픈 시 내 손금 사진으로 12개월을 맞춤 분석해요 · 지금은 무료 미리보기로 미리 볼 수 있어요',
          matchedPill: '✅ 내 손금({hand} · {score}{unit}) 기준 매칭',
          matchedNote: '지금은 무료 미리보기 문구에 내 손금({hand} · {score}{unit}) 기준을 매칭했어요 · 정식 오픈 시 Gemini Vision AI가 실제 손금을 분석해요'
        },
        monthFlow: {
          "title": "📅 {year} 12개월별 운 흐름",
          "hint": "{yearShort} · {elPair}",
          "lead": "내 손금 4선 위로 {yearLabel}의 {A}·{B} 기운이 12달 동안 어떻게 흐르는지 한 달씩 풀어 봤어요. 달마다 키워드와 점수, 꼭 챙길 포인트를 함께 담았어요.",
          "bestLabel": "✨ 최고의 달 TOP 2",
          "careLabel": "⚠️ 조심할 달",
          "chartTitle": "12개월 기운 한눈에",
          "chartAria": "{year}년 1월부터 12월까지 운 점수 막대 그래프",
          "legendPeak": "최고",
          "legendCare": "주의",
          "pointLabel": "포인트",
          "warnLabel": "주의",
          "months": [
            {
              "m": 1,
              "label": "1월",
              "emoji": "❄️",
              "kw": "정비와 귀환",
              "score": 79,
              "kind": "point",
              "text": "{A}의 기운이 두뇌선을 깨워 새해 계획을 또렷하게 잡아 줘요. {B}의 기운은 흐트러진 생활 리듬을 천천히 제자리로 돌려놓아요.",
              "tip": "올해 목표는 크게 벌리지 말고 세 가지만 적어 보세요."
            },
            {
              "m": 2,
              "label": "2월",
              "emoji": "🌙",
              "kw": "설렘 속 정돈",
              "score": 81,
              "kind": "point",
              "text": "{A}의 기운이 감정선을 부드럽게 데우고, {B}의 기운이 가족과의 자리를 편안하게 잡아 줘요. 오래 연락 못 한 사람에게 안부를 건네기 좋은 달이에요.",
              "tip": "명절 일정은 반만 채우고 남는 시간은 체력 충전에 쓰세요."
            },
            {
              "m": 3,
              "label": "3월",
              "emoji": "🌱",
              "kw": "새싹과 출발",
              "score": 85,
              "kind": "point",
              "text": "{A}의 기운이 새로운 시작을 밀어 주고, {B}의 기운이 발밑을 단단히 받쳐 줘요. 배움이나 자격 공부를 시작하기에 가장 좋은 달이에요.",
              "tip": "배움에 쓸 작은 예산을 먼저 정해 두면 오래 이어져요."
            },
            {
              "m": 4,
              "label": "4월",
              "emoji": "🌸",
              "kw": "꽃피는 실행",
              "score": 86,
              "kind": "point",
              "text": "{A}의 기운이 두뇌선을 곧게 밝혀 결단을 앞당겨요. 봄에 세운 계획을 실제 행동으로 옮기면 진도가 쑥 나가는 달이에요.",
              "tip": "미뤄 둔 연락이나 제안 하나는 이 달 안에 꼭 끝내세요."
            },
            {
              "m": 5,
              "label": "5월",
              "emoji": "🌿",
              "kw": "속도 조절",
              "score": 80,
              "kind": "warn",
              "text": "{A}의 기운이 세지는 달이라 의욕이 앞서지만 체력이 따라오지 않기 쉬워요. 생명선이 보내는 피로·수면 신호를 먼저 살펴요.",
              "tip": "일정 사이사이에 10분이라도 쉬는 칸을 비워 두세요."
            },
            {
              "m": 6,
              "label": "6월",
              "emoji": "🌧️",
              "kw": "마음의 장마",
              "score": 75,
              "kind": "warn",
              "text": "{A}의 기운과 {B}의 기운이 부딪혀 마음이 급해지기 쉬운 달이에요. 감정선이 예민해질 수 있으니 말은 한 박자 쉬고 꺼내요.",
              "tip": "수면 시간을 30분 앞당겨 체력부터 지켜 주세요."
            },
            {
              "m": 7,
              "label": "7월",
              "emoji": "🌊",
              "kw": "물 위의 재정비",
              "score": 78,
              "kind": "point",
              "text": "{B}의 기운이 무거워져 몸과 마음이 느려지기 쉬워요. 재물선이 안정적인 만큼 새 지출보다 고정 지출 점검에 집중해요.",
              "tip": "휴가와 큰 지출은 미리 상한선을 정해 두세요."
            },
            {
              "m": 8,
              "label": "8월",
              "emoji": "🌡️",
              "kw": "더위 속 감속",
              "score": 74,
              "kind": "warn",
              "text": "{A}의 기운이 가장 뜨거워지는 달이에요. 서두르면 실수와 지침이 함께 올 수 있으니 두뇌선의 꾸준함으로 속도를 낮춰요.",
              "tip": "중요한 계약·결정은 한 번 더 확인하고, 새 일은 9월로 미뤄요."
            },
            {
              "m": 9,
              "label": "9월",
              "emoji": "🍂",
              "kw": "수확의 문",
              "score": 88,
              "kind": "point",
              "text": "서늘해진 기운이 {A}의 열기를 실속으로 바꿔 줘요. 봄부터 준비한 일이 결실로 보이고, 재물선이 새 제안을 불러오는 달이에요.",
              "tip": "준비해 둔 제안서 한 장을 이 달에 꺼내 보세요."
            },
            {
              "m": 10,
              "label": "10월",
              "emoji": "🌕",
              "kw": "최고의 결실",
              "score": 90,
              "kind": "point",
              "text": "{A}의 기운이 재물선과 두뇌선을 함께 밝히는 한 해 최고의 달이에요. 미뤄 둔 일을 끝내고 새 기회를 잡기에 가장 좋아요.",
              "tip": "고마운 사람에게 감사를 전하고, 새 거래·제안에 적극적으로 나서세요."
            },
            {
              "m": 11,
              "label": "11월",
              "emoji": "🍁",
              "kw": "따뜻한 마무리",
              "score": 86,
              "kind": "point",
              "text": "{B}의 기운이 한 해 동안 쌓은 것을 단단히 묶어 줘요. 감정선이 부드러워져 가족·가까운 인연과 시간을 보내기 좋은 달이에요.",
              "tip": "연말 일정이 몰리기 전에 하루는 꼭 비워 두세요."
            },
            {
              "m": 12,
              "label": "12월",
              "emoji": "🕯️",
              "kw": "정리와 준비",
              "score": 80,
              "kind": "point",
              "text": "{A}의 기운이 잦아들며 차분히 한 해를 돌아보는 시기예요. 해낸 것과 배운 것을 정리하면 내년의 밑그림이 또렷해져요.",
              "tip": "내년 계획은 세 가지만 추려 가볍게 시작하세요."
            }
          ]
        }
      },
      /* sheets */
      ganji: {
        stems: ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'],
        branches: ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'],
        animals: ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'],
        animalsHan: ['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'],
        elems: { wood: '나무(木)', fire: '불(火)', earth: '흙(土)', metal: '쇠(金)', water: '물(水)' },
        yearLabel: '{year} {stem}{branch}년({stemHan}{branchHan}年)',
        yearShort: '{year} {stem}{branch}년',
        tileTitle: '{year} {stem}{branch}년\n운 흐름',
        tileDesc: '내 손금 × {yearShort}<span class="nb">({elPair})</span>',
        eyebrow: '{emoji} {yearLabel} 운 흐름',
        zodiac: '{emoji} {animal}({animalHan})의 해',
        groundTitle: '내 손금 × {yearShort}({elPair}) 운 흐름',
        groundIntro: '내 손금 4선(생명선·재물선·두뇌선·감정선)은 타고난 지도예요. 해마다 바뀌는 천간·지지의 기운이 이 선들 위로 흐르며 그해의 운을 만들어요. {yearLabel}은 {A}의 기운과 {B}의 기운이 함께하는 해예요.',
        groundLines: [
          { k: 'life', tag: '생명선', sub: '체력·생활 리듬', text: '{A}의 기운이 활기를 북돋고, {B}의 기운이 생활 리듬을 단단히 잡아 줘요.' },
          { k: 'wealth', tag: '재물선', sub: '실속·재물 감각', text: '{A}의 기운이 새 수입의 문을 열고, {B}의 기운이 모은 돈을 지켜 줘요.' },
          { k: 'head', tag: '두뇌선', sub: '집중·분석력', text: '{A}의 기운이 결단을 앞당기고, {B}의 기운이 실수를 줄여 줘요.' },
          { k: 'heart', tag: '감정선', sub: '공감·인연', text: '{A}의 기운이 마음 표현을 열고, {B}의 기운이 인연을 편안히 이어 줘요.' }
        ],
        groundNote: '전통 사주·수상학의 천간·지지 기운을 손금 4선에 겹쳐 읽은 참고 콘텐츠예요.'
      },
      sheetLoginTitle: '로그인',
      sheetLoginBody: '<div class="sheet-hero"><span class="sheet-emoji">✨</span><h3>정식 오픈 시 연결 예정이에요</h3><p>별별사주·별별타로와 같은 <strong>별별 계정</strong> 하나로 로그인할 수 있어요. 지금은 출시 전 무료 미리보기라 로그인 없이도 모든 메뉴를 눌러볼 수 있어요.</p></div><div class="auth-chips"><span>G Google</span><span>💬 카카오</span><span>✉️ 이메일</span></div><p class="sheet-small">정식 오픈 시 Supabase 인증으로 연결되고, ⭐ 별 지갑도 세 앱이 함께 써요.</p>',
      sheetTermsTitle: '이용약관',
      sheetTermsBody: '<p class="legal-updated">시행일: 2026년 12월 27일</p><p>본 약관은 <strong>별별스튜디오</strong>(이하 \'회사\')가 운영하는 별별손금(이하 \'서비스\', <a href="https://songeum.bbsaju.com" target="_blank" rel="noopener">https://songeum.bbsaju.com</a>)의 이용 조건·절차와 회사·이용자 간의 권리·의무·책임을 정합니다. 별별손금은 별별사주·별별타로와 같은 로그인 계정과 ⭐ 별 지갑을 공유하며, 본 약관은 별별손금 서비스에 적용됩니다.</p><h3>1. 목적 및 정의</h3><p>본 약관은 서비스의 이용과 관련하여 회사와 이용자의 권리·의무 및 책임 사항을 규정함을 목적으로 합니다. <strong>이용자</strong>: 본 약관에 따라 서비스를 이용하는 사람. <strong>계정</strong>: 이메일·Google·카카오 간편 로그인으로 생성되어 별별 패밀리 서비스에 공용되는 식별 정보. <strong>⭐ 별</strong>: 유료 충전 또는 서비스가 정한 방법(친구 초대 등)으로 무상 지급되어 유료 풀이에 사용하는 재화. <strong>유료 콘텐츠</strong>: ⭐ 별을 사용해 열람하는 손금 정밀 풀이·4선 심층 분석·손금 궁합·운 흐름 풀이 등 디지털 콘텐츠.</p><h3>2. 약관의 효력 및 변경</h3><p>본 약관은 서비스 화면에 게시함으로써 효력이 발생합니다. 회사는 관련 법령을 위반하지 않는 범위에서 약관을 개정할 수 있으며, 시행일 7일 전(이용자에게 불리하거나 중대한 변경은 30일 전)부터 이 페이지에 공지합니다. 변경에 동의하지 않으면 이용을 중단하고 회원 탈퇴를 요청할 수 있습니다.</p><h3>3. 서비스의 내용</h3><p>별별손금은 손금(손바닥) 사진 한 장으로 보는 AI 기반 정밀 손금 풀이 서비스로, 오늘의 손금 기운(무료), 내 손금 정밀 풀이(4선), 4선 심층 분석, 손금 궁합(두 사람 손금 비교), 새해 운 흐름 풀이, 보관함(내 기기에 풀이 글자 저장, 최대 50건), 결과 카드(1080×1350 PNG) 저장·공유, 아침 손금 알림 설정 등으로 구성됩니다. 서비스는 한국어·English·日本語·繁體中文으로 제공됩니다. 회사는 서비스의 내용·기능·요금을 변경하거나 추가·중단할 수 있습니다.</p><h3>4. AI 기반 콘텐츠 고지 및 면책</h3><p>모든 손금 풀이는 인적 상담이 아닌 <strong>AI 기반(Google Gemini Vision API 등)·전통 수상학 해석·알고리즘으로 자동 생성되는 오락·자기 성찰·참고용 콘텐츠</strong>입니다. 사람이 개별 검수하지 않으며 정확성·완전성을 보장하지 않습니다. <strong>의학적·건강상 진단이나 치료·처방, 심리 상담, 법률·투자·재무·세무 조언이 아니며</strong> 비의료·비투자·비법률 목적의 참고 콘텐츠입니다. 의료·법률·투자·재무 등 전문적 판단이 필요한 중대한 결정의 근거로 사용할 수 없으며, 중요한 결정은 반드시 관련 전문가와 상담하시기 바랍니다. 회사는 이용자가 풀이를 신뢰하여 내린 결정이나 그에 따른 손해에 대해 고의 또는 중대한 과실이 없는 한 책임을 지지 않습니다. 다만 회사의 귀책사유로 인한 손해는 관련 법령에 따라 책임을 부담합니다.</p><h3>5. 현재 제공 상태 (무료 미리보기)</h3><p>정식 출시 전 <strong>무료 미리보기</strong> 상태로, 현재 어떠한 결제도 청구되지 않습니다. 화면에 표시된 유료 상품(⭐ 별 1개 990원·⭐ 별 2개 1,900원·10+1개 9,900원 등)의 가격과 결제 연동은 정식 출시 시 적용되며, 유료 결제 도입 시점부터 아래 청약철회·환불 조항이 적용됩니다. 현재는 예시 손금 풀이로 서비스를 무료로 체험할 수 있습니다.</p><h3>6. 회원 가입·계정 관리</h3><p>정식 오픈 시 이메일·Google·카카오 간편 로그인으로 가입할 수 있으며, 만 14세 미만 아동은 법정대리인의 동의 없이 가입할 수 없습니다. 이용자는 계정을 안전하게 관리할 책임이 있고, 타인에게 양도·대여하거나 부정하게 사용할 수 없습니다. 계정 관리 소홀로 발생한 손실에 대한 책임은 이용자 본인에게 있습니다.</p><h3>7. ⭐ 별의 충전·사용</h3><p>⭐ 별은 별별사주·별별타로·별별손금에서 함께 사용할 수 있습니다. 유료 ⭐ 별의 가격·구성(예: ⭐ 별 1개 990원, ⭐ 별 2개 1,900원, 10+1개 9,900원)은 결제 화면 표시를 따릅니다. 무상 지급 ⭐ 별(이벤트·친구 초대 보너스 등, 초대한 쪽 하루 최대 5명)은 환불 대상이 아니며, 환불 시 무상 지급분부터 우선 차감될 수 있습니다. ⭐ 별의 유효기간은 결제·지급일로부터 1년입니다(유료·무상 동일). 회원 탈퇴 시 미사용 유료 ⭐ 별은 환불 규정에 따라 처리됩니다.</p><h3>8. 청약철회 및 환불 (전자상거래법 제17조 기준)</h3><p><strong>① 미사용 유료 ⭐ 별</strong>: 구매 후 사용하지 않은 유료 ⭐ 별은 <strong>구매일로부터 7일 이내</strong> 전액 청약철회(환불)할 수 있습니다. 일부 사용 시에는 사용한 ⭐ 별을 제외한 <strong>잔여분을 결제 금액에 비례하여 환불</strong>합니다(예: 9,900원에 11개 구매 후 3개 사용 → 잔여 8개분 7,200원 환불).<br /><strong>② 이미 열람·제공이 개시된 디지털 콘텐츠</strong>: 손금 정밀 풀이·4선 심층 분석·손금 궁합 등 분석 결과의 제공(열람)이 개시된 후에는 원칙적으로 청약철회가 제한됩니다. 회사는 결제 전에 이 사실을 안내하고 동의를 받습니다. 시스템 오류 등 회사의 귀책사유로 정상 열람이 불가능한 경우 ⭐ 별 전액 복구 또는 결제 금액 100% 환불합니다. 풀이 시작 전이거나 생성 실패 시 ⭐ 별이 차감되지 않거나 전액 복구됩니다.<br /><strong>③ 요청 방법</strong>: <a href="mailto:help.bbstudio@gmail.com">help.bbstudio@gmail.com</a> 또는 <a href="mailto:bbsaju.help@gmail.com">bbsaju.help@gmail.com</a>으로 구매 일시·결제 수단·사유를 보내 주세요. 영업일 기준 지체 없이 처리하며, 카드사·PG 사정에 따라 실제 반영 기간은 달라질 수 있습니다.</p><h3>9. 손금 사진의 처리 및 입력 규칙</h3><p>손금(손바닥) 사진은 풀이 목적으로만 사용하며 <strong>분석이 끝나는 직후 바로 삭제</strong>하고 서버에 저장하지 않습니다(자세한 사항은 개인정보처리방침 참고). 이용자는 <strong>본인 또는 적법한 동의를 받은 사람의 손금 사진</strong>만 올려야 하며, <strong>타인의 사진·초상권·저작권을 침해하거나</strong> 얼굴·신분증·민감한 개인정보가 담긴 사진은 올릴 수 없습니다. 손금 궁합을 위해 상대방의 손금 사진을 올리는 경우에도 상대방의 동의를 받아야 하며, 입력한 사진에 대한 권리와 책임은 이용자 본인에게 있습니다. 회사는 권리 침해나 부적절한 사진으로 판단되는 경우 분석을 거부하거나 결과 제공을 제한할 수 있습니다. 결과 카드와 보관함에는 사진이 저장되지 않습니다.</p><h3>10. 금지행위</h3><p>이용자는 다음 행위를 하여서는 안 됩니다. ① 타인의 정보·사진을 도용하거나 권리를 침해하는 행위, ② 반복·중복 가입, 타인 명의 사용, 허위·자기 초대, 자동화 프로그램을 통한 초대 코드 입력 등 부정한 방법으로 ⭐ 별을 적립·사용하는 행위, ③ 서비스 운영을 방해하거나 비정상적으로 접근·이용하는 행위, ④ 서비스의 소프트웨어·콘텐츠를 무단으로 복제·배포·수정·리버스 엔지니어링·자동 수집(크롤링)하거나 상업적으로 이용하는 행위, ⑤ 불법·음란·폭력·차별·명예훼손 목적의 사진이나 정보를 업로드하는 행위, ⑥ 관계 법령 또는 공공질서·미풍양속에 위반하는 행위. 위반 시 회사는 사전 통지 후(긴급한 경우 사후 통지) 이용 제한, 부정 적립 ⭐ 별 회수, 이용 계약 해지 조치를 할 수 있으며, 필요한 경우 민·형사상 법적 조치를 취할 수 있습니다.</p><h3>11. 청소년 보호</h3><p>별별손금의 콘텐츠는 남녀노소 누구나 이용할 수 있는 건전한 참고 콘텐츠입니다. 만 14세 미만 아동은 법정대리인의 동의 없이 회원으로 가입할 수 없으며, 만 19세 미만 청소년은 풀이 결과를 중요한 결정의 근거로 삼기 전에 보호자와 상의해 주시기 바랍니다.</p><h3>12. 지식재산권 및 무단 복제 금지</h3><p>서비스의 디자인·일러스트·로고·상표·손바닥 다이어그램·손금 해설·풀이 문장·결과 카드·소프트웨어 등 일체의 지식재산권은 회사 또는 정당한 권리자에게 있습니다. 개인적·비상업적 목적 외에는 회사의 사전 서면 동의 없이 복제·배포·수정·2차적 저작물 작성·자동 수집(크롤링)·상업적 이용·제3자 제공을 할 수 없으며, 위반 시 이용 제한 및 민·형사상 법적 조치를 취할 수 있습니다. 이용자가 개인적으로 저장한 결과 카드는 개인적 용도로만 사용할 수 있습니다.</p><h3>13. 서비스 변경·중단 및 책임 제한</h3><p>회사는 서비스의 내용·기능·요금을 변경하거나 서비스 제공을 중단할 수 있으며, 가능한 한 사전에 공지합니다. 천재지변·시스템 점검·통신 장애·외부 AI 서비스(Google Gemini 등)의 장애 등 회사의 통제를 벗어난 사유로 서비스가 중단될 수 있습니다. 회사는 고의 또는 중대한 과실이 없는 한 서비스 이용으로 발생한 손해에 책임을 지지 않으며, 회사의 귀책사유로 인한 손해는 관련 법령에 따라 책임을 부담합니다. 소비자 분쟁 해결 기준(공정거래위원회 고시)에 따릅니다.</p><h3>14. 분쟁 해결 및 준거법</h3><p>본 약관은 대한민국 법률에 따라 해석·적용됩니다. 서비스 이용과 관련하여 분쟁이 발생한 경우 회사와 이용자는 성실히 협의하며, 협의가 되지 않으면 관련 법령에 따른 관할 법원에 제소할 수 있습니다. 이용자는 소비자기본법에 따른 소비자 분쟁 조정(소비자분쟁조정위원회 등)을 신청할 수 있습니다.</p><h3>15. 사업자 정보 및 고객센터</h3><p>상호: <strong>별별스튜디오</strong> · 대표자: 박희경 · 서비스명: 별별손금(songeum.bbsaju.com) · 사업자등록번호: 882-25-02271 · 주소: 인천광역시 연수구 앵고개로 262, 801호/802호(동춘동, 동경프라자) · 통신판매업신고번호: 발급 후 기재 예정 · 고객센터: <a href="tel:010-8082-9466">010-8082-9466</a> · <a href="mailto:help.bbstudio@gmail.com">help.bbstudio@gmail.com</a> / <a href="mailto:bbsaju.help@gmail.com">bbsaju.help@gmail.com</a>. 통신판매업신고 완료 후 즉시 본 페이지에 반영됩니다.</p>',
      sheetPrivacyTitle: '개인정보처리방침',
      sheetPrivacyBody: '<div class="policy-highlight"><span>🔒</span><div><strong>손금 사진은 분석 후 바로 삭제</strong><p>손금 사진은 서버에 저장하지 않습니다. 분석이 끝나는 순간 바로 사라져요. 결과 카드와 보관함에도 사진은 담기지 않아요.</p></div></div><p class="legal-updated">최종 업데이트: 2026년 12월 27일</p><p>별별손금(이하 \'서비스\', <a href="https://songeum.bbsaju.com" target="_blank" rel="noopener">https://songeum.bbsaju.com</a>)는 <strong>별별스튜디오</strong>가 운영하며, 별별사주·별별타로와 같은 로그인 계정과 ⭐ 별 지갑을 공유합니다. 개인정보는 아래와 같이 처리됩니다.</p><h3>1. 수집하는 정보 및 손금 사진 처리</h3><p><strong>손금 사진(이용자가 직접 촬영·선택한 경우)</strong>: AI 손금 풀이에만 사용하고 <strong>분석 직후 바로 삭제</strong>합니다. 서버·데이터베이스·보관함·결과 카드에 저장하지 않으며, 현재 출시 전 무료 미리보기 단계에서는 브라우저 메모리 안에서만 미리 보여요.<br /><strong>회원 가입·로그인(정식 오픈 시)</strong>: 이메일, 소셜 계정 식별자(UID), 닉네임, 프로필 사진(제공 시), 접속 기록(IP·기기·브라우저·접속 일시).<br /><strong>⭐ 별·초대·보관함(정식 오픈 시)</strong>: ⭐ 별 보유·적립·사용 내역, 초대 코드·관계, 보관함 저장 내역.<br /><strong>손금 궁합</strong>: 내 손금·상대 손금 사진(각각 분석 직후 즉시 삭제, 저장 안 함), 손 선택(왼손·오른손)과 비교 결과.<br /><strong>웹 푸시 알림(알림을 켤 때만)</strong>: 브라우저 푸시 구독 엔드포인트 주소, 알림 암호화 키(p256dh·auth), 시간대, 희망 알림 시각, 언어, 기기·브라우저 정보(User-Agent), 알림 켜기·끄기 및 발송 기록.<br /><strong>유료 결제 도입 시(PG 연동 후)</strong>: 구매 상품·금액, 결제·환불 내역(결제대행사 처리 정보).<br /><strong>문의</strong>: 이메일, 문의 내용.</p><p>현재는 정식 출시 전 무료 미리보기로 유료 결제가 없습니다. 보관함·화면 설정·알림 설정은 <strong>브라우저(localStorage)에만 저장</strong>됩니다(보관함은 풀이 글자만 최대 50건, 사진 0장). 정식 오픈 후 로그인·⭐ 별 정보와 웹 푸시 구독 정보는 Supabase에 저장되며, AI 손금 풀이 이용 시 손금 사진은 아래 4항과 같이 Google Gemini Vision API로 전송되어 분석 직후 파기됩니다.</p><h3>2. 개인정보의 수집·이용 목적</h3><p>AI 손금 풀이 결과 생성 및 화면 표시, 손금 궁합 비교, 결과 카드·보관함 기능, 로그인 유지·계정 관리, 별별사주·별별타로·별별손금 공용 ⭐ 별 확인·적립·사용, 친구 초대 기능, 아침 손금 알림 발송(알림을 켠 경우), 문의 응대, 부정 이용·초대 어뷰징 방지, 서비스 안정성 및 법령상 의무 이행, 유료 결제 도입 시 결제·환불 처리.</p><h3>3. 보유·이용 기간 및 파기</h3><p><strong>손금 사진</strong>: 분석이 끝나는 직후 즉시 파기하며 서버에 저장하지 않습니다. 이용자가 \'사진 바로 지우기\'를 누르거나 페이지를 나가도 즉시 메모리에서 삭제됩니다.<br /><strong>회원 정보·⭐ 별·초대 기록</strong>: 회원 탈퇴 시 지체 없이 파기합니다. 다만 관계 법령에 따라 계약·청약철회 기록 5년, 대금결제·재화공급 기록 5년, 소비자 불만·분쟁처리 기록 3년(전자상거래법), 웹사이트 접속 기록 3개월(통신비밀보호법)을 보존합니다.<br /><strong>보관함·화면 설정 등 브라우저 저장값</strong>: 화면에서 직접 삭제하거나 브라우저 사이트 데이터를 삭제하면 즉시 지워집니다.<br /><strong>웹 푸시 구독 정보</strong>: 알림을 끄면 발송이 중지(비활성화)되고, 회원 탈퇴 시 해당 계정의 구독 정보가 지체 없이 함께 파기됩니다. 브라우저 사이트 데이터를 지우면 브라우저 구독도 해지됩니다.<br />AI로 전송된 손금 사진은 회사가 별도로 저장하지 않습니다.</p><h3>4. 제3자 제공·처리위탁 및 국외 이전</h3><p>회사는 법령에 근거한 경우를 제외하고 개인정보를 제3자에게 제공하지 않습니다. 서비스 제공을 위해 아래와 같이 처리업무를 위탁하고 국외로 이전합니다(HTTPS 암호화 전송).<br /><strong>Supabase, Inc.</strong> — 로그인 인증, 계정·⭐ 별 DB, 웹 푸시 구독 정보 저장·조회 — 이메일·소셜 식별자·닉네임·프로필 사진·⭐ 별·초대 기록, 웹 푸시 구독 정보(푸시 엔드포인트·암호화 키·시간대·희망 알림 시각·언어·기기 정보) — Supabase 데이터센터 소재 국가(운영 리전), 탈퇴 시까지.<br /><strong>Google LLC (Gemini Vision API)</strong> — 손금 사진 AI 분석 — 손금(손바닥) 사진, 손 선택(왼손·오른손) — 미국 등 Google 데이터센터 소재 국가, 분석 직후 파기·회사 별도 보관 없음.<br /><strong>GitHub, Inc. (GitHub Pages)</strong> — 정적 웹사이트 호스팅 — 접속 IP·기기·브라우저 정보 — 미국 등 GitHub 데이터센터 소재 국가.<br /><strong>Cloudflare, Inc.</strong> — 도메인 DNS·CDN·보안(HTTPS) 전송 — 접속 IP·기기·브라우저 정보 — 미국 등 Cloudflare 데이터센터 소재 국가.<br /><strong>브라우저 푸시 서비스(Google FCM·Apple·Mozilla·Microsoft 등)</strong> — 웹 푸시 알림 전달(알림을 켠 경우) — 푸시 구독 엔드포인트·암호화된 알림 내용 — 각 사업자 인프라 소재 국가, 알림 발송 시점.</p><p>이용자는 국외 이전을 거부할 수 있으나, 이 경우 AI 손금 풀이·손금 궁합 등 사진 분석 기능 이용이 제한될 수 있습니다. 손금 사진을 전송하지 않는 무료 콘텐츠(오늘의 손금 기운 등)는 계속 이용할 수 있습니다. Google·카카오 로그인을 선택하면 해당 사업자가 인증을 수행하고 이메일·식별자·닉네임·프로필 사진을 회사에 제공합니다.</p><h3>5. AI 기반 자동 생성 고지</h3><p>모든 손금 풀이는 인적 상담이 아닌 <strong>AI 기반(Google Gemini Vision API 등)·전통 수상학 해석·알고리즘으로 자동 생성되는 콘텐츠</strong>입니다. 사람이 개별 검수하지 않으며 정확성·완전성을 보장하지 않습니다. 오락·자기 성찰·참고 목적이며 의료·법률·투자·재무 등 중대한 결정의 근거로 사용할 수 없습니다.</p><h3>6. 보관함(localStorage)·쿠키 및 웹 푸시 안내</h3><p><strong>보관함</strong>: 풀이 글자만 이용자의 기기(localStorage)에 최대 50건 저장되며, <strong>사진은 저장되지 않습니다(사진 저장 0장)</strong>. 큰 글씨·언어·오늘의 손금 유형·아침 알림 ON/OFF·시간 설정도 기기 localStorage에 저장되며 언제든 삭제할 수 있습니다.<br /><strong>쿠키·광고</strong>: 방문 통계 분석을 위해 Google 애널리틱스(GA4)를 사용하며, 개인을 식별하는 정보나 입력 데이터는 전송되지 않습니다. 광고 쿠키나 추적 도구는 사용하지 않습니다. Google AdSense 등 제3자 광고를 도입하는 경우 쿠키 사용, 제3자의 처리 방식, 맞춤형 광고 끄기 방법을 본 방침에 미리 안내하고 동의를 받습니다.<br /><strong>웹 푸시</strong>: 현재는 웹 푸시 알림을 발송하지 않으며, 아침 손금 알림 설정은 기기 localStorage에만 저장되어 외부 서버로 전송되지 않습니다. 정식 오픈 후 웹 푸시를 도입하는 경우 구독 정보의 수집 항목, 발송 서비스, 국외 이전 사항을 사전에 안내하고 동의를 받습니다.</p><h3>7. 이용자의 권리 및 삭제 요청 방법</h3><p>이용자는 언제든지 자신의 개인정보를 조회·수정·삭제하거나 처리 정지를 요청할 수 있습니다. 손금 사진은 화면의 \'사진 바로 지우기\' 또는 페이지 이탈 시 즉시 삭제되고, 보관함은 화면의 \'삭제\' 또는 브라우저 사이트 데이터 삭제로 직접 지울 수 있습니다. 회원 탈퇴(계정·개인정보 삭제)나 열람·수정·처리 정지 요청은 <a href="mailto:help.bbstudio@gmail.com">help.bbstudio@gmail.com</a> 또는 <a href="mailto:bbsaju.help@gmail.com">bbsaju.help@gmail.com</a>으로 보내 주시면 본인 확인 후 <strong>영업일 기준 지체 없이</strong> 처리하고 결과를 알려 드립니다. 개인정보 침해 신고·상담은 개인정보침해신고센터(privacy.kisa.or.kr), 분쟁 조정은 개인정보분쟁조정위원회(kopico.go.kr)를 이용할 수 있습니다.</p><h3>8. 만 14세 미만 아동의 개인정보 보호</h3><p>회사는 만 14세 미만 아동의 개인정보를 의도적으로 수집하지 않습니다. 만 14세 미만 아동이 회원으로 가입하려면 법정대리인의 동의가 필요하며, 법정대리인은 아동의 개인정보 열람·정정·삭제·처리 정지를 요청할 수 있습니다. 회사가 아동의 개인정보를 수집한 사실을 알게 된 경우 지체 없이 파기합니다.</p><h3>9. 개인정보의 안전성 확보 조치</h3><p>회사는 관리자 접근 최소화, HTTPS 암호화 전송, Supabase RLS(행 수준 보안) 접근 통제, 정기 보안 점검을 시행합니다. 손금 사진은 서버에 저장하지 않고 분석 직후 메모리에서 즉시 삭제하며, 웹 푸시 구독 정보는 RLS로 본인 행만 접근할 수 있고 회원 탈퇴 시 자동 삭제됩니다. 개인정보 처리 시스템의 접속 기록을 보관·점검하여 위변조·유출을 방지합니다.</p><h3>10. 개인정보 보호책임자 및 고객센터</h3><p>운영: <strong>별별스튜디오</strong> · 대표 및 개인정보 보호책임자: 박희경 · 사업자등록번호: 882-25-02271 · 주소: 인천광역시 연수구 앵고개로 262, 801호/802호(동춘동, 동경프라자) · 고객센터: <a href="tel:010-8082-9466">010-8082-9466</a> · <a href="mailto:help.bbstudio@gmail.com">help.bbstudio@gmail.com</a>, <a href="mailto:bbsaju.help@gmail.com">bbsaju.help@gmail.com</a>. 통신판매업신고번호는 발급 후 본 페이지에 즉시 기재됩니다.</p><h3>11. 시행일 및 변경 고지</h3><p>본 방침은 2026년 12월 27일부터 시행됩니다. 본 방침은 서비스 기능이나 관계 법령 변경에 따라 개정될 수 있으며, 변경 시 이 페이지에 게시합니다. 이용자 권리에 중대한 변경은 시행일 7일 전(중대한 변경은 30일 전)부터 공지합니다.</p>',
      sheetInviteTitle: '별 나눠주기',
      sheetInviteBody: '<div class="sheet-hero"><span class="sheet-emoji">🎁</span><h3>친구에게 별을 나눠주세요</h3><p>친구가 내 링크로 처음 로그인하면 <strong>둘 다 ⭐ 별 1개</strong>를 받아요. 초대한 쪽은 하루 최대 5명까지 받을 수 있어요.</p><div class="invite-daily"><span class="invite-daily-badge">하루 최대 5명</span></div><p class="invite-cond">초대 링크로 신규 첫 로그인 완료 기준 · 매일 자정 초기화 · 누적 제한 없음</p></div><button class="btn primary" type="button" disabled>초대 링크 만들기 (정식 오픈 시)</button><p class="sheet-small">로그인이 열리면 바로 쓸 수 있어요.</p>',
      installHeroTitle: '홈 화면에 앱으로 설치', installNowBtn: '📲 지금 바로 설치하기', installNowNote: '아래 버튼을 누르면 설치 창이 바로 떠요.', toastInstalled: '✅ 홈 화면에 앱으로 설치했어요!', installInAppTitle: '앱 안에서는 바로 설치할 수 없어요', installInAppDesc: '지금 보시는 앱(카카오톡·인스타 등)에서는 홈 화면 추가가 막혀 있어요. 크롬으로 열면 한 번에 설치할 수 있어요.', installOpenChrome: '크롬으로 바로 열기 →', installInAppTip: '버튼을 눌러도 크롬이 안 열리면 오른쪽 위 ‘⋮’ → ‘다른 브라우저로 열기’ → Chrome을 선택해 주세요.', installConfirm: '확인',
      sheetInstallTitle: '📲 홈 화면에 앱으로 설치',
      sheetInstallBody: '',
      sheetOk: '확인',
      deep: {
        eyebrow: '✨ 더 깊이 보는',
        title: '4선 심층 분석',
        sub: '선 하나하나를 더 깊이 — 핵심 요약·시기별 흐름·강점·함정·실전 체크리스트까지',
        moreLabel: '더 깊이 읽기',
        tipsLabel: '오늘부터 해볼 루틴',
        locked: function (n) { return '⭐ 별 ' + n + '개로 전체 심층 풀이가 열려요'; },
        sampleBtn: '체험 열어보기 (무료 미리보기)',
        sampleBtnAll: '4선 전체 체험 열어보기 (무료 미리보기)',
        sampleBtnOpened: '체험 중 · 무료 미리보기',
        sheetFoot: '정식 오픈 시 결제 후 전체가 열려요 · 지금은 출시 전 무료 미리보기예요.',
        bundleName: '4선 전체 심층 묶음',
        bundleDesc: '생명선·재물선·두뇌선·감정선 심층을 한 번에',
        bundleStrike: '따로 보면 3,960원',
        bundleSale: '한 번에 1,900원!',
        bundlePrice: '⭐ 별 2개 · 1,900원',
        bundleSave: '52% 절약 · 4선 전체 한 번에',
        bundleSheetNote: '4선 심층 분석을 따로 보면 별 4개(3,960원), 한 번에 담으면 별 2개(1,900원)예요.',
        hookLabel: '이 손금, 이런 사람에게 딱 나와요',
        previewLabel: '손금에서 읽은 것',
        flowLabel: '시기별 흐름',
        strengthsLabel: '내 손금만의 강점 TOP 3',
        trapsLabel: '주의해야 할 함정 패턴 2가지',
        trapsSub: '딱 이때 흔들리기 쉬워요!',
        checklistLabel: '바로 써먹는 실전 체크리스트 3가지',
        checklistSub: '오늘부터 해볼 루틴 · 하나씩 체크해 보세요',
        nextLabel: '다음 선 궁금하지 않으세요?',
        nextBtn: function (name) { return name + ' 보기'; },
        nextBundleLabel: '4선 전체 묶음 보기'
      },
      daily: {
        eyebrow: '✨ 오늘의 손금 기운',
        title: '오늘의 손금 기운',
        sub: '월·화·수·목·금·토·일 × 손바닥 7대 행성 언덕 · 무료',
        free: '무료',
        kwLabel: '오늘의 기운 키워드',
        luckLabel: '행운 행동',
        cautionLabel: '오늘의 주의',
        colorLabel: '추천 색상',
        ctaLead: '내 손의 {mount}는 어떨까?',
        ctaBtn: '⭐ 별 1개 정밀 손금 보기',
        notify: {
          title: '아침 손금 알림',
          subOff: '매일 {time} · 오늘의 손금을 무료로 보내 드려요',
          subOn: '매일 {time}에 도착해요 · 정식 오픈 시 실제 발송',
          stateOn: '켜짐',
          stateOff: '꺼짐',
          timeLabel: '알림 시간',
          switchAria: '아침 손금 알림 켜기·끄기',
          toastOn: '아침 손금 알림이 켜졌어요 · 정식 오픈 시 실제 발송',
          toastOff: '아침 손금 알림을 껐어요',
          toastTime: '⏰ 알림 시간을 {time}로 설정했어요',
          hours: { '07:00': '오전 7:00', '08:00': '오전 8:00', '09:00': '오전 9:00', '10:00': '오전 10:00', '12:00': '낮 12:00', '18:00': '오후 6:00', '20:00': '오후 8:00', '21:00': '오후 9:00' }
        },

        typeHead: "내 손금 유형",
        typeSub: "손금은 고정된 지도, 오늘의 기운은 요일 행성 언덕과 주별 흐름에 따라 달라져요. 내 손금 유형을 고르면 오늘의 한 줄이 바로 바뀌어요.",
        typeLineLabel: "오늘의 한 줄",
        typeToast: "내 손금 유형을 저장했어요",
        types: [ {id:"life",emoji:"🌿",name:"생명선 진한 형",desc:"체력·생활 에너지"}, {id:"wealth",emoji:"🪙",name:"재물선 곧은 형",desc:"실속·재물 감각"}, {id:"head",emoji:"🧭",name:"두뇌선 직선 형",desc:"집중·분석력"}, {id:"heart",emoji:"💗",name:"감정선 부드러운 형",desc:"공감·인연"} ],
        typeLines: { life:"생명선이 진한 당신, 오늘은 ‘{kw}’ 기운이에요. 무리하기보다 물 한 잔과 10분 산책으로 체력을 채우면 하루가 잘 굴러가요.", wealth:"재물선이 곧은 당신, 오늘은 ‘{kw}’ 기운이에요. 작은 지출 하나만 점검해도 실속이 차곡차곡 쌓이는 날이에요.", head:"두뇌선이 직선인 당신, 오늘은 ‘{kw}’ 기운이에요. 할 일 하나만 골라 25분 집중하면 막혔던 일이 술술 풀려요.", heart:"감정선이 부드러운 당신, 오늘은 ‘{kw}’ 기운이에요. 먼저 건네는 안부 한 마디가 좋은 인연을 이어 줘요." },
        mountTitle: '오늘의 행성 언덕',
        mountWhereLabel: "위치",
        mountMeaningLabel: "뜻",
        mountRoutineLabel: '10초 손바닥 지압 · 오늘의 행동',
        "weekdays": [{"day": "일요일", "planet": "태양"}, {"day": "월요일", "planet": "달"}, {"day": "화요일", "planet": "화성"}, {"day": "수요일", "planet": "수성"}, {"day": "목요일", "planet": "목성"}, {"day": "금요일", "planet": "금성"}, {"day": "토요일", "planet": "토성"}],
        "mounts": [
          {"emoji": "☀️", "name": "태양구", "where": "약지 바로 아래 볼록한 자리", "meaning": "빛남 · 인기 · 성과", "variants": [{"kw": {"emoji": "🌟", "word": "빛나는 자리", "line": "오늘은 내가 한 일이 사람들 눈에 잘 띄는 날이에요. 앞에 나서기보다 해낸 일을 한 번에 정리해 보여 주면 인정이 차곡차곡 따라와요."}, "action": "약지 아래 태양구를 엄지로 10초 지그시 누르고, 숨을 내쉴 때 “나는 잘하고 있어”라고 속으로 말해요.", "caution": "과한 겸손으로 공을 숨기면 기회도 같이 숨겨요. “제가 했어요” 한마디를 아끼지 마세요.", "color": {"name": "골드 옐로", "hex": "#F7C95C"}}, {"kw": {"emoji": "🏆", "word": "무대 위의 나", "line": "사람들 앞에서 말하거나 발표할 일이 있다면 오늘이 그날이에요. 준비한 만큼 반짝이니 마지막 한 번만 소리 내어 연습해 보세요."}, "action": "태양구를 검지와 엄지로 가볍게 집어 10초 비벼 주세요. 손바닥이 따뜻해지면 자신감도 올라와요.", "caution": "잘 보이고 싶은 마음이 지나치면 지칠 수 있어요. 오늘의 목표는 ‘하나만 빛나기’예요.", "color": {"name": "따뜻한 해바라기", "hex": "#FFD36B"}}, {"kw": {"emoji": "☀️", "word": "햇살 같은 하루", "line": "유난히 표정이 밝아 보이고 주변 사람들이 먼저 말을 걸어 오는 날이에요. 가벼운 웃음 한 번이 오늘의 행운을 데려와요."}, "action": "약지 아래를 10초 원을 그리듯 쓸어 주고, 거울 속 자신에게 웃어 보세요.", "caution": "기분이 좋을수록 약속을 많이 잡기 쉬워요. 하나만 골라 집중해요.", "color": {"name": "살구빛 피치", "hex": "#F6B98A"}}, {"kw": {"emoji": "✨", "word": "인정받는 하루", "line": "애써 숨기던 재능을 누군가 알아봐 주는 날이에요. 고맙다고 인사하고, 칭찬은 솔직하게 받아 주세요."}, "action": "태양구를 10초 눌러 준 뒤, 오늘 칭찬받고 싶은 일 하나를 눈에 보이는 곳에 적어 두세요.", "caution": "남의 인정에 너무 기대면 마음이 흔들려요. 나를 알아봐 주는 건 나 자신부터예요.", "color": {"name": "레몬 크림", "hex": "#FFE9A8"}}, {"kw": {"emoji": "🎉", "word": "축하할 일", "line": "내가 해낸 일을 스스로 축하해 주기 좋은 날이에요. 작은 성과라도 이름 붙여 칭찬하면 기운이 오래가요."}, "action": "약지 아래 태양구를 10초 눌러 주고, 오늘 이룬 일 하나를 소리 내어 “잘했어!”라고 말해요.", "caution": "남의 성과와 비교하면 내 빛이 흐려져요. 어제의 나와만 견뎌요.", "color": {"name": "해바라기 골드", "hex": "#F6C343"}}, {"kw": {"emoji": "📸", "word": "기억에 남는 한 컷", "line": "사진이나 기록으로 남기면 유난히 예쁘게 담기는 날이에요. 좋아하는 순간을 한 장 남겨 두세요."}, "action": "태양구를 10초 가볍게 두드리고, 오늘 가장 좋았던 순간을 사진이나 메모로 남겨요.", "caution": "보여 주기용으로만 꾸미다 지치지 말고, 내가 좋아서 남기는 걸로 충분해요.", "color": {"name": "골든 아프리콧", "hex": "#F4B860"}}, {"kw": {"emoji": "🌟", "word": "주목받는 순간", "line": "여럿이 모인 자리에서 내 의견에 힘이 실려요. 준비한 이야기가 있다면 한 번 꺼내 보세요."}, "action": "태양구를 10초 누른 뒤 목을 길게 늘여 어깨를 편하게 내려요. 목소리가 잘 나와요.", "caution": "주목받으려 조급해지지 말고, 한 사람의 눈을 보고 말해요.", "color": {"name": "샴페인 골드", "hex": "#E8C97A"}}, {"kw": {"emoji": "🎤", "word": "표현이 통하는 날", "line": "말보다 표정과 목소리로 마음이 잘 전해져요. 고마운 마음을 밝게 표현해 보세요."}, "action": "약지 아래를 10초 원을 그리며 누르고, 거울 앞에서 밝게 미소 지어 보세요.", "caution": "표정이 굳어 있으면 오해를 살 수 있어요. 입꼬리를 살짝 올려요.", "color": {"name": "허니 옐로", "hex": "#FFD86B"}}]},
          {"emoji": "🌙", "name": "월구", "where": "새끼손가락 아래 바깥쪽", "meaning": "직관 · 감정 · 휴식", "variants": [{"kw": {"emoji": "🌙", "word": "조용한 직관", "line": "말로 설명하기 어려운 느낌이 유난히 잘 맞는 날이에요. 머리로 따지기보다 처음 든 느낌을 믿어 보세요."}, "action": "새끼손가락 아래 바깥쪽 월구를 엄지로 10초 천천히 문질러요. 눈을 감고 숨을 길게 내쉬어요.", "caution": "느낌만 따라가다 중요한 약속 시간을 잊기 쉬워요. 알람 하나만 맞춰 두세요.", "color": {"name": "하늘빛 블루", "hex": "#9CCBE8"}}, {"kw": {"emoji": "💧", "word": "감정의 파도", "line": "기쁨도 시무룩함도 평소보다 크게 밀려오는 날이에요. 파도처럼 지나갈 뿐이니 오늘의 기분을 다 믿지 않아도 괜찮아요."}, "action": "월구를 10초 쓸어 내리듯 눌러요. 한 손은 가슴에 얹고 숨을 세 번 천천히 쉬어요.", "caution": "밤늦게 감정이 깊어지기 쉬워요. 생각이 꼬리를 물면 적어 두고 잠들어요.", "color": {"name": "라벤더 퍼플", "hex": "#B7A4E0"}}, {"kw": {"emoji": "🛌", "word": "충전의 시간", "line": "몸보다 마음이 먼저 지쳐 있는 걸 알아채는 날이에요. 할 일을 반으로 줄이고 20분 낮잠이나 멍 때리기를 넣어 보세요."}, "action": "월구를 10초 지그시 누르고, 화면을 끄고 창밖을 1분 바라보세요.", "caution": "쉬면서도 ‘해야 할 일’이 떠오르면 쉬는 게 아니에요. 오늘은 일부러 비워 두세요.", "color": {"name": "달빛 블루", "hex": "#C7D8F0"}}, {"kw": {"emoji": "🎧", "word": "상상이 자라는 밤", "line": "평소와 다른 아이디어가 스쳐 지나가는 날이에요. 떠오를 때 바로 메모해 두면 나중에 큰 힘이 돼요."}, "action": "월구를 10초 문지르고, 좋아하는 노래 한 곡을 들으며 떠오른 생각을 메모해요.", "caution": "상상에만 머물지 말고, 오늘 한 가지는 현실로 작게 시작해 보세요.", "color": {"name": "미드나잇 라일락", "hex": "#D9D4F2"}}, {"kw": {"emoji": "🌊", "word": "마음 읽기", "line": "말하지 않아도 상대의 기분이 눈에 들어오는 날이에요. 그 마음을 한 마디로 건드려 주면 사이가 깊어져요."}, "action": "월구를 10초 쓸어 내리고, 곁에 있는 사람의 표정을 살피며 짧게 안부를 물어요.", "caution": "너무 많이 눈치채려 하면 내가 지쳐요. 내 마음 먼저 챙겨요.", "color": {"name": "딥 스카이 블루", "hex": "#7FB3D9"}}, {"kw": {"emoji": "🎨", "word": "감성이 피어나기", "line": "글, 그림, 음악처럼 감정을 담는 일이 잘 풀려요. 떠오른 색 하나를 일기에 적어 보세요."}, "action": "월구를 10초 문지르고, 오늘의 기분을 색이나 한 단어로 표현해요.", "caution": "감정을 예쁘게만 포장하지 말고, 있는 그대로 인정해 줘요.", "color": {"name": "라벤더 미스트", "hex": "#C7B6E8"}}, {"kw": {"emoji": "🌙", "word": "달빛 산책", "line": "혼자 조용히 걷기 좋은 날이에요. 말없이 바람을 쐬면 정리되지 않던 생각이 차분히 가라앉아요."}, "action": "월구를 10초 눌러 주고, 저녁에 가까운 곳 10분만 천천히 걸어요.", "caution": "걸으면서 부정적인 생각이 떠오르면 호흡에만 집중해 보세요.", "color": {"name": "미드나잇 블루", "hex": "#5C7CA6"}}, {"kw": {"emoji": "🫧", "word": "마음 비우기", "line": "괜히 이유 없이 뭉클한 날이에요. 운 적 없는 감정은 종이에 털어 놓으면 한결 가벼워져요."}, "action": "월구를 10초 부드럽게 누르고, 머릿속 생각을 세 줄만 메모해 지워 보세요.", "caution": "감정 기복을 자책하지 말고, 잠 한숨 자면 내일은 달라져요.", "color": {"name": "실버 블루", "hex": "#B8CBE0"}}]},
          {"emoji": "🔥", "name": "화성구", "where": "손바닥 안쪽 · 두뇌선 주변", "meaning": "용기 · 결단 · 추진력", "variants": [{"kw": {"emoji": "🔥", "word": "한 번 더 밀어붙이기", "line": "망설이던 일에 오늘은 용기가 올라와요. 완벽하지 않아도 먼저 시작하는 쪽이 이기는 날이에요."}, "action": "엄지 아래 손바닥 안쪽(두뇌선 옆) 화성구를 10초 꾹 눌렀다 떼어요. 손목을 한 번 돌려요.", "caution": "급하게 밀어붙이면 말투가 날카로워져요. 결론부터 다정하게 말해요.", "color": {"name": "불꽃 레드", "hex": "#D9534F"}}, {"kw": {"emoji": "⚡", "word": "빠른 결단", "line": "미뤄 둔 결정 하나를 오늘 정하면 마음이 시원해져요. 두 가지 중 고민된다면 3분 안에 하나를 골라 보세요."}, "action": "화성구를 10초 눌러 주고 주먹을 세게 쥐었다가 툭 풀어요. 그때 숨을 내쉬어요.", "caution": "속도만 내면 작은 실수가 생겨요. 시작 전 한 번만 확인해요.", "color": {"name": "메이플 레드", "hex": "#E86A5A"}}, {"kw": {"emoji": "🛡️", "word": "단단한 용기", "line": "어려운 말을 꺼내야 할 일이 있어도 오늘은 차분하게 해낼 힘이 있어요. 정중하지만 분명하게 말해 보세요."}, "action": "두뇌선 주변 손바닥 안쪽을 10초 쓸어 주며, 해야 할 말을 한 문장으로 정리해요.", "caution": "참았다가 한꺼번에 쏟지 않도록, 서운함은 그때그때 짧게 말해요.", "color": {"name": "테라코타", "hex": "#C2604C"}}, {"kw": {"emoji": "🚀", "word": "추진력 만땅", "line": "운동이나 정리처럼 몸을 움직이는 일이 유난히 잘 풀려요. 한 가지를 끝까지 밀어붙여 봐요."}, "action": "화성구를 10초 눌러 주고, 어깨를 한 번 올렸다가 툭 내려 숨을 길게 내쉬어요.", "caution": "의욕이 앞서 무리하면 내일이 무거워요. 오늘은 8부만 써요.", "color": {"name": "로즈 코랄", "hex": "#F29A8E"}}, {"kw": {"emoji": "🏃", "word": "몸이 먼저 움직이는 날", "line": "고민하던 일을 행동으로 옮기기 좋은 날이에요. 일단 운동화부터 신고 문을 열어 보세요."}, "action": "화성구를 10초 눌러 주고, 제자리에서 허리·어깨를 크게 한 번씩 돌려요.", "caution": "몸은 바쁜데 마음이 급하면 지쳐요. 숨을 고르고 움직여요.", "color": {"name": "스칼렛 오렌지", "hex": "#E8603C"}}, {"kw": {"emoji": "⚔️", "word": "맞서는 용기", "line": "내 의견을 분명히 말해야 하는 순간이 있어요. 목소리를 낮추고 또박또박 말하면 힘이 실려요."}, "action": "두뇌선 옆 화성구를 10초 눌러 주고, 할 말을 세 단어로 요약해요.", "caution": "이기려는 말버릇이 나오면 관계가 다쳐요. 한 번 삼키고 말해요.", "color": {"name": "브릭 레드", "hex": "#C4443A"}}, {"kw": {"emoji": "🔥", "word": "의욕 점화", "line": "새로 배우거나 도전하고 싶은 마음이 타오르는 날이에요. 오늘 첫 발걸음 한 번이면 충분해요."}, "action": "화성구를 10초 눌러 주고, 배우고 싶었던 것 하나를 검색해 첫 단서를 잡아요.", "caution": "여러 개에 동시에 불붙이지 말고, 하나만 골라 일주일을 봐요.", "color": {"name": "오렌지 레드", "hex": "#F2703E"}}, {"kw": {"emoji": "🧗", "word": "한 계단 더", "line": "조금 버거운 목표도 오늘은 손이 닿아요. ‘한 개만 더’ 하고 힘을 보태 보세요."}, "action": "화성구를 10초 꾹 누르며 기지개를 켜요. 목표를 하나만 적어요.", "caution": "한계를 넘으면 부상이 와요. 무리 신호는 바로 들어 주세요.", "color": {"name": "선셋 레드", "hex": "#D95D4A"}}]},
          {"emoji": "💬", "name": "수성구", "where": "새끼손가락 바로 아래", "meaning": "소통 · 재물 · 거래", "variants": [{"kw": {"emoji": "💬", "word": "말이 통하는 날", "line": "대화가 술술 풀려요. 미뤄 둔 연락이나 메시지 하나를 오늘 보내면 기분 좋은 답이 와요."}, "action": "새끼손가락 바로 아래 수성구를 엄지로 10초 짧게 두드려요. 그런 다음 메시지 하나를 보내요.", "caution": "가볍게 던진 농담이 다르게 들릴 수 있어요. 한 번 더 다정하게 써요.", "color": {"name": "민트 틸", "hex": "#4FBFAE"}}, {"kw": {"emoji": "🪙", "word": "거래의 감각", "line": "사고파는 일, 약속 잡기, 작은 협상이 잘 맞는 날이에요. 원하는 것을 숫자로 말하면 더 정확하게 통해요."}, "action": "수성구를 10초 눌러 주고, 지갑이나 통장에서 오늘 확인할 숫자 하나를 적어요.", "caution": "충동 결제가 나오기 쉬워요. 장바구니는 하룻밤 묵혀 보세요.", "color": {"name": "딥 틸", "hex": "#3FA796"}}, {"kw": {"emoji": "🗣️", "word": "재치 있는 한마디", "line": "어색한 분위기를 한 마디로 풀어 주는 날이에요. 머릿속에 떠오른 재치를 아끼지 마세요."}, "action": "수성구를 10초 두드리고, 오늘 고맙다고 말할 사람 한 명을 떠올리세요.", "caution": "말이 빨라지면 핵심이 묻혀요. 한 문장으로 짧게 말해요.", "color": {"name": "스카이 민트", "hex": "#BDE6DD"}}, {"kw": {"emoji": "🎯", "word": "정확한 소통", "line": "오해가 쌓이기 전에 바로 풀기 좋은 날이에요. ‘내가 이해한 게 맞아?’ 한마디면 충분해요."}, "action": "수성구를 10초 눌러 주고, 오늘 보낼 메시지의 첫 문장을 소리 내어 읽어 보세요.", "caution": "답이 늦게 와도 재촉하지 마세요. 상대의 속도도 있어요.", "color": {"name": "올리브 그린", "hex": "#8CA86B"}}, {"kw": {"emoji": "📝", "word": "정리하는 대화", "line": "미뤄 둔 이야기를 꺼내기 좋은 날이에요. 짧게 메모해 두고 차분히 말하면 오해가 풀려요."}, "action": "수성구를 10초 눌러 주고, 전하고 싶은 말을 한 줄로 적어요.", "caution": "과거의 일을 다 끌어오지 말고, 오늘의 핵심만 말해요.", "color": {"name": "민트 그린", "hex": "#6FD0B8"}}, {"kw": {"emoji": "💰", "word": "숫자 감각", "line": "작은 돈 계산이 유난히 잘 맞아요. 영수증이나 구독료를 정리하면 숨은 지출이 보여요."}, "action": "수성구를 10초 두드리고, 이번 달 빠져나가는 구독 하나를 확인해요.", "caution": "작은 돈이라 넘기지 말고, 장부에 한 줄만 적어요.", "color": {"name": "에메랄드 틸", "hex": "#2B9E8A"}}, {"kw": {"emoji": "🤝", "word": "거래 성사", "line": "약속을 잡거나 조건을 협의하기 좋은 날이에요. 서로 좋은 선을 먼저 제시해 보세요."}, "action": "수성구를 10초 눌러 주고, 원하는 조건을 숫자로 한 번 말해 봐요.", "caution": "약속을 말로만 남기지 말고, 한 줄로 확인 메시지를 보내요.", "color": {"name": "쿨 민트", "hex": "#9ADBD0"}}, {"kw": {"emoji": "📞", "word": "반가운 연락", "line": "오늘은 먼저 연락하는 쪽이 되어 보세요. 오래된 인연에게 짧은 소식이 반가운 답을 데려와요."}, "action": "수성구를 10초 가볍게 치고, 떠오른 사람 한 명에게 “잘 지내?” 한마디 보내요.", "caution": "답장 속도에 마음이 흔들리지 말고, 연락한 것만으로 충분해요.", "color": {"name": "스프링 그린", "hex": "#7CC6A8"}}]},
          {"emoji": "👑", "name": "목성구", "where": "검지 바로 아래", "meaning": "목표 · 리더십 · 기회", "variants": [{"kw": {"emoji": "👑", "word": "먼저 제안하기", "line": "오늘은 내가 먼저 방향을 제시할 때 잘 맞아요. 작은 제안 하나를 먼저 꺼내 보세요."}, "action": "검지 아래 목성구를 엄지로 10초 천천히 눌러요. 숨을 내쉬며 오늘의 목표 하나를 떠올려요.", "caution": "잘 끌어주려다 혼자 다 떠안기 쉬워요. 역할을 반씩 나눠요.", "color": {"name": "로열 퍼플", "hex": "#6B5BD2"}}, {"kw": {"emoji": "🎯", "word": "큰 그림 보기", "line": "눈앞의 일을 넘어 3개월 뒤를 그려 보기 좋은 날이에요. 방향만 정해 두면 오늘의 작은 일이 가벼워져요."}, "action": "목성구를 10초 눌러 주고, 올해 이루고 싶은 것 하나를 종이에 적어요.", "caution": "목표가 커지면 첫걸음이 늦어져요. 오늘 할 수 있는 한 걸음만 정해요.", "color": {"name": "네이비 딥", "hex": "#334A78"}}, {"kw": {"emoji": "🌱", "word": "기회의 씨앗", "line": "평소보다 좋은 기회가 작게 지나가요. ‘한번 해볼게요’라고 대답할 수 있게 마음을 열어 둬요."}, "action": "목성구를 10초 눌러 주고, 고맙다고 말할 멘토나 선배 한 명을 떠올려요.", "caution": "좋은 말만 듣다 지치지 않도록, 내 일정의 여유도 챙겨요.", "color": {"name": "위성 퍼플", "hex": "#7E6BD8"}}, {"kw": {"emoji": "💡", "word": "리더의 한마디", "line": "사람들을 편하게 이끄는 재능이 보이는 날이에요. 정답을 주기보다 좋은 질문 하나를 던져 보세요."}, "action": "검지 아래를 10초 눌러 주고, 팀이나 가족에게 물어볼 좋은 질문 하나를 준비해요.", "caution": "남을 위한다는 말이 잔소리처럼 들릴 수 있어요. 한 번만 말해요.", "color": {"name": "골드 옐로", "hex": "#F7C95C"}}, {"kw": {"emoji": "🧭", "word": "방향 잡기", "line": "여러 선택지 앞에서 내 기준을 세우면 답이 보여요. 가장 중요한 가치 하나를 떠올려 보세요."}, "action": "목성구를 10초 눌러 주고, 오늘 결정에서 제일 중요한 기준 한 가지를 적어요.", "caution": "다른 사람의 기준으로 결정하면 나중에 후회해요. 내 목소리를 먼저 들어요.", "color": {"name": "인디고 블루", "hex": "#4E5EA6"}}, {"kw": {"emoji": "🌟", "word": "영향력", "line": "내 말과 행동이 주변에 좋은 영향을 줘요. 작은 실천 하나가 팀이나 가족에게 좋은 본보기가 돼요."}, "action": "목성구를 10초 누르고, 오늘 누군가에게 보여 주고 싶은 행동 하나를 골라 실천해요.", "caution": "사람들을 챙기느라 내 일을 놓치지 말고, 우선순위를 먼저 정해요.", "color": {"name": "로얄 블루", "hex": "#3B4B9E"}}, {"kw": {"emoji": "🚪", "word": "열린 문", "line": "새로운 사람이나 제안이 들어오는 날이에요. 문을 닫아 두지 말고 “한번 들어 보세요” 하고 열어 둬요."}, "action": "목성구를 10초 눌러 주고, 오늘 만나는 사람의 이야기를 끝까지 들어요.", "caution": "좋은 제안일수록 조건을 꼼꼼히 확인하고 결정해요.", "color": {"name": "골드 라일락", "hex": "#B59CE0"}}, {"kw": {"emoji": "🏗️", "word": "기초 쌓기", "line": "큰 목표를 작게 쪼개면 오늘의 할 일이 선명해져요. 오늘 할 수 있는 한 조각만 떼어 내요."}, "action": "목성구를 10초 누르고, 목표 하나를 세 단계로 쪼개 첫 단계만 적어요.", "caution": "큰 그림만 그리다 지치지 말고, 오늘 한 조각에 집중해요.", "color": {"name": "딥 바이올렛", "hex": "#5A4A9E"}}]},
          {"emoji": "💗", "name": "금성구", "where": "엄지 아래 도톰한 부분", "meaning": "사랑 · 매력 · 체력", "variants": [{"kw": {"emoji": "💗", "word": "매력이 피는 날", "line": "오늘은 꾸미지 않아도 매력이 잘 보이는 날이에요. 좋아하는 향이나 색을 하나 곁들여 보세요."}, "action": "엄지 아래 도톰한 금성구를 손바닥으로 10초 감싸 주세요. 따뜻해지면 손을 내려요.", "caution": "기분이 들떠 과한 소비를 하기 쉬워요. 예산 하나만 정해 두세요.", "color": {"name": "로즈 핑크", "hex": "#F4A6B8"}}, {"kw": {"emoji": "🌹", "word": "사랑의 온기", "line": "소중한 사람에게 먼저 안부를 건네면 오늘따라 마음이 더 잘 닿아요. 짧아도 진심이면 충분해요."}, "action": "금성구를 10초 쓰다듬고, 보고 싶은 사람 한 명에게 짧은 안부 메시지를 보내요.", "caution": "상대의 반응을 재지 마세요. 내 마음을 전한 것만으로 충분해요.", "color": {"name": "코랄 로즈", "hex": "#F29A8E"}}, {"kw": {"emoji": "🍑", "word": "체력 한 스푼", "line": "몸이 가볍고 회복이 빠른 날이에요. 맛있는 것도 챙겨 먹고 산책 한 번이면 기운이 돌아와요."}, "action": "금성구를 10초 눌러 주고, 따뜻한 물 한 잔을 천천히 마셔요.", "caution": "컨디션이 좋다고 일정을 다 채우면 내일이 피곤해요. 한 칸은 비워요.", "color": {"name": "크림 아이보리", "hex": "#F4E8CC"}}, {"kw": {"emoji": "🌸", "word": "다정한 눈길", "line": "곁에 있는 사람의 작은 변화를 먼저 알아봐 주는 날이에요. 칭찬 한마디가 관계를 한 뼘 키워요."}, "action": "금성구를 10초 눌러 주고, 오늘 고마운 점 한 가지를 그 사람 앞에서 말해요.", "caution": "베푼 만큼 바라지 않기로 해요. 받지 못해도 마음은 이미 따뜻해요.", "color": {"name": "베리 플럼", "hex": "#D98BA6"}}, {"kw": {"emoji": "💐", "word": "고마운 마음", "line": "고마웠던 사람에게 마음을 표현하기 좋은 날이에요. 작은 선물이나 한 통의 메시지가 오래 남아요."}, "action": "금성구를 10초 감싸 주고, 고마운 사람 한 명에게 짧게 마음을 전해요.", "caution": "마음을 표현하고 나서 반응을 기대하지 않도록 해요. 전한 것만으로 충분해요.", "color": {"name": "피치 블라썸", "hex": "#F7B3A6"}}, {"kw": {"emoji": "🍓", "word": "달콤한 휴식", "line": "좋아하는 간식과 따뜻한 차로 나를 달래 주기 좋은 날이에요. 잠깐 멈춰 맛을 음미해 보세요."}, "action": "금성구를 10초 눌러 주고, 좋아하는 차 한 잔을 천천히 마셔요.", "caution": "달달함에 빠지면 당이 과해져요. 한 잔이면 충분해요.", "color": {"name": "스트로베리 로즈", "hex": "#EE8FA1"}}, {"kw": {"emoji": "💃", "word": "표현하는 매력", "line": "오늘은 몸짓 하나, 표정 하나로 매력이 살아나요. 편한 옷을 입고 밝게 걸어 보세요."}, "action": "금성구를 10초 문지르고, 어깨를 펴고 곧게 서서 세 걸음 걸어요.", "caution": "남의 시선을 너무 의식하면 어색해져요. 내가 편한 게 제일 예뻐요.", "color": {"name": "핫 핑크", "hex": "#E97CA8"}}, {"kw": {"emoji": "🧖", "word": "피부와 몸 돌보기", "line": "거울 속 나를 곱게 돌보기 좋은 날이에요. 세안이나 스트레칭 5분이면 기분이 맑아져요."}, "action": "금성구를 10초 부드럽게 눌러 주고, 양 손바닥으로 볼을 감싸 따뜻하게 해요.", "caution": "외모 비교로 마음이 상하지 않도록, 오늘의 나를 칭찬해요.", "color": {"name": "로즈 베이지", "hex": "#F0C9C0"}}]},
          {"emoji": "🪐", "name": "토성구", "where": "중지 바로 아래", "meaning": "집중 · 정리 · 신중함", "variants": [{"kw": {"emoji": "🪐", "word": "한 우물 파기", "line": "여러 일을 벌이기보다 하나에 집중할 때 빛나는 날이에요. 방해되는 알림부터 잠깐 꺼 두세요."}, "action": "중지 아래 토성구를 엄지로 10초 지그시 눌러요. 숨을 고르고 오늘의 일 하나만 정해요.", "caution": "완벽하려다 시작도 못 하면 아까워요. 80%만 해도 충분해요.", "color": {"name": "웜 그레이", "hex": "#8C8375"}}, {"kw": {"emoji": "🗂️", "word": "깔끔한 정리", "line": "미뤄 둔 서류, 쌓인 메시지, 책상 위 작은 것들이 잘 정리되는 날이에요. 10분만 정리해도 속이 뻥 뚫려요."}, "action": "토성구를 10초 눌러 주고, 책상 위 한 곳만 3분 동안 정리해요.", "caution": "정리하다 추억에 빠지면 시간이 금방 가요. 타이머 10분을 맞춰요.", "color": {"name": "세이지 그레이", "hex": "#6B705C"}}, {"kw": {"emoji": "🧱", "word": "신중한 한 걸음", "line": "큰 결정보다 확인할 일이 많아질 수 있어요. 서두르지 않고 하나씩 점검하면 오히려 안정돼요."}, "action": "토성구를 10초 눌러 주고, 결정 전에 확인할 것 세 가지만 적어요.", "caution": "지나친 걱정은 오늘의 흐름을 막아요. 걱정은 적어 두고 잠깐 쉬어요.", "color": {"name": "차콜 그레이", "hex": "#4B5563"}}, {"kw": {"emoji": "⏳", "word": "차분한 마무리", "line": "시작보다 마무리가 잘 되는 날이에요. 미뤄 둔 일 하나를 오늘 끝내면 마음이 한결 편해져요."}, "action": "토성구를 10초 눌러 주고, 미뤄 둔 일 중 하나를 골라 15분만 해요.", "caution": "혼자 다 하려고 하지 말고, 막히면 주변에 한 번만 물어보세요.", "color": {"name": "올리브 그린", "hex": "#8CA86B"}}, {"kw": {"emoji": "📚", "word": "깊이 파기", "line": "겉핥기보다 한 주제를 깊이 들어가면 머리에 오래 남아요. 오늘 30분만 몰입해 보세요."}, "action": "토성구를 10초 눌러 주고, 집중할 일 하나와 시간 30분을 정해요.", "caution": "완벽한 준비만 하다 지치지 말고, 20분 뒤 일단 해 봐요.", "color": {"name": "어스 브라운", "hex": "#8C7A65"}}, {"kw": {"emoji": "🧹", "word": "비우는 정리", "line": "안 쓰는 물건 하나를 버리면 기분까지 정리돼요. 서랍 하나만 열어 봐요."}, "action": "토성구를 10초 누른 뒤, 서랍 하나를 열어 안 쓰는 것 하나를 골라요.", "caution": "버린다고 아쉬워하지 말고, 비운 자리에 무엇이 들어올지 상상해요.", "color": {"name": "스톤 그레이", "hex": "#7F8A8F"}}, {"kw": {"emoji": "🕰️", "word": "시간 지키기", "line": "시간 약속을 지키면 오늘 유난히 신뢰를 얻어요. 5분 일찍 나서 보세요."}, "action": "토성구를 10초 누르고, 오늘 약속 시간을 5분 앞당겨 알람을 맞춰요.", "caution": "늦어질 것 같으면 미리 한 줄만 알려 주세요. 그것만으로 충분해요.", "color": {"name": "딥 슬레이트", "hex": "#566370"}}, {"kw": {"emoji": "🔒", "word": "단단한 신뢰", "line": "말과 행동이 일치하면 사람들의 믿음이 쌓이는 날이에요. 작은 약속 하나를 꼭 지켜요."}, "action": "토성구를 10초 눌러 주고, 오늘 지킬 작은 약속 하나를 적어요.", "caution": "약속을 많이 잡으면 못 지켜요. 딱 하나만 골라요.", "color": {"name": "올리브 스톤", "hex": "#9AA37C"}}]}
        ],
        "cycleTag": "매주 같은 언덕 · 8주 순환 리딩",
        "months": [
          {"label": "1월", "emoji": "❄️", "line": "새해 첫 달 1월에는 작은 습관 하나를 손바닥에 새기듯 시작해 보세요."},
          {"label": "2월", "emoji": "🌱", "line": "2월에는 겨우내 움츠렸던 마음을 풀고, 설레는 첫 계획을 한 줄 적어 보세요."},
          {"label": "3월", "emoji": "🌸", "line": "3월에는 꽃이 피듯 미뤄 둔 인연과 약속에 먼저 봄 인사를 건네 보세요."},
          {"label": "4월", "emoji": "🌿", "line": "4월에는 새로 자라는 풀처럼 작은 도전 하나를 천천히 키워 보세요."},
          {"label": "5월", "emoji": "☀️", "line": "5월에는 환해진 햇살만큼 마음의 여유도 한 칸 넓혀 보세요."},
          {"label": "6월", "emoji": "🏖️", "line": "6월에는 바쁜 일정 사이에 물가의 바람처럼 시원한 한숨을 넣어 두세요."},
          {"label": "7월", "emoji": "🍉", "line": "7월에는 여름의 단물처럼 나를 달래 줄 작은 즐거움 하나를 챙겨 보세요."},
          {"label": "8월", "emoji": "🌻", "line": "8월에는 해바라기처럼 한 방향을 바라보고 힘껏 피어나 보세요."},
          {"label": "9월", "emoji": "🍂", "line": "9월에는 지나간 계절을 정리하듯, 손 안에 쌓인 일 하나를 가볍게 매듭지어 보세요."},
          {"label": "10월", "emoji": "🍁", "line": "10월에는 단풍이 물들 듯 내 삶에 따뜻한 색을 한 가지 더해 보세요."},
          {"label": "11월", "emoji": "🧣", "line": "11월에는 목도리처럼 포근한 말 한마디로 나와 곁을 감싸 주세요."},
          {"label": "12월", "emoji": "🎄", "line": "한 해를 마무리하는 12월에는 빛났던 순간을 하나 더 챙겨 두세요."}
        ],
        "evidenceTitle": "수상학 근거",
        "evidenceText": "동·서양 전통 수상학은 일주일 7요일을 손바닥의 7대 행성 언덕에 하나씩 짝지어요. 일요일=태양구(약지 아래), 월요일=월구(새끼손가락 아래 바깥쪽), 화요일=화성구(손바닥 안쪽), 수요일=수성구(새끼손가락 아래), 목요일=목성구(검지 아래), 금요일=금성구(엄지 아래), 토요일=토성구(중지 아래). 오늘 요일이 가리키는 언덕을 보면 그날 잘 흐르는 기운이 보인다고 해요.",
        mapHint: "손바닥의 7대 행성 언덕 · 눌러서 하나씩 살펴보기",
        mapToday: "오늘",
        mapAria: "7대 행성 언덕 선택",
        mountShort: ["태양구", "월구", "화성구", "수성구", "목성구", "금성구", "토성구"],
        dayShort: ["일", "월", "화", "수", "목", "금", "토"],
        pillLabels: ["일 태양구", "월 월구", "화 화성구", "수 수성구", "목 목성구", "금 금성구", "토 토성구"],
        keywords: [
          { emoji: '🌿', word: '고요한 추진력', line: '오늘은 서두르지 않아도 일이 제 속도로 굴러가요. 한 가지에 집중하면 생각보다 멀리 가요.' },
          { emoji: '✨', word: '반짝이는 결단', line: '망설이던 작은 결정 하나를 오늘 정하면 마음이 한결 가벼워져요.' },
          { emoji: '💧', word: '유연한 흐름', line: '계획이 조금 틀어져도 괜찮아요. 물처럼 돌아가는 길이 더 좋은 풍경을 데려와요.' },
          { emoji: '🔥', word: '따뜻한 시작', line: '미뤄 둔 첫걸음을 오늘 한 뼘만 떼어 보세요. 작은 시작이 온기를 오래 남겨요.' },
          { emoji: '🕊️', word: '한 박자 여유', line: '대답하기 전에 숨을 한 번 고르면, 오늘의 말이 더 다정해져요.' },
          { emoji: '🌸', word: '다정한 눈길', line: '곁에 있는 사람의 작은 변화를 먼저 알아봐 주는 날이에요.' },
          { emoji: '🪙', word: '차곡차곡', line: '작은 절약과 작은 저축이 오늘 유난히 잘 어울려요. 숫자보다 습관이 힘이에요.' },
          { emoji: '🧭', word: '중심 잡기', line: '여러 소리에 흔들리기보다 내 기준 하나를 떠올려 보세요. 답이 또렷해져요.' },
          { emoji: '🌤️', word: '맑은 정리', line: '아끼던 자리 하나를 비우면 새 기운이 들어올 공간이 생겨요.' },
          { emoji: '🍀', word: '작은 행운', line: '우연한 한 마디, 지나치던 길에서 반가운 기회를 만날 수 있어요.' },
          { emoji: '💪', word: '단단한 회복', line: '조금 지쳐 있어도 괜찮아요. 오늘은 충분히 쉬는 것도 좋은 선택이에요.' },
          { emoji: '🎨', word: '나를 꾸미기', line: '좋아하는 색이나 향 하나를 곁들이면 하루의 결이 달라져요.' }
        ],
        luck: [
          '아침에 물 한 잔 마시고 창가에서 1분 기지개 켜기',
          '미뤄 둔 연락 하나에 짧게 안부 보내기',
          '책상 위 한 곳만 3분 동안 정리하기',
          '점심 뒤 10분 천천히 걷기',
          '고맙다는 말 한 번을 소리 내어 전하기',
          '오늘 할 일 세 가지를 종이에 적어 보기',
          '따뜻한 차 한 잔을 천천히 음미하기',
          '지갑 속 영수증 한 장 정리하기',
          '좋아하는 노래 한 곡을 온전히 듣기',
          '내일 입을 옷을 미리 골라 두기',
          '가까운 사람과 사진 한 장 남기기',
          '잠들기 전 오늘 잘한 일 한 가지 떠올리기'
        ],
        caution: [
          '말이 빨라지기 쉬워요. 한 박자 쉬고 말해요.',
          '충동 지출을 조심해요. 장바구니는 하룻밤 묵혀 보세요.',
          '남의 일을 내 일처럼 떠안지 않도록 선을 그어요.',
          '밤늦게 생각이 꼬리에 꼬리를 물면 적어 두고 잠들어요.',
          '카페인을 조금 줄이면 마음이 한결 고요해져요.',
          '약속 시간을 5분 여유 있게 잡아요.',
          '피곤할 때는 큰 결정을 미뤄 두는 게 좋아요.',
          '기대를 말로 다 하지 마세요. 상대도 내 마음을 모를 수 있어요.',
          '자주 보는 화면에서 잠깐 눈을 떼고 멀리 바라보세요.',
          '오늘의 비교는 나를 지치게 해요. 내 속도만 기억해요.',
          '급한 마음에 서두르면 작은 실수가 생겨요. 한 번 더 확인해요.',
          '늘 하던 일도 오늘은 무리하지 말고 적당히 멈춰요.'
        ],
        colors: [
          { name: '따뜻한 살구빛', hex: '#F6B98A' },
          { name: '에메랄드 그린', hex: '#0F766E' },
          { name: '골드 옐로', hex: '#F7C95C' },
          { name: '하늘빛 블루', hex: '#9CCBE8' },
          { name: '라벤더 퍼플', hex: '#B7A4E0' },
          { name: '로즈 코랄', hex: '#F29A8E' },
          { name: '민트 틸', hex: '#4FBFAE' },
          { name: '크림 아이보리', hex: '#F4E8CC' },
          { name: '네이비 딥', hex: '#334A78' },
          { name: '올리브 그린', hex: '#8CA86B' },
          { name: '베리 플럼', hex: '#9B5A7A' },
          { name: '스카이 민트', hex: '#BDE6DD' }
        ]
      },
      /* photo quality & clarity (v2) */
      qHead: '📊 사진 품질 체크',
      qHeadSub: '내 기기에서만 분석 · 서버 전송 0',
      qChecking: '사진을 살펴보고 있어요…',
      qBright: '밝기',
      qBrightGood: '적당함',
      qBrightDark: '너무 어두움',
      qBrightBright: '너무 밝음',
      qSharp: '선명도',
      qSharpGood: '선명함',
      qSharpSoft: '조금 흐릿해요',
      qSharpBlur: '흔들림 주의',
      qContrast: '구도·손금 대비',
      qContrastGood: '손금 대비 좋아요',
      qContrastLow: '대비가 낮아요',
      qMetricBright: function (v) { return '평균 밝기 ' + v + '%'; },
      qMetricSharp: function (v) { return '선명 지수 ' + v; },
      qMetricContrast: function (v) { return '명암 대비 ' + v + '%'; },
      qAllGood: '손금이 잘 보여요! 이대로 풀이를 볼 수 있어요 ✨',
      qAdviceTitle: '이렇게 다시 찍어 보면 더 잘 보여요',
      qAdviceDarkPalm: '너무 어두워요 · 창가 자연광에서 손바닥을 펴고 다시 찍어 보세요',
      qAdviceBright: '빛이 너무 세요 · 손에 비치는 반사광을 피해 살짝 그늘진 밝은 곳에서 찍어 보세요',
      qAdviceSoft: '조금 흐릿해요 · 손을 고정하고 1초 멈춰 찍어 보세요',
      qAdviceBlur: '흔들렸어요 · 팔꿈치를 고정하고 손바닥을 펴서 다시 찍어 보세요',
      qAdviceContrastPalm: '창가 자연광에서 손바닥을 펴고 다시 찍어 보세요',
      qRetry: '📷 다시 고르기',
      qContinue: '✨ 보정해서 계속 보기',
      enhLabel: '손금 선명도 보정',
      enhAria: '손금 선명도 보정 방식 선택',
      enhOriginal: '원본',
      enhEnhance: '✨ 선명 보정',
      enhEdge: '🔍 손금 강조',
      enhRec: '추천',
      enhNoteOriginal: '고른 사진 그대로예요',
      enhNoteEnhance: '명암 대비 + 3×3 샤픈으로 손금 선을 또렷하게',
      enhNoteEdge: '흑백 고대비 엣지 강조로 생명선·두뇌선·감정선을 한눈에',
      tipsTitle: '📸 촬영 성공 팁 3가지',
      palmSuccessTips: [
        { t: '자연광·그늘 피하기', d: '창가 자연광에서, 그림자가 지지 않게' },
        { t: '손바닥 펴고 수평 유지', d: '손가락 끝까지 펴서 카메라와 나란히' },
        { t: '반사광 피하기', d: '손에 비치는 빛·플래시는 살짝 피해요' }
      ],
      /* manual palm-type backup (no photo needed) */
      manualTitle: '사진이 잘 안 찍히나요?',
      manualSub: '손금의 세 가지만 탭해서 고르면 사진 없이도 바로 풀이를 볼 수 있어요',
      manualOpen: '🤲 손금 유형 직접 고르기',
      manualClose: '접기',
      manualCount: function (n) { return n + '/3 선택됨 · 고른 선만 반영해 풀어드려요'; },
      manualBtn: '✨ 이 유형으로 풀이 보기',
      manualNeedPick: '손금 선을 하나 이상 골라 주세요',
      manualResultLabel: '손금 풀이 · 직접 선택',
      manualResultChip: '직접 선택 풀이',
      manualPickedTitle: '직접 고른 손금 유형',
      manualSummary: '사진 대신 직접 고른 손금 유형으로 풀어드려요.',
      manualResultNote: '✨ 사진 대신 <strong>직접 고른 손금 유형</strong>으로 풀어드렸어요 · 고른 유형은 보관함에 글자로만 남아요',
      manualGroups: [
        { key: 'life', emoji: '🌿', name: '생명선', sub: '생기·체력' },
        { key: 'head', emoji: '🧭', name: '두뇌선', sub: '생각·집중' },
        { key: 'heart', emoji: '💗', name: '감정선', sub: '마음·관계' }
      ],
      manualOptions: {
        life: [
          { id: 'life-long', label: '길고 또렷해요', score: 90, text: '생명선이 길고 또렷한 유형이에요. 체력의 바닥이 단단해서 무리한 일정 뒤에도 하루만 쉬면 금세 컨디션이 돌아와요. 무리한 날 다음 날은 꼭 한숨 돌려 주세요.' },
          { id: 'life-short', label: '짧고 옅어요', score: 76, text: '생명선이 짧고 옅게 보이는 유형이에요. 오래 버티기보다 짧게 자주 쉬어 주는 편이 훨씬 잘 맞아요. 점심 뒤 10분 산책이 보약이 돼요.' },
          { id: 'life-fork', label: '두 갈래로 갈라져요', score: 85, text: '생명선이 두 갈래로 갈라진 유형이에요. 한 길에만 머물기보다 새 일을 함께 열 때 기운이 살아나요. 옮겨 보던 일이 생기면 작게라도 시작해 보세요.' }
        ],
        head: [
          { id: 'head-straight', label: '곧게 뻗어요', score: 87, text: '두뇌선이 곧게 뻗은 유형이에요. 논리와 현실 감각이 또렷해서 결정이 빠르고, 맡은 일을 밀고 나가는 힘이 좋아요.' },
          { id: 'head-up', label: '위로 굽어요', score: 88, text: '두뇌선 끝이 위로 굽은 유형이에요. 상상력과 감각이 좋아서 새로운 아이디어에서 답을 찾아요. 떠오른 생각이 있으면 바로 메모해 두세요.' },
          { id: 'head-down', label: '아래로 굽어요', score: 81, text: '두뇌선 끝이 아래로 굽은 유형이에요. 현실을 꼼꼼히 따지는 신중한 타입이라 큰 실수를 줄여요. 다만 고민이 길어지면 세 가지만 적어 보세요.' }
        ],
        heart: [
          { id: 'heart-long', label: '길고 부드러워요', score: 90, text: '감정선이 길고 부드러운 유형이에요. 상대의 마음을 먼저 읽는 다정한 사람이라 곁에 사람이 오래 남아요. 괜찮지 않을 때는 괜찮다고 말하지 말고 먼저 꺼내 보세요.' },
          { id: 'heart-short', label: '짧고 힘있어요', score: 83, text: '감정선이 짧고 힘 있는 유형이에요. 감정을 오래 담아 두지 않고 솔직하게 표현하는 편이라 속이 시원해요. 말이 빨라질 때 한 박자만 쉬어 주세요.' },
          { id: 'heart-chain', label: '사슬처럼 이어져요', score: 86, text: '감정선이 사슬처럼 이어진 유형이에요. 감정의 기복이 조금 있어도 그만큼 공감의 폭이 넓어요. 기분이 흔들리는 날은 가까운 사람과 짧게라도 이야기해 보세요.' }
        ]
      }
    },

    en: {
      htmlLang: 'en',
      docTitle: 'Byeolbyeol Palm — Precision Palm Reading',
      docDesc: 'Your own star, written on your palm — a precision palm reading from one palm photo. Palm photos are deleted right after analysis · never stored on a server.',
      brand: 'Byeolbyeol Palm',
      langBtn: 'English',
      login: 'Sign in',
      sibLabel: 'Byeolbyeol Family',
      switchAria: 'Switch app',
      langAria: 'Choose language',
      sib1: 'Saju',
      sib2: 'Tarot',
      sib3: 'Palm',
      backHome: 'Home',
      home: 'Home',
      heroTitle1: 'Your own star, written on',
      heroTitle2: 'your palm',
      heroTitle3: '',
      privacyChip: 'No photos saved',
      bigTitle: 'Large Text',
      bigDesc: 'One column · 1.2× text',
      bigOn: 'On',
      bigOff: 'Off',
      bigAria: 'Toggle large text mode',
      menuHead: 'What shall we read today?',
      menuHeadSub: 'Light and easy ✦',
      palmTitle: 'My Precision Palm Reading',
      palmDesc: 'Life · Wealth · Head · Heart lines in detail',
      dailyTitle: 'Today’s Palm Energy',
      dailyDesc: 'Mon–Sun × the 7 planetary mounts · free daily palm energy',
      compatTitle: 'Palm Match',
      compatDesc: 'Chemistry read from two palms',
      y2027Title: '2027 Flow',
      y2027Desc: 'Your year ahead: strengths & care points',
      tagFree: 'Free',
      tagStar1: '⭐ 1 Star · $0.99',
      tagCompat: '⭐ 2 Stars · $1.99',
      tagY2027: '⭐ 1 Star · $0.99',
      archiveTitle: 'My Archive',
      archiveCountFmt: '{n} saved',
      archiveHomeSub: 'Saved palm readings · no photos saved',
      archiveDesc: function (n) { return n > 0 ? n + ' saved reading' + (n > 1 ? 's' : '') + ' · no photos' : 'Your saved readings come back here'; },
      inviteTitle: 'Share a Star',
      inviteDesc: '1 Star for both of you! · Max 5/day',
      inviteBadge: 'At launch',
      installTitle: 'Install App on Home Screen',
      installSub: 'Open in one tap — no app store needed',
      installBtn: '📲 Install App on Home Screen',
      installSheetDesc: 'Open in one tap — no app store needed',
      guideIosTitle: 'Install on iPhone (Safari)',
      guideIos1: 'Tap the Share button at the bottom',
      guideIos2: 'Tap Add to Home Screen',
      guideIosNote: 'Tap Add at the top right and it appears on your Home Screen.',
      guideIosInApp: "If you're inside KakaoTalk or Instagram, first tap Share → Open in Safari.",
      guideAndroidTitle: 'Install on Android',
      guideAndroid1: 'Top-right ⋮ or bottom ≡ menu',
      guideAndroid2: 'Install and create shortcut, or Add to Home screen',
      guideAndroidNote: 'Menu names may vary slightly between browsers.',
      guideDesktopTitle: 'Install on your computer',
      guideDesktop1: 'Install icon at the right of the address bar, or the ⋮ menu',
      guideDesktop2: 'Choose Install app',
      guideDesktopNote: 'It opens like an app from your desktop or app list.',
      footerTerms: 'Terms of Use',
      footerPrivacy: 'Privacy Policy',
      footerDisclaimer: 'This palm reading is AI-generated reference content based on traditional interpretation, not medical or scientific advice.',
      footerPrivacyNote: 'Palm photos are deleted right after analysis — never stored',
      footerContact: 'Contact help.bbstudio@gmail.com',
      footerCopy: '© 2026 Byeolbyeol Palm (songeum.bbsaju.com)',
      palmEyebrow: '✋ My Precision Palm Reading',
      palmCaptureH: 'Fit your palm inside the guide',
      palmCaptureSub: 'Open your hand so the lines show clearly',
      priceLabel: '⭐ 1 Star · $0.99',
      priceNote: 'Pre-launch free preview · paid at official launch',
      priceAria: 'See pricing for My Precision Palm Reading',
      payTitle: '⭐ My Precision Palm Reading · Planned Payment',
      payHeroPrice: '⭐ 1 Star <small>($0.99)</small>',
      payHeroText: 'At official launch, My Precision Palm Reading opens with ⭐ 1 Star ($0.99).',
      payDraftNote: 'This is a <strong>pre-launch free preview</strong>, so you can try it now without any payment.',
      payItems: ['Life, Wealth, Head and Heart lines in detail', 'Your palm photo disappears right after the reading', 'The same ⭐ Star wallet works across Byeolbyeol Saju and Byeolbyeol Tarot'],
      paySmall: 'At launch, Stars are $0.99 for 1 · $9.99 for 10+1. Deep dives are ⭐ 1 Star ($0.99) per line, or ⭐ 2 Stars ($1.99) for the full bundle. · Valid for 1 year',
      payContinue: 'Continue with free preview',
      resPriceChip: '⭐ 1 Star ($0.99) · Free preview',
      handLabel: 'Which hand shall we read?',
      leftHand: 'Left hand',
      leftHandSub: 'Born nature',
      rightHand: 'Right hand',
      rightHandSub: 'Now & ahead',
      privacyBadge: 'Your palm photo is never stored on a server — it disappears right after the reading',
      previewOnlyChip: 'Preview on this device only',
      photoPreviewAlt: 'Selected photo preview (never uploaded)',
      takePhoto: 'Take a photo',
      pickPhoto: 'Choose from album',
      analyzeThisPhoto: 'Read with this photo',
      clearPhoto: 'Delete photo now',
      demoBtn: 'Try with a sample — no photo',
      demoBtnSub: 'See a sample palm result right away',
      protoNote: 'This is a <strong>pre-launch free preview</strong> showing a sample palm reading · Gemini Vision AI will read real palm photos at launch',
      privacyStrip: 'Palm photos are deleted right after analysis · preview stays on your phone · not sent to a server during this pre-launch preview · photo is deleted the moment you leave',
      palmTips: ['Open your palm and fit the fingertips inside the frame.', 'Shoot in bright light without a shadow.', 'Clearest when the lines are sharp.'],
      guidePalm: { heart: 'Heart', head: 'Head', life: 'Life', wealth: 'Wealth' },
      toastNotImage: 'Please pick an image file (jpg, png)',
      anPalmTitle: 'Reading along your palm lines…',
      anPhotoSub: 'Your photo disappears the moment the reading ends',
      anDemoSub: 'Reading a sample palm without a photo',
      scoreSmall: 'Overall',
      scoreUnit: 'pts',
      palmBreakTitle: 'The four palm lines',
      scoreHint: 'out of 100',
      resCompatBars: 'Three chemistries',
      demoChip: 'Pre-launch free preview',
      resultDemoNote: '✨ This is a <strong>pre-launch free preview</strong> showing a sample palm reading · Gemini Vision AI will analyse real photos at launch',
      saveCard: 'Save result card',
      saveArchive: 'Save to Archive',
      savedArchive: 'Saved to Archive',
      yearGo: '{emoji} {year} Outlook',
      deepArcBadge: 'Deep · {name}',
      deepArcBundle: 'All-four deep dive',
      deepArcNote: 'Reopened from your Archive · no photo was stored',
      deepArcNames: { life: 'Life Line', money: 'Wealth Line', head: 'Head Line', heart: 'Heart Line' },
      deepQuickTitle: "Jump to a deep dive", deepQuickSub: "Tap a line to open it right away", deepQuickBadge: "⭐ 1 Star · $0.99", deepQuickNames: {life:"Life Line", money:"Wealth Line", head:"Head Line", heart:"Heart Line"},
      goDeep: 'Four-Line Deep Analysis',
      goDeepSub: '⭐ 1 Star · from $0.99',
      retakePalm: 'Retake the other hand',
      retakeOtherRight: 'Read Right Hand', retakeOtherLeft: 'Read Left Hand',
      disclaimer: 'This palm reading is AI-generated reference content based on traditional interpretation, not medical or scientific advice.',
      toastArchived: 'Saved to Archive · no photo was stored',
      toastCardSaved: 'Result card saved',
      toastCardReady: 'Result card is ready',
      shareSheetTitle: '📸 Result Card',
      shareCardNote: 'A card with only today’s reading — no photo inside (1080×1350 PNG).',
      shareCardSave: 'Save image',
      shareCardTip: 'If saving does not start, long-press the image to save it to Photos.',
      cardEmptyTag: '0 photos stored · reading only',
      cardModePalm: 'Palm Reading',
      cardLeft: 'Left hand',
      cardRight: 'Right hand',
      cardOverall: 'Overall',
      cardFooterPrivacy: 'Palm photos are deleted right after analysis · 0 photos stored',
      cardBrandSub: 'Byeolbyeol Studio · Precision Palm Reading',
      close: 'Close',
      archiveHeadTitle: '🗂️ My Archive',
      archiveHead: 'Saved readings',
      archiveSub: 'Saved readings stay on this device only. No photos are saved.',
      archiveEmpty: 'No saved readings yet',
      archiveEmptySub: 'After a palm reading, save it here.',
      archiveEmptyBtn: 'Try a palm reading',
      archiveOpen: 'Open',
      archiveDel: 'Delete',
      archiveDeleted: 'Deleted from Archive',
      archiveNoPhoto: 'No-photo reading',
      archiveCount: function (n) { return n + ' saved · up to 50'; },
      compat: {
        eyebrow: '💞 Palm Match',
        chip: 'Free preview',
        heading: 'Chemistry read from two palms',
        sub: 'One smiles first, the other follows a beat later',
        priceBadge: '⭐ 2 Stars · $1.99',
        priceSub: 'Two palm photos compared · paid at launch · photos never stored',
        slotsTitle: 'Two palms, two photos',
        slotMe: 'My palm',
        slotMeSub: 'Your own palm photo first',
        slotOther: 'Their palm',
        slotOtherSub: 'The other person’s palm photo',
        slotEmpty: 'Your photo shows up here',
        cam: 'Camera',
        album: 'Album',
        remove: 'Remove',
        photoAlt: 'Preview of the chosen palm photo (never uploaded)',
        previewChip: 'Preview on this device only',
        privacyLine: 'Palm photos are previewed on your phone only · deleted right after analysis or when you leave the page',
        compare: 'Compare two palms',
        compareSub: '⭐ 2 Stars · $1.99 · paid at launch',
        comparedToast: 'Read your palm match in the free preview',
        needBoth: 'Add both palm photos to start the comparison',
        otherGuide: 'Add the other person’s palm photo',
        payTitle: '⭐ Palm Match · Planned payment notice',
        payHeroPrice: '⭐ 2 Stars <small>($1.99)</small>',
        payHeroText: 'At launch, the two-palm match opens for ⭐ 2 Stars ($1.99).',
        payItems: ['My palm + their palm, two photos compared', 'Palm photos preview on your phone only · never stored', 'Shares the same ⭐ Star wallet as Byeolbyeol Saju and Tarot'],
        score: 87,
        summary: 'Your palms keep different rhythms. When one takes care, the other relaxes — a bond that gets more comfortable with time.',
        bars: [
        {
          emoji: '💗',
          name: 'Heart line chemistry',
          sub: 'Affection · how you show it',
          score: 89,
          me: 'Says it straight and reaches out first',
          other: 'Takes it in slowly and replies in their own time',
          text: 'The pace differs, but the direction is the same — when one opens up first, the other holds it for a long time.'
        },
        {
          emoji: '🧠',
          name: 'Head line chemistry',
          sub: 'Thinking · decision speed',
          score: 86,
          me: 'Decides fast from the key point and moves right away',
          other: 'Weighs every option and decides safely',
          text: 'Quick calls and careful checks pair up — the more urgent things get, the more your styles stop each other’s mistakes.'
        },
        {
          emoji: '🌿',
          name: 'Life line & daily rhythm',
          sub: 'Energy · pace of the day',
          score: 85,
          me: 'More of a morning person — packs the schedule full',
          other: 'Energy rises in the evening — recharges by resting easy',
          text: 'Your days move at different speeds, but you rest the same way — agree to do nothing together once every weekend.'
        },
        {
          emoji: '💰',
          name: 'Wealth line & money',
          sub: 'Spending · saving breath',
          score: 83,
          me: 'Spends willingly on what they love, and first',
          other: 'Keeps a safety net and saves steadily for the future',
          text: 'A spender and a saver meet in balance — just check in with each other before any big purchase.'
        }
      ],
        goodTitle: 'Good together',
        goodText: 'Evening walks, planning trips, sharing the small chores',
        cautionTitle: 'Mind this',
        cautionText: 'Words get short when tired. Pause a beat before speaking',
        note: 'At launch, read it with both people’s palm photos. Photos are never stored.',
        btnPalm: 'My palm reading first',
        btnOther: 'See another palm',
        handHint: 'Left = born nature · Right = now & flow',
        insightLabel: 'Hand-combination insight',
        barsTitle: 'Four palm chemistry lines',
        combos: {
          RR: {
            score: 87,
            lines: [89, 86, 85, 83],
            title: 'Real-life chemistry of the now',
            text: 'Both read the right hand — the hand of now. Your daily life, feelings and goals point the same way, so building today together — dates, a home, marriage — comes naturally.',
            summary: 'Your palms keep different rhythms. When one takes care, the other relaxes — a bond that gets more comfortable with time.'
          },
          LL: {
            score: 88,
            lines: [87, 88, 86, 84],
            title: 'Born-nature chemistry',
            text: 'Both read the left hand — the hand of innate nature. Your unpolished cores resemble each other, so the longer you look, the more at ease you feel, even understanding each other’s childhood.',
            summary: 'Two people with matching roots. Something clicks without explanation — a bond that feels more natural as time goes on.'
          },
          LR: {
            score: 91,
            lines: [90, 88, 89, 87],
            title: 'Innate nature × now in motion, complementary',
            text: 'Your left hand (innate nature) is led by their right hand (the present flow) — the pairing that draws out the gifts you were born with into who you are today.',
            summary: 'Their present wakes the nature you were born with. Together, what is inside you starts moving into real life.'
          },
          RL: {
            score: 90,
            lines: [89, 90, 88, 86],
            title: 'Present flow × innate nature, supporting',
            text: 'Your right hand (the present flow) is steadied by their left hand (innate nature) — the pairing where their deep core calms the pace you are running at today.',
            summary: 'Their deep roots steady the pace you are running at now. Even when you lead, your center stays balanced.'
          }
        },
        momentsTitle: '✨ Moments where you shine together — TOP 3',
        momentsSub: 'Scenes that come up in everyday life',
        moments: [
          {
            t: '8 pm, sharing how the day went',
            d: 'One chatters on while the other nods and smiles — the end of the day turns warm'
          },
          {
            t: 'Planning a trip together',
            d: 'One draws the big picture, the other maps the route — roles click into place'
          },
          {
            t: 'Making up after a small argument',
            d: 'One reaches out first and the other smiles back quickly — it settles naturally'
          }
        ],
        frictionTitle: '⚡ Moments you bump into & how to handle them',
        frictions: [
          {
            t: 'When words go quiet from tiredness',
            d: 'Resentment creeps in easily',
            fix: 'Let them rest 10 minutes first, then say “We can talk later”'
          },
          {
            t: 'When decisions come at different speeds',
            d: 'The quick decider and the careful chooser collide',
            fix: 'Set a deadline together — “Give me until tomorrow morning”'
          }
        ],
        fixLabel: 'Fix',
        flowTitle: '🗓️ 2027 relationship flow',
        flow: [
          {
            label: 'First half',
            text: 'Mar–May: a great time to plan something new — a short trip or shared goal warms the bond.'
          },
          {
            label: 'Second half',
            text: 'Sep–Nov: a season to match each other’s pace — hearts are confirmed through actions, not just words.'
          }
        ],
        oneLineTitle: '💬 One line to send today',
        oneLineSub: 'Copy it and send it as is',
        oneLineText: 'The face you had when you smiled today was my favorite. Stay beside me tomorrow, too.',
        flipCta: 'See the match again with the opposite hands',
        flipSub: 'Now: {cur} → Next: {next}'
      },
      y2027: {
        eyebrow: '🐑 2027 Flow · Year of the Goat',
        heading: 'A year where steady pushes bear fruit',
        score: 82,
        summary: 'The steadiness of your palm and your calm powers of recovery suit {year} well. You shine more in autumn than in a hurried spring.',
        seasons: [
          { name: 'Spring', score: 84, text: 'Time to plant — good for learning and starting' },
          { name: 'Summer', score: 76, text: 'Stamina before speed — take care of your energy first' },
          { name: 'Autumn', score: 88, text: 'Harvest and people — delayed work turns into results' },
          { name: 'Winter', score: 80, text: 'Tidy up and settle — prepare new plans calmly' }
        ],
        strengthsTitle: 'Strengths this year',
        strengths: [
          'Steadiness is your weapon — your head line runs straight',
          'A steady warmth people follow — your heart line curves softly',
          'You keep money from leaking — a stable wealth line'
        ],
        cautionsTitle: 'Care points this year',
        cautions: [
          'Words that burst after holding back — say small feelings right away',
          'Autumn schedule overload — keep one day a month empty'
        ],
        note: 'Pre-launch free preview · at launch, analysed from your own palm',
        seasonHead: 'Season by season',
        btnPalm: 'My palm reading',
        gate: {
          badge: '{emoji} {yearShort} · Year of the {animal} Flow',
          headline: 'See your palm first for a year that fits you',
          explain: 'We layer the {yearShort} ({elPair}) energy over your four palm lines — Life, Wealth, Head and Heart — to read your 12-month flow.',
          step1: '① Read my palm',
          step2: '② {year} 12-month match',
          star: '(⭐ 1 Star)',
          cta: '✋ See my palm first',
          sample: '👀 Free preview',
          note: 'At launch your palm photo sets your 12-month flow · for now you can preview it free before launch',
          matchedPill: '✅ Matched to my palm ({hand} · {score} {unit})',
          matchedNote: 'For now this is free preview text matched to my palm ({hand} · {score} {unit}) · at launch Gemini Vision AI will analyse your real palm'
        },
        monthFlow: {
          "title": "📅 {year} Month-by-Month Flow",
          "hint": "{yearShort} · {elPair}",
          "lead": "Here is how the {A} and {B} energy of {yearLabel} flows over your four palm lines through all twelve months — each with a keyword, a score and one point to remember.",
          "bestLabel": "✨ Best Months · TOP 2",
          "careLabel": "⚠️ Care Month",
          "chartTitle": "12-month energy at a glance",
          "chartAria": "Bar chart of monthly scores from January to December {year}",
          "legendPeak": "Best",
          "legendCare": "Care",
          "pointLabel": "Point",
          "warnLabel": "Care",
          "months": [
            {
              "m": 1,
              "label": "Jan",
              "emoji": "❄️",
              "kw": "Reset & Return",
              "score": 79,
              "kind": "point",
              "text": "{A} energy wakes your head line so your new-year plan comes into focus, while {B} gently puts your daily rhythm back in place.",
              "tip": "Write only three goals for the year — keep it small."
            },
            {
              "m": 2,
              "label": "Feb",
              "emoji": "🌙",
              "kw": "Warmth & Order",
              "score": 81,
              "kind": "point",
              "text": "{A} warms your heart line softly, and {B} makes family gatherings comfortable. A good month to send a hello to someone you have not reached in a while.",
              "tip": "Fill only half of your holiday schedule and rest the rest."
            },
            {
              "m": 3,
              "label": "Mar",
              "emoji": "🌱",
              "kw": "Sprout & Start",
              "score": 85,
              "kind": "point",
              "text": "{A} pushes a new start forward and {B} steadies the ground under your feet. The best month to begin studying or working toward a qualification.",
              "tip": "Set a small budget for learning first — it keeps you going."
            },
            {
              "m": 4,
              "label": "Apr",
              "emoji": "🌸",
              "kw": "Blossoming Action",
              "score": 86,
              "kind": "point",
              "text": "{A} brightens your head line and speeds up decisions. Move your spring plans into real action now and your progress jumps.",
              "tip": "Finish at least one delayed call or proposal this month."
            },
            {
              "m": 5,
              "label": "May",
              "emoji": "🌿",
              "kw": "Ease the Pace",
              "score": 80,
              "kind": "warn",
              "text": "{A} grows stronger, so your will runs ahead of your stamina. Check the life line’s signals — fatigue and sleep — first.",
              "tip": "Leave a 10-minute rest gap between appointments."
            },
            {
              "m": 6,
              "label": "Jun",
              "emoji": "🌧️",
              "kw": "Rainy Inner Season",
              "score": 75,
              "kind": "warn",
              "text": "{A} and {B} clash this month, so impatience comes easily. Your heart line can turn sensitive — pause a beat before you speak.",
              "tip": "Move your bedtime 30 minutes earlier and protect your energy first."
            },
            {
              "m": 7,
              "label": "Jul",
              "emoji": "🌊",
              "kw": "Recalibrate on Water",
              "score": 78,
              "kind": "point",
              "text": "{B} turns heavy and body and mind slow down. Your wealth line is steady, so focus on reviewing fixed costs rather than new spending.",
              "tip": "Set a spending cap for holidays and big purchases in advance."
            },
            {
              "m": 8,
              "label": "Aug",
              "emoji": "🌡️",
              "kw": "Slow Down in the Heat",
              "score": 74,
              "kind": "warn",
              "text": "{A} is hottest this month. Rushing brings slips and burnout together, so lower your speed with the steadiness of your head line.",
              "tip": "Double-check any contract or big decision, and push new work to September."
            },
            {
              "m": 9,
              "label": "Sep",
              "emoji": "🍂",
              "kw": "Gate of Harvest",
              "score": 88,
              "kind": "point",
              "text": "The cooler air turns {A}’s heat into real results. Work prepared since spring shows its fruit, and your wealth line draws new offers.",
              "tip": "Take out that one-page proposal you prepared this month."
            },
            {
              "m": 10,
              "label": "Oct",
              "emoji": "🌕",
              "kw": "The Finest Harvest",
              "score": 90,
              "kind": "point",
              "text": "The best month of the year: {A} brightens both your wealth line and head line. Finish delayed work and catch new chances now.",
              "tip": "Thank someone who helped you and say yes to new deals and offers."
            },
            {
              "m": 11,
              "label": "Nov",
              "emoji": "🍁",
              "kw": "Warm Wrap-up",
              "score": 86,
              "kind": "point",
              "text": "{B} ties up what you built all year. Your heart line softens, making it a good month for time with family and close bonds.",
              "tip": "Keep one day empty before the year-end calendar fills up."
            },
            {
              "m": 12,
              "label": "Dec",
              "emoji": "🕯️",
              "kw": "Tidy & Prepare",
              "score": 80,
              "kind": "point",
              "text": "{A} settles down and the year invites calm reflection. Tidying what you finished and learned makes next year’s sketch sharp.",
              "tip": "Narrow next year’s plan to three things and start light."
            }
          ]
        }
      },
      ganji: {
        stems: ['Gap', 'Eul', 'Byeong', 'Jeong', 'Mu', 'Gi', 'Gyeong', 'Sin', 'Im', 'Gye'],
        branches: ['ja', 'chuk', 'in', 'myo', 'jin', 'sa', 'o', 'mi', 'sin', 'yu', 'sul', 'hae'],
        animals: ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig'],
        animalsHan: ['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'],
        elems: { wood: 'Wood (木)', fire: 'Fire (火)', earth: 'Earth (土)', metal: 'Metal (金)', water: 'Water (水)' },
        yearLabel: '{year} {stem}{branch} ({stemHan}{branchHan}) · Year of the {animal}',
        yearShort: '{year} {stem}{branch}',
        tileTitle: '{year} · Year of the {animal}\nFlow',
        tileDesc: 'My Palm × {yearShort} <span class="nb">({elPair})</span>',
        eyebrow: '{emoji} {yearLabel} · Flow',
        zodiac: '{emoji} Year of the {animal} ({animalHan})',
        groundTitle: 'My Palm × {yearShort} ({elPair}) · Year Flow',
        groundIntro: 'Your four palm lines — Life, Wealth, Head and Heart — are a fixed map. Each year, the energy of its heavenly stem and earthly branch flows over them to shape that year’s reading. {yearLabel} carries the energy of {A} and {B}.',
        groundLines: [
          { k: 'life', tag: 'Life line', sub: 'Stamina · daily rhythm', text: '{A} lifts your vitality, while {B} keeps your daily rhythm steady.' },
          { k: 'wealth', tag: 'Wealth line', sub: 'Practical · money sense', text: '{A} opens a door to new income, while {B} helps you keep what you save.' },
          { k: 'head', tag: 'Head line', sub: 'Focus · analysis', text: '{A} speeds up your decisions, while {B} helps you avoid slips.' },
          { k: 'heart', tag: 'Heart line', sub: 'Empathy · connection', text: '{A} opens the way you express feelings, while {B} keeps your bonds comfortable.' }
        ],
        groundNote: 'A reference reading that layers traditional heavenly-stem and earthly-branch energy over your four palm lines.'
      },
      sheetLoginTitle: 'Sign in',
      sheetLoginBody: '<div class="sheet-hero"><span class="sheet-emoji">✨</span><h3>Connected at official launch</h3><p>One <strong>Byeolbyeol account</strong> signs you in to Byeolbyeol Saju, Byeolbyeol Tarot and Byeolbyeol Palm. This is a pre-launch free preview, so every menu works without signing in.</p></div><div class="auth-chips"><span>G Google</span><span>✉️ Email</span></div><p class="sheet-small">At launch this connects through Supabase auth, and the ⭐ Star wallet is shared by all three apps.</p>',
      sheetTermsTitle: 'Terms of Use',
      sheetTermsBody: '<p class="legal-updated">Effective: December 27, 2026</p><p>These terms set the conditions and procedures for using Byeolbyeol Palm (the "Service", <a href="https://songeum.bbsaju.com" target="_blank" rel="noopener">https://songeum.bbsaju.com</a>), operated by <strong>Byeolbyeol Studio</strong> (the "Company"), and the rights, duties and liabilities between the Company and users. Byeolbyeol Palm shares one sign-in account and ⭐ Star wallet with Byeolbyeol Saju and Byeolbyeol Tarot, and these terms apply to the Byeolbyeol Palm service.</p><h3>1. Purpose and definitions</h3><p>These terms govern the rights, duties and responsibilities of the Company and users in connection with use of the Service. <strong>User</strong>: a person using the Service under these terms. <strong>Account</strong>: sign-in identity created via email, Google or Kakao login and shared across the Byeolbyeol family of services. <strong>⭐ Stars</strong>: in-service currency purchased or granted free (e.g. friend invites) and used for paid readings. <strong>Paid content</strong>: digital content opened with Stars, such as the Precision Palm Reading, Deep Dive analyses, Palm Match and yearly flow readings.</p><h3>2. Effect and changes of these terms</h3><p>These terms take effect when posted on the Service. The Company may revise them within the limits of applicable law and will announce revisions on this page at least 7 days before the effective date (30 days before for changes that are disadvantageous or material to users). If you do not agree to a revision, you may stop using the Service and request withdrawal.</p><h3>3. What the Service provides</h3><p>Byeolbyeol Palm is an AI-based precision palm reading service from one palm (hand) photo. It includes Today’s Palm Energy (free), My Precision Palm Reading (four lines), Deep Dive analysis, Palm Match (comparing two people’s palms), the yearly flow reading, the Archive (reading text saved on your device, up to 50 items), result cards (1080×1350 PNG) to save and share, and the morning palm alert setting. The Service is offered in Korean, English, Japanese and Traditional Chinese. The Company may change, add to or suspend the content, features or pricing of the Service.</p><h3>4. AI-based content notice and disclaimer</h3><p>All palm readings are <strong>AI-based (Google Gemini Vision API, etc.) entertainment, self-reflection and reference content generated automatically from traditional palmistry and algorithms</strong>, not a human consultation. No person reviews each reading, and we do not guarantee accuracy or completeness. They are <strong>not medical or health diagnosis, treatment or prescription, psychological counseling, or legal, investment, financial or tax advice</strong>; they are non-medical, non-investment and non-legal reference content. They must not be used as a basis for major decisions requiring professional judgment in health, law, investment or finance; please consult the relevant professional for important decisions. The Company is not liable for decisions or damages based on readings except in cases of intent or gross negligence, and remains liable for damages caused by its own fault under applicable law.</p><h3>5. Current status (free preview)</h3><p>Before official launch the Service is provided as a <strong>free preview</strong>; no payment is charged at present. Prices and payment integration for paid items shown (e.g. 1 Star ₩990, 2 Stars ₩1,900, 10+1 Stars ₩9,900) will apply at official launch, and the withdrawal and refund provisions below apply from the launch of paid payments. During the free preview you can try the Service with sample palm readings.</p><h3>6. Accounts</h3><p>At official launch you may sign up with email, Google or Kakao login. Children under 14 may not sign up without a legal guardian’s consent. You are responsible for keeping your account safe and may not transfer, lend or fraudulently use it. Losses caused by failure to manage your account are your responsibility.</p><h3>7. Stars: purchase and use</h3><p>Stars can be used across Byeolbyeol Saju, Byeolbyeol Tarot and Byeolbyeol Palm. Prices and packs of paid Stars (e.g. 1 Star ₩990, 2 Stars ₩1,900, 10+1 Stars ₩9,900) follow the payment screen. Free Stars (events, invite bonuses; up to 5 friends per day for the inviter) are not refundable, and the Company may deduct free Stars first when refunding. Stars are valid for 1 year from purchase or grant date (paid and bonus Stars alike); unused paid Stars are handled under the refund rules when you withdraw your membership.</p><h3>8. Withdrawal of offer and refunds (Article 17 of the E-Commerce Act)</h3><p><strong>(1) Unused paid Stars</strong>: You may withdraw your offer (full refund) within <strong>7 days of purchase</strong> if the Stars are unused. If some were used, we refund the <strong>unused balance in proportion to the amount paid</strong> (e.g. bought 11 Stars for ₩9,900, used 3 → refund ₩7,200 for the remaining 8).<br /><strong>(2) Digital content already opened</strong>: <strong>Withdrawal is in principle restricted once provision (viewing) of the reading result has begun</strong>, including the Precision Palm Reading, Deep Dive analyses and Palm Match. The Company informs you before payment and obtains your consent. If a system error or other fault of the Company prevents normal viewing, we restore all Stars or refund 100% of the payment. If the reading never started or generation failed, Stars are not deducted or are fully restored.<br /><strong>(3) How to request</strong>: Email <a href="mailto:help.bbstudio@gmail.com">help.bbstudio@gmail.com</a> or <a href="mailto:bbsaju.help@gmail.com">bbsaju.help@gmail.com</a> with the purchase time, payment method and reason. We process requests without delay within business days; the time for a refund to appear may vary by card issuer or payment gateway.</p><h3>9. Palm photos: handling and submission rules</h3><p>Your palm (hand) photo is used only for the reading and is <strong>deleted immediately after analysis</strong>, never stored on a server (see the Privacy Policy for details). You may upload only <strong>your own palm photo or one taken with proper consent</strong>; you may not upload photos that infringe another person’s portrait or copyright, or photos containing faces, ID documents or sensitive personal information. When you upload another person’s palm photo for Palm Match, you must have their consent; rights and responsibility for the photo you upload rest with you. The Company may refuse analysis or limit results if a photo appears to infringe rights or is inappropriate. Photos are never saved on result cards or in the Archive.</p><h3>10. Prohibited conduct</h3><p>You must not: (1) use another person’s information or photos without permission or infringe their rights; (2) earn or use Stars through fraudulent means such as repeated or duplicate sign-ups, another person’s identity, false or self-invites, or automated entry of invite codes; (3) interfere with the Service or access or use it abnormally; (4) copy, distribute, modify, reverse engineer, scrape or commercially use the Service’s software or content without authorization; (5) upload photos or information for illegal, obscene, violent, discriminatory or defamatory purposes; or (6) violate applicable law or public order and morals. For violations, after advance notice (or afterward in urgent cases) the Company may restrict use, reclaim fraudulently earned Stars or terminate the agreement, and may take civil or criminal action.</p><h3>11. Youth protection</h3><p>Byeolbyeol Palm’s content is wholesome reference content for users of all ages. Children under 14 may not sign up without a legal guardian’s consent, and users under 19 should talk with a guardian before relying on a reading for an important decision.</p><h3>12. Intellectual property and no unauthorized copying</h3><p>All intellectual property in the Service — design, illustrations, logo, trademarks, palm diagrams, palmistry explanations, reading text, result cards and software — belongs to the Company or its rightful owners. Apart from personal, non-commercial use, you may not copy, distribute, modify, create derivative works from, scrape or commercially use the content or provide it to third parties without the Company’s prior written consent; violations may lead to restrictions and civil or criminal action. Result cards you save personally may be used for personal purposes only.</p><h3>13. Changes, suspension and limitation of liability</h3><p>The Company may change the content, features or pricing of the Service or suspend it, announcing this in advance where possible. The Service may be interrupted by events beyond our control such as natural disasters, system maintenance, network failures or outages of external AI services such as Google Gemini. The Company is not liable for damages from use of the Service except in cases of intent or gross negligence, and remains liable for damages caused by its own fault under applicable law. The Company follows the Consumer Dispute Resolution Standards (Fair Trade Commission).</p><h3>14. Disputes and governing law</h3><p>These terms are governed by and construed under the laws of the Republic of Korea. Disputes arising from use of the Service will be resolved in good faith; if unresolved, either party may bring the matter before the competent court under applicable law. Users may also apply for consumer dispute mediation under the Consumer Framework Act (including the Consumer Dispute Mediation Committee).</p><h3>15. Business information and customer center</h3><p>Trade name: <strong>Byeolbyeol Studio</strong> (별별스튜디오) · Representative: Park Hee-kyung · Service: Byeolbyeol Palm (songeum.bbsaju.com) · Business Registration No.: 882-25-02271 · Address: 801/802, Donggyeong Plaza, 262 Aenggogae-ro, Yeonsu-gu, Incheon, Republic of Korea · Mail-Order Sales Report No.: to be entered after issuance · Customer center: <a href="tel:+821080829466">+82-10-8082-9466</a> · <a href="mailto:help.bbstudio@gmail.com">help.bbstudio@gmail.com</a> / <a href="mailto:bbsaju.help@gmail.com">bbsaju.help@gmail.com</a>. The mail-order sales report number will be updated on this page as soon as it is complete.</p>',
      sheetPrivacyTitle: 'Privacy Policy',
      sheetPrivacyBody: '<div class="policy-highlight"><span>🔒</span><div><strong>Palm photos are deleted right after analysis</strong><p>Palm photos are never stored on a server. They vanish the moment the reading ends. Neither the result card nor the Archive holds a photo.</p></div></div><p class="legal-updated">Last updated: December 27, 2026</p><p>Byeolbyeol Palm (the "Service", <a href="https://songeum.bbsaju.com" target="_blank" rel="noopener">https://songeum.bbsaju.com</a>) is operated by <strong>Byeolbyeol Studio</strong> and shares one sign-in account and ⭐ Star wallet with Byeolbyeol Saju and Byeolbyeol Tarot. We handle personal information as follows.</p><h3>1. Information we collect and how palm photos are handled</h3><p><strong>Palm photos (when you take or choose a photo)</strong>: used only for the AI palm reading and <strong>deleted immediately after analysis</strong>. They are not stored on any server, database, Archive or result card; during this pre-launch preview they are previewed only inside your browser memory.<br /><strong>Sign-in (at official launch)</strong>: email address, social account identifier (UID), nickname, profile photo (if provided), access records (IP address, device, browser, time of access).<br /><strong>⭐ Stars, invites and Archive (at official launch)</strong>: Star balance and earn/use history, invite code and referral records, Archive save history.<br /><strong>Palm Match</strong>: your and the other person’s palm photos (each deleted immediately after analysis, never stored), hand selection (left or right) and the comparison result.<br /><strong>Web push notifications (only when you turn notifications on)</strong>: browser push subscription endpoint URL, encryption keys (p256dh and auth), time zone, preferred notification time, language, device and browser information (User-Agent), and notification on/off and delivery records.<br /><strong>Paid payments (once a PG is connected)</strong>: product, amount, payment and refund records (details processed by the payment gateway).<br /><strong>Inquiries</strong>: email address and message.</p><p>There are no paid charges during the free preview before official launch. Archive items, display settings and alert settings are <strong>stored only in your browser (localStorage)</strong> (Archive: reading text only, up to 50 items, 0 photos). After official launch, sign-in and ⭐ Star details and web push subscription details are stored in Supabase, and when you use AI palm reading your palm photo is sent to the Google Gemini Vision API and discarded right after analysis, as described in section 4.</p><h3>2. Purposes of collection and use</h3><p>To generate and display AI palm readings, compare palms for Palm Match, provide result cards and the Archive, keep you signed in and manage your account, check, earn and use Stars shared by Byeolbyeol Saju, Byeolbyeol Tarot and Byeolbyeol Palm, provide friend invites, send the morning palm alert (when enabled), answer inquiries, prevent fraudulent use and invite abuse, keep the Service stable and comply with law, and process payments and refunds once paid payments launch.</p><h3>3. Retention, use period and deletion</h3><p><strong>Palm photos</strong>: discarded immediately after analysis and never stored on a server. They are also removed from memory at once when you tap “Clear photo” or leave the page.<br /><strong>Member details, Stars and invite records</strong>: deleted without delay when you withdraw your membership. However, we keep records for the periods required by law: contract or withdrawal-of-offer records 5 years, payment and supply records 5 years, consumer complaints or dispute records 3 years (E-Commerce Act), and website access logs 3 months (Protection of Communications Secrets Act).<br /><strong>Archive and settings stored in your browser</strong>: deleted immediately when you clear them on screen or clear browser site data.<br /><strong>Web push subscription details</strong>: delivery stops (is disabled) when you turn notifications off, and they are deleted without delay together with your account when you withdraw your membership. Clearing browser site data also cancels the browser subscription.<br />Palm photos sent for AI analysis are not stored separately by us.</p><h3>4. Third-party sharing, processing entrustment and overseas transfer</h3><p>We do not share personal information with third parties except as required by law. We entrust processing and transfer overseas as below (over encrypted HTTPS).<br /><strong>Supabase, Inc.</strong> — sign-in authentication, account and Star database, storing web push subscription details — email, social identifier, nickname, profile photo, Star records, invite records, web push subscription details (push endpoint, encryption keys, time zone, preferred notification time, language, device information) — Supabase cloud data centers (serving region), until account deletion.<br /><strong>Google LLC (Gemini Vision API)</strong> — AI analysis of palm photos — palm (hand) photo, hand selection (left or right) — Google data centers including the US; discarded right after analysis and not stored separately by us.<br /><strong>GitHub, Inc. (GitHub Pages)</strong> — static website hosting — access IP, device and browser information — GitHub data centers including the US.<br /><strong>Cloudflare, Inc.</strong> — domain DNS, CDN and security (HTTPS) delivery — access IP, device and browser information — Cloudflare data centers including the US.<br /><strong>Browser push services (Google FCM, Apple, Mozilla, Microsoft, etc.)</strong> — delivery of web push notifications (when enabled) — push subscription endpoint, encrypted notification content — each provider’s infrastructure countries, at the time of sending.</p><p>You may refuse overseas transfer; in that case photo-based features such as AI palm reading and Palm Match may be unavailable. Free content that does not send a palm photo (such as Today’s Palm Energy) remains available. When you choose Google or Kakao sign-in, that provider authenticates you and shares your email, identifier, nickname and profile photo with us.</p><h3>5. AI-generated content notice</h3><p>All palm readings are <strong>AI-based content generated automatically by AI (Google Gemini Vision API, etc.), traditional palmistry and algorithms</strong>, not a human consultation. No person reviews each reading, and we do not guarantee accuracy or completeness. They are for entertainment, self-reflection and reference only and must not be used as a basis for medical, legal, investment or financial decisions.</p><h3>6. Archive (localStorage), cookies and web push</h3><p><strong>Archive</strong>: reading text only is stored on your device (localStorage), up to 50 items, and <strong>no photos are stored (0 photos stored)</strong>. Large text, language, today’s palm type and morning alert on/off and time settings are also stored in your device’s localStorage and can be deleted at any time.<br /><strong>Cookies and ads</strong>: we use Google Analytics (GA4) to understand aggregate visits. No personally identifiable information or reading inputs are sent. We use no advertising cookies. If we introduce Google AdSense or other third-party advertising, we will explain the cookies used, the third party’s practices and how to turn off personalized ads in this policy and obtain your consent beforehand.<br /><strong>Web push</strong>: we do not currently send web push notifications; the morning palm alert setting is stored only in your device’s localStorage and is not sent to any server. If we introduce web push after official launch, we will explain the subscription details collected, the delivery service and overseas transfer beforehand and obtain your consent.</p><h3>7. Your rights and how to request deletion</h3><p>You may access, correct or delete your personal information or request suspension of processing at any time. Palm photos are deleted immediately when you tap “Clear photo” or leave the page; Archive items can be deleted directly with “Delete” or by clearing browser site data. For membership withdrawal (account and personal data deletion) or access, correction or suspension requests, email <a href="mailto:help.bbstudio@gmail.com">help.bbstudio@gmail.com</a> or <a href="mailto:bbsaju.help@gmail.com">bbsaju.help@gmail.com</a>; after verifying your identity we will process it without delay within business days and let you know the result. You may also contact the Personal Information Infringement Report Center (privacy.kisa.or.kr) or the Personal Information Dispute Mediation Committee (kopico.go.kr).</p><h3>8. Children under 14</h3><p>We do not intentionally collect personal information from children under 14. A child under 14 needs a legal guardian’s consent to sign up, and the guardian may request access, correction, deletion or suspension of processing of the child’s personal information. If we learn that we have collected a child’s personal information, we delete it without delay.</p><h3>9. Safety measures</h3><p>We restrict administrator access, encrypt data in transit (HTTPS), apply Supabase row-level security (RLS) and review security regularly. Palm photos are not stored on a server and are deleted from memory right after analysis; web push subscription details are protected by RLS so only your own row can be accessed, and are deleted automatically when you withdraw your membership. We keep and review access logs of our personal data systems to prevent alteration and leakage.</p><h3>10. Privacy officer and customer center</h3><p>Operator: <strong>Byeolbyeol Studio</strong> (별별스튜디오) · Representative and privacy officer: Park Hee-kyung · Business Registration No.: 882-25-02271 · Address: 801/802, Donggyeong Plaza, 262 Aenggogae-ro, Yeonsu-gu, Incheon, Republic of Korea · Customer center: <a href="tel:+821080829466">+82-10-8082-9466</a> · <a href="mailto:help.bbstudio@gmail.com">help.bbstudio@gmail.com</a>, <a href="mailto:bbsaju.help@gmail.com">bbsaju.help@gmail.com</a>. The mail-order sales report number will be posted on this page immediately after issuance.</p><h3>11. Effective date and changes</h3><p>This policy is effective from December 27, 2026. It may be revised as the Service or applicable laws change, and updates are posted on this page. Material changes affecting your rights will be announced at least 7 days before they take effect (30 days for significant changes).</p>',
      sheetInviteTitle: 'Share a Star',
      sheetInviteBody: '<div class="sheet-hero"><span class="sheet-emoji">🎁</span><h3>Share a star with a friend</h3><p>When a friend logs in for the first time via your link, <strong>you both get ⭐ 1 Star</strong>. The inviter earns up to 5 friends a day.</p><div class="invite-daily"><span class="invite-daily-badge">Up to 5 friends/day</span></div><p class="invite-cond">New first-time login via link · Resets daily (KST) · No lifetime cap</p></div><button class="btn primary" type="button" disabled>Create invite link (at launch)</button><p class="sheet-small">Available as soon as sign-in opens.</p>',
      installHeroTitle: 'Install App on Home Screen', installNowBtn: '📲 Install now', installNowNote: 'Tap the button below and the install prompt appears right away.', toastInstalled: '✅ Installed on your Home Screen!', installInAppTitle: "You can't install from inside this app", installInAppDesc: 'In-app browsers (KakaoTalk, Instagram, etc.) block adding to the Home Screen. Open in Chrome and you can install in one tap.', installOpenChrome: 'Open in Chrome →', installInAppTip: "If Chrome doesn't open, tap ⋮ at the top right → Open in browser → Chrome.", installConfirm: 'OK',
      sheetInstallTitle: '📲 Install App on Home Screen',
      sheetInstallBody: '',
      sheetOk: 'OK',
      deep: {
        eyebrow: '✨ Go Deeper',
        title: 'Four-Line Deep Analysis',
        sub: 'One line at a time — hook, timing, strengths, traps and a hands-on checklist',
        moreLabel: 'Deeper read',
        tipsLabel: 'Routine to start today',
        locked: function (n) { return 'Open the full deep dive with ⭐ ' + n + (n > 1 ? ' Stars' : ' Star'); },
        sampleBtn: 'Try it now (free preview)',
        sampleBtnAll: 'Open all four previews (free preview)',
        sampleBtnOpened: 'Preview open · free preview',
        sheetFoot: 'At launch the full deep dive opens after payment · this is a pre-launch free preview.',
        bundleName: 'All Four Deep Dives',
        bundleDesc: 'Life · Wealth · Head · Heart deep dives in one bundle',
        bundleStrike: '$3.96 if bought separately',
        bundleSale: '$1.99 for all four!',
        bundlePrice: '⭐ 2 Stars · $1.99',
        bundleSave: 'Save 52% · all four at once',
        bundleSheetNote: 'Four deep dives bought separately cost 4 Stars ($3.96); in one bundle they are 2 Stars ($1.99).',
        hookLabel: 'This palm is made for someone like you',
        previewLabel: 'What your palm shows',
        flowLabel: 'Flow by timing',
        strengthsLabel: 'Your palm’s top 3 strengths',
        trapsLabel: '2 trap patterns to watch',
        trapsSub: 'This is when you shake most easily!',
        checklistLabel: '3 hands-on checklist items',
        checklistSub: 'A routine to start today · tick them off one by one',
        nextLabel: 'Curious about the next line?',
        nextBtn: function (name) { return 'Open ' + name; },
        nextBundleLabel: 'See all four deep dives in one bundle'
      },
      daily: {
        eyebrow: '✨ Today’s Palm Energy',
        title: 'Today’s Palm Energy',
        sub: 'Mon–Sun × the 7 planetary mounts of the palm · Free',
        free: 'Free',
        kwLabel: 'Today’s vibe keyword',
        luckLabel: 'Lucky action',
        cautionLabel: 'One caution',
        colorLabel: 'Lucky color',
        ctaLead: 'What about the {mount} on your palm?',
        ctaBtn: '⭐ 1 Star Precision Palm Reading',
        notify: {
          title: 'Morning Palm Alert',
          subOff: "Daily at {time} · Free today's palm delivered to you",
          subOn: 'Arrives daily at {time} · Real delivery at official launch',
          stateOn: 'ON',
          stateOff: 'OFF',
          timeLabel: 'Alert time',
          switchAria: 'Turn the daily morning palm alert on or off',
          toastOn: 'Morning palm alerts are on · real delivery at official launch',
          toastOff: 'Morning alert turned off',
          toastTime: '⏰ Alert time set to {time}',
          hours: { '07:00': '7:00 AM', '08:00': '8:00 AM', '09:00': '9:00 AM', '10:00': '10:00 AM', '12:00': '12:00 PM', '18:00': '6:00 PM', '20:00': '8:00 PM', '21:00': '9:00 PM' }
        },

        typeHead: "My Palm Type",
        typeSub: "Your palm is a fixed map; today’s energy shifts with the weekday’s planetary mount and the week’s flow. Pick your palm type and today’s line updates right away.",
        typeLineLabel: "Today’s line",
        typeToast: "Saved your palm type",
        types: [ {id:"life",emoji:"🌿",name:"Deep Life Line",desc:"Stamina · daily energy"}, {id:"wealth",emoji:"🪙",name:"Straight Wealth Line",desc:"Practical · money sense"}, {id:"head",emoji:"🧭",name:"Straight Head Line",desc:"Focus · analysis"}, {id:"heart",emoji:"💗",name:"Soft Heart Line",desc:"Empathy · connection"} ],
        typeLines: { life:"With your deep Life Line, today’s energy is “{kw}”. Keep a steady pace — a glass of water and a 10-minute walk will keep your energy up.", wealth:"With your straight Wealth Line, today’s energy is “{kw}”. Check one small expense and your practical side pays off today.", head:"With your straight Head Line, today’s energy is “{kw}”. Pick one task and focus for 25 minutes — the block will clear.", heart:"With your soft Heart Line, today’s energy is “{kw}”. A warm first hello keeps a good connection close today." },
        mountTitle: 'Today’s planetary mount',
        mountWhereLabel: "Where",
        mountMeaningLabel: "Meaning",
        mountRoutineLabel: '10-second palm press · today’s action',
        "weekdays": [{"day": "Sunday", "planet": "Sun"}, {"day": "Monday", "planet": "Moon"}, {"day": "Tuesday", "planet": "Mars"}, {"day": "Wednesday", "planet": "Mercury"}, {"day": "Thursday", "planet": "Jupiter"}, {"day": "Friday", "planet": "Venus"}, {"day": "Saturday", "planet": "Saturn"}],
        "mounts": [
          {"emoji": "☀️", "name": "Mount of Sun", "where": "The pad just below your ring finger", "meaning": "Shine · popularity · achievement", "variants": [{"kw": {"emoji": "🌟", "word": "Your moment to shine", "line": "What you do today gets noticed. Rather than stepping out first, gather what you finished and show it clearly — recognition will follow bit by bit."}, "action": "Press the Sun mount under your ring finger gently with your thumb for 10 seconds, and breathe out while thinking, “I’m doing well.”", "caution": "Hide your credit behind too much modesty and the chance hides with it. Don’t skip a simple “I did it.”", "color": {"name": "Gold Yellow", "hex": "#F7C95C"}}, {"kw": {"emoji": "🏆", "word": "On your stage", "line": "If you have to speak or present in front of others, today is the day. You’ll shine as much as you prepared, so rehearse one last time out loud."}, "action": "Pinch the Sun mount lightly between your thumb and index finger and rub it for 10 seconds. A warm palm lifts your confidence.", "caution": "Wanting to look good too hard can wear you out. Today’s goal is to shine at one thing only.", "color": {"name": "Warm Sunflower", "hex": "#FFD36B"}}, {"kw": {"emoji": "☀️", "word": "A sunlit day", "line": "Your face looks brighter than usual and people start the conversation first. One easy smile brings today’s luck."}, "action": "Stroke below your ring finger in small circles for 10 seconds, then smile at yourself in the mirror.", "caution": "The better you feel, the more plans you say yes to. Pick just one and focus.", "color": {"name": "Apricot Peach", "hex": "#F6B98A"}}, {"kw": {"emoji": "✨", "word": "A day of recognition", "line": "Someone notices the talent you’ve been hiding. Say thanks, and accept the compliment honestly."}, "action": "Press the Sun mount for 10 seconds, then write one thing you want to be praised for where you can see it.", "caution": "Don’t lean too much on others’ approval — the first person to recognize you is you.", "color": {"name": "Lemon Cream", "hex": "#FFE9A8"}}, {"kw": {"emoji": "🎉", "word": "Something to celebrate", "line": "A good day to celebrate your own win. Naming even a small achievement and praising it makes the glow last."}, "action": "Press the Sun mount under your ring finger for 10 seconds, then say out loud, “I did well!”", "caution": "Comparing with others dims your light. Compare only with yesterday’s you.", "color": {"name": "Sunflower Gold", "hex": "#F6C343"}}, {"kw": {"emoji": "📸", "word": "A frame to remember", "line": "Photos and notes turn out especially lovely today. Keep one shot of a moment you love."}, "action": "Tap the Sun mount for 10 seconds, then save today’s favorite moment as a photo or a note.", "caution": "Don’t tire yourself decorating only for likes — keeping it because you love it is enough.", "color": {"name": "Golden Apricot", "hex": "#F4B860"}}, {"kw": {"emoji": "🌟", "word": "Your turn in the spotlight", "line": "In a group, your words carry weight today. If you’ve prepared something to say, bring it up once."}, "action": "Press the Sun mount for 10 seconds, stretch your neck long, and drop your shoulders easy — your voice comes out clearer.", "caution": "Don’t rush for attention; speak looking into one person’s eyes.", "color": {"name": "Champagne Gold", "hex": "#E8C97A"}}, {"kw": {"emoji": "🎤", "word": "When expression lands", "line": "Your face and tone carry your heart better than words today. Show your thanks brightly."}, "action": "Circle-press below your ring finger for 10 seconds and give the mirror a bright smile.", "caution": "A stiff face can be misread. Lift the corners of your mouth a little.", "color": {"name": "Honey Yellow", "hex": "#FFD86B"}}]},
          {"emoji": "🌙", "name": "Mount of Moon", "where": "Outer edge below your pinky", "meaning": "Intuition · emotion · rest", "variants": [{"kw": {"emoji": "🌙", "word": "Quiet intuition", "line": "The feeling you can’t quite explain is unusually accurate today. Trust your first instinct more than your calculations."}, "action": "Rub the Moon mount on the outer edge below your pinky slowly with your thumb for 10 seconds. Close your eyes and breathe out long.", "caution": "Following feelings alone can make you forget an important appointment. Set one alarm.", "color": {"name": "Sky Blue", "hex": "#9CCBE8"}}, {"kw": {"emoji": "💧", "word": "Emotional tides", "line": "Both joy and gloom roll in bigger than usual. Like a wave, they pass — you don’t have to believe every feeling today."}, "action": "Press the Moon mount downward for 10 seconds. Rest one hand on your chest and breathe slowly three times.", "caution": "Feelings deepen late at night. If thoughts keep chaining, write them down and go to sleep.", "color": {"name": "Lavender Purple", "hex": "#B7A4E0"}}, {"kw": {"emoji": "🛌", "word": "Recharge time", "line": "You notice today that your mind is tired before your body is. Cut your to-do list in half and add a 20-minute nap or a quiet stare."}, "action": "Press the Moon mount gently for 10 seconds, turn off your screen, and look out the window for a minute.", "caution": "If ‘things to do’ keep popping up while resting, it isn’t rest. Leave today deliberately empty.", "color": {"name": "Moonlight Blue", "hex": "#C7D8F0"}}, {"kw": {"emoji": "🎧", "word": "A night for imagination", "line": "An idea different from usual passes by. Note it the moment it comes — it will be a big help later."}, "action": "Rub the Moon mount for 10 seconds and listen to one favorite song while jotting what comes to mind.", "caution": "Don’t stay only in imagination — start one small piece of it for real today.", "color": {"name": "Midnight Lilac", "hex": "#D9D4F2"}}, {"kw": {"emoji": "🌊", "word": "Reading hearts", "line": "You see people’s moods even when they don’t say a word today. One gentle line about it deepens the bond."}, "action": "Sweep the Moon mount downward for 10 seconds, then check the face of someone nearby and ask softly how they are.", "caution": "Tuning in to everyone too much drains you — take care of your own heart first.", "color": {"name": "Deep Sky Blue", "hex": "#7FB3D9"}}, {"kw": {"emoji": "🎨", "word": "Senses in bloom", "line": "Writing, drawing, music — things that hold feeling go well today. Note one color that pops into mind."}, "action": "Rub the Moon mount for 10 seconds and express today’s mood as one color or one word.", "caution": "Don’t polish feelings only to look pretty; accept them as they are.", "color": {"name": "Lavender Mist", "hex": "#C7B6E8"}}, {"kw": {"emoji": "🌙", "word": "A moonlit walk", "line": "A good day to walk quietly alone. Air and silence settle thoughts that wouldn’t sort out."}, "action": "Press the Moon mount for 10 seconds, then take a slow 10-minute walk nearby in the evening.", "caution": "If gloomy thoughts come while walking, put all your attention on your breath.", "color": {"name": "Midnight Blue", "hex": "#5C7CA6"}}, {"kw": {"emoji": "🫧", "word": "Emptying the heart", "line": "You may feel moved for no reason today. Feelings that haven’t cried yet get lighter when poured onto paper."}, "action": "Press the Moon mount softly for 10 seconds, jot three lines of thoughts, then cross them out.", "caution": "Don’t blame yourself for mood swings — one good sleep changes tomorrow.", "color": {"name": "Silver Blue", "hex": "#B8CBE0"}}]},
          {"emoji": "🔥", "name": "Mount of Mars", "where": "Inside the palm, around your head line", "meaning": "Courage · decision · drive", "variants": [{"kw": {"emoji": "🔥", "word": "Push once more", "line": "Courage rises for something you’ve been hesitating on. You win today by starting first, even without perfect timing."}, "action": "Press the Mars mount on the inner palm beside your head line firmly for 10 seconds, then release. Rotate your wrist once.", "caution": "Pushing too fast sharpens your tone. Say the conclusion kindly first.", "color": {"name": "Flame Red", "hex": "#D9534F"}}, {"kw": {"emoji": "⚡", "word": "Quick decision", "line": "Decide one postponed choice today and your mind will feel lighter. If you’re torn between two, pick one within three minutes."}, "action": "Press the Mars mount for 10 seconds, then clench your fist tight and let it go loose with an exhale.", "caution": "Speed alone invites small slips. Double-check once before starting.", "color": {"name": "Maple Red", "hex": "#E86A5A"}}, {"kw": {"emoji": "🛡️", "word": "Steady courage", "line": "Even if you have to say something hard, you have the calm strength to do it today. Say it politely but clearly."}, "action": "Sweep across the inner palm around the head line for 10 seconds while putting what you need to say into one sentence.", "caution": "Don’t hold it in and pour it out all at once — share hurts briefly as they come.", "color": {"name": "Terracotta", "hex": "#C2604C"}}, {"kw": {"emoji": "🚀", "word": "Full drive", "line": "Moving your body — exercise or tidying — goes unusually well today. Push one thing all the way through."}, "action": "Press the Mars mount for 10 seconds, lift your shoulders, drop them loose, and breathe out long.", "caution": "Eagerness can overdo it and make tomorrow heavy. Give 80% today.", "color": {"name": "Rose Coral", "hex": "#F29A8E"}}, {"kw": {"emoji": "🏃", "word": "Body moves first", "line": "A good day to turn a pondered idea into action. Lace up your shoes and open the door first."}, "action": "Press the Mars mount for 10 seconds, then rotate your waist and shoulders once each.", "caution": "A busy body with a rushed mind tires you. Breathe, then move.", "color": {"name": "Scarlet Orange", "hex": "#E8603C"}}, {"kw": {"emoji": "⚔️", "word": "Courage to stand firm", "line": "There’s a moment to state your view clearly today. Lower your voice and speak evenly — it gains strength."}, "action": "Press the Mars mount beside your head line for 10 seconds and sum up what you need to say in three words.", "caution": "Words meant to win can hurt the bond. Swallow once, then speak.", "color": {"name": "Brick Red", "hex": "#C4443A"}}, {"kw": {"emoji": "🔥", "word": "Ignite the drive", "line": "The urge to learn or take on something new burns today. One first step is enough."}, "action": "Press the Mars mount for 10 seconds and search one thing you’ve wanted to learn — grab the first clue.", "caution": "Don’t light several fires at once. Pick one and watch it for a week.", "color": {"name": "Orange Red", "hex": "#F2703E"}}, {"kw": {"emoji": "🧗", "word": "One step higher", "line": "Even a slightly heavy goal is within reach today. Say “one more” and add a little push."}, "action": "Press the Mars mount firmly for 10 seconds while stretching. Write down just one goal.", "caution": "Pushing past your limit brings strain. Listen to your body’s signal right away.", "color": {"name": "Sunset Red", "hex": "#D95D4A"}}]},
          {"emoji": "💬", "name": "Mount of Mercury", "where": "Right below your pinky finger", "meaning": "Communication · money · deals", "variants": [{"kw": {"emoji": "💬", "word": "Words that land", "line": "Conversation flows. Send one postponed message today and you’ll get a pleasant reply."}, "action": "Tap the Mercury mount right under your pinky lightly with your thumb for 10 seconds, then send one message.", "caution": "A light joke may be heard differently. Write it once more, kinder.", "color": {"name": "Mint Teal", "hex": "#4FBFAE"}}, {"kw": {"emoji": "🪙", "word": "A sense for the deal", "line": "Buying, selling, setting appointments, small negotiations align today. State what you want in numbers — it lands more precisely."}, "action": "Press the Mercury mount for 10 seconds, then note one figure from your wallet or bank account to check today.", "caution": "Impulse buying comes easily. Leave the cart overnight.", "color": {"name": "Deep Teal", "hex": "#3FA796"}}, {"kw": {"emoji": "🗣️", "word": "A witty line", "line": "You’re the one who can break an awkward mood with a single line. Don’t hold back the wit that pops into your head."}, "action": "Tap the Mercury mount for 10 seconds, then think of one person to thank today.", "caution": "When words speed up, the point gets buried. Keep it to one short sentence.", "color": {"name": "Sky Mint", "hex": "#BDE6DD"}}, {"kw": {"emoji": "🎯", "word": "Clear communication", "line": "A good day to clear misunderstandings before they pile up. One question — “Did I get that right?” — is enough."}, "action": "Press the Mercury mount for 10 seconds, then read the first sentence of your message out loud.", "caution": "Don’t rush a late reply. They have their own pace, too.", "color": {"name": "Olive Green", "hex": "#8CA86B"}}, {"kw": {"emoji": "📝", "word": "A clearing talk", "line": "A good day to bring up a postponed conversation. Jot a short note and speak calmly — misunderstanding clears."}, "action": "Press the Mercury mount for 10 seconds and write what you want to say in one line.", "caution": "Don’t drag in all the past; say only today’s point.", "color": {"name": "Mint Green", "hex": "#6FD0B8"}}, {"kw": {"emoji": "💰", "word": "A feel for numbers", "line": "Small money math lines up unusually well today. Sorting receipts or subscriptions reveals hidden spending."}, "action": "Tap the Mercury mount for 10 seconds and check one subscription that leaves this month.", "caution": "Don’t wave off small amounts; write one line in your ledger.", "color": {"name": "Emerald Teal", "hex": "#2B9E8A"}}, {"kw": {"emoji": "🤝", "word": "Deal made", "line": "A good day to set appointments or negotiate terms. Offer a fair line first."}, "action": "Press the Mercury mount for 10 seconds and say your terms once in numbers.", "caution": "Don’t leave a promise only in words — send one line to confirm.", "color": {"name": "Cool Mint", "hex": "#9ADBD0"}}, {"kw": {"emoji": "📞", "word": "A welcome call", "line": "Be the one who reaches out first today. A short hello to an old connection brings a glad reply."}, "action": "Lightly tap the Mercury mount for 10 seconds and send “How have you been?” to one person on your mind.", "caution": "Don’t let reply speed shake you; reaching out alone is enough.", "color": {"name": "Spring Green", "hex": "#7CC6A8"}}]},
          {"emoji": "👑", "name": "Mount of Jupiter", "where": "Right below your index finger", "meaning": "Goals · leadership · opportunity", "variants": [{"kw": {"emoji": "👑", "word": "Make the first offer", "line": "Proposing the direction first works in your favor today. Put one small suggestion on the table before others do."}, "action": "Press the Jupiter mount under your index finger slowly with your thumb for 10 seconds. As you breathe out, picture one goal for today.", "caution": "Leading well can turn into carrying everything alone. Split roles in half.", "color": {"name": "Royal Purple", "hex": "#6B5BD2"}}, {"kw": {"emoji": "🎯", "word": "See the big picture", "line": "A good day to look three months ahead rather than at what’s right in front of you. Set the direction and today’s small tasks get lighter."}, "action": "Press the Jupiter mount for 10 seconds, then write one thing you want to achieve this year on paper.", "caution": "Big goals delay the first step. Decide only one step you can do today.", "color": {"name": "Navy Deep", "hex": "#334A78"}}, {"kw": {"emoji": "🌱", "word": "Seeds of opportunity", "line": "A small good chance passes by more than usual. Keep your mind open enough to answer, “I’ll give it a try.”"}, "action": "Press the Jupiter mount for 10 seconds, then think of one mentor or senior you’re grateful for.", "caution": "Don’t let good words drain you — keep margin in your own schedule too.", "color": {"name": "Satellite Purple", "hex": "#7E6BD8"}}, {"kw": {"emoji": "💡", "word": "A leader’s one line", "line": "Your talent for putting people at ease shows today. Offer one good question instead of the answer."}, "action": "Press below your index finger for 10 seconds and prepare one good question to ask your team or family.", "caution": "Words meant to help can sound like nagging. Say it only once.", "color": {"name": "Gold Yellow", "hex": "#F7C95C"}}, {"kw": {"emoji": "🧭", "word": "Set the direction", "line": "When options crowd you, one clear standard shows the answer. Picture your single most important value."}, "action": "Press the Jupiter mount for 10 seconds and note the one standard that matters most in today’s choice.", "caution": "Deciding by someone else’s standard brings regret. Hear your own voice first.", "color": {"name": "Indigo Blue", "hex": "#4E5EA6"}}, {"kw": {"emoji": "🌟", "word": "Influence", "line": "Your words and actions ripple out kindly today. One small practice becomes a good example for your team or family."}, "action": "Press the Jupiter mount for 10 seconds and pick one action you’d want to show someone today.", "caution": "Don’t drop your own tasks caring for everyone — set priorities first.", "color": {"name": "Royal Blue", "hex": "#3B4B9E"}}, {"kw": {"emoji": "🚪", "word": "An open door", "line": "A new person or proposal comes in today. Don’t shut the door — leave it open with “Tell me more.”"}, "action": "Press the Jupiter mount for 10 seconds and hear someone out fully today.", "caution": "The better the offer, the more carefully you check the terms before deciding.", "color": {"name": "Gold Lilac", "hex": "#B59CE0"}}, {"kw": {"emoji": "🏗️", "word": "Lay the foundation", "line": "Break a big goal into small pieces and today’s task turns clear. Pull out just one piece."}, "action": "Press the Jupiter mount for 10 seconds and split one goal into three steps — write the first.", "caution": "Don’t tire drawing the big picture only; focus on today’s one piece.", "color": {"name": "Deep Violet", "hex": "#5A4A9E"}}]},
          {"emoji": "💗", "name": "Mount of Venus", "where": "The plump pad below your thumb", "meaning": "Love · charm · vitality", "variants": [{"kw": {"emoji": "💗", "word": "Charm in bloom", "line": "Your charm shows easily today without much effort. Add one favorite scent or color."}, "action": "Cup the plump Venus mount below your thumb with your palm for 10 seconds. Lower your hand once it feels warm.", "caution": "Good mood makes overspending easy. Set one budget first.", "color": {"name": "Rose Pink", "hex": "#F4A6B8"}}, {"kw": {"emoji": "🌹", "word": "The warmth of love", "line": "Reach out to someone precious first and your heart reaches them better than usual today. Short is enough if it’s sincere."}, "action": "Stroke the Venus mount for 10 seconds, then send a short hello to one person you miss.", "caution": "Don’t measure their reaction. Sending your feeling is already enough.", "color": {"name": "Coral Rose", "hex": "#F29A8E"}}, {"kw": {"emoji": "🍑", "word": "A spoonful of stamina", "line": "Your body feels light and recovers fast today. Eat something good and take one walk — your energy comes back."}, "action": "Press the Venus mount for 10 seconds and slowly drink a glass of warm water.", "caution": "Feeling great and filling every schedule makes tomorrow tiring. Leave one slot empty.", "color": {"name": "Cream Ivory", "hex": "#F4E8CC"}}, {"kw": {"emoji": "🌸", "word": "A tender glance", "line": "You notice the small changes in the people beside you first today. One compliment grows the bond a step."}, "action": "Press the Venus mount for 10 seconds, then tell that person one thing you’re grateful for today.", "caution": "Decide not to expect anything in return. Even without it, your heart is already warm.", "color": {"name": "Berry Plum", "hex": "#D98BA6"}}, {"kw": {"emoji": "💐", "word": "A grateful heart", "line": "A good day to show feeling to someone you appreciate. A small gift or one message stays a long time."}, "action": "Cup the Venus mount for 10 seconds and send a short warm note to one person you’re grateful for.", "caution": "Try not to expect a reaction after expressing — sending it is enough.", "color": {"name": "Peach Blossom", "hex": "#F7B3A6"}}, {"kw": {"emoji": "🍓", "word": "A sweet rest", "line": "A good day to comfort yourself with a favorite snack and warm tea. Pause and savor the taste."}, "action": "Press the Venus mount for 10 seconds and sip a cup of your favorite tea slowly.", "caution": "Sweetness is fine, but sugar adds up — one cup is enough.", "color": {"name": "Strawberry Rose", "hex": "#EE8FA1"}}, {"kw": {"emoji": "💃", "word": "Charm in your move", "line": "Your gestures and expressions come alive with charm today. Wear something comfortable and walk bright."}, "action": "Rub the Venus mount for 10 seconds, open your shoulders, stand tall, and take three steps.", "caution": "Over-watching others’ eyes makes you stiff. Comfortable suits you best.", "color": {"name": "Hot Pink", "hex": "#E97CA8"}}, {"kw": {"emoji": "🧖", "word": "Care for skin and body", "line": "A good day to look after yourself in the mirror. A five-minute wash or stretch clears your mood."}, "action": "Press the Venus mount softly for 10 seconds and cup your cheeks with warm palms.", "caution": "Don’t let looks comparison hurt you — praise today’s you.", "color": {"name": "Rose Beige", "hex": "#F0C9C0"}}]},
          {"emoji": "🪐", "name": "Mount of Saturn", "where": "Right below your middle finger", "meaning": "Focus · order · prudence", "variants": [{"kw": {"emoji": "🪐", "word": "Dig one well", "line": "The day shines when you focus on one thing instead of many. Turn off distracting notifications for now."}, "action": "Press the Saturn mount under your middle finger firmly with your thumb for 10 seconds. Breathe, then pick just one thing for today.", "caution": "Perfectionism can stop you from even starting. 80% is enough.", "color": {"name": "Warm Gray", "hex": "#8C8375"}}, {"kw": {"emoji": "🗂️", "word": "A clean sweep", "line": "Postponed paperwork, piled-up messages, small things on your desk sort out well today. Ten minutes of tidying clears your head."}, "action": "Press the Saturn mount for 10 seconds, then tidy one spot on your desk for three minutes.", "caution": "Nostalgia while tidying eats time. Set a 10-minute timer.", "color": {"name": "Sage Gray", "hex": "#6B705C"}}, {"kw": {"emoji": "🧱", "word": "One careful step", "line": "Things to double-check may multiply more than big decisions. Moving one at a time without rushing keeps you steady."}, "action": "Press the Saturn mount for 10 seconds and write up to three things to check before deciding.", "caution": "Excess worry blocks today’s flow. Note the worry, then rest a moment.", "color": {"name": "Charcoal Gray", "hex": "#4B5563"}}, {"kw": {"emoji": "⏳", "word": "A calm finish", "line": "Finishing works better than starting today. Complete one postponed task and your mind lightens."}, "action": "Press the Saturn mount for 10 seconds, pick one postponed task, and do just 15 minutes of it.", "caution": "Don’t try to do it all alone — ask around once if you get stuck.", "color": {"name": "Olive Green", "hex": "#8CA86B"}}, {"kw": {"emoji": "📚", "word": "Dig deep", "line": "Going deep on one topic sticks better than skimming. Immerse for just 30 minutes today."}, "action": "Press the Saturn mount for 10 seconds and pick one thing to focus on for 30 minutes.", "caution": "Don’t tire over perfect preparation — after 20 minutes, just try.", "color": {"name": "Earth Brown", "hex": "#8C7A65"}}, {"kw": {"emoji": "🧹", "word": "Clear it out", "line": "Tossing one unused thing clears your mood too. Open just one drawer."}, "action": "Press the Saturn mount for 10 seconds, open one drawer, and pick one thing you don’t use.", "caution": "Don’t mourn what you let go — imagine what fills the empty space.", "color": {"name": "Stone Gray", "hex": "#7F8A8F"}}, {"kw": {"emoji": "🕰️", "word": "Keep time", "line": "Keeping your time earns trust more than usual today. Leave five minutes early."}, "action": "Press the Saturn mount for 10 seconds and set an alarm 5 minutes before today’s appointment.", "caution": "If you’ll be late, send one line ahead. That alone is enough.", "color": {"name": "Deep Slate", "hex": "#566370"}}, {"kw": {"emoji": "🔒", "word": "Solid trust", "line": "When words match actions, trust builds today. Keep one small promise for sure."}, "action": "Press the Saturn mount for 10 seconds and write one small promise you’ll keep today.", "caution": "Too many promises can’t all be kept. Pick exactly one.", "color": {"name": "Olive Stone", "hex": "#9AA37C"}}]}
        ],
        "cycleTag": "Same mount each week · 8-week rotating reading",
        "months": [
          {"label": "Jan", "emoji": "❄️", "line": "In this first month of the new year, start one small habit as if carving it into your palm."},
          {"label": "Feb", "emoji": "🌱", "line": "In February, shake off the winter hush and write one line of a plan that makes your heart flutter."},
          {"label": "Mar", "emoji": "🌸", "line": "In March, as blossoms open, send a first spring hello to a bond or promise left waiting."},
          {"label": "Apr", "emoji": "🌿", "line": "In April, like fresh grass, tend one small challenge gently and let it grow."},
          {"label": "May", "emoji": "☀️", "line": "In May, let the brighter sun widen the spare room in your heart by one more step."},
          {"label": "Jun", "emoji": "🏖️", "line": "In June, slip a cool breath between busy days, like a breeze off the water."},
          {"label": "Jul", "emoji": "🍉", "line": "In July, pick one small joy sweet enough to refresh you, like a slice of summer fruit."},
          {"label": "Aug", "emoji": "🌻", "line": "In August, face one direction like a sunflower and bloom with everything you have."},
          {"label": "Sep", "emoji": "🍂", "line": "In September, tidy the season behind you and tie a light knot on one thing you have carried."},
          {"label": "Oct", "emoji": "🍁", "line": "In October, as the leaves turn, add one more warm color to your days."},
          {"label": "Nov", "emoji": "🧣", "line": "In November, wrap yourself and those near you in one cozy, scarf-warm word."},
          {"label": "Dec", "emoji": "🎄", "line": "As December closes the year, tuck away one more moment that made you shine."}
        ],
        "evidenceTitle": "Palmistry basis",
        "evidenceText": "Traditional Eastern and Western palmistry pairs each of the seven days with one of the seven planetary mounts of the palm. Sunday = Mount of Sun (under the ring finger), Monday = Mount of Moon (outer edge below the pinky), Tuesday = Mount of Mars (inner palm), Wednesday = Mount of Mercury (below the pinky), Thursday = Mount of Jupiter (under the index finger), Friday = Mount of Venus (below the thumb), Saturday = Mount of Saturn (under the middle finger). Reading the mount for today’s weekday shows the energy that flows best for the day.",
        mapHint: "The 7 planetary mounts of the palm · tap one to explore",
        mapToday: "Today",
        mapAria: "Choose one of the 7 planetary mounts",
        mountShort: ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"],
        dayShort: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
        pillLabels: ["Sun", "Moon", "Mars", "Mercury", "Jupiter", "Venus", "Saturn"],
        keywords: [
          { emoji: '🌿', word: 'Quiet Momentum', line: 'You do not have to rush today; things move at their own pace. Focus on one thing and you will go further than you think.' },
          { emoji: '✨', word: 'Bright Decision', line: 'Settle one small choice you have been putting off, and your mind will feel lighter today.' },
          { emoji: '💧', word: 'Easy Flow', line: 'It is fine if plans bend a little. A curving path often brings a better view.' },
          { emoji: '🔥', word: 'Warm Start', line: 'Take just one small step on something you postponed. A tiny start keeps its warmth for a long time.' },
          { emoji: '🕊️', word: 'One Beat of Ease', line: 'Take one breath before you answer, and your words will come out gentler today.' },
          { emoji: '🌸', word: 'Kind Gaze', line: 'A day to notice the small changes in someone beside you first.' },
          { emoji: '🪙', word: 'Steady Savings', line: 'Small savings and small habits suit you especially well today. Habits beat numbers.' },
          { emoji: '🧭', word: 'Center Yourself', line: 'Instead of swaying with every voice, recall your own one standard. The answer gets clearer.' },
          { emoji: '🌤️', word: 'Clear Out', line: 'Empty one spot you have been keeping, and space opens for fresh energy.' },
          { emoji: '🍀', word: 'Small Luck', line: 'A chance word, or a road you usually pass, may bring a welcome little opportunity.' },
          { emoji: '💪', word: 'Solid Recovery', line: 'It is okay to feel a bit tired. Resting enough is a good choice today, too.' },
          { emoji: '🎨', word: 'Dress Your Day', line: 'Add one favorite color or scent, and the texture of the day changes.' }
        ],
        luck: [
          'Drink a glass of water and stretch for a minute by the window',
          'Send a short hello to one person you have been meaning to text',
          'Clear one spot on your desk for three minutes',
          'Take a slow 10-minute walk after lunch',
          'Say thank you out loud once',
          'Write down the three things you want to do today',
          'Sip a warm cup of tea slowly',
          'Tidy one receipt out of your wallet',
          'Listen to one favorite song all the way through',
          'Pick out tomorrow’s outfit ahead of time',
          'Take one photo with someone close to you',
          'Before bed, recall one thing you did well today'
        ],
        caution: [
          'Words may speed up. Pause a beat before speaking.',
          'Watch impulse spending. Let online carts sit overnight.',
          'Do not carry other people’s chores as your own. Draw a line.',
          'If late-night thoughts keep looping, write them down and sleep.',
          'A little less caffeine will keep your mind calmer.',
          'Add five spare minutes to your appointments.',
          'When tired, postpone big decisions.',
          'Do not swallow every expectation. The other person may not read your mind.',
          'Look away from the screen for a moment and gaze far off.',
          'Comparison will tire you out today. Remember only your own pace.',
          'Rushing brings small mistakes. Check one more time.',
          'Even a usual task — stop at a reasonable point today.'
        ],
        colors: [
          { name: 'Warm Apricot', hex: '#F6B98A' },
          { name: 'Emerald Green', hex: '#0F766E' },
          { name: 'Gold Yellow', hex: '#F7C95C' },
          { name: 'Sky Blue', hex: '#9CCBE8' },
          { name: 'Lavender Purple', hex: '#B7A4E0' },
          { name: 'Rose Coral', hex: '#F29A8E' },
          { name: 'Mint Teal', hex: '#4FBFAE' },
          { name: 'Cream Ivory', hex: '#F4E8CC' },
          { name: 'Deep Navy', hex: '#334A78' },
          { name: 'Olive Green', hex: '#8CA86B' },
          { name: 'Berry Plum', hex: '#9B5A7A' },
          { name: 'Sky Mint', hex: '#BDE6DD' }
        ]
      },
      /* photo quality & clarity (v2) */
      qHead: '📊 Photo quality check',
      qHeadSub: 'Checked on this device only · 0 sent to a server',
      qChecking: 'Looking at your photo…',
      qBright: 'Brightness',
      qBrightGood: 'Good',
      qBrightDark: 'Too dark',
      qBrightBright: 'Too bright',
      qSharp: 'Sharpness',
      qSharpGood: 'Sharp',
      qSharpSoft: 'A little blurry',
      qSharpBlur: 'Shaky — retake',
      qContrast: 'Framing & contrast',
      qContrastGood: 'Lines stand out',
      qContrastLow: 'Low contrast',
      qMetricBright: function (v) { return 'Brightness ' + v + '%'; },
      qMetricSharp: function (v) { return 'Sharp index ' + v; },
      qMetricContrast: function (v) { return 'Contrast ' + v + '%'; },
      qAllGood: 'Your palm lines show well! Go ahead with this photo ✨',
      qAdviceTitle: 'Try this for a clearer photo',
      qAdviceDarkPalm: 'Too dark · In daylight by a window, open your palm and take it again',
      qAdviceBright: 'Too bright · Avoid glare on your hand and shoot in slightly shaded daylight',
      qAdviceSoft: 'A little blurry · Hold still for a second and take it again',
      qAdviceBlur: 'Shaky · Rest your elbow, open your palm and take it again',
      qAdviceContrastPalm: 'In daylight by a window, open your palm and take it again',
      qRetry: '📷 Choose again',
      qContinue: '✨ Enhance & continue',
      enhLabel: 'Palm clarity enhance',
      enhAria: 'Choose palm clarity enhance mode',
      enhOriginal: 'Original',
      enhEnhance: '✨ Clear enhance',
      enhEdge: '🔍 Line emphasis',
      enhRec: 'Recommended',
      enhNoteOriginal: 'The photo exactly as you chose it',
      enhNoteEnhance: 'Contrast + 3×3 sharpen to bring out the palm lines',
      enhNoteEdge: 'Black-and-white high-contrast edges: life, head and heart lines at a glance',
      tipsTitle: '📸 3 tips for a great shot',
      palmSuccessTips: [
        { t: 'Natural light, no shade', d: 'By a window, with no shadows across the palm' },
        { t: 'Open palm, level with camera', d: 'Stretch your fingertips and keep parallel' },
        { t: 'Avoid glare', d: 'Skip bright reflections and flash on your hand' }
      ],
      /* manual palm-type backup (no photo needed) */
      manualTitle: 'Photo not working out?',
      manualSub: 'Tap just three palm lines to get a reading without a photo',
      manualOpen: '🤲 Pick palm-line types directly',
      manualClose: 'Close',
      manualCount: function (n) { return n + '/3 selected · only the lines you pick change the reading'; },
      manualBtn: '✨ Read with these types',
      manualNeedPick: 'Pick at least one palm line',
      manualResultLabel: 'Palm Reading · Direct pick',
      manualResultChip: 'Direct pick reading',
      manualPickedTitle: 'Your picked palm types',
      manualSummary: 'Read from the palm types you picked instead of a photo.',
      manualResultNote: '✨ Read from the <strong>palm types you picked</strong> instead of a photo · only text is saved in Archive',
      manualGroups: [
        { key: 'life', emoji: '🌿', name: 'Life Line', sub: 'Vitality · Energy' },
        { key: 'head', emoji: '🧭', name: 'Head Line', sub: 'Thought · Focus' },
        { key: 'heart', emoji: '💗', name: 'Heart Line', sub: 'Feelings · Bonds' }
      ],
      manualOptions: {
        life: [
          { id: 'life-long', label: 'Long and clear', score: 90, text: 'Your life line is long and clear. Your base energy is solid, so even after a busy stretch one day of rest brings you right back. Make sure to take that breather the day after a big push.' },
          { id: 'life-short', label: 'Short and faint', score: 76, text: 'Your life line looks short and faint. Short, frequent breaks suit you far better than long stretches. A 10-minute walk after lunch is the best tonic.' },
          { id: 'life-fork', label: 'Forked in two', score: 85, text: 'Your life line forks into two. You come alive when opening a new path alongside the old one. If something has been waiting on the side, start it small.' }
        ],
        head: [
          { id: 'head-straight', label: 'Runs straight', score: 87, text: 'Your head line runs straight and clean. Clear logic and practical sense make decisions fast, and you see things through.' },
          { id: 'head-up', label: 'Curves upward', score: 88, text: 'The end of your head line curves upward. Strong imagination and sense for beauty help you find answers in new ideas. Jot them down right away.' },
          { id: 'head-down', label: 'Curves downward', score: 81, text: 'The end of your head line curves downward. You weigh reality carefully and avoid big mistakes. When a worry drags on, write down just three points.' }
        ],
        heart: [
          { id: 'heart-long', label: 'Long and soft', score: 90, text: 'Your heart line is long and soft. You read other people’s moods first, so people stay by your side for a long time. When things are not fine, say so first.' },
          { id: 'heart-short', label: 'Short and strong', score: 83, text: 'Your heart line is short and strong. You say how you feel instead of holding it in, which keeps your heart light. Pause a beat when words come fast.' },
          { id: 'heart-chain', label: 'Chained links', score: 86, text: 'Your heart line links like a chain. Your feelings may rise and fall a little, yet that gives you a wide heart for others. On a wobbly day, talk briefly with someone close.' }
        ]
      }
    },

    ja: {
      "htmlLang": "ja",
      "docTitle": "星々手相 — 精密手相占い",
      "docDesc": "手のひらに書かれたわたしだけの星 — 手のひら写真1枚で見る精密手相占い。手相写真は分析後すぐに削除 · サーバーに保存しません。",
      "brand": "星々手相",
      "langBtn": "日本語",
      "login": "ログイン",
      "sibLabel": "星々ファミリー",
      "switchAria": "アプリを切り替え",
      "langAria": "言語を選択",
      "sib1": "四柱",
      "sib2": "タロット",
      "sib3": "手相",
      "backHome": "ホームへ",
      "home": "ホームへ",
      "heroTitle1": "手のひらに書かれた",
      "heroTitle2": "わたしだけの星",
      "heroTitle3": "を読む",
      "privacyChip": "写真は保存しません",
      "bigTitle": "大文字",
      "bigDesc": "メニューは1列に、文字も1.2倍",
      "bigOn": "オン",
      "bigOff": "オフ",
      "bigAria": "大文字モードのオン・オフ",
      "menuHead": "何を読んでみましょうか？",
      "menuHeadSub": "今日も気軽に ✦",
      "palmTitle": "自分の手相を精密鑑定",
      "palmDesc": "生命線・財運線・頭脳線・感情線の4本を精密に",
      "dailyTitle": "今日の手相エネルギー",
      dailyDesc: "月〜日 × 手のひら7大惑星の丘 · 今日の手相エネルギー無料",
      "compatTitle": "手相相性",
      "compatDesc": "二人の手相で見る相性",
      "y2027Title": "2027 丁未年\n運の流れ",
      "y2027Desc": "手相で見る新年の強み・注意点",
      "tagFree": "無料",
      "tagStar1": "⭐ 星1個 · ¥150",
      "tagCompat": "⭐ 星2個 · ¥300",
      "tagY2027": "⭐ 星1個 · ¥150",
      "archiveTitle": "保存ボックス",
      "archiveCountFmt": "{n}件",
      "archiveHomeSub": "保存した手相鑑定 · 写真は保存しません",
      "archiveDesc": function (n) { return n > 0 ? '保存した鑑定 ' + n + '件 · 写真は保存しません' : '保存した鑑定はここでいつでも読み返せます'; },
      "inviteTitle": "星をシェア",
      "inviteDesc": "1人ごとに両方 ⭐ 星1個！ · 1日最大5人",
      "inviteBadge": "正式オープン時",
      "installTitle": "ホーム画面にアプリを追加",
      "installSub": "ストア不要・ワンタップですぐ開けます",
      "installBtn": "📲 ホーム画面にアプリを追加",
      "installSheetDesc": "ストア不要・ワンタップですぐ開けます",
      "guideIosTitle": "iPhone（Safari）で追加する方法",
      "guideIos1": "下の「共有」ボタンをタップ",
      "guideIos2": "「ホーム画面に追加」をタップ",
      "guideIosNote": "右上の「追加」を押すとホーム画面に追加されます。",
      "guideIosInApp": "カカオトーク・Instagramなどのアプリ内の場合は、先に共有 →「Safariで開く」を押してください。",
      "guideAndroidTitle": "Androidで追加する方法",
      "guideAndroid1": "右上の「⋮」または下の「≡」メニュー",
      "guideAndroid2": "「インストールとショートカットの作成」または「ホーム画面に追加」",
      "guideAndroidNote": "メニュー名はブラウザによって少し異なる場合があります。",
      "guideDesktopTitle": "パソコンのブラウザで追加する方法",
      "guideDesktop1": "アドレスバー右のインストールアイコン、または「⋮」メニュー",
      "guideDesktop2": "「アプリをインストール」を選択",
      "guideDesktopNote": "デスクトップからアプリのように開けます。",
      "footerTerms": "利用規約",
      "footerPrivacy": "プライバシーポリシー",
      "footerDisclaimer": "本手相鑑定はAIを活用した伝統解釈ベースの参考コンテンツであり、医学的・科学的な診断ではありません。",
      "footerPrivacyNote": "手相写真は分析後すぐに削除 · 保存しません",
      "footerContact": "お問い合わせ help.bbstudio@gmail.com",
      "footerCopy": "© 2026 星々手相 (songeum.bbsaju.com)",
      "palmEyebrow": "✋ 自分の手相を精密鑑定",
      "palmCaptureH": "手のひらをガイドに合わせてください",
      "palmCaptureSub": "手相の線がよく見えるように手を広げてください",
      "priceLabel": "⭐ 星1個 · ¥150",
      "priceNote": "リリース前の無料プレビュー · 正式オープン時に決済",
      "priceAria": "自分の手相精密鑑定の料金案内を見る",
      "payTitle": "⭐ 自分の手相精密鑑定 · 決済予定のご案内",
      "payHeroPrice": "⭐ 星1個 <small>(¥150)</small>",
      "payHeroText": "正式オープン時、⭐ 星1個（¥150）で自分の手相精密鑑定がひらきます。",
      "payDraftNote": "いまはリリース前の<strong>無料プレビュー</strong>なので、実際の決済なしでそのまま体験できます。",
      "payItems": ["生命線・財運線・頭脳線・感情線の4本を精密鑑定", "手相写真は分析後すぐに消えます", "星々四柱・星々タロットと同じ ⭐ 星ウォレットを一緒に使えます"],
      "paySmall": "正式オープン時、⭐ 星は1個¥150 · 10+1個¥1,500です。4本の深掘り分析は線ごとに各星1個（¥150）、全部まとめると星2個（¥300）です。 · 有効期限 1年",
      "payContinue": "無料プレビューで続きを見る",
      "resPriceChip": "⭐ 星1個 (¥150) · 無料プレビュー",
      "handLabel": "どちらの手を見ますか？",
      "leftHand": "左手",
      "leftHandSub": "生まれ持った気質",
      "rightHand": "右手",
      "rightHandSub": "現在・未来",
      "privacyBadge": "手相写真はサーバーに保存せず、分析後すぐに消えます",
      "previewOnlyChip": "自分の端末だけでプレビュー",
      "photoPreviewAlt": "選んだ写真のプレビュー（サーバー送信なし）",
      "takePhoto": "写真を撮る",
      "pickPhoto": "アルバムから選ぶ",
      "analyzeThisPhoto": "この写真で鑑定を見る",
      "clearPhoto": "写真をすぐ消す",
      "demoBtn": "写真なしでサンプルを体験",
      "demoBtnSub": "サンプルの手相で結果をすぐ見る",
      "protoNote": "いまはリリース前の<strong>無料プレビュー</strong>なので、サンプル鑑定をお見せしています · 正式オープン時はGemini Vision AIが手相写真を読みます",
      "privacyStrip": "手相写真は分析後すぐに削除 · スマホの中だけでプレビュー · リリース前の無料プレビュー段階ではサーバーに送りません · ページを離れると写真はすぐ削除",
      "palmTips": ["手のひらを広げ、指先まで枠に収めます。", "明るい場所で影ができないように撮ります。", "手相の線がはっきり見えるのがいちばんです。"],
      "guidePalm": {
        "heart": "感情線",
        "head": "頭脳線",
        "life": "生命線",
        "wealth": "財運線"
      },
      "toastNotImage": "画像ファイル（jpg・png）を選んでください",
      "anPalmTitle": "手相の線をたどって読んでいます…",
      "anPhotoSub": "写真は分析が終わるとすぐに消えます",
      "anDemoSub": "写真なしでサンプルの手相を読んでいます",
      "scoreSmall": "総合",
      "scoreUnit": "点",
      "palmBreakTitle": "4本の手相線",
      "scoreHint": "100点満点",
      "resCompatBars": "3つの相性",
      "demoChip": "リリース前の無料プレビュー",
      "resultDemoNote": "✨ いまは<strong>リリース前の無料プレビュー</strong>で、サンプル鑑定をお見せしています · 正式オープン時はGemini Vision AIが実際の写真を分析します",
      "saveCard": "結果カードを保存",
      "saveArchive": "保存ボックスに保存",
      "savedArchive": "保存ボックスに保存済み",
      "yearGo": "{emoji} {yearShort}",
      "deepArcBadge": "深掘り · {name}",
      "deepArcBundle": "4線ぜんぶ深掘り",
      "deepArcNote": "保存ボックスに保存した深掘りを開いています · 写真は保存していません",
      "deepArcNames": {"life": "生命線", "money": "財運線", "head": "頭脳線", "heart": "感情線"},
      "deepQuickTitle": "4線の深掘りへすぐ", "deepQuickSub": "見たい線をすぐ開けます", "deepQuickBadge": "⭐ 星1個 · ¥150", "deepQuickNames": {"life":"生命線", "money":"財運線", "head":"頭脳線", "heart":"感情線"},
      "goDeep": "4本の深掘り分析",
      "goDeepSub": "線ごとに星1個 · ¥150から",
      "retakePalm": "別の手をもう一度見る",
      "retakeOtherRight": "右手も見る", "retakeOtherLeft": "左手も見る",
      "disclaimer": "本手相鑑定はAIを活用した伝統解釈ベースの参考コンテンツであり、医学的・科学的な診断ではありません。",
      "toastArchived": "保存ボックスに保存しました · 写真は保存していません",
      "toastCardSaved": "結果カードを保存しました",
      "toastCardReady": "結果カードを作成しました",
      "shareSheetTitle": "📸 結果カード",
      "shareCardNote": "写真は入れず、今日の鑑定結果だけを入れたカードです（1080×1350 PNG）。",
      "shareCardSave": "画像を保存",
      "shareCardTip": "保存できないときは、画像を長押しして写真に保存してみてください。",
      "cardEmptyTag": "写真保存0 · 結果だけのカード",
      "cardModePalm": "手相鑑定",
      "cardLeft": "左手",
      "cardRight": "右手",
      "cardOverall": "総合",
      "cardFooterPrivacy": "手相写真は分析後すぐに削除 · 写真保存 0",
      "cardBrandSub": "星々スタジオ · 精密手相鑑定",
      "close": "閉じる",
      "archiveHeadTitle": "🗂️ 保存ボックス",
      "archiveHead": "保存した鑑定",
      "archiveSub": "保存した鑑定はこの端末だけに保管されます。写真は保存しません。",
      "archiveEmpty": "まだ保存した鑑定がありません",
      "archiveEmptySub": "手相を見たあと、保存ボックスに保存してみましょう。",
      "archiveEmptyBtn": "手相を見に行く",
      "archiveOpen": "もう一度見る",
      "archiveDel": "削除",
      "archiveDeleted": "保存ボックスから消しました",
      "archiveNoPhoto": "写真なしの鑑定",
      "archiveCount": function (n) { return '全 ' + n + '件 · 最大50件'; },
      "compat": {
        "eyebrow": "💞 手相相性",
        "chip": "無料プレビュー",
        "heading": "二人の手相で見る相性",
        "sub": "一人は先に笑い、一人はワンテンポ遅れて笑う組み合わせ",
        "priceBadge": "⭐ 星2個 · ¥300",
        "priceSub": "二人の手相2枚を比較 · 正式オープン時に決済 · 写真保存0",
        "slotsTitle": "二人の手相2枚",
        "slotMe": "自分の手相",
        "slotMeSub": "まず自分の手のひら写真",
        "slotOther": "相手の手相",
        "slotOtherSub": "相性を見る相手の手のひら写真",
        "slotEmpty": "写真を追加するとここに表示されます",
        "cam": "撮影",
        "album": "アルバム",
        "remove": "削除",
        "photoAlt": "選んだ手相写真のプレビュー（サーバー送信なし）",
        "previewChip": "この端末だけのプレビュー",
        "privacyLine": "手相写真はスマホの中だけでプレビュー · 分析後またはページを離れるとすぐ削除",
        "compare": "二人の相性を比較する",
        "compareSub": "⭐ 星2個 · ¥300 · 正式オープン時に決済",
        "comparedToast": "無料プレビューで二人の手相相性を読み解きました",
        "needBoth": "二人の手相写真を追加すると比較を始めます",
        "otherGuide": "相手の手相写真を追加してください",
        "payTitle": "⭐ 手相相性 · 決済予定のご案内",
        "payHeroPrice": "⭐ 星2個 <small>(¥300)</small>",
        "payHeroText": "正式オープン時は ⭐ 星2個（¥300）で二人の手相相性がひらきます。",
        "payItems": ["自分の手相＋相手の手相、2枚を比較", "手相写真はスマホの中だけでプレビュー · 保存しません", "星々四柱・星々タロットと同じ ⭐ 星ウォレットを共有"],
        "score": 87,
        "summary": "手相はお互いに違うリズムを持っています。片方が気づかうともう片方が楽になる — 一緒にいるほど心地よくなる縁です。",
        "bars": [
        {
          "emoji": "💗",
          "name": "感情線の相性",
          "sub": "愛情・表現のしかた",
          "score": 89,
          "me": "気持ちを素直に伝え、自分から先に歩み寄るタイプ",
          "other": "受け取った気持ちをじっくり噛みしめ、ゆっくり返すタイプ",
          "text": "表現の速さは少し違っても向きは同じ — 片方が先に開けば、もう片方が長く大事にします。"
        },
        {
          "emoji": "🧠",
          "name": "頭脳線の相性",
          "sub": "考え方・決める速さ",
          "score": 86,
          "me": "要点から素早く決めてすぐ動く決断",
          "other": "あらゆる場合を丁寧に比べて安全に決める決断",
          "text": "素早い決断と慎重な検討が組み合わさります — 急ぐときほど、お互いのやり方がミスを防ぎます。"
        },
        {
          "emoji": "🌿",
          "name": "生命線・生活リズム",
          "sub": "エネルギー・一日のペース",
          "score": 85,
          "me": "朝方に近く、予定をびっしり埋めるエネルギー",
          "other": "夕方に元気が出て、のんびり休んで満たすエネルギー",
          "text": "一日のリズムは違っても、休み方は似ています — 週末に一度は「何もしない」と決めてみましょう。"
        },
        {
          "emoji": "💰",
          "name": "財運線・お金の感覚",
          "sub": "消費・貯蓄の呼吸",
          "score": 83,
          "me": "使いたいところには惜しまず先に使うタイプ",
          "other": "予備費を確保し、将来のためにコツコツ貯めるタイプ",
          "text": "使う側と貯める側が会ってバランスが取れます — 大きな出費の前だけ、お互い一度確認しましょう。"
        }
      ],
        "goodTitle": "一緒にいると良いこと",
        "goodText": "夕方の散歩、旅行の計画づくり、小さな家事の分担",
        "cautionTitle": "気をつけること",
        "cautionText": "疲れていると言葉が短くなります。ワンテンポおいてから話しましょう",
        "note": "正式オープン時は二人の手相写真で読み解きます。写真は保存されません。",
        "btnPalm": "自分の手相を先に見る",
        "btnOther": "別の手相を見る",
        "handHint": "左手＝生まれ持った気質 · 右手＝今の流れ",
        "insightLabel": "手の組み合わせインサイト",
        "barsTitle": "4つの手相ケミ",
        "combos": {
          "RR": {
            "score": 87,
            "lines": [89, 86, 85, 83],
            "title": "今の現実の相性",
            "text": "二人とも「今の流れ」を見る右手 — 今の生活・感情・目標が同じ方向を向いていて、デートや同棲、結婚など「今日の現実」を一緒に描く力が強い組み合わせです。",
            "summary": "手相はお互いに違うリズムを持っています。片方が気づかうともう片方が楽になる — 一緒にいるほど心地よくなる縁です。"
          },
          "LL": {
            "score": 88,
            "lines": [87, 88, 86, 84],
            "title": "生まれ持った本性の相性",
            "text": "二人とも「生まれ持った気質」を見る左手 — 飾らない本来の結び目が似ていて、長く見るほど心地よく、お互いの子ども時代まで理解し合えます。",
            "summary": "根っこが似た二人です。説明しなくても通じるものがあり — 時間が経つほど心地よくなる縁です。"
          },
          "LR": {
            "score": 91,
            "lines": [90, 88, 89, 87],
            "title": "生まれ持った気質 × 今の流れ、補い合う相性",
            "text": "自分の左手（生まれ持った気質）を相手の右手（今の流れ）が引き出してくれます — 生まれ持った才能を、相手が今の姿として引き出してくれる組み合わせです。",
            "summary": "生まれ持った結び目を相手の「今」が目覚めさせてくれます。一緒にいると、内側の可能性が現実へ動き出します。"
          },
          "RL": {
            "score": 90,
            "lines": [89, 90, 88, 86],
            "title": "今の流れ × 生まれ持った気質、支え合う相性",
            "text": "自分の右手（今の流れ）を相手の左手（生まれ持った気質）が支えてくれます — 今走っているペースを相手の深い本性が落ち着かせてくれる組み合わせです。",
            "summary": "今走っているペースを相手の深い根っこが受け止めてくれます。先を進んでも軸がぶれません。"
          }
        },
        "momentsTitle": "✨ 二人で輝く瞬間 TOP 3",
        "momentsSub": "日常によく出てくる場面",
        "moments": [
          {
            "t": "夜8時、今日あったことを話す瞬間",
            "d": "片方がおしゃべりすると、もう片方がうなずいて笑ってくれる — 一日の終わりが温かくなる組み合わせ"
          },
          {
            "t": "旅行の計画を立てる瞬間",
            "d": "大きな絵は片方が、細かなルートはもう片方が — 役割分担がぴたりと決まります"
          },
          {
            "t": "けんかのあと仲直りする瞬間",
            "d": "先に手を差し出す側と、すぐ笑ってくれる側が自然に生まれます"
          }
        ],
        "frictionTitle": "⚡ ぶつかりやすい瞬間と対処法",
        "frictions": [
          {
            "t": "疲れていると口数が減る瞬間",
            "d": "寂しさが生まれやすいです",
            "fix": "聞く前に10分休ませて、「あとで話してね」とひと言添える"
          },
          {
            "t": "決める速さが違うとき",
            "d": "すぐ決める側とゆっくり選ぶ側がぶつかります",
            "fix": "「明日の朝まで考える時間をちょうだい」のように期限を決めておく"
          }
        ],
        "fixLabel": "対処法",
        "flowTitle": "🗓️ 2027年の関係の流れ",
        "flow": [
          {
            "label": "上半期",
            "text": "3〜5月、一緒に新しい計画を立てるのに良い時期 — 小さな旅行や共通の目標が関係を温めます。"
          },
          {
            "label": "下半期",
            "text": "9〜11月、お互いのペースを合わせる時期 — 言葉より行動で気持ちを確かめ合います。"
          }
        ],
        "oneLineTitle": "💬 今日そのまま渡せるひと言",
        "oneLineSub": "そのままコピーして送ってみてください",
        "oneLineText": "今日笑ってくれた顔がいちばん好きだった。明日もそばにいてね。",
        "flipCta": "逆の手で相性をもう一度見る",
        "flipSub": "今：{cur} → 次：{next}"
      },
      "y2027": {
        "eyebrow": "🐑 2027 丁未年の運の流れ",
        "heading": "落ち着いて押し進めれば実りが見える一年",
        "score": 82,
        "summary": "手相の粘り強さと穏やかな回復力は{year}年によく合う流れです。急ぐ春よりも秋に光ります。",
        "seasons": [
            {
  "name": "春",
  "score": 84,
  "text": "種をまく時 — 学びと始まりに良い"
},
            {
  "name": "夏",
  "score": 76,
  "text": "スピードより体力 — コンディション管理が第一"
},
            {
  "name": "秋",
  "score": 88,
  "text": "収穫とご縁 — 先延ばしにしたことが実りにつながる"
},
            {
  "name": "冬",
  "score": 80,
  "text": "整理と充実 — 新しい計画は落ち着いて準備"
}
        ],
        "strengthsTitle": "今年の強み",
        "strengths": ["粘り強さが武器 — 頭脳線がまっすぐ伸びている", "人がついてくる安心感 — 感情線がやわらかく続いている", "漏れるお金をキャッチ — 財運線が安定している"],
        "cautionsTitle": "今年の注意点",
        "cautions": ["我慢してから一気に爆発する口調 — 小さな気持ちもすぐ言葉にしましょう", "秋の予定オーバーロード — 月に1日は空けておきましょう"],
        "note": "リリース前の無料プレビュー · 正式オープン時は自分の手相で個別分析します",
        "seasonHead": "季節ごとの流れ",
        "btnPalm": "自分の手相を見る",
        "gate": {
          "badge": "{emoji} {yearShort} 運の流れ",
          "headline": "まず自分の手相を見ると、一年の運がぴったり合います",
          "explain": "手相の4本線（生命線・財運線・頭脳線・感情線）に {yearShort}（{elPair}）の気を重ねて、12か月の流れを読みます。",
          "step1": "① 自分の手相を見る",
          "step2": "② {year} 12か月マッチング",
          "star": "（⭐ 星1個）",
          "cta": "✋ まず自分の手相を見る",
          "sample": "👀 無料プレビューを見る",
          "note": "正式オープン時は手相写真で12か月を個別分析 · いまは無料プレビューで試せます",
          "matchedPill": "✅ 自分の手相（{hand}・{score}{unit}）基準でマッチング",
          "matchedNote": "いまは無料プレビューの文面に自分の手相（{hand}・{score}{unit}）をマッチしています · 正式オープン時は実際の手相をAIが分析します"
        },
        "monthFlow": {
          "title": "📅 {year} 12か月の運の流れ",
          "hint": "{yearShort} · {elPair}",
          "lead": "わたしの手相4本線の上を、{yearLabel}の{A}・{B}の気が12か月どう流れるか、月ごとに読み解きました。月ごとのキーワード・スコア・押さえたいポイントを添えています。",
          "bestLabel": "✨ 最高の月 TOP 2",
          "careLabel": "⚠️ 注意したい月",
          "chartTitle": "12か月の気配をひと目で",
          "chartAria": "{year}年1月から12月までの運スコア棒グラフ",
          "legendPeak": "最高",
          "legendCare": "注意",
          "pointLabel": "ポイント",
          "warnLabel": "注意",
          "months": [
            {
              "m": 1,
              "label": "1月",
              "emoji": "❄️",
              "kw": "整えと帰還",
              "score": 79,
              "kind": "point",
              "text": "{A}の気が頭脳線を目覚めさせ、新年の計画をはっきりさせます。{B}の気が乱れた生活リズムをゆっくり元に戻します。",
              "tip": "今年の目標は欲張らず3つだけに絞りましょう。"
            },
            {
              "m": 2,
              "label": "2月",
              "emoji": "🌙",
              "kw": "ときめきの整理",
              "score": 81,
              "kind": "point",
              "text": "{A}の気が感情線をやわらかく温め、{B}の気が家族との時間を心地よく整えます。しばらく連絡していない人へ安否の一言を送るのに良い月です。",
              "tip": "連休の予定は半分だけにして、残りは体力回復に使いましょう。"
            },
            {
              "m": 3,
              "label": "3月",
              "emoji": "🌱",
              "kw": "芽生えと出発",
              "score": 85,
              "kind": "point",
              "text": "{A}の気が新しい始まりを後押しし、{B}の気が足元をしっかり支えます。学びや資格の勉強を始めるのに最も良い月です。",
              "tip": "学びに使う小さな予算を先に決めておくと長続きします。"
            },
            {
              "m": 4,
              "label": "4月",
              "emoji": "🌸",
              "kw": "花開く実行",
              "score": 86,
              "kind": "point",
              "text": "{A}の気が頭脳線をまっすぐ照らして決断を早めます。春に立てた計画を実際の行動に移すと、進みがぐんと良くなる月です。",
              "tip": "先延ばしにした連絡や提案を、今月中に1つは終わらせましょう。"
            },
            {
              "m": 5,
              "label": "5月",
              "emoji": "🌿",
              "kw": "ペース調整",
              "score": 80,
              "kind": "warn",
              "text": "{A}の気が強まる月で、意欲が先走り体力が追いつきにくくなります。生命線が送る疲れ・睡眠のサインを先に確認しましょう。",
              "tip": "予定の合間に10分でも休む枠を空けておきましょう。"
            },
            {
              "m": 6,
              "label": "6月",
              "emoji": "🌧️",
              "kw": "心の梅雨",
              "score": 75,
              "kind": "warn",
              "text": "{A}の気と{B}の気がぶつかり、気持ちが焦りやすい月です。感情線が敏感になりやすいので、言葉は一拍おいてから口にしましょう。",
              "tip": "睡眠時間を30分早めて、まず体力を守りましょう。"
            },
            {
              "m": 7,
              "label": "7月",
              "emoji": "🌊",
              "kw": "水の上の立て直し",
              "score": 78,
              "kind": "point",
              "text": "{B}の気が重くなり、体も心も動きが鈍くなりやすい月です。財運線は安定しているので、新しい出費より固定費の見直しに集中しましょう。",
              "tip": "休暇や大きな出費は前もって上限を決めておきましょう。"
            },
            {
              "m": 8,
              "label": "8月",
              "emoji": "🌡️",
              "kw": "暑さの中の減速",
              "score": 74,
              "kind": "warn",
              "text": "{A}の気が最も熱くなる月です。急ぐとミスと疲れが一緒に来るので、頭脳線の粘り強さでスピードを落としましょう。",
              "tip": "大事な契約・決断はもう一度確認し、新しいことは9月に回しましょう。"
            },
            {
              "m": 9,
              "label": "9月",
              "emoji": "🍂",
              "kw": "収穫の門",
              "score": 88,
              "kind": "point",
              "text": "涼しさが{A}の熱を実りに変えてくれます。春から準備したことが形になり、財運線が新しい提案を呼び込む月です。",
              "tip": "準備しておいた提案書を一枚、この月に出してみましょう。"
            },
            {
              "m": 10,
              "label": "10月",
              "emoji": "🌕",
              "kw": "最高の実り",
              "score": 90,
              "kind": "point",
              "text": "{A}の気が財運線と頭脳線を同時に照らす、一年で最高の月です。先延ばしのことを終わらせ、新しい機会をつかむのに最適です。",
              "tip": "感謝を伝えたい人に言葉を届け、新しい取引や提案に積極的に動きましょう。"
            },
            {
              "m": 11,
              "label": "11月",
              "emoji": "🍁",
              "kw": "温かい締めくくり",
              "score": 86,
              "kind": "point",
              "text": "{B}の気が一年で積み上げたものをしっかり束ねます。感情線がやわらぎ、家族や近しいご縁と時間を過ごすのに良い月です。",
              "tip": "年末の予定が詰まる前に、1日は空けておきましょう。"
            },
            {
              "m": 12,
              "label": "12月",
              "emoji": "🕯️",
              "kw": "整理と準備",
              "score": 80,
              "kind": "point",
              "text": "{A}の気が落ち着き、穏やかに一年を振り返る時期です。やり遂げたことと学んだことを整理すると、来年の下絵がはっきりします。",
              "tip": "来年の計画は3つだけに絞って軽く始めましょう。"
            }
          ]
        }
      },
      ganji: {
        stems: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'],
        branches: ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'],
        animals: ['ネズミ', 'ウシ', 'トラ', 'ウサギ', 'タツ', 'ヘビ', 'ウマ', 'ヒツジ', 'サル', 'トリ', 'イヌ', 'イノシシ'],
        animalsHan: ['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'],
        elems: { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' },
        yearLabel: '{year} {stemHan}{branchHan}年（{animalHan}年）',
        yearShort: '{year} {stemHan}{branchHan}年',
        tileTitle: '{year} {stemHan}{branchHan}年\n運の流れ',
        tileDesc: 'わたしの手相 × {yearShort}<span class="nb">（{elPair}）</span>',
        eyebrow: '{emoji} {yearLabel}の運の流れ',
        zodiac: '{emoji} {animalHan}年（{animal}）',
        groundTitle: 'わたしの手相 × {yearShort}（{elPair}）運の流れ',
        groundIntro: '手相の4本線（生命線・財運線・頭脳線・感情線）は変わらない地図。毎年めぐる天干と地支の気がその上を流れ、その年の運を作ります。{yearLabel}は{A}と{B}の気がともに流れる年です。',
        groundLines: [
          { k: 'life', tag: '生命線', sub: '体力・生活リズム', text: '{A}の気で活力がわき、{B}の気で生活のリズムが整います。' },
          { k: 'wealth', tag: '財運線', sub: '堅実・お金の感覚', text: '{A}の気が新しい収入の扉を開き、{B}の気が貯めたお金を守ります。' },
          { k: 'head', tag: '頭脳線', sub: '集中・分析力', text: '{A}の気が決断を早め、{B}の気がミスを減らします。' },
          { k: 'heart', tag: '感情線', sub: '共感・ご縁', text: '{A}の気が気持ちの表現をひらき、{B}の気がご縁を心地よく続かせます。' }
        ],
        groundNote: '伝統的な干支の気を手相の4本線に重ねて読む参考コンテンツです。'
      },
      "sheetLoginTitle": "ログイン",
      "sheetLoginBody": "<div class=\"sheet-hero\"><span class=\"sheet-emoji\">✨</span><h3>正式オープン時に連携予定です</h3><p>星々四柱・星々タロットと同じ<strong>星々アカウント</strong>ひとつでログインできます。いまはリリース前の無料プレビューなので、ログインなしでもすべてのメニューを試せます。</p></div><div class=\"auth-chips\"><span>G Google</span><span>✉️ メール</span></div><p class=\"sheet-small\">正式オープン時はSupabase認証で連携し、⭐ 星ウォレットも3つのアプリで共通です。</p>",
      "sheetTermsTitle": "利用規約",
      "sheetTermsBody": "<p class=\"legal-updated\">施行日：2026年12月27日</p><p>本規約は、<strong>星々スタジオ</strong>（以下「当社」）が運営する 星々手相（以下「本サービス」、<a href=\"https://songeum.bbsaju.com\" target=\"_blank\" rel=\"noopener\">https://songeum.bbsaju.com</a>）の利用条件・手続きおよび当社と利用者との権利・義務・責任を定めます。星々手相は星々四柱・星々タロットと同じログインアカウントと⭐星ウォレットを共有しており、本規約は星々手相のサービスに適用されます。</p><h3>1. 目的および定義</h3><p>本規約は、本サービスの利用に関し当社と利用者の権利・義務および責任事項を定めることを目的とします。<strong>利用者</strong>：本規約に従い本サービスを利用する人。<strong>アカウント</strong>：メール・Google・Kakaoログインで作られ、星々ファミリーのサービスに共通する識別情報。<strong>⭐星</strong>：有料購入またはサービスが定める方法（友だち招待など）で無償付与され、有料鑑定に使うサービス内の通貨。<strong>有料コンテンツ</strong>：⭐星を使って閲覧する手相精密鑑定・4本線の深掘り分析・手相相性・年の運気などのデジタルコンテンツ。</p><h3>2. 規約の効力および変更</h3><p>本規約はサービス画面に掲載することで効力を生じます。当社は法令に反しない範囲で規約を改定でき、施行日の7日前（利用者に不利または重大な変更は30日前）からこのページでお知らせします。変更に同意しない場合は利用を中止し退会を申請できます。</p><h3>3. サービス内容</h3><p>星々手相は、手相（手のひら）写真1枚で見るAI活用の精密手相鑑定サービスで、今日の手相エネルギー（無料）、自分の手相精密鑑定（4本線）、4本線の深掘り分析、手相相性（二人の手相の比較）、年の運気の流れ、保管庫（端末に鑑定文のみ最大50件保存）、結果カード（1080×1350 PNG）の保存・共有、朝の手相お知らせ設定などで構成されます。本サービスは韓国語・英語・日本語・繁体字中国語で提供されます。当社は本サービスの内容・機能・料金を変更し、追加または停止することがあります。</p><h3>4. AI活用コンテンツの告知および免責</h3><p>すべての手相鑑定は、人による相談ではなく<strong>AI活用（Google Gemini Vision APIなど）・伝統的な手相学の解釈・アルゴリズムにより自動生成される娯楽・自己省察・参考コンテンツ</strong>です。個別の文章を人が検収することはなく、正確性・完全性を保証しません。<strong>医学的・健康上の診断や治療・処方、心理相談、法律・投資・財務・税務の助言ではなく</strong>、非医療・非投資・非法律の参考コンテンツです。医療・法律・投資・財務など専門的な判断が必要な重大な決定の根拠として使用できず、重要な決定は必ず関連する専門家にご相談ください。当社は、鑑定を信頼して行った決定やそれによる損害について故意または重大な過失がない限り責任を負いません。ただし当社の帰責事由による損害は法令に従い責任を負います。</p><h3>5. 現在の提供状況（無料プレビュー）</h3><p>正式リリース前の<strong>無料プレビュー</strong>として提供され、現在はいかなる決済も請求されません。画面に表示される有料商品（⭐星1個 990ウォン・⭐星2個 1,900ウォン・10+1個 9,900ウォンなど）の価格と決済連携は正式リリース時に適用され、有料決済導入時から下記の申込撤回・返金規定が適用されます。現在はリリース前の無料プレビューのサンプル鑑定で本サービスを体験できます。</p><h3>6. 会員登録・アカウント管理</h3><p>正式オープン時はメール・Google・Kakaoログインで登録でき、14歳未満の児童は法定代理人の同意なしに登録できません。利用者はアカウントを安全に管理する責任があり、第三者への譲渡・貸与・不正利用はできません。アカウント管理の不注意による損失は利用者本人の責任です。</p><h3>7. ⭐星の購入・使用</h3><p>⭐星は星々四柱・星々タロット・星々手相で共通に使えます。有料⭐星の価格・構成（例：⭐星1個 990ウォン、⭐星2個 1,900ウォン、10+1個 9,900ウォン）は決済画面の表示に従います。無償付与の⭐星（イベント・友だち招待ボーナスなど、招待した側は1日最大5人）は返金対象外で、返金時は無償分から優先的に差し引くことがあります。星の有効期限は購入・付与日から1年間です（有料・無料とも共通）。退会時の未使用の有料⭐星は返金規定に従い処理されます。</p><h3>8. 申込撤回および返金（電子商取引法第17条基準）</h3><p><strong>① 未使用の有料⭐星</strong>：購入後使っていない有料⭐星は<strong>購入日から7日以内</strong>に全額の申込撤回（返金）ができます。一部使用した場合は、使用した⭐星を除いた<strong>残高を支払額に比例して返金</strong>します（例：9,900ウォンで11個購入し3個使用 → 残り8個分の7,200ウォンを返金）。<br /><strong>② 閲覧・提供が開始されたデジタルコンテンツ</strong>：手相精密鑑定・4本線の深掘り分析・手相相性など、鑑定結果の提供（閲覧）が開始された後は原則として申込撤回が制限されます。当社は決済前にこの旨を説明し同意を得ます。システムエラーなど当社の帰責事由で正常に閲覧できない場合は⭐星を全額復元するか決済額を100%返金します。鑑定開始前または生成失敗時は⭐星を差し引かないか全額復元します。<br /><strong>③ 請求方法</strong>：<a href=\"mailto:help.bbstudio@gmail.com\">help.bbstudio@gmail.com</a> または <a href=\"mailto:bbsaju.help@gmail.com\">bbsaju.help@gmail.com</a> へ購入日時・決済手段・理由をお送りください。営業日基準ですみやかに処理し、カード会社・PGの事情により実際の反映には時間がかかることがあります。</p><h3>9. 手相写真の扱いおよび入力ルール</h3><p>手相（手のひら）写真は鑑定の目的にのみ使用し、<strong>分析が終わり次第すぐに削除</strong>してサーバーには保存しません（詳細はプライバシーポリシーをご参照ください）。利用者は<strong>本人または適法な同意を得た人の手相写真</strong>のみアップロードでき、<strong>他人の写真・肖像権・著作権を侵害するもの</strong>や、顔・身分証・センシティブな個人情報が写った写真はアップロードできません。手相相性のため相手の手相写真をアップロードする場合も相手の同意が必要で、入力した写真に関する権利と責任は利用者本人にあります。当社は権利侵害や不適切な写真と判断した場合、分析を拒否したり結果の提供を制限したりすることがあります。結果カードや保管庫に写真は保存されません。</p><h3>10. 禁止行為</h3><p>利用者は次の行為をしてはなりません。① 他人の情報・写真の盗用や権利侵害、② 重複・反復登録、他人名義、虚偽・自己招待、自動化プログラムによる招待コード入力など不正な方法での⭐星の獲得・使用、③ サービス運営の妨害や異常なアクセス・利用、④ 本サービスのソフトウェア・コンテンツの無断複製・配布・改変・リバースエンジニアリング・自動収集（クローリング）・商業利用、⑤ 違法・わいせつ・暴力・差別・名誉毀損目的の写真や情報のアップロード、⑥ 関係法令または公序良俗に反する行為。違反時は事前通知後（緊急時は事後通知）に利用制限、不正獲得⭐星の回収、契約解除を行うことがあり、必要に応じて民事・刑事上の法的措置を取ることがあります。</p><h3>11. 青少年保護</h3><p>星々手相のコンテンツはすべての年代の方が利用できる健全な参考コンテンツです。14歳未満の児童は法定代理人の同意なしに会員登録できず、19歳未満の青少年は鑑定結果を重要な決定の根拠にする前に保護者と相談してください。</p><h3>12. 知的財産権および無断複製の禁止</h3><p>本サービスのデザイン・イラスト・ロゴ・商標・手のひら図・手相解説・鑑定文・結果カード・ソフトウェアなどの知的財産権は、当社または正当な権利者に帰属します。個人的・非商業的な目的以外に、当社の事前の書面同意なく複製・配布・改変・二次的著作物の作成・自動収集（クローリング）・商業利用・第三者提供はできません。違反時は利用制限および民事・刑事上の法的措置を取ることがあります。利用者が個人的に保存した結果カードは個人的な用途にのみ使用できます。</p><h3>13. サービスの変更・中断および責任の制限</h3><p>当社は本サービスの内容・機能・料金を変更したり提供を中断したりすることがあり、可能な限り事前にお知らせします。災害・システムメンテナンス・通信障害・外部AIサービス（Google Geminiなど）の障害など当社の制御を超えた事由で中断することがあります。当社は故意または重大な過失がない限り、本サービスの利用により生じた損害に責任を負わず、当社の帰責事由による損害は法令に従い責任を負います。消費者紛争解決基準（公正取引委員会告示）に従います。</p><h3>14. 紛争解決および準拠法</h3><p>本規約は大韓民国の法令に従い解釈・適用されます。本サービスの利用に関し紛争が生じた場合は、当社と利用者は誠実に協議し、解決しない場合は法令に定める管轄裁判所に提訴できます。利用者は消費者基本法に基づく消費者紛争の調停（消費者紛争調停委員会など）を申請できます。</p><h3>15. 事業者情報およびお問い合わせ</h3><p>商号：<strong>별별스튜디오</strong>（星々スタジオ） · 代表者：박희경（パク・ヒギョン） · サービス名：星々手相（songeum.bbsaju.com） · 事業者登録番号：882-25-02271 · 所在地：仁川広域市延寿区エンゴゲロ262 東慶プラザ 801号/802号 · 通信販売業届出番号：発給後記載予定 · カスタマーセンター：<a href=\"tel:+821080829466\">+82-10-8082-9466</a> · <a href=\"mailto:help.bbstudio@gmail.com\">help.bbstudio@gmail.com</a> / <a href=\"mailto:bbsaju.help@gmail.com\">bbsaju.help@gmail.com</a>。通信販売業の届出完了後、直ちに本ページへ反映します。</p>",
      "sheetPrivacyTitle": "プライバシーポリシー",
      "sheetPrivacyBody": "<div class=\"policy-highlight\"><span>🔒</span><div><strong>手相写真は分析後すぐ削除</strong><p>手相写真はサーバーに保存しません。分析が終わる瞬間にすぐ消えます。結果カードや保管庫にも写真は入りません。</p></div></div><p class=\"legal-updated\">最終更新：2026年12月27日</p><p>星々手相（以下「本サービス」、<a href=\"https://songeum.bbsaju.com\" target=\"_blank\" rel=\"noopener\">https://songeum.bbsaju.com</a>）は <strong>星々スタジオ</strong> が運営し、星々四柱・星々タロットと同じログインアカウントおよび⭐星ウォレットを共有します。個人情報は以下のとおり取り扱います。</p><h3>1. 取得する情報および手相写真の扱い</h3><p><strong>手相写真（利用者が撮影・選択した場合）</strong>：AI手相鑑定にのみ使用し、<strong>分析直後すぐに削除</strong>します。サーバー・データベース・保管庫・結果カードに保存せず、現在のリリース前の無料プレビュー段階ではブラウザのメモリ内でのみプレビューされます。<br /><strong>会員登録・ログイン（正式オープン時）</strong>：メールアドレス、ソーシャルアカウント識別子（UID）、ニックネーム、プロフィール画像（提供がある場合）、接続記録（IPアドレス・端末・ブラウザ・接続日時）。<br /><strong>⭐星・招待・保管庫（正式オープン時）</strong>：星の保有・獲得・使用履歴、招待コード・関係、保管庫の保存内容。<br /><strong>手相相性</strong>：自分の手相・相手の手相写真（それぞれ分析直後に即時削除、保存なし）、手の選択（左手・右手）と比較結果。<br /><strong>ウェブプッシュ通知（通知をオンにした場合のみ）</strong>：ブラウザが発行するプッシュ購読エンドポイントURL、通知用暗号鍵（p256dh・auth）、タイムゾーン、希望通知時刻、言語、端末・ブラウザ情報（User-Agent）、通知のオン・オフおよび配信記録。<br /><strong>有料決済導入後（PG連携後）</strong>：商品・金額、決済・返金履歴（決済代行会社が処理する情報）。<br /><strong>お問い合わせ</strong>：メールアドレス、お問い合わせ内容。</p><p>現在は正式リリース前の無料プレビューで有料決済はありません。保管庫・画面設定・お知らせ設定は<strong>ブラウザ（localStorage）にのみ保存</strong>されます（保管庫は鑑定文のみ最大50件、写真0枚）。正式オープン後はログイン・⭐星情報とウェブプッシュ購読情報がSupabaseに保存され、AI手相鑑定を使う際は手相写真が下記4のとおりGoogle Gemini Vision APIへ送信され、分析直後に破棄されます。</p><h3>2. 個人情報の取得・利用目的</h3><p>AI手相鑑定結果の生成および画面表示、手相相性の比較、結果カード・保管庫機能、ログイン状態の維持・アカウント管理、星々四柱・星々タロット・星々手相共通の⭐星の確認・獲得・使用、友だち招待機能、朝の手相お知らせの配信（通知をオンにした場合）、お問い合わせ対応、不正利用・招待あぶりの防止、サービス安定と法令上の義務の履行、有料決済導入後の決済・返金処理。</p><h3>3. 保管・利用期間および削除</h3><p><strong>手相写真</strong>：分析が終わり次第即時破棄し、サーバーには保存しません。利用者が「写真をすぐ消す」を押した場合やページを離れた場合もメモリから即時削除されます。<br /><strong>会員情報・⭐星・招待記録</strong>：会員退会時に遅滞なく破棄します。ただし法令により、契約・申込撤回の記録5年、代金決済・商品供給の記録5年、消費者苦情・紛争処理の記録3年（電子商取引法）、ウェブサイト訪問記録3か月（通信秘密保護法）を保存します。<br /><strong>保管庫・画面設定などのブラウザ保存値</strong>：画面やブラウザのサイトデータ削除ですぐに消去できます。<br /><strong>ウェブプッシュ購読情報</strong>：通知をオフにすると配信が停止（無効化）され、会員退会時に当該アカウントの購読情報が遅滞なく一緒に破棄されます。ブラウザのサイトデータを削除するとブラウザ側の購読も解除されます。<br />AIへ送信された手相写真は当社が別途保存しません。</p><h3>4. 第三者提供・業務委託・国外移転</h3><p>当社は法令に基づく場合を除き、個人情報を第三者へ提供しません。サービス提供のため以下に処理を委託し、国外へ移転します（HTTPS暗号化通信）。<br /><strong>Supabase, Inc.</strong> — ログイン認証、アカウント・⭐星DB、ウェブプッシュ購読情報の保存・照会 — メール・ソーシャル識別子・ニックネーム・プロフィール画像・⭐星・招待記録、ウェブプッシュ購読情報（プッシュエンドポイント・暗号鍵・タイムゾーン・希望通知時刻・言語・端末情報） — Supabaseデータセンター所在国（運用リージョン）、退会まで。<br /><strong>Google LLC（Gemini Vision API）</strong> — 手相写真のAI分析 — 手相（手のひら）写真、手の選択（左手・右手） — 米国などGoogleデータセンター所在国、分析直後に破棄・当社は別途保存しません。<br /><strong>GitHub, Inc.（GitHub Pages）</strong> — 静的ウェブサイトのホスティング — 接続IP・端末・ブラウザ情報 — 米国などGitHubデータセンター所在国。<br /><strong>Cloudflare, Inc.</strong> — ドメインDNS・CDN・セキュリティ（HTTPS）配信 — 接続IP・端末・ブラウザ情報 — 米国などCloudflareデータセンター所在国。<br /><strong>ブラウザのプッシュサービス（Google FCM・Apple・Mozilla・Microsoftなど）</strong> — ウェブプッシュ通知の配信（通知をオンにした場合） — プッシュ購読エンドポイント・暗号化された通知内容 — 各事業者のインフラ所在国、通知送信時点。</p><p>利用者は国外移転を拒否できますが、その場合、AI手相鑑定・手相相性など写真分析機能の利用が制限されることがあります。手相写真を送信しない無料コンテンツ（今日の手相エネルギーなど）は引き続き利用できます。Google・Kakaoログインを選ぶと、各社が認証を行いメール・識別子・ニックネーム・プロフィール画像が当社に提供されます。</p><h3>5. AI自動生成コンテンツについて</h3><p>すべての手相鑑定は、人による相談ではなく<strong>AI活用（Google Gemini Vision APIなど）・伝統的な手相学の解釈・アルゴリズムにより自動生成されるコンテンツ</strong>です。個別の文章を人が検収することはなく、正確性・完全性を保証しません。娯楽・自己省察・参考のための情報であり、医療・法律・投資・財務などの重大な決定の根拠として使用できません。</p><h3>6. 保管庫（localStorage）・クッキー・ウェブプッシュについて</h3><p><strong>保管庫</strong>：鑑定文のみを利用者の端末（localStorage）に最大50件保存し、<strong>写真は保存されません（写真保存0枚）</strong>。大きな文字・言語・今日の手相タイプ・朝のお知らせON/OFF・時刻設定も端末のlocalStorageに保存され、いつでも削除できます。<br /><strong>クッキー・広告</strong>：アクセス統計の分析にGoogleアナリティクス（GA4）を利用しています。個人を特定できる情報や入力内容は送信されません。広告クッキーは使用していません。Google AdSenseなどの第三者広告を導入する場合は、使用するクッキー、第三者の処理方式、パーソナライズ広告の停止方法を本ポリシーで事前に説明し同意を得ます。<br /><strong>ウェブプッシュ</strong>：現在はウェブプッシュ通知を配信しておらず、朝の手相お知らせ設定は端末のlocalStorageにのみ保存され、外部サーバーには送信されません。正式オープン後にウェブプッシュを導入する場合は、購読情報の取得項目、配信サービス、国外移転について事前に説明し同意を得ます。</p><h3>7. 利用者の権利および削除の請求方法</h3><p>利用者はいつでも自分の個人情報を閲覧・訂正・削除し、処理停止を請求できます。手相写真は画面の「写真をすぐ消す」またはページ離脱時に即時削除され、保管庫は画面の「削除」またはブラウザのサイトデータ削除で直接消去できます。会員退会（アカウント・個人情報の削除）や閲覧・訂正・処理停止の請求は <a href=\"mailto:help.bbstudio@gmail.com\">help.bbstudio@gmail.com</a> または <a href=\"mailto:bbsaju.help@gmail.com\">bbsaju.help@gmail.com</a> まで。本人確認後、<strong>営業日基準ですみやかに</strong>処理し結果をお知らせします。個人情報侵害の申告・相談は個人情報侵害申告センター（privacy.kisa.or.kr）、紛争調停は個人情報紛争調停委員会（kopico.go.kr）も利用できます。</p><h3>8. 14歳未満の児童の個人情報保護</h3><p>当社は14歳未満の児童の個人情報を意図的に収集しません。14歳未満の児童が会員登録するには法定代理人の同意が必要で、法定代理人は児童の個人情報の閲覧・訂正・削除・処理停止を請求できます。児童の個人情報を収集した事実を知った場合は遅滞なく破棄します。</p><h3>9. 個人情報の安全確保措置</h3><p>当社は管理者アクセスの最小化、HTTPS暗号化通信、Supabaseの行レベルセキュリティ（RLS）によるアクセス制御、定期的なセキュリティ点検を行います。手相写真はサーバーに保存せず分析直後にメモリから即時削除し、ウェブプッシュ購読情報はRLSにより本人の行のみアクセスでき、会員退会時に自動で削除されます。個人情報処理システムの接続記録を保管・点検し、改ざん・漏えいを防ぎます。</p><h3>10. 個人情報保護責任者およびカスタマーセンター</h3><p>運営：<strong>별별스튜디오</strong>（星々スタジオ） · 代表および個人情報保護責任者：박희경（パク・ヒギョン） · 事業者登録番号：882-25-02271 · 所在地：仁川広域市延寿区エンゴゲロ262 東慶プラザ 801号/802号 · カスタマーセンター：<a href=\"tel:+821080829466\">+82-10-8082-9466</a> · <a href=\"mailto:help.bbstudio@gmail.com\">help.bbstudio@gmail.com</a>、<a href=\"mailto:bbsaju.help@gmail.com\">bbsaju.help@gmail.com</a>。通信販売業届出番号は発給後すみやかに本ページに記載されます。</p><h3>11. 施行日および変更のお知らせ</h3><p>本ポリシーは2026年12月27日から施行されます。本ポリシーはサービス機能や関係法令の変更に応じて改定されることがあり、変更時はこのページに掲載します。利用者の権利に重大な変更がある場合は施行日の7日前（重大な変更は30日前）からお知らせします。</p>",
      "sheetInviteTitle": "星をシェア",
      "sheetInviteBody": "<div class=\"sheet-hero\"><span class=\"sheet-emoji\">🎁</span><h3>友だちに星をシェアしましょう</h3><p>友だちが私のリンクから初めてログインすると<strong>二人とも ⭐ 星1個</strong>をもらえます。招待した側は1日最大5人まで受け取れます。</p><div class=\"invite-daily\"><span class=\"invite-daily-badge\">1日最大5人</span></div><p class=\"invite-cond\">新規初回ログイン完了時 · 毎日0時リセット · 累計上限なし</p></div><button class=\"btn primary\" type=\"button\" disabled>招待リンクを作る（正式オープン時）</button><p class=\"sheet-small\">ログインがひらいたらすぐ使えます。</p>",
      "installHeroTitle": "ホーム画面にアプリを追加", "installNowBtn": "📲 今すぐ追加する", "installNowNote": "下のボタンを押すと、インストール画面がすぐに表示されます。", "toastInstalled": "✅ ホーム画面に追加しました！", "installInAppTitle": "アプリ内からはインストールできません", "installInAppDesc": "今見ているアプリ（カカオトーク・Instagramなど）ではホーム画面への追加ができません。Chromeで開くとワンタップで追加できます。", "installOpenChrome": "Chromeで開く →", "installInAppTip": "ボタンを押してもChromeが開かない場合は、右上の「⋮」→「他のブラウザで開く」→ Chrome を選んでください。", "installConfirm": "確認",
      "sheetInstallTitle": "📲 ホーム画面にアプリを追加",
      "sheetInstallBody": "",
      "sheetOk": "OK",
      "deep": {
        "eyebrow": "✨ もっと深く見る",
        "title": "4本の深掘り分析",
        "sub": "線を1本ずつもっと深く — 要点・時期ごとの流れ・強み・落とし穴・実践チェックリストまで",
        "moreLabel": "もっと深く読む",
        "tipsLabel": "今日から試すルーティン",
        "locked": function (n) { return '⭐ 星' + n + '個で全体の深掘り鑑定がひらきます'; },
        "sampleBtn": "体験で開いてみる（無料プレビュー）",
        "sampleBtnAll": "4本ぜんぶ体験で開いてみる（無料プレビュー）",
        "sampleBtnOpened": "体験中 · 無料プレビュー",
        "sheetFoot": "正式オープン時は決済後に全体がひらきます · いまはリリース前の無料プレビューです。",
        "bundleName": "4本ぜんぶ深掘りセット",
        "bundleDesc": "生命線・財運線・頭脳線・感情線の深掘りをまとめて",
        "bundleStrike": "別々に見ると¥600",
        "bundleSale": "まとめて¥300！",
        "bundlePrice": "⭐ 星2個 · ¥300",
        "bundleSave": "52%お得 · 4本まとめて",
        "bundleSheetNote": "4本の深掘りを別々に見ると星4個（¥600）、まとめると星2個（¥300）です。",
        "hookLabel": "この手相、こんな人にぴったりです",
        "previewLabel": "手相から読み取れたこと",
        "flowLabel": "時期ごとの流れ",
        "strengthsLabel": "この手相だけの強み TOP 3",
        "trapsLabel": "気をつけたい落とし穴パターン2つ",
        "trapsSub": "まさにこの時、揺らぎやすいんです！",
        "checklistLabel": "すぐ使える実践チェックリスト3つ",
        "checklistSub": "今日から試すルーティン · ひとつずつチェックしてみましょう",
        "nextLabel": "次の線も気になりませんか？",
        "nextBtn": function (name) { return name + 'を見る'; },
        "nextBundleLabel": "4本まとめて深掘りを見る"
      },
      "daily": {
        "eyebrow": "✨ 今日の手相エネルギー",
        "title": "今日の手相エネルギー",
        "sub": "月〜日 × 手のひら7大惑星の丘 · 無料",
        "free": "無料",
        "kwLabel": "今日の気のキーワード",
        "luckLabel": "ラッキー行動",
        "cautionLabel": "今日の注意",
        "colorLabel": "おすすめの色",
        "ctaLead": "あなたの手の{mount}は？",
        "ctaBtn": "⭐ 星1個 精密手相鑑定を見る",
        "notify": {
          "title": "朝の手相アラート",
          "subOff": "毎日{time} · 今日の手相を無料でお届けします",
          "subOn": "毎日{time}に届きます · 正式オープン時に実際に配信",
          "stateOn": "ON",
          "stateOff": "OFF",
          "timeLabel": "通知時間",
          "switchAria": "朝の手相アラートのオン・オフ",
          "toastOn": "朝の手相アラートをオンにしました · 正式オープン時に実際に配信",
          "toastOff": "朝の手相アラートをオフにしました",
          "toastTime": "⏰ 通知時間を{time}に設定しました",
          "hours": { "07:00": "午前7:00", "08:00": "午前8:00", "09:00": "午前9:00", "10:00": "午前10:00", "12:00": "昼12:00", "18:00": "午後6:00", "20:00": "午後8:00", "21:00": "午後9:00" }
        },

        typeHead: "自分の手相タイプ",
        typeSub: "手相は変わらない地図、今日の気は曜日の惑星の丘と週ごとの流れで変わります。タイプを選ぶと今日のひとことがすぐに変わります。",
        typeLineLabel: "今日のひとこと",
        typeToast: "手相タイプを保存しました",
        types: [ {id:"life",emoji:"🌿",name:"生命線 濃いタイプ",desc:"体力・生活エネルギー"}, {id:"wealth",emoji:"🪙",name:"財運線 まっすぐタイプ",desc:"堅実・お金の感覚"}, {id:"head",emoji:"🧭",name:"頭脳線 直線タイプ",desc:"集中・分析力"}, {id:"heart",emoji:"💗",name:"感情線 やわらかタイプ",desc:"共感・ご縁"} ],
        typeLines: { life:"生命線が濃いあなた、今日は「{kw}」の気。無理をせず、水を一杯と10分の散歩で体力を満たすと一日がうまく回ります。", wealth:"財運線がまっすぐなあなた、今日は「{kw}」の気。小さな出費を一つ見直すだけで堅実な貯まりが出る日です。", head:"頭脳線が直線のあなた、今日は「{kw}」の気。やることを一つ選んで25分集中すると、詰まっていたことがほどけます。", heart:"感情線がやわらかなあなた、今日は「{kw}」の気。先にひと声かける一言が、良いご縁をつなぎます。" },
        "mountTitle": "今日の惑星の丘",
        mountWhereLabel: "場所",
        mountMeaningLabel: "意味",
        "mountRoutineLabel": "10秒の手のひらツボ押し・今日の行動",
        "weekdays": [{"day": "日曜日", "planet": "太陽"}, {"day": "月曜日", "planet": "月"}, {"day": "火曜日", "planet": "火星"}, {"day": "水曜日", "planet": "水星"}, {"day": "木曜日", "planet": "木星"}, {"day": "金曜日", "planet": "金星"}, {"day": "土曜日", "planet": "土星"}],
        "mounts": [
          {"emoji": "☀️", "name": "太陽丘", "where": "薬指のすぐ下のふっくらした所", "meaning": "輝き・人気・成果", "variants": [{"kw": {"emoji": "🌟", "word": "輝く場所", "line": "今日は自分のしたことが人にちゃんと見える日。前に出るより、やり遂げたことをひとまとめに見せると、認められが少しずつついてきます。"}, "action": "薬指の下の太陽丘を親指で10秒やさしく押し、息を吐きながら「私はできている」と心の中で唱えましょう。", "caution": "謙遜しすぎて手柄を隠すと、チャンスも隠れます。「私がやりました」のひと言を惜しまないで。", "color": {"name": "ゴールドイエロー", "hex": "#F7C95C"}}, {"kw": {"emoji": "🏆", "word": "舞台の上の自分", "line": "人前で話したり発表したりする予定があるなら今日がその日。準備した分だけ光るので、最後にもう一度声に出して練習しましょう。"}, "action": "太陽丘を親指と人差し指で軽くつまみ、10秒こすり合わせます。手のひらが温まると自信も上がります。", "caution": "よく見せたい気持ちが強すぎると疲れます。今日の目標は「一つだけ輝く」で十分。", "color": {"name": "ぬくもりのヒマワリ", "hex": "#FFD36B"}}, {"kw": {"emoji": "☀️", "word": "日の当たる一日", "line": "いつもより表情が明るく見え、周りから先に話しかけられる日。軽い笑顔が一つ、今日の幸運を連れてきます。"}, "action": "薬指の下を10秒円を描くように撫で、鏡の中の自分に笑いかけてみましょう。", "caution": "気分がいいほど予定を入れたくなります。一つだけ選んで集中して。", "color": {"name": "あんずのピーチ", "hex": "#F6B98A"}}, {"kw": {"emoji": "✨", "word": "認められる一日", "line": "隠していた才能を誰かが気づいてくれる日。ありがとうと伝え、褒め言葉は素直に受け取りましょう。"}, "action": "太陽丘を10秒押してから、今日褒められたいことを一つ、目に入る場所に書いておきましょう。", "caution": "人の評価に頼りすぎると心が揺れます。自分を認めるのは自分から。", "color": {"name": "レモンクリーム", "hex": "#FFE9A8"}}, {"kw": {"emoji": "🎉", "word": "お祝いしたい日", "line": "自分でやり遂げたことを自分で祝ってあげるのに良い日。小さな成果でも名づけて褒めると、勢いが長持ちします。"}, "action": "薬指の下の太陽丘を10秒押し、今日できたことを一つ声に出して「よくやった！」と言いましょう。", "caution": "人の成果と比べると自分の光が曇ります。昨日の自分とだけ比べて。", "color": {"name": "ひまわりゴールド", "hex": "#F6C343"}}, {"kw": {"emoji": "📸", "word": "記憶に残る一枚", "line": "写真や記録に残すと、今日はとくにきれいに写る日。好きな瞬間を一枚残しておきましょう。"}, "action": "太陽丘を10秒軽くトントンし、今日いちばん良かった瞬間を写真かメモに残しましょう。", "caution": "見せるためだけに飾り立てて疲れないで。自分が好きだから残すだけで十分。", "color": {"name": "ゴールデンアプリコット", "hex": "#F4B860"}}, {"kw": {"emoji": "🌟", "word": "注目される瞬間", "line": "大勢の中でもあなたの意見に力が乗る日。用意した話があれば一度出してみましょう。"}, "action": "太陽丘を10秒押したら、首を長く伸ばして肩を楽に下ろしましょう。声が出やすくなります。", "caution": "注目されたくて焦らず、一人の目を見て話しましょう。", "color": {"name": "シャンパンゴールド", "hex": "#E8C97A"}}, {"kw": {"emoji": "🎤", "word": "表現が通じる日", "line": "言葉より表情と声で気持ちがよく伝わる日。感謝の気持ちを明るく表してみましょう。"}, "action": "薬指の下を10秒円を描くように押し、鏡の前で明るく笑ってみましょう。", "caution": "表情がこわばると誤解されがち。口角を少し上げて。", "color": {"name": "ハニーイエロー", "hex": "#FFD86B"}}]},
          {"emoji": "🌙", "name": "月丘", "where": "小指の下の外側（手のひらの側面の下）", "meaning": "直感・感情・休息", "variants": [{"kw": {"emoji": "🌙", "word": "静かな直感", "line": "言葉で説明しにくい感覚が、今日はよく当たります。頭で考えるより、最初に浮かんだ感覚を信じてみて。"}, "action": "小指の下の外側の月丘を親指で10秒ゆっくりこすりましょう。目を閉じて長く息を吐きます。", "caution": "感覚だけで動くと大事な約束を忘れがち。アラームを一つだけかけておきましょう。", "color": {"name": "空色ブルー", "hex": "#9CCBE8"}}, {"kw": {"emoji": "💧", "word": "感情の波", "line": "喜びも落ち込みも、いつもより大きく押し寄せる日。波は通り過ぎるだけなので、今日の気分を全部信じなくても大丈夫。"}, "action": "月丘を10秒下へなでるように押します。片手を胸に当て、ゆっくり3回呼吸しましょう。", "caution": "夜遅くに感情が深くなりがち。考えが連鎖したら書き留めて眠りましょう。", "color": {"name": "ラベンダーパープル", "hex": "#B7A4E0"}}, {"kw": {"emoji": "🛌", "word": "充電の時間", "line": "体より先に心が疲れているのに気づく日。やることを半分にして、20分の昼寝かぼーっとする時間を入れてみて。"}, "action": "月丘を10秒やさしく押し、画面を消して窓の外を1分眺めましょう。", "caution": "休んでいても「やるべきこと」が浮かぶなら休みじゃありません。今日はわざと空けておきましょう。", "color": {"name": "月光ブルー", "hex": "#C7D8F0"}}, {"kw": {"emoji": "🎧", "word": "想像が育つ夜", "line": "いつもと違うアイデアがふっとよぎる日。浮かんだ瞬間にメモしておくと、あとで大きな力になります。"}, "action": "月丘を10秒こすり、好きな曲を一曲聴きながら浮かんだ考えをメモしましょう。", "caution": "想像だけで終わらせず、今日一つだけ現実に小さく始めてみて。", "color": {"name": "ミッドナイトライラック", "hex": "#D9D4F2"}}, {"kw": {"emoji": "🌊", "word": "心を読む", "line": "言葉にしなくても相手の気分が目に入る日。その気持ちにひと言だけ触れると、関係が深まります。"}, "action": "月丘を10秒下へなで、そばにいる人の表情を見ながら短く安否を尋ねましょう。", "caution": "気を回しすぎると自分が疲れます。自分の心を先にいたわって。", "color": {"name": "ディープスカイブルー", "hex": "#7FB3D9"}}, {"kw": {"emoji": "🎨", "word": "感性が花開く", "line": "文章、絵、音楽など気持ちを込めることがうまくいく日。浮かんだ色を一つ日記に書きましょう。"}, "action": "月丘を10秒こすり、今日の気分を色か一言で表してみましょう。", "caution": "気持ちをきれいに包みすぎず、ありのまま認めてあげて。", "color": {"name": "ラベンダーミスト", "hex": "#C7B6E8"}}, {"kw": {"emoji": "🌙", "word": "月明かりの散歩", "line": "一人で静かに歩くのに良い日。無言で風に当たると、まとまらなかった考えが落ち着きます。"}, "action": "月丘を10秒押し、夕方に近くを10分だけゆっくり歩きましょう。", "caution": "歩きながら嫌な考えが浮かんだら、呼吸だけに集中してみて。", "color": {"name": "ミッドナイトブルー", "hex": "#5C7CA6"}}, {"kw": {"emoji": "🫧", "word": "心を空にする", "line": "理由もなく胸がじわりとする日かも。まだ泣いていない感情は紙に吐き出すと軽くなります。"}, "action": "月丘を10秒やさしく押し、頭の中の考えを三行だけメモして消してみましょう。", "caution": "感情の波を責めないで。一眠りすれば明日は変わります。", "color": {"name": "シルバーブルー", "hex": "#B8CBE0"}}]},
          {"emoji": "🔥", "name": "火星丘", "where": "手のひらの内側・頭脳線のまわり", "meaning": "勇気・決断・推進力", "variants": [{"kw": {"emoji": "🔥", "word": "もう一押し", "line": "ためらっていたことに、今日は勇気が湧いてきます。完璧でなくても先に始めた側が勝つ日。"}, "action": "親指の下・手のひらの内側（頭脳線の横）の火星丘を10秒強く押して離します。手首を一回まわしましょう。", "caution": "急いで押し切ると口調がきつくなります。結論からやさしく言いましょう。", "color": {"name": "炎のレッド", "hex": "#D9534F"}}, {"kw": {"emoji": "⚡", "word": "素早い決断", "line": "先延ばしにしていた選択を今日一つ決めると心がすっきりします。二つで迷ったら3分以内に一つ選んでみて。"}, "action": "火星丘を10秒押し、こぶしをギュッと握ってぱっと開きます。そのとき息を吐きましょう。", "caution": "速さだけ出すと小さなミスが出ます。始める前に一度だけ確認を。", "color": {"name": "メープルレッド", "hex": "#E86A5A"}}, {"kw": {"emoji": "🛡️", "word": "しっかりした勇気", "line": "言いにくいことを伝える場面があっても、今日は落ち着いてやり遂げる力があります。丁寧だけどはっきり伝えましょう。"}, "action": "頭脳線のまわりの手のひら内側を10秒なでながら、言いたいことを一文にまとめます。", "caution": "我慢してから一気にぶちまけないよう、不満はそのつど短く伝えましょう。", "color": {"name": "テラコッタ", "hex": "#C2604C"}}, {"kw": {"emoji": "🚀", "word": "推進力全開", "line": "運動や片付けなど体を動かすことが、今日はうまく進みます。一つを最後まで押し切ってみて。"}, "action": "火星丘を10秒押し、肩を一度上げてぽんと下ろし、長く息を吐きましょう。", "caution": "やる気が先走って無理をすると明日が重くなります。今日は8割で。", "color": {"name": "ローズコーラル", "hex": "#F29A8E"}}, {"kw": {"emoji": "🏃", "word": "体が先に動く日", "line": "迷っていたことを行動に移すのに良い日。まずはスニーカーを履いてドアを開けてみて。"}, "action": "火星丘を10秒押し、その場で腰と肩を大きく一回ずつ回しましょう。", "caution": "体は動いても心が焦ると疲れます。息を整えてから動きましょう。", "color": {"name": "スカーレットオレンジ", "hex": "#E8603C"}}, {"kw": {"emoji": "⚔️", "word": "向き合う勇気", "line": "自分の意見をはっきり伝えないといけない瞬間があるかも。声を低く、はっきり言うと力が乗ります。"}, "action": "頭脳線の横の火星丘を10秒押し、言いたいことを三つの言葉にまとめましょう。", "caution": "勝とうとする口ぐせが出ると関係が傷つきます。一度飲み込んでから言いましょう。", "color": {"name": "ブリックレッド", "hex": "#C4443A"}}, {"kw": {"emoji": "🔥", "word": "やる気に点火", "line": "新しく学んだり挑戦したい気持ちが燃える日。今日の第一歩が一つあれば十分。"}, "action": "火星丘を10秒押し、学びたかったことを一つ検索して最初の手がかりをつかみましょう。", "caution": "いくつも同時に火をつけず、一つだけ選んで一週間見てみて。", "color": {"name": "オレンジレッド", "hex": "#F2703E"}}, {"kw": {"emoji": "🧗", "word": "もう一段上へ", "line": "少し重たい目標も今日は手が届きます。「もう一つだけ」と力を足してみましょう。"}, "action": "火星丘を10秒強く押しながら伸びをします。目標を一つだけ書きましょう。", "caution": "限界を超えると故障が来ます。無理のサインはすぐ聞き入れて。", "color": {"name": "サンセットレッド", "hex": "#D95D4A"}}]},
          {"emoji": "💬", "name": "水星丘", "where": "小指のすぐ下", "meaning": "コミュニケーション・財運・取引", "variants": [{"kw": {"emoji": "💬", "word": "話が通じる日", "line": "会話がすらすら進みます。先延ばしにしていた連絡やメッセージを今日一つ送ると、うれしい返事が届きます。"}, "action": "小指のすぐ下の水星丘を親指で10秒軽くトントン。そのあとメッセージを一つ送りましょう。", "caution": "軽い冗談が違って伝わるかも。もう一度やさしく書き直しましょう。", "color": {"name": "ミントティール", "hex": "#4FBFAE"}}, {"kw": {"emoji": "🪙", "word": "取引の感覚", "line": "売り買い、約束、小さな交渉がうまく回る日。欲しいものを数字で言うと、より正確に通じます。"}, "action": "水星丘を10秒押し、財布か口座で今日確認する数字を一つ書き留めます。", "caution": "衝動買いが出やすい日。カートは一晩寝かせてみて。", "color": {"name": "ディープティール", "hex": "#3FA796"}}, {"kw": {"emoji": "🗣️", "word": "機知あるひと言", "line": "気まずい空気をひと言でほぐせる日。頭に浮かんだ機知をしまい込まないで。"}, "action": "水星丘を10秒トントンして、今日ありがとうと言いたい人を一人思い浮かべましょう。", "caution": "言葉が速くなると要点が埋もれます。一文で短く伝えましょう。", "color": {"name": "スカイミント", "hex": "#BDE6DD"}}, {"kw": {"emoji": "🎯", "word": "正確な意思疎通", "line": "誤解が積み重なる前にすぐ解くのに良い日。「こう理解したんだけど合ってる？」のひと言で十分。"}, "action": "水星丘を10秒押し、今日送るメッセージの最初の一文を声に出して読んでみましょう。", "caution": "返事が遅れても催促はしないで。相手にも自分たちのペースがあります。", "color": {"name": "オリーブグリーン", "hex": "#8CA86B"}}, {"kw": {"emoji": "📝", "word": "整理する会話", "line": "先延ばしの話を切り出すのに良い日。短くメモして落ち着いて話せば誤解が解けます。"}, "action": "水星丘を10秒押し、伝えたいことを一行で書きましょう。", "caution": "過去を全部引っ張り出さず、今日の要点だけ伝えましょう。", "color": {"name": "ミントグリーン", "hex": "#6FD0B8"}}, {"kw": {"emoji": "💰", "word": "数字の感覚", "line": "小さなお金の計算がよく合う日。レシートやサブスクを整理すると隠れた出費が見えます。"}, "action": "水星丘を10秒トントンし、今月出ていくサブスクを一つ確認しましょう。", "caution": "少額だからと流さず、帳簿に一行だけ書きましょう。", "color": {"name": "エメラルドティール", "hex": "#2B9E8A"}}, {"kw": {"emoji": "🤝", "word": "取引成立", "line": "約束を決めたり条件を話し合うのに良い日。お互いに良い線を先に提示してみましょう。"}, "action": "水星丘を10秒押し、望む条件を数字で一度言ってみましょう。", "caution": "約束は口約束で終わらせず、確認メッセージを一行送りましょう。", "color": {"name": "クールミント", "hex": "#9ADBD0"}}, {"kw": {"emoji": "📞", "word": "うれしい連絡", "line": "今日は自分から連絡する側になってみましょう。久しぶりの縁への短い知らせが、うれしい返事を連れてきます。"}, "action": "水星丘を10秒軽く叩き、浮かんだ人一人に「元気？」とひと言送りましょう。", "caution": "返信の速さに心を揺らさず、連絡したことだけで十分です。", "color": {"name": "スプリンググリーン", "hex": "#7CC6A8"}}]},
          {"emoji": "👑", "name": "木星丘", "where": "人差し指のすぐ下", "meaning": "目標・リーダーシップ・チャンス", "variants": [{"kw": {"emoji": "👑", "word": "先に提案する", "line": "今日は自分から方向を示すほうがうまくいきます。小さな提案を一つ先に口にしてみて。"}, "action": "人差し指の下の木星丘を親指で10秒ゆっくり押します。息を吐きながら今日の目標を一つ思い浮かべましょう。", "caution": "引っ張ろうとして一人で全部抱えがち。役割は半分ずつに分けましょう。", "color": {"name": "ロイヤルパープル", "hex": "#6B5BD2"}}, {"kw": {"emoji": "🎯", "word": "大きく描く", "line": "目の前のことでなく3か月後を描くのに良い日。方向さえ決まれば今日の小さなやることが軽くなります。"}, "action": "木星丘を10秒押し、今年かなえたいことを一つ紙に書きましょう。", "caution": "目標が大きくなると最初の一歩が遅れます。今日できる一歩だけ決めましょう。", "color": {"name": "ネイビーディープ", "hex": "#334A78"}}, {"kw": {"emoji": "🌱", "word": "チャンスの種", "line": "いつもより小さな良い機会が通り過ぎます。「やってみます」と答えられるよう心を開いておきましょう。"}, "action": "木星丘を10秒押し、ありがとうと伝えたい恩師や先輩を一人思い浮かべましょう。", "caution": "いい話を聞くだけに疲れないよう、自分の予定の余白も確保しておきましょう。", "color": {"name": "サテライトパープル", "hex": "#7E6BD8"}}, {"kw": {"emoji": "💡", "word": "リーダーのひと言", "line": "人を安心して引っ張る才能が見える日。正解を教えるより、良い質問を一つ投げてみましょう。"}, "action": "人差し指の下を10秒押し、チームや家族に聞いてみたい良い質問を一つ用意しましょう。", "caution": "相手のために言った言葉が小言に聞こえるかも。一度だけ言いましょう。", "color": {"name": "ゴールドイエロー", "hex": "#F7C95C"}}, {"kw": {"emoji": "🧭", "word": "方向を定める", "line": "選択肢の前で自分の基準を決めると答えが見えます。いちばん大事な価値観を一つ思い浮かべて。"}, "action": "木星丘を10秒押し、今日の選択で大事な基準を一つ書きましょう。", "caution": "人の基準で決めると後で後悔します。自分の声を先に聞きましょう。", "color": {"name": "インディゴブルー", "hex": "#4E5EA6"}}, {"kw": {"emoji": "🌟", "word": "影響力", "line": "あなたの言葉と行動が周りに良い影響を与える日。小さな実践一つがチームや家族の良い手本になります。"}, "action": "木星丘を10秒押し、今日誰かに見せたい行動を一つ選んで実践しましょう。", "caution": "人を気づかうあまり自分のことを忘れず、優先順位を先に決めましょう。", "color": {"name": "ロイヤルブルー", "hex": "#3B4B9E"}}, {"kw": {"emoji": "🚪", "word": "開いた扉", "line": "新しい人や提案が入ってくる日。扉を閉めず「ちょっと聞いてみて」と開けておきましょう。"}, "action": "木星丘を10秒押し、今日会う人の話を最後まで聞きましょう。", "caution": "良い提案ほど条件をしっかり確認して決めましょう。", "color": {"name": "ゴールドライラック", "hex": "#B59CE0"}}, {"kw": {"emoji": "🏗️", "word": "土台づくり", "line": "大きな目標を小さく分けると今日のやることが鮮明に。今日できるひとかけらだけ取り出しましょう。"}, "action": "木星丘を10秒押し、目標一つを三つの段階に分けて最初の段だけ書きましょう。", "caution": "大きな絵だけ描いて疲れないよう、今日のひとかけらに集中して。", "color": {"name": "ディープバイオレット", "hex": "#5A4A9E"}}]},
          {"emoji": "💗", "name": "金星丘", "where": "親指の下のふっくらした部分", "meaning": "愛・魅力・体力", "variants": [{"kw": {"emoji": "💗", "word": "魅力が咲く日", "line": "今日は飾らなくても魅力がよく見える日。好きな香りや色を一つ添えてみて。"}, "action": "親指の下のふっくらした金星丘を手のひらで10秒包みましょう。温かくなったら手を下ろして。", "caution": "気分が高ぶって使いすぎやすい日。予算を一つだけ決めておきましょう。", "color": {"name": "ローズピンク", "hex": "#F4A6B8"}}, {"kw": {"emoji": "🌹", "word": "愛のぬくもり", "line": "大切な人に先に安否を伝えると、今日はいつもより心が届きます。短くても本心なら十分。"}, "action": "金星丘を10秒なで、会いたい人一人に短いメッセージを送りましょう。", "caution": "相手の反応を比べないで。気持ちを伝えたことだけで十分です。", "color": {"name": "コーラルローズ", "hex": "#F29A8E"}}, {"kw": {"emoji": "🍑", "word": "体力をひとさじ", "line": "体が軽くて回復が早い日。おいしいものをちゃんと食べて一歩散歩すれば元気が戻ります。"}, "action": "金星丘を10秒押し、温かいお水を一杯ゆっくり飲みましょう。", "caution": "調子が良くて予定を全部埋めると明日が疲れます。一枠は空けておきましょう。", "color": {"name": "クリームアイボリー", "hex": "#F4E8CC"}}, {"kw": {"emoji": "🌸", "word": "やさしいまなざし", "line": "そばにいる人の小さな変化に先に気づく日。褒め言葉のひと言が関係を一歩育てます。"}, "action": "金星丘を10秒押し、今日ありがたかったことをその人の前で一つ伝えましょう。", "caution": "与えた分を求めないと決めて。返ってこなくても心はもう温かいです。", "color": {"name": "ベリープラム", "hex": "#D98BA6"}}, {"kw": {"emoji": "💐", "word": "ありがたい心", "line": "感謝している人に気持ちを表すのに良い日。小さな贈り物や一通のメッセージが長く残ります。"}, "action": "金星丘を10秒包み、感謝している人一人に短く気持ちを伝えましょう。", "caution": "表したあと反応を期待しすぎないこと。伝えただけで十分です。", "color": {"name": "ピーチブロッサム", "hex": "#F7B3A6"}}, {"kw": {"emoji": "🍓", "word": "甘い休息", "line": "好きなおやつと温かいお茶で自分をいたわるのに良い日。ちょっと止まって味を味わいましょう。"}, "action": "金星丘を10秒押し、好きなお茶を一杯ゆっくり飲みましょう。", "caution": "甘さに流されると糖分が過ぎます。一杯で十分です。", "color": {"name": "ストロベリーローズ", "hex": "#EE8FA1"}}, {"kw": {"emoji": "💃", "word": "動きで伝わる魅力", "line": "今日は身のこなしや表情で魅力が生きる日。楽な服を着て明るく歩いてみましょう。"}, "action": "金星丘を10秒こすり、肩を開いてまっすぐ立ち、三歩歩きます。", "caution": "人の目を気にしすぎるとぎこちなくなります。自分が楽なのがいちばん素敵。", "color": {"name": "ホットピンク", "hex": "#E97CA8"}}, {"kw": {"emoji": "🧖", "word": "肌と体をいたわる", "line": "鏡の中の自分をていねいにいたわるのに良い日。洗顔や5分のストレッチで気分が晴れます。"}, "action": "金星丘を10秒やさしく押し、両手のひらで頬を包んで温めましょう。", "caution": "容姿の比較で心を痛めないように、今日の自分を褒めてあげて。", "color": {"name": "ローズベージュ", "hex": "#F0C9C0"}}]},
          {"emoji": "🪐", "name": "土星丘", "where": "中指のすぐ下", "meaning": "集中・整理・慎重さ", "variants": [{"kw": {"emoji": "🪐", "word": "一つに集中", "line": "いろいろ手を広げるより、一つに集中すると光る日。邪魔な通知からしばらく切っておきましょう。"}, "action": "中指の下の土星丘を親指で10秒じっくり押します。息を整え、今日やることを一つだけ決めましょう。", "caution": "完璧を目指して始められないともったいない。80%で十分です。", "color": {"name": "ウォームグレー", "hex": "#8C8375"}}, {"kw": {"emoji": "🗂️", "word": "すっきり片付け", "line": "先延ばしの書類、たまったメッセージ、机の上の小さなものが片付く日。10分整えるだけで頭が晴れます。"}, "action": "土星丘を10秒押し、机の上一か所だけ3分で片付けましょう。", "caution": "片付けながら思い出に浸ると時間があっという間。10分のタイマーをセットして。", "color": {"name": "セージグレー", "hex": "#6B705C"}}, {"kw": {"emoji": "🧱", "word": "慎重な一歩", "line": "大きな決断より確認することが増えがち。急がず一つずつ点検すると、かえって安定します。"}, "action": "土星丘を10秒押し、決める前に確認することを三つだけ書きましょう。", "caution": "心配しすぎると今日の流れを止めます。心配は書き留めて少し休みましょう。", "color": {"name": "チャコールグレー", "hex": "#4B5563"}}, {"kw": {"emoji": "⏳", "word": "穏やかな締めくくり", "line": "始めるより終わらせるほうがうまくいく日。先延ばしの一つを今日終わらせると心が楽になります。"}, "action": "土星丘を10秒押し、先延ばしの一つを選んで15分だけやりましょう。", "caution": "一人で全部やろうとせず、詰まったら周りに一度だけ聞いてみて。", "color": {"name": "オリーブグリーン", "hex": "#8CA86B"}}, {"kw": {"emoji": "📚", "word": "深く掘る", "line": "表面をなぞるより一つのテーマを深く掘ると頭に長く残ります。今日30分だけ没頭してみましょう。"}, "action": "土星丘を10秒押し、集中すること一つと30分という時間を決めましょう。", "caution": "完璧な準備ばかりで疲れないで。20分過ぎたらとりあえずやってみて。", "color": {"name": "アースブラウン", "hex": "#8C7A65"}}, {"kw": {"emoji": "🧹", "word": "手放す整理", "line": "使っていない物を一つ手放すと気分まで片付きます。引き出しを一つだけ開けてみましょう。"}, "action": "土星丘を10秒押し、引き出しを一つ開けて使っていない物を一つ選びましょう。", "caution": "手放したことを惜しまず、空いた場所に何が入るか想像してみて。", "color": {"name": "ストーングレー", "hex": "#7F8A8F"}}, {"kw": {"emoji": "🕰️", "word": "時間を守る", "line": "時間の約束を守ると今日はとくに信頼を得ます。5分早めに出てみましょう。"}, "action": "土星丘を10秒押し、今日の約束の5分前にアラームを合わせましょう。", "caution": "遅れそうなら先に一行だけ知らせて。それだけで十分です。", "color": {"name": "ディープスレート", "hex": "#566370"}}, {"kw": {"emoji": "🔒", "word": "しっかりした信頼", "line": "言葉と行動が一致すると人からの信頼が積み上がる日。小さな約束を一つ必ず守りましょう。"}, "action": "土星丘を10秒押し、今日守る小さな約束を一つ書きましょう。", "caution": "約束をたくさん作ると守れません。ちょうど一つだけ選びましょう。", "color": {"name": "オリーブストーン", "hex": "#9AA37C"}}]}
        ],
        "cycleTag": "毎週同じ丘 · 8週間の循環リーディング",
        "months": [
          {"label": "1月", "emoji": "❄️", "line": "新しい年の最初の月、小さな習慣を一つ、手のひらに刻むように軽やかに始めてみましょう。"},
          {"label": "2月", "emoji": "🌱", "line": "2月は、冬の間こわばっていた心をほぐし、ときめく最初の計画を一行だけ書いてみましょう。"},
          {"label": "3月", "emoji": "🌸", "line": "3月は、花が開くように、先延ばしにしていた縁や約束に春のあいさつを先に届けてみて。"},
          {"label": "4月", "emoji": "🌿", "line": "4月は、芽吹く草のように、小さな挑戦を一つゆっくり育ててみましょう。"},
          {"label": "5月", "emoji": "☀️", "line": "5月は、明るくなった日差しのぶんだけ、心の余白も一歩広げてみましょう。"},
          {"label": "6月", "emoji": "🏖️", "line": "6月は、忙しい予定の合間に、水辺の風のような涼しいひと息を入れておきましょう。"},
          {"label": "7月", "emoji": "🍉", "line": "7月は、夏の実のように、自分をいたわる小さな楽しみを一つ味わってみて。"},
          {"label": "8月", "emoji": "🌻", "line": "8月は、ひまわりのように一つの方向を見つめ、精いっぱい咲いてみましょう。"},
          {"label": "9月", "emoji": "🍂", "line": "9月は、過ぎた季節を整えるように、持ち歩いていた用事を一つ軽く結んでみましょう。"},
          {"label": "10月", "emoji": "🍁", "line": "10月は、紅葉が色づくように、日々に温かな色を一つ足してみましょう。"},
          {"label": "11月", "emoji": "🧣", "line": "11月は、マフラーのようにぬくもりあるひと言で、自分と隣の人を包んであげて。"},
          {"label": "12月", "emoji": "🎄", "line": "一年を締めくくる12月は、輝いた瞬間をもう一つだけ大切に拾っておきましょう。"}
        ],
        "evidenceTitle": "手相学の根拠",
        "evidenceText": "東洋・西洋の伝統手相学では、一週間の7曜日を手のひらの7大惑星の丘に一つずつ対応させます。日曜日＝太陽丘（薬指の下）、月曜日＝月丘（小指の下の外側）、火曜日＝火星丘（手のひらの内側）、水曜日＝水星丘（小指のすぐ下）、木曜日＝木星丘（人差し指の下）、金曜日＝金星丘（親指の下）、土曜日＝土星丘（中指の下）。今日の曜日が指す丘を見ると、その日よく流れる気が見えると言われています。",
        mapHint: "手のひらの7大惑星の丘 · タップして見てみましょう",
        mapToday: "今日",
        mapAria: "7大惑星の丘を選択",
        mountShort: ["太陽丘", "月丘", "火星丘", "水星丘", "木星丘", "金星丘", "土星丘"],
        dayShort: ["日", "月", "火", "水", "木", "金", "土"],
        pillLabels: ["日 太陽丘", "月 月丘", "火 火星丘", "水 水星丘", "木 木星丘", "金 金星丘", "土 土星丘"],
        "keywords": [
            {
  "emoji": "🌿",
  "word": "静かな推進力",
  "line": "今日は急がなくても物事が自分のペースで進みます。一つに集中すれば思ったより遠くまで行けます。"
},
            {
  "emoji": "✨",
  "word": "きらめく決断",
  "line": "迷っていた小さな決断を今日ひとつ決めると、心がすっと軽くなります。"
},
            {
  "emoji": "💧",
  "word": "しなやかな流れ",
  "line": "予定が少しずれても大丈夫。水のように回り道するほうが、いい景色を連れてきてくれます。"
},
            {
  "emoji": "🔥",
  "word": "あたたかな始まり",
  "line": "先延ばしにしていた一歩を、今日はほんの少しだけ踏み出してみましょう。小さな始まりが長く温もりを残します。"
},
            {
  "emoji": "🕊️",
  "word": "ワンテンポの余裕",
  "line": "答える前にひとつ呼吸を整えると、今日の言葉がもっとやさしくなります。"
},
            {
  "emoji": "🌸",
  "word": "やさしいまなざし",
  "line": "そばにいる人の小さな変化を先に気づいてあげられる日です。"
},
            {
  "emoji": "🪙",
  "word": "こつこつ",
  "line": "小さな節約と小さな貯蓄が今日はとくに似合います。数字より習慣が力になります。"
},
            {
  "emoji": "🧭",
  "word": "軸を持つ",
  "line": "いろんな声に揺れるより、自分の基準をひとつ思い出しましょう。答えがはっきりしてきます。"
},
            {
  "emoji": "🌤️",
  "word": "すっきり整理",
  "line": "ずっと残していた場所をひとつ空けると、新しい気が入る余白が生まれます。"
},
            {
  "emoji": "🍀",
  "word": "小さな幸運",
  "line": "ふとした一言や、いつも通る道でうれしい機会に出会えるかもしれません。"
},
            {
  "emoji": "💪",
  "word": "しっかり回復",
  "line": "少し疲れていても大丈夫。今日はしっかり休むこともいい選択です。"
},
            {
  "emoji": "🎨",
  "word": "自分を彩る",
  "line": "好きな色や香りをひとつ添えると、一日の質感が変わります。"
}
        ],
        "luck": [
            "朝に水を1杯飲んで、窓辺で1分間ストレッチ",
            "先延ばしにしていた連絡先ひとつに短く挨拶を送る",
            "机の上の一か所だけ3分間片づける",
            "昼食のあと10分ゆっくり歩く",
            "「ありがとう」を一度声に出して伝える",
            "今日やることを三つ、紙に書いてみる",
            "あたたかいお茶を1杯ゆっくり味わう",
            "財布の中のレシートを1枚整理する",
            "好きな曲を1曲さいごまで聴く",
            "明日着る服を先に選んでおく",
            "近しい人と写真を1枚残す",
            "寝る前に、今日よくできたことをひとつ思い出す"
        ],
        "caution": [
            "言葉が速くなりやすいです。ワンテンポおいてから話しましょう。",
            "衝動買いに注意。カートの物は一晩寝かせてみましょう。",
            "人のことを自分のことのように抱えこまないよう、線を引きましょう。",
            "夜遅く考えが連なったら、紙に書いてから眠りましょう。",
            "カフェインを少し減らすと心がぐっと静かになります。",
            "待ち合わせは5分余裕をもって設定しましょう。",
            "疲れているときは大きな決断を先延ばしにするのがいいです。",
            "期待を全部言葉にしないでください。相手もこちらの気持ちはわからないことがあります。",
            "よく見る画面から少し目を離し、遠くを眺めましょう。",
            "今日の比較はあなたを疲れさせます。自分のペースだけ覚えておきましょう。",
            "急ぐと小さなミスが生まれます。もう一度確認しましょう。",
            "いつものことでも今日は無理をせず、ほどよいところで止まりましょう。"
        ],
        "colors": [
            {
  "name": "あたたかなアプリコット",
  "hex": "#F6B98A"
},
            {
  "name": "エメラルドグリーン",
  "hex": "#0F766E"
},
            {
  "name": "ゴールドイエロー",
  "hex": "#F7C95C"
},
            {
  "name": "スカイブルー",
  "hex": "#9CCBE8"
},
            {
  "name": "ラベンダーパープル",
  "hex": "#B7A4E0"
},
            {
  "name": "ローズコーラル",
  "hex": "#F29A8E"
},
            {
  "name": "ミントティール",
  "hex": "#4FBFAE"
},
            {
  "name": "クリームアイボリー",
  "hex": "#F4E8CC"
},
            {
  "name": "ディープネイビー",
  "hex": "#334A78"
},
            {
  "name": "オリーブグリーン",
  "hex": "#8CA86B"
},
            {
  "name": "ベリープラム",
  "hex": "#9B5A7A"
},
            {
  "name": "スカイミント",
  "hex": "#BDE6DD"
}
        ]
      },
      "qHead": "📊 写真品質チェック",
      "qHeadSub": "自分の端末だけで分析 · サーバー送信0",
      "qChecking": "写真を確認しています…",
      "qBright": "明るさ",
      "qBrightGood": "ちょうど良い",
      "qBrightDark": "暗すぎる",
      "qBrightBright": "明るすぎる",
      "qSharp": "鮮明さ",
      "qSharpGood": "鮮明",
      "qSharpSoft": "少しぼやけています",
      "qSharpBlur": "ブレ注意",
      "qContrast": "構図・手相のコントラスト",
      "qContrastGood": "手相のコントラスト良好",
      "qContrastLow": "コントラストが低い",
      "qMetricBright": function (v) { return '平均の明るさ ' + v + '%'; },
      "qMetricSharp": function (v) { return '鮮明指数 ' + v; },
      "qMetricContrast": function (v) { return '明暗コントラスト ' + v + '%'; },
      "qAllGood": "手相がよく見えます！このまま鑑定に進めます ✨",
      "qAdviceTitle": "こう撮り直すと、もっとよく見えます",
      "qAdviceDarkPalm": "暗すぎます · 窓辺の自然光で手のひらを広げて撮り直してみてください",
      "qAdviceBright": "光が強すぎます · 手に映る反射を避け、少し影のある明るい場所で撮ってみてください",
      "qAdviceSoft": "少しぼやけています · 手を固定して1秒止めて撮ってみてください",
      "qAdviceBlur": "ブレています · ひじを固定し、手のひらを広げて撮り直してみてください",
      "qAdviceContrastPalm": "窓辺の自然光で手のひらを広げて撮り直してみてください",
      "qRetry": "📷 選び直す",
      "qContinue": "✨ 補正して続きを見る",
      "enhLabel": "手相の鮮明さ補正",
      "enhAria": "手相の鮮明さ補正方法を選ぶ",
      "enhOriginal": "オリジナル",
      "enhEnhance": "✨ 鮮明補正",
      "enhEdge": "🔍 手相強調",
      "enhRec": "おすすめ",
      "enhNoteOriginal": "選んだ写真のままです",
      "enhNoteEnhance": "明暗コントラスト + 3×3シャープで手相の線をくっきり",
      "enhNoteEdge": "白黒ハイコントラストのエッジ強調で生命線・頭脳線・感情線をひと目で",
      "tipsTitle": "📸 撮影成功のコツ3つ",
      "palmSuccessTips": [
          {
  "t": "自然光・影を避ける",
  "d": "窓辺の自然光で、影ができないように"
},
          {
  "t": "手のひらを広げて水平に",
  "d": "指先まで広げてカメラと平行に"
},
          {
  "t": "反射光を避ける",
  "d": "手に映る光・フラッシュは少し避けましょう"
}
      ],
      "manualTitle": "写真がうまく撮れませんか？",
      "manualSub": "手相の3本だけタップして選べば、写真なしでもすぐに鑑定できます",
      "manualOpen": "🤲 手相タイプを自分で選ぶ",
      "manualClose": "たたむ",
      "manualCount": function (n) { return n + '/3 選択中 · 選んだ線だけ反映して読みます'; },
      "manualBtn": "✨ このタイプで鑑定を見る",
      "manualNeedPick": "手相の線を1つ以上選んでください",
      "manualResultLabel": "手相鑑定 · 自分で選択",
      "manualResultChip": "選択鑑定",
      "manualPickedTitle": "自分で選んだ手相タイプ",
      "manualSummary": "写真の代わりに自分で選んだ手相タイプで読み解きます。",
      "manualResultNote": "✨ 写真の代わりに<strong>自分で選んだ手相タイプ</strong>で読み解きました · 選んだタイプは保存ボックスに文字だけ残ります",
      "manualGroups": [
          {
  "key": "life",
  "emoji": "🌿",
  "name": "生命線",
  "sub": "生命力・体力"
},
          {
  "key": "head",
  "emoji": "🧭",
  "name": "頭脳線",
  "sub": "思考・集中"
},
          {
  "key": "heart",
  "emoji": "💗",
  "name": "感情線",
  "sub": "心・人間関係"
}
      ],
      "manualOptions": {
        "life": [
            {
  "id": "life-long",
  "label": "長くてはっきり",
  "score": 90,
  "text": "生命線が長くはっきりしたタイプです。体力の土台がしっかりしていて、きつい予定のあとでも一日休めばすぐに調子が戻ります。無理をした日の翌日は、必ずひと息ついてください。"
},
            {
  "id": "life-short",
  "label": "短くて薄い",
  "score": 76,
  "text": "生命線が短く薄く見えるタイプです。長くがんばるより、短くこまめに休むほうがずっと合っています。昼食のあと10分の散歩が特効薬になります。"
},
            {
  "id": "life-fork",
  "label": "二つに分かれる",
  "score": 85,
  "text": "生命線が二股に分かれたタイプです。ひとつの道にとどまるより、新しいことを同時に始めるときに力がよみがえります。気になっていたことがあれば、小さくても始めてみましょう。"
}
        ],
        "head": [
            {
  "id": "head-straight",
  "label": "まっすぐ伸びる",
  "score": 87,
  "text": "頭脳線がまっすぐ伸びたタイプです。論理と現実感覚がしっかりしていて、決断が速く、任されたことを最後まで押し進める力があります。"
},
            {
  "id": "head-up",
  "label": "上へ曲がる",
  "score": 88,
  "text": "頭脳線の先が上に曲がったタイプです。想像力とセンスがよく、新しいアイデアの中に答えを見つけます。思いついたらすぐメモしておきましょう。"
},
            {
  "id": "head-down",
  "label": "下へ曲がる",
  "score": 81,
  "text": "頭脳線の先が下に曲がったタイプです。現実をこまやかに確かめる慎重派で、大きなミスを減らします。ただし悩みが長引いたら、三つだけ書き出してみてください。"
}
        ],
        "heart": [
            {
  "id": "heart-long",
  "label": "長くてやわらかい",
  "score": 90,
  "text": "感情線が長くやわらかいタイプです。相手の心を先に読むやさしい人なので、そばに人が長く残ります。平気でないときは平気と言わず、先に打ち明けてみましょう。"
},
            {
  "id": "heart-short",
  "label": "短くて力強い",
  "score": 83,
  "text": "感情線が短く力強いタイプです。感情を長くためこまず、素直に表すほうなので胸がすっとします。言葉が速くなったら、ワンテンポだけ休みましょう。"
},
            {
  "id": "heart-chain",
  "label": "鎖のようにつながる",
  "score": 86,
  "text": "感情線が鎖のように連なったタイプです。気持ちの波は少しあっても、その分だけ共感の幅が広いです。気分が揺れる日は、近しい人と短くても話してみましょう。"
}
        ]
      }
    },

    zh: {
      "htmlLang": "zh-Hant",
      "docTitle": "星辰手相 — 精密手相解讀",
      "docDesc": "手心上寫著屬於我的星——一張手心照片就能看的精密手相解讀。手相照片於分析後立即刪除 · 不儲存到伺服器。",
      "brand": "星辰手相",
      "langBtn": "繁體中文",
      "login": "登入",
      "sibLabel": "星辰家族",
      "switchAria": "切換應用",
      "langAria": "選擇語言",
      "sib1": "八字",
      "sib2": "塔羅",
      "sib3": "手相",
      "backHome": "回首頁",
      "home": "回首頁",
      "heroTitle1": "手心上寫著",
      "heroTitle2": "屬於我的星",
      "heroTitle3": "為你解讀",
      "privacyChip": "不儲存照片",
      "bigTitle": "大字",
      "bigDesc": "選單改單欄，字也放大 1.2 倍",
      "bigOn": "開啟",
      "bigOff": "關閉",
      "bigAria": "開啟・關閉大字模式",
      "menuHead": "今天想讀什麼？",
      "menuHeadSub": "今天也輕鬆一點 ✦",
      "palmTitle": "我的精密手相解讀",
      "palmDesc": "生命線・財運線・頭腦線・感情線 4 線精密解讀",
      "dailyTitle": "今日手相能量",
      dailyDesc: "週一～週日 × 手掌七大行星丘 · 免費今日手相能量",
      "compatTitle": "手相速配",
      "compatDesc": "從兩個人的手相看默契",
      "y2027Title": "2027 丁未年\n運勢走向",
      "y2027Desc": "從手相看新一年的強項與留意處",
      "tagFree": "免費",
      "tagStar1": "⭐ 星星 1 顆 · NT$30",
      "tagCompat": "⭐ 星星 2 顆 · NT$60",
      "tagY2027": "⭐ 星星 1 顆 · NT$30",
      "archiveTitle": "我的收藏庫",
      "archiveCountFmt": "{n}篇",
      "archiveHomeSub": "已儲存的手相解讀 · 不儲存照片",
      "archiveDesc": function (n) { return n > 0 ? '已儲存的解讀 ' + n + ' 則 · 不儲存照片' : '已儲存的解讀可以在這裡再看一次'; },
      "inviteTitle": "分享星星",
      "inviteDesc": "每邀1位雙方各得 ⭐ 1顆星！ · 每天最多5位",
      "inviteBadge": "正式上線時",
      "installTitle": "安裝到手機主畫面",
      "installSub": "免下載商店，一點就能直接打開",
      "installBtn": "📲 安裝到手機主畫面",
      "installSheetDesc": "免下載商店，一點就能直接打開",
      "guideIosTitle": "在 iPhone（Safari）安裝",
      "guideIos1": "點下方「分享」按鈕",
      "guideIos2": "點「加入主畫面」",
      "guideIosNote": "再按右上角「新增」就會出現在主畫面。",
      "guideIosInApp": "若在 KakaoTalk、Instagram 等 App 內，請先點分享 →「在 Safari 中開啟」。",
      "guideAndroidTitle": "在 Android 安裝",
      "guideAndroid1": "點右上角「⋮」或下方「≡」選單",
      "guideAndroid2": "選「安裝並建立捷徑」或「加入主畫面」",
      "guideAndroidNote": "選單名稱可能因瀏覽器而略有不同。",
      "guideDesktopTitle": "在電腦瀏覽器安裝",
      "guideDesktop1": "點網址列右側的安裝圖示或「⋮」選單",
      "guideDesktop2": "選擇「安裝應用程式」",
      "guideDesktopNote": "之後就能像 App 一樣從桌面開啟。",
      "footerTerms": "服務條款",
      "footerPrivacy": "隱私權政策",
      "footerDisclaimer": "本手相解讀為基於 AI 的傳統詮釋參考內容，並非醫學或科學診斷。",
      "footerPrivacyNote": "手相照片於分析後立即刪除 · 不儲存",
      "footerContact": "聯絡 help.bbstudio@gmail.com",
      "footerCopy": "© 2026 星辰手相 (songeum.bbsaju.com)",
      "palmEyebrow": "✋ 我的精密手相解讀",
      "palmCaptureH": "請把手心對準引導框",
      "palmCaptureSub": "把手張開，讓手相紋路看得更清楚",
      "priceLabel": "⭐ 星星 1 顆 · NT$30",
      "priceNote": "上市前免費預覽 · 正式上線時付款",
      "priceAria": "查看我的精密手相解讀費用說明",
      "payTitle": "⭐ 我的精密手相解讀 · 預計付款說明",
      "payHeroPrice": "⭐ 星星 1 顆 <small>(NT$30)</small>",
      "payHeroText": "正式上線時，⭐ 星星 1 顆（NT$30）即可開啟我的精密手相解讀。",
      "payDraftNote": "目前是上市前的<strong>免費預覽</strong>，不需實際付款即可直接體驗。",
      "payItems": ["生命線・財運線・頭腦線・感情線 4 線精密解讀", "手相照片在分析後立即消失", "與星辰八字・星辰塔羅共用同一個 ⭐ 星星錢包"],
      "paySmall": "正式上線時，⭐ 星星為 1 顆 NT$30 · 10+1 顆 NT$300。4 線深度分析每線各 ⭐ 星星 1 顆（NT$30），全部合購為 ⭐ 星星 2 顆（NT$60）。 · 有效期限 1年",
      "payContinue": "以免費預覽繼續查看",
      "resPriceChip": "⭐ 星星 1 顆 (NT$30) · 免費預覽",
      "handLabel": "要看哪一隻手？",
      "leftHand": "左手",
      "leftHandSub": "天生的氣質",
      "rightHand": "右手",
      "rightHandSub": "現在・未來",
      "privacyBadge": "手相照片不會存到伺服器，分析後立即消失",
      "previewOnlyChip": "只在自己的裝置上預覽",
      "photoPreviewAlt": "所選照片預覽（不上傳伺服器）",
      "takePhoto": "拍照",
      "pickPhoto": "從相簿選擇",
      "analyzeThisPhoto": "用這張照片解讀",
      "clearPhoto": "立即清除照片",
      "demoBtn": "不用照片，用範例體驗",
      "demoBtnSub": "直接看範例手相結果",
      "protoNote": "目前是上市前的<strong>免費預覽</strong>，以範例手相解讀呈現 · 正式上線時將由 Gemini Vision AI 讀取手相照片",
      "privacyStrip": "手相照片於分析後立即刪除 · 只在自己手機上預覽 · 上市前免費預覽階段不會傳到伺服器 · 離開頁面照片立即刪除",
      "palmTips": ["把手心張開，指尖也對準框內。", "在明亮的地方拍，不要有陰影。", "手相紋路清晰可見最好。"],
      "guidePalm": {
        "heart": "感情線",
        "head": "頭腦線",
        "life": "生命線",
        "wealth": "財運線"
      },
      "toastNotImage": "請選擇圖片檔（jpg・png）",
      "anPalmTitle": "正在沿著手相紋路解讀…",
      "anPhotoSub": "照片在分析結束後立即消失",
      "anDemoSub": "正在用範例手相解讀（不使用照片）",
      "scoreSmall": "綜合",
      "scoreUnit": "分",
      "palmBreakTitle": "四條手相線",
      "scoreHint": "滿分 100 分",
      "resCompatBars": "三種默契",
      "demoChip": "上市前免費預覽",
      "resultDemoNote": "✨ 目前是<strong>上市前免費預覽</strong>，以範例手相解讀呈現 · 正式上線時 Gemini Vision AI 會分析真實照片",
      "saveCard": "儲存結果卡片",
      "saveArchive": "存到收藏庫",
      "savedArchive": "已存到收藏庫",
      "yearGo": "{emoji} {yearShort}",
      "deepArcBadge": "深度 · {name}",
      "deepArcBundle": "四線完整深度",
      "deepArcNote": "正在開啟收藏庫裡保存的深度解讀 · 沒有儲存照片",
      "deepArcNames": {"life": "生命線", "money": "財運線", "head": "頭腦線", "heart": "感情線"},
      "deepQuickTitle": "4線深度快速打開", "deepQuickSub": "點一下就能直接打開想看的線", "deepQuickBadge": "⭐ 星星 1 顆 · NT$30", "deepQuickNames": {"life":"生命線", "money":"財運線", "head":"頭腦線", "heart":"感情線"},
      "goDeep": "4 線深度分析",
      "goDeepSub": "每線星星 1 顆 · NT$30 起",
      "retakePalm": "重新看另一隻手",
      "retakeOtherRight": "也看看右手", "retakeOtherLeft": "也看看左手",
      "disclaimer": "本手相解讀為基於 AI 的傳統詮釋參考內容，並非醫學或科學診斷。",
      "toastArchived": "已存到收藏庫 · 沒有儲存照片",
      "toastCardSaved": "已儲存結果卡片",
      "toastCardReady": "已製作結果卡片",
      "shareSheetTitle": "📸 結果卡片",
      "shareCardNote": "不放照片，只放今天解讀結果的卡片（1080×1350 PNG）。",
      "shareCardSave": "儲存圖片",
      "shareCardTip": "如果無法儲存，請長按圖片再存到相簿試試看。",
      "cardEmptyTag": "照片儲存 0 · 只放結果的卡片",
      "cardModePalm": "手相解讀",
      "cardLeft": "左手",
      "cardRight": "右手",
      "cardOverall": "綜合",
      "cardFooterPrivacy": "手相照片於分析後立即刪除 · 照片儲存 0",
      "cardBrandSub": "星辰工作室 · 精密手相解讀",
      "close": "關閉",
      "archiveHeadTitle": "🗂️ 我的收藏庫",
      "archiveHead": "已儲存的解讀",
      "archiveSub": "已儲存的解讀只保存在這台裝置。不儲存照片。",
      "archiveEmpty": "還沒有儲存的解讀",
      "archiveEmptySub": "看完手相後，試著存到收藏庫吧。",
      "archiveEmptyBtn": "去看手相",
      "archiveOpen": "再看一次",
      "archiveDel": "刪除",
      "archiveDeleted": "已從收藏庫移除",
      "archiveNoPhoto": "無照片的解讀",
      "archiveCount": function (n) { return '共 ' + n + ' 則 · 最多 50 則'; },
      "compat": {
        "eyebrow": "💞 手相速配",
        "chip": "免費預覽",
        "heading": "從兩個人的手相看默契",
        "sub": "一個人先笑，另一個人慢半拍跟著笑的組合",
        "priceBadge": "⭐ 星星 2 顆 · NT$60",
        "priceSub": "兩個人的手相 2 張比較 · 正式上線時付費 · 照片儲存 0",
        "slotsTitle": "兩個人的手相 2 張",
        "slotMe": "我的手相",
        "slotMeSub": "先放自己的手心照片",
        "slotOther": "對方的手相",
        "slotOtherSub": "要看速配的對方手心照片",
        "slotEmpty": "加上照片就會顯示在這裡",
        "cam": "拍照",
        "album": "相簿",
        "remove": "移除",
        "photoAlt": "所選手相照片預覽（不會上傳伺服器）",
        "previewChip": "只在自己裝置上預覽",
        "privacyLine": "手相照片只在自己手機上預覽 · 分析結束或離開頁面就立即刪除",
        "compare": "比較兩人的速配",
        "compareSub": "⭐ 星星 2 顆 · NT$60 · 正式上線時付費",
        "comparedToast": "已用免費預覽解讀兩人的手相速配",
        "needBoth": "加上兩個人的手相照片就能開始比較",
        "otherGuide": "請加上對方的手相照片",
        "payTitle": "⭐ 手相速配 · 付款預告",
        "payHeroPrice": "⭐ 星星 2 顆 <small>(NT$60)</small>",
        "payHeroText": "正式上線時以 ⭐ 星星 2 顆（NT$60）開啟兩個人的手相速配。",
        "payItems": ["我的手相＋對方的手相，2 張比較", "手相照片只在自己手機上預覽 · 不會儲存", "與星辰八字、星辰塔羅共用同一個 ⭐ 星星錢包"],
        "score": 87,
        "summary": "兩人的手相有著不同的節奏。一方多照顧一點，另一方就輕鬆一些——是越相處越自在的緣分。",
        "bars": [
        {
          "emoji": "💗",
          "name": "感情線默契",
          "sub": "愛情・表達方式",
          "score": 89,
          "me": "把心意直接說出口，習慣先靠近對方",
          "other": "把收到的話反覆放在心裡，慢慢才回應",
          "text": "表達的速度略有不同，方向卻一致——一方先打開心門，另一方會長久珍藏。"
        },
        {
          "emoji": "🧠",
          "name": "頭腦線默契",
          "sub": "思考・決定速度",
          "score": 86,
          "me": "抓住重點就快速決定，馬上行動",
          "other": "仔細推演各種可能，穩妥才決定",
          "text": "果斷與謹慎正好配對——越急的時候，彼此的方式越能替對方擋下失誤。"
        },
        {
          "emoji": "🌿",
          "name": "生命線・生活節奏",
          "sub": "能量・一天的步調",
          "score": 85,
          "me": "偏早起型，把行程排得滿滿的能量",
          "other": "傍晚精神才上來，慢慢休息補滿的能量",
          "text": "一天的節奏不同，休息的方式卻很像——週末挑一次約好「什麼都不做」吧。"
        },
        {
          "emoji": "💰",
          "name": "財運線・金錢觀",
          "sub": "消費・儲蓄的呼吸",
          "score": 83,
          "me": "想花的地方不吝嗇，習慣先花再說",
          "other": "預留緊急金，為未來一點一滴存下來",
          "text": "花錢的一方與存錢的一方相遇，正好取得平衡——大筆支出前先互相確認一次就好。"
        }
      ],
        "goodTitle": "一起做更好的事",
        "goodText": "傍晚散步、一起規劃旅行、分擔小小的家事",
        "cautionTitle": "要留意的事",
        "cautionText": "累的時候話會變短。先停半拍再開口",
        "note": "正式上線時將用兩個人的手相照片解讀。照片不會被儲存。",
        "btnPalm": "先看我的手相",
        "btnOther": "看另一個人的手相",
        "handHint": "左手＝天生氣質 · 右手＝目前流勢",
        "insightLabel": "手組合洞察",
        "barsTitle": "四種手相默契",
        "combos": {
          "RR": {
            "score": 87,
            "lines": [89, 86, 85, 83],
            "title": "當下的現實默契",
            "text": "兩人都看代表「當下流勢」的右手——現在的生活、感情與目標方向一致，一起規劃今天、約會、同居或結婚的力道都很強。",
            "summary": "兩人的手相有著不同的節奏。一方多照顧一點，另一方就輕鬆一些——是越相處越自在的緣分。"
          },
          "LL": {
            "score": 88,
            "lines": [87, 88, 86, 84],
            "title": "天生的本性默契",
            "text": "兩人都看代表「天生氣質」的左手——不加修飾的本質很相似，越看越自在，連彼此的小時候都能理解。",
            "summary": "根性相似的兩個人。不用解釋也能相通——時間越久越自在的緣分。"
          },
          "LR": {
            "score": 91,
            "lines": [90, 88, 89, 87],
            "title": "天生氣質 × 當下流勢，互補默契",
            "text": "你的左手（天生氣質）由對方的右手（當下流勢）帶著走——對方能把你先天的特質變成現在的你。",
            "summary": "對方的「現在」喚醒你天生的特質。在一起時，心中的可能性會走向現實。"
          },
          "RL": {
            "score": 90,
            "lines": [89, 90, 88, 86],
            "title": "當下流勢 × 天生氣質，支撐默契",
            "text": "你的右手（當下流勢）由對方的左手（天生氣質）穩住——對方的深厚本性會安定你現在奔跑的速度。",
            "summary": "對方深厚的根會接住你現在奔跑的腳步。即使走在前方，重心依然穩固。"
          }
        },
        "momentsTitle": "✨ 兩人湊在一起就發光的瞬間 TOP 3",
        "momentsSub": "日常中常見的場景",
        "moments": [
          {
            "t": "晚上八點，聊今天發生的事",
            "d": "一個說個不停，另一個邊點頭邊笑——一天的結尾變得暖呼呼"
          },
          {
            "t": "一起規劃旅行的時候",
            "d": "大方向由一個人來抓，細節路線交給另一個人——分工剛剛好"
          },
          {
            "t": "小爭執後和好的時候",
            "d": "先伸手的一方和馬上笑出來的一方，自然就位"
          }
        ],
        "frictionTitle": "⚡ 容易碰上的瞬間 & 解法",
        "frictions": [
          {
            "t": "累的時候話變少",
            "d": "很容易生出委屈",
            "fix": "先讓對方休息十分鐘，再說一句「晚點聊也可以」"
          },
          {
            "t": "決定速度不一樣的時候",
            "d": "快決定的一方和慢慢挑的一方會卡住",
            "fix": "一起訂個期限，例如「讓我想到明天早上」"
          }
        ],
        "fixLabel": "解法",
        "flowTitle": "🗓️ 2027 年關係走向",
        "flow": [
          {
            "label": "上半年",
            "text": "3～5月，適合一起規劃新計畫——小旅行或共同目標會讓關係升溫。"
          },
          {
            "label": "下半年",
            "text": "9～11月，配合彼此節奏的時期——用行動比用言語更容易確認心意。"
          }
        ],
        "oneLineTitle": "💬 今天就能傳的一句話",
        "oneLineSub": "直接複製傳出去看看",
        "oneLineText": "今天你笑著看我的樣子，我最喜歡。明天也待在我身邊吧。",
        "flipCta": "換另一隻手再看一次速配",
        "flipSub": "現在：{cur} → 下一步：{next}"
      },
      "y2027": {
        "eyebrow": "🐑 2027 丁未年運勢走向",
        "heading": "穩穩推進就能看見成果的一年",
        "score": 82,
        "summary": "手相的踏實與沉穩的恢復力很適合 {year} 年的走勢。比起急躁的春天，秋天更能發光。",
        "seasons": [
            {
  "name": "春",
  "score": 84,
  "text": "播種的時節——適合學習與開始"
},
            {
  "name": "夏",
  "score": 76,
  "text": "體力比速度更重要——先顧好狀態"
},
            {
  "name": "秋",
  "score": 88,
  "text": "收穫與緣分——擱置的事會開花結果"
},
            {
  "name": "冬",
  "score": 80,
  "text": "整理與充實——新計畫沉穩準備"
}
        ],
        "strengthsTitle": "今年的強項",
        "strengths": ["踏實是你的武器——頭腦線筆直延伸", "讓人願意跟隨的安心感——感情線柔和地延續", "抓得住漏掉的錢——財運線穩定"],
        "cautionsTitle": "今年的留意處",
        "cautions": ["忍到最後一次爆發的語氣——小小的心情也要馬上說出口", "秋季行程超載——每個月留一天空白"],
        "note": "上市前免費預覽 · 正式上線時會依照我的手相個人化分析",
        "seasonHead": "四季走向",
        "btnPalm": "看我的手相",
        "gate": {
          "badge": "{emoji} {yearShort}運勢走向",
          "headline": "先看自己的手相，一年的運勢才準確",
          "explain": "把你的手相四線（生命線、財運線、頭腦線、感情線）疊上 {yearShort}（{elPair}）之氣，讀出 12 個月的運勢流。",
          "step1": "① 看我的手相",
          "step2": "② {year} 12 個月配對",
          "star": "（⭐ 星星 1 顆）",
          "cta": "✋ 先看我的手相",
          "sample": "👀 免費預覽",
          "note": "正式上線時會依手相照片為你配對 12 個月 · 現在可先用免費預覽",
          "matchedPill": "✅ 依我的手相（{hand}・{score}{unit}）配對",
          "matchedNote": "目前是免費預覽文案依我的手相（{hand}・{score}{unit}）配對 · 正式上線時由 Gemini Vision AI 分析實際手相"
        },
        "monthFlow": {
          "title": "📅 {year} 12 個月運勢流",
          "hint": "{yearShort} · {elPair}",
          "lead": "手相四線之上，{yearLabel}的 {A}・{B} 之氣在十二個月裡如何流動，我們逐月為您解讀。每月附上關鍵字、分數與務必留意的重點。",
          "bestLabel": "✨ 最佳月份 TOP 2",
          "careLabel": "⚠️ 留意月份",
          "chartTitle": "12 個月氣勢一覽",
          "chartAria": "{year} 年 1 月至 12 月運勢分數長條圖",
          "legendPeak": "最佳",
          "legendCare": "留意",
          "pointLabel": "重點",
          "warnLabel": "留意",
          "months": [
            {
              "m": 1,
              "label": "1月",
              "emoji": "❄️",
              "kw": "整備與回歸",
              "score": 79,
              "kind": "point",
              "text": "{A}之氣喚醒頭腦線，讓新年計畫清晰成形；{B}之氣慢慢把失序的生活節奏調回原位。",
              "tip": "今年的目標別鋪太大，只寫三件事就好。"
            },
            {
              "m": 2,
              "label": "2月",
              "emoji": "🌙",
              "kw": "溫馨中整理",
              "score": 81,
              "kind": "point",
              "text": "{A}之氣柔和地溫暖感情線，{B}之氣讓家人相聚更自在。適合向許久未聯絡的人送上一聲問候的月份。",
              "tip": "連假行程排一半就好，其餘時間留給補充體力。"
            },
            {
              "m": 3,
              "label": "3月",
              "emoji": "🌱",
              "kw": "萌芽與出發",
              "score": 85,
              "kind": "point",
              "text": "{A}之氣推動新的開始，{B}之氣穩穩托住腳下。最適合開始學習或準備證照的月份。",
              "tip": "先為學習訂下小預算，才容易持久。"
            },
            {
              "m": 4,
              "label": "4月",
              "emoji": "🌸",
              "kw": "開花與實踐",
              "score": 86,
              "kind": "point",
              "text": "{A}之氣筆直照亮頭腦線，讓決斷更快。把春天立下的計畫化為行動，進度會明顯加快。",
              "tip": "擱置的聯絡或提案，這個月至少完成一件。"
            },
            {
              "m": 5,
              "label": "5月",
              "emoji": "🌿",
              "kw": "調整步調",
              "score": 80,
              "kind": "warn",
              "text": "{A}之氣轉強的月份，幹勁衝在前面，體力卻容易跟不上。先留意生命線發出的疲勞與睡眠訊號。",
              "tip": "行程之間留個十分鐘的休息空檔。"
            },
            {
              "m": 6,
              "label": "6月",
              "emoji": "🌧️",
              "kw": "心上的梅雨",
              "score": 75,
              "kind": "warn",
              "text": "{A}之氣與 {B} 之氣相撞，心情容易急躁。感情線可能變得敏感，說話前先停一拍。",
              "tip": "睡眠提早三十分鐘，先守住體力。"
            },
            {
              "m": 7,
              "label": "7月",
              "emoji": "🌊",
              "kw": "水面重整",
              "score": 78,
              "kind": "point",
              "text": "{B}之氣轉重，身心都容易慢下來。財運線尚稱穩定，與其新增開銷，不如專注檢查固定支出。",
              "tip": "休假與大筆支出請事先訂好上限。"
            },
            {
              "m": 8,
              "label": "8月",
              "emoji": "🌡️",
              "kw": "熱浪中減速",
              "score": 74,
              "kind": "warn",
              "text": "{A}之氣最為熾熱的月份。一急，失誤與疲憊會一起到來，請用頭腦線的踏實把速度降下來。",
              "tip": "重要合約・決定多確認一次，新的事宜延到 9 月。"
            },
            {
              "m": 9,
              "label": "9月",
              "emoji": "🍂",
              "kw": "收穫之門",
              "score": 88,
              "kind": "point",
              "text": "涼意把 {A} 的熱轉化為實質成果。春天準備的事開始結果，財運線會帶來新的提案。",
              "tip": "把準備好的那份提案拿出來試試看。"
            },
            {
              "m": 10,
              "label": "10月",
              "emoji": "🌕",
              "kw": "最豐盛的果實",
              "score": 90,
              "kind": "point",
              "text": "{A}之氣同時照亮財運線與頭腦線，是一年中最棒的月份。完成擱置的事、抓住新機會都最合適。",
              "tip": "向感謝的人表達心意，並積極迎接新的合作與提案。"
            },
            {
              "m": 11,
              "label": "11月",
              "emoji": "🍁",
              "kw": "溫暖收尾",
              "score": 86,
              "kind": "point",
              "text": "{B}之氣把這一年累積的東西牢牢綁好。感情線柔軟下來，適合與家人和親近緣分共度時光。",
              "tip": "年底行程塞滿之前，一定要留一天空白。"
            },
            {
              "m": 12,
              "label": "12月",
              "emoji": "🕯️",
              "kw": "整理與準備",
              "score": 80,
              "kind": "point",
              "text": "{A}之氣漸收，是平靜回顧一年的時節。把做成的事和學到的事整理好，明年藍圖就會更清晰。",
              "tip": "明年的計畫只挑三件，輕鬆起步。"
            }
          ]
        }
      },
      ganji: {
        stems: ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'],
        branches: ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'],
        animals: ['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'],
        animalsHan: ['鼠', '牛', '虎', '兔', '龍', '蛇', '馬', '羊', '猴', '雞', '狗', '豬'],
        elems: { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' },
        yearLabel: '{year} {stemHan}{branchHan}年（{animalHan}年）',
        yearShort: '{year} {stemHan}{branchHan}年',
        tileTitle: '{year} {stemHan}{branchHan}年\n運勢走向',
        tileDesc: '我的手相 × {yearShort}<span class="nb">（{elPair}）</span>',
        eyebrow: '{emoji} {yearLabel}運勢走向',
        zodiac: '{emoji} {animalHan}年（{animal}）',
        groundTitle: '我的手相 × {yearShort}（{elPair}）運勢走向',
        groundIntro: '手相四線（生命線、財運線、頭腦線、感情線）是不變的地圖。每一年流轉的天干地支之氣會流過其上，形成那一年的運勢。{yearLabel}是 {A} 與 {B} 之氣同行的年份。',
        groundLines: [
          { k: 'life', tag: '生命線', sub: '體力・生活節奏', text: '{A}之氣帶來活力，{B}之氣讓生活節奏更穩。' },
          { k: 'wealth', tag: '財運線', sub: '務實・金錢嗅覺', text: '{A}之氣打開新的收入之門，{B}之氣守住存下的錢。' },
          { k: 'head', tag: '頭腦線', sub: '專注・分析力', text: '{A}之氣讓決斷更快，{B}之氣減少失誤。' },
          { k: 'heart', tag: '感情線', sub: '共感・緣分', text: '{A}之氣打開心情的表達，{B}之氣讓關係更自在。' }
        ],
        groundNote: '把傳統干支之氣疊在手相四線上的參考內容。'
      },
      "sheetLoginTitle": "登入",
      "sheetLoginBody": "<div class=\"sheet-hero\"><span class=\"sheet-emoji\">✨</span><h3>正式上線時將開放連結</h3><p>用與星辰八字・星辰塔羅相同的<strong>星辰帳號</strong>一個就能登入。目前是上市前免費預覽，不用登入也能點開所有選單。</p></div><div class=\"auth-chips\"><span>G Google</span><span>✉️ 電子郵件</span></div><p class=\"sheet-small\">正式上線時會以 Supabase 驗證連結，⭐ 星星錢包也由三個 App 共用。</p>",
      "sheetTermsTitle": "服務條款",
      "sheetTermsBody": "<p class=\"legal-updated\">生效日：2026年12月27日</p><p>本條款訂定 <strong>星辰工作室</strong>（以下稱「本公司」）所營運之 星辰手相（以下稱「本服務」，<a href=\"https://songeum.bbsaju.com\" target=\"_blank\" rel=\"noopener\">https://songeum.bbsaju.com</a>）的使用條件・程序及本公司與使用者間的權利・義務・責任。星辰手相與星辰八字・星辰塔羅共用同一登入帳號與 ⭐ 星星錢包，本條款適用於星辰手相服務。</p><h3>1. 目的及定義</h3><p>本條款旨在規範本公司與使用者就本服務使用所生的權利・義務及責任事項。<strong>使用者</strong>：依本條款使用本服務的人。<strong>帳號</strong>：以 Email・Google・Kakao 登入建立，於星辰系列服務共用的識別資訊。<strong>⭐ 星星</strong>：付費購買或由服務依指定方式（邀請朋友等）免費發送，用於付費解讀的服務內貨幣。<strong>付費內容</strong>：以星星開啟的手相精密解讀、4 線深度分析、手相速配、年度運勢等數位內容。</p><h3>2. 條款的效力及變更</h3><p>本條款於服務畫面公告時生效。本公司在不違反相關法令的範圍內得修訂條款，並於生效日至少 7 日前（對使用者不利或重大的變更為 30 日前）在本頁面公告。若不同意變更，可停止使用並申請退會。</p><h3>3. 服務內容</h3><p>星辰手相是以一張手相（手掌）照片進行 AI 精密手相解讀的服務，包含今日手相能量（免費）、我的精密手相解讀（4 線）、4 線深度分析、手相速配（比較兩人的手相）、年度運勢流、收藏庫（僅將解讀文字存在您的裝置，最多 50 則）、結果卡片（1080×1350 PNG）儲存・分享，以及早晨手相提醒設定等。本服務提供韓文・英文・日文・繁體中文。本公司得變更、新增或暫停本服務的內容・功能・費用。</p><h3>4. AI 內容告知及免責</h3><p>所有手相解讀皆非人工諮詢，而是<strong>由 AI 技術（Google Gemini Vision API 等）、傳統手相學詮釋與演算法自動生成的娛樂、自我省思與參考內容</strong>。不會逐篇由人工檢視，亦不保證正確性與完整性。<strong>並非醫學或健康上的診斷、治療・處方、心理諮商，也不是法律・投資・財務・稅務建議</strong>，屬於非醫療、非投資、非法律的參考內容。不得作為醫療、法律、投資、財務等需專業判斷之重大決定的依據；重要決定請務必諮詢相關專業人士。除故意或重大過失外，本公司對信任解讀結果所作的決定或損害不負責任；但因本公司歸責事由造成的損害，將依相關法令負責。</p><h3>5. 目前提供狀態（免費預覽）</h3><p>正式上市前以<strong>免費預覽</strong>狀態提供，目前不會收取任何款項。畫面上顯示的付費商品（⭐ 星星 1 顆 990 韓元・⭐ 星星 2 顆 1,900 韓元・10+1 顆 9,900 韓元等）之價格與付款串接將於正式上市時適用，導入付費付款時起適用下述撤回申請・退款規定。目前可以透過上市前免費預覽的範例手相解讀體驗本服務。</p><h3>6. 會員註冊・帳號管理</h3><p>正式上線時可使用 Email・Google・Kakao 登入註冊，未滿 14 歲兒童須經法定代理人同意方得註冊。使用者有責任妥善管理帳號，不得轉讓、出借或非法使用。因疏於管理帳號所造成的損失由使用者本人負責。</p><h3>7. ⭐ 星星的購買・使用</h3><p>⭐ 星星可於星辰八字・星辰塔羅・星辰手相共用。付費 ⭐ 星星的價格・組合（例：⭐ 星星 1 顆 990 韓元、⭐ 星星 2 顆 1,900 韓元、10+1 顆 9,900 韓元）依付款畫面顯示為準。免費發送的 ⭐ 星星（活動・邀請獎勵等，邀請方每天最多 5 位）不在退款範圍內，退款時本公司得優先扣除免費部分。星星有效期限自購買・發放日起1年內有效（付費・贈送相同）。退會時未使用的付費 ⭐ 星星依退款規定處理。</p><h3>8. 撤回申請及退款（依電子商務法第 17 條）</h3><p><strong>① 未使用的付費 ⭐ 星星</strong>：購買後未使用的付費 ⭐ 星星，可於<strong>購買日起 7 日內</strong>申請全額撤回（退款）。若已部分使用，將就扣除已使用 ⭐ 星星後的<strong>剩餘部分依付款金額比例退款</strong>（例：以 9,900 韓元購買 11 顆並使用 3 顆 → 剩餘 8 顆部分退還 7,200 韓元）。<br /><strong>② 已開始閱覽・提供的數位內容</strong>：手相精密解讀、4 線深度分析、手相速配等解讀結果開始提供（閱覽）後，原則上限制撤回申請。本公司於付款前告知並取得您的同意。若因系統錯誤等本公司歸責事由導致無法正常閱覽，將全額復原 ⭐ 星星或 100% 退還付款金額。解讀未開始或生成失敗時，將不扣除 ⭐ 星星或全額復原。<br /><strong>③ 申請方式</strong>：請將購買時間・付款方式・事由寄至 <a href=\"mailto:help.bbstudio@gmail.com\">help.bbstudio@gmail.com</a> 或 <a href=\"mailto:bbsaju.help@gmail.com\">bbsaju.help@gmail.com</a>。於營業日基準不延遲地處理；實際退款入帳時間可能因發卡行或 PG 而異。</p><h3>9. 手相照片的處理及上傳規則</h3><p>手相（手掌）照片僅用於解讀，<strong>於分析結束後立即刪除</strong>，不儲存在伺服器（詳見隱私權政策）。使用者僅可上傳<strong>本人或取得合法同意者的手相照片</strong>，不得上傳<strong>侵害他人照片・肖像權・著作權</strong>，或含有臉部・身分證件・敏感個人資料的照片。為手相速配上傳對方的手相照片時，亦須取得對方同意；所上傳照片的權利與責任由使用者本人承擔。本公司判認為權利侵害或不適當的照片時，得拒絕分析或限制提供結果。結果卡片與收藏庫不會儲存照片。</p><h3>10. 禁止行為</h3><p>使用者不得有下列行為：① 盜用他人資訊・照片或侵害他人權利；② 以重複註冊、冒用他人名義、虛假或自我邀請、自動化程式輸入邀請代碼等不當方式獲得・使用 ⭐ 星星；③ 妨礙服務營運或異常存取・使用；④ 未經授權複製・散布・修改・逆向工程・自動蒐集（爬蟲）或商業利用本服務的軟體・內容；⑤ 上傳違法・猥褻・暴力・歧視・毀謗目的的照片或資訊；⑥ 違反相關法令或公序良俗。違反時，本公司於事先通知後（緊急時事後通知）得限制使用、回收不當獲得的 ⭐ 星星或解除契約，必要時得採取民事・刑事法律措施。</p><h3>11. 青少年保護</h3><p>星辰手相的內容為不分年齡皆可使用的健全參考內容。未滿 14 歲兒童須經法定代理人同意方得註冊會員；未滿 19 歲青少年在將解讀結果作為重要決定依據前，請先與監護人討論。</p><h3>12. 智慧財產權及禁止無權複製</h3><p>本服務的設計・插畫・標誌・商標・手掌圖示・手相解說・解讀文字・結果卡片・軟體等一切智慧財產權，屬於本公司或正當權利人。除個人且非商業目的外，未經本公司事前書面同意，不得重製・散布・修改・製作衍生著作・自動蒐集（爬蟲）・商業利用或提供第三人。違反時本公司得限制使用並採取民事・刑事法律措施。使用者個人儲存的結果卡片僅得用於個人用途。</p><h3>13. 服務變更・中斷及責任限制</h3><p>本公司得變更本服務的內容・功能・費用或暫停提供，並儘可能事先公告。因天災・系統維護・通訊障礙・外部 AI 服務（Google Gemini 等）障礙等無法控制之事由可能中斷。除故意或重大過失外，本公司對使用本服務所生損害不負責任；因本公司歸責事由造成的損害，將依相關法令負責。並依消費者爭議解決基準（公平交易委員會告示）處理。</p><h3>14. 爭議解決及準據法</h3><p>本條款依大韓民國法令解釋・適用。因使用本服務發生爭議時，本公司與使用者應誠信協商；協商不成時，得向相關法令所定之管轄法院起訴。使用者亦得依消費者基本法申請消費者爭議調解（消費者爭議調解委員會等）。</p><h3>15. 事業者資訊及客服中心</h3><p>商號：<strong>별별스튜디오</strong>（星辰工作室） · 代表人：박희경（Park Hee-kyung） · 服務名稱：星辰手相（songeum.bbsaju.com） · 商業登記號碼：882-25-02271 · 地址：仁川廣域市延壽區鸚哥蓋路262 東慶廣場 801室/802室 · 通訊販售業申報號碼：核發後補上 · 客服中心：<a href=\"tel:+821080829466\">+82-10-8082-9466</a> · <a href=\"mailto:help.bbstudio@gmail.com\">help.bbstudio@gmail.com</a> / <a href=\"mailto:bbsaju.help@gmail.com\">bbsaju.help@gmail.com</a>。通訊販售業申報完成後將立即更新於本頁面。</p>",
      "sheetPrivacyTitle": "隱私權政策",
      "sheetPrivacyBody": "<div class=\"policy-highlight\"><span>🔒</span><div><strong>手相照片於分析後立即刪除</strong><p>手相照片不會存到伺服器。分析結束的瞬間就立即消失。結果卡片與收藏庫也不會放入照片。</p></div></div><p class=\"legal-updated\">最後更新：2026年12月27日</p><p>星辰手相（以下稱「本服務」，<a href=\"https://songeum.bbsaju.com\" target=\"_blank\" rel=\"noopener\">https://songeum.bbsaju.com</a>）由 <strong>星辰工作室</strong> 營運，與 星辰八字・星辰塔羅 共用同一登入帳號與 ⭐ 星星錢包。個人資料依下列方式處理。</p><h3>1. 蒐集的資訊及手相照片處理</h3><p><strong>手相照片（使用者自行拍攝・選擇時）</strong>：僅用於 AI 手相解讀，<strong>於分析後立即刪除</strong>。不會儲存在伺服器・資料庫・收藏庫・結果卡片，目前上市前免費預覽階段僅在瀏覽器記憶體內預覽。<br /><strong>會員註冊・登入（正式上線時）</strong>：電子郵件、社群帳號識別碼（UID）、暱稱、個人頭像（若提供）、連線紀錄（IP 位址・裝置・瀏覽器・連線時間）。<br /><strong>⭐ 星星・邀請・收藏庫（正式上線時）</strong>：星星持有・獲得・使用紀錄，邀請代碼・關係，收藏庫儲存內容。<br /><strong>手相速配</strong>：自己與對方的手相照片（各於分析後立即刪除，不儲存）、手部選擇（左手・右手）與比較結果。<br /><strong>網頁推播通知（僅於開啟通知時）</strong>：瀏覽器推播訂閱端點網址、通知加密金鑰（p256dh・auth）、時區、希望通知時間、語言、裝置與瀏覽器資訊（User-Agent）、通知開關與發送紀錄。<br /><strong>導入付費付款後（串接 PG 後）</strong>：商品・金額、付款・退款紀錄（由付款代辦業者處理的資訊）。<br /><strong>聯絡詢問</strong>：電子郵件與詢問內容。</p><p>目前為正式上市前的免費預覽，不會收取任何付款。收藏庫・畫面設定・提醒設定<strong>僅儲存在您的瀏覽器（localStorage）</strong>（收藏庫僅解讀文字最多 50 則、照片 0 張）。正式上線後，登入資訊・⭐ 星星資訊與網頁推播訂閱資訊儲存在 Supabase；使用 AI 手相解讀時，手相照片會依下述第 4 點傳送至 Google Gemini Vision API，並於分析後立即銷毀。</p><h3>2. 個人資料的蒐集・利用目的</h3><p>產生並顯示 AI 手相解讀結果、手相速配比較、結果卡片・收藏庫功能、維持登入狀態與管理帳號、確認・獲得・使用星辰八字・星辰塔羅・星辰手相共用的 ⭐ 星星、提供朋友邀請功能、發送早晨手相提醒（開啟通知時）、回覆詢問、防止不當使用與邀請濫用、維持服務穩定及履行法令義務、導入付費付款後的付款與退款處理。</p><h3>3. 保存・利用期間及刪除</h3><p><strong>手相照片</strong>：於分析結束後立即銷毀，不儲存在伺服器。使用者按下「立即清除照片」或離開頁面時，亦會立即從記憶體刪除。<br /><strong>會員資訊・⭐ 星星・邀請紀錄</strong>：會員退會時將不延遲地銷毀。但依相關法令保存：契約・撤回申請紀錄 5 年，付款・商品供應紀錄 5 年，消費者申訴・爭議處理紀錄 3 年（電子商務法），網站訪問紀錄 3 個月（通訊秘密保護法）。<br /><strong>收藏庫・畫面設定等瀏覽器儲存值</strong>：透過畫面或清除瀏覽器網站資料即可立即刪除。<br /><strong>網頁推播訂閱資訊</strong>：於關閉通知時停止發送（停用），會員退會時該帳號的訂閱資訊將不延遲地一併刪除。清除瀏覽器網站資料也會解除瀏覽器端的訂閱。<br />傳送至 AI 的手相照片，本公司不另行保存。</p><h3>4. 第三方提供・委託處理・跨境傳輸</h3><p>除法令要求外，本公司不向第三方提供個人資料。為提供服務，委託處理並跨境傳輸予以下業者（HTTPS 加密傳輸）。<br /><strong>Supabase, Inc.</strong> — 登入認證、帳號・⭐ 星星資料庫、網頁推播訂閱資訊儲存・查詢 — 電子郵件・社群識別碼・暱稱・頭像・⭐ 星星・邀請紀錄、網頁推播訂閱資訊（推播端點・加密金鑰・時區・希望通知時間・語言・裝置資訊） — Supabase 資料中心所在國家（營運區域），至退會為止。<br /><strong>Google LLC（Gemini Vision API）</strong> — 手相照片 AI 分析 — 手相（手掌）照片、手部選擇（左手・右手） — 美國等 Google 資料中心所在國家，分析後立即銷毀・本公司不另行保存。<br /><strong>GitHub, Inc.（GitHub Pages）</strong> — 靜態網站代管 — 連線 IP・裝置・瀏覽器資訊 — 美國等 GitHub 資料中心所在國家。<br /><strong>Cloudflare, Inc.</strong> — 網域 DNS・CDN・安全（HTTPS）傳送 — 連線 IP・裝置・瀏覽器資訊 — 美國等 Cloudflare 資料中心所在國家。<br /><strong>瀏覽器推播服務（Google FCM、Apple、Mozilla、Microsoft 等）</strong> — 網頁推播通知發送（開啟通知時） — 推播訂閱端點・加密後的通知內容 — 各業者基礎設施所在國家、通知發送時點。</p><p>您可拒絕跨境傳輸，但此時手相照片分析功能（AI 手相解讀、手相速配等）可能受限。不傳送手相照片的免費內容（如今日手相能量）仍可繼續使用。選擇 Google・Kakao 登入時，各該業者會完成認證並向本公司提供電子郵件・識別碼・暱稱・頭像。</p><h3>5. AI 自動生成內容告知</h3><p>所有手相解讀皆非人工諮詢，而是<strong>由 AI 技術（Google Gemini Vision API 等）、傳統手相學詮釋與演算法自動生成的內容</strong>。不會逐篇由人工檢視，亦不保證正確性與完整性。僅供娛樂、自我省思與參考，不得作為醫療、法律、投資、財務等重大決定的依據。</p><h3>6. 收藏庫（localStorage）・Cookie 及網頁推播</h3><p><strong>收藏庫</strong>：僅將解讀文字儲存在您的裝置（localStorage），最多 50 則，<strong>不會儲存照片（照片儲存 0 張）</strong>。大字體・語言・今日手相類型・早晨提醒開關與時間設定亦儲存在裝置的 localStorage，可隨時刪除。<br /><strong>Cookie・廣告</strong>：本服務使用 Google Analytics (GA4) 統計匿名造訪數據，不會傳送任何個人識別資訊或輸入內容。目前不使用廣告 Cookie。未來導入 Google AdSense 等第三方廣告時，將於本政策事先說明使用的 Cookie、第三方的處理方式及關閉個人化廣告的方法並取得同意。<br /><strong>網頁推播</strong>：目前不發送網頁推播通知，早晨手相提醒設定僅儲存在裝置的 localStorage，不會傳送至外部伺服器。正式上線後若導入網頁推播，將事先說明訂閱資訊的蒐集項目、發送服務及跨境傳輸並取得同意。</p><h3>7. 使用者的權利及刪除申請方式</h3><p>使用者可隨時查閱・更正・刪除自己的個人資料或請求停止處理。手相照片於按下畫面的「立即清除照片」或離開頁面時立即刪除；收藏庫可直接用畫面的「刪除」或清除瀏覽器網站資料刪除。會員退會（刪除帳號・個人資料）或查閱・更正・停止處理申請，請寄至 <a href=\"mailto:help.bbstudio@gmail.com\">help.bbstudio@gmail.com</a> 或 <a href=\"mailto:bbsaju.help@gmail.com\">bbsaju.help@gmail.com</a>；本公司在確認身分後於<strong>營業日基準不延遲地</strong>處理並告知結果。個人資料侵害申訴可洽個人資料侵害申訴中心（privacy.kisa.or.kr），爭議調解可洽個人資料爭議調解委員會（kopico.go.kr）。</p><h3>8. 未滿 14 歲兒童的個人資料保護</h3><p>本公司不會刻意蒐集未滿 14 歲兒童的個人資料。未滿 14 歲兒童註冊會員須取得法定代理人同意，法定代理人得請求查閱・更正・刪除・停止處理兒童的個人資料。本公司知悉已蒐集兒童個人資料時，將不延遲地銷毀。</p><h3>9. 個人資料安全措施</h3><p>本公司最小化管理員存取權限、HTTPS 加密傳輸、以 Supabase 列層級安全（RLS）控管存取，並定期進行安全檢查。手相照片不儲存在伺服器並於分析後立即從記憶體刪除；網頁推播訂閱資訊以 RLS 控管，僅本人列可存取，會員退會時自動刪除。本公司保管並檢視個人資料處理系統的存取紀錄，以防範竄改與外洩。</p><h3>10. 個人資料保護負責人及客服中心</h3><p>營運：<strong>별별스튜디오</strong>（星辰工作室） · 代表人及個人資料保護負責人：박희경（Park Hee-kyung） · 商業登記號碼：882-25-02271 · 地址：仁川廣域市延壽區鸚哥蓋路262 東慶廣場 801室/802室 · 客服中心：<a href=\"tel:+821080829466\">+82-10-8082-9466</a> · <a href=\"mailto:help.bbstudio@gmail.com\">help.bbstudio@gmail.com</a>、<a href=\"mailto:bbsaju.help@gmail.com\">bbsaju.help@gmail.com</a>。通訊販售業申報號碼將於核發後立即記載於本頁面。</p><h3>11. 生效日及變更公告</h3><p>本政策自 2026 年 12 月 27 日起生效。本政策可能因服務功能或相關法令變更而修訂，修訂時將公告於本頁面。若變更對使用者權利有重大影響，將於生效日至少 7 日前（重大變更為 30 日前）公告。</p>",
      "sheetInviteTitle": "分享星星",
      "sheetInviteBody": "<div class=\"sheet-hero\"><span class=\"sheet-emoji\">🎁</span><h3>把星星分享給朋友吧</h3><p>朋友透過我的連結首次登入時，<strong>雙方各得 ⭐ 星星 1 顆</strong>。邀請的一方每天最多可獲得 5 位。</p><div class=\"invite-daily\"><span class=\"invite-daily-badge\">每天最多5位</span></div><p class=\"invite-cond\">透過邀請連結完成首次註冊登入 · 每日午夜重置 · 無累計上限</p></div><button class=\"btn primary\" type=\"button\" disabled>製作邀請連結（正式上線時）</button><p class=\"sheet-small\">登入開放後就能馬上使用。</p>",
      "installHeroTitle": "安裝到手機主畫面", "installNowBtn": "📲 立即安裝", "installNowNote": "按下下方按鈕，就會立刻跳出安裝視窗。", "toastInstalled": "✅ 已安裝到主畫面！", "installInAppTitle": "在 App 內無法直接安裝", "installInAppDesc": "目前所在的 App（KakaoTalk、Instagram 等內建瀏覽器）不允許加入主畫面。用 Chrome 開啟就能一鍵安裝。", "installOpenChrome": "用 Chrome 開啟 →", "installInAppTip": "按下按鈕仍沒開啟 Chrome 時，請點右上角「⋮」→「以其他瀏覽器開啟」→ 選擇 Chrome。", "installConfirm": "確認",
      "sheetInstallTitle": "📲 安裝到手機主畫面",
      "sheetInstallBody": "",
      "sheetOk": "確認",
      "deep": {
        "eyebrow": "✨ 看得更深",
        "title": "4 線深度分析",
        "sub": "一條一條線看更深——核心摘要・時期走向・強項・陷阱・實戰檢查清單",
        "moreLabel": "讀得更深",
        "tipsLabel": "今天就能開始的日常",
        "locked": function (n) { return '⭐ 星星 ' + n + ' 顆即可開啟完整深度解讀'; },
        "sampleBtn": "體驗開啟（免費預覽）",
        "sampleBtnAll": "4 線全部體驗開啟（免費預覽）",
        "sampleBtnOpened": "體驗中 · 免費預覽",
        "sheetFoot": "正式上線時付款後才會開啟全部 · 目前是上市前免費預覽。",
        "bundleName": "4 線完整深度合購",
        "bundleDesc": "生命線・財運線・頭腦線・感情線深度一次看完",
        "bundleStrike": "分開看要 NT$120",
        "bundleSale": "合購只要 NT$60！",
        "bundlePrice": "⭐ 星星 2 顆 · NT$60",
        "bundleSave": "省 52% · 4 線一次看",
        "bundleSheetNote": "4 線深度分析分開看要星星 4 顆（NT$120），一次合購只要星星 2 顆（NT$60）。",
        "hookLabel": "這個手相，最適合這樣的人",
        "previewLabel": "從手相讀到的",
        "flowLabel": "時期走向",
        "strengthsLabel": "這手相獨有的強項 TOP 3",
        "trapsLabel": "要留意的陷阱模式 2 種",
        "trapsSub": "就是這種時候特別容易動搖！",
        "checklistLabel": "馬上能用的實戰檢查清單 3 項",
        "checklistSub": "今天就能開始的日常 · 一項一項勾勾看",
        "nextLabel": "不好奇下一條線嗎？",
        "nextBtn": function (name) { return '查看 ' + name; },
        "nextBundleLabel": "看 4 線完整深度合購"
      },
      "daily": {
        "eyebrow": "✨ 今日手相能量",
        "title": "今日手相能量",
        "sub": "週一～週日 × 手掌七大行星丘 · 免費",
        "free": "免費",
        "kwLabel": "今日能量關鍵字",
        "luckLabel": "幸運行動",
        "cautionLabel": "今日留意",
        "colorLabel": "推薦顏色",
        "ctaLead": "你的{mount}如何呢？",
        "ctaBtn": "⭐ 星星 1 顆 看精密手相解讀",
        "notify": {
          "title": "晨間手相提醒",
          "subOff": "每天 {time} · 免費送上今日手相",
          "subOn": "每天 {time} 送達 · 正式開放時實際發送",
          "stateOn": "開啟",
          "stateOff": "關閉",
          "timeLabel": "提醒時間",
          "switchAria": "開啟・關閉晨間手相提醒",
          "toastOn": "已開啟晨間手相提醒 · 正式開放時實際發送",
          "toastOff": "已關閉晨間手相提醒",
          "toastTime": "⏰ 已將提醒時間設為 {time}",
          "hours": { "07:00": "上午 7:00", "08:00": "上午 8:00", "09:00": "上午 9:00", "10:00": "上午 10:00", "12:00": "中午 12:00", "18:00": "下午 6:00", "20:00": "下午 8:00", "21:00": "下午 9:00" }
        },

        typeHead: "我的手相類型",
        typeSub: "手相是不變的地圖，今日能量隨星期對應的行星丘與每週流轉而變化。選好類型，今天的一句話馬上更新。",
        typeLineLabel: "今天一句話",
        typeToast: "已存下手相類型",
        types: [ {id:"life",emoji:"🌿",name:"生命線 深長型",desc:"體力・生活能量"}, {id:"wealth",emoji:"🪙",name:"財運線 筆直型",desc:"務實・金錢嗅覺"}, {id:"head",emoji:"🧭",name:"頭腦線 直線型",desc:"專注・分析力"}, {id:"heart",emoji:"💗",name:"感情線 柔和型",desc:"共感・緣分"} ],
        typeLines: { life:"生命線深長的你，今日是「{kw}」能量。別硬撐，一杯水加10分鐘散步補滿體力，一天就會順順走。", wealth:"財運線筆直的你，今日是「{kw}」能量。只檢查一筆小開銷，務實的一面今天就派上用場。", head:"頭腦線直線的你，今日是「{kw}」能量。挑一件事專注25分鐘，卡住的地方就會鬆開。", heart:"感情線柔和的你，今日是「{kw}」能量。先開口的一句問候，能把好緣分牽緊。" },
        "mountTitle": "今日行星丘",
        mountWhereLabel: "位置",
        mountMeaningLabel: "含義",
        "mountRoutineLabel": "10秒掌心按壓・今日行動",
        "weekdays": [{"day": "週日", "planet": "太陽"}, {"day": "週一", "planet": "月亮"}, {"day": "週二", "planet": "火星"}, {"day": "週三", "planet": "水星"}, {"day": "週四", "planet": "木星"}, {"day": "週五", "planet": "金星"}, {"day": "週六", "planet": "土星"}],
        "mounts": [
          {"emoji": "☀️", "name": "太陽丘", "where": "無名指正下方的隆起", "meaning": "光芒 · 人氣 · 成果", "variants": [{"kw": {"emoji": "🌟", "word": "發光的位置", "line": "今天你做的事特別容易被看見。比起搶先出面，把完成的事情整理好一次呈現，認可會一點一滴跟上來。"}, "action": "用拇指在無名指下方的太陽丘輕輕按 10 秒，吐氣時心裡說「我做得很棒」。", "caution": "太謙虛把功勞藏起來，機會也會一起藏起來。別省下一句「這是我做的」。", "color": {"name": "金色黃", "hex": "#F7C95C"}}, {"kw": {"emoji": "🏆", "word": "舞台上的你", "line": "今天若要在人前說話或報告，正是好日子。準備多少就發光多少，最後再出聲練一次吧。"}, "action": "用拇指和食指輕捏太陽丘搓揉 10 秒。手心暖起來，自信也會跟著上來。", "caution": "太想表現好會累。今天的目標是「只讓一件事發光」。", "color": {"name": "暖陽向日葵", "hex": "#FFD36B"}}, {"kw": {"emoji": "☀️", "word": "陽光的一天", "line": "你看起來比平常更明亮，身邊的人會先來搭話。一個輕鬆的微笑就會帶來今天的好運。"}, "action": "在無名指下方畫圈輕撫 10 秒，再對鏡子裡的自己笑一下。", "caution": "心情越好越容易排滿約會。只挑一件專注就好。", "color": {"name": "杏桃橘", "hex": "#F6B98A"}}, {"kw": {"emoji": "✨", "word": "被看見的一天", "line": "有人會發現你一直藏著的才能。說聲謝謝，大方接下讚美吧。"}, "action": "按壓太陽丘 10 秒，再把今天想被稱讚的一件事寫在看得見的地方。", "caution": "太依賴別人的肯定，心就容易搖擺。先認可自己的人是你自己。", "color": {"name": "檸檬奶油", "hex": "#FFE9A8"}}, {"kw": {"emoji": "🎉", "word": "值得慶祝的一天", "line": "適合自己好好慶祝已完成的事。即使是小成果，為它取個名字並誇獎自己，氣勢會持續更久。"}, "action": "在無名指下方的太陽丘按 10 秒，再對今天完成的一件事出聲說「做得好！」。", "caution": "和別人的成果比較會讓自己的光變暗。只和昨天的自己比。", "color": {"name": "向日葵金", "hex": "#F6C343"}}, {"kw": {"emoji": "📸", "word": "記住這一格", "line": "今天用照片或紀錄留下來特別好看。把喜歡的瞬間留一張吧。"}, "action": "輕敲太陽丘 10 秒，再把今天最美好的瞬間用照片或文字記下。", "caution": "別只為了給人看而修飾到累，因為自己喜歡而留就夠了。", "color": {"name": "金杏色", "hex": "#F4B860"}}, {"kw": {"emoji": "🌟", "word": "被注目的瞬間", "line": "在人群中你的意見特別有份量。準備好的話就說出來吧。"}, "action": "按壓太陽丘 10 秒，把脖子拉長、肩膀放鬆落下，聲音會更響亮。", "caution": "別急著想被注目，看著一個人的眼睛說話。", "color": {"name": "香檳金", "hex": "#E8C97A"}}, {"kw": {"emoji": "🎤", "word": "表達能傳達的一天", "line": "今天表情和聲音比言語更能傳遞心意。把感謝明亮地表現出來吧。"}, "action": "在無名指下方畫圈按 10 秒，再對著鏡子露出明亮笑容。", "caution": "表情僵住容易被誤會。嘴角微微上揚吧。", "color": {"name": "蜂蜜黃", "hex": "#FFD86B"}}]},
          {"emoji": "🌙", "name": "月丘", "where": "小指下方的外側（手掌外緣下方）", "meaning": "直覺 · 情感 · 休息", "variants": [{"kw": {"emoji": "🌙", "word": "安靜的直覺", "line": "說不清楚的預感今天特別準。別用腦袋反覆計較，相信第一次浮現的感覺吧。"}, "action": "用拇指在小指下方外側的月丘慢慢搓揉 10 秒。閉上眼，長長吐一口氣。", "caution": "只跟著感覺走容易忘記重要約定。設一個鬧鐘就好。", "color": {"name": "天空藍", "hex": "#9CCBE8"}}, {"kw": {"emoji": "💧", "word": "情緒的浪潮", "line": "開心與低落都比平常湧得更大。像浪一樣會過去，今天不必相信每一種心情。"}, "action": "把月丘往下輕撫按壓 10 秒。一手放在胸口，慢慢呼吸三次。", "caution": "夜深時情緒容易更深。念頭一串接一串時，寫下來再睡吧。", "color": {"name": "薰衣草紫", "hex": "#B7A4E0"}}, {"kw": {"emoji": "🛌", "word": "充電的時光", "line": "今天是先察覺心累、身體才慢半拍的一天。把待辦減半，加進 20 分鐘午睡或放空吧。"}, "action": "輕按月丘 10 秒，關掉螢幕，看窗外一分鐘。", "caution": "休息時還想著「該做的事」就不算休息。今天刻意留白吧。", "color": {"name": "月光藍", "hex": "#C7D8F0"}}, {"kw": {"emoji": "🎧", "word": "想像生長的夜", "line": "和往常不同的點子會一閃而過。浮現的瞬間就記下來，之後會幫上大忙。"}, "action": "搓揉月丘 10 秒，聽一首喜歡的歌，把想到的事記下來。", "caution": "別只停留在想像，今天先把一小步放進現實裡。", "color": {"name": "午夜丁香", "hex": "#D9D4F2"}}, {"kw": {"emoji": "🌊", "word": "讀懂人心", "line": "不用對方開口，今天也能看出他的心情。短短一句點到心裡，關係會更深。"}, "action": "月丘往下輕撫 10 秒，看看身邊人的表情，短短問一聲好。", "caution": "太會察言觀色會讓自己累。先照顧自己的心。", "color": {"name": "深天藍", "hex": "#7FB3D9"}}, {"kw": {"emoji": "🎨", "word": "感性綻放", "line": "文字、繪畫、音樂這類裝載情感的創作今天很順。把浮現的顏色記在日記裡。"}, "action": "搓揉月丘 10 秒，用一種顏色或一個詞表達今天的心情。", "caution": "別把情感只包裝得漂亮，原原本本接納它。", "color": {"name": "薰衣草霧", "hex": "#C7B6E8"}}, {"kw": {"emoji": "🌙", "word": "月光散步", "line": "適合一個人安靜走走的今天。無語地吹吹風，理不清的念頭會慢慢沉澱。"}, "action": "按壓月丘 10 秒，傍晚在附近慢慢走 10 分鐘。", "caution": "走路時浮現負面念頭，就把注意力放回呼吸。", "color": {"name": "午夜藍", "hex": "#5C7CA6"}}, {"kw": {"emoji": "🫧", "word": "把心清空", "line": "今天可能莫名其妙有點鼻酸。還沒哭出來的情感寫在紙上，會輕一點。"}, "action": "輕輕按月丘 10 秒，把腦中念頭寫三行再劃掉。", "caution": "別為情緒起伏責怪自己，好好睡一覺，明天就不同了。", "color": {"name": "銀藍", "hex": "#B8CBE0"}}]},
          {"emoji": "🔥", "name": "火星丘", "where": "手掌內側・頭腦線周圍", "meaning": "勇氣 · 決斷 · 推進力", "variants": [{"kw": {"emoji": "🔥", "word": "再推一把", "line": "對猶豫已久的事，今天勇氣會升起來。不必完美，先開始的那一方會贏。"}, "action": "在拇指下方、手掌內側（頭腦線旁）的火星丘用力按 10 秒再放開。轉一下手腕。", "caution": "衝太快語氣會變尖。先溫柔地說出結論吧。", "color": {"name": "火焰紅", "hex": "#D9534F"}}, {"kw": {"emoji": "⚡", "word": "快速的決定", "line": "今天決定一件拖延的選擇，心就會清爽。若在兩者之間搖擺，三分鐘內挑一個吧。"}, "action": "按壓火星丘 10 秒，再用力握拳、忽然鬆開，同時吐氣。", "caution": "只顧速度容易出小錯。開始前再確認一次就好。", "color": {"name": "楓葉紅", "hex": "#E86A5A"}}, {"kw": {"emoji": "🛡️", "word": "沉穩的勇氣", "line": "即使有難說出口的話，今天也有平靜完成的力量。客氣但明確地說出來吧。"}, "action": "輕撫頭腦線周圍的手掌內側 10 秒，把要說的話整理成一句。", "caution": "別憋到一次爆發，委屈就在當下短短說出來。", "color": {"name": "陶土色", "hex": "#C2604C"}}, {"kw": {"emoji": "🚀", "word": "推進力滿格", "line": "運動或整理這類讓身體動起來的事，今天特別順。把一件事推到最後吧。"}, "action": "按壓火星丘 10 秒，肩膀往上抬再鬆落，長長吐氣。", "caution": "衝勁太強容易過頭，明天會變重。今天只出八分力。", "color": {"name": "玫瑰珊瑚", "hex": "#F29A8E"}}, {"kw": {"emoji": "🏃", "word": "身體先動的一天", "line": "把猶豫的事變成行動的好日子。先穿上運動鞋、打開門吧。"}, "action": "按壓火星丘 10 秒，原地大幅度各轉一次腰和肩膀。", "caution": "身體忙、心著急會更累。先調好呼吸再動。", "color": {"name": "猩紅橙", "hex": "#E8603C"}}, {"kw": {"emoji": "⚔️", "word": "站出來的勇氣", "line": "今天有需要清楚表達立場的時刻。壓低聲音、一字一句說，力量就出來了。"}, "action": "按壓頭腦線旁的火星丘 10 秒，把要說的話濃縮成三個詞。", "caution": "想贏的口氣會傷關係。先吞口氣再開口。", "color": {"name": "磚紅", "hex": "#C4443A"}}, {"kw": {"emoji": "🔥", "word": "點燃動力", "line": "想學新東西、想挑戰的心今天在燃燒。踏出第一步就夠了。"}, "action": "按壓火星丘 10 秒，搜尋一直想學的一件事，先抓住第一條線索。", "caution": "別同時點好幾把火，挑一件看一週。", "color": {"name": "橘紅", "hex": "#F2703E"}}, {"kw": {"emoji": "🧗", "word": "再上一階", "line": "有點吃力的目標今天也搆得著。說聲「再一下」加把勁吧。"}, "action": "用力按壓火星丘 10 秒並伸展身體，只寫下一個目標。", "caution": "超過極限會受傷。身體的警訊要馬上聽進去。", "color": {"name": "夕陽紅", "hex": "#D95D4A"}}]},
          {"emoji": "💬", "name": "水星丘", "where": "小指正下方", "meaning": "溝通 · 財運 · 交易", "variants": [{"kw": {"emoji": "💬", "word": "話說得通的日子", "line": "對話會順順地流動。今天送出一個拖延的聯絡或訊息，會收到愉快的回覆。"}, "action": "用拇指在小指正下方的水星丘輕輕點敲 10 秒，然後送出一則訊息。", "caution": "輕鬆的玩笑可能被聽成別的意思。再溫柔重寫一次吧。", "color": {"name": "薄荷青", "hex": "#4FBFAE"}}, {"kw": {"emoji": "🪙", "word": "交易的感覺", "line": "買賣、約時間、小小的協商今天都很合拍。把想要的東西用數字說出來，會更精準地傳達。"}, "action": "按壓水星丘 10 秒，再把錢包或帳戶裡今天要確認的一個數字記下來。", "caution": "容易衝動付款。購物車先放一晚吧。", "color": {"name": "深青綠", "hex": "#3FA796"}}, {"kw": {"emoji": "🗣️", "word": "機智的一句話", "line": "今天你能用一句話化解尷尬的氣氛。別把腦中閃過的機智藏起來。"}, "action": "點敲水星丘 10 秒，再想起今天想說謝謝的一個人。", "caution": "話一變快重點就被埋沒。短短一句就好。", "color": {"name": "天空薄荷", "hex": "#BDE6DD"}}, {"kw": {"emoji": "🎯", "word": "精準的溝通", "line": "今天是趁誤會還沒累積就解開的好日子。一句「我這樣理解對嗎？」就夠了。"}, "action": "按壓水星丘 10 秒，再把今天要送出的訊息第一句念出聲來。", "caution": "回覆慢了也別催。對方也有自己的步調。", "color": {"name": "橄欖綠", "hex": "#8CA86B"}}, {"kw": {"emoji": "📝", "word": "整理對話", "line": "適合提起拖了很久的話題。短短記下、平靜地說，誤會就能解開。"}, "action": "按壓水星丘 10 秒，把想說的話寫成一行。", "caution": "別把過去全部搬出來，只說今天的重點。", "color": {"name": "薄荷綠", "hex": "#6FD0B8"}}, {"kw": {"emoji": "💰", "word": "數字感", "line": "今天小小金額的計算特別準。整理收據或訂閱，就能看到藏起來的支出。"}, "action": "點敲水星丘 10 秒，檢查一項這個月扣款的訂閱。", "caution": "別因為是小錢就略過，記帳本寫一行也好。", "color": {"name": "翡翠青", "hex": "#2B9E8A"}}, {"kw": {"emoji": "🤝", "word": "交易成交", "line": "適合約時間、談條件的一天。先提出彼此都好的界線吧。"}, "action": "按壓水星丘 10 秒，把想要的條件用數字說一遍。", "caution": "別只把約定留在口頭，傳一行確認訊息。", "color": {"name": "清涼薄荷", "hex": "#9ADBD0"}}, {"kw": {"emoji": "📞", "word": "開心的聯絡", "line": "今天換你先主動聯絡吧。傳一句短訊給久違的緣分，會帶來開心的回應。"}, "action": "輕敲水星丘 10 秒，對想到的一個人傳一句「最近好嗎？」。", "caution": "別被回覆速度影響心情，有聯絡就足夠了。", "color": {"name": "春綠", "hex": "#7CC6A8"}}]},
          {"emoji": "👑", "name": "木星丘", "where": "食指正下方", "meaning": "目標 · 領導力 · 機會", "variants": [{"kw": {"emoji": "👑", "word": "先提出來", "line": "今天由你先指方向會特別順。先把一個小提案說出口吧。"}, "action": "用拇指在食指下方的木星丘慢慢按 10 秒。吐氣時想起今天的一個目標。", "caution": "想帶好大家容易自己全扛。角色一人一半分吧。", "color": {"name": "皇家紫", "hex": "#6B5BD2"}}, {"kw": {"emoji": "🎯", "word": "看大方向", "line": "與其盯著眼前，不如畫一畫三個月後的樣子。方向一定，今天的小事就變輕了。"}, "action": "按壓木星丘 10 秒，再把今年想達成的一件事寫在紙上。", "caution": "目標一大，第一步就慢了。只定今天能走的一步。", "color": {"name": "深海藍", "hex": "#334A78"}}, {"kw": {"emoji": "🌱", "word": "機會的種子", "line": "比平常更容易遇見小小好機會。把心打開，讓自己能回答「我試試看」。"}, "action": "按壓木星丘 10 秒，再想起一位想說謝謝的恩師或前輩。", "caution": "別只顧聽好話而累壞自己，自己的行程也要留白。", "color": {"name": "衛星紫", "hex": "#7E6BD8"}}, {"kw": {"emoji": "💡", "word": "領導者的一句話", "line": "今天看得見你讓別人安心的才能。與其給答案，不如丟出一個好問題。"}, "action": "按壓食指下方 10 秒，準備一個想問團隊或家人的好問題。", "caution": "為了對方說的話可能聽起來像嘮叨。只說一次就好。", "color": {"name": "金色黃", "hex": "#F7C95C"}}, {"kw": {"emoji": "🧭", "word": "定下方向", "line": "面對選項時，定下自己的標準，答案就出現了。先想想最重要的價值。"}, "action": "按壓木星丘 10 秒，寫下今天選擇中最重要的標準。", "caution": "用別人的標準決定，之後會後悔。先聽自己的聲音。", "color": {"name": "靛藍", "hex": "#4E5EA6"}}, {"kw": {"emoji": "🌟", "word": "影響力", "line": "你的話語和行動會給身邊好的影響。一個小實踐就是團隊或家人的好榜樣。"}, "action": "按壓木星丘 10 秒，挑一個今天想展示給某人看的行動去實踐。", "caution": "照顧別人時別忘了自己的事，先排好優先順序。", "color": {"name": "皇家藍", "hex": "#3B4B9E"}}, {"kw": {"emoji": "🚪", "word": "打開的門", "line": "新的人或提案今天會走進來。別把門關上，說聲「先聽聽看」留著它。"}, "action": "按壓木星丘 10 秒，把今天遇見的人的話完整聽完。", "caution": "越是好的提案，越要仔細確認條件再決定。", "color": {"name": "金丁香", "hex": "#B59CE0"}}, {"kw": {"emoji": "🏗️", "word": "打地基", "line": "把大目標切小，今天的任務就清晰了。只取今天能做的一小塊吧。"}, "action": "按壓木星丘 10 秒，把一個目標分成三個階段，只寫下第一階段。", "caution": "別只畫大餅而累，專注在今天的一小塊。", "color": {"name": "深紫羅蘭", "hex": "#5A4A9E"}}]},
          {"emoji": "💗", "name": "金星丘", "where": "拇指下方的厚實部位", "meaning": "愛 · 魅力 · 體力", "variants": [{"kw": {"emoji": "💗", "word": "魅力開花的日子", "line": "今天不用特意打扮也看得出魅力。加一點喜歡的香氣或顏色吧。"}, "action": "用手掌包住拇指下方厚實的金星丘 10 秒。暖起來就放下手。", "caution": "心情一好就容易過度消費。先定一筆預算。", "color": {"name": "玫瑰粉", "hex": "#F4A6B8"}}, {"kw": {"emoji": "🌹", "word": "愛的溫度", "line": "先向重要的人問聲好，今天的心意特別容易傳到。短一點也沒關係，真誠就足夠。"}, "action": "輕撫金星丘 10 秒，再傳一則短短的問候給想念的一個人。", "caution": "別計較對方的反應。把心意傳出去本身就夠了。", "color": {"name": "珊瑚玫瑰", "hex": "#F29A8E"}}, {"kw": {"emoji": "🍑", "word": "一匙體力", "line": "今天身體輕盈、恢復得快。好好吃點喜歡的，再散個步，元氣就回來了。"}, "action": "按壓金星丘 10 秒，再慢慢喝一杯溫水。", "caution": "狀態好就把行程塞滿，明天會累。留一格空白吧。", "color": {"name": "奶油象牙", "hex": "#F4E8CC"}}, {"kw": {"emoji": "🌸", "word": "溫柔的目光", "line": "今天會先發現身邊人的小小變化。一句讚美就能讓關係再近一步。"}, "action": "按壓金星丘 10 秒，再把今天感謝的一件事當面對他說。", "caution": "決定不求回報吧。就算沒收到回應，心也已經暖了。", "color": {"name": "莓果紫紅", "hex": "#D98BA6"}}, {"kw": {"emoji": "💐", "word": "感恩的心", "line": "適合對感謝的人表達心意。小禮物或一通訊息會留很久。"}, "action": "用手掌包住金星丘 10 秒，對一位感謝的人短短傳達心意。", "caution": "表達後別太期待回應，傳達本身已足夠。", "color": {"name": "桃花粉", "hex": "#F7B3A6"}}, {"kw": {"emoji": "🍓", "word": "甜蜜的休息", "line": "適合用喜歡的點心和溫熱的茶慰勞自己。停一下，細細品味吧。"}, "action": "按壓金星丘 10 秒，慢慢喝完一杯喜歡的茶。", "caution": "甜蜜過了頭糖分也超量，一杯就好。", "color": {"name": "草莓玫瑰", "hex": "#EE8FA1"}}, {"kw": {"emoji": "💃", "word": "動作裡的魅力", "line": "今天一舉一動、一個表情都充滿魅力。穿舒服的衣服，明亮地走吧。"}, "action": "搓揉金星丘 10 秒，打開肩膀站直，走三步。", "caution": "太在意別人的眼光會變僵硬。自己自在最美。", "color": {"name": "桃紅", "hex": "#E97CA8"}}, {"kw": {"emoji": "🧖", "word": "照顧肌膚與身體", "line": "適合好好疼愛鏡子裡的自己。洗個臉或伸展五分鐘，心情就清爽。"}, "action": "輕柔按壓金星丘 10 秒，再用雙手掌心包住雙頰暖一暖。", "caution": "別因外貌比較而傷心，誇誇今天的自己吧。", "color": {"name": "玫瑰米", "hex": "#F0C9C0"}}]},
          {"emoji": "🪐", "name": "土星丘", "where": "中指正下方", "meaning": "專注 · 整理 · 謹慎", "variants": [{"kw": {"emoji": "🪐", "word": "專挖一口井", "line": "今天不是樣樣都做，而是專注一件事時最發光。先把干擾的通知關掉一下。"}, "action": "用拇指在中指下方的土星丘穩穩按 10 秒。順好呼吸，只選今天要做的一件事。", "caution": "追求完美反而連開始都難。做到八成就夠。", "color": {"name": "暖灰", "hex": "#8C8375"}}, {"kw": {"emoji": "🗂️", "word": "清爽整理", "line": "拖延的文件、堆積的訊息、桌上的小東西今天都能整理好。花十分鐘清一清，腦袋就通了。"}, "action": "按壓土星丘 10 秒，再花三分鐘整理桌面一個角落。", "caution": "整理時掉進回憶，時間一下就過。設個十分鐘計時吧。", "color": {"name": "鼠尾草灰", "hex": "#6B705C"}}, {"kw": {"emoji": "🧱", "word": "謹慎的一步", "line": "比起大決定，需要確認的事會變多。不急，一項一項檢查反而更穩。"}, "action": "按壓土星丘 10 秒，把決定前要確認的三件事寫下來。", "caution": "擔心過頭會擋住今天的順流。把擔心寫下，先休息一下。", "color": {"name": "炭灰", "hex": "#4B5563"}}, {"kw": {"emoji": "⏳", "word": "平靜的收尾", "line": "今天比開始更適合收尾。把一件拖延的事做完，心就輕鬆了。"}, "action": "按壓土星丘 10 秒，挑一件拖延的事，只做 15 分鐘。", "caution": "別想一個人全做完，卡住時就問身邊的人一次。", "color": {"name": "橄欖綠", "hex": "#8CA86B"}}, {"kw": {"emoji": "📚", "word": "挖深一點", "line": "比起走馬看花，深入一個主題會記得更久。今天只專注 30 分鐘吧。"}, "action": "按壓土星丘 10 秒，定下一件要專注的事和 30 分鐘的時間。", "caution": "別在完美準備中累倒，過了 20 分鐘就先試試看。", "color": {"name": "大地棕", "hex": "#8C7A65"}}, {"kw": {"emoji": "🧹", "word": "清空整理", "line": "丟掉一件用不到的東西，心情也跟著整理。只打開一個抽屜吧。"}, "action": "按壓土星丘 10 秒，打開一個抽屜，挑出一件用不到的東西。", "caution": "別捨不得丟掉的東西，想像空出來的位置會放進什麼。", "color": {"name": "石灰灰", "hex": "#7F8A8F"}}, {"kw": {"emoji": "🕰️", "word": "守時", "line": "今天準時赴約特別能贏得信任。提早五分鐘出門吧。"}, "action": "按壓土星丘 10 秒，把今天的約定鬧鐘設早 5 分鐘。", "caution": "可能會遲到就先傳一行告知，這樣就夠了。", "color": {"name": "深板岩", "hex": "#566370"}}, {"kw": {"emoji": "🔒", "word": "穩固信任", "line": "言行一致，別人的信任今天會一點點累積。一個小約定一定守住。"}, "action": "按壓土星丘 10 秒，寫下今天要守住的一個小約定。", "caution": "約定太多會守不住，只挑剛好一個。", "color": {"name": "橄欖石", "hex": "#9AA37C"}}]}
        ],
        "cycleTag": "每週同一丘位 · 八週循環解讀",
        "months": [
          {"label": "1月", "emoji": "❄️", "line": "新年第一個月，像把習慣刻在掌心一樣，輕輕開始一件小事吧。"},
          {"label": "2月", "emoji": "🌱", "line": "二月，把冬眠的心慢慢舒展開來，寫下一行讓人心動的小計畫。"},
          {"label": "3月", "emoji": "🌸", "line": "三月，像花開一樣，先向久未問候的緣分或約定說一聲春天的你好。"},
          {"label": "4月", "emoji": "🌿", "line": "四月，像新芽一樣，慢慢培育一個小小的挑戰吧。"},
          {"label": "5月", "emoji": "☀️", "line": "五月，隨著更明亮的陽光，把心裡的餘裕再放寬一格。"},
          {"label": "6月", "emoji": "🏖️", "line": "六月，在忙碌的行程之間，像水邊的風一樣，留一口清涼的深呼吸。"},
          {"label": "7月", "emoji": "🍉", "line": "七月，像夏日果實般甘甜，給自己挑一個小小的享受吧。"},
          {"label": "8月", "emoji": "🌻", "line": "八月，像向日葵一樣朝著一個方向，盡情綻放吧。"},
          {"label": "9月", "emoji": "🍂", "line": "九月，像整理過往季節一樣，把手上的一件事輕輕收個尾。"},
          {"label": "10月", "emoji": "🍁", "line": "十月，像楓葉轉紅一樣，為日子添上一抹溫暖的顏色。"},
          {"label": "11月", "emoji": "🧣", "line": "十一月，像圍巾一樣，用一句暖心的話包住自己和身邊的人。"},
          {"label": "12月", "emoji": "🎄", "line": "為一年收尾的十二月，再好好珍藏一個曾經閃耀的瞬間吧。"}
        ],
        "evidenceTitle": "手相學依據",
        "evidenceText": "東西方傳統手相學把一週七天各對應手掌上的七大行星丘：週日＝太陽丘（無名指下方）、週一＝月丘（小指下方外側）、週二＝火星丘（手掌內側）、週三＝水星丘（小指正下方）、週四＝木星丘（食指下方）、週五＝金星丘（拇指下方）、週六＝土星丘（中指下方）。看今天星期所對應的丘位，就能看見當天最順的能量。",
        mapHint: "手掌七大行星丘 · 點一下逐一查看",
        mapToday: "今天",
        mapAria: "選擇七大行星丘",
        mountShort: ["太陽丘", "月丘", "火星丘", "水星丘", "木星丘", "金星丘", "土星丘"],
        dayShort: ["日", "一", "二", "三", "四", "五", "六"],
        pillLabels: ["日 太陽丘", "一 月丘", "二 火星丘", "三 水星丘", "四 木星丘", "五 金星丘", "六 土星丘"],
        "keywords": [
            {
  "emoji": "🌿",
  "word": "沉靜的推進力",
  "line": "今天不用急，事情也會照自己的步調前進。專注在一件事上，會走得比想像更遠。"
},
            {
  "emoji": "✨",
  "word": "閃亮的決斷",
  "line": "今天把一個猶豫已久的小決定定下來，心會輕快許多。"
},
            {
  "emoji": "💧",
  "word": "靈活的流動",
  "line": "計畫稍微偏一點也沒關係。像水一樣繞個路，會帶來更好的風景。"
},
            {
  "emoji": "🔥",
  "word": "溫暖的開始",
  "line": "今天把擱置的第一步跨出小小一格吧。小小的開始會留下長久的暖意。"
},
            {
  "emoji": "🕊️",
  "word": "慢半拍的餘裕",
  "line": "回答前先調勻一次呼吸，今天的話語會更溫柔。"
},
            {
  "emoji": "🌸",
  "word": "溫柔的目光",
  "line": "是能先察覺身邊的人小小變化的一天。"
},
            {
  "emoji": "🪙",
  "word": "一點一滴",
  "line": "小小的節省與小小的儲蓄今天特別適合。習慣比數字更有力量。"
},
            {
  "emoji": "🧭",
  "word": "站穩中心",
  "line": "與其被各種聲音搖晃，不如想起自己的一個標準。答案會更清楚。"
},
            {
  "emoji": "🌤️",
  "word": "清爽整理",
  "line": "把一直留著的一個角落清空，新的能量就有地方進來。"
},
            {
  "emoji": "🍀",
  "word": "小幸運",
  "line": "偶然的一句話、平常走過的路，都可能遇見開心的機會。"
},
            {
  "emoji": "💪",
  "word": "紮實恢復",
  "line": "有點累也沒關係。今天好好休息，也是很好的選擇。"
},
            {
  "emoji": "🎨",
  "word": "妝點自己",
  "line": "加上一個喜歡的顏色或香味，一天的質感就會不同。"
}
        ],
        "luck": [
            "早上喝一杯水，在窗邊伸展 1 分鐘",
            "給一個一直想聯絡的人傳句簡短的問候",
            "花 3 分鐘整理桌上的一個角落",
            "午餐後慢慢散步 10 分鐘",
            "把一句「謝謝」說出聲",
            "把今天想做的三件事寫在紙上",
            "慢慢品嚐一杯溫熱的茶",
            "整理錢包裡的一張收據",
            "完整聽完一首喜歡的歌",
            "先挑好明天要穿的衣服",
            "和親近的人拍一張照片",
            "睡前想一件今天做得好的事"
        ],
        "caution": [
            "話容易變快。先停半拍再開口。",
            "留意衝動消費。購物車先放一晚再看看。",
            "別把別人的事當成自己的事扛，要劃好界線。",
            "深夜思緒一個接一個時，寫下來再睡。",
            "少喝一點咖啡因，心情會更平靜。",
            "約時間多留 5 分鐘餘裕。",
            "累的時候，大決定先緩一緩比較好。",
            "別把期待全說盡。對方也可能不懂你的心。",
            "從常看的螢幕暫時移開視線，看看遠方。",
            "今天的比較會讓你疲累。只要記住自己的步調就好。",
            "心急一趕就容易出小錯。再確認一次。",
            "常做的事今天也別硬撐，停在剛好的地方。"
        ],
        "colors": [
            {
  "name": "溫暖杏色",
  "hex": "#F6B98A"
},
            {
  "name": "翡翠綠",
  "hex": "#0F766E"
},
            {
  "name": "金黃",
  "hex": "#F7C95C"
},
            {
  "name": "天空藍",
  "hex": "#9CCBE8"
},
            {
  "name": "薰衣草紫",
  "hex": "#B7A4E0"
},
            {
  "name": "玫瑰珊瑚",
  "hex": "#F29A8E"
},
            {
  "name": "薄荷青",
  "hex": "#4FBFAE"
},
            {
  "name": "奶油象牙",
  "hex": "#F4E8CC"
},
            {
  "name": "深海軍藍",
  "hex": "#334A78"
},
            {
  "name": "橄欖綠",
  "hex": "#8CA86B"
},
            {
  "name": "莓果紫紅",
  "hex": "#9B5A7A"
},
            {
  "name": "天空薄荷",
  "hex": "#BDE6DD"
}
        ]
      },
      "qHead": "📊 照片品質檢查",
      "qHeadSub": "只在自己裝置上分析 · 伺服器傳送 0",
      "qChecking": "正在檢視照片…",
      "qBright": "亮度",
      "qBrightGood": "剛剛好",
      "qBrightDark": "太暗",
      "qBrightBright": "太亮",
      "qSharp": "清晰度",
      "qSharpGood": "清晰",
      "qSharpSoft": "有點模糊",
      "qSharpBlur": "小心晃動",
      "qContrast": "構圖・手相對比",
      "qContrastGood": "手相對比良好",
      "qContrastLow": "對比偏低",
      "qMetricBright": function (v) { return '平均亮度 ' + v + '%'; },
      "qMetricSharp": function (v) { return '清晰指數 ' + v; },
      "qMetricContrast": function (v) { return '明暗對比 ' + v + '%'; },
      "qAllGood": "手相看得很清楚！可以這樣繼續解讀 ✨",
      "qAdviceTitle": "這樣重拍會看得更清楚",
      "qAdviceDarkPalm": "太暗了 · 請在窗邊自然光下張開手心重拍一次",
      "qAdviceBright": "光太強了 · 避開照在手上的反光，到稍微有陰影的明亮處拍一次",
      "qAdviceSoft": "有點模糊 · 手固定好停 1 秒再拍一次",
      "qAdviceBlur": "晃動了 · 手肘固定好、手心張開再拍一次",
      "qAdviceContrastPalm": "請在窗邊自然光下張開手心重拍一次",
      "qRetry": "📷 重新選擇",
      "qContinue": "✨ 修飾後繼續看",
      "enhLabel": "手相清晰度修飾",
      "enhAria": "選擇手相清晰度修飾方式",
      "enhOriginal": "原始照片",
      "enhEnhance": "✨ 清晰修飾",
      "enhEdge": "🔍 手相強化",
      "enhRec": "推薦",
      "enhNoteOriginal": "就是所選的照片原樣",
      "enhNoteEnhance": "以明暗對比 + 3×3 銳化讓手相線條更清楚",
      "enhNoteEdge": "以黑白高對比邊緣強化，讓生命線・頭腦線・感情線一眼看得到",
      "tipsTitle": "📸 拍攝成功的 3 個訣竅",
      "palmSuccessTips": [
          {
  "t": "自然光・避開陰影",
  "d": "在窗邊自然光下，不要有陰影"
},
          {
  "t": "手心張開保持水平",
  "d": "指尖也張開，與鏡頭平行"
},
          {
  "t": "避開反光",
  "d": "照在手上的光或閃光燈稍微避開"
}
      ],
      "manualTitle": "照片一直拍不好嗎？",
      "manualSub": "只要點選 3 條手相紋路，不用照片也能馬上解讀",
      "manualOpen": "🤲 自己選手相類型",
      "manualClose": "收起",
      "manualCount": function (n) { return '已選 ' + n + '/3 · 只反映所選的線來解讀'; },
      "manualBtn": "✨ 用這類型解讀",
      "manualNeedPick": "請至少選一條手相線",
      "manualResultLabel": "手相解讀 · 自己選擇",
      "manualResultChip": "自選解讀",
      "manualPickedTitle": "自己選的手相類型",
      "manualSummary": "不用照片，改用你自己選的手相類型來解讀。",
      "manualResultNote": "✨ 以<strong>自己選的手相類型</strong>代替照片為你解讀 · 所選類型只會以文字存到收藏庫",
      "manualGroups": [
          {
  "key": "life",
  "emoji": "🌿",
  "name": "生命線",
  "sub": "活力・體力"
},
          {
  "key": "head",
  "emoji": "🧭",
  "name": "頭腦線",
  "sub": "思考・專注"
},
          {
  "key": "heart",
  "emoji": "💗",
  "name": "感情線",
  "sub": "心・人際"
}
      ],
      "manualOptions": {
        "life": [
            {
  "id": "life-long",
  "label": "又長又清楚",
  "score": 90,
  "text": "生命線又長又清楚的類型。體力的底子很穩，就算行程再忙，休息一天狀態就很快回來。硬撐過後的隔天，一定要好好喘口氣。"
},
            {
  "id": "life-short",
  "label": "又短又淡",
  "score": 76,
  "text": "生命線看起來又短又淡的類型。與其長時間硬撐，短而頻繁地休息更適合你。午餐後散步 10 分鐘就是最好的補藥。"
},
            {
  "id": "life-fork",
  "label": "分成兩岔",
  "score": 85,
  "text": "生命線分成兩岔的類型。與其只停在一條路上，同時開啟新事物時能量會甦醒。有想嘗試的事，就從小地方開始吧。"
}
        ],
        "head": [
            {
  "id": "head-straight",
  "label": "筆直延伸",
  "score": 87,
  "text": "頭腦線筆直延伸的類型。邏輯與現實感清楚，決定得快，把事情推到底的力量也很好。"
},
            {
  "id": "head-up",
  "label": "向上彎",
  "score": 88,
  "text": "頭腦線末端向上彎的類型。想像力與感覺很好，會在新的想法裡找到答案。想到什麼就馬上記下來吧。"
},
            {
  "id": "head-down",
  "label": "向下彎",
  "score": 81,
  "text": "頭腦線末端向下彎的類型。實際做事仔細的謹慎型，能減少大失誤。不過煩惱拖長時，試著只寫下三件事。"
}
        ],
        "heart": [
            {
  "id": "heart-long",
  "label": "又長又柔和",
  "score": 90,
  "text": "感情線又長又柔和的類型。會先讀出對方的心，是溫柔的人，所以身邊的人會長久留下。覺得不好的時候，別說「沒事」，先說出來吧。"
},
            {
  "id": "heart-short",
  "label": "短而有力",
  "score": 83,
  "text": "感情線短而有力的類型。不會把情緒憋太久，比較直接表達，心裡很暢快。話變快時，記得停半拍。"
},
            {
  "id": "heart-chain",
  "label": "像鎖鏈般相連",
  "score": 86,
  "text": "感情線像鎖鏈般相連的類型。情緒起伏也許有一點，但同理心的寬度也一樣大。心情搖擺的日子，就和親近的人聊幾句吧。"
}
        ]
      }
    }
  };

  /* =========================================================
     DAILY PALM FORTUNE (free · date-based, v3)
     ========================================================= */
  var DAILY = {
    ko: T.ko.daily,
    en: T.en.daily,
    ja: T.ja.daily,
    zh: T.zh.daily
  };

  function dailyDayNumber(iso) {
    var p = String(iso).split('-');
    return Math.floor(Date.UTC(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10)) / 86400000);
  }
  /* Weekday → planetary mount is fixed (Sun=Sun mount … Sat=Saturn mount);
     within each mount, the reading rotates every week across 8 distinct variations. */
  function dailyFortuneFor(iso) {
    var dISO = iso || todayISO();
    var n = dailyDayNumber(dISO);
    var d = DAILY[state.lang] || DAILY.ko;
    var wd = ((n + 4) % 7 + 7) % 7; // 1970-01-01 was Thursday(4) → 0=Sun … 6=Sat
    var mounts = d.mounts || [];
    var mount = mounts[wd] || mounts[0];
    var weekIndex = Math.floor(n / 7) % 8;
    if (weekIndex < 0) weekIndex += 8;
    var vars = (mount && mount.variants) || [];
    var v = vars[weekIndex % vars.length] || vars[0];
    var wdays = d.weekdays || [];
    var wdInfo = wdays[wd] || { day: '', planet: '' };
    /* v23 : 12개월 계절 한 줄 — 12 months × 7 mounts × 8 weeks = 1년 365일 고유 조합 */
    var mo = parseInt(String(dISO).split('-')[1], 10) - 1;
    if (isNaN(mo) || mo < 0) mo = 0;
    if (mo > 11) mo = 11;
    var mons = d.months || [];
    var monthInfo = mons[mo] || mons[0] || { label: '', emoji: '', line: '' };
    return {
      date: dISO,
      weekday: wd,
      weekdayDay: wdInfo.day,
      weekdayPlanet: wdInfo.planet,
      weekIndex: weekIndex,
      month: mo,
      monthInfo: monthInfo,
      mount: mount,
      kw: v.kw,
      action: v.action,
      caution: v.caution,
      color: v.color
    };
  }
  function weekdayName(iso) {
    var d = new Date(iso + 'T12:00:00');
    var ko = ['일', '월', '화', '수', '목', '금', '토'];
    var en = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var ja = ['日', '月', '火', '水', '木', '金', '土'];
    var zh = ['日', '一', '二', '三', '四', '五', '六'];
    if (state.lang === 'ja') return ja[d.getDay()];
    if (state.lang === 'zh') return zh[d.getDay()];
    return state.lang === 'ko' ? ko[d.getDay()] : en[d.getDay()];
  }
  function formatDailyDate(iso) {
    return String(iso).replace(/-/g, '.') + ' (' + weekdayName(iso) + ')';
  }

  /* =========================================================
     FOUR-LINE DEEP ANALYSIS (sample content · v4 · 6 rich sections)
     ========================================================= */
  var DEEP = {
    ko: {
      life: {
        key: 'life', emoji: '🌿', name: '생명선 심층', desc: '체력·회복 패턴·에너지 관리 루틴',
        price: '⭐ 별 1개 · 990원', stars: 1, won: 990,
        cardNotice: '건강·의료 진단 아님',
        notice: '이 풀이는 전통 손금 해석에 기반한 참고 콘텐츠이며, 의학적 진단·치료·처방이 아니에요. 몸이 불편하면 꼭 의료진과 상담하세요.',
        hook: [
          '이런 분께 딱 맞아요 — 일정이 몰려도 하루만 푹 자면 다시 일어서는 사람, ‘쉬는 것’도 계획에 넣어야 마음이 놓이는 사람.',
          '한 줄 요약: 당신의 생명선은 ‘잘 버티는 힘’보다 ‘잘 회복하는 힘’이 무기예요. 쉬는 법을 익히는 순간 에너지가 두 배로 돌아와요.'
        ],
        preview: [
          '생명선의 시작이 엄지와 검지 사이에서 깊고 힘있게 뻗어 있어요. 타고난 체력의 바닥이 단단한 편이라, 바쁜 일정이 몰려도 회복의 속도가 빠른 사람이에요.',
          '다만 선 가운데에 잔가지가 살짝 갈라지는 자리가 보여요. 무리한 뒤 충분히 쉬지 않고 다시 달리면, 피로가 다음 주까지 따라오는 패턴이 있어요.'
        ],
        flow: [
          { when: '2027 정미년 상반기', text: '봄에 시작한 일을 여름까지 끌고 가지 말고, 7월 전에 한 번 ‘충전 주간’을 잡아 두세요. 이 시기는 새 일을 벌이기보다 몸의 리듬을 먼저 잡아 주는 편이 잘 맞아요.' },
          { when: '2027 정미년 하반기', text: '9~10월에 체력의 기운이 다시 올라와요. 미뤄 둔 검진이나 운동 시작은 초가을이 딱 좋아요. 11월 일정이 몰리기 전에 하루를 비워 두면 겨울까지 컨디션이 이어져요.' },
          { when: '앞으로 3년 포인트', text: '2028년은 ‘생활 리듬을 다시 세우는 해’, 2029년은 ‘체력이 좋아진 만큼 새 일을 더하는 해’예요. 2027년에 잡은 수면 시간을 3년 내내 지키는 것 하나가 가장 큰 차이를 만들어요.' }
        ],
        strengths: [
          { t: '회복 속도가 빠르세요', d: '지쳐도 하루나 이틀이면 다시 올라와요. 남들보다 쉬는 효율이 좋은 타입이에요.' },
          { t: '바닥 체력이 단단해요', d: '큰 일정이 몰려도 무너지지 않고 끝까지 해내는 끈기가 있어요.' },
          { t: '몸의 신호를 일찍 알아채요', d: '피곤이 쌓이기 전에 몸이 먼저 알려 주는데, 그 신호를 알아채는 감이 좋은 편이에요.' }
        ],
        traps: [
          { when: '큰 일정이 끝난 바로 다음 날', t: '몰아서 쉬기', d: '주말에 하루 종일 누워 있다가 월요일이 더 무겁게 느껴지는 패턴이에요. 쉬는 날도 기상 시간만은 지켜 주면 회복이 두 배로 빨라져요.' },
          { when: '분위기가 좋아 여러 약속이 겹칠 때', t: '‘괜찮아’ 하고 일정을 더 잡기', d: '오늘 하루는 버텨도 그 주 내내 피로가 따라와요. 새 약속은 ‘다음 주에 답할게’라고 하루만 미뤄 보세요.' }
        ],
        checklist: [
          { t: '아침 물 한 잔 + 창가 기지개 3분', d: '눈 뜨자마자 물 한 잔을 마시고, 창가에서 두 팔을 위로 쭉 뻗어요. 3분이면 충분해요.' },
          { t: '점심 뒤 10분 산책', d: '식사 후 바로 앉지 말고 가까운 곳이라도 10분 걸어요. 오후 졸림이 눈에 띄게 줄어요.' },
          { t: '큰 일정 다음 날은 한 칸 비우기', d: '일정이 빡빡했던 다음 날에는 약속 하나를 비워 두세요. 그 한 칸이 그 주 전체를 지켜 줘요.' }
        ],
        next: { key: 'head', line: '체력의 바닥이 단단한 만큼, 이제 그 힘을 어디에 쓸지가 궁금해져요.' }
      },
      money: {
        key: 'money', emoji: '💰', name: '재물선 심층', desc: '돈 모이는 패턴·지출 함정·수입 키우는 타이밍',
        price: '⭐ 별 1개 · 990원', stars: 1, won: 990,
        cardNotice: '투자 권유·수익 보장 아님',
        notice: '이 풀이는 전통 손금 해석에 기반한 참고 콘텐츠이며, 투자 권유나 수익을 보장하는 조언이 아니에요.',
        hook: [
          '이런 분께 딱 맞아요 — 통장 잔고가 눈에 보여야 안심되는 사람, 가끔 ‘이 정도면 써도 되지’ 하고 과한 결제를 하는 사람.',
          '한 줄 요약: 당신의 재물선은 ‘큰 한 방’보다 ‘작은 습관’이 돈을 키우는 구조예요. 먼저 떼어 두는 순간부터 숫자가 달라져요.'
        ],
        preview: [
          '재물선이 손바닥 가운데 위쪽으로 가지런히 올라와 있어요. 큰돈을 한 번에 노리기보다, 버는 만큼 차곡차곡 모을 때 힘이 붙는 구조예요.',
          '선 옆에 가는 금이 나란히 가는 자리가 보여요. 다 쓰고 남는 돈을 모으는 방식보다, 들어오는 순간 먼저 떼어 두는 방식이 잘 맞아요.'
        ],
        flow: [
          { when: '2027 정미년 상반기', text: '수입 흐름을 재정비하기 좋은 시기예요. 3~4월에 매달 나가는 고정 지출(구독·통신비 등)을 먼저 점검하고, 월급이나 수입이 들어오는 날 저축으로 먼저 떼어 두는 ‘선저축’ 비율을 지금보다 조금(예: 10% → 15%) 올려 보세요.' },
          { when: '2027 정미년 하반기', text: '9~10월에 새 거래처나 부업 제안이 들어오기 쉬운 흐름이에요. 여름 전에 제안서 한 장을 준비해 두면 가을에 바로 쓸 수 있어요.' },
          { when: '앞으로 3년 포인트', text: '2028년은 ‘모은 돈을 지키는 법을 배우는 해’, 2029년은 ‘작은 수입이 두 갈래로 늘어나는 해’예요. 비상자금(갑작스러운 지출에 대비한 3개월 치 생활비)을 2027년 안에 마련해 두면 뒤가 든든해요.' }
        ],
        strengths: [
          { t: '새는 돈을 잡는 감각', d: '지출 내역을 한번 들여다보면 ‘이건 빠져도 되겠다’ 싶은 곳을 정확히 찾아내요.' },
          { t: '꾸준함이 복리로 쌓여요', d: '큰돈을 한 번에 노리지 않고 차곡차곡 쌓는 쪽이 체질이라, 시간이 지날수록 차이가 벌어져요.' },
          { t: '쓸 곳과 아낄 곳을 구분해요', d: '아끼기만 하는 게 아니라 진짜 필요한 곳에는 과감하게 써요. 사람이 좋아지는 지출은 남기고, 습관처럼 나가는 지출만 덜어내요.' }
        ],
        traps: [
          { when: '기분이 가라앉거나 지쳐 있을 때', t: '작은 결제가 여러 번 나가요', d: '한 번에 큰돈을 쓰지는 않는데, 기분 전환용 소액 결제가 쌓여서 월말에 놀라는 패턴이에요. 결제 전에 ‘이건 위로인가, 필요인가’ 한 번만 물어보세요.' },
          { when: '수입이 들어온 직후', t: '‘이 정도는 써도 되지’ 하고 지갑이 열려요', d: '들어온 날 바로 물건을 사면 그달 저축은 거의 늘 실패해요. 수입일에는 먼저 떼어 두고, 쇼핑은 사흘 뒤에 보세요.' }
        ],
        checklist: [
          { t: '수입일 ‘선저축’ 10~20% 먼저 떼어 두기', d: '월급이나 수입이 들어오는 날, 저축으로 먼저 떼어 두는 ‘선저축’ 10~20%를 다른 통장으로 자동이체해 두세요. 눈에 안 보이면 잘 모여요.' },
          { t: '3만 원 이상 결제는 하룻밤 묵히기', d: '장바구니에 담고 하루만 기다려 보세요. 다음 날에도 갖고 싶으면 그때 사도 늦지 않아요.' },
          { t: '2027 봄·가을 새 제안 준비', d: '작은 부업이나 제안서 한 장을 봄 전에 써 두세요. 가을의 기회는 준비된 사람에게 먼저 와요.' }
        ],
        next: { key: 'life', line: '돈이 잘 들어와도 체력이 받쳐 줘야 끝까지 지켜요.' }
      },
      head: {
        key: 'head', emoji: '🧭', name: '두뇌선 심층', desc: '일·진로 강점·의사결정 스타일·집중 환경',
        price: '⭐ 별 1개 · 990원', stars: 1, won: 990,
        cardNotice: '',
        notice: '',
        hook: [
          '이런 분께 딱 맞아요 — 한번 정하면 끝까지 해내는 사람, 그런데 밤이 되면 생각이 꼬리를 물어 잠이 늦어지는 사람.',
          '한 줄 요약: 당신의 두뇌선은 ‘계획을 현실로 바꾸는 힘’이 무기예요. 생각이 많을수록 세 줄로 적는 습관 하나가 답을 앞당겨요.'
        ],
        preview: [
          '두뇌선이 손바닥 가운데를 곧게 지나가다, 끝에서 살짝 위로 올라가요. 논리와 가능성을 함께 보는 타입이라, 맡은 일을 끝까지 밀고 나가는 힘이 좋아요.',
          '중간에 작은 갈라짐이 하나 있어요. 한 가지 일을 오래 붙들기보다, 두 가지 일을 번갈아 할 때 오히려 집중이 살아나는 사람이에요.'
        ],
        flow: [
          { when: '2027 정미년 상반기', text: '새 일을 배우거나 자격을 따기 좋은 때예요. 봄에는 배움에 투자하고, 6월 전에 ‘올해 한 장의 그림’을 적어 보세요.' },
          { when: '2027 정미년 하반기', text: '초가을(9~10월)에 맡은 일이 결실로 보이는 흐름이에요. 그전에 방향을 하나로 좁혀 두면 가을에 성과가 확실히 보여요.' },
          { when: '앞으로 3년 포인트', text: '2028년은 ‘해낸 일을 정리해 이름을 붙이는 해’, 2029년은 ‘새 분야로 한 칸 넓히는 해’예요. 2027년에 만든 결과물 한두 개가 3년 뒤의 간판이 돼요.' }
        ],
        strengths: [
          { t: '계획을 쪼개는 능력', d: '큰일을 ‘오늘 할 수 있는 것’으로 나눠 순서대로 해내는 데 남들보다 강해요.' },
          { t: '결정이 빠르고 정확해요', d: '논리와 현실을 함께 보기 때문에, 한번 정하면 뒤를 돌아보지 않고 밀고 나가요.' },
          { t: '두 가지 일을 번갈아도 집중이 살아나요', d: '한 가지에만 매달리면 지칠 때, 다른 일로 잠깐 옮기면 오히려 생각이 정리돼요.' }
        ],
        traps: [
          { when: '밤늦게 혼자 생각이 길어질 때', t: '생각이 꼬리에 꼬리를 물어요', d: '낮에 미뤄 둔 고민이 밤에 커져서 잠을 늦추는 패턴이에요. 생각이 시작되면 종이에 세 가지만 적고 접어 두세요.' },
          { when: '새 일을 동시에 두 가지 이상 맡았을 때', t: '‘이것도 해야지’ 하고 다 벌려요', d: '벌려 놓은 일이 세 개를 넘으면 어느 것도 끝나지 않아요. 새로 시작하기 전에 진행 중인 일 하나를 먼저 닫아 보세요.' }
        ],
        checklist: [
          { t: '새 일은 첫 주에 전체 그림 한 장 그리기', d: '맡은 일의 순서를 종이 한 장에 정리해 보세요. 첫 주에 그리면 이후가 훨씬 수월해요.' },
          { t: '고민은 세 가지로 적어 비교', d: '머릿속 고민을 세 줄로 적어 놓고 장단점을 비교하면, 답이 금방 좁혀져요.' },
          { t: '집중 시간엔 알림 한 시간 끄기', d: '책상은 비우고, 메모와 물은 한쪽에만 두세요. 알림을 한 시간만 꺼도 몰입이 달라져요.' }
        ],
        next: { key: 'heart', line: '머리로 답을 찾아도, 마음이 지치면 그 답을 밀고 나갈 힘이 흔들려요.' }
      },
      heart: {
        key: 'heart', emoji: '💗', name: '감정선 심층', desc: '연애·관계 패턴·반복 갈등·잘 맞는 상대 결',
        price: '⭐ 별 1개 · 990원', stars: 1, won: 990,
        cardNotice: '',
        notice: '',
        hook: [
          '이런 분께 딱 맞아요 — 남의 기분은 먼저 알아채는데 정작 내 속마음은 끝까지 참는 사람, 한 번 서운하면 그 장면을 오래 곱씹는 사람.',
          '한 줄 요약: 당신의 감정선은 ‘깊이 읽는 마음’이 무기예요. 서운함을 작게, 자주 말로 꺼내는 연습 하나로 관계가 훨씬 편해져요.'
        ],
        preview: [
          '감정선이 손금 위쪽을 길고 부드럽게 휘어요. 상대의 기분을 먼저 읽는 다정한 사람이라, 곁에 사람이 오래 남아요.',
          '선 끝이 잔잔하게 갈라지는 자리가 보여요. 괜찮지 않은데도 괜찮다고 말하다가, 나중에 한 번에 서운함이 터지는 패턴이 있어요.'
        ],
        flow: [
          { when: '2027 정미년 상반기', text: '새 인연이 들어오기보다, 오래된 인연이 다시 따뜻해지는 때예요. 봄에 연락이 뜸했던 사람에게 안부 한 통 보내 보세요.' },
          { when: '2027 정미년 하반기', text: '9~10월에 관계의 결실이 보이는 흐름이에요. 그전에 미뤄 둔 화해나 고마움의 말을 꺼내 두면 가을이 한결 가벼워요.' },
          { when: '앞으로 3년 포인트', text: '2028년은 ‘내 마음을 표현하는 법을 익히는 해’, 2029년은 ‘편한 사람과 오래 가는 관계가 맺어지는 해’예요. 급하게 넓히기보다 한두 사람을 깊게 챙기는 쪽이 잘 맞아요.' }
        ],
        strengths: [
          { t: '상대의 마음을 먼저 읽어요', d: '말이 다 끝나기 전에 기분을 알아채서, 곁에 있는 사람이 편안함을 느껴요.' },
          { t: '한번 정한 인연을 오래 지켜요', d: '사람을 쉽게 놓지 않아서, 오래된 친구가 곁에 남아요.' },
          { t: '공감의 폭이 넓어요', d: '웃긴 날도 슬픈 날도 함께 느껴 줄 수 있어서, 사람들이 힘들 때 먼저 찾아요.' }
        ],
        traps: [
          { when: '연락이 늦거나 말수가 적어질 때', t: '혼자 서운함을 키워요', d: '상대는 별일 아닌데, 혼자 상상하며 서운함이 커지는 패턴이에요. 먼저 ‘나 지금 좀 서운했어’라고 한 줄만 보내 보세요.' },
          { when: '괜찮지 않은데 괜찮다고 말한 날', t: '나중에 한 번에 터져요', d: '그날 그냥 넘기면 며칠 뒤 작은 일에 크게 화가 나요. 그 자리에서 작은 부탁 하나로 바꿔 말해 보세요.' }
        ],
        checklist: [
          { t: '하루 한 번 작은 부탁 말로 하기', d: '‘이거 좀 도와줘’, ‘같이 가 줘’처럼 작은 부탁을 하나 말해 보세요.' },
          { t: '서운함은 사실과 마음 나눠 말하기', d: '‘어제 연락이 없어서(사실) 나 좀 서운했어(마음)’처럼 두 문장으로 나눠 말해요.' },
          { t: '표현 많은 사람·기다려 주는 사람과 잘 맞아요', d: '표현이 잦고 다정한 사람, 내 침묵을 기다려 주는 차분한 사람. 천천히 쌓이는 인연이 오래가요.' }
        ],
        next: { key: 'money', line: '마음이 편해야 돈도 사람도 여유롭게 챙길 수 있어요.' }
      }
    },
    en: {
      life: {
        key: 'life', emoji: '🌿', name: 'Life Line Deep Dive', desc: 'Energy · recovery patterns · routines',
        price: '⭐ 1 Star · $0.99', stars: 1, won: 990,
        cardNotice: 'Not medical advice',
        notice: 'This reading is a reference based on traditional palm interpretation, not a medical diagnosis or treatment. If you feel unwell, please see a doctor.',
        hook: [
          'Perfect for you if — you can run through a packed week and still get up after one good night’s sleep, and you feel uneasy unless rest is on the plan too.',
          'In one line: your life line is built on recovery even more than endurance. Learn to rest well and your energy comes back twice over.'
        ],
        preview: [
          'Your life line begins deep and strong between your thumb and index finger. Your base energy is solid, so you tend to recover quickly even after a packed schedule.',
          'Yet a small branch splits off near the middle. When you rush back into things without enough rest, fatigue follows you into the next week.'
        ],
        flow: [
          { when: 'First half of 2027 (Jeongmi year)', text: 'Do not drag what you started in spring into summer — block one recharge week before July. In this stretch, set your body’s rhythm before starting anything new.' },
          { when: 'Second half of 2027', text: 'Your energy rises again through September–October. Early autumn is the season for that check-up or exercise you kept putting off. Keep one day free before November fills up and it carries into winter.' },
          { when: 'Next three years', text: '2028 is the year to reset your daily rhythm; 2029 is the year to add new work on stronger energy. The single biggest difference comes from keeping the sleep time you set in 2027 for all three years.' }
        ],
        strengths: [
          { t: 'You recover fast', d: 'Even when worn out, you are back up in a day or two. Rest works harder for you than for most.' },
          { t: 'Your base energy is solid', d: 'When big plans pile up you do not cave — you carry through to the end.' },
          { t: 'You notice body signals early', d: 'Your body warns you before tiredness builds, and you are good at catching that signal.' }
        ],
        traps: [
          { when: 'The day right after a big event', t: 'Cramming all your rest at once', d: 'You stay in bed all weekend and Monday feels even heavier. Even on a rest day, keep your wake-up time and recovery comes twice as fast.' },
          { when: 'When you are in a good mood and plans overlap', t: 'Saying “I’m fine” and taking on more', d: 'You get through today, then drag the tiredness through the whole week. Tell new invitations, “I’ll answer next week,” and wait one day.' }
        ],
        checklist: [
          { t: 'A glass of water + 3 minutes of stretching', d: 'Drink a glass of water the moment you wake, then reach both arms up by the window. Three minutes is enough.' },
          { t: 'A 10-minute walk after lunch', d: 'Do not sit right after eating — walk for ten minutes, even nearby. Afternoon drowsiness drops noticeably.' },
          { t: 'Leave one slot empty the day after a big event', d: 'Clear one appointment the day after a packed one. That one slot protects the whole week.' }
        ],
        next: { key: 'head', line: 'Your energy is solid — now you wonder where to put that strength.' }
      },
      money: {
        key: 'money', emoji: '💰', name: 'Wealth Line Deep Dive', desc: 'Money patterns · spending traps · timing',
        price: '⭐ 1 Star · $0.99', stars: 1, won: 990,
        cardNotice: 'Not investment advice',
        notice: 'This reading is reference content based on traditional palm interpretation — not investment advice or a guarantee of returns.',
        hook: [
          'Perfect for you if — you feel calmer when the balance is visible, and every so often you think “this much is fine” and make one oversized purchase.',
          'In one line: your wealth line grows money through small habits, not one big windfall. The numbers change the moment you set money aside first.'
        ],
        preview: [
          'Your wealth line rises neatly above the center of your palm. You gain strength by saving steadily as you earn, rather than chasing one big windfall.',
          'A fine line runs alongside it. Saving what is left at the end of the month suits you less than setting money aside the moment it arrives.'
        ],
        flow: [
          { when: 'First half of 2027 (Jeongmi year)', text: 'A good time to put your income flow back in order. In March–April, review your fixed monthly costs (subscriptions, phone bills and the like) first, then raise your pay-yourself-first saving (money moved to savings on the day income arrives) just a little — for example, from 10% to 15%.' },
          { when: 'Second half of 2027', text: 'September–October is a current where new clients or side offers arrive easily. Prepare a one-page proposal before summer and you can use it right away in autumn.' },
          { when: 'Next three years', text: '2028 teaches you how to protect what you saved; 2029 brings a second stream of small income. Build an emergency fund (three months of living costs set aside for surprise expenses) during 2027 and the road behind you gets solid.' }
        ],
        strengths: [
          { t: 'A nose for leaks', d: 'Look once at your spending list and you spot exactly what can be cut.' },
          { t: 'Steady saving compounds', d: 'You are built to stack steadily rather than chase one windfall, so the gap widens with time.' },
          { t: 'You know where to spend and where not to', d: 'You are not only frugal — you spend boldly where it truly matters. You keep the spending that brings people joy and trim only the habit payments.' }
        ],
        traps: [
          { when: 'When you are low or tired', t: 'Several small payments slip out', d: 'You never make one big purchase, but mood-lifting small charges pile up and surprise you at month’s end. Before paying, ask once: is this comfort or need?' },
          { when: 'Right after income arrives', t: '“This much is fine” — the wallet opens', d: 'Buy something the day money comes in and that month’s saving nearly always fails. On payday, set money aside first and look at the shopping three days later.' }
        ],
        checklist: [
          { t: 'Move 10–20% to savings on payday — pay yourself first', d: 'On the day your salary or income arrives, automatically transfer 10–20% to a savings account first (pay-yourself-first saving). Out of sight saves best.' },
          { t: 'Let payments over $30 wait overnight', d: 'Put it in the cart and wait one day. If you still want it tomorrow, buying then is not too late.' },
          { t: 'Prepare one new proposal for spring or autumn 2027', d: 'Write one side project or one-page proposal before spring. Autumn’s chance comes to people who prepared.' }
        ],
        next: { key: 'life', line: 'Money flows in well only when your energy holds out to keep it.' }
      },
      head: {
        key: 'head', emoji: '🧭', name: 'Head Line Deep Dive', desc: 'Work & career · decisions · focus',
        price: '⭐ 1 Star · $0.99', stars: 1, won: 990,
        cardNotice: '',
        notice: '',
        hook: [
          'Perfect for you if — once you decide, you see it through to the end, and yet late at night your thoughts chase each other and sleep comes late.',
          'In one line: your head line turns plans into reality. When your head is full, writing just three lines speeds up the answer.'
        ],
        preview: [
          'Your head line runs straight across the center of the palm, then lifts slightly at the end. You see logic and possibility together, so you carry work through to the finish.',
          'A small fork sits in the middle. Rather than holding one task for hours, your focus comes alive when you alternate between two.'
        ],
        flow: [
          { when: 'First half of 2027 (Jeongmi year)', text: 'A season to learn something new or earn a qualification. Invest in learning in spring, and before June write down “one big picture for this year.”' },
          { when: 'Second half of 2027', text: 'Early autumn, September–October, brings the work you took on into visible results. Narrow your direction to one before then and the harvest shows clearly.' },
          { when: 'Next three years', text: '2028 is the year to tidy up what you finished and give it a name; 2029 is the year to step one field wider. One or two pieces of work from 2027 become your signboard three years later.' }
        ],
        strengths: [
          { t: 'Breaking plans down', d: 'You are stronger than most at splitting a big job into “what I can do today” and doing it in order.' },
          { t: 'Fast, accurate decisions', d: 'You see logic and reality together, so once you decide you push ahead without looking back.' },
          { t: 'Focus survives switching between two tasks', d: 'When sticking to one thing drains you, shifting briefly to another actually clears your head.' }
        ],
        traps: [
          { when: 'When thoughts run long at night alone', t: 'One thought chases another', d: 'Worries put off during the day grow at night and push back your sleep. When the loop starts, write just three points on paper and close the notebook.' },
          { when: 'When two or more new tasks land at once', t: 'You say “I’ll do that too” and open everything', d: 'With more than three things open, none of them finishes. Before starting something new, close one you already have in progress.' }
        ],
        checklist: [
          { t: 'Draw the whole picture in week one', d: 'Put the order of the work on one sheet of paper. Drawing it in the first week makes everything after easier.' },
          { t: 'Compare just three options', d: 'Write the worry in three lines and weigh the pros and cons — the answer narrows fast.' },
          { t: 'Mute notifications for a focus hour', d: 'Clear the desk, keep notes and water in one corner only. Mute for an hour and focus changes.' }
        ],
        next: { key: 'heart', line: 'Even when your head finds the answer, a tired heart shakes your grip on it.' }
      },
      heart: {
        key: 'heart', emoji: '💗', name: 'Heart Line Deep Dive', desc: 'Love & bonds · conflict loops · best match',
        price: '⭐ 1 Star · $0.99', stars: 1, won: 990,
        cardNotice: '',
        notice: '',
        hook: [
          'Perfect for you if — you notice other people’s moods first, yet swallow your own feelings to the end, and one hurt stays with you for a long time.',
          'In one line: your heart line’s gift is reading deeply. One habit — naming small hurts early and often — makes relationships far easier.'
        ],
        preview: [
          'Your heart line curves long and soft across the top of your palm. You read other people’s moods first, so people stay by your side for a long time.',
          'The end splits gently. You say “it’s fine” when it is not, and then a small resentment bursts out all at once later.'
        ],
        flow: [
          { when: 'First half of 2027 (Jeongmi year)', text: 'This is less about new people and more about old bonds growing warm again. In spring, send one hello to someone you have not talked to in a while.' },
          { when: 'Second half of 2027', text: 'September–October brings the harvest of relationships. Say the reconciliation or the thank-you you delayed before then, and autumn feels much lighter.' },
          { when: 'Next three years', text: '2028 is the year to learn to express your heart; 2029 is the year a comfortable bond turns into a lasting one. Caring deeply for one or two people suits you more than widening fast.' }
        ],
        strengths: [
          { t: 'You read hearts first', d: 'You sense a mood before the sentence ends, and people beside you feel at ease.' },
          { t: 'You keep a bond for a long time', d: 'You do not let go of people easily, so old friends stay by your side.' },
          { t: 'Your empathy runs wide', d: 'You can feel a laugh and a sadness with someone, so people come to you first when it is hard.' }
        ],
        traps: [
          { when: 'When replies are late or words get sparse', t: 'You grow the hurt alone', d: 'Nothing much happened on their side, but imagining alone makes the hurt grow. Send one line first: “I felt a little hurt just now.”' },
          { when: 'The day you said “it’s fine” when it was not', t: 'It all bursts out later', d: 'Let it pass that day and days later you flare up over something small. Turn it into one small request on the spot instead.' }
        ],
        checklist: [
          { t: 'One small request out loud a day', d: 'Say one small thing — “could you help with this,” “come with me.”' },
          { t: 'Name the fact and the feeling apart', d: 'Two sentences: “You didn’t reply yesterday (fact) — I felt a bit hurt (feeling).”' },
          { t: 'Expressive, patient people suit you best', d: 'Someone warm who expresses a lot, and someone calm who waits out your silences. A bond that builds slowly lasts long.' }
        ],
        next: { key: 'money', line: 'When your heart is at ease, you can tend money and people with room to spare.' }
      }
    },

    ja: {
      "life": {
        "key": "life",
        "emoji": "🌿",
        "name": "生命線の深掘り",
        "desc": "体力・回復パターン・エネルギー管理のルーティン",
        "price": "⭐ 星1個 · ¥150",
        "stars": 1,
        "won": 990,
        "cardNotice": "健康・医療の診断ではありません",
        "notice": "この鑑定は伝統的な手相解釈に基づく参考コンテンツであり、医学的な診断・治療・処方ではありません。体調がすぐれないときは、必ず医療従事者に相談してください。",
        "hook": [
            "こんな方にぴったり — 予定が重なっても一晩ぐっすり眠ればまた立ち上がれる人、「休むこと」も計画に入れないと落ち着かない人。",
            "ひとこと要約：あなたの生命線は「よく耐える力」より「よく回復する力」が武器です。休み方を身につけた瞬間、エネルギーは2倍になって戻ってきます。"
        ],
        "preview": [
            "生命線の始まりが親指と人差し指のあいだで深く力強く伸びています。生まれ持った体力の土台がしっかりしているので、忙しい予定が重なっても回復が早い人です。",
            "ただ、線の途中に小さな枝が少し分かれるところが見えます。無理をしたあと十分に休まずまた走ると、疲れが翌週までついてくるパターンがあります。"
        ],
        "flow": [
            {
  "when": "2027 丁未年 上半期",
  "text": "春に始めたことを夏まで引きずらず、7月の前に一度「充電週間」を決めておきましょう。この時期は新しいことを始めるより、体のリズムを先に整えるほうが合います。"
},
            {
  "when": "2027 丁未年 下半期",
  "text": "9〜10月に体力の気がまた上がってきます。先延ばしにしていた健康診断や運動の始まりは初秋がぴったり。11月に予定が重なる前に1日空けておくと、冬まで調子が続きます。"
},
            {
  "when": "これから3年のポイント",
  "text": "2028年は「生活リズムを立て直す年」、2029年は「体力が上がった分だけ新しいことを足す年」です。2027年に決めた睡眠時間を3年間守ること、それひとつが一番大きな差を生みます。"
}
        ],
        "strengths": [
            {
  "t": "回復が早い",
  "d": "疲れても一日か二日でまた上がってきます。人より休みの効率がいいタイプです。"
},
            {
  "t": "体力の土台がしっかり",
  "d": "大きな予定が重なっても崩れず、最後までやり遂げる粘りがあります。"
},
            {
  "t": "体のサインに早く気づく",
  "d": "疲れがたまる前に体が先に知らせてくれるのを、ちゃんと察知できる勘がいいほうです。"
}
        ],
        "traps": [
            {
  "when": "大きな予定が終わった翌日",
  "t": "まとめて休む",
  "d": "週末に一日中寝ていると、月曜日がもっと重く感じるパターンです。休みの日も起きる時間だけは守ると、回復が2倍早くなります。"
},
            {
  "when": "気分が良くて予定が重なるとき",
  "t": "「大丈夫」と言って予定を増やす",
  "d": "今日一日は耐えられても、その週いっぱい疲れがついてきます。新しい約束は「来週返事するね」と一日だけ延ばしてみましょう。"
}
        ],
        "checklist": [
            {
  "t": "朝に水1杯 + 窓辺で3分ストレッチ",
  "d": "目が覚めたらすぐ水を1杯飲み、窓辺で両腕を上へぐっと伸ばします。3分で十分です。"
},
            {
  "t": "昼食のあと10分の散歩",
  "d": "食事のあとすぐ座らず、近所でも10分歩きましょう。午後の眠気が目に見えて減ります。"
},
            {
  "t": "大きな予定の翌日は1枠空ける",
  "d": "予定が詰まった翌日は約束をひとつ空けておきましょう。その1枠がその週全体を守ってくれます。"
}
        ],
        "next": {
          "key": "head",
          "line": "体力の土台がしっかりしている分、その力をどこに使うのかが気になってきます。"
        }
      },
      "money": {
        "key": "money",
        "emoji": "💰",
        "name": "財運線の深掘り",
        "desc": "お金が集まるパターン・出費の落とし穴・収入を伸ばすタイミング",
        "price": "⭐ 星1個 · ¥150",
        "stars": 1,
        "won": 990,
        "cardNotice": "投資勧誘・収益保証ではありません",
        "notice": "この鑑定は伝統的な手相解釈に基づく参考コンテンツであり、投資勧誘や収益を保証する助言ではありません。",
        "hook": [
            "こんな方にぴったり — 口座残高が見えないと落ち着かない人、ときどき「このくらいなら使っていいか」と大きめの決済をしてしまう人。",
            "ひとこと要約：あなたの財運線は「一発の大当たり」より「小さな習慣」がお金を育てる構造です。先に取り分ける瞬間から数字が変わります。"
        ],
        "preview": [
            "財運線が手のひらの中央の上に向かってきれいに伸びています。一度に大金を狙うより、稼いだ分をこつこつ貯めるときに力がつく構造です。",
            "線のわきに細い線が並んで走るところが見えます。使い切って残った分を貯めるより、入ってきた瞬間に先に取り分けるやり方がよく合います。"
        ],
        "flow": [
            {
  "when": "2027 丁未年 上半期",
  "text": "収入の流れを立て直すのにいい時期です。3〜4月に毎月の固定費（サブスク・通信費など）を先に見直し、給料や収入が入る日に先に貯金へ分ける「先取り貯蓄」の割合を今より少しだけ（例：10%→15%）上げてみましょう。"
},
            {
  "when": "2027 丁未年 下半期",
  "text": "9〜10月に新しい取引先や副業の提案が入りやすい流れです。夏の前に提案書を1枚用意しておけば、秋にすぐ使えます。"
},
            {
  "when": "これから3年のポイント",
  "text": "2028年は「貯めたお金を守る法を学ぶ年」、2029年は「小さな収入が二筋に増える年」です。生活防衛資金（急な出費に備える生活費3か月分）を2027年のうちに用意しておくと、後ろ盾がしっかりします。"
}
        ],
        "strengths": [
            {
  "t": "漏れるお金を見つける勘",
  "d": "出費を一度眺めれば「これは削ってもよさそう」という場所を正確に見つけます。"
},
            {
  "t": "こつこつが複利で積み上がる",
  "d": "一度に大金を狙わずこつこつ積むほうが体質なので、時間が経つほど差が開きます。"
},
            {
  "t": "使う所と節約する所を分けている",
  "d": "節約するばかりではなく、本当に必要な所には思い切って使います。人との関係がよくなる出費は残し、習慣で出ていく出費だけを減らします。"
}
        ],
        "traps": [
            {
  "when": "気分が落ち込んだり疲れたりしているとき",
  "t": "小さな決済が何度も出ていく",
  "d": "一度に大金を使うわけではないのに、気晴らしの少額決済が積み重なって月末に驚くパターンです。決済の前に「これは癒しか、必要か」と一度だけ問いかけましょう。"
},
            {
  "when": "収入が入った直後",
  "t": "「このくらいなら使っていいか」と財布がゆるむ",
  "d": "入った日にすぐ物を買うと、その月の貯蓄はほぼ失敗します。収入日には先に取り分けて、買い物は三日後に見ましょう。"
}
        ],
        "checklist": [
            {
  "t": "収入日に「先取り貯蓄」10〜20%を先に分ける",
  "d": "給料や収入が入る日、先に貯金へ分ける「先取り貯蓄」10〜20%を別の口座へ自動振替しておきましょう。見えなければよく貯まります。"
},
            {
  "t": "¥4,500以上の決済は一晩寝かせる",
  "d": "カートに入れて一日だけ待ってみましょう。翌日も欲しければ、そのときに買っても遅くありません。"
},
            {
  "t": "2027年の春・秋に向けて新しい提案を用意",
  "d": "小さな副業や提案書を1枚、春の前に書いておきましょう。秋の機会は準備した人に先に来ます。"
}
        ],
        "next": {
          "key": "life",
          "line": "お金が入っても、体が支えてくれないと最後まで守れません。"
        }
      },
      "head": {
        "key": "head",
        "emoji": "🧭",
        "name": "頭脳線の深掘り",
        "desc": "仕事・進路の強み・意思決定スタイル・集中できる環境",
        "price": "⭐ 星1個 · ¥150",
        "stars": 1,
        "won": 990,
        "cardNotice": "",
        "notice": "",
        "hook": [
            "こんな方にぴったり — 一度決めたら最後までやり遂げる人、でも夜になると考えが連なって眠りが遅くなる人。",
            "ひとこと要約：あなたの頭脳線は「計画を現実に変える力」が武器です。考えが多くなるほど、三行に書く習慣ひとつが答えを早めます。"
        ],
        "preview": [
            "頭脳線が手のひらの中央をまっすぐ通り、先で少し上へ上がっています。論理と可能性を同時に見るタイプなので、任されたことを最後まで押し進める力があります。",
            "途中に小さな分かれ目がひとつあります。ひとつのことを長く抱えるより、二つのことを交互にやるときにむしろ集中がよみがえる人です。"
        ],
        "flow": [
            {
  "when": "2027 丁未年 上半期",
  "text": "新しいことを学んだり資格を取ったりするのにいい時です。春は学びに投資して、6月の前に「今年の一枚の絵」を書き出してみましょう。"
},
            {
  "when": "2027 丁未年 下半期",
  "text": "初秋（9〜10月）に任されたことが実りとなって見える流れです。その前に方向をひとつに絞っておくと、秋には成果がはっきり見えます。"
},
            {
  "when": "これから3年のポイント",
  "text": "2028年は「やり遂げたことを整理して名前をつける年」、2029年は「新しい分野へ一段広げる年」です。2027年に作った成果物ひとつふたつが、3年後の看板になります。"
}
        ],
        "strengths": [
            {
  "t": "計画を分ける力",
  "d": "大きなことを「今日できること」に分けて順番にやり遂げるのが、人より得意です。"
},
            {
  "t": "決断が速く正確",
  "d": "論理と現実を同時に見るので、一度決めると後ろを振り返らず押し進めます。"
},
            {
  "t": "二つのことを交互にやっても集中が保てる",
  "d": "ひとつにしがみつくと疲れるとき、別のことに少し移るとむしろ頭が整理されます。"
}
        ],
        "traps": [
            {
  "when": "夜遅くひとりで考えが長引くとき",
  "t": "考えが次々につながる",
  "d": "昼に先延ばしにした悩みが夜に大きくなって眠りを遅らせるパターンです。考えが始まったら、紙に三つだけ書いて閉じておきましょう。"
},
            {
  "when": "新しいことを同時に二つ以上任されたとき",
  "t": "「これもやらなきゃ」と全部広げる",
  "d": "広げた仕事が三つを超えると、どれも終わりません。新しく始める前に、進行中のものをひとつ先に閉じましょう。"
}
        ],
        "checklist": [
            {
  "t": "新しい仕事は最初の週に全体の一枚絵を描く",
  "d": "任されたことの順番を紙1枚に整理してみましょう。最初の週に描くと、その後がずっと楽になります。"
},
            {
  "t": "悩みは三つに書いて比べる",
  "d": "頭の中の悩みを三行に書き出して長所短所を比べると、答えがすぐ絞れます。"
},
            {
  "t": "集中時間は通知を1時間オフ",
  "d": "机は空けて、メモと水は片側だけに置きましょう。通知を1時間切るだけで没入感が変わります。"
}
        ],
        "next": {
          "key": "heart",
          "line": "頭で答えが見つかっても、心が疲れているとその答えを押し進める力が揺らぎます。"
        }
      },
      "heart": {
        "key": "heart",
        "emoji": "💗",
        "name": "感情線の深掘り",
        "desc": "恋愛・関係パターン・繰り返すすれ違い・相性のいい相手の特長",
        "price": "⭐ 星1個 · ¥150",
        "stars": 1,
        "won": 990,
        "cardNotice": "",
        "notice": "",
        "hook": [
            "こんな方にぴったり — 相手の気持ちは先に察するのに、自分の本音は最後まで我慢してしまう人、一度傷つくとその場面を長く反芻する人。",
            "ひとこと要約：あなたの感情線は「深く読む心」が武器です。傷ついた気持ちを小さく、こまめに言葉にする練習ひとつで、関係がずっと楽になります。"
        ],
        "preview": [
            "感情線が手相の上を長くやわらかくカーブしています。相手の気分を先に読むやさしい人なので、そばに人が長く残ります。",
            "線の先が静かに分かれるところが見えます。平気でないのに平気と言っているうちに、あとで一度に傷ついた気持ちが爆発するパターンがあります。"
        ],
        "flow": [
            {
  "when": "2027 丁未年 上半期",
  "text": "新しいご縁が入るというより、古いご縁があたたかくなる時です。春に久しく連絡していない人へ安否の連絡を1通送ってみましょう。"
},
            {
  "when": "2027 丁未年 下半期",
  "text": "9〜10月に関係の実りが見える流れです。その前に先延ばしにした仲直りや感謝の言葉を先に口にしておくと、秋がぐっと軽くなります。"
},
            {
  "when": "これから3年のポイント",
  "text": "2028年は「自分の気持ちを表す法を身につける年」、2029年は「気楽な人と長く続く関係が結ばれる年」です。急に広げるより、一人二人を深く大切にするほうが合います。"
}
        ],
        "strengths": [
            {
  "t": "相手の心を先に読む",
  "d": "言葉が終わる前に気分を察するので、そばにいる人が安心を感じます。"
},
            {
  "t": "一度決めたご縁を長く守る",
  "d": "人を簡単に手放さないので、長年の友だちがそばに残ります。"
},
            {
  "t": "共感の幅が広い",
  "d": "うれしい日も悲しい日も一緒に感じてあげられるので、人がつらいときに先に頼ってくれます。"
}
        ],
        "traps": [
            {
  "when": "返事が遅い、言葉が少なくなったとき",
  "t": "ひとりで傷ついた気持ちを育てる",
  "d": "相手は大したことないのに、ひとりで想像して傷つきが大きくなるパターンです。先に「今ちょっと傷ついた」と一行だけ送ってみましょう。"
},
            {
  "when": "平気でないのに平気と言った日",
  "t": "あとで一度に爆発する",
  "d": "その日はやり過ごしても、数日後に小さなことで大きく腹が立ちます。その場で小さなお願いひとつに言い換えてみましょう。"
}
        ],
        "checklist": [
            {
  "t": "一日一回、小さなお願いを口に出す",
  "d": "「これ少し手伝って」「一緒に行って」のように、小さなお願いをひとつ言ってみましょう。"
},
            {
  "t": "傷ついた気持ちは事実と心を分けて言う",
  "d": "「昨日連絡がなかったから（事実）ちょっと傷ついた（心）」のように、二文に分けて話します。"
},
            {
  "t": "表現多い人・待ってくれる人と相性がいい",
  "d": "よく表現してやさしい人、自分の沈黙を待ってくれる穏やかな人。ゆっくり積み上がるご縁が長く続きます。"
}
        ],
        "next": {
          "key": "money",
          "line": "心が楽でいてこそ、お金も人も余裕をもって大切にできます。"
        }
      }
    },

    zh: {
      "life": {
        "key": "life",
        "emoji": "🌿",
        "name": "生命線深度",
        "desc": "體力・恢復模式・能量管理日常",
        "price": "⭐ 星星 1 顆 · NT$30",
        "stars": 1,
        "won": 990,
        "cardNotice": "非健康・醫療診斷",
        "notice": "本解讀是依據傳統手相解讀的參考內容，並非醫學診斷・治療・處方。身體不舒服時，請務必諮詢醫療人員。",
        "hook": [
            "最適合這樣的人——行程再滿，只要好好睡一晚就能再站起來的人；連「休息」也要排進行程才安心的人。",
            "一句話總結：你的生命線，武器不是「很能撐」而是「很能恢復」。學會休息的那一刻，能量會加倍回來。"
        ],
        "preview": [
            "生命線從大拇指與食指之間深深有力地延伸出來。天生體力的底子很穩，即使行程忙碌，恢復的速度也很快。",
            "不過線的中段有一處小小的分岔。硬撐之後沒有充分休息又繼續衝，疲勞會跟到下一週的模式。"
        ],
        "flow": [
            {
  "when": "2027 丁未年 上半年",
  "text": "別把春天開始的事拖到夏天，7 月前先安排一次「充電週」。這個時期比起開始新事，先調好身體的節奏更適合你。"
},
            {
  "when": "2027 丁未年 下半年",
  "text": "9～10 月體力的能量會再升上來。一直擱置的健康檢查或開始運動，初秋剛剛好。11 月行程變多前先空出一天，好狀態就能延續到冬天。"
},
            {
  "when": "未來 3 年重點",
  "text": "2028 年是「重新建立生活節奏的一年」，2029 年是「體力變好，再多加新事的一年」。把 2027 年定下的睡眠時間在 3 年裡一直守住，這一件就能帶來最大的差別。"
}
        ],
        "strengths": [
            {
  "t": "恢復速度快",
  "d": "就算累了，一兩天就能再爬起來。你休息的效率比別人好。"
},
            {
  "t": "體力底子很穩",
  "d": "大行程堆在一起也不會垮，有把事情做到最後的韌性。"
},
            {
  "t": "很早就察覺身體訊號",
  "d": "疲勞累積之前身體會先提醒，而你察覺這訊號的直覺相當好。"
}
        ],
        "traps": [
            {
  "when": "大行程結束的隔天",
  "t": "一次補眠補到底",
  "d": "週末整天躺著，星期一反而更沉重的模式。休息日也守住起床時間，恢復會快兩倍。"
},
            {
  "when": "氣氛好、好幾個約重疊時",
  "t": "說著「沒關係」又多接行程",
  "d": "今天撐得過，但整週都會帶著疲勞。新約會就先回「下週再答覆你」，延一天看看吧。"
}
        ],
        "checklist": [
            {
  "t": "早上喝一杯水 + 窗邊伸展 3 分鐘",
  "d": "一睜開眼就喝一杯水，在窗邊把雙臂往上伸直。3 分鐘就夠。"
},
            {
  "t": "午餐後散步 10 分鐘",
  "d": "飯後別馬上坐下，就算在附近也走個 10 分鐘。下午的睡意會明顯減少。"
},
            {
  "t": "大行程的隔天留一格空白",
  "d": "行程很滿的隔天，空出一個約。這一格會守住整個星期。"
}
        ],
        "next": {
          "key": "head",
          "line": "體力底子這麼穩，接下來會好奇這股力量要用在哪裡。"
        }
      },
      "money": {
        "key": "money",
        "emoji": "💰",
        "name": "財運線深度",
        "desc": "錢聚集的模式・消費陷阱・增加收入的時機",
        "price": "⭐ 星星 1 顆 · NT$30",
        "stars": 1,
        "won": 990,
        "cardNotice": "非投資建議・非收益保證",
        "notice": "本解讀是依據傳統手相解讀的參考內容，並非投資建議或保證收益的意見。",
        "hook": [
            "最適合這樣的人——看到帳戶餘額才安心的人；偶爾會想「這個程度可以花吧」而做大筆消費的人。",
            "一句話總結：你的財運線，是靠「小習慣」而不是「一次大爆發」來養錢的結構。從先扣下一筆的那一刻起，數字就會改變。"
        ],
        "preview": [
            "財運線在手心中央偏上是整齊上升的。與其一次瞄準大錢，不如把賺來的慢慢存，才越存越有力氣的結構。",
            "線旁邊有一條細線並行。比起把花剩的錢才存起來，錢一進來就先扣下一部分更適合你。"
        ],
        "flow": [
            {
  "when": "2027 丁未年 上半年",
  "text": "很適合把收入流重新整理好的時機。3～4 月先檢查一次每月固定開銷（訂閱、電信費等），再把發薪或收入進帳當天先存起來的「先儲蓄」比例，比現在稍微調高一點（例如從 10% 調到 15%）。"
},
            {
  "when": "2027 丁未年 下半年",
  "text": "9～10 月容易有新的合作對象或副業提案進來。夏天前先準備好一頁提案，秋天就能馬上派上用場。"
},
            {
  "when": "未來 3 年重點",
  "text": "2028 年是「學會守住存下來的錢的一年」，2029 年是「小收入分成兩路增加的一年」。2027 年內先備好緊急預備金（為突然支出準備的 3 個月生活費），後面就會踏實。"
}
        ],
        "strengths": [
            {
  "t": "抓漏的直覺",
  "d": "把支出明細看過一遍，就能準確找出「這筆可以省掉」的地方。"
},
            {
  "t": "踏實會複利累積",
  "d": "不一次瞄準大錢、慢慢堆疊才是你的體質，時間越久差距越大。"
},
            {
  "t": "分得清該花與該省",
  "d": "不只是省，真正需要的地方會乾脆地花。會留下讓關係變好的支出，只減掉習慣性流出的花費。"
}
        ],
        "traps": [
            {
  "when": "心情低落或疲倦時",
  "t": "小額付款一筆筆流出去",
  "d": "不會一次花大錢，但轉換心情的小額付款一累積，月底就會嚇一跳。付款前只問自己一次：「這是安慰，還是需要？」"
},
            {
  "when": "收入剛進來之後",
  "t": "「這個程度可以花吧」錢包就鬆開",
  "d": "錢進來當天就購物，那個月的儲蓄幾乎都會失敗。發薪日先扣下一筆，購物三天後再看。"
}
        ],
        "checklist": [
            {
  "t": "收入日先扣下「先儲蓄」10～20%",
  "d": "發薪或收入入帳那天，先把要存起來的「先儲蓄」10～20% 自動轉帳到另一個帳戶。看不到就存得住。"
},
            {
  "t": "NT$900 以上消費先放一晚",
  "d": "放進購物車等一天。明天還想要，那時再買也不遲。"
},
            {
  "t": "為 2027 春・秋準備一個新提案",
  "d": "一個小副業或一頁提案，在春天前先寫好。秋天的機會會先來到準備好的人面前。"
}
        ],
        "next": {
          "key": "life",
          "line": "錢進得順，也要體力撐得住才能守到最後。"
        }
      },
      "head": {
        "key": "head",
        "emoji": "🧭",
        "name": "頭腦線深度",
        "desc": "工作・職涯強項・決定風格・專注環境",
        "price": "⭐ 星星 1 顆 · NT$30",
        "stars": 1,
        "won": 990,
        "cardNotice": "",
        "notice": "",
        "hook": [
            "最適合這樣的人——一旦決定就做到底的人；但到了晚上思緒一個接一個，睡得越來越晚的人。",
            "一句話總結：你的頭腦線，武器是「把計畫變成現實的力量」。想法越多，只要養成寫成三行的習慣，答案就會提早到來。"
        ],
        "preview": [
            "頭腦線筆直穿過手心中央，末端稍微往上抬起。同時看見邏輯與可能性的類型，把事情推到底的力量很好。",
            "中段有一個小小的分岔。與其長時間抓著一件事，不如兩件事交替做時，專注反而更活絡的人。"
        ],
        "flow": [
            {
  "when": "2027 丁未年 上半年",
  "text": "很適合學新東西或考取資格。春天投資在學習上，6 月前寫下「今年的一張大圖」吧。"
},
            {
  "when": "2027 丁未年 下半年",
  "text": "初秋（9～10 月）是承接的事開始看見成果的走向。在那之前先把方向收窄成一個，秋天成果就會很清楚。"
},
            {
  "when": "未來 3 年重點",
  "text": "2028 年是「把完成的事整理並命名的一年」，2029 年是「往新領域再拓寬一格的一年」。2027 年做出的一兩件成果，會成為 3 年後的招牌。"
}
        ],
        "strengths": [
            {
  "t": "把計畫拆開的能力",
  "d": "把大事分成「今天能做的」，按順序完成，這點比別人強。"
},
            {
  "t": "決定快又準",
  "d": "同時看邏輯與現實，一旦決定就不回頭地推進。"
},
            {
  "t": "兩件事交替也能保持專注",
  "d": "只黏著一件事會累時，短暫換到另一件事，反而能把腦子整理清楚。"
}
        ],
        "traps": [
            {
  "when": "深夜一個人想得越來越久時",
  "t": "思緒一個接一個",
  "d": "白天擱下的煩惱到晚上變大，拖晚了睡眠的模式。思緒開始時，就在紙上寫下三點再闔上。"
},
            {
  "when": "同時接到兩件以上的新事時",
  "t": "說著「這個也要做」全部攤開",
  "d": "攤開的事超過三件，就沒有一件做得完。開始新的之前，先把進行中的一件收尾。"
}
        ],
        "checklist": [
            {
  "t": "新事在第一週先畫出整張圖",
  "d": "把承接事項的順序整理在一張紙上。第一週就畫好，之後會輕鬆很多。"
},
            {
  "t": "煩惱只寫三件來比較",
  "d": "把腦中的煩惱寫成三行，比較優缺點，答案很快就會收斂。"
},
            {
  "t": "專注時間把通知關一小時",
  "d": "書桌清空，筆記和水只放一側。只關一小時通知，專注感就會不同。"
}
        ],
        "next": {
          "key": "heart",
          "line": "就算頭腦找到答案，心累了，推動這個答案的力量也會動搖。"
        }
      },
      "heart": {
        "key": "heart",
        "emoji": "💗",
        "name": "感情線深度",
        "desc": "戀愛・關係模式・重複的衝突・合得來的對象特質",
        "price": "⭐ 星星 1 顆 · NT$30",
        "stars": 1,
        "won": 990,
        "cardNotice": "",
        "notice": "",
        "hook": [
            "最適合這樣的人——會先察覺別人的心情，卻把自己的心裡話忍到最後的人；一旦受了委屈，會把那個場面反覆想很久的人。",
            "一句話總結：你的感情線，武器是「能深深讀懂的心」。只要練成一個習慣——把委屈說得小一點、多說幾次——關係會輕鬆許多。"
        ],
        "preview": [
            "感情線在手相上方又長又柔和地彎著。會先讀出對方心情的溫柔的人，所以身邊的人會長久留下。",
            "線的末端靜靜地分岔。明明不好卻說「沒事」，之後一次把委屈爆出來的模式。"
        ],
        "flow": [
            {
  "when": "2027 丁未年 上半年",
  "text": "與其說有新緣分進來，不如說是舊緣分再度升溫的時候。春天給好久沒聯絡的人傳一句問候吧。"
},
            {
  "when": "2027 丁未年 下半年",
  "text": "9～10 月是關係看見成果的走向。在那之前先把擱置的和解或感謝說出口，秋天會輕鬆許多。"
},
            {
  "when": "未來 3 年重點",
  "text": "2028 年是「學會表達自己心情的一年」，2029 年是「和自在的人締結長久關係的一年」。比起急著拓寬，深入珍惜一兩個人更適合你。"
}
        ],
        "strengths": [
            {
  "t": "先讀出對方的心",
  "d": "話還沒說完就察覺心情，身邊的人會感到安心。"
},
            {
  "t": "一旦認定就長久守護",
  "d": "不會輕易放開人，所以老朋友會留在身邊。"
},
            {
  "t": "同理心很寬",
  "d": "開心或難過的日子都能一起感受，所以大家辛苦時會先來找你。"
}
        ],
        "traps": [
            {
  "when": "回覆慢了、話變少了的時候",
  "t": "一個人把委屈養大",
  "d": "對方沒什麼大不了，自己卻靠想像讓委屈變大的模式。先傳一句「我剛剛有點難過」吧。"
},
            {
  "when": "明明不好卻說「沒事」的那天",
  "t": "之後一次爆出來",
  "d": "那天就這樣帶過，幾天後卻為小事大發脾氣。當場把它換成一個小小的請求說說看。"
}
        ],
        "checklist": [
            {
  "t": "一天說一次小小的請求",
  "d": "「這個幫我一下」「跟我一起去」——試著說出一個小小的請求。"
},
            {
  "t": "委屈分開說事實與心情",
  "d": "「昨天沒消息（事實）我有點難過（心情）」像這樣分成兩句說。"
},
            {
  "t": "和表達多的人、願意等的人很合",
  "d": "常表達又溫柔的人、願意等你沉默的沉穩的人。慢慢累積的緣分能長久。"
}
        ],
        "next": {
          "key": "money",
          "line": "心自在，才會有餘裕照顧好錢和人也照顧好自己。"
        }
      }
    }
  };
  var DEEP_KEYS = ['life', 'money', 'head', 'heart'];

  /* =========================================================
     Result content (demo samples)
     ========================================================= */
  var RESULT_CONTENT = {
    ko: {
      'palm-left': {
        mode: 'palm', hand: 'left', label: '손금 풀이 · 왼손',
        title: '손끝이 따뜻한, 꾸준히 빛나는 사람',
        keywords: ['다정한 결단력', '회복 탄력', '차곡차곡'],
        score: 84,
        summary: '마음은 깊게, 결정은 가볍게 — 흔들려도 금방 제 균형을 찾는 손이에요.',
        lines: [
          { emoji: '🌿', name: '생명선', sub: '생기·회복력', score: 86, text: '엄지 아래로 길게 뻗은 선이 또렷해요. 체력의 바닥이 단단하고, 지쳐도 회복이 빠른 편이에요. 무리한 일정 뒤에는 하루를 통째로 비워 두면 컨디션이 금세 돌아와요.' },
          { emoji: '🧭', name: '두뇌선', sub: '사고·집중', score: 82, text: '생각의 선이 손바닥 가운데를 곧게 지나가요. 논리와 직감을 함께 쓰는 타입이라 결정이 빠른 편이에요. 밤늦게 생각이 꼬리에 꼬리를 물면, 적어 두고 잠드는 습관이 도움이 돼요.' },
          { emoji: '💗', name: '감정선', sub: '관계·마음', score: 90, text: '손금 위쪽을 부드럽게 휘는 선이 길어요. 상대의 기분을 먼저 읽는 다정한 사람이에요. 다만 괜찮지 않은데도 괜찮다고 말할 때가 있으니, 작은 부탁이라도 먼저 꺼내 보세요.' },
          { emoji: '🪙', name: '재물선', sub: '돈·기회', score: 78, text: '손바닥 가운데 위쪽에 가는 선이 자리 잡고 있어요. 큰돈을 한 번에 노리기보다 꾸준히 쌓을 때 힘이 붙는 구조예요. 새는 지출을 하나만 잠가도 연말에 숫자가 달라져요.' }
        ]
      },
      'palm-right': {
        mode: 'palm', hand: 'right', label: '손금 풀이 · 오른손',
        title: '지금의 나를 밀고 나가는, 단단한 항해자',
        keywords: ['주도적인 힘', '현실 감각', '따뜻한 리더십'],
        score: 86,
        summary: '손에 힘이 실리고 선이 또렷해요 — 지금의 선택이 앞날의 방향을 분명하게 만들어요.',
        lines: [
          { emoji: '🌿', name: '생명선', sub: '생기·회복력', score: 88, text: '생명선이 깊고 길게 뻗어 있어요. 요즘 체력의 흐름이 좋고, 새로운 일정을 받아들일 여유가 있어요. 아침 햇볕 산책을 더하면 그 기운이 한 달 내내 이어져요.' },
          { emoji: '🧭', name: '두뇌선', sub: '사고·집중', score: 85, text: '두뇌선 끝이 살짝 위로 올라가 있어요. 현실적인 계산과 가능성을 같이 보는 감각이 좋아요. 고민이 길어지면 종이에 세 가지만 적어 보세요. 답이 금방 좁혀져요.' },
          { emoji: '💗', name: '감정선', sub: '관계·마음', score: 83, text: '감정선이 잔잔하고 고르게 흘러요. 감정을 크게 드러내지 않지만 속은 누구보다 깊은 사람이에요. 가까운 사람에게는 하루에 한 번, 진심을 말로 꺼내 보세요.' },
          { emoji: '🪙', name: '재물선', sub: '돈·기회', score: 87, text: '재물선이 가지런히 올라와 있어요. 벌어들이는 힘과 지키는 힘이 함께 갖춰진 시기예요. 올해는 적금이나 목돈 계획을 하나 정해 두면 알맞은 열매를 맺어요.' }
        ]
      }
    },
    en: {
      'palm-left': {
        mode: 'palm', hand: 'left', label: 'Palm Reading · Left hand',
        title: 'Warm-hearted, steadily shining',
        keywords: ['Kind resolve', 'Quick recovery', 'Steady growth'],
        score: 84,
        summary: 'A deep heart and a light touch in decisions — you always find your balance again.',
        lines: [
          { emoji: '🌿', name: 'Life Line', sub: 'Vitality · Recovery', score: 86, text: 'A clear line runs long beneath your thumb. Your base energy is solid and you bounce back quickly. After a busy stretch, leave one whole day empty and you will feel like yourself again.' },
          { emoji: '🧭', name: 'Head Line', sub: 'Thought · Focus', score: 82, text: 'Your thought line crosses the center of the palm straight and clean. You pair logic with instinct, so decisions come fast. When late-night thoughts loop, write them down before bed.' },
          { emoji: '💗', name: 'Heart Line', sub: 'Relationships · Feelings', score: 90, text: 'A long, soft curve sweeps across the top of your palm. You read other people’s moods first. Sometimes you say “it’s fine” when it isn’t — try asking for the small things first, too.' },
          { emoji: '🪙', name: 'Wealth Line', sub: 'Money · Opportunity', score: 78, text: 'A fine line sits above the center of your palm. You build strength by saving steadily rather than chasing one big windfall. Plug just one leak in your spending and the year-end numbers will change.' }
        ]
      },
      'palm-right': {
        mode: 'palm', hand: 'right', label: 'Palm Reading · Right hand',
        title: 'A steady navigator of today',
        keywords: ['Quiet drive', 'Grounded sense', 'Warm leadership'],
        score: 86,
        summary: 'Your lines are deep and clear — the choices you make now are drawing the road ahead.',
        lines: [
          { emoji: '🌿', name: 'Life Line', sub: 'Vitality · Recovery', score: 88, text: 'Your life line runs deep and long. Energy flows well lately and you have room for new plans. A short morning walk in the sun keeps that rhythm for the whole month.' },
          { emoji: '🧭', name: 'Head Line', sub: 'Thought · Focus', score: 85, text: 'The end of your head line lifts slightly upward. You read both practical numbers and possibilities well. When a worry drags on, write down just three points — the answer narrows fast.' },
          { emoji: '💗', name: 'Heart Line', sub: 'Relationships · Feelings', score: 83, text: 'Your heart line flows calm and even. You don’t show feelings loudly, yet you feel deeper than most. Tell someone close one honest thing a day, out loud.' },
          { emoji: '🪙', name: 'Wealth Line', sub: 'Money · Opportunity', score: 87, text: 'Your wealth line rises neatly and steadily. This is a season when both earning and keeping are strong. Pick one savings goal this year and it will bear good fruit.' }
        ]
      }
    },

    ja: {
      "palm-left": {
        "mode": "palm",
        "hand": "left",
        "label": "手相鑑定 · 左手",
        "title": "指先があたたかな、こつこつ光る人",
        "keywords": ["やさしい決断力", "回復力", "こつこつ"],
        "score": 84,
        "summary": "心は深く、決断は軽やかに — 揺れてもすぐ自分のバランスを取り戻す手です。",
        "lines": [
            {
  "emoji": "🌿",
  "name": "生命線",
  "sub": "生命力・回復力",
  "score": 86,
  "text": "親指の下へ長く伸びた線がはっきりしています。体力の土台がしっかりしていて、疲れても回復が早いほうです。忙しい予定のあとは一日まるまる空けておくと、すぐに調子が戻ります。"
},
            {
  "emoji": "🧭",
  "name": "頭脳線",
  "sub": "思考・集中",
  "score": 82,
  "text": "考えの線が手のひらの中央をまっすぐ通っています。論理と直感を一緒に使うタイプなので決断が速いほうです。夜遅く考えが連なったら、書き留めてから眠る習慣が助けになります。"
},
            {
  "emoji": "💗",
  "name": "感情線",
  "sub": "人間関係・心",
  "score": 90,
  "text": "手相の上をやわらかくカーブする線が長いです。相手の気分を先に読むやさしい人です。ただ、平気でないのに平気と言うことがあるので、小さなお願いでも先に口に出してみましょう。"
},
            {
  "emoji": "🪙",
  "name": "財運線",
  "sub": "お金・機会",
  "score": 78,
  "text": "手のひらの中央の上に細い線が位置しています。一度に大金を狙うよりこつこつ積むときに力がつく構造です。漏れる出費をひとつだけ栓をするだけで、年末の数字が変わります。"
}
        ]
      },
      "palm-right": {
        "mode": "palm",
        "hand": "right",
        "label": "手相鑑定 · 右手",
        "title": "今の自分を押し進める、しっかりした航海者",
        "keywords": ["主体的な力", "現実感覚", "あたたかなリーダーシップ"],
        "score": 86,
        "summary": "手に力がこもり線がはっきりしています — 今の選択がこれからの方向をはっきりさせます。",
        "lines": [
            {
  "emoji": "🌿",
  "name": "生命線",
  "sub": "生命力・回復力",
  "score": 88,
  "text": "生命線が深く長く伸びています。最近の体力の流れがよく、新しい予定を受け入れる余裕があります。朝の日なたの散歩を足すと、その気が一か月続きます。"
},
            {
  "emoji": "🧭",
  "name": "頭脳線",
  "sub": "思考・集中",
  "score": 85,
  "text": "頭脳線の先が少し上へ上がっています。現実的な計算と可能性を同時に見る感覚がいいです。悩みが長引いたら紙に三つだけ書いてみましょう。答えがすぐ絞れます。"
},
            {
  "emoji": "💗",
  "name": "感情線",
  "sub": "人間関係・心",
  "score": 83,
  "text": "感情線が静かで均等に流れています。感情を大きく表には出しませんが、内側は誰より深い人です。近しい人には一日一回、本音を言葉にして伝えてみましょう。"
},
            {
  "emoji": "🪙",
  "name": "財運線",
  "sub": "お金・機会",
  "score": 87,
  "text": "財運線がきれいに伸びています。稼ぐ力と守る力が揃っている時期です。今年は貯蓄やまとまったお金の計画をひとつ決めておくと、ちょうどいい実りがつきます。"
}
        ]
      }
    },

    zh: {
      "palm-left": {
        "mode": "palm",
        "hand": "left",
        "label": "手相解讀 · 左手",
        "title": "指尖溫暖、踏實發光的人",
        "keywords": ["溫柔的決斷力", "恢復力", "一點一滴"],
        "score": 84,
        "summary": "心很深，決定很輕——即使搖晃也能很快找回自己的平衡的手。",
        "lines": [
            {
  "emoji": "🌿",
  "name": "生命線",
  "sub": "活力・恢復力",
  "score": 86,
  "text": "從大拇指下方長長延伸的線很清楚。體力底子很穩，累了恢復也快。忙碌的行程過後，整天留白一天，狀態就很快回來。"
},
            {
  "emoji": "🧭",
  "name": "頭腦線",
  "sub": "思考・專注",
  "score": 82,
  "text": "思考的線筆直穿過手心中央。邏輯與直覺一起用的類型，決定得比較快。深夜思緒一個接一個時，寫下來再睡的習慣會有幫助。"
},
            {
  "emoji": "💗",
  "name": "感情線",
  "sub": "關係・心",
  "score": 90,
  "text": "在手相上方柔和彎著的線很長。會先讀出對方心情的溫柔的人。不過有時明明不好卻說沒事，即使是小小的請求，也試著先開口。"
},
            {
  "emoji": "🪙",
  "name": "財運線",
  "sub": "錢・機會",
  "score": 78,
  "text": "手心中央偏上有一條細線。與其一次瞄準大錢，慢慢累積時越存越有力氣的結構。只要堵住一個漏財的洞，年底的數字就會不同。"
}
        ]
      },
      "palm-right": {
        "mode": "palm",
        "hand": "right",
        "label": "手相解讀 · 右手",
        "title": "推動現在的我，紮實的航海家",
        "keywords": ["主動的力量", "現實感", "溫暖的領導力"],
        "score": 86,
        "summary": "手上充滿力道、線條清晰——現在的選擇會把前方的方向變得更明確。",
        "lines": [
            {
  "emoji": "🌿",
  "name": "生命線",
  "sub": "活力・恢復力",
  "score": 88,
  "text": "生命線深深長長地延伸著。最近體力的流動很好，有餘裕接受新的行程。再加個早晨曬太陽的散步，這股能量會持續一整個月。"
},
            {
  "emoji": "🧭",
  "name": "頭腦線",
  "sub": "思考・專注",
  "score": 85,
  "text": "頭腦線末端稍微往上升起。同時看實際計算與可能性的感覺很好。煩惱拖長時，在紙上寫下三件事吧。答案很快會收斂。"
},
            {
  "emoji": "💗",
  "name": "感情線",
  "sub": "關係・心",
  "score": 83,
  "text": "感情線靜靜地、均勻地流著。不會大幅顯露情緒，內心卻比任何人都深。對親近的人一天一次，試著把真心說出口。"
},
            {
  "emoji": "🪙",
  "name": "財運線",
  "sub": "錢・機會",
  "score": 87,
  "text": "財運線整齊地往上伸。是賺錢的力量與守錢的力量兼備的時期。今年定下一個儲蓄或整筆金額的計畫，就會結出剛好的果實。"
}
        ]
      }
    }
  };

  function buildResult(kind, lang, source) {
    var base = RESULT_CONTENT[lang][kind];
    var r = JSON.parse(JSON.stringify(base));
    r.kind = kind;
    r.lang = lang;
    r.source = source || 'demo';
    r.date = todayISO();
    r.id = uid();
    r.savedAt = null;
    return r;
  }

  /* =========================================================
     Inline SVG artwork
     ========================================================= */
  function logoSVG() {
    return '<svg viewBox="0 0 64 64" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><linearGradient id="emBg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0B3B36"/><stop offset="1" stop-color="#136F63"/></linearGradient>' +
      '<linearGradient id="emGold" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#FFF3C9"/><stop offset="0.5" stop-color="#F9CF69"/><stop offset="1" stop-color="#DD9A2E"/></linearGradient></defs>' +
      '<rect width="64" height="64" fill="url(#emBg)"/>' +
      '<g fill="url(#emGold)">' +
      '<rect x="18.4" y="16" width="6.5" height="24" rx="3.25" transform="rotate(-4 21.65 40)"/>' +
      '<rect x="25.5" y="11" width="6.7" height="28" rx="3.35" transform="rotate(-1 28.85 39)"/>' +
      '<rect x="32.8" y="14" width="6.7" height="25" rx="3.35" transform="rotate(4 36.15 39)"/>' +
      '<rect x="40.1" y="21" width="5.7" height="19" rx="2.85" transform="rotate(10 42.95 40)"/>' +
      '<rect x="10" y="34" width="7" height="22" rx="3.5" transform="rotate(-46 13.5 45)"/>' +
      '<path d="M19 38 C19 31 25 27 32 27 C39 27 45 31 45 38 L44 49 C43 55 38 58 32 58 C26 58 21 55 20 49 Z"/>' +
      '</g>' +
      '<g fill="none" stroke="#0B3B36" stroke-opacity="0.6" stroke-width="1.5" stroke-linecap="round">' +
      '<path d="M24.5 36.5 C30 33.5 37.5 33.8 42.5 36.5"/><path d="M23.5 41 C29 38 36 38 42 41"/><path d="M26 39 C22.5 43 22.5 48.5 26.5 52.5"/>' +
      '</g>' +
      '<path d="M52 9 C52.6 12.4 53.5 13.3 57 14 C53.5 14.7 52.6 15.6 52 19 C51.4 15.6 50.5 14.7 47 14 C50.5 13.3 51.4 12.4 52 9 Z" fill="#FFE9A8"/>' +
      '</svg>';
  }

  function goldPalmSVG() {
    return '<svg viewBox="0 0 512 512" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><linearGradient id="anGold" x1="0.2" y1="0" x2="0.8" y2="1"><stop offset="0" stop-color="#FFF3C9"/><stop offset="0.45" stop-color="#F9CF69"/><stop offset="1" stop-color="#DD9A2E"/></linearGradient></defs>' +
      '<g fill="url(#anGold)">' +
      '<rect x="145" y="128" width="54" height="182" rx="27" transform="rotate(-4 172 310)"/>' +
      '<rect x="204" y="94" width="56" height="212" rx="28" transform="rotate(-1 232 306)"/>' +
      '<rect x="264.5" y="116" width="56" height="190" rx="28" transform="rotate(4 292.5 306)"/>' +
      '<rect x="325" y="166" width="48" height="150" rx="24" transform="rotate(10 349 316)"/>' +
      '<rect x="86" y="270" width="54" height="168" rx="27" transform="rotate(-46 113 354)"/>' +
      '<path d="M150 292 C150 236 198 208 258 208 C318 208 366 236 366 292 L356 386 C349 436 308 462 258 462 C208 462 167 436 160 386 Z"/>' +
      '</g>' +
      '<g fill="none" stroke="#0B3B36" stroke-opacity="0.55" stroke-width="12" stroke-linecap="round">' +
      '<path d="M196 270 C244 248 300 250 340 270"/><path d="M188 314 C230 292 288 292 334 316"/>' +
      '<path d="M210 300 C180 330 180 382 212 422"/><path d="M262 290 L262 342 M262 318 L284 304"/>' +
      '</g></svg>';
  }

  function sparkleSVG(cls, color) {
    return '<svg class="' + cls + '" viewBox="0 0 24 24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true"><path d="M12 1 C12.9 6.6 14.7 8.4 20.4 9.3 C14.7 10.2 12.9 12 12 17.6 C11.1 12 9.3 10.2 3.6 9.3 C9.3 8.4 11.1 6.6 12 1 Z" fill="' + color + '"/></svg>';
  }

  function palmGuideSVG() {
    var t = T[state.lang].guidePalm;
    function chip(x, y, w, txt) {
      return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="21" rx="10.5" fill="#FFFFFF" fill-opacity="0.95" stroke="rgba(217,119,6,0.5)" stroke-width="1"/>' +
        '<text x="' + (x + w / 2) + '" y="' + (y + 14.6) + '" text-anchor="middle" font-size="10.5" font-weight="700" fill="#7A4708" font-family="Pretendard, Noto Sans CJK KR, sans-serif">' + esc(txt) + '</text>';
    }
    return '<svg viewBox="0 0 300 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><linearGradient id="gPalmFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.82"/><stop offset="1" stop-color="#E4F6F0" stop-opacity="0.55"/></linearGradient></defs>' +
      '<ellipse cx="150" cy="128" rx="128" ry="112" fill="none" stroke="rgba(15,118,110,0.16)" stroke-width="1.5" stroke-dasharray="2 6"/>' +
      '<g fill="url(#gPalmFill)" stroke="rgba(15,118,110,0.45)" stroke-width="2" stroke-dasharray="5 5" stroke-linecap="round">' +
      '<rect x="79" y="36" width="33" height="110" rx="16.5" transform="rotate(-4 95.5 146)"/>' +
      '<rect x="115" y="16" width="34" height="120" rx="17" transform="rotate(-1 132 136)"/>' +
      '<rect x="152" y="26" width="34" height="118" rx="17" transform="rotate(4 169 144)"/>' +
      '<rect x="189" y="54" width="29" height="96" rx="14.5" transform="rotate(10 203.5 150)"/>' +
      '<rect x="52" y="114" width="30" height="98" rx="15" transform="rotate(-46 67 163)"/>' +
      '<path d="M82 148 C82 118 108 104 148 104 C188 104 214 118 214 148 L208 204 C204 226 180 238 148 238 C116 238 92 226 88 204 Z"/>' +
      '</g>' +
      '<g fill="none" stroke="#D97706" stroke-width="3.6" stroke-linecap="round">' +
      '<path d="M112 146 C140 132 186 132 214 144"/>' +
      '<path d="M106 176 C134 160 190 160 218 174"/>' +
      '<path d="M124 166 C104 186 104 210 128 228"/>' +
      '<path d="M160 170 L160 206 M160 188 L176 176"/>' +
      '</g>' +
      '<g fill="none" stroke="rgba(217,119,6,0.55)" stroke-width="1.2" stroke-dasharray="2.5 3" stroke-linecap="round">' +
      '<path d="M64 72 L112 142"/><path d="M64 202 L108 206"/><path d="M236 132 L220 170"/><path d="M236 196 L164 196"/>' +
      '</g>' +
      chip(2, 62, 62, t.heart) +
      chip(2, 192, 62, t.life) +
      chip(236, 122, 62, t.head) +
      chip(236, 186, 62, t.wealth) +
      '</svg>';
  }

  /* =========================================================
     Archive (localStorage, text only)  /* =========================================================
     Archive (localStorage, text only)
     ========================================================= */
  function loadArchive() {
    try {
      var raw = JSON.parse(localStorage.getItem(LS.archive) || '[]');
      return Array.isArray(raw) ? raw : [];
    } catch (e) { return []; }
  }
  function saveArchiveList(list) {
    try { localStorage.setItem(LS.archive, JSON.stringify(list.slice(0, 50))); } catch (e) {}
  }

  /* v29 : 4선 심층 분석 시트 → 보관함 저장 (글자만 저장 · 사진 저장 0 · 현재 언어의 DEEP[lang]에서 다시 만들어 보여 줌) */
  function isDeepArchiveItem(it) { return !!(it && it.type === 'deep' && it.deepKey); }
  function findDeepArchiveItem(key) {
    var list = loadArchive();
    for (var i = 0; i < list.length; i++) {
      if (isDeepArchiveItem(list[i]) && list[i].deepKey === key) return list[i];
    }
    return null;
  }
  function saveDeepToArchive(key) {
    var data = DEEP[state.lang] || DEEP.ko;
    if (key !== 'bundle' && !data[key]) return false;
    if (findDeepArchiveItem(key)) return false;
    var now = Date.now();
    var item = { type: 'deep', id: 'deep-' + key + '-' + uid(), deepKey: key, lang: state.lang, date: todayISO(), savedAt: now };
    var list = loadArchive().filter(function (x) { return !(isDeepArchiveItem(x) && x.deepKey === key); });
    list.unshift(item);
    saveArchiveList(list);
    return true;
  }
  function deepArchiveBadge(key) {
    var t = T[state.lang];
    var d = DEEP[state.lang] || DEEP.ko;
    if (key === 'bundle') return t.deepArcBundle || t.deep.bundleName;
    var names = t.deepArcNames || {};
    var nm = names[key] || (d[key] && d[key].name) || key;
    return (t.deepArcBadge || '{name}').replace('{name}', nm);
  }

  /* =========================================================
     Chrome (header / footer)
     ========================================================= */
  function renderChrome() {
    var t = T[state.lang];
    $('#brandName').textContent = t.sib3;
    var langLabel = $('#langLabel'); if (langLabel) langLabel.textContent = LANG_LABELS[state.lang];
    $$('.lang-option').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-lang') === state.lang); });
    var langTrig = $('#langTrigger'); if (langTrig) { langTrig.setAttribute('aria-label', t.langAria); langTrig.setAttribute('aria-expanded', 'false'); }
    var langMenu = $('#langMenu'); if (langMenu) langMenu.classList.remove('open');
    $('#loginBtn').textContent = t.login;
    var nav = $('.fam-tabs'); if (nav) nav.setAttribute('aria-label', t.switchAria);
    var sheetClose = $('#sheetClose'); if (sheetClose) sheetClose.setAttribute('aria-label', t.close);
    var sib1Lbl = $('#sib1Label'), sib2Lbl = $('#sib2Label');
    if (sib1Lbl) sib1Lbl.textContent = t.sib1;
    if (sib2Lbl) sib2Lbl.textContent = t.sib2;
    syncSisterLinks();
    var bigIco = $('#topBigIco'); if (bigIco) bigIco.textContent = BIG_ICO[state.lang] || '가+';
    var bigLbl = $('#topBigLabel'); if (bigLbl) bigLbl.textContent = t.bigTitle;
    var bigBtn = $('#topBigBtn'); if (bigBtn) bigBtn.setAttribute('aria-label', t.bigAria);
    document.title = t.docTitle;
    document.documentElement.lang = t.htmlLang;
    var md = document.querySelector('meta[name="description"]');
    if (md && t.docDesc) md.setAttribute('content', t.docDesc);
  }

  function renderFooter() {
    var t = T[state.lang];
    /* 3개 앱(사주·타로·손금) 공통 푸터 순서 (2026-12-30):
       면책·사진 안내 → ─── → 개인정보처리방침 · 이용약관 → 문의 help.bbstudio@gmail.com → © 2026 별별손금 (songeum.bbsaju.com)
       (손금은 아직 가이드 페이지가 없어 링크 줄에는 개인정보처리방침 · 이용약관만 둔다) */
    $('#siteFooter').innerHTML =
      '<p class="footer-disclaimer">' + esc(t.footerDisclaimer) + '</p>' +
      '<p class="footer-privacy-note">' + esc(t.footerPrivacyNote) + '</p>' +
      '<div class="footer-main">' +
        '<div class="footer-links">' +
          '<button class="link-btn" type="button" data-sheet="privacy">' + esc(t.footerPrivacy) + '</button>' +
          '<span aria-hidden="true">·</span>' +
          '<button class="link-btn" type="button" data-sheet="terms">' + esc(t.footerTerms) + '</button>' +
        '</div>' +
        '<p class="footer-contact"><a href="mailto:help.bbstudio@gmail.com">' + esc(t.footerContact) + '</a></p>' +
        '<p class="footer-copy">' + esc(t.footerCopy) + '</p>' +
      '</div>';
  }

  /* =========================================================
     HOME
     ========================================================= */
  function renderHome() {
    var t = T[state.lang];
    var n = loadArchive().length;
    $('#view-home').innerHTML =
      '<section class="hero">' +
        '<div class="hero-decor" aria-hidden="true">' + sparkleSVG('s1', '#F7C95C') + sparkleSVG('s2', '#F59E0B') + sparkleSVG('s3', '#34BAA4') + '</div>' +
        '<h1 class="hero-title">' + esc(t.heroTitle1) + '<br><span class="hl">' + esc(t.heroTitle2) + '</span>' + esc(t.heroTitle3) + '</h1>' +
        '<span class="hero-privacy"><span class="lock" aria-hidden="true">🔒</span>' + esc(t.privacyChip) + '</span>' +
      '</section>' +
      '<div class="sec-head"><h2>' + esc(t.menuHead) + '</h2><span>' + esc(t.menuHeadSub) + '</span></div>' +
      '<div class="menu-grid" id="mainGrid">' +
        '<button class="menu-card card-daily" type="button" data-go="daily">' +
          '<span class="m-icon" aria-hidden="true">✨</span>' +
          '<span class="m-title">' + esc(t.dailyTitle) + '</span>' +
          '<span class="m-desc">' + esc(t.dailyDesc) + '</span>' +
          '<span class="m-tags"><span class="tag free">' + esc(t.tagFree) + '</span></span>' +
        '</button>' +
        '<button class="menu-card card-palm" type="button" data-go="palm">' +
          '<span class="m-icon" aria-hidden="true">✋</span>' +
          '<span class="m-title">' + esc(t.palmTitle) + '</span>' +
          '<span class="m-desc">' + esc(t.palmDesc) + '</span>' +
          '<span class="m-tags"><span class="tag star">' + esc(t.tagStar1) + '</span></span>' +
        '</button>' +
        '<button class="menu-card card-compat" type="button" data-go="compat">' +
          '<span class="m-icon" aria-hidden="true">💞</span>' +
          '<span class="m-title">' + esc(t.compatTitle) + '</span>' +
          '<span class="m-desc">' + esc(t.compatDesc) + '</span>' +
          '<span class="m-tags"><span class="tag star">' + esc(t.tagCompat) + '</span></span>' +
        '</button>' +
        '<button class="menu-card card-2027" type="button" data-go="2027">' +
          '<span class="m-icon" aria-hidden="true">' + yearGanji(activeFortuneYear()).emoji + '</span>' +
          '<span class="m-title">' + esc(ganjiText('tileTitle', yearGanji(activeFortuneYear()))).replace(/\n/g, '<br>') + '</span>' +
          '<span class="m-desc">' + ganjiTileDescHtml(yearGanji(activeFortuneYear())) + '</span>' +
          '<span class="m-tags"><span class="tag star">' + esc(t.tagY2027) + '</span></span>' +
        '</button>' +
      '</div>' +
      '<div class="sec-list">' +
        '<button class="sec-card sec-archive" type="button" data-go="archive">' +
          '<span class="s-icon" aria-hidden="true">📚</span>' +
          '<span class="s-copy"><strong>' + esc(t.archiveTitle) + '<span class="s-badge mint">' + esc(String(t.archiveCountFmt || '{n}개').replace('{n}', String(n))) + '</span></strong><small>' + esc(t.archiveHomeSub) + '</small></span>' +
          '<span class="s-arrow" aria-hidden="true">→</span>' +
        '</button>' +
        '<button class="sec-card sec-invite" type="button" data-sheet="invite">' +
          '<span class="s-icon" aria-hidden="true">🎁</span>' +
          '<span class="s-copy"><strong>' + esc(t.inviteTitle) + '<span class="s-badge">' + esc(t.inviteBadge) + '</span></strong><small>' + esc(t.inviteDesc) + '</small></span>' +
          '<span class="s-arrow" aria-hidden="true">→</span>' +
        '</button>' +
      '</div>' +
      dailyNotifyHtml(t.daily, loadDailyNotify()) +
      ((isStandaloneMode() || installAccepted)
        ? ''
        : '<button class="home-install-pill" id="homeInstallBtn" type="button" aria-label="' + esc(t.installBtn) + '">' +
            '<span class="home-install-pill-ico" aria-hidden="true">📲</span>' +
            '<span class="home-install-pill-copy">' +
              '<span class="home-install-pill-title">' + esc(t.installTitle) + '</span>' +
              '<span class="home-install-pill-sub">' + esc(t.installSub) + '</span>' +
            '</span>' +
            '<span class="home-install-pill-go" aria-hidden="true">›</span>' +
          '</button>');
    bindDailyNotify(t.daily);
  }

  function syncTopBigBtn() {
    var topBtn = $('#topBigBtn');
    if (topBtn) {
      topBtn.setAttribute('aria-pressed', state.large ? 'true' : 'false');
      topBtn.setAttribute('aria-label', T[state.lang].bigAria);
    }
  }
  function toggleLargeText() {
    var t = T[state.lang];
    state.large = !state.large;
    try { localStorage.setItem(LS.large, state.large ? '1' : '0'); } catch (e) {}
    document.documentElement.classList.toggle('large-text', state.large);
    syncTopBigBtn();
    var btn = $('#bigTextBtn');
    if (btn) {
      btn.setAttribute('aria-checked', state.large ? 'true' : 'false');
      var st = $('#bigState');
      if (st) st.textContent = state.large ? t.bigOn : t.bigOff;
    }
  }

  /* =========================================================
     CAPTURE (palm)
     ========================================================= */
  function setPhoto(file) {
    clearPhoto();
    state.photo = { url: URL.createObjectURL(file), name: file.name || 'photo', quality: null, src: null, proc: null };
    state.enhance = 'enhance';   /* recommended by default */
    state.issueAck = false;
    renderCapture();
    preparePhoto(state.photo.url);
  }
  function clearPhoto() {
    if (state.photo && state.photo.url) {
      try { URL.revokeObjectURL(state.photo.url); } catch (e) {}
    }
    state.photo = null;
    state.enhance = 'enhance';
    state.issueAck = false;
    /* also wipe the preview element so no photo stays in the DOM */
    var img = document.getElementById('photoImg');
    if (img && img.parentNode) img.parentNode.removeChild(img);
    var cv = document.getElementById('photoCanvas');
    if (cv && cv.parentNode) cv.parentNode.removeChild(cv);
    var chip = document.querySelector('.photo-chip');
    if (chip && chip.parentNode) chip.parentNode.removeChild(chip);
    var pf = document.getElementById('previewFrame');
    if (pf) pf.classList.remove('has-photo');
    var tools = document.getElementById('photoTools');
    if (tools) tools.innerHTML = '';
    var pb = document.getElementById('analyzePhotoBtn');
    if (pb && pb.parentNode) pb.parentNode.removeChild(pb);
    var cb = document.getElementById('clearPhotoBtn');
    if (cb && cb.parentNode) cb.parentNode.removeChild(cb);
  }

  /* =========================================================
     PHOTO QUALITY CHECK & CLARITY ENHANCE (v2)
     Everything below runs on <canvas> inside this browser only.
     No upload, no network: CSP connect-src 'none' stays intact,
     and all buffers die with the object URL in clearPhoto().
     ========================================================= */
  var QUALITY_MAX = 200;     /* small copy used for quality metrics */
  var ENHANCE_MAX = 720;     /* working copy used for the enhance preview */
  var SHARP_SOFT_RATIO = 0.14;
  var SHARP_GOOD_RATIO = 0.55;

  function clamp255(v) { return v < 0 ? 0 : (v > 255 ? 255 : v); }

  function copyToPixels(img, maxSide) {
    var w0 = img.naturalWidth || img.width, h0 = img.naturalHeight || img.height;
    if (!w0 || !h0) return null;
    var s = Math.min(1, maxSide / Math.max(w0, h0));
    var w = Math.max(1, Math.round(w0 * s)), h = Math.max(1, Math.round(h0 * s));
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    return { width: w, height: h, data: ctx.getImageData(0, 0, w, h) };
  }

  function histPercentile(hist, total, ratio) {
    var target = total * ratio, acc = 0;
    for (var v = 0; v < 256; v++) { acc += hist[v]; if (acc >= target) return v; }
    return 255;
  }

  /* 3 traffic-light checks: brightness · sharpness (Laplacian variance, normalised) · contrast/skin tone */
  function analyzePixels(pix) {
    var w = pix.width, h = pix.height, d = pix.data.data, n = w * h;
    var gray = new Float32Array(n);
    var hist = new Uint32Array(256);
    var sum = 0, dark = 0, bright = 0, skin = 0;
    var i, j;
    for (i = 0, j = 0; i < n; i++, j += 4) {
      var r = d[j], g = d[j + 1], b = d[j + 2];
      var y = 0.299 * r + 0.587 * g + 0.114 * b;
      gray[i] = y; sum += y;
      if (y < 45) dark++;
      if (y > 240) bright++;
      var mx = r > g ? (r > b ? r : b) : (g > b ? g : b);
      var mn = r < g ? (r < b ? r : b) : (g < b ? g : b);
      if (r > 60 && g > 30 && b > 15 && r >= g && g >= b - 8 && (r - b) > 12 && (mx - mn) > 10 && r < 250) skin++;
      hist[y < 0 ? 0 : (y > 255 ? 255 : Math.round(y))]++;
    }
    var mean = sum / n;
    var variance = 0;
    for (i = 0; i < n; i++) { var dv = gray[i] - mean; variance += dv * dv; }
    var std = Math.sqrt(variance / n);
    var p5 = histPercentile(hist, n, 0.05), p95 = histPercentile(hist, n, 0.95);
    var spread = p95 - p5;
    var lapSum = 0, lapSq = 0, cnt = 0;
    for (var yy = 1; yy < h - 1; yy++) {
      var row = yy * w;
      for (var xx = 1; xx < w - 1; xx++) {
        var idx = row + xx;
        var lap = 4 * gray[idx] - gray[idx - 1] - gray[idx + 1] - gray[idx - w] - gray[idx + w];
        lapSum += lap; lapSq += lap * lap; cnt++;
      }
    }
    var lapMean = cnt ? lapSum / cnt : 0;
    var lapVar = cnt ? Math.max(0, lapSq / cnt - lapMean * lapMean) : 0;
    var ratio = lapVar / Math.max(std * std, 1);
    var sharpIndex = Math.round(Math.max(0, Math.min(1, ratio)) * 100 * Math.min(1, lapVar / 10));
    var darkRatio = dark / n, brightRatio = bright / n, skinRatio = skin / n;

    var brightness = (mean < 62 || darkRatio > 0.45) ? 'dark' : ((mean > 205 || brightRatio > 0.30) ? 'bright' : 'good');
    var sharpness = (lapVar < 2 || ratio < SHARP_SOFT_RATIO) ? 'blur' : (ratio < SHARP_GOOD_RATIO ? 'soft' : 'good');
    var contrast = (spread < 26 || std < 12 || skinRatio < 0.10) ? 'low' : 'good';

    return {
      brightness: brightness, sharpness: sharpness, contrast: contrast,
      mean: mean, std: std, spread: spread, lapVar: lapVar, ratio: ratio,
      darkRatio: darkRatio, brightRatio: brightRatio, skinRatio: skinRatio,
      metrics: {
        brightPct: Math.round(mean / 2.55),
        sharpIndex: sharpIndex,
        contrastPct: Math.round(spread / 2.55)
      },
      issue: brightness !== 'good' || sharpness !== 'good' || contrast !== 'good'
    };
  }

  /* tone LUT: lift dark shots (gamma) + gentle auto-levels (0.5–99.5%) blended to keep natural skin tone */
  function buildToneLut(hist, n, meanY) {
    var gamma = meanY < 110 ? 0.75 : 1;
    var lo = histPercentile(hist, n, 0.005), hi = histPercentile(hist, n, 0.995);
    var gmap = function (v) { return gamma === 1 ? v : 255 * Math.pow(v / 255, gamma); };
    var loG = gmap(lo), hiG = gmap(hi), rangeG = hiG - loG;
    var stretch = rangeG >= 30;
    var lut = new Float32Array(256);
    for (var v = 0; v < 256; v++) {
      var g = gmap(v);
      if (stretch) {
        var st = clamp255((g - loG) * 255 / rangeG);
        g = clamp255(g + 0.6 * (st - g));
      }
      lut[v] = g;
    }
    return lut;
  }

  /* separable box blur (radius r) on a Float32Array grayscale buffer — used for unsharp mask */
  function boxBlurF(src, w, h, r) {
    var tmp = new Float32Array(w * h);
    var out = new Float32Array(w * h);
    var x, y, k, sum;
    var win = r * 2 + 1;
    for (y = 0; y < h; y++) {
      var row = y * w;
      sum = 0;
      for (k = -r; k <= r; k++) sum += src[row + Math.min(w - 1, Math.max(0, k))];
      for (x = 0; x < w; x++) {
        tmp[row + x] = sum / win;
        sum += src[row + Math.min(w - 1, x + r + 1)] - src[row + Math.max(0, x - r)];
      }
    }
    for (x = 0; x < w; x++) {
      sum = 0;
      for (k = -r; k <= r; k++) sum += tmp[Math.min(h - 1, Math.max(0, k)) * w + x];
      for (y = 0; y < h; y++) {
        out[y * w + x] = sum / win;
        sum += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x];
      }
    }
    return out;
  }

  /* ✨ 선명 보정 — contrast + unsharp mask (3×3 box, radius 2) so palm lines stand out */
  function applyEnhancePixels(src, w, h) {
    var d = src.data, n = w * h, i, j;
    var hist = new Uint32Array(256), sumY = 0;
    for (i = 0, j = 0; i < n; i++, j += 4) {
      var y0 = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
      sumY += y0;
      hist[y0 < 0 ? 0 : (y0 > 255 ? 255 : Math.round(y0))]++;
    }
    var lut = buildToneLut(hist, n, sumY / n);
    var buf = new Float32Array(n * 3);
    var lum = new Float32Array(n);
    for (i = 0, j = 0; i < n; i++, j += 4) {
      var r = d[j], g = d[j + 1], b = d[j + 2];
      var yy = 0.299 * r + 0.587 * g + 0.114 * b;
      var yi = yy < 0 ? 0 : (yy > 255 ? 255 : Math.round(yy));
      var y2 = lut[yi];
      var k = yy > 1 ? y2 / yy : 0;
      buf[i * 3] = clamp255(r * k); buf[i * 3 + 1] = clamp255(g * k); buf[i * 3 + 2] = clamp255(b * k);
      lum[i] = y2;
    }
    var lumS = boxBlurF(lum, w, h, 1);
    var blur = boxBlurF(lumS, w, h, 2);
    var out = new Uint8ClampedArray(n * 4);
    var amount = 1.2;
    for (i = 0; i < n; i++) {
      var detail = amount * (lumS[i] - blur[i]);
      var o = i * 4;
      out[o] = clamp255(buf[i * 3] + detail);
      out[o + 1] = clamp255(buf[i * 3 + 1] + detail);
      out[o + 2] = clamp255(buf[i * 3 + 2] + detail);
      out[o + 3] = 255;
    }
    return out;
  }

  /* 🔍 손금 강조 — grayscale + tone LUT + strong edge emphasis + high contrast */
  function applyEdgePixels(src, w, h) {
    var d = src.data, n = w * h, i, j;
    var hist = new Uint32Array(256), sumY = 0;
    var gray = new Float32Array(n);
    for (i = 0, j = 0; i < n; i++, j += 4) {
      var y0 = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
      gray[i] = y0; sumY += y0;
      hist[y0 < 0 ? 0 : (y0 > 255 ? 255 : Math.round(y0))]++;
    }
    var lut = buildToneLut(hist, n, sumY / n);
    var g2 = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var gi = Math.round(gray[i]);
      g2[i] = lut[gi < 0 ? 0 : (gi > 255 ? 255 : gi)];
    }
    var gS = boxBlurF(g2, w, h, 1);
    var blur = boxBlurF(gS, w, h, 2);
    var out = new Uint8ClampedArray(n * 4);
    var amount = 1.5;
    for (i = 0; i < n; i++) {
      var v = gS[i] + amount * (gS[i] - blur[i]);
      v = clamp255((v - 128) * 1.12 + 128);
      var o = i * 4;
      out[o] = v; out[o + 1] = v; out[o + 2] = v; out[o + 3] = 255;
    }
    return out;
  }

  function getEnhancedCanvas(kind) {
    var p = state.photo;
    if (!p || !p.src) return null;
    if (!p.proc) p.proc = {};
    if (p.proc[kind]) return p.proc[kind];
    var w = p.src.width, h = p.src.height;
    var pixels = kind === 'edge' ? applyEdgePixels(p.src.data, w, h) : applyEnhancePixels(p.src.data, w, h);
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d');
    var id = ctx.createImageData(w, h);
    id.data.set(pixels);
    ctx.putImageData(id, 0, 0);
    p.proc[kind] = cv;
    return cv;
  }

  function syncPreview() {
    var img = document.getElementById('photoImg');
    var cv = document.getElementById('photoCanvas');
    if (!img || !cv || !state.photo) return;
    var kind = state.enhance;
    if (kind === 'original' || !state.photo.src) {
      img.hidden = false; cv.hidden = true; return;
    }
    var srcCv = getEnhancedCanvas(kind);
    if (!srcCv) { img.hidden = false; cv.hidden = true; return; }
    if (cv.width !== srcCv.width) cv.width = srcCv.width;
    if (cv.height !== srcCv.height) cv.height = srcCv.height;
    var ctx = cv.getContext('2d');
    ctx.clearRect(0, 0, cv.width, cv.height);
    ctx.drawImage(srcCv, 0, 0);
    img.hidden = true; cv.hidden = false;
  }

  function preparePhoto(url) {
    var img = new Image();
    img.onload = function () {
      if (!state.photo || state.photo.url !== url) return;
      try {
        var small = copyToPixels(img, QUALITY_MAX);
        if (!small) return;
        var q = analyzePixels(small);
        var src = copyToPixels(img, ENHANCE_MAX);
        if (!state.photo || state.photo.url !== url) return;
        state.photo.quality = q;
        state.photo.width = img.naturalWidth;
        state.photo.height = img.naturalHeight;
        state.photo.src = src;
        state.photo.proc = {};
        renderPhotoTools();
      } catch (e) { /* canvas unavailable — plain preview stays */ }
    };
    img.onerror = function () {
      if (!state.photo || state.photo.url !== url) return;
      toast(T[state.lang].toastNotImage);
    };
    img.src = url;
  }

  function enhNote(t) {
    if (state.enhance === 'original') return t.enhNoteOriginal;
    if (state.enhance === 'edge') return t.enhNoteEdge;
    return t.enhNoteEnhance;
  }

  function qualityTile(key, icon, label, stateText, metric, level) {
    return '<div class="q-tile ' + level + '" data-q="' + key + '" data-level="' + level + '">' +
      '<span class="q-ico" aria-hidden="true">' + icon + '</span>' +
      '<span class="q-label">' + esc(label) + '</span>' +
      '<span class="q-state">' + esc(stateText) + '</span>' +
      '<span class="q-metric">' + esc(metric) + '</span>' +
      '</div>';
  }

  function buildQualityTiles(q, t) {
    var bLevel = q.brightness === 'good' ? 'good' : (q.brightness === 'dark' ? 'bad' : 'warn');
    var bText = q.brightness === 'good' ? t.qBrightGood : (q.brightness === 'dark' ? t.qBrightDark : t.qBrightBright);
    var sLevel = q.sharpness === 'good' ? 'good' : (q.sharpness === 'blur' ? 'bad' : 'warn');
    var sText = q.sharpness === 'good' ? t.qSharpGood : (q.sharpness === 'blur' ? t.qSharpBlur : t.qSharpSoft);
    var cLevel = q.contrast === 'good' ? 'good' : 'warn';
    var cText = q.contrast === 'good' ? t.qContrastGood : t.qContrastLow;
    return qualityTile('brightness', '💡', t.qBright, bText, t.qMetricBright(q.metrics.brightPct), bLevel) +
      qualityTile('sharpness', '🔎', t.qSharp, sText, t.qMetricSharp(q.metrics.sharpIndex), sLevel) +
      qualityTile('contrast', '🎯', t.qContrast, cText, t.qMetricContrast(q.metrics.contrastPct), cLevel);
  }

  function qualityAdvice(q, t) {
    var list = [];
    if (q.brightness === 'dark') list.push(t.qAdviceDarkPalm);
    if (q.brightness === 'bright') list.push(t.qAdviceBright);
    if (q.sharpness === 'blur') list.push(t.qAdviceBlur);
    else if (q.sharpness === 'soft') list.push(t.qAdviceSoft);
    /* the dark-photo advice already carries the natural-light sentence, so no duplicate line */
    if (q.contrast === 'low' && q.brightness !== 'dark') list.push(t.qAdviceContrastPalm);
    return list;
  }

  function enhanceButton(mode, label, small) {
    var on = state.enhance === mode;
    return '<button class="enh-btn' + (on ? ' active' : '') + '" type="button" aria-pressed="' + (on ? 'true' : 'false') + '" data-enh="' + mode + '">' +
      '<span>' + esc(label) + '</span>' + (small ? '<small>' + esc(small) + '</small>' : '') + '</button>';
  }

  function renderPhotoTools() {
    var slot = document.getElementById('photoTools');
    if (!slot) return;
    if (!state.photo) { slot.innerHTML = ''; return; }
    var t = T[state.lang];
    var q = state.photo.quality;
    if (!q) {
      slot.innerHTML = '<div class="quality-panel" id="qualityPanel"><div class="qp-head"><strong>' + esc(t.qHead) + '</strong><span>' + esc(t.qHeadSub) + '</span></div><p class="q-checking">' + esc(t.qChecking) + '</p></div>';
      return;
    }
    var issue = q.brightness !== 'good' || q.sharpness !== 'good' || q.contrast !== 'good';
    var html = '<div class="quality-panel" id="qualityPanel" data-ok="' + (issue ? 'false' : 'true') + '">' +
      '<div class="qp-head"><strong>' + esc(t.qHead) + '</strong><span>' + esc(t.qHeadSub) + '</span></div>' +
      '<div class="q-list">' + buildQualityTiles(q, t) + '</div>';
    if (issue) {
      html += '<div class="q-advice" id="qAdvice"><strong>' + esc(t.qAdviceTitle) + '</strong><ul>' +
        qualityAdvice(q, t).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>';
      if (!state.issueAck) {
        html += '<div class="q-actions row2">' +
          '<button class="btn soft" id="qRetryBtn" type="button">' + esc(t.qRetry) + '</button>' +
          '<button class="btn primary" id="qContinueBtn" type="button">' + esc(t.qContinue) + '</button>' +
          '</div>';
      }
    } else {
      html += '<p class="q-ok" id="qOk">' + esc(t.qAllGood) + '</p>';
    }
    html += '</div>';
    html += '<div class="enhance-block" id="enhanceBlock">' +
      '<div class="enh-head"><strong>' + esc(t.enhLabel) + '</strong><span id="enhNote">' + esc(enhNote(t)) + '</span></div>' +
      '<div class="enhance-bar" id="enhanceBar" role="group" aria-label="' + esc(t.enhAria) + '">' +
        enhanceButton('original', t.enhOriginal, '') +
        enhanceButton('enhance', t.enhEnhance, t.enhRec) +
        enhanceButton('edge', t.enhEdge, '') +
      '</div>' +
    '</div>';
    slot.innerHTML = html;

    $$('#enhanceBar .enh-btn').forEach(function (b) {
      b.addEventListener('click', function () { setEnhanceMode(b.getAttribute('data-enh')); });
    });
    var retry = document.getElementById('qRetryBtn');
    if (retry) retry.addEventListener('click', function () {
      var alb = document.getElementById('albumInput');
      if (alb) alb.click();
    });
    var cont = document.getElementById('qContinueBtn');
    if (cont) cont.addEventListener('click', function () {
      state.issueAck = true;
      setEnhanceMode('enhance');
      /* apply the enhance, show the planned-payment sheet, then go on to the reading */
      openPaySheet(function () { startAnalysis(true); });
    });
    syncPreview();
  }

  function setEnhanceMode(mode) {
    if (mode !== 'original' && mode !== 'enhance' && mode !== 'edge') return;
    state.enhance = mode;
    var t = T[state.lang];
    $$('#enhanceBar .enh-btn').forEach(function (b) {
      var on = b.getAttribute('data-enh') === mode;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var note = document.getElementById('enhNote');
    if (note) note.textContent = enhNote(t);
    syncPreview();
  }

  function successTipsHtml() {
    var t = T[state.lang];
    var tips = t.palmSuccessTips;
    return '<div class="tips-card" id="tipsCard">' +
      '<div class="tc-title">' + esc(t.tipsTitle) + '</div>' +
      '<ul>' + tips.map(function (x, i) {
        return '<li><span class="tc-num" aria-hidden="true">' + (i + 1) + '</span><span class="tc-copy"><strong>' + esc(x.t) + '</strong> <span class="tc-d">' + esc(x.d) + '</span></span></li>';
      }).join('') + '</ul>' +
    '</div>';
  }

  /* =========================================================
     MANUAL PALM-TYPE BACKUP — pick 3 lines when a photo will not work
     ========================================================= */
  function manualPickCount() {
    return (state.manualPicks.life ? 1 : 0) + (state.manualPicks.head ? 1 : 0) + (state.manualPicks.heart ? 1 : 0);
  }

  function findManualOption(t, group, id) {
    var list = (t.manualOptions && t.manualOptions[group]) || [];
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function manualPickerHtml() {
    var t = T[state.lang];
    return t.manualGroups.map(function (g) {
      var picked = state.manualPicks[g.key];
      var opts = (t.manualOptions && t.manualOptions[g.key]) || [];
      return '<div class="mp-group" data-group="' + g.key + '">' +
        '<div class="mp-head"><span aria-hidden="true">' + g.emoji + '</span><strong>' + esc(g.name) + '</strong><small>' + esc(g.sub) + '</small></div>' +
        '<div class="mp-opts" role="radiogroup" aria-label="' + esc(g.name) + '">' +
          opts.map(function (o) {
            var on = picked === o.id;
            return '<button class="mp-opt' + (on ? ' active' : '') + '" type="button" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-mp-group="' + g.key + '" data-mp-id="' + esc(o.id) + '">' + esc(o.label) + '</button>';
          }).join('') +
        '</div>' +
      '</div>';
    }).join('') +
    '<div class="mp-foot">' +
      '<span class="mp-count" id="mpCount">' + esc(t.manualCount(manualPickCount())) + '</span>' +
      '<button class="btn primary" id="manualGoBtn" type="button">' + esc(t.manualBtn) + '</button>' +
    '</div>';
  }

  function renderManualPicker() {
    var box = document.getElementById('manualPicker');
    if (!box) return;
    box.innerHTML = manualPickerHtml();
    var t = T[state.lang];
    $$('#manualPicker .mp-opt').forEach(function (b) {
      b.addEventListener('click', function () {
        var g = b.getAttribute('data-mp-group'), id = b.getAttribute('data-mp-id');
        state.manualPicks[g] = (state.manualPicks[g] === id) ? null : id;
        renderManualPicker();
      });
    });
    var goBtn = document.getElementById('manualGoBtn');
    if (goBtn) goBtn.addEventListener('click', function () {
      if (manualPickCount() === 0) { toast(t.manualNeedPick); return; }
      state.result = buildManualResult(state.hand, state.manualPicks);
      state.lastResult = state.result;
      state.saved = false;
      go('result');
    });
  }

  function manualCardHtml() {
    var t = T[state.lang];
    return '<div class="manual-card" id="manualCard">' +
      '<div class="mc-head"><span class="mc-emoji" aria-hidden="true">🤲</span><div><strong>' + esc(t.manualTitle) + '</strong><small>' + esc(t.manualSub) + '</small></div></div>' +
      '<button class="btn soft mc-toggle" id="manualToggleBtn" type="button" aria-expanded="' + (state.manualOpen ? 'true' : 'false') + '" aria-controls="manualPicker">' + esc(state.manualOpen ? t.manualClose : t.manualOpen) + '</button>' +
      '<div class="manual-picker" id="manualPicker"' + (state.manualOpen ? '' : ' hidden') + '></div>' +
    '</div>';
  }

  function buildManualResult(hand, picks) {
    var lang = state.lang;
    var t = T[lang];
    var kind = hand === 'left' ? 'palm-left' : 'palm-right';
    var r = buildResult(kind, lang, 'manual');
    var keys = ['life', 'head', 'heart'];
    for (var i = 0; i < keys.length; i++) {
      var o = picks[keys[i]] ? findManualOption(t, keys[i], picks[keys[i]]) : null;
      if (!o) continue;
      r.lines[i].score = o.score;
      r.lines[i].text = o.text;
    }
    var sum = 0;
    for (var k = 0; k < r.lines.length; k++) sum += r.lines[k].score;
    r.score = Math.round(sum / r.lines.length);
    r.label = t.manualResultLabel + ' · ' + (hand === 'left' ? t.leftHand : t.rightHand);
    r.summary = t.manualSummary + ' ' + r.summary;
    r.manual = { life: picks.life || null, head: picks.head || null, heart: picks.heart || null };
    return r;
  }

  function manualPickedHtml(r) {
    var t = T[state.lang];
    var L = r.lang || state.lang;
    var keys = ['life', 'head', 'heart'], chips = [];
    for (var i = 0; i < keys.length; i++) {
      var o = r.manual && r.manual[keys[i]] ? findManualOption(T[L], keys[i], r.manual[keys[i]]) : null;
      if (o) chips.push('<span>' + esc(o.label) + '</span>');
    }
    if (!chips.length) return '';
    return '<div class="res-manual" id="resManual"><strong>' + esc(t.manualPickedTitle) + '</strong>' + chips.join('') + '</div>';
  }

  function renderCapture() {
    var t = T[state.lang];
    $('#view-capture').innerHTML =
      '<button class="back-link" type="button" data-go="home">← ' + esc(t.backHome) + '</button>' +
      '<div class="view-head">' +
        '<span class="eyebrow">' + esc(t.palmEyebrow) + '</span>' +
        '<h2 class="view-title">' + esc(t.palmCaptureH) + '</h2>' +
        '<p class="view-sub">' + esc(t.palmCaptureSub) + '</p>' +
      '</div>' +
      '<button class="price-bar" id="priceBar" type="button" aria-label="' + esc(t.priceAria) + '">' +
        '<span class="price-pill">' + esc(t.priceLabel) + '</span>' +
        '<span class="price-note">' + esc(t.priceNote) + '</span>' +
        '<span class="price-arrow" aria-hidden="true">›</span>' +
      '</button>' +
      '<div class="seg" id="handSeg" role="radiogroup" aria-label="' + esc(t.handLabel) + '">' +
        '<button class="seg-btn' + (state.hand === 'left' ? ' active' : '') + '" type="button" role="radio" aria-checked="' + (state.hand === 'left') + '" data-hand="left"><strong>' + esc(t.leftHand) + '</strong><small>' + esc(t.leftHandSub) + '</small></button>' +
        '<button class="seg-btn' + (state.hand === 'right' ? ' active' : '') + '" type="button" role="radio" aria-checked="' + (state.hand === 'right') + '" data-hand="right"><strong>' + esc(t.rightHand) + '</strong><small>' + esc(t.rightHandSub) + '</small></button>' +
      '</div>' +
      '<div class="capture-card">' +
        '<div class="privacy-badge" id="privacyBadge"><span class="pb-lock" aria-hidden="true">🔒</span><span>' + esc(t.privacyBadge) + '</span></div>' +
        '<div class="preview-frame' + (state.photo ? ' has-photo' : '') + '" id="previewFrame">' +
          '<div class="guide-layer">' + palmGuideSVG() + '</div>' +
          (state.photo ? '<img class="photo-img" id="photoImg" src="' + state.photo.url + '" alt="' + esc(t.photoPreviewAlt) + '"><canvas class="photo-img" id="photoCanvas" hidden aria-label="' + esc(t.enhLabel) + '"></canvas><span class="photo-chip">' + esc(t.previewOnlyChip) + '</span>' : '') +
        '</div>' +
        '<div id="photoTools" class="photo-tools"></div>' +
        successTipsHtml() +
        '<div class="cap-btns">' +
          (state.photo ? '<button class="btn primary lg" id="analyzePhotoBtn" type="button">✨ ' + esc(t.analyzeThisPhoto) + '</button>' : '') +
          '<div class="row2">' +
            '<button class="btn soft" id="cameraBtn" type="button">📷 ' + esc(t.takePhoto) + '</button>' +
            '<button class="btn soft" id="albumBtn" type="button">🖼️ ' + esc(t.pickPhoto) + '</button>' +
          '</div>' +
          (state.photo ? '<button class="btn ghost danger" id="clearPhotoBtn" type="button">🗑 ' + esc(t.clearPhoto) + '</button>' : '') +
          '<button class="btn demo" id="demoBtn" type="button"><span>✨ ' + esc(t.demoBtn) + '</span><small>' + esc(t.demoBtnSub) + '</small></button>' +
        '</div>' +
        '<p class="proto-note">' + t.protoNote + '</p>' +
      '</div>' +
      manualCardHtml() +
      '<div class="privacy-strip">🛡️ ' + esc(t.privacyStrip) + '</div>' +
      '<input type="file" id="cameraInput" accept="image/*" capture="environment" hidden>' +
      '<input type="file" id="albumInput" accept="image/*" hidden>';

    bindCapture();
    if (state.photo) renderPhotoTools();
    if (state.manualOpen) renderManualPicker();
  }

  function bindCapture() {
    var view = $('#view-capture');
    if (!view) return;
    var cam = $('#cameraInput'), alb = $('#albumInput');
    var t = T[state.lang];
    var onFile = function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f) return;
      if (f.type && f.type.indexOf('image/') !== 0) { toast(t.toastNotImage); return; }
      setPhoto(f);
    };
    if (cam) cam.addEventListener('change', onFile);
    if (alb) alb.addEventListener('change', onFile);
    var camBtn = $('#cameraBtn'); if (camBtn) camBtn.addEventListener('click', function () { cam.click(); });
    var albBtn = $('#albumBtn'); if (albBtn) albBtn.addEventListener('click', function () { alb.click(); });
    var priceBar = $('#priceBar'); if (priceBar) priceBar.addEventListener('click', function () { openPaySheet(null); });
    var demoBtn = $('#demoBtn'); if (demoBtn) demoBtn.addEventListener('click', function () { openPaySheet(function () { startAnalysis(false); }); });
    var photoBtn = $('#analyzePhotoBtn'); if (photoBtn) photoBtn.addEventListener('click', function () { openPaySheet(function () { startAnalysis(true); }); });
    var clearBtn = $('#clearPhotoBtn'); if (clearBtn) clearBtn.addEventListener('click', function () { clearPhoto(); renderCapture(); });
    $$('#handSeg .seg-btn').forEach(function (b) {
      b.addEventListener('click', function () {
        state.hand = b.getAttribute('data-hand') === 'right' ? 'right' : 'left';
        renderCapture();
      });
    });
    var manualToggle = $('#manualToggleBtn');
    if (manualToggle) manualToggle.addEventListener('click', function () {
      state.manualOpen = !state.manualOpen;
      manualToggle.setAttribute('aria-expanded', state.manualOpen ? 'true' : 'false');
      manualToggle.textContent = state.manualOpen ? t.manualClose : t.manualOpen;
      var picker = document.getElementById('manualPicker');
      if (picker) {
        picker.hidden = !state.manualOpen;
        if (state.manualOpen) renderManualPicker();
        else picker.innerHTML = '';
      }
    });
  }

  function startAnalysis(usePhoto) {
    if (usePhoto && !state.photo) return;
    var t = T[state.lang];
    var isDemo = !usePhoto;
    var overlay = $('#analyzing');
    overlay.innerHTML =
      '<div class="an-card">' +
        '<div class="an-visual">' + goldPalmSVG() + '<span class="an-scan"></span></div>' +
        '<p class="an-title">' + esc(t.anPalmTitle) + '</p>' +
        '<p class="an-sub">' + esc(isDemo ? t.anDemoSub : t.anPhotoSub) + '</p>' +
        '<div class="an-dots" aria-hidden="true"><span></span><span></span><span></span></div>' +
      '</div>';
    overlay.hidden = false;
    overlay.setAttribute('aria-hidden', 'false');
    window.clearTimeout(startAnalysis._timer);
    startAnalysis._timer = window.setTimeout(function () {
      var kind = state.hand === 'left' ? 'palm-left' : 'palm-right';
      var r = buildResult(kind, state.lang, usePhoto ? 'photo' : 'demo');
      state.result = r;
      state.lastResult = r;
      state.saved = false;
      /* privacy promise: the photo disappears the moment analysis is done */
      clearPhoto();
      overlay.hidden = true;
      overlay.setAttribute('aria-hidden', 'true');
      overlay.innerHTML = '';
      go('result');
    }, 1200);
  }

  /* =========================================================
     DAILY VIEW — free ‘오늘의 손금 운세’ (v3)
     ========================================================= */
  var DAILY_TYPES = ['life', 'wealth', 'head', 'heart'];
  function loadDailyType() {
    var v = '';
    try { v = localStorage.getItem(LS.type) || ''; } catch (e) {}
    return DAILY_TYPES.indexOf(v) !== -1 ? v : DAILY_TYPES[0];
  }
  function saveDailyType(id) { try { localStorage.setItem(LS.type, id); } catch (e) {} }
  function dailyTypeLine(d, typeId, kwWord) {
    var tpl = (d.typeLines && d.typeLines[typeId]) || d.typeLines.life;
    return String(tpl).replace(/\{kw\}/g, kwWord);
  }
  function dailyTypeHtml(d, cur, kwWord) {
    var chips = d.types.map(function (ty) {
      var on = ty.id === cur;
      return '<button class="dt-chip' + (on ? ' is-on' : '') + '" type="button" role="radio" aria-checked="' + (on ? 'true' : 'false') + '" data-daily-type="' + ty.id + '">' +
        '<span class="dt-emoji" aria-hidden="true">' + ty.emoji + '</span>' +
        '<strong class="dt-name">' + esc(ty.name) + '</strong>' +
        '<small class="dt-desc">' + esc(ty.desc) + '</small>' +
      '</button>';
    }).join('');
    return '<section class="daily-type" id="dailyTypeBox" aria-labelledby="dailyTypeHead">' +
      '<div class="dt-head">' +
        '<h3 id="dailyTypeHead"><span class="dt-ico" aria-hidden="true">🖐️</span>' + esc(d.typeHead) + '</h3>' +
        '<p class="dt-sub">' + esc(d.typeSub) + '</p>' +
      '</div>' +
      '<div class="dt-chips" role="radiogroup" aria-label="' + esc(d.typeHead) + '">' + chips + '</div>' +
      '<p class="dt-line" id="dcTypeLine"><span class="dt-line-tag">' + esc(d.typeLineLabel) + '</span> ' + esc(dailyTypeLine(d, cur, kwWord)) + '</p>' +
    '</section>';
  }
  /* =========================================================
     v20 : 7대 행성 언덕 손바닥 다이어그램 (#daily · 📜 수상학 근거)
     index 0..6 = 일요일..토요일 — DAILY.*.mounts · weekdays 순서와 동일
     오른손 손바닥(엄지 왼쪽) 기준 · 인라인 SVG(외부 자산 0 · CSP 안전)
     ========================================================= */
  /* v22 : 촬영 가이드(palmGuideSVG)와 같은 점선 손바닥 그림 위에 7언덕 마커를 얹음.
     손 모양·4대 선은 palmGuideSVG를 translate(-5 22) scale(1.25)로 옮긴 좌표계(360×360) 기준. */
  var PALM_MAP = [
    /* 0 태양구 Sun — 약지 바로 아래 */            { x: 220, y: 173, lx: 214, ly: 215, px: 312, py: 57, side: 'r' },
    /* 1 월구 Moon — 새끼손가락 아래 바깥쪽 */     { x: 214, y: 279, lx: 209, ly: 306, px: 312, py: 319, side: 'r' },
    /* 2 화성구 Mars — 손바닥 안쪽 두뇌선 주변 */  { x: 172, y: 267, lx: 170, ly: 293, px: 46, py: 315, side: 'l' },
    /* 3 수성구 Mercury — 새끼손가락 바로 아래 */  { x: 244, y: 223, lx: 234, ly: 255, px: 312, py: 265, side: 'r' },
    /* 4 목성구 Jupiter — 검지 바로 아래 */        { x: 137, y: 185, lx: 134, ly: 215, px: 48, py: 127, side: 'l' },
    /* 5 금성구 Venus — 엄지 아래 도톰한 부분 */   { x: 118, y: 259, lx: 121, ly: 233, px: 46, py: 297, side: 'l' },
    /* 6 토성구 Saturn — 중지 바로 아래 */         { x: 177, y: 172, lx: 178, ly: 211, px: 177, py: 23, side: 't' }
  ];
  var PM_STAR = 'M0 -5 C0.85 -1.5 1.5 -0.85 5 0 C1.5 0.85 0.85 1.5 0 5 C-0.85 1.5 -1.5 0.85 -5 0 C-1.5 -0.85 -0.85 -1.5 0 -5 Z';
  function pmTextW(str, size) {
    var w = 0;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      if (c === 32) w += size * 0.3;
      else if (c > 0x2E7F) w += size;
      else w += size * 0.6;
    }
    return w;
  }
  function pmMountAria(d, i, isToday) {
    var m = (d.mounts || [])[i] || {};
    var wd = (d.weekdays || [])[i] || {};
    return (m.name || '') + ' · ' + (wd.day || '') + (isToday ? ' · ' + (d.mapToday || '') : '');
  }
  function pmInfoHtml(d, idx, todayIdx) {
    var m = (d.mounts || [])[idx] || {};
    var wd = (d.weekdays || [])[idx] || {};
    var isToday = idx === todayIdx;
    return (isToday ? '<span class="pm-info-today">' + esc(d.mapToday || '') + '</span>' : '') +
      '<strong class="pm-info-name">' + esc(m.name || '') + '</strong>' +
      '<span class="pm-info-sep" aria-hidden="true">·</span>' +
      '<span class="pm-info-day">' + esc(wd.day || '') + '</span>' +
      '<span class="pm-info-sep" aria-hidden="true">·</span>' +
      '<span class="pm-info-where">' + esc(m.where || '') + '</span>' +
      '<span class="pm-info-sep" aria-hidden="true">·</span>' +
      '<span class="pm-info-meaning">' + esc(m.meaning || '') + '</span>';
  }
  function palmMountMapSVG(d, sel, todayIdx) {
    var shorts = d.mountShort || [];
    var pills = d.pillLabels || shorts;
    var mounts = d.mounts || [];
    var PILL_FS = 11.5;
    var nodes = '', acts = '', ok = '';
    for (var i = 0; i < 7; i++) {
      var g = PALM_MAP[i];
      var m = mounts[i] || {};
      var shortName = esc(shorts[i] || m.name || '');
      var isToday = i === todayIdx;
      var isSel = i === sel;
      var aria = esc(pmMountAria(d, i, isToday));
      nodes +=
        '<g class="pm-node' + (isToday ? ' is-today' : '') + (isSel ? ' is-sel' : '') + '" data-pm-mount="' + i + '" data-pm-day="' + i + '" role="button" tabindex="0" aria-pressed="' + (isSel ? 'true' : 'false') + '" aria-label="' + aria + '">' +
          '<circle class="pm-hit" cx="' + g.x + '" cy="' + g.y + '" r="17"/>' +
          '<circle class="pm-tzone" cx="' + g.x + '" cy="' + g.y + '" r="20"/>' +
          '<circle class="pm-zone" cx="' + g.x + '" cy="' + g.y + '" r="14"/>' +
          '<circle class="pm-todayring" cx="' + g.x + '" cy="' + g.y + '" r="11.5"/>' +
          '<circle class="pm-dot" cx="' + g.x + '" cy="' + g.y + '" r="6.2"/>' +
          '<circle class="pm-dotcore" cx="' + (g.x - 1.6) + '" cy="' + (g.y - 1.9) + '" r="2"/>' +
          '<text class="pm-lab" x="' + g.lx + '" y="' + g.ly + '" text-anchor="middle">' + shortName + '</text>' +
          (isToday ? '<path class="pm-star" d="' + PM_STAR + '" transform="translate(' + (g.x + 13) + ',' + (g.y - 12) + ') scale(0.95)"/>' : '') +
        '</g>';

      /* 선택된 언덕 전용 레이어 — 황금빛 후광 · 굵은 점 · 선명한 라벨 알약 */
      var ptext = pills[i] || shorts[i] || m.name || '';
      var tw = pmTextW(ptext, PILL_FS);
      var starW = isToday ? 11 : 0;
      var w = 11 + starW + tw + 11;
      var rx, py = g.py;
      if (g.side === 'l') rx = 4;
      else if (g.side === 'r') rx = 356 - w;
      else rx = g.px - w / 2;
      var sx, sy;
      if (g.side === 'l') { sx = rx + w + 2; sy = py; }
      else if (g.side === 'r') { sx = rx - 2; sy = py; }
      else { sx = rx + w / 2; sy = py + 13; }
      var ddx = g.x - sx, ddy = g.y - sy, dl = Math.sqrt(ddx * ddx + ddy * ddy) || 1;
      var ex = g.x - ddx / dl * 18, ey = g.y - ddy / dl * 18;
      acts +=
        '<g class="pm-act" data-pm-mount="' + i + '" data-pm-active="' + i + '" aria-hidden="true">' +
          '<circle class="pm-halo" cx="' + g.x + '" cy="' + g.y + '" r="23" fill="url(#pmHalo)"/>' +
          '<circle class="pm-ring" cx="' + g.x + '" cy="' + g.y + '" r="16"/>' +
          '<circle class="pm-dot-on" cx="' + g.x + '" cy="' + g.y + '" r="8.4" fill="url(#pmDotOn)"/>' +
          '<circle class="pm-dot-oncore" cx="' + (g.x - 2.2) + '" cy="' + (g.y - 2.6) + '" r="2.5"/>' +
          '<path class="pm-lead" d="M' + sx.toFixed(1) + ' ' + sy.toFixed(1) + ' L' + ex.toFixed(1) + ' ' + ey.toFixed(1) + '"/>' +
          '<g class="pm-pillwrap" data-pm-mount="' + i + '" transform="translate(' + rx.toFixed(1) + ',' + (py - 12).toFixed(1) + ')">' +
            '<rect class="pm-pillbg" x="0" y="0" width="' + w.toFixed(1) + '" height="24" rx="12"/>' +
            (isToday ? '<path class="pm-pstar" d="' + PM_STAR + '" transform="translate(16,12) scale(0.95)"/>' : '') +
            '<text class="pm-pilltext" x="' + (11 + starW).toFixed(1) + '" y="15.9">' + esc(ptext) + '</text>' +
          '</g>' +
        '</g>';
    }
    return '<svg class="pm-svg" id="palmMapSvg" viewBox="0 0 360 360" xmlns="http://www.w3.org/2000/svg" role="group" aria-label="' + esc(d.mapAria || '') + '" data-sel="' + sel + '" data-today="' + todayIdx + '">' +
      '<defs>' +
        '<linearGradient id="pmHand" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#E4F6F0"/></linearGradient>' +
        '<radialGradient id="pmHalo" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#FFC65C" stop-opacity="0.92"/><stop offset="0.52" stop-color="#F9C55A" stop-opacity="0.46"/><stop offset="1" stop-color="#FFD580" stop-opacity="0"/></radialGradient>' +
        '<linearGradient id="pmPill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFF9E8"/><stop offset="1" stop-color="#FFE0A0"/></linearGradient>' +
        '<radialGradient id="pmDotOn" cx="0.36" cy="0.3" r="0.75"><stop offset="0" stop-color="#FFE08A"/><stop offset="0.55" stop-color="#F7B23B"/><stop offset="1" stop-color="#DD8A12"/></radialGradient>' +
      '</defs>' +
      /* v22 : 촬영 가이드(palmGuideSVG)와 같은 점선 손바닥 — 같은 손 모양·점선 테두리·바깥 점선 타원·4대 호박색 선 */
      '<g class="pm-handwrap" aria-hidden="true">' +
        '<g class="pm-handg" transform="translate(-5 22) scale(1.25)">' +
          '<ellipse class="pm-haloel" cx="150" cy="128" rx="128" ry="112"/>' +
          '<g class="pm-outline">' +
            '<rect class="pm-finger" x="79" y="36" width="33" height="110" rx="16.5" transform="rotate(-4 95.5 146)"/>' +
            '<rect class="pm-finger" x="115" y="16" width="34" height="120" rx="17" transform="rotate(-1 132 136)"/>' +
            '<rect class="pm-finger" x="152" y="26" width="34" height="118" rx="17" transform="rotate(4 169 144)"/>' +
            '<rect class="pm-finger" x="189" y="54" width="29" height="96" rx="14.5" transform="rotate(10 203.5 150)"/>' +
            '<rect class="pm-finger" x="52" y="114" width="30" height="98" rx="15" transform="rotate(-46 67 163)"/>' +
            '<path class="pm-palm" d="M82 148 C82 118 108 104 148 104 C188 104 214 118 214 148 L208 204 C204 226 180 238 148 238 C116 238 92 226 88 204 Z"/>' +
          '</g>' +
        '</g>' +
        '<g class="pm-lines" transform="translate(-5 22) scale(1.25)" stroke-width="2.4" stroke-opacity="0.6">' +
          '<path class="pm-eline heart" d="M112 146 C140 132 186 132 214 144"/>' +
          '<path class="pm-eline head" d="M106 176 C134 160 190 160 218 174"/>' +
          '<path class="pm-eline life" d="M124 166 C104 186 104 210 128 228"/>' +
          '<path class="pm-eline wealth" d="M160 170 L160 206 M160 188 L176 176"/>' +
        '</g>' +
      '</g>' +
      '<g class="pm-nodes">' + nodes + '</g>' +
      '<g class="pm-actives">' + acts + '</g>' +
    '</svg>';
  }
  function dailyMountMapHtml(d, f) {
    var today = f.weekday;
    var sel = state.dailyMountSel;
    if (sel === null || sel === undefined || sel < 0 || sel > 6) sel = today;
    var mounts = d.mounts || [];
    var chips = d.dayShort || [];
    var pills = chips.map(function (ch, i) {
      var m = mounts[i] || {};
      var isToday = i === today;
      var isSel = i === sel;
      return '<button type="button" class="pm-pill' + (isToday ? ' is-today' : '') + (isSel ? ' is-sel' : '') + '" data-pm-mount="' + i + '" aria-pressed="' + (isSel ? 'true' : 'false') + '" aria-label="' + esc(pmMountAria(d, i, isToday)) + '">' +
        '<span class="pm-chip" aria-hidden="true">' + esc(ch || '') + '</span>' +
        '<span class="pm-pname">' + esc(m.name || '') + '</span>' +
        (isToday ? '<svg class="pm-pstar" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1 C12.9 6.6 14.7 8.4 20.4 9.3 C14.7 10.2 12.9 12 12 17.6 C11.1 12 9.3 10.2 3.6 9.3 C9.3 8.4 11.1 6.6 12 1 Z"/></svg>' : '') +
      '</button>';
    }).join('');
    return '<div class="pm-figure" id="palmMountMap">' +
      '<p class="pm-hint">' + esc(d.mapHint || '') + '</p>' +
      palmMountMapSVG(d, sel, today) +
      '<div class="pm-legend" id="pmLegend" role="group" aria-label="' + esc(d.mapAria || '') + '">' + pills + '</div>' +
      '<p class="pm-info" id="pmInfo" aria-live="polite">' + pmInfoHtml(d, sel, today) + '</p>' +
    '</div>';
  }
  function bindPalmMap(d, f) {
    var today = f.weekday;
    var root = document.getElementById('palmMountMap');
    if (!root) return;
    var svg = document.getElementById('palmMapSvg');
    function apply(idx) {
      if (isNaN(idx) || idx < 0 || idx > 6) return;
      state.dailyMountSel = idx;
      if (svg) svg.setAttribute('data-sel', String(idx));
      $$('#palmMountMap .pm-node').forEach(function (n) {
        var on = parseInt(n.getAttribute('data-pm-mount'), 10) === idx;
        n.classList.toggle('is-sel', on);
        n.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      $$('#pmLegend .pm-pill').forEach(function (b) {
        var on = parseInt(b.getAttribute('data-pm-mount'), 10) === idx;
        b.classList.toggle('is-sel', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      var info = document.getElementById('pmInfo');
      if (info) info.innerHTML = pmInfoHtml(d, idx, today);
    }
    root.addEventListener('click', function (e) {
      var tgt = e.target && e.target.closest ? e.target.closest('[data-pm-mount]') : null;
      if (!tgt || !root.contains(tgt)) return;
      apply(parseInt(tgt.getAttribute('data-pm-mount'), 10));
    });
    root.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
      var tgt = e.target && e.target.closest ? e.target.closest('.pm-node[data-pm-mount]') : null;
      if (!tgt) return;
      e.preventDefault();
      apply(parseInt(tgt.getAttribute('data-pm-mount'), 10));
    });
  }
  function dailyEvidenceHtml(d, f) {
    return '<section class="daily-evidence" id="dailyEvidence" aria-labelledby="dailyEvidenceTitle">' +
      '<div class="de-head"><span class="de-ico" aria-hidden="true">📜</span><h3 id="dailyEvidenceTitle">' + esc(d.evidenceTitle) + '</h3></div>' +
      '<p>' + esc(d.evidenceText) + '</p>' +
      (f ? dailyMountMapHtml(d, f) : '') +
    '</section>';
  }
  function bindDailyType(d, f) {
    var box = document.getElementById('dailyTypeBox');
    if (!box) return;
    var chips = $$('#dailyTypeBox .dt-chip');
    chips.forEach(function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-daily-type');
        saveDailyType(id);
        chips.forEach(function (x) {
          var on = x === b;
          x.classList.toggle('is-on', on);
          x.setAttribute('aria-checked', on ? 'true' : 'false');
        });
        var line = document.getElementById('dcTypeLine');
        if (line) line.innerHTML = '<span class="dt-line-tag">' + esc(d.typeLineLabel) + '</span> ' + esc(dailyTypeLine(d, id, f.kw.word));
        toast(d.typeToast);
      });
    });
  }
  function renderDaily() {
    var t = T[state.lang];
    var d = t.daily;
    var f = dailyFortuneFor(todayISO());
    var dateLabel = formatDailyDate(f.date);
    var m = f.mount;
    var ctaLead = String(d.ctaLead || '').replace('{mount}', m.name);
    var weekdayLabel = f.weekdayDay + ' · ' + f.weekdayPlanet;
    var moInfo = f.monthInfo || { label: '', emoji: '', line: '' };
    state.dailyMountSel = f.weekday; /* 기본 선택 = 오늘 요일의 행성 언덕 */
    $('#view-daily').innerHTML =
      '<button class="back-link" type="button" data-go="home">← ' + esc(t.backHome) + '</button>' +
      '<div class="view-head">' +
        '<span class="eyebrow">' + esc(d.eyebrow) + '</span>' +
        '<h2 class="view-title">' + esc(d.title) + '</h2>' +
        '<p class="view-sub">' + esc(d.sub) + '</p>' +
      '</div>' +
      '<article class="daily-card" id="dailyCard" data-date="' + esc(f.date) + '" data-weekday="' + f.weekday + '" data-mount="' + esc(m.name) + '" data-week="' + f.weekIndex + '" data-month="' + (f.month + 1) + '">' +
        '<div class="dc-top"><span class="dc-date" id="dcDate">' + esc(dateLabel) + '</span><span class="tag free">' + esc(d.free) + '</span></div>' +
        '<div class="dc-mount" id="dcMount">' +
          '<span class="dc-mount-emoji" aria-hidden="true">' + m.emoji + '</span>' +
          '<div class="dc-mount-body">' +
            '<span class="dc-weekday" id="dcWeekday">' + esc(weekdayLabel) + '</span>' +
            '<strong class="dc-mount-name" id="dcMountName">' + esc(m.name) + '</strong>' +
            '<span class="dc-mount-where" id="dcMountWhere">📍 ' + esc(m.where) + '</span>' +
            '<span class="dc-mount-meaning" id="dcMountMeaning">' + esc(m.meaning) + '</span>' +
          '</div>' +
        '</div>' +
        '<div class="dc-cycle-row"><span class="dc-cycle" id="dcCycle">🔁 ' + esc(moInfo.label) + ' · ' + esc(d.cycleTag) + '</span></div>' +
        '<div class="dc-keyword">' +
          '<span class="dc-emoji" aria-hidden="true">' + f.kw.emoji + '</span>' +
          '<div><small>' + esc(d.kwLabel) + '</small><strong id="dcKeyword">' + esc(f.kw.word) + '</strong></div>' +
        '</div>' +
        '<p class="dc-line" id="dcLine">' + esc(f.kw.line) + '</p>' +
        '<p class="dc-season" id="dcSeason"><span class="dc-season-tag"><span class="dc-season-emoji" aria-hidden="true">' + moInfo.emoji + '</span>' + esc(moInfo.label) + '</span> ' + esc(moInfo.line) + '</p>' +
        '<div class="dc-rows">' +
          '<div class="dc-row action" id="dcAction"><span class="dc-ico" aria-hidden="true">👆</span><div><small>' + esc(d.mountRoutineLabel) + '</small><strong>' + esc(f.action) + '</strong></div></div>' +
          '<div class="dc-row caution" id="dcCaution"><span class="dc-ico" aria-hidden="true">🌤️</span><div><small>' + esc(d.cautionLabel) + '</small><strong>' + esc(f.caution) + '</strong></div></div>' +
          '<div class="dc-row color" id="dcColor"><span class="dc-ico" aria-hidden="true">🎨</span><div><small>' + esc(d.colorLabel) + '</small><strong><span class="dc-swatch" id="dcSwatch" style="background:' + esc(f.color.hex) + '"></span><span id="dcColorName">' + esc(f.color.name) + '</span></strong></div></div>' +
        '</div>' +
        '<div class="dc-cta">' +
          '<p>' + esc(ctaLead) + '</p>' +
          '<a class="btn primary" href="#palm" id="dailyPalmBtn">' + esc(d.ctaBtn) + '</a>' +
        '</div>' +
      '</article>' +
      dailyEvidenceHtml(d, f);
      /* v22 : `✋ 내 손금 유형` 카드 삭제 — #daily는 `📜 수상학 근거` 카드로 끝남 */
      /* v23 : #daily 안 disclaimer 제거 — 전역 푸터(footerDisclaimer)에만 1회 표시 (4개 국어 중복 해소) */
    bindPalmMap(d, f);
  }

  /* 매일 아침 손금 운세 알림 — localStorage(bbsongeum_daily_notify)에만 저장, 외부 요청 없음 */
  function loadDailyNotify() {
    var out = { on: false, time: NOTIFY_DEFAULT_TIME };
    try {
      var raw = localStorage.getItem(LS.notify);
      if (raw) {
        var o = JSON.parse(raw);
        if (o && typeof o === 'object') {
          out.on = !!o.on;
          if (typeof o.time === 'string' && NOTIFY_TIMES.indexOf(o.time) !== -1) out.time = o.time;
        }
      }
    } catch (e) {}
    return out;
  }
  function saveDailyNotify(v) {
    try { localStorage.setItem(LS.notify, JSON.stringify({ on: !!v.on, time: v.time })); } catch (e) {}
  }
  function notifyTimeLabel(tm, lang) {
    var d = (T[lang || state.lang] || T.ko).daily;
    var map = d && d.notify && d.notify.hours;
    return (map && map[tm]) ? map[tm] : tm;
  }
  function notifySubText(n, cur) {
    var tpl = cur.on ? n.subOn : n.subOff;
    return String(tpl || '').replace('{time}', notifyTimeLabel(cur.time));
  }
  function dailyNotifyHtml(d, ntf) {
    var n = d.notify;
    var opts = NOTIFY_TIMES.map(function (tm) {
      return '<option value="' + tm + '"' + (tm === ntf.time ? ' selected' : '') + '>' + esc(notifyTimeLabel(tm)) + '</option>';
    }).join('');
    return '<section class="daily-notify' + (ntf.on ? ' is-on' : '') + '" id="dailyNotifyCard" data-notify-on="' + (ntf.on ? '1' : '0') + '" aria-labelledby="dailyNotifyTitle">' +
      '<div class="dn-head">' +
        '<span class="dn-ico" aria-hidden="true">🔔</span>' +
        '<div class="dn-copy">' +
          '<div class="dn-title-row">' +
            '<strong class="dn-title" id="dailyNotifyTitle">' + esc(n.title) + '</strong>' +
            '<span class="dn-pill" id="dailyNotifyPill">' + esc(ntf.on ? n.stateOn : n.stateOff) + '</span>' +
          '</div>' +
          '<p class="dn-sub" id="dailyNotifySub">' + esc(notifySubText(n, ntf)) + '</p>' +
        '</div>' +
        '<button class="dn-switch" id="dailyNotifySwitch" type="button" role="switch" aria-checked="' + (ntf.on ? 'true' : 'false') + '" aria-label="' + esc(n.switchAria) + '"><span class="dn-knob"></span></button>' +
      '</div>' +
      '<div class="dn-time-row">' +
        '<label class="dn-time-label" for="dailyNotifyTime"><span class="dn-time-ico" aria-hidden="true">⏰</span><span>' + esc(n.timeLabel) + '</span></label>' +
        '<select class="dn-time" id="dailyNotifyTime">' + opts + '</select>' +
      '</div>' +
    '</section>';
  }
  function bindDailyNotify(d) {
    var n = d.notify;
    var card = document.getElementById('dailyNotifyCard');
    var sw = document.getElementById('dailyNotifySwitch');
    var sel = document.getElementById('dailyNotifyTime');
    function paint(cur) {
      if (!card || !sw) return;
      card.classList.toggle('is-on', cur.on);
      card.setAttribute('data-notify-on', cur.on ? '1' : '0');
      sw.setAttribute('aria-checked', cur.on ? 'true' : 'false');
      var pill = document.getElementById('dailyNotifyPill');
      if (pill) pill.textContent = cur.on ? n.stateOn : n.stateOff;
      var subEl = document.getElementById('dailyNotifySub');
      if (subEl) subEl.textContent = notifySubText(n, cur);
      if (sel && sel.value !== cur.time) sel.value = cur.time;
    }
    if (sw) sw.addEventListener('click', function () {
      var cur = loadDailyNotify();
      cur.on = !cur.on;
      if (sel && NOTIFY_TIMES.indexOf(sel.value) !== -1) cur.time = sel.value;
      saveDailyNotify(cur);
      paint(cur);
      toast(cur.on ? n.toastOn : n.toastOff);
    });
    if (sel) sel.addEventListener('change', function () {
      var cur = loadDailyNotify();
      if (NOTIFY_TIMES.indexOf(sel.value) !== -1) cur.time = sel.value;
      saveDailyNotify(cur);
      paint(cur);
      toast(n.toastTime.replace('{time}', notifyTimeLabel(cur.time)));
    });
  }

  /* =========================================================
     PAID-READING PREVIEW SHEET (planned payment · draft) + DEEP ANALYSIS UPSELL (v3)
     ========================================================= */
  function openPaySheet(afterFn) {
    var t = T[state.lang];
    var html =
      '<div class="pay-hero"><span class="pay-emoji" aria-hidden="true">⭐</span><strong>' + t.payHeroPrice + '</strong><p>' + esc(t.payHeroText) + '</p></div>' +
      '<p>' + t.payDraftNote + '</p>' +
      '<ul class="pay-list">' + t.payItems.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<p class="sheet-small">' + esc(t.paySmall) + '</p>' +
      '<div class="sheet-actions">' +
        (afterFn ? '<button class="btn primary" type="button" id="payContinueBtn">' + esc(t.payContinue) + '</button>' : '') +
        '<button class="btn ghost" type="button" id="payCloseBtn">' + esc(afterFn ? t.close : t.sheetOk) + '</button>' +
      '</div>';
    openSheetContent(t.payTitle, html);
    var cont = document.getElementById('payContinueBtn');
    if (cont) cont.addEventListener('click', function () { closeSheetThen(afterFn); });
    var cl = document.getElementById('payCloseBtn');
    if (cl) cl.addEventListener('click', closeSheet);
  }

  function deepUpsellHtml() {
    var t = T[state.lang];
    var d = t.deep;
    var data = DEEP[state.lang];
    var cards = DEEP_KEYS.map(function (k) {
      var it = data[k];
      return '<button class="du-card du-' + k + '" type="button" data-deep="' + k + '">' +
        '<span class="du-ico" aria-hidden="true">' + it.emoji + '</span>' +
        '<span class="du-card-body">' +
          '<strong class="du-name">' + esc(it.name) + '</strong>' +
          '<span class="du-desc">' + esc(it.desc) + '</span>' +
          (it.cardNotice ? '<span class="du-med">※ ' + esc(it.cardNotice) + '</span>' : '') +
          '<span class="du-price">' + esc(it.price) + '</span>' +
        '</span>' +
        '<span class="du-go" aria-hidden="true">›</span>' +
      '</button>';
    }).join('');
    return '<section class="deep-upsell" id="deepUpsell" aria-labelledby="deepUpsellTitle">' +
      '<div class="du-head">' +
        '<span class="du-eyebrow">' + esc(d.eyebrow) + '</span>' +
        '<h2 class="du-title" id="deepUpsellTitle">' + esc(d.title) + '</h2>' +
        '<p class="du-sub">' + esc(d.sub) + '</p>' +
      '</div>' +
      /* v24 : 골드 `4선 전체 심층 묶음` 배너를 2×2 개별 카드 위(TOP)로 이동 */
      '<button class="du-bundle" type="button" data-deep="bundle">' +
        '<span class="du-bundle-top">' +
          '<span class="du-ico" aria-hidden="true">✨</span>' +
          '<span class="du-bundle-copy"><strong>' + esc(d.bundleName) + '</strong><small>' + esc(d.bundleDesc) + '</small></span>' +
          '<span class="du-go" aria-hidden="true">›</span>' +
        '</span>' +
        '<span class="du-bundle-line"><span class="du-strike">' + esc(d.bundleStrike) + '</span> → <span class="du-sale">' + esc(d.bundleSale) + '</span></span>' +
        '<span class="du-bundle-row">' +
          '<span class="du-price du-price-big">' + esc(d.bundlePrice) + '</span>' +
          '<span class="du-bundle-save">' + esc(d.bundleSave) + '</span>' +
        '</span>' +
      '</button>' +
      '<div class="du-grid">' + cards + '</div>' +
    '</section>';
  }

  function bindDeepUpsell() {
    $$('#deepUpsell [data-deep]').forEach(function (b) {
      b.addEventListener('click', function () { openDeepSheet(b.getAttribute('data-deep')); });
    });
  }

  function deepHookHtml(it, d) {
    return '<div class="ds-hook">' +
      '<span class="ds-hook-label"><span aria-hidden="true">💛</span> ' + esc(d.hookLabel) + '</span>' +
      it.hook.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
    '</div>';
  }

  function deepSectionsHtml(it, d) {
    return '<section class="ds-sec ds-sec-flow">' +
        '<h4 class="ds-sec-title"><span aria-hidden="true">⏳</span> ' + esc(d.flowLabel) + '</h4>' +
        '<ul class="ds-flow">' +
          it.flow.map(function (f) {
            return '<li><span class="ds-when">' + esc(f.when) + '</span><p>' + esc(f.text) + '</p></li>';
          }).join('') +
        '</ul>' +
      '</section>' +
      '<section class="ds-sec ds-sec-strengths">' +
        '<h4 class="ds-sec-title"><span aria-hidden="true">💪</span> ' + esc(d.strengthsLabel) + '</h4>' +
        '<ol class="ds-strengths">' +
          it.strengths.map(function (st, i) {
            return '<li><span class="ds-rank" aria-hidden="true">' + (i + 1) + '</span>' +
              '<div><strong>' + esc(st.t) + '</strong><p>' + esc(st.d) + '</p></div></li>';
          }).join('') +
        '</ol>' +
      '</section>' +
      '<section class="ds-sec ds-sec-traps">' +
        '<h4 class="ds-sec-title"><span aria-hidden="true">⚠️</span> ' + esc(d.trapsLabel) + '</h4>' +
        '<p class="ds-sec-sub">' + esc(d.trapsSub) + '</p>' +
        '<ul class="ds-traps">' +
          it.traps.map(function (x) {
            return '<li><span class="ds-when warn">' + esc(x.when) + '</span>' +
              '<strong>' + esc(x.t) + '</strong><p>' + esc(x.d) + '</p></li>';
          }).join('') +
        '</ul>' +
      '</section>' +
      '<section class="ds-sec ds-sec-check">' +
        '<h4 class="ds-sec-title"><span aria-hidden="true">✅</span> ' + esc(d.checklistLabel) + '</h4>' +
        '<p class="ds-sec-sub">' + esc(d.checklistSub) + '</p>' +
        '<ul class="ds-check">' +
          it.checklist.map(function (c) {
            return '<li><span class="ds-check-box" aria-hidden="true">☐</span>' +
              '<div><strong>' + esc(c.t) + '</strong><p>' + esc(c.d) + '</p></div></li>';
          }).join('') +
        '</ul>' +
      '</section>';
  }

  function deepNextHtml(it, d, data) {
    var nx = it.next;
    var tgt = nx && data[nx.key];
    if (!tgt) return '';
    return '<section class="ds-next" id="dsNext" aria-label="' + esc(d.nextLabel) + '">' +
      '<p class="ds-next-eyebrow"><span aria-hidden="true">🔥</span> ' + esc(d.nextLabel) + '</p>' +
      '<p class="ds-next-line">' + esc(nx.line) + '</p>' +
      '<button class="ds-next-btn" type="button" data-deep-next="' + esc(nx.key) + '">' +
        '<span class="ds-next-ico" aria-hidden="true">' + tgt.emoji + '</span>' +
        '<span class="ds-next-copy">' +
          '<strong>' + esc(d.nextBtn(tgt.name)) + '</strong>' +
          '<small>' + esc(tgt.price) + '</small>' +
        '</span>' +
        '<span class="ds-next-go" aria-hidden="true">›</span>' +
      '</button>' +
      '<button class="ds-next-bundle" type="button" data-deep-next="bundle">' +
        '<strong>' + esc(d.nextBundleLabel) + '</strong>' +
        '<small>' + esc(d.bundleStrike) + ' → ' + esc(d.bundlePrice) + '</small>' +
      '</button>' +
    '</section>';
  }

  function openDeepSheet(key, opts) {
    opts = opts || {};
    var fromArchive = !!opts.fromArchive;
    var revealed = fromArchive || !!opts.revealed;
    var t = T[state.lang];
    var d = t.deep;
    var data = DEEP[state.lang];
    var isBundle = key === 'bundle';
    var keys = isBundle ? DEEP_KEYS.slice() : [key];
    if (!isBundle && !data[key]) return;
    var deepArchived = !!findDeepArchiveItem(key);
    var title = isBundle ? ('✨ ' + d.bundleName) : (data[key].emoji + ' ' + data[key].name);
    var html = '';
    if (isBundle) {
      html += '<div class="ds-bundle-head">' +
        '<span class="ds-bundle-badge">' + esc(d.bundleSave) + '</span>' +
        '<strong class="ds-bundle-price">' + esc(d.bundlePrice) + '</strong>' +
        '<p class="ds-bundle-line"><span class="du-strike">' + esc(d.bundleStrike) + '</span> → <span class="du-sale">' + esc(d.bundleSale) + '</span></p>' +
        '<p class="sheet-small" style="margin-top:4px">' + esc(d.bundleSheetNote) + '</p>' +
      '</div>';
    }
    keys.forEach(function (k) {
      var it = data[k];
      html += '<div class="ds-item" data-deep-item="' + k + '">' +
        '<div class="ds-item-head">' +
          '<span class="ds-emoji" aria-hidden="true">' + it.emoji + '</span>' +
          '<div class="ds-item-title"><strong>' + esc(it.name) + '</strong><small>' + esc(it.desc) + '</small></div>' +
          (isBundle ? '' : '<span class="ds-price">' + esc(it.price) + '</span>') +
        '</div>' +
        deepHookHtml(it, d) +
        '<div class="ds-preview">' +
          '<p class="ds-preview-label">' + esc(d.previewLabel) + '</p>' +
          it.preview.map(function (p) { return '<p>' + esc(p) + '</p>'; }).join('') +
        '</div>' +
        '<div class="ds-locked' + (revealed ? ' revealed' : '') + '">' +
          '<div class="ds-lock-inner">' + deepSectionsHtml(it, d) + '</div>' +
          '<div class="ds-lock-overlay">' +
            '<span class="ds-lock-ico" aria-hidden="true">🔒</span>' +
            '<strong>' + esc(d.locked(isBundle ? 2 : it.stars)) + '</strong>' +
            '<button class="btn gold ds-reveal-btn" type="button" data-ds-reveal="' + (isBundle ? 'bundle' : k) + '"' + (revealed ? ' disabled' : '') + '>' + esc(isBundle ? d.sampleBtnAll : d.sampleBtn) + '</button>' +
          '</div>' +
        '</div>' +
        (it.notice ? '<p class="ds-notice">※ ' + esc(it.notice) + '</p>' : '') +
        (isBundle ? '' : deepNextHtml(it, d, data)) +
      '</div>';
    });
    if (isBundle && !revealed) {
      html += '<div class="ds-reveal-all"><button class="btn gold ds-reveal-btn" type="button" data-ds-reveal="bundle" id="dsRevealAllBtn">' + esc(d.sampleBtnAll) + '</button></div>';
    }
    /* v29 : 심층 분석 시트 안 `🗂️ 보관함에 저장` — 글자만 보관(사진 저장 0), 저장 후 `✓ 보관함에 저장됨` 상태 */
    html += '<div class="ds-foot">' +
      '<p class="sheet-small" id="dsFootNote" style="text-align:center">' + esc(fromArchive ? (t.deepArcNote || d.sheetFoot) : d.sheetFoot) + '</p>' +
      '<button class="btn soft ds-arc-btn' + (deepArchived ? ' saved' : '') + '" type="button" id="dsArchiveBtn"' + (deepArchived ? ' disabled' : '') + '>' + esc((deepArchived ? '✓ ' + t.savedArchive : '🗂️ ' + t.saveArchive)) + '</button>' +
      '<button class="btn primary" type="button" id="dsCloseBtn">' + esc(t.close) + '</button>' +
    '</div>';
    openSheetContent(title, html);
    var sheetBody = document.getElementById('sheetBody');
    $$('[data-ds-reveal]', sheetBody).forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.ds-locked', sheetBody).forEach(function (x) { x.classList.add('revealed'); });
        $$('[data-ds-reveal]', sheetBody).forEach(function (x) { x.disabled = true; x.textContent = d.sampleBtnOpened; });
        var note = document.getElementById('dsFootNote');
        if (note) note.textContent = '✅ ' + d.sampleBtnOpened + ' · ' + d.sheetFoot;
      });
    });
    $$('[data-deep-next]', sheetBody).forEach(function (b) {
      b.addEventListener('click', function () { openDeepSheet(b.getAttribute('data-deep-next'), { revealed: revealed }); });
    });
    /* v29 : 보관함에 저장 → 글자만 저장(사진 저장 0) · 즉시 `✓ 보관함에 저장됨` */
    var arcBtn = document.getElementById('dsArchiveBtn');
    if (arcBtn) arcBtn.addEventListener('click', function () {
      if (arcBtn.disabled) return;
      saveDeepToArchive(key);
      arcBtn.disabled = true;
      arcBtn.classList.add('saved');
      arcBtn.textContent = '✓ ' + t.savedArchive;
      toast(t.toastArchived);
    });
    var cl = document.getElementById('dsCloseBtn');
    if (cl) cl.addEventListener('click', closeSheet);
  }

  /* =========================================================
     RESULT
     ========================================================= */
  /* =========================================================
     RESULT
     ========================================================= */
  function renderResult() {
    var r = state.result;
    if (!r) { go('home'); return; }
    var t = T[state.lang];
    var L = r.lang || state.lang;
    var modeLabel = r.label;
    var otherHandLabel = r.hand === 'left' ? (t.retakeOtherRight || t.retakePalm) : (t.retakeOtherLeft || t.retakePalm);
    /* v28 : 결과 하단 연도 운 버튼 라벨 — 연도·띠·천간지지 자동 전환(2027 정미년 → 2028 무신년) */
    var yg = yearGanji(activeFortuneYear());
    var yearGoVars = ganjiVars(yg);
    yearGoVars.yearShort = tplFill(((t.ganji || {}).yearShort) || '{year}', yearGoVars);
    var yearGoLabel = tplFill(t.yearGo || '{emoji} {yearShort} 운', yearGoVars);
    var isManual = r.source === 'manual';
    var el = $('#view-result');
    el.innerHTML =
      '<div class="res-topbar">' +
        '<button class="back-link" type="button" data-go="home">← ' + esc(t.home) + '</button>' +
        '<div class="res-top-chips">' +
          '<button class="res-price-chip" id="resPriceChip" type="button">' + esc(t.resPriceChip) + '</button>' +
          '<span class="res-demo-chip' + (isManual ? ' manual' : '') + '">' + esc(isManual ? t.manualResultChip : t.demoChip) + '</span>' +
        '</div>' +
      '</div>' +
      '<article class="res-hero">' +
        '<span class="res-stars" aria-hidden="true">✦</span>' +
        '<span class="res-eyebrow">✋ ' + esc(modeLabel) + '</span>' +
        '<div class="res-hero-row">' +
          '<div class="res-hero-text">' +
            '<h2 class="res-title">' + esc(r.title) + '</h2>' +
            '<div class="res-chips">' + r.keywords.map(function (k) { return '<span>' + esc(k) + '</span>'; }).join('') + '</div>' +
          '</div>' +
          '<div class="score-ring" style="--p:' + r.score + '" role="img" aria-label="' + r.score + ' / 100">' +
            '<div class="score-inner"><strong>' + r.score + '</strong><small>' + esc(t.scoreSmall) + '</small></div>' +
          '</div>' +
        '</div>' +
        '<p class="res-summary">“' + esc(r.summary) + '”</p>' +
        (isManual && r.manual ? manualPickedHtml(r) : '') +
      '</article>' +
      /* v24 : 결과 히어로 바로 아래 중복 `4선 심층 바로가기` 2×2 그리드 삭제 (아래 `4선 심층 분석` 섹션으로 일원화) */
      '<div class="sec-head"><h2>' + esc(t.palmBreakTitle) + '</h2><span>' + esc(t.scoreHint) + '</span></div>' +
      '<div class="breakdown">' +
        r.lines.map(function (ln) {
          return '<div class="line-card">' +
            '<div class="line-head">' +
              '<span class="line-emoji" aria-hidden="true">' + ln.emoji + '</span>' +
              '<div class="line-name"><h3>' + esc(ln.name) + '</h3><small>' + esc(ln.sub) + '</small></div>' +
              '<strong class="line-score">' + ln.score + '</strong>' +
            '</div>' +
            '<div class="bar"><span style="width:' + ln.score + '%"></span></div>' +
            '<p class="line-text">' + esc(ln.text) + '</p>' +
          '</div>';
        }).join('') +
      '</div>' +
      '<div class="card-note">' + (isManual ? t.manualResultNote : t.resultDemoNote) + '</div>' +
      deepUpsellHtml() +
      /* v28 : 결과 하단 — 바로 위 4선 심층 분석 카드와 중복이던 `✨ 4선 심층 분석` 버튼 삭제,
         Row 1(결과 카드 저장 · 보관함에 저장) + Row 2(오른손도 보기 · 2027 정미년 운) 2열 정리 */
      '<div class="res-actions">' +
        '<div class="row2 res-row-save">' +
          '<button class="btn primary" id="shareCardBtn" type="button">📸 ' + esc(t.saveCard) + '</button>' +
          '<button class="btn soft" id="saveArchiveBtn" type="button"' + (state.saved ? ' disabled' : '') + '>' + (state.saved ? '✓ ' + esc(t.savedArchive) : '🗂️ ' + esc(t.saveArchive)) + '</button>' +
        '</div>' +
        /* v25 : 반대 손 이름이 붙는 또렷한 보조 버튼 / v28 : `🐑 2027 정미년 운` 과 나란히 */
        '<div class="row2 res-row-alt">' +
          '<button class="btn alt-hand" id="retakeBtn" type="button"><span class="alt-ico" aria-hidden="true">↻</span><span>' + esc(otherHandLabel) + '</span></button>' +
          '<button class="btn year-go" id="goYearBtn" type="button" data-go="2027">' + esc(yearGoLabel) + '</button>' +
        '</div>' +
      '</div>';

    var shareBtn = $('#shareCardBtn'); if (shareBtn) shareBtn.addEventListener('click', openShareCard);
    var saveBtn = $('#saveArchiveBtn'); if (saveBtn) saveBtn.addEventListener('click', saveResultToArchive);
    var retake = $('#retakeBtn'); if (retake) retake.addEventListener('click', function () {
      /* 반대 손으로 안내: 보던 손이 왼손이면 오른손, 오른손이면 왼손을 촬영 화면 기본값으로 */
      if (r.hand === 'left' || r.hand === 'right') state.hand = r.hand === 'left' ? 'right' : 'left';
      go('palm');
    });
    var priceChip = $('#resPriceChip'); if (priceChip) priceChip.addEventListener('click', function () { openPaySheet(null); });
    bindDeepUpsell();
  }

  function saveResultToArchive() {
    if (state.saved || !state.result) return;
    var t = T[state.lang];
    var item = JSON.parse(JSON.stringify(state.result));
    item.savedAt = Date.now();
    if (!item.id) item.id = uid();
    var list = loadArchive().filter(function (x) { return x.id !== item.id; });
    list.unshift(item);
    saveArchiveList(list);
    state.result.savedAt = item.savedAt;
    state.result.id = item.id;
    state.saved = true;
    renderResult();
    toast(t.toastArchived);
  }

  /* =========================================================
     SHARE CARD (1080 x 1350 canvas, zero photo)
     ========================================================= */
  function wrapLines(ctx, text, maxWidth) {
    var s = String(text == null ? '' : text);
    if (ctx.measureText(s).width <= maxWidth) return [s];
    var hasSpace = /\s/.test(s);
    var tokens = hasSpace ? s.split(' ') : s.split('');
    var sep = hasSpace ? ' ' : '';
    var lines = [], cur = '';
    for (var i = 0; i < tokens.length; i++) {
      var tok = tokens[i];
      /* 한 덩어리가 너무 길면(긴 영단어·공백 없는 한자·가나 문장) 글자 단위로 나눈다 */
      if (ctx.measureText(tok).width > maxWidth) {
        for (var c = 0; c < tok.length; c++) {
          var ch = tok.charAt(c);
          if (ctx.measureText(cur + ch).width <= maxWidth || !cur) cur += ch;
          else { lines.push(cur); cur = ch; }
        }
        continue;
      }
      var test = cur ? cur + sep + tok : tok;
      if (ctx.measureText(test).width <= maxWidth || !cur) cur = test;
      else { lines.push(cur); cur = tok; }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function drawMiniPalm(ctx, cx, cy, s) {
    var X = function (x) { return cx + (x - 256) * s; };
    var Y = function (y) { return cy + (y - 278) * s; };
    ctx.save();
    var g = ctx.createLinearGradient(X(90), Y(100), X(420), Y(450));
    g.addColorStop(0, '#FFF3C9'); g.addColorStop(0.5, '#F9CF69'); g.addColorStop(1, '#DD9A2E');
    ctx.fillStyle = g;
    function finger(x, y, w, h, rot, px, py) {
      ctx.save();
      ctx.translate(X(px), Y(py));
      ctx.rotate(rot * Math.PI / 180);
      ctx.beginPath();
      ctx.roundRect((x - px) * s, (y - py) * s, w * s, h * s, (w / 2) * s);
      ctx.fill();
      ctx.restore();
    }
    finger(163, 128, 52, 182, -9, 189, 310);
    finger(222, 94, 54, 212, -1.5, 249, 306);
    finger(281, 116, 52, 190, 6.5, 307, 306);
    finger(336, 166, 46, 150, 15, 359, 316);
    finger(86, 270, 54, 168, -46, 113, 354);
    ctx.beginPath();
    ctx.moveTo(X(150), Y(292));
    ctx.bezierCurveTo(X(150), Y(236), X(198), Y(208), X(258), Y(208));
    ctx.bezierCurveTo(X(318), Y(208), X(366), Y(236), X(366), Y(292));
    ctx.lineTo(X(356), Y(386));
    ctx.bezierCurveTo(X(349), Y(436), X(308), Y(462), X(258), Y(462));
    ctx.bezierCurveTo(X(208), Y(462), X(167), Y(436), X(160), Y(386));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(11,59,54,0.62)';
    ctx.lineWidth = Math.max(1.5, 12 * s);
    ctx.lineCap = 'round';
    function curve(p) {
      ctx.beginPath();
      ctx.moveTo(X(p[0][0]), Y(p[0][1]));
      ctx.bezierCurveTo(X(p[1][0]), Y(p[1][1]), X(p[2][0]), Y(p[2][1]), X(p[3][0]), Y(p[3][1]));
      ctx.stroke();
    }
    curve([[196, 270], [244, 248], [300, 250], [340, 270]]);
    curve([[188, 314], [230, 292], [288, 292], [334, 316]]);
    curve([[210, 300], [180, 330], [180, 382], [212, 422]]);
    ctx.beginPath();
    ctx.moveTo(X(262), Y(290)); ctx.lineTo(X(262), Y(342));
    ctx.moveTo(X(262), Y(318)); ctx.lineTo(X(284), Y(304));
    ctx.stroke();
    ctx.restore();
  }

  function drawStar(ctx, cx, cy, R, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - R);
    ctx.quadraticCurveTo(cx + R * 0.16, cy - R * 0.16, cx + R, cy);
    ctx.quadraticCurveTo(cx + R * 0.16, cy + R * 0.16, cx, cy + R);
    ctx.quadraticCurveTo(cx - R * 0.16, cy + R * 0.16, cx - R, cy);
    ctx.quadraticCurveTo(cx - R * 0.16, cy - R * 0.16, cx, cy - R);
    ctx.fill();
    ctx.restore();
  }

  function drawShareCard(ctx, cv, r) {
    var W = 1080, H = 1350;
    var L = r.lang || 'ko';
    var t = T[L];
    var FONT = '"Noto Sans CJK KR", "Noto Sans CJK JP", "Noto Sans CJK TC", "Noto Sans KR", "Pretendard", "Apple SD Gothic Neo", sans-serif';
    ctx.save();
    ctx.clearRect(0, 0, W, H);

    /* background */
    var bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0B3B36'); bg.addColorStop(0.55, '#0E5048'); bg.addColorStop(1, '#136F63');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    var rg = ctx.createRadialGradient(540, 360, 20, 540, 360, 760);
    rg.addColorStop(0, 'rgba(52,186,164,0.42)'); rg.addColorStop(1, 'rgba(52,186,164,0)');
    ctx.fillStyle = rg; ctx.fillRect(0, 0, W, H);

    /* decorative rings */
    ctx.strokeStyle = 'rgba(249,207,105,0.12)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(540, 420, 470, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(540, 420, 430, 0, Math.PI * 2); ctx.stroke();

    /* frame */
    ctx.beginPath(); ctx.roundRect(40, 40, 1000, 1270, 56);
    ctx.strokeStyle = 'rgba(249,207,105,0.5)'; ctx.lineWidth = 3; ctx.stroke();

    /* sparkles */
    drawStar(ctx, 952, 116, 22, 'rgba(255,236,178,0.95)');
    drawStar(ctx, 70, 96, 10, 'rgba(255,236,178,0.5)');
    drawStar(ctx, 1002, 560, 9, 'rgba(255,236,178,0.55)');
    drawStar(ctx, 78, 660, 8, 'rgba(255,236,178,0.4)');
    drawStar(ctx, 900, 1196, 8, 'rgba(255,236,178,0.4)');

    /* header : emblem + brand */
    ctx.beginPath(); ctx.arc(150, 154, 47, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fill();
    ctx.strokeStyle = 'rgba(249,207,105,0.45)'; ctx.lineWidth = 2.5; ctx.stroke();
    drawMiniPalm(ctx, 150, 154, 0.158);

    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#FFF8E3';
    ctx.font = '900 52px ' + FONT;
    ctx.fillText(t.brand, 218, 158);
    ctx.fillStyle = 'rgba(200,227,221,0.82)';
    ctx.font = '600 23px ' + FONT;
    ctx.fillText(t.cardBrandSub, 220, 200);

    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(255,231,168,0.86)';
    ctx.font = '700 22px ' + FONT;
    ctx.fillText(t.cardEmptyTag, 972, 196);
    ctx.textAlign = 'left';

    /* header divider */
    ctx.strokeStyle = 'rgba(249,207,105,0.22)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(96, 238); ctx.lineTo(984, 238); ctx.stroke();

    /* eyebrow */
    var modeLabel = t.cardModePalm + ' · ' + (r.hand === 'left' ? t.cardLeft : t.cardRight);
    ctx.fillStyle = '#F9CF69';
    ctx.font = '800 28px ' + FONT;
    ctx.fillText(modeLabel, 110, 316);

    /* score ring (right) */
    var cx = 882, cy = 338, R = 92;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 16; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, R, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (r.score / 100));
    ctx.strokeStyle = '#F7C95C'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, 66, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8,42,38,0.86)'; ctx.fill();
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFE7A8'; ctx.font = '900 62px ' + FONT; ctx.textBaseline = 'middle';
    ctx.fillText(String(r.score), cx, cy - 8);
    ctx.fillStyle = '#A9CBC4'; ctx.font = '700 19px ' + FONT;
    ctx.fillText(t.cardOverall, cx, cy + 40);
    ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';

    /* archetype title (fit to 2 lines, max width 660) */
    var titleSize = 62;
    var titleLines;
    while (true) {
      ctx.font = '900 ' + titleSize + 'px ' + FONT;
      titleLines = wrapLines(ctx, r.title, 660);
      if ((titleLines.length <= 2 && ctx.measureText(titleLines[0]).width <= 660 * 1.02) || titleSize <= 42) break;
      titleSize -= 2;
    }
    var tLH = Math.round(titleSize * 1.26);
    var tBase = 398;
    ctx.fillStyle = '#FFF8E3';
    for (var i = 0; i < titleLines.length; i++) {
      ctx.fillText(titleLines[i], 110, tBase + i * tLH);
    }
    var titleBottom = tBase + (titleLines.length - 1) * tLH;

    /* one-line summary */
    var sBase = Math.max(titleBottom + 62, 522);
    ctx.fillStyle = '#E4F4F0';
    ctx.font = '600 30px ' + FONT;
    var sLines = wrapLines(ctx, '“' + r.summary + '”', 860).slice(0, 3);
    var sLH = 46;
    for (var j = 0; j < sLines.length; j++) {
      ctx.fillText(sLines[j], 110, sBase + j * sLH);
    }
    var summaryBottom = sBase + (sLines.length - 1) * sLH + 10;

    /* divider + breakdown rows */
    var divY = Math.max(summaryBottom + 34, 656);
    ctx.strokeStyle = 'rgba(249,207,105,0.2)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(110, divY); ctx.lineTo(970, divY); ctx.stroke();

    var rowsStart = divY + 44;
    var rowH = Math.min(114, (1186 - rowsStart) / 4);
    for (var k = 0; k < r.lines.length && k < 4; k++) {
      var ln = r.lines[k];
      var top = rowsStart + k * rowH;
      ctx.fillStyle = '#FFF8E3';
      ctx.font = '800 33px ' + FONT;
      ctx.fillText(ln.name, 110, top + 32);
      var nameW = ctx.measureText(ln.name).width;
      ctx.fillStyle = 'rgba(184,217,211,0.85)';
      ctx.font = '600 20px ' + FONT;
      if (110 + nameW + 18 + ctx.measureText(ln.sub).width < 800) {
        ctx.fillText(ln.sub, 110 + nameW + 16, top + 31);
      }
      ctx.fillStyle = '#FFD978';
      ctx.font = '900 38px ' + FONT;
      ctx.textAlign = 'right';
      ctx.fillText(String(ln.score), 970, top + 33);
      ctx.textAlign = 'left';
      /* bar */
      var barY = top + 54, barW = 860, barH = 14;
      ctx.beginPath(); ctx.roundRect(110, barY, barW, barH, 7);
      ctx.fillStyle = 'rgba(255,255,255,0.12)'; ctx.fill();
      var fillG = ctx.createLinearGradient(110, 0, 970, 0);
      fillG.addColorStop(0, '#26A894'); fillG.addColorStop(1, '#F5C35C');
      ctx.beginPath(); ctx.roundRect(110, barY, Math.max(18, barW * ln.score / 100), barH, 7);
      ctx.fillStyle = fillG; ctx.fill();
    }

    /* footer */
    ctx.strokeStyle = 'rgba(249,207,105,0.2)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(96, 1222); ctx.lineTo(984, 1222); ctx.stroke();
    ctx.fillStyle = 'rgba(200,227,221,0.86)';
    ctx.textAlign = 'left';
    ctx.font = '700 22px ' + FONT;
    var domW = ctx.measureText('songeum.bbsaju.com').width;
    var footMax = 560 - domW / 2 - 100 - 14;
    var footSize = 22;
    ctx.font = '600 ' + footSize + 'px ' + FONT;
    while (ctx.measureText(t.cardFooterPrivacy).width > footMax && footSize > 15) {
      footSize -= 1;
      ctx.font = '600 ' + footSize + 'px ' + FONT;
    }
    ctx.fillText(t.cardFooterPrivacy, 100, 1266);
    ctx.fillStyle = 'rgba(249,207,105,0.82)';
    ctx.font = '700 22px ' + FONT;
    ctx.textAlign = 'center';
    ctx.fillText('songeum.bbsaju.com', 560, 1266);
    ctx.fillStyle = 'rgba(200,227,221,0.86)';
    ctx.font = '600 22px ' + FONT;
    ctx.textAlign = 'right';
    ctx.fillText(dotDate(r.date), 978, 1266);
    ctx.restore();
  }

  function buildShareCard(r) {
    var cv = document.getElementById('shareCanvas');
    cv.width = 1080; cv.height = 1350;
    var ctx = cv.getContext('2d');
    drawShareCard(ctx, cv, r);
    var dataUrl = cv.toDataURL('image/png');
    state.lastCard = { dataUrl: dataUrl, width: cv.width, height: cv.height, mode: r.mode, lang: r.lang, score: r.score, title: r.title };
    window.__lastShareCard = state.lastCard;
    return state.lastCard;
  }

  function openShareCard() {
    if (!state.result) return;
    var r = state.result;
    var t = T[state.lang];
    var card = buildShareCard(r);
    var fname = 'bbsongeum_card_' + (r.hand || 'palm') + '_' + (r.date || todayISO()) + '.png';
    openSheetContent(t.shareSheetTitle,
      '<img class="share-card-img" id="shareCardImg" src="' + card.dataUrl + '" alt="' + esc(t.shareSheetTitle) + '">' +
      '<p style="margin:0 0 4px">' + esc(t.shareCardNote) + '</p>' +
      '<div class="sheet-actions">' +
        '<a class="btn primary" id="shareCardDownload" href="' + card.dataUrl + '" download="' + fname + '">⬇️ ' + esc(t.shareCardSave) + '</a>' +
        '<p class="sheet-small" style="text-align:center;margin:2px 0 0">' + esc(t.shareCardTip) + '</p>' +
        '<button class="btn ghost" id="shareCardClose" type="button">' + esc(t.close) + '</button>' +
      '</div>');
    var dl = $('#shareCardDownload');
    if (dl) dl.addEventListener('click', function () { toast(t.toastCardSaved); });
    var cl = $('#shareCardClose');
    if (cl) cl.addEventListener('click', closeSheet);
  }

  /* =========================================================
     ARCHIVE VIEW
     ========================================================= */
  /* 보관함에 저장된 풀이를 지금 언어로 다시 만들어 보여 준다 */
  function localizeStoredResult(it) {
    var out = JSON.parse(JSON.stringify(it || {}));
    if (!out || !out.kind) return out;
    var rebuilt;
    try {
      if (out.source === 'manual' && out.manual) rebuilt = buildManualResult(out.hand === 'right' ? 'right' : 'left', out.manual);
      else rebuilt = buildResult(out.kind, state.lang, out.source);
    } catch (e) { return out; }
    rebuilt.id = out.id; rebuilt.date = out.date; rebuilt.savedAt = out.savedAt;
    return rebuilt;
  }

  function renderArchive() {
    var t = T[state.lang];
    var list = loadArchive();
    var body;
    if (!list.length) {
      body = '<div class="empty-state"><span class="es-emoji" aria-hidden="true">🗂️</span><strong>' + esc(t.archiveEmpty) + '</strong><p>' + esc(t.archiveEmptySub) + '</p><a class="btn primary" href="#palm">✋ ' + esc(t.archiveEmptyBtn) + '</a></div>';
    } else {
      body = '<div class="archive-list">' + list.map(function (src, idx) {
        /* v29 : 4선 심층 분석 저장 항목 — `심층 · 생명선` / `4선 전체 심층` 배지, 탭하면 전체 심층 풀이를 바로 다시 열기 */
        if (isDeepArchiveItem(src)) {
          var dk = src.deepKey === 'bundle' ? 'bundle' : src.deepKey;
          var ddata = DEEP[state.lang] || DEEP.ko;
          var dinfo = dk === 'bundle' ? null : ddata[dk];
          if (dk !== 'bundle' && !dinfo) return '';
          var dname = dk === 'bundle' ? t.deep.bundleName : dinfo.name;
          var demoji = dk === 'bundle' ? '✨' : dinfo.emoji;
          return '<div class="archive-item deep" data-deep-key="' + esc(dk) + '">' +
            '<span class="ar-emoji deep" aria-hidden="true">' + demoji + '</span>' +
            '<div class="ar-copy">' +
              '<strong>' + esc(dname) + '</strong>' +
              '<div class="ar-meta"><span class="ar-badge deep">' + esc(deepArchiveBadge(dk)) + '</span><span>·</span><span>' + esc(dotDate(src.date)) + '</span><span class="ar-nophoto">' + esc(t.archiveNoPhoto) + '</span></div>' +
            '</div>' +
            '<div class="ar-actions">' +
              '<button class="ar-open" type="button" data-archive-deep="' + esc(dk) + '">' + esc(t.archiveOpen) + '</button>' +
              '<button class="ar-del" type="button" data-archive-del="' + idx + '">' + esc(t.archiveDel) + '</button>' +
            '</div>' +
          '</div>';
        }
        var it = localizeStoredResult(src);
        return '<div class="archive-item palm">' +
          '<span class="ar-emoji" aria-hidden="true">✋</span>' +
          '<div class="ar-copy">' +
            '<strong>' + esc(it.title) + '</strong>' +
            '<div class="ar-meta"><span>' + esc(it.label) + '</span><span>·</span><span>' + it.score + (t.scoreUnit ? ' ' + t.scoreUnit : '') + '</span><span>·</span><span>' + esc(dotDate(it.date)) + '</span><span class="ar-nophoto">' + esc(t.archiveNoPhoto) + '</span></div>' +
          '</div>' +
          '<div class="ar-actions">' +
            '<button class="ar-open" type="button" data-archive-open="' + idx + '">' + esc(t.archiveOpen) + '</button>' +
            '<button class="ar-del" type="button" data-archive-del="' + idx + '">' + esc(t.archiveDel) + '</button>' +
          '</div>' +
        '</div>';
      }).join('') + '</div>' +
      '<p class="sheet-small" style="text-align:center;margin-top:12px">' + esc(t.archiveCount(list.length)) + ' · ' + esc(t.archiveSub) + '</p>';
    }
    $('#view-archive').innerHTML =
      '<button class="back-link" type="button" data-go="home">← ' + esc(t.backHome) + '</button>' +
      '<div class="view-head"><span class="eyebrow">🗂️ ' + esc(t.archiveTitle) + '</span><h2 class="view-title">' + esc(t.archiveHead) + '</h2><p class="view-sub">' + esc(t.archiveSub) + '</p></div>' +
      body;

    /* v29 : 보관함의 심층 풀이 다시 보기 → 전체 심층 시트 바로 열기(잠금 해제 상태) */
    $$('#view-archive [data-archive-deep]').forEach(function (b) {
      b.addEventListener('click', function () {
        openDeepSheet(b.getAttribute('data-archive-deep'), { fromArchive: true });
      });
    });
    $$('#view-archive [data-archive-open]').forEach(function (b) {
      b.addEventListener('click', function () {
        var idx = parseInt(b.getAttribute('data-archive-open'), 10);
        var cur = loadArchive();
        var it = cur[idx];
        if (!it) return;
        state.result = localizeStoredResult(it);
        state.lastResult = state.result;
        state.saved = true;
        go('result');
      });
    });
    $$('#view-archive [data-archive-del]').forEach(function (b) {
      b.addEventListener('click', function () {
        var idx = parseInt(b.getAttribute('data-archive-del'), 10);
        var cur = loadArchive();
        cur.splice(idx, 1);
        saveArchiveList(cur);
        renderArchive();
        toast(t.archiveDeleted);
      });
    });
  }

  /* =========================================================
     COMPAT VIEW
     ========================================================= */
  function compatHandVal(key) {
    var h = key === 'other' ? state.compatOtherHand : state.compatMyHand;
    return h === 'left' ? 'left' : 'right';
  }
  function compatHandLabel(key) {
    var t = T[state.lang];
    var c = t.compat;
    return (key === 'other' ? c.slotOther : c.slotMe) + ' · ' + (compatHandVal(key) === 'left' ? t.leftHand : t.rightHand);
  }
  function compatComboKey() {
    return (compatHandVal('me') === 'left' ? 'L' : 'R') + (compatHandVal('other') === 'left' ? 'L' : 'R');
  }
  function compatComboData() {
    var c = T[state.lang].compat;
    return (c.combos && c.combos[compatComboKey()]) || null;
  }
  function compatHandName(hand) {
    var t = T[state.lang];
    return hand === 'left' ? t.leftHand : t.rightHand;
  }
  function compatComboText(flip) {
    var me = compatHandVal('me'), other = compatHandVal('other');
    if (flip) { me = me === 'left' ? 'right' : 'left'; other = other === 'left' ? 'right' : 'left'; }
    return compatHandName(me) + ' × ' + compatHandName(other);
  }
  function compatFlipSubText() {
    var c = T[state.lang].compat;
    return String(c.flipSub || '').replace('{cur}', compatComboText(false)).replace('{next}', compatComboText(true));
  }
  function compatSlotHtml(key, title, sub, c) {
    var ph = state.compat ? state.compat[key] : null;
    var t = T[state.lang];
    var hand = compatHandVal(key);
    return '<div class="compat-slot' + (ph ? ' has-photo' : '') + '" id="compatSlot-' + key + '" data-compat-slot="' + key + '">' +
      '<div class="cs-head"><strong>' + esc(title) + '</strong><small>' + esc(sub) + '</small></div>' +
      '<div class="cs-hand" role="radiogroup" aria-label="' + esc(t.handLabel) + '">' +
        '<button class="cs-hand-btn' + (hand === 'left' ? ' active' : '') + '" type="button" role="radio" aria-checked="' + (hand === 'left') + '" data-compat-hand="left" data-slot="' + key + '">' + esc(t.leftHand) + '</button>' +
        '<button class="cs-hand-btn' + (hand === 'right' ? ' active' : '') + '" type="button" role="radio" aria-checked="' + (hand === 'right') + '" data-compat-hand="right" data-slot="' + key + '">' + esc(t.rightHand) + '</button>' +
      '</div>' +
      '<div class="cs-frame' + (ph ? ' has-photo' : '') + '">' +
        (ph
          ? '<img class="photo-img" src="' + ph.url + '" alt="' + esc(c.photoAlt) + '"><span class="photo-chip">' + esc(c.previewChip) + '</span>'
          : '<span class="cs-placeholder" aria-hidden="true">' + (key === 'me' ? '✋' : '🤚') + '</span><span class="cs-empty">' + esc(c.slotEmpty) + '</span>') +
      '</div>' +
      '<div class="row2 cs-btns">' +
        '<button class="btn soft" type="button" data-compat-pick="cam" data-slot="' + key + '">📷 ' + esc(c.cam) + '</button>' +
        '<button class="btn soft" type="button" data-compat-pick="album" data-slot="' + key + '">🖼️ ' + esc(c.album) + '</button>' +
      '</div>' +
      (ph ? '<button class="btn ghost danger cs-rm" type="button" data-compat-remove="' + key + '">🗑 ' + esc(c.remove) + '</button>' : '') +
    '</div>';
  }

  function setCompatPhoto(key, file) {
    if (key !== 'me' && key !== 'other') return;
    clearCompatPhoto(key);
    state.compat[key] = { url: URL.createObjectURL(file), name: file.name || 'photo' };
  }
  function clearCompatPhoto(key) {
    var p = state.compat && state.compat[key];
    if (p && p.url) { try { URL.revokeObjectURL(p.url); } catch (e) {} }
    if (state.compat) state.compat[key] = null;
  }
  function clearCompatPhotos() { clearCompatPhoto('me'); clearCompatPhoto('other'); }

  function focusCompatSlot(key) {
    var el = document.getElementById('compatSlot-' + (key === 'other' ? 'other' : 'me'));
    if (!el) return;
    try { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { el.scrollIntoView(); }
    el.classList.remove('pulse');
    void el.offsetWidth;
    el.classList.add('pulse');
    window.setTimeout(function () { el.classList.remove('pulse'); }, 1500);
  }

  function openCompatPaySheet(afterFn) {
    var t = T[state.lang];
    var c = t.compat;
    var html =
      '<div class="pay-hero"><span class="pay-emoji" aria-hidden="true">⭐</span><strong>' + c.payHeroPrice + '</strong><p>' + esc(c.payHeroText) + '</p></div>' +
      '<p>' + t.payDraftNote + '</p>' +
      '<ul class="pay-list">' + c.payItems.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' +
      '<p class="sheet-small">' + esc(t.paySmall) + '</p>' +
      '<div class="sheet-actions">' +
        (afterFn ? '<button class="btn primary" type="button" id="compatPayContinueBtn">' + esc(t.payContinue) + '</button>' : '') +
        '<button class="btn ghost" type="button" id="compatPayCloseBtn">' + esc(afterFn ? t.close : t.sheetOk) + '</button>' +
      '</div>';
    openSheetContent(c.payTitle, html);
    var cont = document.getElementById('compatPayContinueBtn');
    if (cont) cont.addEventListener('click', function () { closeSheetThen(afterFn); });
    var cl = document.getElementById('compatPayCloseBtn');
    if (cl) cl.addEventListener('click', closeSheet);
  }

  function renderCompat() {
    var t = T[state.lang];
    var c = t.compat;
    var combo = compatComboData();
    var totalScore = combo && combo.score != null ? combo.score : c.score;
    var summary = combo && combo.summary ? combo.summary : c.summary;
    var comboTitle = combo && combo.title ? combo.title : '';
    var comboInsight = combo && combo.text ? combo.text : '';
    $('#view-compat').innerHTML =
      '<button class="back-link" type="button" data-go="home">← ' + esc(t.backHome) + '</button>' +
      '<div class="view-head">' +
        '<span class="eyebrow">' + esc(c.eyebrow) + '</span>' +
        '<h2 class="view-title">' + esc(c.heading) + '</h2>' +
        '<p class="view-sub">' + esc(c.sub) + '</p>' +
      '</div>' +
      '<button class="price-bar" id="compatPriceBar" type="button" aria-label="' + esc(c.priceBadge + ' · ' + c.priceSub) + '">' +
        '<span class="price-pill">' + esc(c.priceBadge) + '</span>' +
        '<span class="price-note">' + esc(c.priceSub) + '</span>' +
        '<span class="price-arrow" aria-hidden="true">›</span>' +
      '</button>' +
      '<section class="compat-slots" id="compatSlots" aria-labelledby="compatSlotsTitle">' +
        '<div class="sec-head"><h2 id="compatSlotsTitle">' + esc(c.slotsTitle) + '</h2><span>' + esc(c.priceBadge) + '</span></div>' +
        '<p class="compat-hand-hint">' + esc(c.handHint) + '</p>' +
        '<div class="compat-grid">' +
          compatSlotHtml('me', c.slotMe, c.slotMeSub, c) +
          compatSlotHtml('other', c.slotOther, c.slotOtherSub, c) +
        '</div>' +
        '<p class="compat-privacy">🔒 ' + esc(c.privacyLine) + '</p>' +
        '<button class="btn primary lg col" id="compatCompareBtn" type="button"><span>💞 ' + esc(c.compare) + '</span><small>' + esc(c.compareSub) + '</small></button>' +
      '</section>' +
      '<section id="compatResult" aria-label="' + esc(c.chip) + '">' +
        '<article class="res-hero">' +
          '<div class="row" style="display:flex;align-items:center;justify-content:space-between;gap:10px">' +
            '<span class="res-eyebrow">' + esc(c.chip) + '</span>' +
            '<div class="score-ring" style="--p:' + totalScore + ';width:78px;height:78px" role="img" aria-label="' + totalScore + ' / 100"><div class="score-inner" style="width:62px;height:62px"><strong style="font-size:1.34rem">' + totalScore + '</strong><small>' + esc(t.scoreSmall) + '</small></div></div>' +
          '</div>' +
          '<div class="duo-card">' +
            '<div class="duo-side"><span class="duo-avatar" aria-hidden="true">✋</span><span class="duo-label" id="compatMeHandLabel">' + esc(compatHandLabel('me')) + '</span></div>' +
            '<span class="duo-heart" aria-hidden="true">♥</span>' +
            '<div class="duo-side"><span class="duo-avatar b" aria-hidden="true">🤚</span><span class="duo-label" id="compatOtherHandLabel">' + esc(compatHandLabel('other')) + '</span></div>' +
          '</div>' +
          '<p class="res-summary" style="border-top:1px solid rgba(249,207,105,0.22)">' + esc(summary) + '</p>' +
        '</article>' +
        '<section class="cx-insight" id="compatInsight" aria-label="' + esc(c.insightLabel) + '">' +
          '<div class="cx-insight-top"><span class="cx-insight-badge">🔮 ' + esc(c.insightLabel) + '</span><span class="cx-combo-pill" id="compatComboPill">' + esc(compatComboText(false)) + '</span></div>' +
          '<strong class="cx-insight-title" id="compatInsightTitle">' + esc(comboTitle) + '</strong>' +
          '<p class="cx-insight-text" id="compatInsightText">' + esc(comboInsight) + '</p>' +
        '</section>' +
        '<div class="sec-head"><h2>' + esc(c.barsTitle) + '</h2><span>' + esc(t.scoreHint) + '</span></div>' +
        '<div class="breakdown">' +
          c.bars.map(function (b, bi) {
            var sc = combo && combo.lines && combo.lines[bi] != null ? combo.lines[bi] : b.score;
            return '<div class="line-card cx-line">' +
              '<div class="line-head">' +
                '<span class="line-emoji" aria-hidden="true">' + b.emoji + '</span>' +
                '<div class="line-name"><h3>' + esc(b.name) + '</h3><small>' + esc(b.sub) + '</small></div>' +
                '<strong class="line-score">' + sc + '</strong>' +
              '</div>' +
              '<div class="bar"><span style="width:' + sc + '%"></span></div>' +
              '<div class="cx-vs">' +
                '<div class="cx-vs-item"><span class="cx-vs-tag">' + esc(c.slotMe) + '</span><p>' + esc(b.me) + '</p></div>' +
                '<div class="cx-vs-item other"><span class="cx-vs-tag">' + esc(c.slotOther) + '</span><p>' + esc(b.other) + '</p></div>' +
              '</div>' +
              '<p class="line-text">' + esc(b.text) + '</p>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="sec-list">' +
          '<div class="strength-card"><span class="sc-mark" aria-hidden="true">✦</span><span><strong>' + esc(c.goodTitle) + '</strong><br>' + esc(c.goodText) + '</span></div>' +
          '<div class="strength-card caution"><span class="sc-mark" aria-hidden="true">✦</span><span><strong>' + esc(c.cautionTitle) + '</strong><br>' + esc(c.cautionText) + '</span></div>' +
        '</div>' +
        '<div class="sec-head"><h2>' + esc(c.momentsTitle) + '</h2></div>' +
        '<p class="cx-sub">' + esc(c.momentsSub) + '</p>' +
        '<div class="cx-list">' +
          c.moments.map(function (m, mi) {
            return '<div class="cx-moment"><span class="cx-num" aria-hidden="true">' + (mi + 1) + '</span><div class="cx-moment-body"><strong>' + esc(m.t) + '</strong><p>' + esc(m.d) + '</p></div></div>';
          }).join('') +
        '</div>' +
        '<div class="sec-head"><h2>' + esc(c.frictionTitle) + '</h2></div>' +
        '<div class="cx-list">' +
          c.frictions.map(function (f) {
            return '<div class="cx-friction">' +
              '<strong class="cx-fr-title">' + esc(f.t) + '</strong>' +
              '<p class="cx-fr-text">' + esc(f.d) + '</p>' +
              '<p class="cx-fix"><span class="cx-fix-tag">→ ' + esc(c.fixLabel) + '</span>' + esc(f.fix) + '</p>' +
            '</div>';
          }).join('') +
        '</div>' +
        '<div class="sec-head"><h2>' + esc(c.flowTitle) + '</h2></div>' +
        '<div class="cx-flow">' +
          c.flow.map(function (f) {
            return '<div class="cx-flow-half"><span class="cx-flow-tag">' + esc(f.label) + '</span><p>' + esc(f.text) + '</p></div>';
          }).join('') +
        '</div>' +
        '<div class="sec-head"><h2>' + esc(c.oneLineTitle) + '</h2></div>' +
        '<p class="cx-sub">' + esc(c.oneLineSub) + '</p>' +
        '<blockquote class="cx-oneline">' + esc(c.oneLineText) + '</blockquote>' +
        '<div class="card-note">' + esc(c.note) + '</div>' +
        '<button class="btn gold lg col" id="compatFlipBtn" type="button"><span>🔄 ' + esc(c.flipCta) + '</span><small id="compatFlipSub">' + esc(compatFlipSubText()) + '</small></button>' +
      '</section>' +
      '<div class="res-actions">' +
        '<div class="row2">' +
          '<a class="btn soft" href="#palm" id="compatPalmLink">✋ ' + esc(c.btnPalm) + '</a>' +
          '<button class="btn soft" type="button" id="compatOtherBtn">💞 ' + esc(c.btnOther) + '</button>' +
        '</div>' +
      '</div>' +
      '<input type="file" id="compatCamInput" accept="image/*" capture="environment" hidden>' +
      '<input type="file" id="compatAlbumInput" accept="image/*" hidden>';
    bindCompat();
  }

  function bindCompat() {
    var t = T[state.lang];
    var c = t.compat;
    var view = $('#view-compat');
    if (!view) return;
    var cam = $('#compatCamInput'), alb = $('#compatAlbumInput');
    var pending = null;
    $$('[data-compat-pick]', view).forEach(function (b) {
      b.addEventListener('click', function () {
        pending = b.getAttribute('data-slot') === 'other' ? 'other' : 'me';
        var inp = b.getAttribute('data-compat-pick') === 'cam' ? cam : alb;
        if (inp) { inp.value = ''; inp.click(); }
      });
    });
    var onFile = function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      if (!f || !pending) return;
      if (f.type && f.type.indexOf('image/') !== 0) { toast(t.toastNotImage); return; }
      setCompatPhoto(pending, f);
      renderCompat();
    };
    if (cam) cam.addEventListener('change', onFile);
    if (alb) alb.addEventListener('change', onFile);
    $$('[data-compat-remove]', view).forEach(function (b) {
      b.addEventListener('click', function () {
        clearCompatPhoto(b.getAttribute('data-compat-remove') === 'other' ? 'other' : 'me');
        renderCompat();
      });
    });
    $$('[data-compat-hand]', view).forEach(function (b) {
      b.addEventListener('click', function () {
        var slot = b.getAttribute('data-slot') === 'other' ? 'other' : 'me';
        var hand = b.getAttribute('data-compat-hand') === 'left' ? 'left' : 'right';
        if (slot === 'other') state.compatOtherHand = hand; else state.compatMyHand = hand;
        renderCompat();
        var nb = document.querySelector('[data-compat-hand="' + hand + '"][data-slot="' + slot + '"]');
        if (nb && nb.focus) { try { nb.focus({ preventScroll: true }); } catch (e) {} }
      });
    });
    var flipBtn = $('#compatFlipBtn');
    if (flipBtn) flipBtn.addEventListener('click', function () {
      state.compatMyHand = state.compatMyHand === 'left' ? 'right' : 'left';
      state.compatOtherHand = state.compatOtherHand === 'left' ? 'right' : 'left';
      renderCompat();
      var res = document.getElementById('compatResult');
      if (res && res.scrollIntoView) { try { res.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { res.scrollIntoView(); } }
    });
    var priceBar = $('#compatPriceBar');
    if (priceBar) priceBar.addEventListener('click', function () { openCompatPaySheet(null); });
    var cmp = $('#compatCompareBtn');
    if (cmp) cmp.addEventListener('click', function () {
      if (!state.compat.me || !state.compat.other) {
        toast(c.needBoth);
        focusCompatSlot(!state.compat.me ? 'me' : 'other');
        return;
      }
      openCompatPaySheet(function () {
        var res = document.getElementById('compatResult');
        if (res && res.scrollIntoView) { try { res.scrollIntoView({ behavior: 'smooth', block: 'start' }); } catch (e) { res.scrollIntoView(); } }
        toast(c.comparedToast);
      });
    });
    var otherBtn = $('#compatOtherBtn');
    if (otherBtn) otherBtn.addEventListener('click', function () {
      focusCompatSlot('other');
      toast(c.otherGuide);
    });
  }

  /* =========================================================
     2027 VIEW — 60갑자 · 12지지 자동 전환 (v20)
     ========================================================= */
  var GANJI_STEM_EL = ['wood', 'wood', 'fire', 'fire', 'earth', 'earth', 'metal', 'metal', 'water', 'water'];
  var GANJI_BRANCH_EL = ['water', 'earth', 'wood', 'wood', 'earth', 'fire', 'fire', 'earth', 'metal', 'metal', 'earth', 'water'];
  var GANJI_BRANCH_EMOJI = ['🐀', '🐂', '🐅', '🐇', '🐉', '🐍', '🐎', '🐑', '🐒', '🐓', '🐕', '🐖'];
  var GANJI_STEM_HAN = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var GANJI_BRANCH_HAN = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var GANJI_ELEM_HAN = { wood: '木', fire: '火', earth: '土', metal: '金', water: '水' };
  /* yearGanji(year) — 순수 계산: 천간(10)·지지(12)·오행·띠 이모지.
     예) 2027 정미년(丁未年) 火+土 🐑 / 2028 무신년(戊申年) 土+金 🐒 */
  function yearGanji(year) {
    var y = parseInt(year, 10);
    if (!y || y < 1) y = 2027;
    var si = (((y - 4) % 10) + 10) % 10;
    var bi = (((y - 4) % 12) + 12) % 12;
    var g = (T[state.lang] || T.ko).ganji || T.ko.ganji || {};
    return {
      year: y,
      si: si, bi: bi,
      stemEl: GANJI_STEM_EL[si],
      branchEl: GANJI_BRANCH_EL[bi],
      stemHan: GANJI_STEM_HAN[si],
      branchHan: GANJI_BRANCH_HAN[bi],
      emoji: GANJI_BRANCH_EMOJI[bi],
      stem: (g.stems || [])[si] || '',
      branch: (g.branches || [])[bi] || '',
      animal: (g.animals || [])[bi] || '',
      animalHan: (g.animalsHan || [])[bi] || ''
    };
  }
  function seoulYear() {
    try {
      var s = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', year: 'numeric' }).format(new Date());
      var n = parseInt(s, 10);
      if (n) return n;
    } catch (e) {}
    return new Date().getFullYear();
  }
  /* 지금은 2027년 운세, 2028년 1월 1일(서울)부터는 자동으로 2028년 운세로 전환 */
  function activeFortuneYear() { return Math.max(2027, seoulYear()); }
  function ganjiVars(g) {
    var gr = (T[state.lang] || T.ko).ganji || T.ko.ganji || {};
    var els = gr.elems || {};
    return {
      year: String(g.year), stem: g.stem, branch: g.branch,
      stemHan: g.stemHan, branchHan: g.branchHan,
      emoji: g.emoji, animal: g.animal, animalHan: g.animalHan,
      A: els[g.stemEl] || GANJI_ELEM_HAN[g.stemEl] || '',
      B: els[g.branchEl] || GANJI_ELEM_HAN[g.branchEl] || '',
      elPair: (GANJI_ELEM_HAN[g.stemEl] || '') + '·' + (GANJI_ELEM_HAN[g.branchEl] || '')
    };
  }
  function tplFill(tpl, vars) {
    return String(tpl || '').replace(/\{(\w+)\}/g, function (m, k) { return vars[k] !== undefined ? vars[k] : m; });
  }
  function ganjiText(name, g, extra) {
    var gr = (T[state.lang] || T.ko).ganji || T.ko.ganji || {};
    var vars = ganjiVars(g);
    vars.yearLabel = tplFill(gr.yearLabel, vars);
    vars.yearShort = tplFill(gr.yearShort, vars);
    if (extra) { for (var k in extra) vars[k] = extra[k]; }
    return tplFill(gr[name], vars);
  }
  /* v26 : 홈 4번째 타일 설명 — 템플릿의 <span class="nb">(…)</span> 만 허용하고 나머지는 이스케이프 */
  function ganjiTileDescHtml(g) {
    return esc(ganjiText('tileDesc', g))
      .replace(/&lt;span class=&quot;nb&quot;&gt;/g, '<span class="nb">')
      .replace(/&lt;\/span&gt;/g, '</span>');
  }
  /* v30 : 내 손금 풀이를 이미 봤는지 판별 — 메모리(state.result · state.lastResult) 또는
     보관함(bbsongeum_archive_v1)의 심층이 아닌 손금 풀이 항목 */
  function isPalmReadingObj(r) {
    if (!r || typeof r !== 'object') return false;
    if (r.type === 'deep' || r.deepKey) return false;
    if (r.kind === 'palm-left' || r.kind === 'palm-right') return true;
    return (r.hand === 'left' || r.hand === 'right') && typeof r.score === 'number';
  }
  function currentPalmReading() {
    if (isPalmReadingObj(state.result)) return state.result;
    if (isPalmReadingObj(state.lastResult)) return state.lastResult;
    var list = loadArchive();
    for (var i = 0; i < list.length; i++) {
      if (isPalmReadingObj(list[i])) return list[i];
    }
    return null;
  }
  /* v27 : 12개월별 운 흐름 — 최고 2달·조심할 달·막대 그래프·12장 카드 생성 */
  function mfJump(month) {
    var card = document.getElementById('mf-m-' + month);
    if (!card) return;
    if (card.tagName === 'DETAILS' && !card.open) card.open = true;
    try { card.scrollIntoView({ behavior: 'smooth', block: 'center' }); } catch (e) { try { card.scrollIntoView(); } catch (e2) {} }
    card.classList.remove('mf-flash');
    void card.offsetWidth;
    card.classList.add('mf-flash');
    window.setTimeout(function () { card.classList.remove('mf-flash'); }, 1800);
  }
  function render2027() {
    var t = T[state.lang];
    var y = t.y2027;
    var gr = t.ganji || {};
    var yg = yearGanji(activeFortuneYear());
    var yVars = ganjiVars(yg);
    var yrEyebrow = ganjiText('eyebrow', yg);
    var yrLabel = ganjiText('yearLabel', yg);
    var yrShort = tplFill(gr.yearShort || '{year}', yVars);
    var yrZodiac = ganjiText('zodiac', yg);
    /* v30 : #2027 ↔ 내 손금 연결 게이트 — 내 손금 풀이가 없으면(그리고 이번 방문에 샘플을 누르기 전이면) 게이트 카드 */
    var reading = currentPalmReading();
    var gTemplate = y.gate || {};
    var gVars = {};
    var gk;
    for (gk in yVars) gVars[gk] = yVars[gk];
    gVars.yearShort = yrShort;
    gVars.yearLabel = yrLabel;
    if (!reading && !state.y2027Sample) {
      $('#view-2027').innerHTML =
        '<button class="back-link" type="button" data-go="home">← ' + esc(t.backHome) + '</button>' +
        '<article class="y2027-gate" id="y2027Gate" aria-labelledby="y2027GateTitle">' +
          '<span class="gate-spark s1" aria-hidden="true">✦</span>' +
          '<span class="gate-spark s2" aria-hidden="true">✦</span>' +
          '<div class="gate-medallion" aria-hidden="true">' +
            '<span class="gate-medal-palm">✋</span>' +
            '<span class="gate-medal-zodiac">' + yg.emoji + '</span>' +
          '</div>' +
          '<span class="gate-badge" id="y2027GateBadge">' + esc(tplFill(gTemplate.badge || '', gVars)) + '</span>' +
          '<h2 class="gate-headline" id="y2027GateTitle">' + esc(tplFill(gTemplate.headline || '', gVars)) + '</h2>' +
          '<p class="gate-explain">' + esc(tplFill(gTemplate.explain || '', gVars)) + '</p>' +
          '<div class="gate-flow" id="y2027GateFlow">' +
            '<span class="gate-step"><span class="gate-step-t">' + esc(tplFill(gTemplate.step1 || '', gVars)) + '</span><em>' + esc(gTemplate.star || '') + '</em></span>' +
            '<span class="gate-arrow" aria-hidden="true">→</span>' +
            '<span class="gate-step"><span class="gate-step-t">' + esc(tplFill(gTemplate.step2 || '', gVars)) + '</span><em>' + esc(gTemplate.star || '') + '</em></span>' +
          '</div>' +
          '<button class="btn gold lg gate-cta" id="y2027GateCta" type="button" data-go="palm">' + esc(gTemplate.cta || '') + '</button>' +
          '<button class="gate-sample-link" id="y2027SampleBtn" type="button">' + esc(gTemplate.sample || '') + '</button>' +
          '<p class="gate-note">' + esc(tplFill(gTemplate.note || '', gVars)) + '</p>' +
        '</article>';
      var sampleBtn = document.getElementById('y2027SampleBtn');
      if (sampleBtn) sampleBtn.addEventListener('click', function () {
        state.y2027Sample = true;
        render2027();
        window.scrollTo(0, 0);
      });
      return;
    }
    /* v30 : 내 손금이 있으면 게이트를 건너뛰고 바로 12개월 운세 + 매칭 알약 */
    var matched = !!reading;
    var mHand = matched ? (reading.hand === 'right' ? 'right' : 'left') : 'left';
    var mVars = {};
    var mk2;
    for (mk2 in gVars) mVars[mk2] = gVars[mk2];
    mVars.hand = mHand === 'left' ? t.leftHand : t.rightHand;
    mVars.score = matched ? reading.score : '';
    mVars.unit = t.scoreUnit || '';
    var matchPill = matched ? tplFill(gTemplate.matchedPill || '', mVars) : '';
    var matchNote = matched ? tplFill(gTemplate.matchedNote || '', mVars) : '';
    var heroChip = matched
      ? '<span class="res-eyebrow y2027-matched" id="y2027MatchPill">' + esc(matchPill) + '</span>'
      : '<span class="res-eyebrow" id="y2027DemoChip">' + esc(t.demoChip) + '</span>';
    var heroTopRow =
      '<div class="y2027-hero-top">' +
        '<div class="y2027-hero-chips">' + heroChip + '</div>' +
        '<div class="score-ring" style="--p:' + y.score + ';width:84px;height:84px" role="img" aria-label="' + y.score + ' / 100"><div class="score-inner" style="width:68px;height:68px"><strong style="font-size:1.42rem">' + y.score + '</strong><small>' + esc(t.scoreSmall) + '</small></div></div>' +
      '</div>';
    var groundTitle = ganjiText('groundTitle', yg);
    var groundIntro = ganjiText('groundIntro', yg);
    var elA = yVars.A, elB = yVars.B;
    var mf = y.monthFlow || {};
    var mfVars = {};
    for (var mk in yVars) mfVars[mk] = yVars[mk];
    mfVars.yearLabel = yrLabel;
    mfVars.yearShort = yrShort;
    var mfMonths = mf.months || [];
    var mfPeak = {}, mfCare = null;
    if (mfMonths.length) {
      var mfSorted = mfMonths.slice().sort(function (a, b) { return b.score - a.score; });
      mfSorted.slice(0, 2).forEach(function (x) { mfPeak[x.m] = true; });
      mfCare = mfSorted[mfSorted.length - 1].m;
      var mfMin = mfSorted[mfSorted.length - 1].score, mfMax = mfSorted[0].score;
    }
    function mfChip(mo, cls) {
      return '<button class="mf-chip ' + cls + '" type="button" data-mf-jump="' + mo.m + '" aria-label="' + esc(mo.label + ' ' + mo.score) + '">' +
        '<span class="mf-chip-emoji" aria-hidden="true">' + mo.emoji + '</span>' +
        '<b>' + esc(mo.label) + '</b>' +
        '<span class="mf-chip-score">' + mo.score + '</span>' +
      '</button>';
    }
    var mfPeakChips = mfMonths.filter(function (x) { return mfPeak[x.m]; })
      .sort(function (a, b) { return b.score - a.score; })
      .map(function (x) { return mfChip(x, 'peak'); }).join('');
    var mfCareChips = mfMonths.filter(function (x) { return x.m === mfCare; })
      .map(function (x) { return mfChip(x, 'care'); }).join('');
    var mfChart = mfMonths.map(function (mo) {
      var h = mfMax === mfMin ? 70 : Math.round(16 + ((mo.score - mfMin) / (mfMax - mfMin)) * 78);
      var cls = mfPeak[mo.m] ? ' peak' : (mo.m === mfCare ? ' care' : '');
      return '<div class="mf-col' + cls + '" data-m="' + mo.m + '">' +
        '<span class="mf-col-num">' + mo.score + '</span>' +
        '<span class="mf-col-bar" style="height:' + h + 'px"></span>' +
        '<span class="mf-col-lbl">' + esc(mo.label) + '</span>' +
      '</div>';
    }).join('');
    var mfCards = mfMonths.map(function (mo) {
      var cls = 'mf-card' + (mfPeak[mo.m] ? ' peak' : (mo.m === mfCare ? ' care' : ''));
      var isWarn = mo.kind === 'warn';
      var tipCls = isWarn ? ' warn' : ' point';
      var tipTag = (isWarn ? '⚠️ ' + esc(mf.warnLabel || '') : '💡 ' + esc(mf.pointLabel || ''));
      return '<details class="' + cls + '" id="mf-m-' + mo.m + '" data-m="' + mo.m + '" open>' +
        '<summary class="mf-card-head">' +
          '<span class="mf-mbadge">' + esc(mo.label) + '</span>' +
          '<span class="mf-card-main">' +
            '<span class="mf-card-row">' +
              '<span class="mf-kw"><span class="mf-emoji" aria-hidden="true">' + mo.emoji + '</span>' + esc(mo.kw) + '</span>' +
              '<span class="mf-score">' + mo.score + '</span>' +
            '</span>' +
            '<span class="mf-mini" aria-hidden="true"><i style="width:' + mo.score + '%"></i></span>' +
          '</span>' +
          '<span class="mf-chev" aria-hidden="true">⌄</span>' +
        '</summary>' +
        '<div class="mf-card-body">' +
          '<p class="mf-text">' + esc(tplFill(mo.text, mfVars)) + '</p>' +
          '<p class="mf-tip' + tipCls + '"><span class="mf-tip-tag">' + tipTag + '</span>' + esc(tplFill(mo.tip, mfVars)) + '</p>' +
        '</div>' +
      '</details>';
    }).join('');
    var mfSection = mfMonths.length ? (
      '<section class="mf-sec" id="yrMonths" aria-labelledby="yrMonthsTitle">' +
        '<div class="mf-top">' +
          '<h3 class="mf-title" id="yrMonthsTitle">' + esc(tplFill(mf.title || '', mfVars)) + '</h3>' +
          '<span class="mf-hint">' + esc(tplFill(mf.hint || '', mfVars)) + '</span>' +
        '</div>' +
        '<p class="mf-lead">' + esc(tplFill(mf.lead || '', mfVars)) + '</p>' +
        '<div class="mf-hl" id="mfHighlights">' +
          '<div class="mf-hl-row peak">' +
            '<span class="mf-hl-label">' + esc(mf.bestLabel || '') + '</span>' +
            '<div class="mf-hl-chips">' + mfPeakChips + '</div>' +
          '</div>' +
          '<div class="mf-hl-row care">' +
            '<span class="mf-hl-label">' + esc(mf.careLabel || '') + '</span>' +
            '<div class="mf-hl-chips">' + mfCareChips + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="mf-chart-card">' +
          '<div class="mf-chart-head"><strong>' + esc(mf.chartTitle || '') + '</strong>' +
            '<span class="mf-legend"><i class="lg peak"></i>' + esc(mf.legendPeak || '') + '<i class="lg care"></i>' + esc(mf.legendCare || '') + '</span></div>' +
          '<div class="mf-chart" role="img" aria-label="' + esc(tplFill(mf.chartAria || '', mfVars)) + '">' + mfChart + '</div>' +
        '</div>' +
        '<div class="mf-cards" id="mfCards">' + mfCards + '</div>' +
      '</section>'
    ) : '';
    var groundLines = (gr.groundLines || []).map(function (ln) {
      var ico = ({ life: '🌿', wealth: '🪙', head: '🧭', heart: '💗' })[ln.k] || '✦';
      return '<li class="yg-line yg-' + esc(ln.k) + '">' +
        '<span class="yg-ico" aria-hidden="true">' + ico + '</span>' +
        '<div class="yg-copy"><strong>' + esc(ln.tag) + '<span class="yg-sub">' + esc(ln.sub) + '</span></strong>' +
        '<p>' + esc(tplFill(ln.text, yVars)) + '</p></div>' +
      '</li>';
    }).join('');
    $('#view-2027').innerHTML =
      '<button class="back-link" type="button" data-go="home">← ' + esc(t.backHome) + '</button>' +
      '<div class="view-head">' +
        '<span class="eyebrow gold" id="y2027Eyebrow">' + esc(yrEyebrow) + '</span>' +
        '<h2 class="view-title">' + esc(y.heading) + '</h2>' +
      '</div>' +
      '<article class="res-hero" id="y2027Hero" data-year="' + yg.year + '" data-ganji="' + esc(yg.stemHan + yg.branchHan) + '" data-emoji="' + yg.emoji + '">' +
        heroTopRow +
        '<div class="yr-hero" id="y2027Ganji">' +
          '<span class="yr-hero-emoji" aria-hidden="true">' + yg.emoji + '</span>' +
          '<div class="yr-hero-body">' +
            '<strong class="yr-hero-name" id="y2027GanjiName">' + esc(yrLabel) + '</strong>' +
            '<span class="yr-hero-tags">' +
              '<span class="yr-el el-' + esc(yg.stemEl) + '"><i aria-hidden="true"></i>' + esc(elA) + '</span>' +
              '<span class="yr-plus" aria-hidden="true">+</span>' +
              '<span class="yr-el el-' + esc(yg.branchEl) + '"><i aria-hidden="true"></i>' + esc(elB) + '</span>' +
              '<span class="yr-zodiac">' + esc(yrZodiac) + '</span>' +
            '</span>' +
          '</div>' +
        '</div>' +
        '<p class="res-summary">' + esc(tplFill(y.summary, yVars)) + '</p>' +
        (matched ? '<p class="y2027-match-note" id="y2027MatchNote">' + esc(matchNote) + '</p>' : '') +
        '<div class="yr-pay" id="yrPay">' +
          '<span class="yr-pay-pill">' + esc(t.tagStar1) + '</span>' +
          '<span class="yr-pay-note">' + esc(t.priceNote) + '</span>' +
        '</div>' +
      '</article>' +
      '<section class="yr-ground" id="yrGround" aria-labelledby="yrGroundTitle">' +
        '<div class="yg-head"><span class="yg-head-ico" aria-hidden="true">✋</span><h3 id="yrGroundTitle">' + esc(groundTitle) + '</h3></div>' +
        '<p class="yg-intro">' + esc(groundIntro) + '</p>' +
        '<ul class="yg-list">' + groundLines + '</ul>' +
        '<p class="yg-note">' + esc(gr.groundNote || '') + '</p>' +
      '</section>' +
      mfSection +
      '<div class="sec-head"><h2>' + esc(y.seasonHead) + '</h2><span>' + esc(t.scoreHint) + '</span></div>' +
      '<div class="flow-list">' +
        y.seasons.map(function (s, i) {
          var emoji = ['🌱', '🌤️', '🍂', '❄️'][i] || '✦';
          return '<div class="flow-item">' +
            '<div class="flow-head"><strong>' + emoji + ' ' + esc(s.name) + '</strong><span>' + s.score + '</span></div>' +
            '<div class="bar"><span style="width:' + s.score + '%"></span></div>' +
            '<p>' + esc(s.text) + '</p>' +
          '</div>';
        }).join('') +
      '</div>' +
      '<div class="sec-head"><h2>' + esc(y.strengthsTitle) + '</h2></div>' +
      '<div class="sec-list" style="margin-top:0">' +
        y.strengths.map(function (s) { return '<div class="strength-card"><span class="sc-mark" aria-hidden="true">✦</span><span>' + esc(s) + '</span></div>'; }).join('') +
      '</div>' +
      '<div class="sec-head"><h2>' + esc(y.cautionsTitle) + '</h2></div>' +
      '<div class="sec-list" style="margin-top:0">' +
        y.cautions.map(function (s) { return '<div class="strength-card caution"><span class="sc-mark" aria-hidden="true">✦</span><span>' + esc(s) + '</span></div>'; }).join('') +
      '</div>' +
      '<div class="card-note">' + esc(y.note) + '</div>' +
      '<div class="res-actions">' +
        '<div class="row2">' +
          '<a class="btn soft" href="#palm" id="y2027PalmLink">✋ ' + esc(y.btnPalm) + '</a>' +
          '<a class="btn soft" href="#daily" id="y2027DailyLink">✨ ' + esc(t.dailyTitle) + '</a>' +
        '</div>' +
      '</div>';
    $$('#view-2027 [data-mf-jump]').forEach(function (btn) {
      btn.addEventListener('click', function () { mfJump(parseInt(btn.getAttribute('data-mf-jump'), 10)); });
    });
  }

  /* =========================================================
     SHEETS & TOAST
     ========================================================= */
  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    if (!el) return;
    el.textContent = msg;
    el.hidden = false;
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { el.hidden = true; }, 2400);
  }

  /* ---------------- PWA 홈 화면에 앱으로 설치 (2026-12-28 개편 · beforeinstallprompt · Android Chrome intent) ---------------- */
  var deferredInstallPrompt = null;
  var installSheetOpen = false;
  var installAccepted = false;   // 방금 설치를 수락(accepted · appinstalled) → 홈 버튼 자동 숨김
  var CHROME_INTENT = 'intent://songeum.bbsaju.com/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fsongeum.bbsaju.com%2F;end';

  function isStandaloneMode() {
    try {
      return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    } catch (e) { return false; }
  }
  function isIOSMobile() {
    var ua = navigator.userAgent || '';
    return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && (navigator.maxTouchPoints || 0) > 1);
  }
  function isAndroidMobile() { return /Android/i.test(navigator.userAgent || ''); }
  function isInAppBrowser() { return /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|Twitter|WebView|; wv\)/i.test(navigator.userAgent || ''); }
  function installPlatform() {
    if (isIOSMobile()) return 'ios';
    if (isAndroidMobile()) return isInAppBrowser() ? 'intent' : 'android';
    return 'desktop';
  }
  function hideHomeInstallBtn() {
    var b = document.getElementById('homeInstallBtn');
    if (b) b.hidden = true;
  }

  function installSheetHtml() {
    var t = T[state.lang];
    var plat = installPlatform();
    var inApp = isInAppBrowser();
    var html = '';
    if (deferredInstallPrompt && plat !== 'intent') {
      html += '<button class="install-now-btn" id="installNowBtn" type="button">' + esc(t.installNowBtn) + '</button>' +
              '<p class="install-now-note">' + esc(t.installNowNote) + '</p>';
    }
    if (plat === 'intent') {
      return html + '<div class="install-steps install-inapp" id="installInAppBox"><h4>' + esc(t.installInAppTitle) + '</h4><p>' + esc(t.installInAppDesc) + '</p>' +
              '<a class="install-now-btn" id="installOpenChrome" href="' + CHROME_INTENT + '">' + esc(t.installOpenChrome) + '</a>' +
              '<p class="install-inapp-tip">' + esc(t.installInAppTip) + '</p></div>';
    }
    var label, s1, s2, note;
    if (plat === 'ios') { label = t.guideIosTitle; s1 = t.guideIos1; s2 = t.guideIos2; note = inApp ? t.guideIosInApp : t.guideIosNote; }
    else if (plat === 'desktop') { label = t.guideDesktopTitle; s1 = t.guideDesktop1; s2 = t.guideDesktop2; note = t.guideDesktopNote; }
    else { label = t.guideAndroidTitle; s1 = t.guideAndroid1; s2 = t.guideAndroid2; note = t.guideAndroidNote; }
    html += '<div class="install-guide-head"><span class="install-guide-ico" aria-hidden="true">📲</span><span class="install-guide-label">' + esc(label) + '</span></div>' +
            '<ol class="install-guide-steps">' +
              '<li><b>1</b><span>' + esc(s1) + '</span></li>' +
              '<li><b>2</b><span>' + esc(s2) + '</span></li>' +
            '</ol>' +
            '<p class="install-guide-note">' + esc(note) + '</p>';
    return html;
  }
  function openInstallSheet() {
    var t = T[state.lang];
    openSheetContent(t.sheetInstallTitle, '<p class="install-guide-desc">' + esc(t.installSheetDesc) + '</p>' + installSheetHtml() +
      '<div class="install-guide-actions"><button class="btn primary install-confirm-btn" id="installConfirmBtn" type="button">' + esc(t.installConfirm || t.sheetOk) + '</button></div>');
    installSheetOpen = true;
    var btn = document.getElementById('installNowBtn');
    if (btn) btn.addEventListener('click', promiseInstall);
    var cf = document.getElementById('installConfirmBtn');
    if (cf) cf.addEventListener('click', closeSheet);
  }
  function promiseInstall() {
    var p = deferredInstallPrompt;
    if (!p || typeof p.prompt !== 'function') { closeSheet(); openInstallSheet(); return; }
    deferredInstallPrompt = null;
    try {
      p.prompt();
      if (p.userChoice && typeof p.userChoice.then === 'function') {
        p.userChoice.then(function (c) {
          if (c && c.outcome === 'accepted') {
            installAccepted = true;
            hideHomeInstallBtn();
            try { toast(T[state.lang].toastInstalled); } catch (e) {}
          }
        }).catch(function () {});
      }
    } catch (e) {}
    closeSheet();
  }
  // '📲 홈 화면에 앱으로 설치' 홈 필 카드 클릭 분기
  //  1) beforeinstallprompt 준비됨 → 즉시 원탭 prompt() (accepted → 숨김 + 토스트 / dismissed → 유지)
  //  2) iOS Safari · Android Chrome/Samsung Internet · PC → 2단계 안내 시트
  //  3) Android 인앱 브라우저 → 크롬으로 열기 안내 시트
  function handleInstallClick() {
    if (isStandaloneMode() || installAccepted) return;
    if (deferredInstallPrompt) { promiseInstall(); return; }
    openInstallSheet();
  }
  try {
    window.addEventListener('beforeinstallprompt', function (e) {
      try { e.preventDefault(); } catch (err) {}
      deferredInstallPrompt = e;
      if (installSheetOpen) openInstallSheet();
    });
    window.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      installAccepted = true;
      hideHomeInstallBtn();
      try { toast(T[state.lang].toastInstalled); } catch (e) {}
      if (installSheetOpen) closeSheet();
    });
  } catch (e) {}

  function sheetIsOpen() { return !$('#sheetBackdrop').hidden; }
  function hideSheet() {
    var restoreY = sheetScrollY;
    sheetClosing = false;
    sheetScrollY = 0;
    installSheetOpen = false;
    currentSheetType = '';
    $('#sheetBackdrop').hidden = true;
    document.body.style.overflow = '';
    /* v26 : overflow:hidden 으로 풀린 스크롤을 보던 자리로 되돌린다 (뒤로가기로 시트를 닫을 때 보던 화면 유지) */
    if (restoreY > 0) { try { window.scrollTo(0, restoreY); } catch (e) {} }
  }
  /* v26 : 모달/바텀시트는 history 엔트리를 하나 쌓는다 → 뒤로가기 1번에 시트만 먼저 닫힘 (보던 화면·스크롤 유지) */
  function openSheetContent(title, bodyHtml) {
    var t = T[state.lang];
    var alreadyOpen = sheetIsOpen();
    if (!alreadyOpen) sheetScrollY = window.scrollY || 0;
    $('#sheetTitle').textContent = title;
    $('#sheetBody').innerHTML = bodyHtml;
    $('#sheetClose').setAttribute('aria-label', t.close);
    $('#sheetBackdrop').hidden = false;
    document.body.style.overflow = 'hidden';
    var sheet = $('#sheet');
    if (sheet) sheet.scrollTop = 0;
    if (!alreadyOpen) {
      var view = (state.view && VIEWS.indexOf(state.view) !== -1) ? state.view : 'home';
      var d = depthOf() + 1;
      try { history.pushState(histState(view, true, d), '', '#' + view); } catch (e) {}
    }
  }
  /* UI(✕·배경·Esc)에서 닫기: 시트용 history 엔트리를 뒤로가기로 되돌린다 */
  function closeSheet() {
    if (sheetClosing) return;
    if (sheetIsOpen() && history.state && history.state.bbs && history.state.sheet) {
      sheetClosing = true;
      try { history.back(); } catch (e) { hideSheet(); }
      window.setTimeout(function () { if (sheetClosing) hideSheet(); }, 500);
      return;
    }
    hideSheet();
  }
  /* 시트 버튼이 '닫고 → 바로 다음 동작(분석 시작 등)'을 할 때: 뒤로가기 완료 후 실행 */
  function closeSheetThen(fn) {
    if (sheetIsOpen()) {
      pendingSheetAction = (typeof fn === 'function') ? fn : null;
      if (history.state && history.state.bbs && history.state.sheet) {
        sheetClosing = true;
        try { history.back(); } catch (e) { hideSheet(); runPendingSheetAction(); }
        window.setTimeout(function () { if (sheetClosing) { hideSheet(); runPendingSheetAction(); } }, 500);
      } else {
        hideSheet();
        runPendingSheetAction();
      }
      return;
    }
    if (typeof fn === 'function') fn();
  }
  function runPendingSheetAction() {
    var fn = pendingSheetAction;
    pendingSheetAction = null;
    if (typeof fn === 'function') { try { fn(); } catch (e) {} }
  }

  /* =========================================================
     🌍 초대(별 나눠주기) — 언어별 공유 버튼 (2026-12-30)
     ko KakaoTalk·Naver·SMS / en WhatsApp·Telegram·X / ja LINE·X·SMS / zh LINE·WhatsApp·FB (+ Copy·More)
     ========================================================= */
  var currentSheetType = '';
  var INVITE_SHARE_SETS = {
    ko: ['kakao', 'naver', 'sms', 'copy', 'more'],
    en: ['whatsapp', 'telegram', 'x', 'copy', 'more'],
    ja: ['line', 'x', 'sms', 'copy', 'more'],
    zh: ['line', 'whatsapp', 'fb', 'copy', 'more']
  };
  var INVITE_SHARE_ICONS = {
    kakao: '<svg viewBox="0 0 24 24" width="26" height="26" focusable="false"><path fill="#3B1A1A" d="M12 4.1c-4.75 0-8.6 3.02-8.6 6.75 0 2.35 1.53 4.43 3.86 5.62l-.97 3.28c-.08.26.2.49.44.34l3.92-2.6c.44.07.9.11 1.35.11 4.75 0 8.6-3.02 8.6-6.75S16.75 4.1 12 4.1z"/></svg>',
    naver: '<svg viewBox="0 0 24 24" width="24" height="24" focusable="false"><path fill="#FFFFFF" d="M6.6 5h3.3l4.2 6.2V5h3.3v14h-3.3l-4.2-6.2V19H6.6z"/></svg>',
    line: '<svg viewBox="0 0 24 24" width="26" height="26" focusable="false"><path fill="#FFFFFF" d="M12 3.9c-4.8 0-8.7 3.05-8.7 6.8 0 3.36 3.02 6.18 7.1 6.7.28.06.65.19.75.43.1.22.06.56.03.78l-.13.77c-.04.23-.18.9.78.49 3.3-1.83 4.7-3.15 5.8-4.2 1.35-1.24 1.97-2.68 1.97-4.27 0-3.75-3.8-6.8-8.6-6.8z"/><text x="12" y="13.9" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-size="5.2" font-weight="900" fill="#06C755">LINE</text></svg>',
    sms: '<svg viewBox="0 0 24 24" width="24" height="24" focusable="false"><path fill="#FFFFFF" d="M4.3 5.4h15.4c.94 0 1.7.76 1.7 1.7v8c0 .94-.76 1.7-1.7 1.7h-6.9l-4.4 3.2c-.4.29-.9.01-.9-.48V16.8H4.3c-.94 0-1.7-.76-1.7-1.7v-8c0-.94.76-1.7 1.7-1.7z"/><path d="M7.2 9.4h9.6M7.2 12.4h6.4" stroke="#3B82F6" stroke-width="1.5" stroke-linecap="round" fill="none"/></svg>',
    copy: '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="#FFFFFF" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" focusable="false"><path d="M10.4 13.6a4 4 0 0 0 5.66 0l2.5-2.5a4 4 0 0 0-5.66-5.66l-1.3 1.3"/><path d="M13.6 10.4a4 4 0 0 0-5.66 0l-2.5 2.5a4 4 0 0 0 5.66 5.66l1.3-1.3"/></svg>',
    more: '<svg viewBox="0 0 24 24" width="24" height="24" focusable="false"><circle cx="6" cy="12" r="1.9" fill="#6B7280"/><circle cx="12" cy="12" r="1.9" fill="#6B7280"/><circle cx="18" cy="12" r="1.9" fill="#6B7280"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" width="26" height="26" focusable="false"><path fill="#FFFFFF" d="M12 2.2a9.8 9.8 0 0 0-8.43 14.8L2.2 21.8l4.93-1.34A9.8 9.8 0 1 0 12 2.2zm0 17.85c-1.45 0-2.9-.39-4.16-1.13l-.3-.18-2.93.8.79-2.85-.2-.3a8.05 8.05 0 1 1 6.8 3.66zm4.5-6.02c-.25-.12-1.47-.72-1.7-.8-.23-.09-.4-.13-.56.12-.17.25-.64.8-.79.97-.15.17-.29.19-.54.07-.25-.13-1.05-.39-2-1.24-.74-.66-1.24-1.47-1.38-1.72-.15-.25-.02-.38.1-.51.12-.12.25-.29.37-.44.12-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.12-.56-1.35-.77-1.85-.2-.48-.4-.42-.56-.43h-.47c-.17 0-.44.06-.66.31-.23.25-.87.85-.87 2.07s.89 2.4 1.02 2.57c.12.17 1.75 2.68 4.25 3.76.59.26 1.06.41 1.42.52.6.19 1.14.16 1.57.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.08.15-1.18-.06-.1-.23-.17-.48-.29z"/></svg>',
    telegram: '<svg viewBox="0 0 24 24" width="26" height="26" focusable="false"><path fill="#FFFFFF" d="M21.6 3.4 2.9 10.6c-1.1.4-1.1 1.1-.2 1.4l4.7 1.5 1.8 5.5c.2.6.4.8 1 .8.5 0 .8-.2 1.1-.5l2.2-2.1 4.6 3.4c.8.5 1.4.2 1.6-.7l3-14c.3-1.2-.5-1.8-1.1-1.5zM9.5 13.5l8.9-5.6c.4-.3.8-.1.5.2l-7.3 6.6-.3 3.2-1.8-4.4z"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="22" height="22" focusable="false"><path fill="#FFFFFF" d="M17.7 3h3.3l-7.2 8.2L22 21h-6.6l-5.2-6.8L4.2 21H.9l7.7-8.8L.5 3h6.8l4.7 6.2L17.7 3zm-1.2 16h1.8L6.9 4.9H5L16.5 19z"/></svg>',
    fb: '<svg viewBox="0 0 24 24" width="26" height="26" focusable="false"><path fill="#FFFFFF" d="M13.5 22v-8h2.7l.4-3.1h-3.1V8.9c0-.9.3-1.5 1.6-1.5h1.7V4.6c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.5-4 4.1v2.3H7.6V14h2.8v8h3.1z"/></svg>'
  };
  var PALM_SHARE_LINK_KINDS = { naver: 1, line: 1, sms: 1, whatsapp: 1, telegram: 1, x: 1, fb: 1 };
  var INVITE_SHARE_I18N = {
    ko: {
      rowAria: '카톡·SNS로 공유', codeLabel: '내 초대 코드', linkAria: '내 초대 링크',
      chips: { kakao: '카톡', naver: '네이버', line: '라인', sms: 'SMS', copy: '복사', more: '더보기', whatsapp: '와츠앱', telegram: '텔레그램', x: 'X', fb: '페이스북' },
      shareTitle: '별별손금 · 무료 별 선물',
      shareText: '별별손금 무료 별 선물했어요! 🎁 아래 링크로 들어오면 오늘의 손금 기운과 정밀 손금 풀이를 무료로 볼 수 있어요.',
      linkCopied: '링크가 복사됐어요!', linkFail: '링크를 복사하지 못했어요', shareCopied: '메시지가 복사됐어요! SNS에 붙여넣어 주세요',
      previewNote: '출시 전 무료 미리보기예요 · 실제 친구 초대 집계와 별 지급은 정식 오픈 후 연결돼요.'
    },
    en: {
      rowAria: 'Share via messaging apps', codeLabel: 'My invite code', linkAria: 'My invite link',
      chips: { kakao: 'KakaoTalk', naver: 'Naver', line: 'LINE', sms: 'SMS', copy: 'Copy', more: 'More', whatsapp: 'WhatsApp', telegram: 'Telegram', x: 'X', fb: 'FB' },
      shareTitle: 'Byeolbyeol Palm · Free Star Gift',
      shareText: 'I am gifting you a free Star on Byeolbyeol Palm! 🎁 Open the link to view today\'s palm reading for free.',
      linkCopied: 'Link copied!', linkFail: 'Couldn\'t copy the link', shareCopied: 'Message copied! Paste it into any app.',
      previewNote: 'Pre-launch free preview · Real invite tracking and Star rewards turn on at official launch.'
    },
    ja: {
      rowAria: 'アプリで共有', codeLabel: '私の招待コード', linkAria: '私の招待リンク',
      chips: { kakao: 'KakaoTalk', naver: 'Naver', line: 'LINE', sms: 'SMS', copy: 'コピー', more: 'その他', whatsapp: 'WhatsApp', telegram: 'Telegram', x: 'X', fb: 'Facebook' },
      shareTitle: '星々手相 · 星のプレゼント',
      shareText: '星々手相の星をプレゼント！🎁 下のリンクから、今日の手相の気と精密手相鑑定を無料で見られます。',
      linkCopied: 'リンクをコピーしました！', linkFail: 'リンクをコピーできませんでした', shareCopied: 'メッセージをコピーしました！SNSに貼り付けてください。',
      previewNote: 'リリース前の無料プレビューです · 実際の招待集計と星の付与は正式オープン後に連動します。'
    },
    zh: {
      rowAria: '透過通訊軟體分享', codeLabel: '我的邀請碼', linkAria: '我的邀請連結',
      chips: { kakao: 'KakaoTalk', naver: 'Naver', line: 'LINE', sms: 'SMS', copy: '複製', more: '更多', whatsapp: 'WhatsApp', telegram: 'Telegram', x: 'X', fb: 'FB' },
      shareTitle: '星辰手相 · 星星禮物',
      shareText: '送你一顆星辰手相星星！🎁 點開下方連結，就能免費查看今日手相運勢與精準手相解讀。',
      linkCopied: '已複製連結！', linkFail: '無法複製連結', shareCopied: '已複製訊息！請貼到 SNS 傳送。',
      previewNote: '上市前免費預覽 · 實際邀請統計與星星發放將於正式上線後串接。'
    }
  };
  function palmInviteCode() {
    var code = '';
    try { code = localStorage.getItem('bbsaju_ref_code') || ''; } catch (e) {}
    if (/^[A-Z0-9]{6}$/.test(code)) return code;
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', out = 'BB', i = 0;
    try {
      if (window.crypto && typeof window.crypto.getRandomValues === 'function') {
        var arr = new Uint32Array(4); window.crypto.getRandomValues(arr);
        for (i = 0; i < 4; i++) out += chars[arr[i] % chars.length];
      } else {
        for (i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)];
      }
    } catch (e) { for (i = 0; i < 4; i++) out += chars[Math.floor(Math.random() * chars.length)]; }
    try { localStorage.setItem('bbsaju_ref_code', out); } catch (e) {}
    return out;
  }
  function palmInviteUrl() { return 'https://songeum.bbsaju.com/?ref=' + encodeURIComponent(palmInviteCode()); }
  function palmInvitePayload() {
    var c = INVITE_SHARE_I18N[state.lang] || INVITE_SHARE_I18N.ko;
    return { title: c.shareTitle, text: c.shareText, url: palmInviteUrl() };
  }
  function palmShareHref(kind, p) {
    var enc = encodeURIComponent;
    var full = p.text + '\n' + p.url;
    if (kind === 'naver') return 'https://share.naver.com/web/shareView?url=' + enc(p.url) + '&title=' + enc(p.title);
    if (kind === 'line') return 'https://line.me/R/msg/text/?' + enc(full);
    if (kind === 'sms') return 'sms:?&body=' + enc(full);
    if (kind === 'whatsapp') return 'https://wa.me/?text=' + enc(full);
    if (kind === 'telegram') return 'https://t.me/share/url?url=' + enc(p.url) + '&text=' + enc(p.text);
    if (kind === 'x') return 'https://twitter.com/intent/tweet?text=' + enc(p.text) + '&url=' + enc(p.url);
    if (kind === 'fb') return 'https://www.facebook.com/sharer/sharer.php?u=' + enc(p.url);
    return '#';
  }
  function palmShareRowHtml() {
    var c = INVITE_SHARE_I18N[state.lang] || INVITE_SHARE_I18N.ko;
    var kinds = INVITE_SHARE_SETS[state.lang] || INVITE_SHARE_SETS.ko;
    var p = palmInvitePayload();
    return '<div class="invite-share-row" role="group" aria-label="' + esc(c.rowAria) + '">' + kinds.map(function (kind) {
      var badge = '<span class="invite-share-badge ' + kind + '" aria-hidden="true">' + (INVITE_SHARE_ICONS[kind] || '') + '</span>';
      var lab = '<span class="invite-share-label">' + esc(c.chips[kind] || '') + '</span>';
      if (PALM_SHARE_LINK_KINDS[kind]) {
        var ext = kind !== 'sms';
        return '<a class="invite-share-item" data-invite-share="' + kind + '" href="' + esc(palmShareHref(kind, p)) + '"' + (ext ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + badge + lab + '</a>';
      }
      return '<button class="invite-share-item" data-invite-share="' + kind + '" type="button">' + badge + lab + '</button>';
    }).join('') + '</div>';
  }
  function palmInviteHeroHtml(t) {
    var raw = String((t && t.sheetInviteBody) || '');
    var cut = raw.indexOf('</div><button');
    return cut > 0 ? raw.slice(0, cut + 6) : raw;
  }
  function buildInviteSheetBody(t) {
    var c = INVITE_SHARE_I18N[state.lang] || INVITE_SHARE_I18N.ko;
    var code = palmInviteCode();
    var link = palmInviteUrl();
    return palmInviteHeroHtml(t) +
      '<div class="invite-link-card">' +
        '<div class="invite-code-line"><span>' + esc(c.codeLabel) + '</span> <strong class="invite-code-val" id="inviteCodeText">' + esc(code) + '</strong></div>' +
        '<input class="invite-link-text" id="inviteLinkText" type="text" readonly value="' + esc(link) + '" aria-label="' + esc(c.linkAria) + '" />' +
      '</div>' +
      palmShareRowHtml() +
      '<p class="sheet-small" style="text-align:center">' + esc(c.previewNote) + '</p>';
  }
  function palmIsMobile() {
    try {
      return /Android|iPhone|iPad|iPod|Mobile|Windows Phone/i.test(navigator.userAgent || '') ||
        ((navigator.maxTouchPoints || 0) > 1 && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
    } catch (e) { return false; }
  }
  function palmCopyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return palmCopyTextFallback(text); });
    }
    return Promise.resolve(palmCopyTextFallback(text));
  }
  function palmCopyTextFallback(text) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', '');
      ta.style.position = 'fixed'; ta.style.top = '-1000px'; ta.style.left = '-1000px'; ta.style.opacity = '0';
      document.body.appendChild(ta); ta.focus(); ta.select(); ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return ok;
    } catch (e) { return false; }
  }
  function palmCopyInviteLink() {
    var c = INVITE_SHARE_I18N[state.lang] || INVITE_SHARE_I18N.ko;
    palmCopyText(palmInviteUrl()).then(function (ok) { toast(ok ? c.linkCopied : c.linkFail); });
  }
  function palmShareMore() {
    var c = INVITE_SHARE_I18N[state.lang] || INVITE_SHARE_I18N.ko;
    var p = palmInvitePayload();
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      return Promise.resolve(navigator.share({ title: p.title, text: p.text, url: p.url })).then(function () {}, function (err) {
        if (err && err.name === 'AbortError') return;
        palmCopyText(p.text + '\n' + p.url).then(function (ok) { toast(ok ? c.shareCopied : c.linkFail); });
      });
    }
    palmCopyText(p.text + '\n' + p.url).then(function (ok) { toast(ok ? c.shareCopied : c.linkFail); });
  }
  function onInviteShareClick(e) {
    var chip = e.target && e.target.closest ? e.target.closest('[data-invite-share]') : null;
    if (!chip) return;
    var kind = chip.getAttribute('data-invite-share');
    var c = INVITE_SHARE_I18N[state.lang] || INVITE_SHARE_I18N.ko;
    if (kind === 'copy') { e.preventDefault(); palmCopyInviteLink(); return; }
    if (kind === 'more') { e.preventDefault(); palmShareMore(); return; }
    if (kind === 'sms') {
      if (palmIsMobile()) return; /* sms:?&body=... 링크가 문자 앱을 열어요 */
      e.preventDefault();
      palmCopyText(palmInvitePayload().text + '\n' + palmInviteUrl()).then(function (ok) { toast(ok ? c.shareCopied : c.linkFail); });
      return;
    }
    /* 네이버·라인·왓츠앱·텔레그램·X·FB — 링크 이동은 기본 동작 그대로 */
  }

  function openSheet(type) {
    var t = T[state.lang];
    currentSheetType = type;
    if (type === 'login') openSheetContent(t.sheetLoginTitle, t.sheetLoginBody);
    else if (type === 'terms') openSheetContent(t.sheetTermsTitle, t.sheetTermsBody);
    else if (type === 'privacy') openSheetContent(t.sheetPrivacyTitle, t.sheetPrivacyBody);
    else if (type === 'invite') openSheetContent(t.sheetInviteTitle, buildInviteSheetBody(t));
    else if (type === 'install') openInstallSheet();
  }

  /* =========================================================
     ROUTER (v26) — hash URL + History API
     - 화면 전환마다 pushState 엔트리를 쌓는다 → Android·브라우저 뒤로가기가
       앱 밖으로 나가지 않고 이전 화면 / #home 으로 돌아간다.
     - 모달·바텀시트는 엔트리를 하나 더 쌓는다 → 뒤로가기 1번에 시트만 닫히고
       보던 화면(#result 등)에 그대로 머문다.
     - base #home(깊이 0)에서는 브라우저 기본 뒤로가기(사이트 이탈)를 막지 않는다.
     ========================================================= */
  var sheetClosing = false;
  var pendingSheetAction = null;
  var sheetScrollY = 0;

  function histState(view, sheet, depth) {
    return { bbs: true, view: view, sheet: !!sheet, depth: depth };
  }
  function depthOf() {
    var st = history.state;
    return (st && st.bbs && typeof st.depth === 'number') ? st.depth : 0;
  }
  function hashView() {
    var v = (location.hash || '').replace('#', '');
    return VIEWS.indexOf(v) !== -1 ? v : '';
  }

  function applyView() {
    var v = hashView();
    if (!v) {
      v = 'home';
      try { history.replaceState(histState('home', false, 0), '', '#home'); } catch (e) {}
    }
    if (v === 'result' && !state.result) {
      v = 'home';
      try { history.replaceState(histState('home', false, 0), '', '#home'); } catch (e) {}
    }
    var prev = state.view;
    if (prev && prev !== v && prev === '2027') state.y2027Sample = false; /* v30 : #2027 을 떠나면 샘플 미리보기 플래그 초기화 */
    if (prev && prev !== v && state.photo) clearPhoto();
    if (prev && prev !== v) clearCompatPhotos();
    state.view = v;

    $$('#main > .view').forEach(function (el) { el.hidden = true; });
    var targetEl = document.getElementById('view-' + (v === 'palm' ? 'capture' : v));
    if (targetEl) targetEl.hidden = false;

    renderChrome();
    if (v === 'home') renderHome();
    else if (v === 'palm') { state.mode = 'palm'; renderCapture(); }
    else if (v === 'daily') renderDaily();
    else if (v === 'result') renderResult();
    else if (v === 'archive') renderArchive();
    else if (v === 'compat') renderCompat();
    else if (v === '2027') render2027();
    renderFooter();
    window.scrollTo(0, 0);
  }

  /* ← 홈으로 · 브랜드 탭: 중간 엔트리를 쌓지 않고 base #home 엔트리로 되돌아간다
     (뒤로가기로 이전 화면이 되살아나는 일 없음 · #home 에서는 기본 이탈 동작 유지) */
  function goHome() {
    var wasSheet = sheetIsOpen();
    if (wasSheet) hideSheet();
    if (!wasSheet && state.view === 'home' && hashView() === 'home') { applyView(); return; }
    var d = depthOf();
    if (d > 0) { try { history.go(-d); return; } catch (e) {} }
    if (state.view !== 'home' || hashView() !== 'home') {
      try { history.pushState(histState('home', false, 1), '', '#home'); } catch (e) {}
      applyView();
    }
  }

  function go(view) {
    if (VIEWS.indexOf(view) === -1) view = 'home';
    if (view === 'result' && !state.result) view = 'home';
    if (view === 'home') { goHome(); return; }
    var wasSheet = sheetIsOpen();
    var d = wasSheet ? depthOf() : depthOf() + 1; /* 시트 위에서 이동하면 시트 엔트리를 새 화면으로 대체 */
    if (wasSheet) hideSheet();
    var st = history.state;
    if (!wasSheet && state.view === view && hashView() === view && st && st.bbs && !st.sheet) {
      applyView();
      return;
    }
    try {
      if (wasSheet) history.replaceState(histState(view, false, d), '', '#' + view);
      else history.pushState(histState(view, false, d), '', '#' + view);
    } catch (e) {}
    applyView();
  }

  function onPopState() {
    var st = history.state;
    var wasSheet = sheetIsOpen();
    if (st && st.bbs) {
      if (st.sheet) {
        /* 앞으로가기로 시트 엔트리에 도착한 경우: 내용은 이미 없으므로 시트만 닫는다 */
        if (wasSheet) hideSheet();
        return;
      }
      if (wasSheet) hideSheet();
      if (st.view !== state.view || hashView() !== st.view) applyView();
      /* 같은 화면에서 시트만 닫힌 경우: DOM·스크롤 위치를 그대로 둔다 */
      runPendingSheetAction();
      return;
    }
    /* 상태가 없는 레거시 해시 엔트리(주소창에 #daily 직접 입력 등) */
    if (wasSheet) hideSheet();
    var h = hashView();
    if (!h || (h === 'result' && !state.result)) {
      var back = (state.view && VIEWS.indexOf(state.view) !== -1) ? state.view : 'home';
      try { history.replaceState(histState(back === 'result' && !state.result ? 'home' : back, false, depthOf()), '', '#' + (back === 'result' && !state.result ? 'home' : back)); } catch (e) {}
      runPendingSheetAction();
      return;
    }
    try { history.replaceState(histState(h, false, h === 'home' ? 0 : 1), '', '#' + h); } catch (e) {}
    if (h !== state.view) applyView();
    else runPendingSheetAction();
  }

  function onHashChange() {
    var st = history.state;
    var h = hashView();
    /* pushState·popstate 로 이미 처리한 전환은 건너뛴다 */
    if (st && st.bbs && !st.sheet && st.view === (h || 'home')) return;
    onPopState();
  }

  function applyLang(lang) {
    state.lang = T[lang] ? lang : 'ko';
    try { localStorage.setItem(LS.lang, state.lang); } catch (e) {}
    try { setCommonLangCookie(state.lang); } catch (e) {}
    if (state.result) {
      var r = state.result;
      var rebuilt;
      if (r.source === 'manual' && r.manual) {
        rebuilt = buildManualResult(r.kind === 'palm-right' ? 'right' : 'left', r.manual);
      } else {
        rebuilt = buildResult(r.kind, state.lang, r.source);
      }
      rebuilt.id = r.id; rebuilt.date = r.date; rebuilt.savedAt = r.savedAt;
      state.result = rebuilt;
      state.lastResult = rebuilt;
      state.saved = !!r.savedAt;
    }
    applyView();
    /* 🌍 시트(로그인·초대)가 열린 채 언어를 바꾸면 새 언어로 다시 그린다 */
    if (sheetIsOpen() && (currentSheetType === 'invite' || currentSheetType === 'login')) { try { openSheet(currentSheetType); } catch (e) {} }
  }

  function closeLangMenu() {
    var menu = $('#langMenu'); if (menu) menu.classList.remove('open');
    var trig = $('#langTrigger'); if (trig) trig.setAttribute('aria-expanded', 'false');
  }

  /* =========================================================
     INIT
     ========================================================= */
  function init() {
    state.lang = resolveBootLang();
    try { localStorage.setItem(LS.lang, state.lang); } catch (e) {}
    try { setCommonLangCookie(state.lang); } catch (e) {}
    try { state.large = localStorage.getItem(LS.large) === '1'; } catch (e) {}
    document.documentElement.classList.toggle('large-text', state.large);
    document.documentElement.lang = T[state.lang].htmlLang;

    $('#brandBtn').addEventListener('click', function () { go('home'); });
    var topBig = $('#topBigBtn');
    if (topBig) topBig.addEventListener('click', toggleLargeText);
    syncTopBigBtn();

    /* 4개 언어 드롭다운 (한국어 · English · 日本語 · 繁體中文) */
    var langTrigger = $('#langTrigger'), langMenu = $('#langMenu');
    if (langTrigger && langMenu) {
      langTrigger.addEventListener('click', function (e) {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
        var open = langMenu.classList.toggle('open');
        langTrigger.setAttribute('aria-expanded', open ? 'true' : 'false');
      });
      langMenu.addEventListener('click', function (e) {
        if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
      });
      $$('.lang-option').forEach(function (btn) {
        btn.addEventListener('click', function (e) {
          if (e && typeof e.stopPropagation === 'function') e.stopPropagation();
          applyLang(btn.getAttribute('data-lang'));
          dropUrlLangParam();
        });
      });
    }
    document.addEventListener('click', closeLangMenu);

    $('#loginBtn').addEventListener('click', function () { openSheet('login'); });
    $('#sheetClose').addEventListener('click', closeSheet);
    $('#sheetBackdrop').addEventListener('click', function (e) { if (e.target && e.target.id === 'sheetBackdrop') closeSheet(); });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if (langMenu && langMenu.classList.contains('open')) { closeLangMenu(); return; }
      if (!$('#sheetBackdrop').hidden) closeSheet();
    });

    /* 🌍 초대 시트 공유 버튼 (언어별로 다시 그려지므로 위임 처리) */
    document.addEventListener('click', onInviteShareClick);

    /* delegated clicks for home install pill + data-go / data-sheet buttons across dynamic views */
    document.addEventListener('click', function (e) {
      var inst = e.target && e.target.closest ? e.target.closest('#homeInstallBtn') : null;
      if (inst) {
        e.preventDefault();
        handleInstallClick();
        return;
      }
      var tgt = e.target && e.target.closest ? e.target.closest('[data-go],[data-sheet]') : null;
      if (!tgt) return;
      if (tgt.hasAttribute('data-go')) {
        e.preventDefault();
        go(tgt.getAttribute('data-go'));
      } else if (tgt.hasAttribute('data-sheet')) {
        e.preventDefault();
        openSheet(tgt.getAttribute('data-sheet'));
      }
    });

    /* 내부 해시 링크(<a href="#palm">·<a href="#daily"> 등)도 pushState 라우터로 통일 */
    document.addEventListener('click', function (e) {
      var a = e.target && e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!a) return;
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button === 1) return;
      var hv = (a.getAttribute('href') || '').replace('#', '');
      if (VIEWS.indexOf(hv) === -1) return;
      e.preventDefault();
      go(hv);
    });

    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onHashChange);

    /* v26 : History API 라우팅 — 뒤로가기가 앱 밖으로 나가지 않도록 상태 엔트리를 맞춘다 */
    var initHash = hashView();
    try {
      if (initHash && initHash !== 'home' && initHash !== 'result') {
        /* 딥링크(#daily·#palm 등)로 바로 들어온 경우: 뒤로가기가 앱 이탈 대신 #home 이 되도록 base 엔트리를 깔아 둔다 */
        history.replaceState(histState('home', false, 0), '', '#home');
        history.pushState(histState(initHash, false, 1), '', '#' + initHash);
      } else {
        history.replaceState(histState('home', false, 0), '', '#home');
      }
    } catch (e) {}
    applyView();

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      window.addEventListener('load', function () {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  /* 🔙 v45: 뒤로가기·bfcache 복원 시 공통 쿠키 bb_lang 을 최우선으로 읽어 UI와 교차 앱 링크(href ?lang=)를 즉시 갱신 */
  window.addEventListener('pageshow', function (ev) {
    try {
      if (!ev.persisted && !isBackForwardNav()) return;
      var cookieLang = readCommonLangCookie();
      if (cookieLang && T[cookieLang]) {
        if (cookieLang !== state.lang) applyLang(cookieLang);
        else syncSisterLinks();
        /* 복원된 주소에 옛 ?lang= 이 남아 있으면 새로고침 때 쿠키를 덮지 않게 정리 */
        dropUrlLangParam();
      } else {
        syncSisterLinks();
      }
    } catch (e) {}
  });

  /* small debug surface for verification */
  window.__bbsongeum = {
    state: state,
    T: T,
    DEEP: DEEP,
    RESULT_CONTENT: RESULT_CONTENT,
    DAILY: DAILY,
    applyLang: applyLang,
    go: go,
    goHome: goHome,
    openSheet: openSheet,
    closeSheet: closeSheet,
    sheetIsOpen: sheetIsOpen,
    loadArchive: loadArchive,
    buildShareCard: buildShareCard,
    buildResult: buildResult,
    buildManualResult: buildManualResult,
    wrapLines: wrapLines,
    analyzePixels: analyzePixels,
    setEnhanceMode: setEnhanceMode,
    dailyFortuneFor: dailyFortuneFor,
    yearGanji: yearGanji,
    activeFortuneYear: activeFortuneYear,
    currentPalmReading: currentPalmReading,
    seoulYear: seoulYear,
    loadDailyType: loadDailyType,
    dailyTypeLine: dailyTypeLine,
    openDeepSheet: openDeepSheet,
    openPaySheet: openPaySheet,
    installSheetHtml: installSheetHtml,
    handleInstallClick: handleInstallClick,
    installState: function () { return { ready: !!deferredInstallPrompt, standalone: isStandaloneMode(), inApp: isInAppBrowser(), accepted: installAccepted, platform: installPlatform() }; }
  };
})();
