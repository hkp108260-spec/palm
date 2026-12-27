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
    saved: false,
    lastCard: null,
    compat: { me: null, other: null }, // 두 사람 손금 궁합 미리보기 — 메모리 전용, 저장 안 함
    compatMyHand: 'right',   // 궁합 '내 손금' 선택 손 — 'left' | 'right'
    compatOtherHand: 'right' // 궁합 '상대 손금' 선택 손 — 'left' | 'right'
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
      docDesc: '손바닥에 적힌 나만의 별 — 손금 사진 한 장으로 보는 정밀 손금 풀이. 얼굴 사진 안 받음 · 손금 사진은 서버에 저장하지 않고 분석 직후 바로 사라져요.',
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
      dailyDesc: '타고난 손금 × 오늘의 날씨 · 유형별 한 줄 + 빛나는 구역',
      compatTitle: '손금 궁합',
      compatDesc: '두 사람의 손금으로 보는 케미',
      y2027Title: '2027 정미년\n운 흐름',
      y2027Desc: '손금으로 보는 새해 강점·주의점',
      tagFree: '무료',
      tagStar1: '⭐ 별 1개 · 990원',
      tagCompat: '⭐ 별 2개 · 1,900원',
      tagY2027: '⭐ 별 1개 · 체험 가능',
      archiveTitle: '내 보관함',
      archiveDesc: function (n) { return n > 0 ? '저장한 풀이 ' + n + '개 · 사진은 저장 안 해요' : '저장한 풀이를 여기서 다시 볼 수 있어요'; },
      inviteTitle: '별 나눠주기',
      inviteDesc: '친구 1명마다 둘 다 ⭐ 별 1개 · 최대 5개',
      inviteBadge: '정식 오픈 시',
      installBtn: '📲 홈 화면에 추가',
      /* footer */
      footerTerms: '이용약관',
      footerPrivacy: '개인정보처리방침',
      footerDisclaimer: '본 손금 풀이는 AI 기반 전통 해석 참고용 콘텐츠이며, 의학적·과학적 진단이 아닙니다.',
      footerCopy: '© 2026 별별스튜디오 · 사진은 저장하지 않아요',
      /* capture */
      palmEyebrow: '✋ 내 손금 정밀 풀이',
      palmCaptureH: '손바닥을 안내선에 맞춰 주세요',
      palmCaptureSub: '손금 선이 잘 보이게 손을 펴 주세요',
      priceLabel: '⭐ 별 1개 · 990원',
      priceNote: '시안 미리보기 · 정식 오픈 시 결제',
      priceAria: '내 손금 정밀 풀이 요금 안내 보기',
      payTitle: '⭐ 내 손금 정밀 풀이 · 결제 예정 안내',
      payHeroPrice: '⭐ 별 1개 <small>(990원)</small>',
      payHeroText: '정식 오픈 시 ⭐ 별 1개(990원)로 내 손금 정밀 풀이가 열려요.',
      payDraftNote: '지금은 출시 전 <strong>시안 미리보기</strong>라 실제 결제 없이 그대로 체험할 수 있어요.',
      payItems: ['생명선·재물선·두뇌선·감정선 4선 정밀 풀이', '손금 사진은 분석 직후 바로 사라져요', '별별사주·별별타로와 같은 ⭐ 별 지갑을 함께 써요'],
      paySmall: '정식 오픈 시 ⭐ 별은 1개 990원 · 10+1개 9,900원이에요. 4선 심층 분석은 선별 각 별 1개(990원), 전체 묶음은 별 2개(1,900원)예요.',
      payContinue: '시안 미리보기로 계속 보기',
      resPriceChip: '⭐ 별 1개 (990원) · 시안 미리보기',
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
      demoBtnSub: '데모 손금으로 바로 결과 보기',
      protoNote: '지금은 출시 전 시안이라 <strong>데모 샘플 풀이</strong>로 보여드려요 · 정식 오픈 시 Gemini Vision AI가 손금 사진을 읽어요',
      privacyStrip: '얼굴 사진 안 받음 · 핸드폰 안에서만 미리 보기 · 시안 단계에서는 서버로 보내지 않아요 · 페이지를 나가면 사진은 즉시 삭제',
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
      demoChip: '데모 샘플 풀이',
      resultDemoNote: '✨ 지금은 <strong>데모 샘플 풀이</strong>예요 · 정식 오픈 시 Gemini Vision AI가 실제 사진을 분석해요',
      saveCard: '결과 카드 저장',
      saveArchive: '보관함에 저장',
      savedArchive: '보관함에 저장됨',
      deepQuickTitle: "4선 심층 바로가기", deepQuickSub: "보고 싶은 선을 바로 열어요", deepQuickBadge: "⭐ 별 1개 · 990원", deepQuickNames: {life:"생명선", money:"재물선", head:"두뇌선", heart:"감정선"},
      goDeep: '4선 심층 분석',
      goDeepSub: '선별 별 1개 · 990원부터',
      retakePalm: '다른 손 다시 보기',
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
      cardFooterPrivacy: '얼굴 사진 안 받음 · 손금 사진 저장 0',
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
        chip: '체험용 샘플',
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
        comparedToast: '체험용 샘플로 두 사람 궁합을 풀었어요',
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
        summary: '손금의 꾸준함과 차분한 회복 탄력이 2027년에 잘 어울리는 흐름이에요. 서두르는 봄보다 가을에 빛이 나요.',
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
        note: '데모 샘플 풀이 · 정식 오픈 시 내 손금으로 맞춤 분석해요',
        seasonHead: '계절별 흐름',
        btnPalm: '내 손금 보기'
      },
      /* sheets */
      sheetLoginTitle: '로그인',
      sheetLoginBody: '<div class="sheet-hero"><span class="sheet-emoji">✨</span><h3>정식 오픈 시 연결 예정이에요</h3><p>별별사주·별별타로와 같은 <strong>별별 계정</strong> 하나로 로그인할 수 있어요. 지금은 시안 체험이라 로그인 없이도 모든 메뉴를 눌러볼 수 있어요.</p></div><div class="auth-chips"><span>G Google</span><span>💬 카카오</span><span>✉️ 이메일</span></div><p class="sheet-small">정식 오픈 시 Supabase 인증으로 연결되고, ⭐ 별 지갑도 세 앱이 함께 써요.</p>',
      sheetTermsTitle: '이용약관',
      sheetTermsBody: '<h3>1. 서비스 성격</h3><p>별별손금은 AI가 전통 해석을 바탕으로 풀이하는 재미와 자기 성찰용 콘텐츠예요. 의학적·과학적 진단이나 법률·투자 조언이 아니에요.</p><h3>2. 이용과 요금</h3><p>만 14세 이상 누구나 오늘의 손금 기운(무료)와 체험용 샘플을 이용할 수 있어요. 내 손금 정밀 풀이는 ⭐ 별 1개(990원)로 열려요(정식 오픈 시). 4선 심층 분석은 선별 각 ⭐ 별 1개(990원), 4선 전체 묶음은 ⭐ 별 2개(1,900원)예요. 손금 궁합은 두 사람 손금 2장 비교로 ⭐ 별 2개(1,900원)예요. 별은 10+1개 9,900원으로 충전해요.</p><h3>3. 손금 사진 이용</h3><p>본인의 손금(손바닥) 사진만 올려 주세요. 얼굴 사진 안 받음. 손금 사진은 분석 후 바로 삭제합니다.</p><h3>4. 책임의 한계</h3><p>풀이 결과를 참고한 결정과 그 결과는 이용자 본인의 몫이에요.</p><h3>5. 문의</h3><p>help.bbstudio@gmail.com</p><p class="sheet-small">※ 시안용 약관 예시이며 정식 오픈 전에 전문가 검토를 거쳐 확정돼요.</p>',
      sheetPrivacyTitle: '개인정보처리방침',
      sheetPrivacyBody: '<div class="policy-highlight"><span>🔒</span><div><strong>얼굴 사진 안 받음 · 손금 사진 저장 0</strong><p>손금 사진은 서버에 저장하지 않습니다. 분석이 끝나는 순간 바로 사라져요. 결과 카드와 보관함에도 사진은 담기지 않아요.</p></div></div><h3>1. 손금 사진 처리</h3><ul><li>얼굴 사진 안 받음 — 손금(손바닥) 사진만 받아요.</li><li>선택한 손금 사진은 내 브라우저 안에서만 미리 보여요.</li><li>현재 시안 단계에서는 사진 파일이 서버로 전송·저장되지 않아요.</li><li>분석 직후와 페이지를 나가는 즉시 메모리에서 삭제돼요.</li><li>결과 카드(1080×1350)에는 풀이 결과만 담기고 사진은 들어가지 않아요.</li></ul><h3>2. 보관함</h3><ul><li>보관함에는 풀이 글자만 내 기기(localStorage)에 최대 50건 저장돼요.</li><li>사진은 보관함에 절대 저장되지 않아요.</li></ul><h3>3. 정식 오픈 시</h3><ul><li>실제 손금 사진 분석은 Google Gemini Vision API에 위탁하며, 전송한 손금 사진은 분석 직후 파기해요.</li><li>로그인 시 이메일 등 계정 정보를 Supabase에 안전하게 보관해요.</li></ul><h3>4. 문의</h3><p>help.bbstudio@gmail.com</p><p class="sheet-small">※ 시안용 예시이며 정식 오픈 전에 전문가 검토를 거쳐 확정돼요.</p>',
      sheetInviteTitle: '별 나눠주기',
      sheetInviteBody: '<div class="sheet-hero"><span class="sheet-emoji">🎁</span><h3>친구에게 별을 나눠주세요</h3><p>친구가 내 링크로 들어오면 <strong>둘 다 ⭐ 별 1개</strong>를 받아요. 초대한 쪽은 최대 5개까지 받을 수 있어요.</p></div><button class="btn primary" type="button" disabled>초대 링크 만들기 (정식 오픈 시)</button><p class="sheet-small">로그인이 열리면 바로 쓸 수 있어요.</p>',
      installHeroTitle: '홈 화면에 별별손금 추가하기', installNowBtn: '📲 지금 바로 추가하기', installNowNote: '버튼 한 번이면 홈 화면에 추가돼요.', toastInstalled: '✅ 홈 화면에 추가되었어요!', installInAppTitle: '지금은 앱 안 미리보기 창이에요', installInAppDesc: '오른쪽 위 ⋮ → Chrome에서 열기 후 홈 화면에 추가하면 돼요.', installOpenChrome: 'Chrome에서 열기',
      sheetInstallTitle: '홈 화면에 추가',
      sheetInstallBody: '<div class="install-steps"><h4>안드로이드 (Chrome)</h4><ol><li>오른쪽 위 <strong>⋮</strong> 메뉴를 눌러요.</li><li><strong>홈 화면에 추가</strong> 또는 <strong>앱 설치</strong>를 골라요.</li><li>이름을 확인하고 <strong>추가</strong>를 누르면 끝!</li></ol></div><div class="install-steps"><h4>아이폰 (Safari)</h4><ol><li>아래쪽 <strong>공유</strong> 버튼을 눌러요.</li><li><strong>홈 화면에 추가</strong>를 골라요.</li><li>오른쪽 위 <strong>추가</strong>를 누르면 끝!</li></ol></div><p class="sheet-small">에메랄드빛 황금 손바닥 아이콘이 홈 화면에 생겨요.</p>',
      sheetOk: '확인',
      deep: {
        eyebrow: '✨ 더 깊이 보는',
        title: '4선 심층 분석',
        sub: '선 하나하나를 더 깊이 — 핵심 요약·시기별 흐름·강점·함정·실전 체크리스트까지',
        moreLabel: '더 깊이 읽기',
        tipsLabel: '오늘부터 해볼 루틴',
        locked: function (n) { return '⭐ 별 ' + n + '개로 전체 심층 풀이가 열려요'; },
        sampleBtn: '체험 열어보기 (시안 미리보기)',
        sampleBtnAll: '4선 전체 체험 열어보기 (시안 미리보기)',
        sampleBtnOpened: '체험 중 · 시안 미리보기',
        sheetFoot: '정식 오픈 시 결제 후 전체가 열려요 · 지금은 시안 미리보기예요.',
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
        sub: '타고난 손금 × 오늘의 날씨가 만나는 포인트 · 무료',
        free: '무료',
        kwLabel: '오늘의 기운 키워드',
        luckLabel: '행운 행동',
        cautionLabel: '오늘의 주의',
        colorLabel: '추천 색상',
        ctaLead: '내 손금 제대로 보고 싶다면?',
        ctaBtn: '⭐1 정밀 손금 보기',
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
        typeSub: "손금은 고정된 지도, 오늘의 기운(일진)은 매일 달라지는 날씨예요. 내 손금 유형을 고르면 오늘의 한 줄이 바로 바뀌어요.",
        typeLineLabel: "오늘의 한 줄",
        typeToast: "내 손금 유형을 저장했어요",
        types: [ {id:"life",emoji:"🌿",name:"생명선 진한 형",desc:"체력·생활 에너지"}, {id:"wealth",emoji:"🪙",name:"재물선 곧은 형",desc:"실속·재물 감각"}, {id:"head",emoji:"🧭",name:"두뇌선 직선 형",desc:"집중·분석력"}, {id:"heart",emoji:"💗",name:"감정선 부드러운 형",desc:"공감·인연"} ],
        typeLines: { life:"생명선이 진한 당신, 오늘은 ‘{kw}’ 기운이에요. 무리하기보다 물 한 잔과 10분 산책으로 체력을 채우면 하루가 잘 굴러가요.", wealth:"재물선이 곧은 당신, 오늘은 ‘{kw}’ 기운이에요. 작은 지출 하나만 점검해도 실속이 차곡차곡 쌓이는 날이에요.", head:"두뇌선이 직선인 당신, 오늘은 ‘{kw}’ 기운이에요. 할 일 하나만 골라 25분 집중하면 막혔던 일이 술술 풀려요.", heart:"감정선이 부드러운 당신, 오늘은 ‘{kw}’ 기운이에요. 먼저 건네는 안부 한 마디가 좋은 인연을 이어 줘요." },
        mountTitle: "오늘 빛나는 손바닥 구역",
        mountWhereLabel: "위치",
        mountMeaningLabel: "뜻",
        mountRoutineLabel: "오늘의 10초 지압·행동",
        mounts: [ {name:"목성구",where:"검지 아래 도톰한 곳",meaning:"리더십·자신감",routine:"엄지로 검지 아래를 10초 천천히 눌러요. 오늘은 먼저 제안하는 쪽이 잘 맞아요."}, {name:"태양구",where:"약지 아래 도톰한 곳",meaning:"인정·표현",routine:"약지 아래를 10초 지그시 누르고, 고마웠던 일 한 가지를 소리 내어 말해 보세요."}, {name:"수성구",where:"새끼손가락 아래 도톰한 곳",meaning:"대화·재치",routine:"새끼손가락 아래를 10초 눌러요. 오늘은 그냥 넘길 말을 한 번 더 다정하게 꺼내 보세요."}, {name:"금성구",where:"엄지 아래 도톰한 곳",meaning:"인연·따뜻함",routine:"엄지 아래를 손바닥으로 10초 감싸요. 소중한 사람에게 안부 한 마디를 보내 보세요."}, {name:"월구",where:"손바닥 바깥쪽 아래",meaning:"감성·상상",routine:"손바닥 바깥쪽을 10초 쓸어 주세요. 떠오른 좋은 생각 하나를 메모해 둬요."} ],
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
      docDesc: 'Your own star, written on your palm — a precision palm reading from one palm photo. No face photos · palm photos are never stored and vanish right after analysis.',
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
      dailyDesc: 'Your palm × today’s weather · a type line + shining zone',
      compatTitle: 'Palm Match',
      compatDesc: 'Chemistry read from two palms',
      y2027Title: '2027 Flow',
      y2027Desc: 'Your year ahead: strengths & care points',
      tagFree: 'Free',
      tagStar1: '⭐ 1 Star · ₩990',
      tagCompat: '⭐ 2 Stars · ₩1,900',
      tagY2027: '⭐ 1 Star · Trial',
      archiveTitle: 'My Archive',
      archiveDesc: function (n) { return n > 0 ? n + ' saved reading' + (n > 1 ? 's' : '') + ' · no photos' : 'Your saved readings come back here'; },
      inviteTitle: 'Share a Star',
      inviteDesc: 'Both get ⭐ 1 Star per friend · up to 5',
      inviteBadge: 'At launch',
      installBtn: '📲 Add to Home Screen',
      footerTerms: 'Terms of Use',
      footerPrivacy: 'Privacy Policy',
      footerDisclaimer: 'This palm reading is AI-generated reference content based on traditional interpretation, not medical or scientific advice.',
      footerCopy: '© 2026 Byeolbyeol Studio · We never store your photos',
      palmEyebrow: '✋ My Precision Palm Reading',
      palmCaptureH: 'Fit your palm inside the guide',
      palmCaptureSub: 'Open your hand so the lines show clearly',
      priceLabel: '⭐ 1 Star · ₩990',
      priceNote: 'Draft preview · paid at official launch',
      priceAria: 'See pricing for My Precision Palm Reading',
      payTitle: '⭐ My Precision Palm Reading · Planned Payment',
      payHeroPrice: '⭐ 1 Star <small>(₩990)</small>',
      payHeroText: 'At official launch, My Precision Palm Reading opens with ⭐ 1 Star (₩990).',
      payDraftNote: 'This is a pre-launch <strong>draft preview</strong>, so you can try it now without any payment.',
      payItems: ['Life, Wealth, Head and Heart lines in detail', 'Your palm photo disappears right after the reading', 'The same ⭐ Star wallet works across Byeolbyeol Saju and Byeolbyeol Tarot'],
      paySmall: 'At launch, Stars are ₩990 for 1 · ₩9,900 for 10+1. Deep dives are ⭐ 1 Star (₩990) per line, or ⭐ 2 Stars (₩1,900) for the full bundle.',
      payContinue: 'Continue with draft preview',
      resPriceChip: '⭐ 1 Star (₩990) · Draft preview',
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
      demoBtnSub: 'See a demo palm result right away',
      protoNote: 'This pre-launch draft shows a <strong>demo sample reading</strong> · Gemini Vision AI will read real palm photos at launch',
      privacyStrip: 'No face photos · preview stays on your phone · not sent to a server in this draft · photo is deleted the moment you leave',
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
      demoChip: 'Demo sample',
      resultDemoNote: '✨ This is a <strong>demo sample reading</strong> · Gemini Vision AI will analyse real photos at launch',
      saveCard: 'Save result card',
      saveArchive: 'Save to Archive',
      savedArchive: 'Saved to Archive',
      deepQuickTitle: "Jump to a deep dive", deepQuickSub: "Tap a line to open it right away", deepQuickBadge: "⭐ 1 Star · ₩990", deepQuickNames: {life:"Life Line", money:"Wealth Line", head:"Head Line", heart:"Heart Line"},
      goDeep: 'Four-Line Deep Analysis',
      goDeepSub: '⭐ 1 Star · from ₩990',
      retakePalm: 'Retake the other hand',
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
      cardFooterPrivacy: 'No face photos · 0 palm photos stored',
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
        chip: 'Sample preview',
        heading: 'Chemistry read from two palms',
        sub: 'One smiles first, the other follows a beat later',
        priceBadge: '⭐ 2 Stars · ₩1,900',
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
        compareSub: '⭐ 2 Stars · ₩1,900 · paid at launch',
        comparedToast: 'Read your palm match with the sample preview',
        needBoth: 'Add both palm photos to start the comparison',
        otherGuide: 'Add the other person’s palm photo',
        payTitle: '⭐ Palm Match · Planned payment notice',
        payHeroPrice: '⭐ 2 Stars <small>(₩1,900)</small>',
        payHeroText: 'At launch, the two-palm match opens for ⭐ 2 Stars (₩1,900).',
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
        summary: 'The steadiness of your palm and your calm powers of recovery suit 2027 well. You shine more in autumn than in a hurried spring.',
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
        note: 'Demo sample reading · at launch, analysed from your own palm',
        seasonHead: 'Season by season',
        btnPalm: 'My palm reading'
      },
      sheetLoginTitle: 'Sign in',
      sheetLoginBody: '<div class="sheet-hero"><span class="sheet-emoji">✨</span><h3>Connected at official launch</h3><p>One <strong>Byeolbyeol account</strong> signs you in to Byeolbyeol Saju, Byeolbyeol Tarot and Byeolbyeol Palm. This is a draft, so every menu works without signing in.</p></div><div class="auth-chips"><span>G Google</span><span>💬 Kakao</span><span>✉️ Email</span></div><p class="sheet-small">At launch this connects through Supabase auth, and the ⭐ Star wallet is shared by all three apps.</p>',
      sheetTermsTitle: 'Terms of Use',
      sheetTermsBody: '<h3>1. Nature of the service</h3><p>Byeolbyeol Palm is AI-based content for fun and self-reflection, grounded in traditional interpretation. It is not medical, scientific, legal or investment advice.</p><h3>2. Use and pricing</h3><p>Anyone aged 14 or older can use Today’s Palm Energy (free) and the trial samples. My Precision Palm Reading opens with ⭐ 1 Star (₩990) at launch. Deep dives are ⭐ 1 Star (₩990) per line, or ⭐ 2 Stars (₩1,900) for all four in one bundle. Palm Match compares two palms for ⭐ 2 Stars (₩1,900). Stars top up at 10+1 for ₩9,900.</p><h3>3. Palm photos</h3><p>Please upload only your own palm photo. No face photos accepted. Palm photos are deleted immediately after analysis.</p><h3>4. Limitation of liability</h3><p>Decisions made with the reading and their outcomes are the user’s own.</p><h3>5. Contact</h3><p>help.bbstudio@gmail.com</p><p class="sheet-small">※ Draft terms for this prototype; final wording will be reviewed before launch.</p>',
      sheetPrivacyTitle: 'Privacy Policy',
      sheetPrivacyBody: '<div class="policy-highlight"><span>🔒</span><div><strong>No face photos · 0 palm photos stored</strong><p>Palm photos are never stored on a server. They vanish the moment the reading ends. Neither the result card nor the archive holds a photo.</p></div></div><h3>1. Palm photo handling</h3><ul><li>No face photos — we only accept palm (hand) photos.</li><li>Your selected palm photo is previewed inside your browser only.</li><li>In this draft, the photo file is never sent to or stored on a server.</li><li>It is removed from memory right after the reading and as soon as you leave the page.</li><li>The result card (1080×1350) contains only the reading, never the photo.</li></ul><h3>2. Archive</h3><ul><li>The archive stores reading text only, on your device (localStorage), up to 50 items.</li><li>Photos are never saved in the archive.</li></ul><h3>3. At official launch</h3><ul><li>Real palm photo analysis will be entrusted to the Google Gemini Vision API, and photos sent are discarded right after analysis.</li><li>On sign-in, account details such as email are kept securely in Supabase.</li></ul><h3>4. Contact</h3><p>help.bbstudio@gmail.com</p><p class="sheet-small">※ Draft policy for this prototype; final wording will be reviewed before launch.</p>',
      sheetInviteTitle: 'Share a Star',
      sheetInviteBody: '<div class="sheet-hero"><span class="sheet-emoji">🎁</span><h3>Share a star with a friend</h3><p>When a friend joins through your link, <strong>you both get ⭐ 1 Star</strong>. The inviter earns up to 5.</p></div><button class="btn primary" type="button" disabled>Create invite link (at launch)</button><p class="sheet-small">Available as soon as sign-in opens.</p>',
      installHeroTitle: 'Add Byeolbyeol Palm to your home screen', installNowBtn: '📲 Add it now', installNowNote: 'One tap adds it to your Home Screen.', toastInstalled: '✅ Added to your Home Screen!', installInAppTitle: 'You’re in an in-app preview', installInAppDesc: 'Tap ⋮ → Open in Chrome, then add it to your Home Screen.', installOpenChrome: 'Open in Chrome',
      sheetInstallTitle: 'Add to Home Screen',
      sheetInstallBody: '<div class="install-steps"><h4>Android (Chrome)</h4><ol><li>Tap the <strong>⋮</strong> menu at the top right.</li><li>Choose <strong>Add to Home screen</strong> or <strong>Install app</strong>.</li><li>Confirm the name and tap <strong>Add</strong>.</li></ol></div><div class="install-steps"><h4>iPhone (Safari)</h4><ol><li>Tap the <strong>Share</strong> button at the bottom.</li><li>Choose <strong>Add to Home Screen</strong>.</li><li>Tap <strong>Add</strong> at the top right.</li></ol></div><p class="sheet-small">An emerald-and-gold palm icon will appear on your home screen.</p>',
      sheetOk: 'OK',
      deep: {
        eyebrow: '✨ Go Deeper',
        title: 'Four-Line Deep Analysis',
        sub: 'One line at a time — hook, timing, strengths, traps and a hands-on checklist',
        moreLabel: 'Deeper read',
        tipsLabel: 'Routine to start today',
        locked: function (n) { return 'Open the full deep dive with ⭐ ' + n + (n > 1 ? ' Stars' : ' Star'); },
        sampleBtn: 'Try it now (draft preview)',
        sampleBtnAll: 'Open all four previews (draft)',
        sampleBtnOpened: 'Preview open · draft',
        sheetFoot: 'At launch the full deep dive opens after payment · this is a pre-launch draft preview.',
        bundleName: 'All Four Deep Dives',
        bundleDesc: 'Life · Wealth · Head · Heart deep dives in one bundle',
        bundleStrike: '3,960 KRW if bought separately',
        bundleSale: '1,900 KRW for all four!',
        bundlePrice: '⭐ 2 Stars · ₩1,900',
        bundleSave: 'Save 52% · all four at once',
        bundleSheetNote: 'Four deep dives bought separately cost 4 Stars (3,960 KRW); in one bundle they are 2 Stars (1,900 KRW).',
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
        sub: 'Your innate palm × today’s weather — free daily points',
        free: 'Free',
        kwLabel: 'Today’s vibe keyword',
        luckLabel: 'Lucky action',
        cautionLabel: 'One caution',
        colorLabel: 'Lucky color',
        ctaLead: 'Want to read your real palm?',
        ctaBtn: '⭐1 Precision Palm Reading',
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
        typeSub: "Your palm is a fixed map; today’s energy (iljin) is the weather that changes daily. Pick your palm type and today’s line updates right away.",
        typeLineLabel: "Today’s line",
        typeToast: "Saved your palm type",
        types: [ {id:"life",emoji:"🌿",name:"Deep Life Line",desc:"Stamina · daily energy"}, {id:"wealth",emoji:"🪙",name:"Straight Wealth Line",desc:"Practical · money sense"}, {id:"head",emoji:"🧭",name:"Straight Head Line",desc:"Focus · analysis"}, {id:"heart",emoji:"💗",name:"Soft Heart Line",desc:"Empathy · connection"} ],
        typeLines: { life:"With your deep Life Line, today’s energy is “{kw}”. Keep a steady pace — a glass of water and a 10-minute walk will keep your energy up.", wealth:"With your straight Wealth Line, today’s energy is “{kw}”. Check one small expense and your practical side pays off today.", head:"With your straight Head Line, today’s energy is “{kw}”. Pick one task and focus for 25 minutes — the block will clear.", heart:"With your soft Heart Line, today’s energy is “{kw}”. A warm first hello keeps a good connection close today." },
        mountTitle: "Today’s Shining Palm Zone",
        mountWhereLabel: "Where",
        mountMeaningLabel: "Meaning",
        mountRoutineLabel: "Today’s 10-second routine",
        mounts: [ {name:"Mount of Jupiter",where:"the padded spot below the index finger",meaning:"Leadership · confidence",routine:"Press below your index finger with your thumb for 10 seconds. Speaking up first works in your favour today."}, {name:"Mount of Sun",where:"the padded spot below the ring finger",meaning:"Recognition · expression",routine:"Press gently below your ring finger for 10 seconds, then say one thing you are grateful for out loud."}, {name:"Mount of Mercury",where:"the padded spot below the little finger",meaning:"Conversation · wit",routine:"Press below your little finger for 10 seconds. Say the line you would normally skip, a little more warmly."}, {name:"Mount of Venus",where:"the padded base of the thumb",meaning:"Connection · warmth",routine:"Cup the base of your thumb for 10 seconds, then send a short hello to someone you care about."}, {name:"Mount of Moon",where:"the outer lower edge of the palm",meaning:"Sensibility · imagination",routine:"Stroke the outer edge of your palm for 10 seconds and jot down one good idea that comes up."} ],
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
      "docDesc": "手のひらに書かれたわたしだけの星 — 手のひら写真1枚で見る精密手相占い。顔写真は不要・手相写真はサーバーに保存せず分析後すぐに消えます。",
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
      "dailyDesc": "生まれ持った手相 × 今日の天気 · タイプ別のひと言＋輝くゾーン",
      "compatTitle": "手相相性",
      "compatDesc": "二人の手相で見る相性",
      "y2027Title": "2027 丁未年\n運の流れ",
      "y2027Desc": "手相で見る新年の強み・注意点",
      "tagFree": "無料",
      "tagStar1": "⭐ 星1個 · 990ウォン",
      "tagCompat": "⭐ 星2個 · 1,900ウォン",
      "tagY2027": "⭐ 星1個 · 体験可",
      "archiveTitle": "保存ボックス",
      "archiveDesc": function (n) { return n > 0 ? '保存した鑑定 ' + n + '件 · 写真は保存しません' : '保存した鑑定はここでいつでも読み返せます'; },
      "inviteTitle": "星をシェア",
      "inviteDesc": "友だち1人につき二人とも ⭐ 星1個 · 最大5個",
      "inviteBadge": "正式オープン時",
      "installBtn": "📲 ホーム画面に追加",
      "footerTerms": "利用規約",
      "footerPrivacy": "プライバシーポリシー",
      "footerDisclaimer": "本手相鑑定はAIを活用した伝統解釈ベースの参考コンテンツであり、医学的・科学的な診断ではありません。",
      "footerCopy": "© 2026 星々スタジオ · 写真は保存しません",
      "palmEyebrow": "✋ 自分の手相を精密鑑定",
      "palmCaptureH": "手のひらをガイドに合わせてください",
      "palmCaptureSub": "手相の線がよく見えるように手を広げてください",
      "priceLabel": "⭐ 星1個 · 990ウォン",
      "priceNote": "試作プレビュー · 正式オープン時に決済",
      "priceAria": "自分の手相精密鑑定の料金案内を見る",
      "payTitle": "⭐ 自分の手相精密鑑定 · 決済予定のご案内",
      "payHeroPrice": "⭐ 星1個 <small>(990ウォン)</small>",
      "payHeroText": "正式オープン時、⭐ 星1個（990ウォン）で自分の手相精密鑑定がひらきます。",
      "payDraftNote": "いまはリリース前の<strong>試作プレビュー</strong>なので、実際の決済なしでそのまま体験できます。",
      "payItems": ["生命線・財運線・頭脳線・感情線の4本を精密鑑定", "手相写真は分析後すぐに消えます", "星々四柱・星々タロットと同じ ⭐ 星ウォレットを一緒に使えます"],
      "paySmall": "正式オープン時、⭐ 星は1個990ウォン · 10+1個9,900ウォンです。4本の深掘り分析は線ごとに各星1個（990ウォン）、全部まとめると星2個（1,900ウォン）です。",
      "payContinue": "試作プレビューで続きを見る",
      "resPriceChip": "⭐ 星1個 (990ウォン) · 試作プレビュー",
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
      "demoBtnSub": "デモの手相で結果をすぐ見る",
      "protoNote": "いまはリリース前の試作なので<strong>デモサンプル鑑定</strong>をお見せしています · 正式オープン時はGemini Vision AIが手相写真を読みます",
      "privacyStrip": "顔写真は不要 · スマホの中だけでプレビュー · 試作段階ではサーバーに送りません · ページを離れると写真はすぐ削除",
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
      "demoChip": "デモサンプル鑑定",
      "resultDemoNote": "✨ いまは<strong>デモサンプル鑑定</strong>です · 正式オープン時はGemini Vision AIが実際の写真を分析します",
      "saveCard": "結果カードを保存",
      "saveArchive": "保存ボックスに保存",
      "savedArchive": "保存ボックスに保存済み",
      "deepQuickTitle": "4線の深掘りへすぐ", "deepQuickSub": "見たい線をすぐ開けます", "deepQuickBadge": "⭐ 星1個 · 990ウォン", "deepQuickNames": {"life":"生命線", "money":"財運線", "head":"頭脳線", "heart":"感情線"},
      "goDeep": "4本の深掘り分析",
      "goDeepSub": "線ごとに星1個 · 990ウォンから",
      "retakePalm": "別の手をもう一度見る",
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
      "cardFooterPrivacy": "顔写真は不要 · 手相写真の保存は0",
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
        "chip": "お試しサンプル",
        "heading": "二人の手相で見る相性",
        "sub": "一人は先に笑い、一人はワンテンポ遅れて笑う組み合わせ",
        "priceBadge": "⭐ 星2個 · 1,900ウォン",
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
        "compareSub": "⭐ 星2個 · 1,900ウォン · 正式オープン時に決済",
        "comparedToast": "お試しサンプルで二人の手相相性を読み解きました",
        "needBoth": "二人の手相写真を追加すると比較を始めます",
        "otherGuide": "相手の手相写真を追加してください",
        "payTitle": "⭐ 手相相性 · 決済予定のご案内",
        "payHeroPrice": "⭐ 星2個 <small>(1,900ウォン)</small>",
        "payHeroText": "正式オープン時は ⭐ 星2個（1,900ウォン）で二人の手相相性がひらきます。",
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
        "summary": "手相の粘り強さと穏やかな回復力は2027年によく合う流れです。急ぐ春よりも秋に光ります。",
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
        "note": "デモサンプル鑑定 · 正式オープン時は自分の手相で個別分析します",
        "seasonHead": "季節ごとの流れ",
        "btnPalm": "自分の手相を見る"
      },
      "sheetLoginTitle": "ログイン",
      "sheetLoginBody": "<div class=\"sheet-hero\"><span class=\"sheet-emoji\">✨</span><h3>正式オープン時に連携予定です</h3><p>星々四柱・星々タロットと同じ<strong>星々アカウント</strong>ひとつでログインできます。いまは試作体験なので、ログインなしでもすべてのメニューを試せます。</p></div><div class=\"auth-chips\"><span>G Google</span><span>💬 Kakao</span><span>✉️ メール</span></div><p class=\"sheet-small\">正式オープン時はSupabase認証で連携し、⭐ 星ウォレットも3つのアプリで共通です。</p>",
      "sheetTermsTitle": "利用規約",
      "sheetTermsBody": "<h3>1. サービスの性質</h3><p>星々手相はAIを活用し、伝統的な解釈に基づいて鑑定する楽しみと自己省察のためのコンテンツです。医学的・科学的な診断や法律・投資の助言ではありません。</p><h3>2. 利用と料金</h3><p>満14歳以上の方ならどなたでも、今日の手相エネルギー（無料）とお試しサンプルを利用できます。自分の手相精密鑑定は ⭐ 星1個（990ウォン）でひらきます（正式オープン時）。4本の深掘り分析は線ごとに各 ⭐ 星1個（990ウォン）、4本まとめると ⭐ 星2個（1,900ウォン）です。手相相性は二人の手相2枚の比較で ⭐ 星2個（1,900ウォン）です。星は10+1個9,900ウォンでチャージします。</p><h3>3. 手相写真の利用</h3><p>ご本人の手相（手のひら）写真のみアップロードしてください。顔写真は不要です。手相写真は分析後すぐに削除します。</p><h3>4. 責任の限界</h3><p>鑑定結果を参考にした決定とその結果はご利用者ご本人の責任です。</p><h3>5. お問い合わせ</h3><p>help.bbstudio@gmail.com</p><p class=\"sheet-small\">※ 試作用の規約例であり、正式オープン前に専門家のレビューを経て確定します。</p>",
      "sheetPrivacyTitle": "プライバシーポリシー",
      "sheetPrivacyBody": "<div class=\"policy-highlight\"><span>🔒</span><div><strong>顔写真は不要 · 手相写真の保存は0</strong><p>手相写真はサーバーに保存しません。分析が終わる瞬間にすぐ消えます。結果カードや保存ボックスにも写真は入りません。</p></div></div><h3>1. 手相写真の扱い</h3><ul><li>顔写真は不要 — 手相（手のひら）写真だけを受け付けます。</li><li>選んだ手相写真はご自身のブラウザの中だけでプレビューされます。</li><li>現在の試作段階では、写真ファイルがサーバーに送信・保存されることはありません。</li><li>分析直後、ページを離れた瞬間にメモリから削除されます。</li><li>結果カード（1080×1350）に入るのは鑑定結果だけで、写真は入りません。</li></ul><h3>2. 保存ボックス</h3><ul><li>保存ボックスには鑑定の文字だけを端末（localStorage）に最大50件保存します。</li><li>写真が保存ボックスに保存されることは決してありません。</li></ul><h3>3. 正式オープン時</h3><ul><li>実際の手相写真の分析はGoogle Gemini Vision APIに委託し、送信した手相写真は分析直後に破棄します。</li><li>ログイン時はメールなどのアカウント情報をSupabaseに安全に保管します。</li></ul><h3>4. お問い合わせ</h3><p>help.bbstudio@gmail.com</p><p class=\"sheet-small\">※ 試作用の例であり、正式オープン前に専門家のレビューを経て確定します。</p>",
      "sheetInviteTitle": "星をシェア",
      "sheetInviteBody": "<div class=\"sheet-hero\"><span class=\"sheet-emoji\">🎁</span><h3>友だちに星をシェアしましょう</h3><p>友だちが私のリンクから入ると<strong>二人とも ⭐ 星1個</strong>をもらえます。招待した側は最大5個まで受け取れます。</p></div><button class=\"btn primary\" type=\"button\" disabled>招待リンクを作る（正式オープン時）</button><p class=\"sheet-small\">ログインがひらいたらすぐ使えます。</p>",
      "installHeroTitle": "星々手相をホーム画面に追加", "installNowBtn": "📲 今すぐ追加する", "installNowNote": "1回タップするだけでホーム画面に追加されます。", "toastInstalled": "✅ ホーム画面に追加しました！", "installInAppTitle": "アプリ内のプレビューで開いています", "installInAppDesc": "右上の ⋮ →「Chrome で開く」を選んでから、ホーム画面に追加してください。", "installOpenChrome": "Chrome で開く",
      "sheetInstallTitle": "ホーム画面に追加",
      "sheetInstallBody": "<div class=\"install-steps\"><h4>Android（Chrome）</h4><ol><li>右上の <strong>⋮</strong> メニューを押します。</li><li><strong>ホーム画面に追加</strong> または <strong>アプリをインストール</strong> を選びます。</li><li>名前を確認して <strong>追加</strong> を押せば完了！</li></ol></div><div class=\"install-steps\"><h4>iPhone（Safari）</h4><ol><li>下の <strong>共有</strong> ボタンを押します。</li><li><strong>ホーム画面に追加</strong> を選びます。</li><li>右上の <strong>追加</strong> を押せば完了！</li></ol></div><p class=\"sheet-small\">エメラルド色に輝く金色の手のひらアイコンがホーム画面に現れます。</p>",
      "sheetOk": "OK",
      "deep": {
        "eyebrow": "✨ もっと深く見る",
        "title": "4本の深掘り分析",
        "sub": "線を1本ずつもっと深く — 要点・時期ごとの流れ・強み・落とし穴・実践チェックリストまで",
        "moreLabel": "もっと深く読む",
        "tipsLabel": "今日から試すルーティン",
        "locked": function (n) { return '⭐ 星' + n + '個で全体の深掘り鑑定がひらきます'; },
        "sampleBtn": "体験で開いてみる（試作プレビュー）",
        "sampleBtnAll": "4本ぜんぶ体験で開いてみる（試作プレビュー）",
        "sampleBtnOpened": "体験中 · 試作プレビュー",
        "sheetFoot": "正式オープン時は決済後に全体がひらきます · いまは試作プレビューです。",
        "bundleName": "4本ぜんぶ深掘りセット",
        "bundleDesc": "生命線・財運線・頭脳線・感情線の深掘りをまとめて",
        "bundleStrike": "別々に見ると3,960ウォン",
        "bundleSale": "まとめて1,900ウォン！",
        "bundlePrice": "⭐ 星2個 · 1,900ウォン",
        "bundleSave": "52%お得 · 4本まとめて",
        "bundleSheetNote": "4本の深掘りを別々に見ると星4個（3,960ウォン）、まとめると星2個（1,900ウォン）です。",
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
        "sub": "生まれ持った手相 × 今日の天気が出会うポイント · 無料",
        "free": "無料",
        "kwLabel": "今日の気のキーワード",
        "luckLabel": "ラッキー行動",
        "cautionLabel": "今日の注意",
        "colorLabel": "おすすめの色",
        "ctaLead": "自分の手相をちゃんと見たいなら？",
        "ctaBtn": "⭐1 精密手相鑑定を見る",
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
        typeSub: "手相は変わらない地図、今日の気（日辰）は毎日変わる天気。タイプを選ぶと今日のひとことがすぐに変わります。",
        typeLineLabel: "今日のひとこと",
        typeToast: "手相タイプを保存しました",
        types: [ {id:"life",emoji:"🌿",name:"生命線 濃いタイプ",desc:"体力・生活エネルギー"}, {id:"wealth",emoji:"🪙",name:"財運線 まっすぐタイプ",desc:"堅実・お金の感覚"}, {id:"head",emoji:"🧭",name:"頭脳線 直線タイプ",desc:"集中・分析力"}, {id:"heart",emoji:"💗",name:"感情線 やわらかタイプ",desc:"共感・ご縁"} ],
        typeLines: { life:"生命線が濃いあなた、今日は「{kw}」の気。無理をせず、水を一杯と10分の散歩で体力を満たすと一日がうまく回ります。", wealth:"財運線がまっすぐなあなた、今日は「{kw}」の気。小さな出費を一つ見直すだけで堅実な貯まりが出る日です。", head:"頭脳線が直線のあなた、今日は「{kw}」の気。やることを一つ選んで25分集中すると、詰まっていたことがほどけます。", heart:"感情線がやわらかなあなた、今日は「{kw}」の気。先にひと声かける一言が、良いご縁をつなぎます。" },
        mountTitle: "今日輝く手のひらゾーン",
        mountWhereLabel: "場所",
        mountMeaningLabel: "意味",
        mountRoutineLabel: "今日の10秒ルーティン",
        mounts: [ {name:"木星丘",where:"人差し指の下のぷっくりした所",meaning:"リーダーシップ・自信",routine:"親指で人差し指の下を10秒ゆっくり押します。今日は先に提案する側がよく回ります。"}, {name:"太陽丘",where:"薬指の下のぷっくりした所",meaning:"承認・表現",routine:"薬指の下を10秒そっと押して、感謝したいことを一つ声に出してみましょう。"}, {name:"水星丘",where:"小指の下のぷっくりした所",meaning:"会話・機知",routine:"小指の下を10秒押します。言いかけて飲み込む言葉を一つ、やさしく伝えてみて。"}, {name:"金星丘",where:"親指の下のぷっくりした所",meaning:"ご縁・あたたかさ",routine:"親指の下を手のひらで10秒包み、大切な人にひと言だけ安否を送りましょう。"}, {name:"月丘",where:"手のひらの外側の下",meaning:"感性・想像",routine:"手のひらの外側を10秒なでて、浮かんだ良い考えを一つメモしておきましょう。"} ],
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
      "docDesc": "手心上寫著屬於我的星——一張手心照片就能看的精密手相解讀。不收人臉照片・手相照片不存到伺服器，分析後立即消失。",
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
      "dailyDesc": "天生手相 × 今日天氣 · 類型一句話＋今日發亮區域",
      "compatTitle": "手相速配",
      "compatDesc": "從兩個人的手相看默契",
      "y2027Title": "2027 丁未年\n運勢走向",
      "y2027Desc": "從手相看新一年的強項與留意處",
      "tagFree": "免費",
      "tagStar1": "⭐ 星星 1 顆 · 990 韓元",
      "tagCompat": "⭐ 星星 2 顆 · 1,900 韓元",
      "tagY2027": "⭐ 星星 1 顆 · 可體驗",
      "archiveTitle": "我的收藏庫",
      "archiveDesc": function (n) { return n > 0 ? '已儲存的解讀 ' + n + ' 則 · 不儲存照片' : '已儲存的解讀可以在這裡再看一次'; },
      "inviteTitle": "分享星星",
      "inviteDesc": "每邀請 1 位朋友雙方各得 ⭐ 星星 1 顆 · 最多 5 顆",
      "inviteBadge": "正式上線時",
      "installBtn": "📲 加到主畫面",
      "footerTerms": "服務條款",
      "footerPrivacy": "隱私權政策",
      "footerDisclaimer": "本手相解讀為基於 AI 的傳統詮釋參考內容，並非醫學或科學診斷。",
      "footerCopy": "© 2026 星辰工作室 · 不儲存照片",
      "palmEyebrow": "✋ 我的精密手相解讀",
      "palmCaptureH": "請把手心對準引導框",
      "palmCaptureSub": "把手張開，讓手相紋路看得更清楚",
      "priceLabel": "⭐ 星星 1 顆 · 990 韓元",
      "priceNote": "試作預覽 · 正式上線時付款",
      "priceAria": "查看我的精密手相解讀費用說明",
      "payTitle": "⭐ 我的精密手相解讀 · 預計付款說明",
      "payHeroPrice": "⭐ 星星 1 顆 <small>(990 韓元)</small>",
      "payHeroText": "正式上線時，⭐ 星星 1 顆（990 韓元）即可開啟我的精密手相解讀。",
      "payDraftNote": "目前是上線前的<strong>試作預覽</strong>，不需實際付款即可直接體驗。",
      "payItems": ["生命線・財運線・頭腦線・感情線 4 線精密解讀", "手相照片在分析後立即消失", "與星辰八字・星辰塔羅共用同一個 ⭐ 星星錢包"],
      "paySmall": "正式上線時，⭐ 星星為 1 顆 990 韓元 · 10+1 顆 9,900 韓元。4 線深度分析每線各 ⭐ 星星 1 顆（990 韓元），全部合購為 ⭐ 星星 2 顆（1,900 韓元）。",
      "payContinue": "以試作預覽繼續查看",
      "resPriceChip": "⭐ 星星 1 顆 (990 韓元) · 試作預覽",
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
      "demoBtnSub": "直接看示範手相結果",
      "protoNote": "目前是上線前的試作，以<strong>示範樣本解讀</strong>呈現 · 正式上線時將由 Gemini Vision AI 讀取手相照片",
      "privacyStrip": "不收人臉照片 · 只在自己手機上預覽 · 試作階段不會傳到伺服器 · 離開頁面照片立即刪除",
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
      "demoChip": "示範樣本解讀",
      "resultDemoNote": "✨ 目前是<strong>示範樣本解讀</strong> · 正式上線時 Gemini Vision AI 會分析真實照片",
      "saveCard": "儲存結果卡片",
      "saveArchive": "存到收藏庫",
      "savedArchive": "已存到收藏庫",
      "deepQuickTitle": "4線深度快速打開", "deepQuickSub": "點一下就能直接打開想看的線", "deepQuickBadge": "⭐ 星星 1 顆 · 990 韓元", "deepQuickNames": {"life":"生命線", "money":"財運線", "head":"頭腦線", "heart":"感情線"},
      "goDeep": "4 線深度分析",
      "goDeepSub": "每線星星 1 顆 · 990 韓元起",
      "retakePalm": "重新看另一隻手",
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
      "cardFooterPrivacy": "不收人臉照片 · 手相照片儲存 0",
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
        "chip": "體驗用樣本",
        "heading": "從兩個人的手相看默契",
        "sub": "一個人先笑，另一個人慢半拍跟著笑的組合",
        "priceBadge": "⭐ 星星 2 顆 · 1,900 韓元",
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
        "compareSub": "⭐ 星星 2 顆 · 1,900 韓元 · 正式上線時付費",
        "comparedToast": "已用體驗樣本解讀兩人的手相速配",
        "needBoth": "加上兩個人的手相照片就能開始比較",
        "otherGuide": "請加上對方的手相照片",
        "payTitle": "⭐ 手相速配 · 付款預告",
        "payHeroPrice": "⭐ 星星 2 顆 <small>(1,900 韓元)</small>",
        "payHeroText": "正式上線時以 ⭐ 星星 2 顆（1,900 韓元）開啟兩個人的手相速配。",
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
        "summary": "手相的踏實與沉穩的恢復力很適合 2027 年的走勢。比起急躁的春天，秋天更能發光。",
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
        "note": "示範樣本解讀 · 正式上線時會依照我的手相個人化分析",
        "seasonHead": "四季走向",
        "btnPalm": "看我的手相"
      },
      "sheetLoginTitle": "登入",
      "sheetLoginBody": "<div class=\"sheet-hero\"><span class=\"sheet-emoji\">✨</span><h3>正式上線時將開放連結</h3><p>用與星辰八字・星辰塔羅相同的<strong>星辰帳號</strong>一個就能登入。目前是試作體驗，不用登入也能點開所有選單。</p></div><div class=\"auth-chips\"><span>G Google</span><span>💬 Kakao</span><span>✉️ 電子郵件</span></div><p class=\"sheet-small\">正式上線時會以 Supabase 驗證連結，⭐ 星星錢包也由三個 App 共用。</p>",
      "sheetTermsTitle": "服務條款",
      "sheetTermsBody": "<h3>1. 服務性質</h3><p>星辰手相是運用 AI、依據傳統解讀的娛樂與自我省思內容。並非醫學或科學診斷，也不是法律或投資建議。</p><h3>2. 使用與費用</h3><p>年滿 14 歲者皆可使用今日手相能量（免費）與體驗用樣本。我的精密手相解讀以 ⭐ 星星 1 顆（990 韓元）開啟（正式上線時）。4 線深度分析每線各 ⭐ 星星 1 顆（990 韓元），4 線全部合購為 ⭐ 星星 2 顆（1,900 韓元）。手相速配以兩個人的手相 2 張比較，為 ⭐ 星星 2 顆（1,900 韓元）。星星以 10+1 顆 9,900 韓元儲值。</p><h3>3. 手相照片使用</h3><p>請僅上傳您本人的手相（手掌）照片。不收人臉照片。手相照片於分析後立即刪除。</p><h3>4. 責任限制</h3><p>參考解讀結果所做的決定及其後果，由使用者本人承擔。</p><h3>5. 聯絡方式</h3><p>help.bbstudio@gmail.com</p><p class=\"sheet-small\">※ 此為試作條款範例，正式上線前將經專家審閱後確定。</p>",
      "sheetPrivacyTitle": "隱私權政策",
      "sheetPrivacyBody": "<div class=\"policy-highlight\"><span>🔒</span><div><strong>不收人臉照片 · 手相照片儲存 0</strong><p>手相照片不會存到伺服器。分析結束的瞬間就立即消失。結果卡片與收藏庫也不會放入照片。</p></div></div><h3>1. 手相照片處理</h3><ul><li>不收人臉照片——只接受手相（手心）照片。</li><li>所選的手相照片只會在自己的瀏覽器內預覽。</li><li>目前試作階段不會把照片檔傳送或儲存到伺服器。</li><li>分析後與離開頁面的瞬間，就會從記憶體中刪除。</li><li>結果卡片（1080×1350）只包含解讀結果，不會放入照片。</li></ul><h3>2. 收藏庫</h3><ul><li>收藏庫只把解讀文字存在自己的裝置（localStorage），最多 50 則。</li><li>照片絕對不會儲存在收藏庫。</li></ul><h3>3. 正式上線時</h3><ul><li>實際的手相照片分析會委託 Google Gemini Vision API，傳送的手相照片會在分析後立即銷毀。</li><li>登入時，電子郵件等帳號資訊會安全地保存在 Supabase。</li></ul><h3>4. 聯絡方式</h3><p>help.bbstudio@gmail.com</p><p class=\"sheet-small\">※ 此為試作範例，正式上線前將經專家審閱後確定。</p>",
      "sheetInviteTitle": "分享星星",
      "sheetInviteBody": "<div class=\"sheet-hero\"><span class=\"sheet-emoji\">🎁</span><h3>把星星分享給朋友吧</h3><p>朋友透過我的連結進入時，<strong>雙方各得 ⭐ 星星 1 顆</strong>。邀請的一方最多可獲得 5 顆。</p></div><button class=\"btn primary\" type=\"button\" disabled>製作邀請連結（正式上線時）</button><p class=\"sheet-small\">登入開放後就能馬上使用。</p>",
      "installHeroTitle": "把星辰手相加到主畫面", "installNowBtn": "📲 立即加入", "installNowNote": "按一下就能加到主畫面。", "toastInstalled": "✅ 已加入主畫面！", "installInAppTitle": "目前在 App 內的預覽視窗開啟", "installInAppDesc": "點右上角 ⋮ →「在 Chrome 中開啟」，再加入到主畫面即可。", "installOpenChrome": "在 Chrome 中開啟",
      "sheetInstallTitle": "加到主畫面",
      "sheetInstallBody": "<div class=\"install-steps\"><h4>Android（Chrome）</h4><ol><li>點右上角的 <strong>⋮</strong> 選單。</li><li>選擇 <strong>加到主畫面</strong> 或 <strong>安裝應用程式</strong>。</li><li>確認名稱後按 <strong>新增</strong> 就完成了！</li></ol></div><div class=\"install-steps\"><h4>iPhone（Safari）</h4><ol><li>點下方的 <strong>分享</strong> 按鈕。</li><li>選擇 <strong>加到主畫面</strong>。</li><li>按右上角的 <strong>新增</strong> 就完成了！</li></ol></div><p class=\"sheet-small\">翡翠色調的金色手掌圖示會出現在主畫面上。</p>",
      "sheetOk": "確認",
      "deep": {
        "eyebrow": "✨ 看得更深",
        "title": "4 線深度分析",
        "sub": "一條一條線看更深——核心摘要・時期走向・強項・陷阱・實戰檢查清單",
        "moreLabel": "讀得更深",
        "tipsLabel": "今天就能開始的日常",
        "locked": function (n) { return '⭐ 星星 ' + n + ' 顆即可開啟完整深度解讀'; },
        "sampleBtn": "體驗開啟（試作預覽）",
        "sampleBtnAll": "4 線全部體驗開啟（試作預覽）",
        "sampleBtnOpened": "體驗中 · 試作預覽",
        "sheetFoot": "正式上線時付款後才會開啟全部 · 目前是試作預覽。",
        "bundleName": "4 線完整深度合購",
        "bundleDesc": "生命線・財運線・頭腦線・感情線深度一次看完",
        "bundleStrike": "分開看要 3,960 韓元",
        "bundleSale": "合購只要 1,900 韓元！",
        "bundlePrice": "⭐ 星星 2 顆 · 1,900 韓元",
        "bundleSave": "省 52% · 4 線一次看",
        "bundleSheetNote": "4 線深度分析分開看要星星 4 顆（3,960 韓元），一次合購只要星星 2 顆（1,900 韓元）。",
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
        "sub": "天生手相 × 今日天氣交會的焦點 · 免費",
        "free": "免費",
        "kwLabel": "今日能量關鍵字",
        "luckLabel": "幸運行動",
        "cautionLabel": "今日留意",
        "colorLabel": "推薦顏色",
        "ctaLead": "想好好看看自己的手相？",
        "ctaBtn": "⭐1 看精密手相解讀",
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
        typeSub: "手相是不變的地圖，今日能量（日辰）是每天變化的天氣。選好類型，今天的一句話馬上更新。",
        typeLineLabel: "今天一句話",
        typeToast: "已存下手相類型",
        types: [ {id:"life",emoji:"🌿",name:"生命線 深長型",desc:"體力・生活能量"}, {id:"wealth",emoji:"🪙",name:"財運線 筆直型",desc:"務實・金錢嗅覺"}, {id:"head",emoji:"🧭",name:"頭腦線 直線型",desc:"專注・分析力"}, {id:"heart",emoji:"💗",name:"感情線 柔和型",desc:"共感・緣分"} ],
        typeLines: { life:"生命線深長的你，今日是「{kw}」能量。別硬撐，一杯水加10分鐘散步補滿體力，一天就會順順走。", wealth:"財運線筆直的你，今日是「{kw}」能量。只檢查一筆小開銷，務實的一面今天就派上用場。", head:"頭腦線直線的你，今日是「{kw}」能量。挑一件事專注25分鐘，卡住的地方就會鬆開。", heart:"感情線柔和的你，今日是「{kw}」能量。先開口的一句問候，能把好緣分牽緊。" },
        mountTitle: "今日發亮的手掌區域",
        mountWhereLabel: "位置",
        mountMeaningLabel: "含義",
        mountRoutineLabel: "今日10秒小動作",
        mounts: [ {name:"木星丘",where:"食指下方的隆起處",meaning:"領導力・自信",routine:"用拇指慢慢按住食指下方10秒。今天先開口提出想法的一方很吃香。"}, {name:"太陽丘",where:"無名指下方的隆起處",meaning:"被肯定・表達",routine:"無名指下方輕壓10秒，再說一件今天想感謝的事。"}, {name:"水星丘",where:"小指下方的隆起處",meaning:"對話・機智",routine:"小指下方按10秒。今天把平常會吞回去的一句話，柔和一點說出來。"}, {name:"金星丘",where:"拇指根部的隆起處",meaning:"緣分・溫暖",routine:"用手心包住拇指根部10秒，再傳一句問候給在意的人。"}, {name:"月丘",where:"手掌外側下方",meaning:"感性・想像",routine:"輕撫手掌外側10秒，把浮現的好點子記下來。"} ],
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
  /* Same date → same reading; every next date rotates keyword, lucky act, caution and colour. */
  function dailyFortuneFor(iso) {
    var dISO = iso || todayISO();
    var n = dailyDayNumber(dISO);
    var d = DAILY[state.lang] || DAILY.ko;
    function mod(a, m) { return ((a % m) + m) % m; }
    return {
      date: dISO,
      kw: d.keywords[mod(n, d.keywords.length)],
      luck: d.luck[mod(n * 5 + 3, d.luck.length)],
      caution: d.caution[mod(n * 7 + 1, d.caution.length)],
      color: d.colors[mod(n * 11 + 4, d.colors.length)],
      mount: d.mounts[mod(n * 13 + 2, d.mounts.length)]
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
        price: '⭐ 1 Star · ₩990', stars: 1, won: 990,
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
        price: '⭐ 1 Star · ₩990', stars: 1, won: 990,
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
          { t: 'Let payments over ₩30,000 wait overnight', d: 'Put it in the cart and wait one day. If you still want it tomorrow, buying then is not too late.' },
          { t: 'Prepare one new proposal for spring or autumn 2027', d: 'Write one side project or one-page proposal before spring. Autumn’s chance comes to people who prepared.' }
        ],
        next: { key: 'life', line: 'Money flows in well only when your energy holds out to keep it.' }
      },
      head: {
        key: 'head', emoji: '🧭', name: 'Head Line Deep Dive', desc: 'Work & career · decisions · focus',
        price: '⭐ 1 Star · ₩990', stars: 1, won: 990,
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
        price: '⭐ 1 Star · ₩990', stars: 1, won: 990,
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
        "price": "⭐ 星1個 · 990ウォン",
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
        "price": "⭐ 星1個 · 990ウォン",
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
  "t": "3万ウォン以上の決済は一晩寝かせる",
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
        "price": "⭐ 星1個 · 990ウォン",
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
        "price": "⭐ 星1個 · 990ウォン",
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
        "price": "⭐ 星星 1 顆 · 990 韓元",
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
        "price": "⭐ 星星 1 顆 · 990 韓元",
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
  "t": "3 萬韓元以上消費先放一晚",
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
        "price": "⭐ 星星 1 顆 · 990 韓元",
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
        "price": "⭐ 星星 1 顆 · 990 韓元",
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
      '<rect x="20" y="16" width="7" height="24" rx="3.5" transform="rotate(-9 23.5 40)"/>' +
      '<rect x="28" y="11" width="7.5" height="28" rx="3.75" transform="rotate(-1.5 31.75 39)"/>' +
      '<rect x="36" y="14" width="7" height="25" rx="3.5" transform="rotate(6.5 39.5 39)"/>' +
      '<rect x="43" y="21" width="6" height="19" rx="3" transform="rotate(15 46 41)"/>' +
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
      '<rect x="163" y="128" width="52" height="182" rx="26" transform="rotate(-9 189 310)"/>' +
      '<rect x="222" y="94" width="54" height="212" rx="27" transform="rotate(-1.5 249 306)"/>' +
      '<rect x="281" y="116" width="52" height="190" rx="26" transform="rotate(6.5 307 306)"/>' +
      '<rect x="336" y="166" width="46" height="150" rx="23" transform="rotate(15 359 316)"/>' +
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
      '<rect x="96" y="32" width="29" height="110" rx="14.5" transform="rotate(-8 110.5 142)"/>' +
      '<rect x="130" y="14" width="30" height="122" rx="15" transform="rotate(-1.5 145 136)"/>' +
      '<rect x="164" y="26" width="29" height="118" rx="14.5" transform="rotate(6 178.5 144)"/>' +
      '<rect x="196" y="54" width="26" height="96" rx="13" transform="rotate(15 209 150)"/>' +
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
    $('#siteFooter').innerHTML =
      '<div class="footer-links">' +
      '<button class="link-btn" type="button" data-sheet="terms">' + esc(t.footerTerms) + '</button>' +
      '<span aria-hidden="true">·</span>' +
      '<button class="link-btn" type="button" data-sheet="privacy">' + esc(t.footerPrivacy) + '</button>' +
      '</div>' +
      '<p class="footer-disclaimer">' + esc(t.footerDisclaimer) + '</p>' +
      '<p class="footer-copy">' + esc(t.footerCopy) + '</p>';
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
          '<span class="m-icon" aria-hidden="true">🐑</span>' +
          '<span class="m-title">' + esc(t.y2027Title).replace(/\n/g, '<br>') + '</span>' +
          '<span class="m-desc">' + esc(t.y2027Desc) + '</span>' +
          '<span class="m-tags"><span class="tag soft">' + esc(t.tagY2027) + '</span></span>' +
        '</button>' +
      '</div>' +
      '<div class="sec-list">' +
        '<button class="sec-card" type="button" data-go="archive">' +
          '<span class="s-icon" aria-hidden="true">🗂️</span>' +
          '<span class="s-copy"><strong>' + esc(t.archiveTitle) + (n ? '<span class="s-badge mint">' + n + '</span>' : '') + '</strong><small>' + esc(t.archiveDesc(n)) + '</small></span>' +
          '<span class="s-arrow" aria-hidden="true">→</span>' +
        '</button>' +
        '<button class="sec-card rose" type="button" data-sheet="invite">' +
          '<span class="s-icon" aria-hidden="true">🎁</span>' +
          '<span class="s-copy"><strong>' + esc(t.inviteTitle) + '<span class="s-badge">' + esc(t.inviteBadge) + '</span></strong><small>' + esc(t.inviteDesc) + '</small></span>' +
          '<span class="s-arrow" aria-hidden="true">→</span>' +
        '</button>' +
      '</div>' +
      dailyNotifyHtml(t.daily, loadDailyNotify()) +
      '<button class="home-add-btn" type="button" data-sheet="install">' + esc(t.installBtn) + '</button>';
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
  function dailyMountHtml(d, f) {
    var m = f.mount;
    return '<section class="daily-mount" id="dailyMountCard" aria-labelledby="dailyMountHead">' +
      '<div class="dm-head"><h3 id="dailyMountHead"><span class="dm-ico" aria-hidden="true">✨</span>' + esc(d.mountTitle) + '</h3></div>' +
      '<strong class="dm-name"><span class="dm-dot" aria-hidden="true">🖐️</span>' + esc(m.name) + '</strong>' +
      '<div class="dm-row"><small>' + esc(d.mountWhereLabel) + '</small><p>' + esc(m.where) + '</p></div>' +
      '<div class="dm-row"><small>' + esc(d.mountMeaningLabel) + '</small><p>' + esc(m.meaning) + '</p></div>' +
      '<div class="dm-row routine"><small>' + esc(d.mountRoutineLabel) + '</small><p>' + esc(m.routine) + '</p></div>' +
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
    var dt = loadDailyType();
    var dateLabel = formatDailyDate(f.date);
    $('#view-daily').innerHTML =
      '<button class="back-link" type="button" data-go="home">← ' + esc(t.backHome) + '</button>' +
      '<div class="view-head">' +
        '<span class="eyebrow">' + esc(d.eyebrow) + '</span>' +
        '<h2 class="view-title">' + esc(d.title) + '</h2>' +
        '<p class="view-sub">' + esc(d.sub) + '</p>' +
      '</div>' +
      '<article class="daily-card" id="dailyCard" data-date="' + esc(f.date) + '">' +
        '<div class="dc-top"><span class="dc-date" id="dcDate">' + esc(dateLabel) + '</span><span class="tag free">' + esc(d.free) + '</span></div>' +
        '<div class="dc-keyword">' +
          '<span class="dc-emoji" aria-hidden="true">' + f.kw.emoji + '</span>' +
          '<div><small>' + esc(d.kwLabel) + '</small><strong id="dcKeyword">' + esc(f.kw.word) + '</strong></div>' +
        '</div>' +
        '<p class="dc-line" id="dcLine">' + esc(f.kw.line) + '</p>' +
        '<div class="dc-rows">' +
          '<div class="dc-row luck" id="dcLuck"><span class="dc-ico" aria-hidden="true">🍀</span><div><small>' + esc(d.luckLabel) + '</small><strong>' + esc(f.luck) + '</strong></div></div>' +
          '<div class="dc-row caution" id="dcCaution"><span class="dc-ico" aria-hidden="true">🌤️</span><div><small>' + esc(d.cautionLabel) + '</small><strong>' + esc(f.caution) + '</strong></div></div>' +
          '<div class="dc-row color" id="dcColor"><span class="dc-ico" aria-hidden="true">🎨</span><div><small>' + esc(d.colorLabel) + '</small><strong><span class="dc-swatch" id="dcSwatch" style="background:' + esc(f.color.hex) + '"></span><span id="dcColorName">' + esc(f.color.name) + '</span></strong></div></div>' +
        '</div>' +
        '<div class="dc-cta">' +
          '<p>' + esc(d.ctaLead) + '</p>' +
          '<a class="btn primary" href="#palm" id="dailyPalmBtn">' + esc(d.ctaBtn) + '</a>' +
        '</div>' +
      '</article>' +
      dailyTypeHtml(d, dt, f.kw.word) +
      dailyMountHtml(d, f) +
      '<p class="disclaimer">' + esc(t.disclaimer) + '</p>';
    bindDailyType(d, f);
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
    if (cont) cont.addEventListener('click', function () { closeSheet(); afterFn(); });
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
      '<div class="du-grid">' + cards + '</div>' +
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
    '</section>';
  }

  function deepQuickHtml() {
    var t = T[state.lang];
    var data = DEEP[state.lang];
    var names = t.deepQuickNames || {};
    var cards = DEEP_KEYS.map(function (k) {
      var it = data[k];
      return '<button class="dq-btn dq-' + k + '" type="button" data-deep-quick="' + k + '">' +
        '<span class="dq-ico" aria-hidden="true">' + it.emoji + '</span>' +
        '<strong class="dq-name">' + esc(names[k] || it.name) + '</strong>' +
        '<span class="dq-desc">' + esc(it.desc) + '</span>' +
        '<span class="dq-badge">' + esc(t.deepQuickBadge) + '</span>' +
      '</button>';
    }).join('');
    return '<section class="deep-quick" id="deepQuick" aria-labelledby="deepQuickTitle">' +
      '<div class="dq-head">' +
        '<h2 class="dq-title" id="deepQuickTitle">' + esc(t.deepQuickTitle) + '</h2>' +
        '<span class="dq-sub">' + esc(t.deepQuickSub) + '</span>' +
      '</div>' +
      '<div class="dq-grid">' + cards + '</div>' +
    '</section>';
  }
  function bindDeepQuick() {
    $$('#deepQuick [data-deep-quick]').forEach(function (b) {
      b.addEventListener('click', function () { openDeepSheet(b.getAttribute('data-deep-quick')); });
    });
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

  function openDeepSheet(key) {
    var t = T[state.lang];
    var d = t.deep;
    var data = DEEP[state.lang];
    var isBundle = key === 'bundle';
    var keys = isBundle ? DEEP_KEYS.slice() : [key];
    if (!isBundle && !data[key]) return;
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
        '<div class="ds-locked">' +
          '<div class="ds-lock-inner">' + deepSectionsHtml(it, d) + '</div>' +
          '<div class="ds-lock-overlay">' +
            '<span class="ds-lock-ico" aria-hidden="true">🔒</span>' +
            '<strong>' + esc(d.locked(isBundle ? 2 : it.stars)) + '</strong>' +
            '<button class="btn gold ds-reveal-btn" type="button" data-ds-reveal="' + (isBundle ? 'bundle' : k) + '">' + esc(isBundle ? d.sampleBtnAll : d.sampleBtn) + '</button>' +
          '</div>' +
        '</div>' +
        (it.notice ? '<p class="ds-notice">※ ' + esc(it.notice) + '</p>' : '') +
        (isBundle ? '' : deepNextHtml(it, d, data)) +
      '</div>';
    });
    if (isBundle) {
      html += '<div class="ds-reveal-all"><button class="btn gold ds-reveal-btn" type="button" data-ds-reveal="bundle" id="dsRevealAllBtn">' + esc(d.sampleBtnAll) + '</button></div>';
    }
    html += '<div class="ds-foot">' +
      '<p class="sheet-small" id="dsFootNote" style="text-align:center">' + esc(d.sheetFoot) + '</p>' +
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
      b.addEventListener('click', function () { openDeepSheet(b.getAttribute('data-deep-next')); });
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
      deepQuickHtml() +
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
      '<div class="res-actions">' +
        '<button class="btn primary lg" id="shareCardBtn" type="button">📸 ' + esc(t.saveCard) + '</button>' +
        '<div class="row2">' +
          '<button class="btn soft col" id="saveArchiveBtn" type="button"' + (state.saved ? ' disabled' : '') + '>' + (state.saved ? '✓ ' + esc(t.savedArchive) : '🗂️ ' + esc(t.saveArchive)) + '</button>' +
          '<button class="btn gold col" id="goDeepBtn" type="button"><span>✨ ' + esc(t.goDeep) + '</span><small>' + esc(t.goDeepSub) + '</small></button>' +
        '</div>' +
        '<button class="btn ghost" id="retakeBtn" type="button">↺ ' + esc(t.retakePalm) + '</button>' +
      '</div>' +
      '<p class="disclaimer">' + esc(T[L].disclaimer) + '</p>';

    var shareBtn = $('#shareCardBtn'); if (shareBtn) shareBtn.addEventListener('click', openShareCard);
    var saveBtn = $('#saveArchiveBtn'); if (saveBtn) saveBtn.addEventListener('click', saveResultToArchive);
    var retake = $('#retakeBtn'); if (retake) retake.addEventListener('click', function () { go('palm'); });
    var priceChip = $('#resPriceChip'); if (priceChip) priceChip.addEventListener('click', function () { openPaySheet(null); });
    var goDeep = $('#goDeepBtn'); if (goDeep) goDeep.addEventListener('click', function () {
      var sec = document.getElementById('deepUpsell');
      if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
    bindDeepUpsell();
    bindDeepQuick();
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

    $$('#view-archive [data-archive-open]').forEach(function (b) {
      b.addEventListener('click', function () {
        var idx = parseInt(b.getAttribute('data-archive-open'), 10);
        var cur = loadArchive();
        var it = cur[idx];
        if (!it) return;
        state.result = localizeStoredResult(it);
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
    if (cont) cont.addEventListener('click', function () { closeSheet(); afterFn(); });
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
      '<p class="disclaimer">' + esc(t.disclaimer) + '</p>' +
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
     2027 VIEW
     ========================================================= */
  function render2027() {
    var t = T[state.lang];
    var y = t.y2027;
    $('#view-2027').innerHTML =
      '<button class="back-link" type="button" data-go="home">← ' + esc(t.backHome) + '</button>' +
      '<div class="view-head">' +
        '<span class="eyebrow gold">' + esc(y.eyebrow) + '</span>' +
        '<h2 class="view-title">' + esc(y.heading) + '</h2>' +
      '</div>' +
      '<article class="res-hero">' +
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px">' +
          '<span class="res-eyebrow">' + esc(t.demoChip) + '</span>' +
          '<div class="score-ring" style="--p:' + y.score + ';width:84px;height:84px" role="img" aria-label="' + y.score + ' / 100"><div class="score-inner" style="width:68px;height:68px"><strong style="font-size:1.42rem">' + y.score + '</strong><small>' + esc(t.scoreSmall) + '</small></div></div>' +
        '</div>' +
        '<p class="res-summary">' + esc(y.summary) + '</p>' +
      '</article>' +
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
      '</div>' +
      '<p class="disclaimer">' + esc(t.disclaimer) + '</p>';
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

  /* ---------------- PWA 홈 화면에 추가 (beforeinstallprompt · Android Chrome intent) ---------------- */
  var deferredInstallPrompt = null;
  var installSheetOpen = false;
  var CHROME_INTENT = 'intent://songeum.bbsaju.com/#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fsongeum.bbsaju.com%2F;end';

  function isStandaloneMode() {
    try {
      return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
    } catch (e) { return false; }
  }
  function isAndroidMobile() { return /Android/i.test(navigator.userAgent || ''); }
  function isInAppBrowser() { return /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\/|Twitter|WebView|; wv\)/i.test(navigator.userAgent || ''); }

  function installSheetHtml() {
    var t = T[state.lang];
    var hero = '<div class="sheet-hero"><span class="sheet-emoji">📲</span><h3>' + esc(t.installHeroTitle) + '</h3></div>';
    var extra = '';
    if (deferredInstallPrompt) {
      extra = '<button class="install-now-btn" id="installNowBtn" type="button">' + esc(t.installNowBtn) + '</button>' +
              '<p class="install-now-note">' + esc(t.installNowNote) + '</p>';
    } else if (isAndroidMobile() && (isInAppBrowser() || isStandaloneMode())) {
      extra = '<div class="install-steps install-inapp" id="installInAppBox"><h4>' + esc(t.installInAppTitle) + '</h4><p>' + esc(t.installInAppDesc) + '</p>' +
              '<a class="install-now-btn" id="installOpenChrome" href="' + CHROME_INTENT + '">' + esc(t.installOpenChrome) + '</a></div>';
    }
    return hero + extra + t.sheetInstallBody;
  }
  function openInstallSheet() {
    var t = T[state.lang];
    openSheetContent(t.sheetInstallTitle, installSheetHtml());
    installSheetOpen = true;
    var btn = document.getElementById('installNowBtn');
    if (btn) btn.addEventListener('click', promiseInstall);
  }
  function promiseInstall() {
    var p = deferredInstallPrompt;
    if (!p || typeof p.prompt !== 'function') return;
    deferredInstallPrompt = null;
    try {
      p.prompt();
      if (p.userChoice && typeof p.userChoice.then === 'function') {
        p.userChoice.then(function (c) {
          if (c && c.outcome === 'accepted') { try { toast(T[state.lang].toastInstalled); } catch (e) {} }
        }).catch(function () {});
      }
    } catch (e) {}
    closeSheet();
  }
  try {
    window.addEventListener('beforeinstallprompt', function (e) {
      try { e.preventDefault(); } catch (err) {}
      deferredInstallPrompt = e;
      if (installSheetOpen) openInstallSheet();
    });
    window.addEventListener('appinstalled', function () {
      deferredInstallPrompt = null;
      try { toast(T[state.lang].toastInstalled); } catch (e) {}
      if (installSheetOpen) closeSheet();
    });
  } catch (e) {}

  function openSheetContent(title, bodyHtml) {
    var t = T[state.lang];
    $('#sheetTitle').textContent = title;
    $('#sheetBody').innerHTML = bodyHtml;
    $('#sheetClose').setAttribute('aria-label', t.close);
    $('#sheetBackdrop').hidden = false;
    document.body.style.overflow = 'hidden';
    var sheet = $('#sheet');
    if (sheet) sheet.scrollTop = 0;
  }
  function closeSheet() {
    installSheetOpen = false;
    $('#sheetBackdrop').hidden = true;
    document.body.style.overflow = '';
  }

  function openSheet(type) {
    var t = T[state.lang];
    if (type === 'login') openSheetContent(t.sheetLoginTitle, t.sheetLoginBody);
    else if (type === 'terms') openSheetContent(t.sheetTermsTitle, t.sheetTermsBody);
    else if (type === 'privacy') openSheetContent(t.sheetPrivacyTitle, t.sheetPrivacyBody);
    else if (type === 'invite') openSheetContent(t.sheetInviteTitle, t.sheetInviteBody);
    else if (type === 'install') openInstallSheet();
  }

  /* =========================================================
     ROUTER
     ========================================================= */
  function applyView() {
    var v = (location.hash || '').replace('#', '');
    if (VIEWS.indexOf(v) === -1) v = 'home';
    if (v === 'result' && !state.result) {
      history.replaceState(null, '', '#home');
      v = 'home';
    }
    var prev = state.view;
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

  function go(view) {
    closeSheet();
    if (location.hash === '#' + view) applyView();
    else location.hash = '#' + view;
  }

  function applyLang(lang) {
    state.lang = T[lang] ? lang : 'ko';
    try { localStorage.setItem(LS.lang, state.lang); } catch (e) {}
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
      state.saved = !!r.savedAt;
    }
    applyView();
  }

  function closeLangMenu() {
    var menu = $('#langMenu'); if (menu) menu.classList.remove('open');
    var trig = $('#langTrigger'); if (trig) trig.setAttribute('aria-expanded', 'false');
  }

  /* =========================================================
     INIT
     ========================================================= */
  function init() {
    try {
      var savedLang = localStorage.getItem(LS.lang);
      state.lang = LANGS.indexOf(savedLang) !== -1 ? savedLang : 'ko';
      state.large = localStorage.getItem(LS.large) === '1';
    } catch (e) {}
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

    /* delegated clicks for data-go / data-sheet buttons across dynamic views */
    document.addEventListener('click', function (e) {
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

    window.addEventListener('hashchange', applyView);
    window.addEventListener('popstate', function () {
      if (!$('#sheetBackdrop').hidden) {
        closeSheet();
        return;
      }
      var h = (location.hash || '').replace('#', '');
      if (!h || VIEWS.indexOf(h) === -1) {
        if (state.view && state.view !== 'home') go('home');
        return;
      }
      applyView();
    });

    try {
      if (!location.hash || VIEWS.indexOf(location.hash.replace('#', '')) === -1) {
        history.replaceState({ view: 'home' }, '', '#home');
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

  /* small debug surface for verification */
  window.__bbsongeum = {
    state: state,
    T: T,
    DEEP: DEEP,
    RESULT_CONTENT: RESULT_CONTENT,
    DAILY: DAILY,
    applyLang: applyLang,
    go: go,
    loadArchive: loadArchive,
    buildShareCard: buildShareCard,
    buildResult: buildResult,
    buildManualResult: buildManualResult,
    wrapLines: wrapLines,
    analyzePixels: analyzePixels,
    setEnhanceMode: setEnhanceMode,
    dailyFortuneFor: dailyFortuneFor,
    loadDailyType: loadDailyType,
    dailyTypeLine: dailyTypeLine,
    openDeepSheet: openDeepSheet,
    openPaySheet: openPaySheet,
    installSheetHtml: installSheetHtml,
    installState: function () { return { ready: !!deferredInstallPrompt, standalone: isStandaloneMode(), inApp: isInAppBrowser() }; }
  };
})();
