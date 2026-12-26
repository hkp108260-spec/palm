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
    archive: 'bbsongeum_archive_v1'
  };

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
    lastCard: null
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
      brand: '별별손금',
      langBtn: '한국어',
      login: '로그인',
      sibLabel: '별별 패밀리',
      sib1: '별별사주',
      sib2: '별별타로',
      backHome: '홈으로',
      home: '홈으로',
      /* hero */
      heroEyebrow: '별별스튜디오 · 손금',
      heroTitle1: '손바닥에 적힌',
      heroTitle2: '나만의 별',
      heroTitle3: '을 읽어요',
      heroSub: '손바닥 사진 한 장이면 충분해요. 오늘의 나를 따뜻하게 풀어드려요.',
      privacyChip: '얼굴 사진 안 받음 · 손금 사진 저장 0',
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
      dailyTitle: '오늘의 손금 운세',
      dailyDesc: '날짜 따라 매일 바뀌는 오늘의 기운·행운·추천 색',
      compatTitle: '손금 궁합',
      compatDesc: '두 사람의 손금으로 보는 케미',
      y2027Title: '2027 정미년 운 흐름',
      y2027Desc: '손금으로 보는 새해 강점·주의점',
      tagFree: '무료',
      tagStar1: '⭐ 별 1개 · 990원',
      tagCompat: '⭐ 별 1개 · 체험 가능',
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
      footerDisclaimer: '본 손금 풀이는 전통 해석에 기반한 재미와 자기 성찰용 참고 콘텐츠이며, 의학적·과학적 진단이 아닙니다.',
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
      palmBreakTitle: '네 갈래 손금',
      scoreHint: '100점 만점',
      demoChip: '데모 샘플 풀이',
      resultDemoNote: '✨ 지금은 <strong>데모 샘플 풀이</strong>예요 · 정식 오픈 시 Gemini Vision AI가 실제 사진을 분석해요',
      saveCard: '결과 카드 저장',
      saveArchive: '보관함에 저장',
      savedArchive: '보관함에 저장됨',
      goDeep: '4선 심층 분석',
      goDeepSub: '선별 별 1개 · 990원부터',
      retakePalm: '다른 손 다시 보기',
      disclaimer: '본 손금 풀이는 전통 해석에 기반한 재미와 자기 성찰용 참고 콘텐츠이며, 의학적·과학적 진단이 아닙니다.',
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
        score: 87,
        summary: '손금은 서로 다른 리듬을 갖고 있어요. 한 사람이 챙기면 다른 사람이 편해지는 — 함께할수록 편안해지는 인연이에요.',
        bars: [
          { name: '손금 케미', score: 89, text: '닮은 생활 리듬 — 한 사람이 챙기면 다른 사람이 편해져요' },
          { name: '생활 리듬', score: 84, text: '서로의 속도를 맞춰 가는 결 — 함께할수록 손발이 척척 맞아요' },
          { name: '대화 궁합', score: 88, text: '말은 짧게, 마음은 깊게 — 오래 이야기할수록 편해져요' }
        ],
        goodTitle: '함께하면 좋은 것',
        goodText: '저녁 산책, 여행 계획 세우기, 작은 집안일 나누기',
        cautionTitle: '조심할 것',
        cautionText: '피곤할 때 말이 짧아져요. 한 박자 쉬고 말해요',
        note: '정식 오픈 시 두 사람의 손금 사진으로 풀어드려요. 사진은 저장되지 않아요.',
        btnPalm: '내 손금 먼저 보기'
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
        note: '데모 샘플 풀이 · 정식 오픈 시 내 손금으로 맞춤 분석해요'
      },
      /* sheets */
      sheetLoginTitle: '로그인',
      sheetLoginBody: '<div class="sheet-hero"><span class="sheet-emoji">✨</span><h3>정식 오픈 시 연결 예정이에요</h3><p>별별사주·별별타로와 같은 <strong>별별 계정</strong> 하나로 로그인할 수 있어요. 지금은 시안 체험이라 로그인 없이도 모든 메뉴를 눌러볼 수 있어요.</p></div><div class="auth-chips"><span>G Google</span><span>💬 카카오</span><span>✉️ 이메일</span></div><p class="sheet-small">정식 오픈 시 Supabase 인증으로 연결되고, ⭐ 별 지갑도 세 앱이 함께 써요.</p>',
      sheetTermsTitle: '이용약관',
      sheetTermsBody: '<h3>1. 서비스 성격</h3><p>별별손금은 전통 해석에 기반한 재미와 자기 성찰용 콘텐츠예요. 의학적·과학적 진단이나 법률·투자 조언이 아니에요.</p><h3>2. 이용과 요금</h3><p>만 14세 이상 누구나 오늘의 손금 운세(무료)와 체험용 샘플을 이용할 수 있어요. 내 손금 정밀 풀이는 ⭐ 별 1개(990원)로 열려요(정식 오픈 시). 4선 심층 분석은 선별 각 ⭐ 별 1개(990원), 4선 전체 묶음은 ⭐ 별 2개(1,900원)예요. 별은 10+1개 9,900원으로 충전해요.</p><h3>3. 손금 사진 이용</h3><p>본인의 손금(손바닥) 사진만 올려 주세요. 얼굴 사진 안 받음 — 손금 사진만 받아요. 타인의 사진을 무단으로 올리면 책임은 올린 사람에게 있어요.</p><h3>4. 책임의 한계</h3><p>풀이 결과를 참고한 결정과 그 결과는 이용자 본인의 몫이에요.</p><h3>5. 문의</h3><p>help.bbstudio@gmail.com</p><p class="sheet-small">※ 시안용 약관 예시이며 정식 오픈 전에 전문가 검토를 거쳐 확정돼요.</p>',
      sheetPrivacyTitle: '개인정보처리방침',
      sheetPrivacyBody: '<div class="policy-highlight"><span>🔒</span><div><strong>얼굴 사진 안 받음 · 손금 사진 저장 0</strong><p>손금 사진은 서버에 저장하지 않습니다. 분석이 끝나는 순간 바로 사라져요. 결과 카드와 보관함에도 사진은 담기지 않아요.</p></div></div><h3>1. 손금 사진 처리</h3><ul><li>얼굴 사진 안 받음 — 손금(손바닥) 사진만 받아요.</li><li>선택한 손금 사진은 내 브라우저 안에서만 미리 보여요.</li><li>현재 시안 단계에서는 사진 파일이 서버로 전송·저장되지 않아요.</li><li>분석 직후와 페이지를 나가는 즉시 메모리에서 삭제돼요.</li><li>결과 카드(1080×1350)에는 풀이 결과만 담기고 사진은 들어가지 않아요.</li></ul><h3>2. 보관함</h3><ul><li>보관함에는 풀이 글자만 내 기기(localStorage)에 최대 50건 저장돼요.</li><li>사진은 보관함에 절대 저장되지 않아요.</li></ul><h3>3. 정식 오픈 시</h3><ul><li>실제 손금 사진 분석은 Google Gemini Vision API에 위탁하며, 전송한 손금 사진은 분석 직후 파기해요.</li><li>로그인 시 이메일 등 계정 정보를 Supabase에 안전하게 보관해요.</li></ul><h3>4. 문의</h3><p>help.bbstudio@gmail.com</p><p class="sheet-small">※ 시안용 예시이며 정식 오픈 전에 전문가 검토를 거쳐 확정돼요.</p>',
      sheetInviteTitle: '별 나눠주기',
      sheetInviteBody: '<div class="sheet-hero"><span class="sheet-emoji">🎁</span><h3>친구에게 별을 나눠주세요</h3><p>친구가 내 링크로 들어오면 <strong>둘 다 ⭐ 별 1개</strong>를 받아요. 초대한 쪽은 최대 5개까지 받을 수 있어요.</p></div><button class="btn primary" type="button" disabled>초대 링크 만들기 (정식 오픈 시)</button><p class="sheet-small">로그인이 열리면 바로 쓸 수 있어요.</p>',
      sheetInstallTitle: '홈 화면에 추가',
      sheetInstallBody: '<div class="sheet-hero"><span class="sheet-emoji">📲</span><h3>홈 화면에 별별손금 추가하기</h3></div><div class="install-steps"><h4>안드로이드 (Chrome)</h4><ol><li>오른쪽 위 <strong>⋮</strong> 메뉴를 눌러요.</li><li><strong>홈 화면에 추가</strong> 또는 <strong>앱 설치</strong>를 골라요.</li><li>이름을 확인하고 <strong>추가</strong>를 누르면 끝!</li></ol></div><div class="install-steps"><h4>아이폰 (Safari)</h4><ol><li>아래쪽 <strong>공유</strong> 버튼을 눌러요.</li><li><strong>홈 화면에 추가</strong>를 골라요.</li><li>오른쪽 위 <strong>추가</strong>를 누르면 끝!</li></ol></div><p class="sheet-small">에메랄드빛 황금 손바닥 아이콘이 홈 화면에 생겨요.</p>',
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
        eyebrow: '✨ 오늘의 손금 운세',
        title: '오늘의 손금 운세',
        sub: '날짜에 따라 매일 새로 바뀌어요 · 무료',
        free: '무료',
        kwLabel: '오늘의 기운 키워드',
        luckLabel: '행운 행동',
        cautionLabel: '오늘의 주의',
        colorLabel: '추천 색상',
        ctaLead: '내 손금 제대로 보고 싶다면?',
        ctaBtn: '⭐1 정밀 손금 보기',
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
      brand: '별별손금',
      langBtn: 'English',
      login: 'Sign in',
      sibLabel: 'Byeolbyeol Family',
      sib1: '별별사주',
      sib2: '별별타로',
      backHome: 'Home',
      home: 'Home',
      heroEyebrow: 'Byeolbyeol Studio · Palm Reading',
      heroTitle1: 'Your own star, written on',
      heroTitle2: 'your palm',
      heroTitle3: '',
      heroSub: 'One palm photo is enough. A warm reading of who you are today.',
      privacyChip: 'No face photos · 0 palm photos stored',
      bigTitle: 'Large Text',
      bigDesc: 'One column · 1.2× text',
      bigOn: 'On',
      bigOff: 'Off',
      bigAria: 'Toggle large text mode',
      menuHead: 'What shall we read today?',
      menuHeadSub: 'Light and easy ✦',
      palmTitle: 'My Precision Palm Reading',
      palmDesc: 'Life · Wealth · Head · Heart lines in detail',
      dailyTitle: 'Today’s Palm Fortune',
      dailyDesc: 'A fresh daily vibe, lucky act & color by date',
      compatTitle: 'Palm Match',
      compatDesc: 'Chemistry read from two palms',
      y2027Title: '2027 Flow',
      y2027Desc: 'Your year ahead: strengths & care points',
      tagFree: 'Free',
      tagStar1: '⭐ 1 Star · ₩990',
      tagCompat: '⭐ 1 Star · Trial',
      tagY2027: '⭐ 1 Star · Trial',
      archiveTitle: 'My Archive',
      archiveDesc: function (n) { return n > 0 ? n + ' saved reading' + (n > 1 ? 's' : '') + ' · no photos' : 'Your saved readings come back here'; },
      inviteTitle: 'Share a Star',
      inviteDesc: 'Both get ⭐ 1 Star per friend · up to 5',
      inviteBadge: 'At launch',
      installBtn: '📲 Add to Home Screen',
      footerTerms: 'Terms of Use',
      footerPrivacy: 'Privacy Policy',
      footerDisclaimer: 'This palm reading is a reference for fun and self-reflection based on traditional interpretation, not a medical or scientific diagnosis.',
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
      payItems: ['Life, Wealth, Head and Heart lines in detail', 'Your palm photo disappears right after the reading', 'The same ⭐ Star wallet works across 별별사주 and 별별타로'],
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
      palmBreakTitle: 'The four palm lines',
      scoreHint: 'out of 100',
      demoChip: 'Demo sample',
      resultDemoNote: '✨ This is a <strong>demo sample reading</strong> · Gemini Vision AI will analyse real photos at launch',
      saveCard: 'Save result card',
      saveArchive: 'Save to Archive',
      savedArchive: 'Saved to Archive',
      goDeep: 'Four-Line Deep Analysis',
      goDeepSub: '⭐ 1 Star · from ₩990',
      retakePalm: 'Retake the other hand',
      disclaimer: 'This palm reading is a reference for fun and self-reflection based on traditional interpretation, not a medical or scientific diagnosis.',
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
        score: 87,
        summary: 'Your palms keep different rhythms. When one takes care, the other relaxes — a bond that gets more comfortable with time.',
        bars: [
          { name: 'Palm chemistry', score: 89, text: 'Shared daily rhythm — when one takes care of it, the other relaxes' },
          { name: 'Daily rhythm', score: 84, text: 'Two speeds learning to match — smoother together day by day' },
          { name: 'Conversation', score: 88, text: 'Short words, deep hearts — easier the longer you talk' }
        ],
        goodTitle: 'Good together',
        goodText: 'Evening walks, planning trips, sharing the small chores',
        cautionTitle: 'Mind this',
        cautionText: 'Words get short when tired. Pause a beat before speaking',
        note: 'At launch, read it with both people’s palm photos. Photos are never stored.',
        btnPalm: 'My palm reading first'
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
        note: 'Demo sample reading · at launch, analysed from your own palm'
      },
      sheetLoginTitle: 'Sign in',
      sheetLoginBody: '<div class="sheet-hero"><span class="sheet-emoji">✨</span><h3>Connected at official launch</h3><p>One <strong>Byeolbyeol account</strong> signs you in to 별별사주, 별별타로 and 별별손금. This is a draft, so every menu works without signing in.</p></div><div class="auth-chips"><span>G Google</span><span>💬 Kakao</span><span>✉️ Email</span></div><p class="sheet-small">At launch this connects through Supabase auth, and the ⭐ Star wallet is shared by all three apps.</p>',
      sheetTermsTitle: 'Terms of Use',
      sheetTermsBody: '<h3>1. Nature of the service</h3><p>별별손금 is fun, self-reflective content based on traditional interpretation. It is not medical, scientific, legal or investment advice.</p><h3>2. Use and pricing</h3><p>Anyone aged 14 or older can use Today’s Palm Fortune (free) and the trial samples. My Precision Palm Reading opens with ⭐ 1 Star (₩990) at launch. Deep dives are ⭐ 1 Star (₩990) per line, or ⭐ 2 Stars (₩1,900) for all four in one bundle. Stars top up at 10+1 for ₩9,900.</p><h3>3. Palm photos</h3><p>Upload only your own palm photo. No face photos — we only accept palm photos. You are responsible for photos of others you upload without permission.</p><h3>4. Limitation of liability</h3><p>Decisions made with the reading and their outcomes are the user’s own.</p><h3>5. Contact</h3><p>help.bbstudio@gmail.com</p><p class="sheet-small">※ Draft terms for this prototype; final wording will be reviewed before launch.</p>',
      sheetPrivacyTitle: 'Privacy Policy',
      sheetPrivacyBody: '<div class="policy-highlight"><span>🔒</span><div><strong>No face photos · 0 palm photos stored</strong><p>Palm photos are never stored on a server. They vanish the moment the reading ends. Neither the result card nor the archive holds a photo.</p></div></div><h3>1. Palm photo handling</h3><ul><li>No face photos — we only accept palm (hand) photos.</li><li>Your selected palm photo is previewed inside your browser only.</li><li>In this draft, the photo file is never sent to or stored on a server.</li><li>It is removed from memory right after the reading and as soon as you leave the page.</li><li>The result card (1080×1350) contains only the reading, never the photo.</li></ul><h3>2. Archive</h3><ul><li>The archive stores reading text only, on your device (localStorage), up to 50 items.</li><li>Photos are never saved in the archive.</li></ul><h3>3. At official launch</h3><ul><li>Real palm photo analysis will be entrusted to the Google Gemini Vision API, and photos sent are discarded right after analysis.</li><li>On sign-in, account details such as email are kept securely in Supabase.</li></ul><h3>4. Contact</h3><p>help.bbstudio@gmail.com</p><p class="sheet-small">※ Draft policy for this prototype; final wording will be reviewed before launch.</p>',
      sheetInviteTitle: 'Share a Star',
      sheetInviteBody: '<div class="sheet-hero"><span class="sheet-emoji">🎁</span><h3>Share a star with a friend</h3><p>When a friend joins through your link, <strong>you both get ⭐ 1 Star</strong>. The inviter earns up to 5.</p></div><button class="btn primary" type="button" disabled>Create invite link (at launch)</button><p class="sheet-small">Available as soon as sign-in opens.</p>',
      sheetInstallTitle: 'Add to Home Screen',
      sheetInstallBody: '<div class="sheet-hero"><span class="sheet-emoji">📲</span><h3>Add 별별손금 to your home screen</h3></div><div class="install-steps"><h4>Android (Chrome)</h4><ol><li>Tap the <strong>⋮</strong> menu at the top right.</li><li>Choose <strong>Add to Home screen</strong> or <strong>Install app</strong>.</li><li>Confirm the name and tap <strong>Add</strong>.</li></ol></div><div class="install-steps"><h4>iPhone (Safari)</h4><ol><li>Tap the <strong>Share</strong> button at the bottom.</li><li>Choose <strong>Add to Home Screen</strong>.</li><li>Tap <strong>Add</strong> at the top right.</li></ol></div><p class="sheet-small">An emerald-and-gold palm icon will appear on your home screen.</p>',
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
        eyebrow: '✨ Today’s Palm Fortune',
        title: 'Today’s Palm Fortune',
        sub: 'A fresh reading every day by date · Free',
        free: 'Free',
        kwLabel: 'Today’s vibe keyword',
        luckLabel: 'Lucky action',
        cautionLabel: 'One caution',
        colorLabel: 'Lucky color',
        ctaLead: 'Want to read your real palm?',
        ctaBtn: '⭐1 Precision Palm Reading',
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
    }
  };

  /* =========================================================
     DAILY PALM FORTUNE (free · date-based, v3)
     ========================================================= */
  var DAILY = {
    ko: T.ko.daily,
    en: T.en.daily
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
      color: d.colors[mod(n * 11 + 4, d.colors.length)]
    };
  }
  function weekdayName(iso) {
    var d = new Date(iso + 'T12:00:00');
    var ko = ['일', '월', '화', '수', '목', '금', '토'];
    var en = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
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
          { when: '2027 정미년 상반기', text: '수입이 들어오는 경로를 한 번 점검하기 좋은 때예요. 3~4월에 고정 지출을 정리하고, 수입일 자동이체 비율을 10%에서 15%로 한 칸 올려 보세요.' },
          { when: '2027 정미년 하반기', text: '9~10월에 새 거래처나 부업 제안이 들어오기 쉬운 흐름이에요. 여름 전에 제안서 한 장을 준비해 두면 가을에 바로 쓸 수 있어요.' },
          { when: '앞으로 3년 포인트', text: '2028년은 ‘모은 돈을 지키는 법을 배우는 해’, 2029년은 ‘작은 수입이 두 갈래로 늘어나는 해’예요. 비상금 3개월 치를 2027년 안에 마련해 두면 뒤가 든든해요.' }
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
          { t: '수입일 바로 10~20% 떼어 두기', d: '월급이나 수입이 들어오는 날, 다른 통장으로 자동이체 10~20%를 옮겨요. 눈에 안 보이면 잘 모여요.' },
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
          { when: 'First half of 2027 (Jeongmi year)', text: 'A good time to review where your income comes from. In March–April, tidy your fixed costs and raise your payday transfer from 10% to 15%.' },
          { when: 'Second half of 2027', text: 'September–October is a current where new clients or side offers arrive easily. Prepare a one-page proposal before summer and you can use it right away in autumn.' },
          { when: 'Next three years', text: '2028 teaches you how to protect what you saved; 2029 brings a second stream of small income. Put three months of emergency savings in place during 2027 and the road behind you gets solid.' }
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
          { t: 'Move 10–20% aside on the day income arrives', d: 'On payday, transfer 10–20% to another account automatically. Out of sight saves best.' },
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
    var emblem = $('#brandEmblem');
    if (emblem && !emblem.dataset.done) { emblem.innerHTML = logoSVG(); emblem.dataset.done = '1'; }
    $('#brandName').textContent = t.brand;
    $('#langBtn').innerHTML = esc(t.langBtn) + ' <span class="lang-globe" aria-hidden="true">🌐</span>';
    $('#loginBtn').textContent = t.login;
    $('#sibLabel').textContent = t.sibLabel;
    $('#sib1').innerHTML = esc(t.sib1) + ' <span aria-hidden="true">↗</span>';
    $('#sib2').innerHTML = esc(t.sib2) + ' <span aria-hidden="true">↗</span>';
    document.title = t.docTitle;
    document.documentElement.lang = t.htmlLang;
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
        '<span class="hero-eyebrow">✦ ' + esc(t.heroEyebrow) + '</span>' +
        '<h1 class="hero-title">' + esc(t.heroTitle1) + '<br><span class="hl">' + esc(t.heroTitle2) + '</span>' + esc(t.heroTitle3) + '</h1>' +
        '<p class="hero-sub">' + esc(t.heroSub) + '</p>' +
        '<span class="hero-privacy"><span class="lock" aria-hidden="true">🔒</span>' + esc(t.privacyChip) + '</span>' +
      '</section>' +
      '<button class="bigtext-bar" id="bigTextBtn" type="button" role="switch" aria-checked="' + (state.large ? 'true' : 'false') + '" aria-label="' + esc(t.bigAria) + '">' +
        '<span class="bt-icon" aria-hidden="true">가+</span>' +
        '<span class="bt-copy"><strong>' + esc(t.bigTitle) + '</strong><span class="bt-sub">' + esc(t.bigDesc) + '</span></span>' +
        '<span class="bt-state" id="bigState">' + esc(state.large ? t.bigOn : t.bigOff) + '</span>' +
        '<span class="switch" aria-hidden="true"><span class="switch-thumb"></span></span>' +
      '</button>' +
      '<div class="sec-head"><h2>' + esc(t.menuHead) + '</h2><span>' + esc(t.menuHeadSub) + '</span></div>' +
      '<div class="menu-grid" id="mainGrid">' +
        '<button class="menu-card card-palm" type="button" data-go="palm">' +
          '<span class="m-icon" aria-hidden="true">✋</span>' +
          '<span class="m-title">' + esc(t.palmTitle) + '</span>' +
          '<span class="m-desc">' + esc(t.palmDesc) + '</span>' +
          '<span class="m-tags"><span class="tag star">' + esc(t.tagStar1) + '</span></span>' +
        '</button>' +
        '<button class="menu-card card-daily" type="button" data-go="daily">' +
          '<span class="m-icon" aria-hidden="true">✨</span>' +
          '<span class="m-title">' + esc(t.dailyTitle) + '</span>' +
          '<span class="m-desc">' + esc(t.dailyDesc) + '</span>' +
          '<span class="m-tags"><span class="tag free">' + esc(t.tagFree) + '</span></span>' +
        '</button>' +
        '<button class="menu-card card-compat" type="button" data-go="compat">' +
          '<span class="m-icon" aria-hidden="true">💞</span>' +
          '<span class="m-title">' + esc(t.compatTitle) + '</span>' +
          '<span class="m-desc">' + esc(t.compatDesc) + '</span>' +
          '<span class="m-tags"><span class="tag star">' + esc(t.tagCompat) + '</span></span>' +
        '</button>' +
        '<button class="menu-card card-2027" type="button" data-go="2027">' +
          '<span class="m-icon" aria-hidden="true">🐑</span>' +
          '<span class="m-title">' + esc(t.y2027Title) + '</span>' +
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
      '<button class="home-add-btn" type="button" data-sheet="install">' + esc(t.installBtn) + '</button>';

    var bigBtn = $('#bigTextBtn');
    if (bigBtn) bigBtn.addEventListener('click', toggleLargeText);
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
  function renderDaily() {
    var t = T[state.lang];
    var d = t.daily;
    var f = dailyFortuneFor(todayISO());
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
          '<button class="btn primary" type="button" data-go="palm" id="dailyPalmBtn">' + esc(d.ctaBtn) + '</button>' +
        '</div>' +
      '</article>' +
      '<p class="disclaimer">' + esc(t.disclaimer) + '</p>';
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
    if (ctx.measureText(text).width <= maxWidth) return [text];
    var words = String(text).split(' ');
    var lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var test = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(test).width <= maxWidth || !cur) cur = test;
      else { lines.push(cur); cur = words[i]; }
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
    var FONT = '"Noto Sans CJK KR", "Noto Sans KR", "Pretendard", "Apple SD Gothic Neo", sans-serif';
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
    ctx.fillText(L === 'ko' ? '별별손금' : 'Byeolbyeol Palm', 218, 158);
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
    ctx.font = '600 22px ' + FONT;
    ctx.textAlign = 'left';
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
  function renderArchive() {
    var t = T[state.lang];
    var list = loadArchive();
    var body;
    if (!list.length) {
      body = '<div class="empty-state"><span class="es-emoji" aria-hidden="true">🗂️</span><strong>' + esc(t.archiveEmpty) + '</strong><p>' + esc(t.archiveEmptySub) + '</p><button class="btn primary" type="button" data-go="palm">✋ ' + esc(t.archiveEmptyBtn) + '</button></div>';
    } else {
      body = '<div class="archive-list">' + list.map(function (it, idx) {
        return '<div class="archive-item palm">' +
          '<span class="ar-emoji" aria-hidden="true">✋</span>' +
          '<div class="ar-copy">' +
            '<strong>' + esc(it.title) + '</strong>' +
            '<div class="ar-meta"><span>' + esc(it.label) + '</span><span>·</span><span>' + it.score + '점</span><span>·</span><span>' + esc(dotDate(it.date)) + '</span><span class="ar-nophoto">' + esc(t.archiveNoPhoto) + '</span></div>' +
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
        state.result = JSON.parse(JSON.stringify(it));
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
  function renderCompat() {
    var t = T[state.lang];
    var c = t.compat;
    $('#view-compat').innerHTML =
      '<button class="back-link" type="button" data-go="home">← ' + esc(t.backHome) + '</button>' +
      '<div class="view-head">' +
        '<span class="eyebrow">' + esc(c.eyebrow) + '</span>' +
        '<h2 class="view-title">' + esc(c.heading) + '</h2>' +
        '<p class="view-sub">' + esc(c.sub) + '</p>' +
      '</div>' +
      '<article class="res-hero">' +
        '<div class="row" style="display:flex;align-items:center;justify-content:space-between;gap:10px">' +
          '<span class="res-eyebrow">' + esc(c.chip) + '</span>' +
          '<div class="score-ring" style="--p:' + c.score + ';width:78px;height:78px" role="img" aria-label="' + c.score + ' / 100"><div class="score-inner" style="width:62px;height:62px"><strong style="font-size:1.34rem">' + c.score + '</strong><small>' + esc(t.scoreSmall) + '</small></div></div>' +
        '</div>' +
        '<div class="duo-card" aria-hidden="true"><span class="duo-avatar">✋</span><span class="duo-heart">♥</span><span class="duo-avatar b">🤚</span></div>' +
        '<p class="res-summary" style="border-top:1px solid rgba(249,207,105,0.22)">' + esc(c.summary) + '</p>' +
      '</article>' +
      '<div class="sec-head"><h2>' + esc(t.resCompatBars || (state.lang === 'ko' ? '세 가지 케미' : 'Three chemistries')) + '</h2><span>' + esc(t.scoreHint) + '</span></div>' +
      '<div class="breakdown">' +
        c.bars.map(function (b) {
          return '<div class="line-card">' +
            '<div class="line-head"><div class="line-name"><h3>' + esc(b.name) + '</h3></div><strong class="line-score">' + b.score + '</strong></div>' +
            '<div class="bar"><span style="width:' + b.score + '%"></span></div>' +
            '<p class="line-text">' + esc(b.text) + '</p>' +
          '</div>';
        }).join('') +
      '</div>' +
      '<div class="sec-list">' +
        '<div class="strength-card"><span class="sc-mark" aria-hidden="true">✦</span><span><strong>' + esc(c.goodTitle) + '</strong><br>' + esc(c.goodText) + '</span></div>' +
        '<div class="strength-card caution"><span class="sc-mark" aria-hidden="true">✦</span><span><strong>' + esc(c.cautionTitle) + '</strong><br>' + esc(c.cautionText) + '</span></div>' +
      '</div>' +
      '<div class="card-note">' + esc(c.note) + '</div>' +
      '<div class="res-actions">' +
        '<div class="row2">' +
          '<button class="btn soft" type="button" data-go="palm">✋ ' + esc(c.btnPalm) + '</button>' +
          '<button class="btn soft" type="button" data-go="daily">✨ ' + esc(t.dailyTitle) + '</button>' +
        '</div>' +
      '</div>' +
      '<p class="disclaimer">' + esc(t.disclaimer) + '</p>';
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
      '<div class="sec-head"><h2>' + (state.lang === 'ko' ? '계절별 흐름' : 'Season by season') + '</h2><span>' + esc(t.scoreHint) + '</span></div>' +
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
          '<button class="btn soft" type="button" data-go="palm">✋ ' + esc(state.lang === 'ko' ? '내 손금 보기' : 'My palm reading') + '</button>' +
          '<button class="btn soft" type="button" data-go="daily">✨ ' + esc(t.dailyTitle) + '</button>' +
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
    $('#sheetBackdrop').hidden = true;
    document.body.style.overflow = '';
  }

  function openSheet(type) {
    var t = T[state.lang];
    if (type === 'login') openSheetContent(t.sheetLoginTitle, t.sheetLoginBody);
    else if (type === 'terms') openSheetContent(t.sheetTermsTitle, t.sheetTermsBody);
    else if (type === 'privacy') openSheetContent(t.sheetPrivacyTitle, t.sheetPrivacyBody);
    else if (type === 'invite') openSheetContent(t.sheetInviteTitle, t.sheetInviteBody);
    else if (type === 'install') openSheetContent(t.sheetInstallTitle, t.sheetInstallBody);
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

  function toggleLang() {
    state.lang = state.lang === 'ko' ? 'en' : 'ko';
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

  /* =========================================================
     INIT
     ========================================================= */
  function init() {
    try {
      state.lang = localStorage.getItem(LS.lang) === 'en' ? 'en' : 'ko';
      state.large = localStorage.getItem(LS.large) === '1';
    } catch (e) {}
    document.documentElement.classList.toggle('large-text', state.large);
    document.documentElement.lang = state.lang;

    $('#brandBtn').addEventListener('click', function () { go('home'); });
    var topBig = $('#topBigBtn');
    if (topBig) topBig.addEventListener('click', toggleLargeText);
    syncTopBigBtn();
    $('#langBtn').addEventListener('click', toggleLang);
    $('#loginBtn').addEventListener('click', function () { openSheet('login'); });
    $('#sheetClose').addEventListener('click', closeSheet);
    $('#sheetBackdrop').addEventListener('click', function (e) { if (e.target && e.target.id === 'sheetBackdrop') closeSheet(); });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && !$('#sheetBackdrop').hidden) closeSheet();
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
    go: go,
    loadArchive: loadArchive,
    buildShareCard: buildShareCard,
    buildResult: buildResult,
    buildManualResult: buildManualResult,
    analyzePixels: analyzePixels,
    setEnhanceMode: setEnhanceMode,
    dailyFortuneFor: dailyFortuneFor,
    openDeepSheet: openDeepSheet,
    openPaySheet: openPaySheet
  };
})();
