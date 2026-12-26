/* =========================================================
   별별손금 (Byeolbyeol Songeum) — prototype app logic
   - single-page hash router (#home #palm #face #result #archive #compat #2027)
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

  var VIEWS = ['home', 'palm', 'face', 'result', 'archive', 'compat', '2027'];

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
      docTitle: '별별손금 — 손금·관상 풀이',
      brand: '별별손금',
      langBtn: '한국어',
      login: '로그인',
      sibLabel: '별별 패밀리',
      sib1: '별별사주',
      sib2: '별별타로',
      backHome: '홈으로',
      home: '홈으로',
      /* hero */
      heroEyebrow: '별별스튜디오 · 손금 & 관상',
      heroTitle1: '손바닥과 얼굴에 적힌',
      heroTitle2: '나만의 별',
      heroTitle3: '을 읽어요',
      heroSub: '사진 한 장이면 충분해요. 오늘의 나를 따뜻하게 풀어드려요.',
      privacyChip: '사진 저장 0 · 즉시 폐기',
      /* large text */
      bigTitle: '큰 글씨',
      bigDesc: '메뉴는 한 줄로, 글씨도 1.2배',
      bigOn: '켜짐',
      bigOff: '꺼짐',
      bigAria: '큰 글씨 모드 켜기·끄기',
      /* menu */
      menuHead: '무엇을 읽어볼까요?',
      menuHeadSub: '오늘도 가볍게 ✦',
      palmTitle: '손금 보기',
      palmDesc: '생명선·감정선·두뇌선·재물선',
      faceTitle: '관상 보기',
      faceDesc: '이마·눈·코·입·턱 오관 밸런스',
      compatTitle: '손금·관상 궁합',
      compatDesc: '두 사람의 손과 얼굴로 보는 케미',
      y2027Title: '2027 운 흐름',
      y2027Desc: '손금+관상으로 보는 올해 강점·주의점',
      tagFree: '무료 요약',
      tagStar1: '⭐ 별 1개 심층',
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
      footerDisclaimer: '본 손금·관상 풀이는 전통 해석에 기반한 재미와 자기 성찰용 참고 콘텐츠이며, 의학적·과학적 진단이 아닙니다.',
      footerCopy: '© 2026 별별스튜디오 · 사진은 저장하지 않아요',
      /* capture */
      palmEyebrow: '✋ 손금 풀이',
      faceEyebrow: '😊 관상 풀이',
      palmCaptureH: '손바닥을 안내선에 맞춰 주세요',
      palmCaptureSub: '손금 선이 잘 보이게 손을 펴 주세요',
      faceCaptureH: '얼굴을 안내선에 맞춰 주세요',
      faceCaptureSub: '정면을 바라보고 살짝 미소 지어 주세요',
      handLabel: '어느 손을 볼까요?',
      leftHand: '왼손',
      leftHandSub: '타고난 기질',
      rightHand: '오른손',
      rightHandSub: '현재·미래',
      privacyBadge: '사진은 서버에 저장하지 않고 분석 직후 바로 사라져요',
      previewOnlyChip: '내 기기에서만 미리 보기',
      photoPreviewAlt: '선택한 사진 미리보기 (서버 전송 없음)',
      takePhoto: '사진 찍기',
      pickPhoto: '앨범에서 고르기',
      analyzeThisPhoto: '이 사진으로 풀이 보기',
      clearPhoto: '사진 바로 지우기',
      demoBtn: '사진 없이 예시로 체험하기',
      demoBtnSub: '데모 손금·관상으로 바로 결과 보기',
      protoNote: '지금은 시안 체험용 <strong>데모 샘플 풀이</strong>로 보여드려요 · 정식 오픈 시 Gemini Vision AI가 사진을 읽어요',
      privacyStrip: '핸드폰 안에서만 미리 보기 · 시안 단계에서는 서버로 보내지 않아요 · 페이지를 나가면 사진은 즉시 삭제',
      palmTips: ['손바닥을 펴고 손가락 끝까지 사각 안에 맞춰요.', '밝은 곳에서 그늘지지 않게 찍어요.', '손금 선이 선명하게 보이면 가장 좋아요.'],
      faceTips: ['밝은 곳 · 정면 · 노필터 권장', '머리카락이 이마를 너무 가리지 않게 해요.', '안경은 잠시 벗고 찍어요.'],
      guidePalm: { heart: '감정선', head: '두뇌선', life: '생명선', wealth: '재물선' },
      guideFace: { forehead: '이마·초년', eyes: '눈매·인연', nose: '코·재물', mouth: '입·턱·말년', tip: '밝은 곳 · 정면 · 노필터' },
      toastNotImage: '사진 파일(jpg·png)을 골라 주세요',
      anPalmTitle: '손금 선을 따라 읽고 있어요…',
      anFaceTitle: '이목구비 균형을 살펴보고 있어요…',
      anPhotoSub: '사진은 분석이 끝나면 바로 사라져요',
      anDemoSub: '사진 없이 예시 손금으로 읽는 중이에요',
      anDemoSubFace: '사진 없이 예시 관상으로 읽는 중이에요',
      /* result */
      scoreSmall: '종합',
      balanceLabel: '오관 밸런스',
      palmBreakTitle: '네 갈래 손금',
      faceBreakTitle: '오관 밸런스 풀이',
      scoreHint: '100점 만점',
      demoChip: '데모 샘플 풀이',
      resultDemoNote: '✨ 지금은 <strong>데모 샘플 풀이</strong>예요 · 정식 오픈 시 Gemini Vision AI가 실제 사진을 분석해요',
      saveCard: '결과 카드 저장',
      saveArchive: '보관함에 저장',
      savedArchive: '보관함에 저장됨',
      deepBtn: '심층 분석 보기',
      deepBtnSub: '별 1개 · 미리보기',
      retakePalm: '다른 손 다시 보기',
      retakeFace: '다른 사진 다시 보기',
      disclaimer: '본 손금·관상 풀이는 전통 해석에 기반한 재미와 자기 성찰용 참고 콘텐츠이며, 의학적·과학적 진단이 아닙니다.',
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
      cardModeFace: '관상 풀이',
      cardLeft: '왼손',
      cardRight: '오른손',
      cardOverall: '종합',
      cardFooterPrivacy: '사진 저장 0 · 결과만 담은 카드',
      cardBrandSub: '별별스튜디오 · 손금 & 관상',
      close: '닫기',
      /* archive */
      archiveHeadTitle: '🗂️ 내 보관함',
      archiveHead: '저장한 풀이',
      archiveSub: '저장한 풀이는 이 기기에만 보관돼요. 사진은 저장하지 않아요.',
      archiveEmpty: '아직 저장한 풀이가 없어요',
      archiveEmptySub: '손금이나 관상을 본 뒤 보관함에 저장해 보세요.',
      archiveEmptyBtn: '손금 보러 가기',
      archiveOpen: '다시 보기',
      archiveDel: '삭제',
      archiveDeleted: '보관함에서 지웠어요',
      archiveNoPhoto: '사진 없는 풀이',
      archiveCount: function (n) { return '총 ' + n + '개 · 최대 50개'; },
      /* compat */
      compat: {
        eyebrow: '💑 손금·관상 궁합',
        chip: '체험용 샘플',
        heading: '두 사람의 손과 얼굴로 보는 케미',
        sub: '한 사람은 먼저 웃고, 한 사람은 한 박자 늦게 웃는 조합',
        score: 87,
        summary: '손금은 서로 다른 리듬을 갖고 있고, 관상은 닮은 온도를 갖고 있어요. 함께할수록 편안해지는 인연이에요.',
        bars: [
          { name: '손금 케미', score: 89, text: '닮은 생활 리듬 — 한 사람이 챙기면 다른 사람이 편해져요' },
          { name: '관상 케미', score: 84, text: '서로를 편하게 하는 인상 — 처음 만난 날부터 어색하지 않아요' },
          { name: '대화 궁합', score: 88, text: '말은 짧게, 마음은 깊게 — 오래 이야기할수록 편해져요' }
        ],
        goodTitle: '함께하면 좋은 것',
        goodText: '저녁 산책, 여행 계획 세우기, 작은 집안일 나누기',
        cautionTitle: '조심할 것',
        cautionText: '피곤할 때 말이 짧아져요. 한 박자 쉬고 말해요',
        note: '정식 오픈 시 두 사람의 손 사진·얼굴 사진으로 풀어드려요. 사진은 저장되지 않아요.',
        btnPalm: '내 손금 먼저 보기',
        btnFace: '내 관상 먼저 보기'
      },
      /* 2027 */
      y2027: {
        eyebrow: '📅 2027 운 흐름 · 정미년 🐑',
        heading: '차분히 밀어붙이면 결실이 보이는 한 해',
        score: 82,
        summary: '손금의 꾸준함과 관상의 편안한 신뢰가 2027년에 잘 어울리는 흐름이에요. 서두르는 봄보다 가을에 빛이 나요.',
        seasons: [
          { name: '봄', score: 84, text: '씨앗을 심는 때 — 배움과 시작에 좋아요' },
          { name: '여름', score: 76, text: '속도보다 체력 — 컨디션 관리가 우선이에요' },
          { name: '가을', score: 88, text: '수확과 인연 — 미뤄 둔 일이 결실로 이어져요' },
          { name: '겨울', score: 80, text: '정리하고 내실 — 새 계획은 차분히 준비해요' }
        ],
        strengthsTitle: '올해의 강점',
        strengths: [
          '꾸준함이 무기예요 — 손금 두뇌선이 곧게 뻗어 있어요',
          '사람이 따라오는 편안한 인상 — 관상 눈매·입매가 부드러워요',
          '새는 돈을 잡아요 — 재물선이 안정적이어요'
        ],
        cautionsTitle: '올해의 주의점',
        cautions: [
          '참다가 한 번에 터지는 말투 — 작은 마음도 바로 말로 꺼내요',
          '가을철 일정 과부하 — 한 달에 하루는 비워 두세요'
        ],
        note: '데모 샘플 풀이 · 정식 오픈 시 내 손금·관상으로 맞춤 분석해요'
      },
      /* sheets */
      sheetLoginTitle: '로그인',
      sheetLoginBody: '<div class="sheet-hero"><span class="sheet-emoji">✨</span><h3>정식 오픈 시 연결 예정이에요</h3><p>별별사주·별별타로와 같은 <strong>별별 계정</strong> 하나로 로그인할 수 있어요. 지금은 시안 체험이라 로그인 없이도 모든 메뉴를 눌러볼 수 있어요.</p></div><div class="auth-chips"><span>G Google</span><span>💬 카카오</span><span>✉️ 이메일</span></div><p class="sheet-small">정식 오픈 시 Supabase 인증으로 연결되고, ⭐ 별 지갑도 세 앱이 함께 써요.</p>',
      sheetTermsTitle: '이용약관',
      sheetTermsBody: '<h3>1. 서비스 성격</h3><p>별별손금은 전통 해석에 기반한 재미와 자기 성찰용 콘텐츠예요. 의학적·과학적 진단이나 법률·투자 조언이 아니에요.</p><h3>2. 이용</h3><p>만 14세 이상 누구나 무료 요약을 이용할 수 있어요. 심층 분석은 ⭐ 별 1개로 열려요(정식 오픈 시 1,900원, 10+1개 9,900원).</p><h3>3. 사진 이용</h3><p>본인 또는 동의를 받은 사람의 사진만 올려 주세요. 타인의 사진을 무단으로 올리면 책임은 올린 사람에게 있어요.</p><h3>4. 책임의 한계</h3><p>풀이 결과를 참고한 결정과 그 결과는 이용자 본인의 몫이에요.</p><h3>5. 문의</h3><p>help.bbstudio@gmail.com</p><p class="sheet-small">※ 시안용 약관 예시이며 정식 오픈 전에 전문가 검토를 거쳐 확정돼요.</p>',
      sheetPrivacyTitle: '개인정보처리방침',
      sheetPrivacyBody: '<div class="policy-highlight"><span>🔒</span><div><strong>사진은 서버에 저장하지 않습니다</strong><p>분석이 끝나는 순간 바로 사라져요. 결과 카드와 보관함에도 사진은 담기지 않아요.</p></div></div><h3>1. 사진 처리</h3><ul><li>선택한 사진은 내 브라우저 안에서만 미리 보여요.</li><li>현재 시안 단계에서는 사진 파일이 서버로 전송·저장되지 않아요.</li><li>분석 직후와 페이지를 나가는 즉시 메모리에서 삭제돼요.</li><li>결과 카드(1080×1350)에는 풀이 결과만 담기고 사진은 들어가지 않아요.</li></ul><h3>2. 보관함</h3><ul><li>보관함에는 풀이 글자만 내 기기(localStorage)에 최대 50건 저장돼요.</li><li>사진은 보관함에 절대 저장되지 않아요.</li></ul><h3>3. 정식 오픈 시</h3><ul><li>실제 사진 분석은 Google Gemini Vision API에 위탁하며, 전송한 사진은 분석 직후 파기해요.</li><li>로그인 시 이메일 등 계정 정보를 Supabase에 안전하게 보관해요.</li></ul><h3>4. 문의</h3><p>help.bbstudio@gmail.com</p><p class="sheet-small">※ 시안용 예시이며 정식 오픈 전에 전문가 검토를 거쳐 확정돼요.</p>',
      sheetInviteTitle: '별 나눠주기',
      sheetInviteBody: '<div class="sheet-hero"><span class="sheet-emoji">🎁</span><h3>친구에게 별을 나눠주세요</h3><p>친구가 내 링크로 들어오면 <strong>둘 다 ⭐ 별 1개</strong>를 받아요. 초대한 쪽은 최대 5개까지 받을 수 있어요.</p></div><button class="btn primary" type="button" disabled>초대 링크 만들기 (정식 오픈 시)</button><p class="sheet-small">로그인이 열리면 바로 쓸 수 있어요.</p>',
      sheetInstallTitle: '홈 화면에 추가',
      sheetInstallBody: '<div class="sheet-hero"><span class="sheet-emoji">📲</span><h3>홈 화면에 별별손금 추가하기</h3></div><div class="install-steps"><h4>안드로이드 (Chrome)</h4><ol><li>오른쪽 위 <strong>⋮</strong> 메뉴를 눌러요.</li><li><strong>홈 화면에 추가</strong> 또는 <strong>앱 설치</strong>를 골라요.</li><li>이름을 확인하고 <strong>추가</strong>를 누르면 끝!</li></ol></div><div class="install-steps"><h4>아이폰 (Safari)</h4><ol><li>아래쪽 <strong>공유</strong> 버튼을 눌러요.</li><li><strong>홈 화면에 추가</strong>를 골라요.</li><li>오른쪽 위 <strong>추가</strong>를 누르면 끝!</li></ol></div><p class="sheet-small">에메랄드빛 황금 손바닥 아이콘이 홈 화면에 생겨요.</p>',
      sheetDeepTitle: '⭐ 심층 분석 미리보기',
      sheetDeepLead: '별 1개로 열리는 심층 풀이에는 이런 내용이 담겨요.',
      sheetDeepItems: [
        ['손금 4선 디테일', '선의 시작과 끝, 갈라짐·작은 가지까지 세부 해석'],
        ['시기별 흐름', '2027년 재물운·애정운·직업운이 움직이는 시기'],
        ['오관 밸런스 리포트', '관상과 손금을 함께 본 강점·보완 포인트'],
        ['오늘의 실천 조언 3', '바로 해볼 수 있는 작고 구체적인 행동'],
        ['꼬리 질문', '궁금한 점을 더하면 이어지는 맞춤 풀이']
      ],
      sheetDeepNote: '정식 오픈 시 ⭐ 별 1개(1,900원)로 열려요. 별별사주·별별타로와 같은 별 지갑을 함께 써요.',
      deepPreviewLabel: '미리 보기',
      deepPreviewText: '두뇌선 끝의 작은 갈라짐은 새로운 선택지가 생기는 때를 알려요. 2027년 가을, 미뤄 둔 공부나 자격증에 다시 손을 대기 좋은 흐름이에요.',
      sheetOk: '확인',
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
      qContrastFace: '구도·대비',
      qContrastGoodFace: '대비 좋아요',
      qContrastLow: '대비가 낮아요',
      qMetricBright: function (v) { return '평균 밝기 ' + v + '%'; },
      qMetricSharp: function (v) { return '선명 지수 ' + v; },
      qMetricContrast: function (v) { return '명암 대비 ' + v + '%'; },
      qAllGood: '손금이 잘 보여요! 이대로 풀이를 볼 수 있어요 ✨',
      qAdviceTitle: '이렇게 다시 찍어 보면 더 잘 보여요',
      qAdviceDarkPalm: '너무 어두워요 · 창가 자연광에서 손바닥을 펴고 다시 찍어 보세요',
      qAdviceDarkFace: '너무 어두워요 · 창가 자연광에서 얼굴을 정면으로 두고 다시 찍어 보세요',
      qAdviceBright: '빛이 너무 세요 · 손에 비치는 반사광을 피해 살짝 그늘진 밝은 곳에서 찍어 보세요',
      qAdviceSoft: '조금 흐릿해요 · 손을 고정하고 1초 멈춰 찍어 보세요',
      qAdviceBlur: '흔들렸어요 · 팔꿈치를 고정하고 손바닥을 펴서 다시 찍어 보세요',
      qAdviceContrastPalm: '창가 자연광에서 손바닥을 펴고 다시 찍어 보세요',
      qAdviceContrastFace: '창가 자연광에서 얼굴을 정면으로 두고 다시 찍어 보세요',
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
      faceSuccessTips: [
        { t: '밝은 자연광', d: '그늘·역광을 피해요' },
        { t: '정면·노필터', d: '머리카락이 이마를 가리지 않게' },
        { t: '안경은 잠시 벗기', d: '눈매가 잘 보이게' }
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
      docTitle: 'Byeolbyeol Palm — Palm & Face Reading',
      brand: '별별손금',
      langBtn: 'English',
      login: 'Sign in',
      sibLabel: 'Byeolbyeol Family',
      sib1: '별별사주',
      sib2: '별별타로',
      backHome: 'Home',
      home: 'Home',
      heroEyebrow: 'Byeolbyeol Studio · Palm & Face',
      heroTitle1: 'Your own star, written on',
      heroTitle2: 'your palm and face',
      heroTitle3: '',
      heroSub: 'One photo is enough. A warm reading of who you are today.',
      privacyChip: '0 photos stored · deleted at once',
      bigTitle: 'Large Text',
      bigDesc: 'One column · 1.2× text',
      bigOn: 'On',
      bigOff: 'Off',
      bigAria: 'Toggle large text mode',
      menuHead: 'What shall we read today?',
      menuHeadSub: 'Light and easy ✦',
      palmTitle: 'Palm Reading',
      palmDesc: 'Life · Heart · Head · Wealth lines',
      faceTitle: 'Face Reading',
      faceDesc: 'Forehead · eyes · nose · mouth · chin',
      compatTitle: 'Palm & Face Match',
      compatDesc: 'Chemistry of two people, read together',
      y2027Title: '2027 Flow',
      y2027Desc: 'Your year ahead: strengths & care points',
      tagFree: 'Free summary',
      tagStar1: '⭐ 1 Star deep',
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
      footerDisclaimer: 'This palm & face reading is a reference for fun and self-reflection based on traditional interpretation, not a medical or scientific diagnosis.',
      footerCopy: '© 2026 Byeolbyeol Studio · We never store your photos',
      palmEyebrow: '✋ Palm Reading',
      faceEyebrow: '😊 Face Reading',
      palmCaptureH: 'Fit your palm inside the guide',
      palmCaptureSub: 'Open your hand so the lines show clearly',
      faceCaptureH: 'Fit your face inside the guide',
      faceCaptureSub: 'Look straight ahead and smile a little',
      handLabel: 'Which hand shall we read?',
      leftHand: 'Left hand',
      leftHandSub: 'Born nature',
      rightHand: 'Right hand',
      rightHandSub: 'Now & ahead',
      privacyBadge: 'Your photo is never stored on a server — it disappears right after the reading',
      previewOnlyChip: 'Preview on this device only',
      photoPreviewAlt: 'Selected photo preview (never uploaded)',
      takePhoto: 'Take a photo',
      pickPhoto: 'Choose from album',
      analyzeThisPhoto: 'Read with this photo',
      clearPhoto: 'Delete photo now',
      demoBtn: 'Try with a sample — no photo',
      demoBtnSub: 'See a demo palm / face result right away',
      protoNote: 'This draft shows a <strong>demo sample reading</strong> · Gemini Vision AI will read real photos at launch',
      privacyStrip: 'Preview stays on your phone · not sent to a server in this draft · photo is deleted the moment you leave',
      palmTips: ['Open your palm and fit the fingertips inside the frame.', 'Shoot in bright light without a shadow.', 'Clearest when the lines are sharp.'],
      faceTips: ['Bright light · front-facing · no filter', 'Keep hair from covering your forehead.', 'Take glasses off for a moment.'],
      guidePalm: { heart: 'Heart', head: 'Head', life: 'Life', wealth: 'Wealth' },
      guideFace: { forehead: 'Forehead', eyes: 'Eyes', nose: 'Nose', mouth: 'Mouth·Chin', tip: 'Bright · front · no filter' },
      toastNotImage: 'Please pick an image file (jpg, png)',
      anPalmTitle: 'Reading along your palm lines…',
      anFaceTitle: 'Checking your feature balance…',
      anPhotoSub: 'Your photo disappears the moment the reading ends',
      anDemoSub: 'Reading a sample palm without a photo',
      anDemoSubFace: 'Reading a sample face without a photo',
      scoreSmall: 'Overall',
      balanceLabel: 'Feature balance',
      palmBreakTitle: 'The four palm lines',
      faceBreakTitle: 'Feature-by-feature balance',
      scoreHint: 'out of 100',
      demoChip: 'Demo sample',
      resultDemoNote: '✨ This is a <strong>demo sample reading</strong> · Gemini Vision AI will analyse real photos at launch',
      saveCard: 'Save result card',
      saveArchive: 'Save to Archive',
      savedArchive: 'Saved to Archive',
      deepBtn: 'Deep reading',
      deepBtnSub: '1 Star · preview',
      retakePalm: 'Retake the other hand',
      retakeFace: 'Retake the photo',
      disclaimer: 'This palm & face reading is a reference for fun and self-reflection based on traditional interpretation, not a medical or scientific diagnosis.',
      toastArchived: 'Saved to Archive · no photo was stored',
      toastCardSaved: 'Result card saved',
      toastCardReady: 'Result card is ready',
      shareSheetTitle: '📸 Result Card',
      shareCardNote: 'A card with only today’s reading — no photo inside (1080×1350 PNG).',
      shareCardSave: 'Save image',
      shareCardTip: 'If saving does not start, long-press the image to save it to Photos.',
      cardEmptyTag: '0 photos stored · reading only',
      cardModePalm: 'Palm Reading',
      cardModeFace: 'Face Reading',
      cardLeft: 'Left hand',
      cardRight: 'Right hand',
      cardOverall: 'Overall',
      cardFooterPrivacy: 'No photos stored · reading only',
      cardBrandSub: 'Byeolbyeol Studio · Palm & Face',
      close: 'Close',
      archiveHeadTitle: '🗂️ My Archive',
      archiveHead: 'Saved readings',
      archiveSub: 'Saved readings stay on this device only. No photos are saved.',
      archiveEmpty: 'No saved readings yet',
      archiveEmptySub: 'After a palm or face reading, save it here.',
      archiveEmptyBtn: 'Try a palm reading',
      archiveOpen: 'Open',
      archiveDel: 'Delete',
      archiveDeleted: 'Deleted from Archive',
      archiveNoPhoto: 'No-photo reading',
      archiveCount: function (n) { return n + ' saved · up to 50'; },
      compat: {
        eyebrow: '💑 Palm & Face Match',
        chip: 'Sample preview',
        heading: 'Chemistry read from two palms and faces',
        sub: 'One smiles first, the other follows a beat later',
        score: 87,
        summary: 'Your palms keep different rhythms, while your faces share the same warmth. A bond that gets more comfortable with time.',
        bars: [
          { name: 'Palm chemistry', score: 89, text: 'Shared daily rhythm — when one takes care of it, the other relaxes' },
          { name: 'Face chemistry', score: 84, text: 'A presence that puts each other at ease — never awkward from day one' },
          { name: 'Conversation', score: 88, text: 'Short words, deep hearts — easier the longer you talk' }
        ],
        goodTitle: 'Good together',
        goodText: 'Evening walks, planning trips, sharing the small chores',
        cautionTitle: 'Mind this',
        cautionText: 'Words get short when tired. Pause a beat before speaking',
        note: 'At launch, read it with both people’s palm and face photos. Photos are never stored.',
        btnPalm: 'My palm reading first',
        btnFace: 'My face reading first'
      },
      y2027: {
        eyebrow: '📅 2027 Flow · Year of the Goat 🐑',
        heading: 'A year where steady pushes bear fruit',
        score: 82,
        summary: 'The steadiness of your palm and the gentle trust in your face suit 2027 well. You shine more in autumn than in a hurried spring.',
        seasons: [
          { name: 'Spring', score: 84, text: 'Time to plant — good for learning and starting' },
          { name: 'Summer', score: 76, text: 'Stamina before speed — take care of your energy first' },
          { name: 'Autumn', score: 88, text: 'Harvest and people — delayed work turns into results' },
          { name: 'Winter', score: 80, text: 'Tidy up and settle — prepare new plans calmly' }
        ],
        strengthsTitle: 'Strengths this year',
        strengths: [
          'Steadiness is your weapon — your head line runs straight',
          'A comfortable presence people follow — soft eyes and mouth',
          'You keep money from leaking — a stable wealth line'
        ],
        cautionsTitle: 'Care points this year',
        cautions: [
          'Words that burst after holding back — say small feelings right away',
          'Autumn schedule overload — keep one day a month empty'
        ],
        note: 'Demo sample reading · at launch, analysed from your own palm and face'
      },
      sheetLoginTitle: 'Sign in',
      sheetLoginBody: '<div class="sheet-hero"><span class="sheet-emoji">✨</span><h3>Connected at official launch</h3><p>One <strong>Byeolbyeol account</strong> signs you in to 별별사주, 별별타로 and 별별손금. This is a draft, so every menu works without signing in.</p></div><div class="auth-chips"><span>G Google</span><span>💬 Kakao</span><span>✉️ Email</span></div><p class="sheet-small">At launch this connects through Supabase auth, and the ⭐ Star wallet is shared by all three apps.</p>',
      sheetTermsTitle: 'Terms of Use',
      sheetTermsBody: '<h3>1. Nature of the service</h3><p>별별손금 is fun, self-reflective content based on traditional interpretation. It is not medical, scientific, legal or investment advice.</p><h3>2. Use</h3><p>Anyone aged 14 or older can use the free summary. Deep readings open with ⭐ 1 Star (1,900 KRW at launch; 10+1 for 9,900 KRW).</p><h3>3. Photos</h3><p>Upload only your own photo or one you have consent for. You are responsible for photos of others you upload without permission.</p><h3>4. Limitation of liability</h3><p>Decisions made with the reading and their outcomes are the user’s own.</p><h3>5. Contact</h3><p>help.bbstudio@gmail.com</p><p class="sheet-small">※ Draft terms for this prototype; final wording will be reviewed before launch.</p>',
      sheetPrivacyTitle: 'Privacy Policy',
      sheetPrivacyBody: '<div class="policy-highlight"><span>🔒</span><div><strong>Photos are never stored on a server</strong><p>They vanish the moment the reading ends. Neither the result card nor the archive holds a photo.</p></div></div><h3>1. Photo handling</h3><ul><li>Your selected photo is previewed inside your browser only.</li><li>In this draft, the photo file is never sent to or stored on a server.</li><li>It is removed from memory right after the reading and as soon as you leave the page.</li><li>The result card (1080×1350) contains only the reading, never the photo.</li></ul><h3>2. Archive</h3><ul><li>The archive stores reading text only, on your device (localStorage), up to 50 items.</li><li>Photos are never saved in the archive.</li></ul><h3>3. At official launch</h3><ul><li>Real photo analysis will be entrusted to the Google Gemini Vision API, and photos sent are discarded right after analysis.</li><li>On sign-in, account details such as email are kept securely in Supabase.</li></ul><h3>4. Contact</h3><p>help.bbstudio@gmail.com</p><p class="sheet-small">※ Draft policy for this prototype; final wording will be reviewed before launch.</p>',
      sheetInviteTitle: 'Share a Star',
      sheetInviteBody: '<div class="sheet-hero"><span class="sheet-emoji">🎁</span><h3>Share a star with a friend</h3><p>When a friend joins through your link, <strong>you both get ⭐ 1 Star</strong>. The inviter earns up to 5.</p></div><button class="btn primary" type="button" disabled>Create invite link (at launch)</button><p class="sheet-small">Available as soon as sign-in opens.</p>',
      sheetInstallTitle: 'Add to Home Screen',
      sheetInstallBody: '<div class="sheet-hero"><span class="sheet-emoji">📲</span><h3>Add 별별손금 to your home screen</h3></div><div class="install-steps"><h4>Android (Chrome)</h4><ol><li>Tap the <strong>⋮</strong> menu at the top right.</li><li>Choose <strong>Add to Home screen</strong> or <strong>Install app</strong>.</li><li>Confirm the name and tap <strong>Add</strong>.</li></ol></div><div class="install-steps"><h4>iPhone (Safari)</h4><ol><li>Tap the <strong>Share</strong> button at the bottom.</li><li>Choose <strong>Add to Home Screen</strong>.</li><li>Tap <strong>Add</strong> at the top right.</li></ol></div><p class="sheet-small">An emerald-and-gold palm icon will appear on your home screen.</p>',
      sheetDeepTitle: '⭐ Deep Reading Preview',
      sheetDeepLead: 'The deep reading that opens with 1 Star includes:',
      sheetDeepItems: [
        ['The four lines in detail', 'Where each line begins and ends, forks and small branches'],
        ['Timing', 'When 2027 money, love and work currents move'],
        ['Feature balance report', 'Strengths and care points from palm and face together'],
        ['3 actions for today', 'Small, specific things you can try right away'],
        ['Follow-up questions', 'Add a question and the reading continues']
      ],
      sheetDeepNote: 'Opens at launch with ⭐ 1 Star (1,900 KRW). The same Star wallet works across 별별사주 and 별별타로.',
      deepPreviewLabel: 'Preview',
      deepPreviewText: 'A small fork at the end of your head line marks a moment when new options appear. In autumn 2027, it is a good current to pick up a postponed study or certificate again.',
      sheetOk: 'OK',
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
      qContrastFace: 'Framing & contrast',
      qContrastGoodFace: 'Contrast is good',
      qContrastLow: 'Low contrast',
      qMetricBright: function (v) { return 'Brightness ' + v + '%'; },
      qMetricSharp: function (v) { return 'Sharp index ' + v; },
      qMetricContrast: function (v) { return 'Contrast ' + v + '%'; },
      qAllGood: 'Your palm lines show well! Go ahead with this photo ✨',
      qAdviceTitle: 'Try this for a clearer photo',
      qAdviceDarkPalm: 'Too dark · In daylight by a window, open your palm and take it again',
      qAdviceDarkFace: 'Too dark · In daylight by a window, face the camera straight and take it again',
      qAdviceBright: 'Too bright · Avoid glare on your hand and shoot in slightly shaded daylight',
      qAdviceSoft: 'A little blurry · Hold still for a second and take it again',
      qAdviceBlur: 'Shaky · Rest your elbow, open your palm and take it again',
      qAdviceContrastPalm: 'In daylight by a window, open your palm and take it again',
      qAdviceContrastFace: 'In daylight by a window, face the camera straight and take it again',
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
      faceSuccessTips: [
        { t: 'Bright natural light', d: 'Avoid shade and backlight' },
        { t: 'Front-facing, no filter', d: 'Keep hair off your forehead' },
        { t: 'Glasses off for a moment', d: 'So your eyes show clearly' }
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
      },
      'face': {
        mode: 'face', hand: null, label: '관상 풀이',
        title: '첫눈에 신뢰가 가는, 온화한 사람',
        keywords: ['편안한 신뢰', '고른 오관', '깊은 시선'],
        score: 86,
        balance: 88,
        summary: '고요한 눈빛 속에 기준이 있고, 그 기준이 주변을 편안하게 만들어요.',
        lines: [
          { emoji: '🌅', name: '이마', sub: '초년운', score: 84, text: '이마가 넓고 고르게 열려 있어요. 어린 시절부터 호기심이 많고 주변의 도움을 잘 받는 상이에요. 초년의 경험이 지금의 판단력으로 잘 이어지고 있어요.' },
          { emoji: '👁️', name: '눈매', sub: '인연운', score: 88, text: '눈이 맑고 시선이 흔들림 없이 편안해요. 사람을 오래, 깊게 보는 타입이라 인연이 길게 남아요. 먼저 건네는 한 마디가 귀한 인연을 더 가까이 데려와요.' },
          { emoji: '🪙', name: '코', sub: '재물운', score: 83, text: '코가 단정하고 콧방울이 안정적이에요. 돈을 쓰는 기준이 분명하고, 큰 지출 앞에서 한 번 더 따져보는 습관이 있어요. 다만 나를 위한 투자는 아끼지 마세요.' },
          { emoji: '🍃', name: '입·턱', sub: '말년운', score: 87, text: '입 모양이 부드럽고 턱이 단단하게 받쳐 주고 있어요. 말보다 행동으로 신뢰를 쌓는 타입이라 나이 들수록 곁에 사람이 남아요. 저녁 산책만으로도 그 기운이 오래가요.' }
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
      },
      'face': {
        mode: 'face', hand: null, label: 'Face Reading',
        title: 'A gentle face people trust',
        keywords: ['Calm trust', 'Balanced features', 'Deep gaze'],
        score: 86,
        balance: 88,
        summary: 'There is a quiet standard behind your eyes, and it makes everyone around you feel at ease.',
        lines: [
          { emoji: '🌅', name: 'Forehead', sub: 'Early years', score: 84, text: 'Your forehead is broad and evenly open. Curious from childhood, you take help from others easily. What you learned early is now turning into good judgment.' },
          { emoji: '👁️', name: 'Eyes', sub: 'Relationships', score: 88, text: 'Your eyes are clear and your gaze rests without wavering. You see people long and deep, so your bonds last. One small first word brings precious ties closer.' },
          { emoji: '🪙', name: 'Nose', sub: 'Wealth', score: 83, text: 'Your nose is neat with steady nostrils. You know your own spending rules and pause before big purchases. Still, don’t skimp on investing in yourself.' },
          { emoji: '🍃', name: 'Mouth · Chin', sub: 'Later years', score: 87, text: 'A soft mouth shape rests on a firm chin. You build trust through actions more than words, so people stay by your side as years pass. Even an evening walk keeps that warmth going.' }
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

  function faceGuideSVG() {
    var t = T[state.lang].guideFace;
    function chip(y, txt) {
      return '<rect x="230" y="' + y + '" width="68" height="21" rx="10.5" fill="#FFFFFF" fill-opacity="0.95" stroke="rgba(217,119,6,0.5)" stroke-width="1"/>' +
        '<text x="264" y="' + (y + 14.6) + '" text-anchor="middle" font-size="10" font-weight="700" fill="#7A4708" font-family="Pretendard, Noto Sans CJK KR, sans-serif">' + esc(txt) + '</text>';
    }
    return '<svg viewBox="0 0 300 250" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<defs><linearGradient id="gFaceFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFFFFF" stop-opacity="0.8"/><stop offset="1" stop-color="#E4F6F0" stop-opacity="0.5"/></linearGradient></defs>' +
      '<line x1="150" y1="6" x2="150" y2="224" stroke="rgba(15,118,110,0.3)" stroke-width="1.4" stroke-dasharray="4 6"/>' +
      '<ellipse cx="150" cy="114" rx="72" ry="96" fill="url(#gFaceFill)" stroke="rgba(15,118,110,0.48)" stroke-width="2.2" stroke-dasharray="6 5"/>' +
      '<ellipse cx="150" cy="114" rx="58" ry="82" fill="none" stroke="rgba(15,118,110,0.16)" stroke-width="1.2" stroke-dasharray="2 6"/>' +
      '<line x1="80" y1="112" x2="220" y2="112" stroke="rgba(15,118,110,0.3)" stroke-width="1.4" stroke-dasharray="4 5"/>' +
      '<g fill="none" stroke="#D97706" stroke-width="2.8" stroke-linecap="round">' +
      '<path d="M112 94 Q124 87 136 94"/><path d="M164 94 Q176 87 188 94"/>' +
      '<path d="M112 112 Q124 104 136 112"/><path d="M164 112 Q176 104 188 112"/>' +
      '<path d="M150 112 L150 150"/><path d="M142 157 Q150 161 158 157"/>' +
      '<path d="M130 180 Q150 190 170 180"/>' +
      '</g>' +
      '<g fill="none" stroke="rgba(217,119,6,0.55)" stroke-width="1.2" stroke-dasharray="2.5 3" stroke-linecap="round">' +
      '<path d="M230 48 L198 64"/><path d="M230 106 L202 112"/><path d="M230 148 L162 150"/><path d="M230 192 L176 186"/>' +
      '</g>' +
      chip(38, t.forehead) + chip(96, t.eyes) + chip(138, t.nose) + chip(182, t.mouth) +
      '<rect x="70" y="224" width="160" height="22" rx="11" fill="#FFFFFF" fill-opacity="0.92" stroke="rgba(15,118,110,0.35)" stroke-width="1"/>' +
      '<text x="150" y="239" text-anchor="middle" font-size="9.8" font-weight="700" fill="#0F5A52" font-family="Pretendard, Noto Sans CJK KR, sans-serif">' + esc(t.tip) + '</text>' +
      '</svg>';
  }

  /* =========================================================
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
          '<span class="m-tags"><span class="tag free">' + esc(t.tagFree) + '</span><span class="tag star">' + esc(t.tagStar1) + '</span></span>' +
        '</button>' +
        '<button class="menu-card card-face" type="button" data-go="face">' +
          '<span class="m-icon" aria-hidden="true">😊</span>' +
          '<span class="m-title">' + esc(t.faceTitle) + '</span>' +
          '<span class="m-desc">' + esc(t.faceDesc) + '</span>' +
          '<span class="m-tags"><span class="tag free">' + esc(t.tagFree) + '</span><span class="tag star">' + esc(t.tagStar1) + '</span></span>' +
        '</button>' +
        '<button class="menu-card card-compat" type="button" data-go="compat">' +
          '<span class="m-icon" aria-hidden="true">💑</span>' +
          '<span class="m-title">' + esc(t.compatTitle) + '</span>' +
          '<span class="m-desc">' + esc(t.compatDesc) + '</span>' +
          '<span class="m-tags"><span class="tag star">' + esc(t.tagCompat) + '</span></span>' +
        '</button>' +
        '<button class="menu-card card-2027" type="button" data-go="2027">' +
          '<span class="m-icon" aria-hidden="true">📅</span>' +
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
     CAPTURE (palm / face)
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

  function buildQualityTiles(q, t, isFace) {
    var bLevel = q.brightness === 'good' ? 'good' : (q.brightness === 'dark' ? 'bad' : 'warn');
    var bText = q.brightness === 'good' ? t.qBrightGood : (q.brightness === 'dark' ? t.qBrightDark : t.qBrightBright);
    var sLevel = q.sharpness === 'good' ? 'good' : (q.sharpness === 'blur' ? 'bad' : 'warn');
    var sText = q.sharpness === 'good' ? t.qSharpGood : (q.sharpness === 'blur' ? t.qSharpBlur : t.qSharpSoft);
    var cLevel = q.contrast === 'good' ? 'good' : 'warn';
    var cText = q.contrast === 'good' ? (isFace ? t.qContrastGoodFace : t.qContrastGood) : t.qContrastLow;
    return qualityTile('brightness', '💡', t.qBright, bText, t.qMetricBright(q.metrics.brightPct), bLevel) +
      qualityTile('sharpness', '🔎', t.qSharp, sText, t.qMetricSharp(q.metrics.sharpIndex), sLevel) +
      qualityTile('contrast', '🎯', isFace ? t.qContrastFace : t.qContrast, cText, t.qMetricContrast(q.metrics.contrastPct), cLevel);
  }

  function qualityAdvice(q, mode, t) {
    var list = [];
    if (q.brightness === 'dark') list.push(mode === 'palm' ? t.qAdviceDarkPalm : t.qAdviceDarkFace);
    if (q.brightness === 'bright') list.push(t.qAdviceBright);
    if (q.sharpness === 'blur') list.push(t.qAdviceBlur);
    else if (q.sharpness === 'soft') list.push(t.qAdviceSoft);
    /* the dark-photo advice already carries the natural-light sentence, so no duplicate line */
    if (q.contrast === 'low' && q.brightness !== 'dark') list.push(mode === 'palm' ? t.qAdviceContrastPalm : t.qAdviceContrastFace);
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
      '<div class="q-list">' + buildQualityTiles(q, t, state.mode === 'face') + '</div>';
    if (issue) {
      html += '<div class="q-advice" id="qAdvice"><strong>' + esc(t.qAdviceTitle) + '</strong><ul>' +
        qualityAdvice(q, state.mode, t).map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') + '</ul></div>';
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
      startAnalysis(true);   /* apply the enhance and go straight on to the reading */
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

  function successTipsHtml(isPalm) {
    var t = T[state.lang];
    var tips = isPalm ? t.palmSuccessTips : t.faceSuccessTips;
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
    var mode = state.mode;
    var isPalm = mode === 'palm';
    $('#view-capture').innerHTML =
      '<button class="back-link" type="button" data-go="home">← ' + esc(t.backHome) + '</button>' +
      '<div class="view-head">' +
        '<span class="eyebrow">' + esc(isPalm ? t.palmEyebrow : t.faceEyebrow) + '</span>' +
        '<h2 class="view-title">' + esc(isPalm ? t.palmCaptureH : t.faceCaptureH) + '</h2>' +
        '<p class="view-sub">' + esc(isPalm ? t.palmCaptureSub : t.faceCaptureSub) + '</p>' +
      '</div>' +
      (isPalm ?
        '<div class="seg" id="handSeg" role="radiogroup" aria-label="' + esc(t.handLabel) + '">' +
          '<button class="seg-btn' + (state.hand === 'left' ? ' active' : '') + '" type="button" role="radio" aria-checked="' + (state.hand === 'left') + '" data-hand="left"><strong>' + esc(t.leftHand) + '</strong><small>' + esc(t.leftHandSub) + '</small></button>' +
          '<button class="seg-btn' + (state.hand === 'right' ? ' active' : '') + '" type="button" role="radio" aria-checked="' + (state.hand === 'right') + '" data-hand="right"><strong>' + esc(t.rightHand) + '</strong><small>' + esc(t.rightHandSub) + '</small></button>' +
        '</div>' : '') +
      '<div class="capture-card">' +
        '<div class="privacy-badge" id="privacyBadge"><span class="pb-lock" aria-hidden="true">🔒</span><span>' + esc(t.privacyBadge) + '</span></div>' +
        '<div class="preview-frame' + (state.photo ? ' has-photo' : '') + '" id="previewFrame">' +
          '<div class="guide-layer">' + (isPalm ? palmGuideSVG() : faceGuideSVG()) + '</div>' +
          (state.photo ? '<img class="photo-img" id="photoImg" src="' + state.photo.url + '" alt="' + esc(t.photoPreviewAlt) + '"><canvas class="photo-img" id="photoCanvas" hidden aria-label="' + esc(t.enhLabel) + '"></canvas><span class="photo-chip">' + esc(t.previewOnlyChip) + '</span>' : '') +
        '</div>' +
        '<div id="photoTools" class="photo-tools"></div>' +
        successTipsHtml(isPalm) +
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
      (isPalm ? manualCardHtml() : '') +
      '<div class="privacy-strip">🛡️ ' + esc(t.privacyStrip) + '</div>' +
      '<input type="file" id="cameraInput" accept="image/*" capture="' + (isPalm ? 'environment' : 'user') + '" hidden>' +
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
    var demoBtn = $('#demoBtn'); if (demoBtn) demoBtn.addEventListener('click', function () { startAnalysis(false); });
    var photoBtn = $('#analyzePhotoBtn'); if (photoBtn) photoBtn.addEventListener('click', function () { startAnalysis(true); });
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
    var mode = state.mode;
    var isDemo = !usePhoto;
    var overlay = $('#analyzing');
    overlay.innerHTML =
      '<div class="an-card">' +
        '<div class="an-visual">' + (mode === 'palm' ? goldPalmSVG() : '<span class="an-face" aria-hidden="true">😊</span>') + '<span class="an-scan"></span></div>' +
        '<p class="an-title">' + esc(mode === 'palm' ? t.anPalmTitle : t.anFaceTitle) + '</p>' +
        '<p class="an-sub">' + esc(isDemo ? (mode === 'palm' ? t.anDemoSub : t.anDemoSubFace) : t.anPhotoSub) + '</p>' +
        '<div class="an-dots" aria-hidden="true"><span></span><span></span><span></span></div>' +
      '</div>';
    overlay.hidden = false;
    overlay.setAttribute('aria-hidden', 'false');
    window.clearTimeout(startAnalysis._timer);
    startAnalysis._timer = window.setTimeout(function () {
      var kind = mode === 'palm' ? (state.hand === 'left' ? 'palm-left' : 'palm-right') : 'face';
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
        '<span class="res-demo-chip' + (isManual ? ' manual' : '') + '">' + esc(isManual ? t.manualResultChip : t.demoChip) + '</span>' +
      '</div>' +
      '<article class="res-hero">' +
        '<span class="res-stars" aria-hidden="true">✦</span>' +
        '<span class="res-eyebrow">' + (r.mode === 'palm' ? '✋ ' : '😊 ') + esc(modeLabel) + '</span>' +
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
        (r.mode === 'face' && r.balance ?
          '<div class="balance-box"><div class="balance-head"><span>' + esc(t.balanceLabel) + '</span><strong>' + r.balance + '%</strong></div><div class="bar gold"><span style="width:' + r.balance + '%"></span></div></div>' : '') +
      '</article>' +
      '<div class="sec-head"><h2>' + esc(r.mode === 'palm' ? t.palmBreakTitle : t.faceBreakTitle) + '</h2><span>' + esc(t.scoreHint) + '</span></div>' +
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
      '<div class="res-actions">' +
        '<button class="btn primary lg" id="shareCardBtn" type="button">📸 ' + esc(t.saveCard) + '</button>' +
        '<div class="row2">' +
          '<button class="btn soft col" id="saveArchiveBtn" type="button"' + (state.saved ? ' disabled' : '') + '>' + (state.saved ? '✓ ' + esc(t.savedArchive) : '🗂️ ' + esc(t.saveArchive)) + '</button>' +
          '<button class="btn gold col" id="deepBtn" type="button"><span>⭐ ' + esc(t.deepBtn) + '</span><small>' + esc(t.deepBtnSub) + '</small></button>' +
        '</div>' +
        '<button class="btn ghost" id="retakeBtn" type="button">↺ ' + esc(r.mode === 'palm' ? t.retakePalm : t.retakeFace) + '</button>' +
      '</div>' +
      '<p class="disclaimer">' + esc(T[L].disclaimer) + '</p>';

    var shareBtn = $('#shareCardBtn'); if (shareBtn) shareBtn.addEventListener('click', openShareCard);
    var saveBtn = $('#saveArchiveBtn'); if (saveBtn) saveBtn.addEventListener('click', saveResultToArchive);
    var deepBtn = $('#deepBtn'); if (deepBtn) deepBtn.addEventListener('click', function () { openSheet('deep'); });
    var retake = $('#retakeBtn'); if (retake) retake.addEventListener('click', function () { go(r.mode); });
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
    var modeLabel = r.mode === 'palm'
      ? t.cardModePalm + ' · ' + (r.hand === 'left' ? t.cardLeft : t.cardRight)
      : t.cardModeFace;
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
    ctx.fillText('songeum.bbstudio.kr', 560, 1266);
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
    var fname = 'bbsongeum_card_' + (r.mode === 'palm' ? (r.hand || 'palm') : 'face') + '_' + (r.date || todayISO()) + '.png';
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
        return '<div class="archive-item ' + (it.mode === 'face' ? 'face' : 'palm') + '">' +
          '<span class="ar-emoji" aria-hidden="true">' + (it.mode === 'face' ? '😊' : '✋') + '</span>' +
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
        '<div class="duo-card" aria-hidden="true"><span class="duo-avatar">🙂</span><span class="duo-heart">♥</span><span class="duo-avatar b">😊</span></div>' +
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
          '<button class="btn soft" type="button" data-go="face">😊 ' + esc(c.btnFace) + '</button>' +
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
          '<button class="btn soft" type="button" data-go="face">😊 ' + esc(state.lang === 'ko' ? '내 관상 보기' : 'My face reading') + '</button>' +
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
    else if (type === 'deep') {
      var items = t.sheetDeepItems.map(function (it, i) {
        return '<li><span class="dl-num">' + (i + 1) + '</span><div><strong>' + esc(it[0]) + '</strong><small>' + esc(it[1]) + '</small></div></li>';
      }).join('');
      var html = '<p style="margin:0 0 4px">' + esc(t.sheetDeepLead) + '</p>' +
        '<ul class="deep-list">' + items + '</ul>' +
        '<div class="deep-lock-note">🔒 ' + esc(t.sheetDeepNote) + '</div>' +
        '<p class="sheet-small" style="margin-top:2px"><strong>' + esc(t.deepPreviewLabel) + '</strong> · ' + esc(t.deepPreviewText) + '</p>' +
        '<div class="sheet-actions"><button class="btn gold" type="button" id="deepOkBtn">' + esc(t.sheetOk) + '</button></div>';
      openSheetContent(t.sheetDeepTitle, html);
      var ok = $('#deepOkBtn');
      if (ok) ok.addEventListener('click', closeSheet);
    }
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
    var targetEl = document.getElementById('view-' + ((v === 'palm' || v === 'face') ? 'capture' : v));
    if (targetEl) targetEl.hidden = false;

    renderChrome();
    if (v === 'home') renderHome();
    else if (v === 'palm' || v === 'face') { state.mode = v; renderCapture(); }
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
    setEnhanceMode: setEnhanceMode
  };
})();
