import { FS, FSD } from './shaders';

// 창문 하나: 세로 32×64 LED 판넬 장면 엔진 (window_led.html 스크립트 기반)
// onPick(v): 장면 버튼을 눌렀을 때 소켓으로 알리고 true를 돌려주면 서버 응답으로 전환, 아니면 바로 전환
// led: { ready(ms) → 이번 프레임을 보낼지, send(rgba) → 32×64 RGBA (아래 줄부터) }
export function initWindow({ onPick, led } = {}) {
  let api = { setView() {}, destroy() {} };
  const cv = document.getElementById('c');
  const gl = cv.getContext('webgl', {antialias:false});
  const BEAT = 60 / 84;
  const S = {calKind:0, evtH:(new Date().getHours() + 1) % 24, appN:1, from:0, to:0, tr:1, startAt:0, scene:0, bright:1, cur:null, fromP:null, near:0, nearV:0, manual:0, cam:0};
  const stEl = document.getElementById('st'), subEl = document.getElementById('stSub');
  const say = (a, b) => { stEl.textContent = a; subEl.textContent = b; };

  if (!gl){ cv.replaceWith(Object.assign(document.createElement('p'), {className:'err', textContent:'이 브라우저에서 WebGL을 사용할 수 없습니다.'})); }
  else {
    const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const link = (src, names) => { const p = gl.createProgram();
      gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }'));
      gl.attachShader(p, sh(gl.FRAGMENT_SHADER, src)); gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      const U = {}; names.forEach(n => U[n] = gl.getUniformLocation(p, n)); return {p, U}; };
    const P1 = link(FS, ['u_res','u_time','u_c','u_hs','u_r','u_skew','u_tilt','u_rad','u_vy','u_dir','u_st','u_rim','u_rw','u_rim2','u_out','u_bg','u_bgc','u_soft','u_wave','u_ps','u_clk','u_pulse','u_near','u_app','u_appT','u_appN','u_cal','u_evt','u_evtA','u_info','u_ck','u_heat','u_tc1','u_tc2','u_shd','u_scn','u_blr','u_ctex','u_txt','u_len','u_clock','u_bright']);
    const P2 = link(FSD, ['u_tex','u_res','u_tb']);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const tex = gl.createTexture(), fbo = gl.createFramebuffer(); let tw = 0, th = 0, tl = -1;
    // 큰 시계: 헬베티카 볼드 이탤릭으로 그려 흐린 뒤 텍스처로 (시 = 빨강 채널, 분 = 초록 채널)
    const cc = document.createElement('canvas'); cc.width = 128; cc.height = 256; const cx2 = cc.getContext('2d');
    const clkTex = gl.createTexture(); let clkKey = '';
    function drawClock(hh, mm){
      const key = hh + ':' + mm; if (key === clkKey) return; clkKey = key;
      cx2.setTransform(1, 0, 0, 1, 0, 0); cx2.filter = 'none'; cx2.globalCompositeOperation = 'source-over';
      cx2.fillStyle = '#000'; cx2.fillRect(0, 0, 128, 256);           // 불투명 검정 위에 그려야 흐림이 색 값에도 반영됨
      cx2.globalCompositeOperation = 'lighter'; cx2.textBaseline = 'alphabetic';
      cx2.font = 'italic 500 74px "Helvetica Neue", Helvetica, Arial, sans-serif';
      // 자간을 바짝 붙이고, 글자마다 흐림 정도를 다르게 (또렷한 글자 · 크게 번진 글자가 섞임)
      const blurs = [[1.6, 2.6], [1.6, 2.6]];                       // 왼쪽 숫자는 또렷, 오른쪽 숫자는 크게 번짐
      [[hh, 0, 74, 'rgb(255,0,0)'], [mm, 1, 142, 'rgb(0,255,0)']].forEach(([txt, row, y, col]) => {
        const w0 = cx2.measureText(txt[0]).width, track = -4, total = w0 + cx2.measureText(txt[1]).width + track;
        let x = 128 - total - 5;                                       // 오른쪽에 붙임
        [...txt].forEach((ch, k) => {
          cx2.setTransform(1, 0, -0.14, 1, 0, 0); cx2.filter = 'blur(' + blurs[row][k] + 'px)'; cx2.fillStyle = col;
          cx2.fillText(ch, x, y); x += cx2.measureText(ch).width + track; });
        // 파랑 채널: 아주 넓게 흐린 같은 글자 → 글자 둘레의 검은 공간과 파란 번짐
        let x2 = 128 - total - 5;
        [...txt].forEach(ch => { cx2.setTransform(1, 0, -0.14, 1, 0, 0); cx2.filter = 'blur(8px)'; cx2.fillStyle = 'rgb(0,0,255)';
          cx2.fillText(ch, x2, y); cx2.fillText(ch, x2, y); x2 += cx2.measureText(ch).width + track; });
      });
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, clkTex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cc);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.activeTexture(gl.TEXTURE0);
    }

    // 장면 = 같은 빛 덩어리의 값 묶음
    const SC = [
      null,
      {c:[0.36,0.12], hs:[0.27,0.66], r:0.20, skew:0.10, tilt:0.0, rad:0.0, dir:[0,1], vy:[0.0,0.78],
       st:[[0.42,0.60,0.80],[0.71,0.63,0.82],[0.84,0.63,0.82],[0.90,0.58,0.62],[0.90,0.45,0.25]],
       rim:[0.82,0.32,0.07], rw:0.05, rim2:[0.28,0.09,0.03], out:[0.06,0.03,0.02], bg:0, bgc:[[0,0,0],[0,0,0],[0,0,0]], soft:0.06, wave:1.0, ps:0.0, clk:1},
      {c:[0.27,0.06], hs:[0.25,0.74], r:0.22, skew:0.05, tilt:-0.7, rad:0.65, dir:[0,1], vy:[0.0,0.85],
       st:[[0.0,0.0,0.0],[0.02,0.0,0.0],[0.07,0.01,0.01],[0.30,0.03,0.02],[0.68,0.08,0.04]],
       rim:[0.96,0.33,0.04], rw:0.07, rim2:[0.98,0.66,0.12], out:[0.84,0.69,0.93], bg:0, bgc:[[0,0,0],[0,0,0],[0,0,0]], soft:0.08, wave:1.0, ps:0.0, clk:1},
      {c:[0.25,0.50], hs:[0.19,0.30], r:0.07, skew:0.0, tilt:0.0, rad:0.0, dir:[0,1], vy:[0.20,0.80],
       st:[[0.30,0.46,0.72],[0.46,0.62,0.84],[0.74,0.64,0.86],[0.90,0.62,0.70],[0.94,0.50,0.24]],     // 1·2번 색: 하늘 → 라일락 → 핑크 → 피치 → 주황
       rim:[0.84,0.66,0.92], rw:0.07, rim2:[0.18,0.07,0.05], out:[0,0,0], bg:1, bgc:[[0.46,0.62,0.84],[0.74,0.64,0.86],[0.92,0.56,0.40]], soft:0.10, wave:0.45, ps:0.03, clk:0},
      {c:[0.25,0.50], hs:[0.14,0.28], r:0.14, skew:0.0, tilt:0.0, rad:1.0, dir:[0,1], vy:[0.20,0.80],
       st:[[0.96,0.40,0.10],[0.98,0.58,0.14],[0.92,0.62,0.66],[0.76,0.64,0.86],[0.46,0.60,0.82]],     // 1·2번 색: 주황 → 노랑빛 주황 → 핑크 → 라일락 → 하늘
       rim:[0.50,0.64,0.86], rw:0.07, rim2:[0.10,0.12,0.24], out:[0,0,0], bg:1, bgc:[[0.96,0.46,0.16],[0.90,0.58,0.62],[0.62,0.62,0.88]], soft:0.13, wave:0.45, ps:0.10, clk:0},
    ];
    const WARM = [[1.0,0.86,0.58],[1.0,0.68,0.34],[1.0,0.52,0.26],[0.97,0.38,0.20],[0.90,0.26,0.14]];
    // 5 앱 알림: 앱 아이콘처럼 둥근 사각 창. 2초마다 다른 앱의 대표색 그라데이션으로 바뀜 (로고 모양 없이 색만, 흐리게)
    const APPS = [
      {name:'인스타그램', st:[[1.0,0.84,0.36],[0.99,0.50,0.16],[0.93,0.20,0.40],[0.80,0.16,0.62],[0.46,0.26,0.86]], rim:[0.95,0.45,0.60], rim2:[0.20,0.05,0.18]},
      {name:'페이스북',   st:[[0.30,0.90,1.0],[0.24,0.66,1.0],[0.10,0.45,0.98],[0.30,0.30,0.92],[0.52,0.26,0.88]], rim:[0.55,0.72,1.0], rim2:[0.06,0.06,0.30]},   // 시안 → 하늘 → 파랑 → 남보라 → 보라
      {name:'크롬',       st:[[0.93,0.24,0.20],[0.99,0.58,0.12],[0.98,0.82,0.14],[0.20,0.72,0.38],[0.24,0.50,0.98]], rim:[0.80,0.82,0.95], rim2:[0.08,0.10,0.22]},   // 빨강 → 주황 → 노랑 → 초록 → 파랑
      {name:'네이버',     st:[[0.88,0.98,0.30],[0.40,0.92,0.30],[0.02,0.80,0.28],[0.0,0.68,0.52],[0.04,0.48,0.62]], rim:[0.55,0.95,0.60], rim2:[0.02,0.14,0.12]},   // 라임 → 연두 → 초록 → 에메랄드 → 청록
    ];
    const APP_SW = 2;                                     // 2초마다 다른 앱
    function appNow(){
      const lt = performance.now() / 1000 - S.startAt, i = Math.floor(lt / APP_SW), k = smooth(clamp01((lt - i * APP_SW) / 0.9));
      const A = APPS[(i + APPS.length - 1) % APPS.length], B = APPS[i % APPS.length];
      return {A, B, k: i === 0 ? 1 : k, name: B.name, idx: i};
    }
    const APP = () => { const a = appNow(), n = Math.min(a.idx + 1, 6);
      return {c:[0.25,0.40], hs:[0.15 + 0.006 * n, 0.15 + 0.006 * n], r:0.075, skew:0.0, tilt:0.0, rad:0.18,
       dir:[0.7071,-0.7071], vy:[-0.30,0.05],
       st:a.A.st.map((c, j) => lerp(c, a.B.st[j], a.k)), rim:lerp(a.A.rim, a.B.rim, a.k), rw:0.05, rim2:lerp(a.A.rim2, a.B.rim2, a.k),
       out:[0.02,0.01,0.03], bg:1, bgc:[lerp(a.A.st[0], a.B.st[0], a.k), lerp(a.A.st[2], a.B.st[2], a.k), lerp(a.A.st[4], a.B.st[4], a.k)].map(c => c.map(x => x * 0.8 + 0.1)),
       soft:0.12, wave:0.45, ps:0.06, clk:0}; };
    // 6 일정: 아래에서 떠오르는 둥근 창. 처음엔 파랑·라일락, 다가올수록 가운데부터 살구·크림으로 따뜻해짐
    const COOL = [[0.46,0.62,0.84],[0.62,0.64,0.86],[0.76,0.66,0.90],[0.40,0.54,0.78],[0.14,0.20,0.36]];      // 하늘 · 라일락 (1번)
    const WARMC = [[0.98,0.62,0.16],[0.96,0.48,0.20],[0.90,0.60,0.62],[0.80,0.62,0.86],[0.36,0.14,0.12]];     // 노랑빛 주황 · 주황 · 피치 · 라일락 (2번)
    const DARK = [0.01,0.008,0.015];
    const CAL = (h, y) => ({c:[0.25, 1.6], hs:[0.012, 0.012], r:0.012, skew:0.0, tilt:0.0, rad:1.0, dir:[0,1], vy:[0.3,0.7],   // 블롭 없음: 화면은 어둡게, 아이콘만
       st:[DARK,DARK,DARK,DARK,DARK], rim:DARK, rw:0.03, rim2:DARK, out:DARK, bg:1, bgc:[lerp(COOL[0], WARMC[0], h), lerp(COOL[2], WARMC[2], h), lerp(COOL[1], WARMC[1], h)], soft:0.07, wave:0.3, ps:0.0, clk:0});
    const lerp = (a, b, k) => Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], k)) : a + (b - a) * k;
    const mixSc = (A, B, k) => { const o = {}; for (const key in A) o[key] = lerp(A[key], B[key], k); return o; };
    const idleP = () => mixSc(SC[1], SC[2], S.scene);
    const paramsOf = v => v === 0 ? idleP() : v === 5 ? APP() : v === 6 ? calP() : SC[v];
    // 일정 20초 압축: 0~17초 동안 60분 → 0분. 해 창이 아래에서 떠오르며 달아오르고, 정각에 흰빛으로 핀 뒤 다시 가라앉음
    const CAL_LEN = 20;
    const CAL_KIND = [{ko:'외출', en:'GO OUT'}, {ko:'식사', en:'LUNCH'}];
    function calState(){
      const x = ((performance.now() / 1000 - S.startAt) % CAL_LEN);
      const p = clamp01(x / 17), back = smooth(clamp01((x - 18) / 2));
      const heat = (p < 0.83 ? 0.6 * p / 0.83 : 0.6 + 0.4 * (p - 0.83) / 0.17) * (1 - back);
      const y = lerp(0.70, 0.50, smooth(p)) + (0.70 - 0.50) * back * smooth(p);
      const bloom = Math.exp(-((x - 17.5) ** 2) * 3);
      const minutes = Math.round(60 * (1 - p));
      return {x, p, heat, y, bloom, minutes};
    }
    function calP(){ const c = calState(); const P = CAL(c.heat, c.y);
      return P; }
    const CH = ch => ch >= '0' && ch <= '9' ? +ch : ch === ':' ? 10 : ch === '.' ? 11 : ch === ' ' ? 12 : (ch.charCodeAt(0) - 65 + 13);
    const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'], DAY = ['SUN','MON','TUE','WED','THU','FRI','SAT'];
    const APPN = {'인스타그램':'INSTA', '페이스북':'FACEBOOK', '크롬':'CHROME', '네이버':'NAVER'};
    function infoLines(){
      const d = new Date(), v = S.to, lt = performance.now() / 1000 - S.startAt, p2 = n => String(n).padStart(2, '0');
      if (v === 3) return ['MESSAGE', 'FROM MOM', '1 NEW'];
      if (v === 4) return ['CALL', 'MOM', Math.floor(lt / 60) + ':' + p2(Math.floor(lt % 60))];
      if (v === 5){ const a = appNow(); return [APPN[a.name] || 'APP', Math.min(a.idx + 1, 9) + ' NEW', 'NOW']; }
      if (v === 6){ const c = calState(), eh = S.evtH % 12 || 12, ev = CAL_KIND[S.calKind]; return [ev.en, p2(eh) + ':00', c.x < 17.2 ? 'IN ' + c.minutes + 'MIN' : 'NOW']; }
      return [MON[d.getMonth()] + ' ' + p2(d.getDate()), DAY[d.getDay()], 'NO NEW'];
    }
    function packLines(lines){ const a = new Float32Array(24), len = new Float32Array(3);
      lines.forEach((ln, i) => { ln = ln.toUpperCase().slice(0, 8); len[i] = ln.length; [...ln].forEach((ch, k) => a[i * 8 + k] = CH(ch)); }); return {a, len}; }
    // 글자 색: 각 장면에 쓰인 색에서 (강조색, 밝은 색)
    function textCols(Q){
      const lift = (c, k) => c.map(x => Math.min(1, x + (1 - x) * k));
      const v = S.to;
      if (v === 5){ const a = appNow(); return [lift(lerp(a.A.st[1], a.B.st[1], a.k), 0.15), lift(lerp(a.A.st[0], a.B.st[0], a.k), 0.45)]; }
      if (v === 3 || v === 4 || v === 6) return [lift(Q.st[1], 0.2), lift(Q.st[2], 0.5)];
      const k = v === 1 ? 0 : v === 2 ? 1 : S.scene;                          // 1번 하늘 = 0, 2번 불꽃 곡선 = 1
      const ink = lerp([0.05, 0.03, 0.06], [1.0, 0.74, 0.18], smooth(clamp01((k - 0.3) / 0.4)));   // 하늘 위 검정 → 곡선 끝 노랑
      return [ink, ink];
    }
    const clamp01 = x => Math.max(0, Math.min(1, x)), smooth = x => x * x * (3 - 2 * x);

    const INFO = [
      ['기본 상태', '일렁임은 그대로 계속되고, 화면 전체의 색이 1번 열린 하늘에서 2번 불꽃 곡선으로 10초에 걸쳐 천천히 물들었다가 다시 돌아옵니다. 가운데에 시간이 떠 있습니다. 소리가 켜져 있으면 그 빛이 음악의 리듬에 맞춰 살짝 커졌다 잦아듭니다.'],
      ['1 · 열린 하늘', '위가 열린 U자 빛. 하늘색 → 라일락 → 핑크 → 주황 테두리가 계속 물결칩니다.'],
      ['2 · 불꽃 곡선', '검은 하늘 아래로 빨강 → 주황 → 노랑 띠가 휘어지고, 곡선이 계속 출렁입니다.'],
      ['3 · 메시지 창', '화면이 둥근 창으로 좁혀지고, 남색 → 파랑 → 라일락 → 주황 빛이 차올랐다 잔잔히 숨 쉽니다.'],
      ['4 · 전화 캡슐', '화면이 캡슐 모양 창으로 좁혀지고, 파랑 → 핑크 → 노랑 → 주황 겹이 벨 박자에 맞춰 부풉니다.'],
      ['5 · 앱 알림', '빛이 앱 아이콘 같은 둥근 사각 창으로 모이고, 2초마다 인스타그램 → 페이스북 → 크롬 → 네이버의 대표색 그라데이션으로 부드럽게 바뀝니다. 로고 모양 없이 색만 흐리게 담았고, 바뀔 때마다 살짝 부풀며 알림이 쌓일수록 조금씩 커집니다.'],
      ['6 · 일정', '창이나 덩어리 없이 어두운 화면에 흐린 상황 아이콘만 떠오릅니다(외출 = 걷는 사람, 식사 = 김이 오르는 밥그릇, 20초마다 번갈아). 그 아래 일정 시각이 작게 뜹니다. 일정이 가까울수록 아이콘이 하늘·라일락에서 피치·주황으로 따뜻해지고 걸음이 빨라집니다. 처음엔 파랑·라일락이다가, 다가올수록 위로 올라오며 가운데부터 살구·크림빛으로 따뜻해지고, 10분 안에선 박자마다 맥박칩니다. 정각에 흰빛으로 피었다가 다시 가라앉습니다. (1시간을 20초로 압축)']];
    const vBtns = document.querySelectorAll('#views button');
    function setView(v){
      if (v === S.to) return;
      S.fromP = S.cur ? JSON.parse(JSON.stringify(S.cur)) : null; S.from = S.to; S.to = v; S.tr = 0; S.startAt = performance.now() / 1000;
      vBtns.forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.v === v)));
      say(INFO[v][0], INFO[v][1]);
    }
    vBtns.forEach(b => b.onclick = () => { const v = +b.dataset.v; if (!onPick?.(v)) setView(v); });
    say(INFO[0][0], INFO[0][1]);
    const bNear = document.getElementById('bNear'), nearEl = document.getElementById('near'), oN = document.getElementById('oN');
    const setManual = v => { S.manual = v; nearEl.value = v; oN.textContent = Math.round(v * 100) + '%'; bNear.setAttribute('aria-pressed', String(v > 0.5)); };
    bNear.onclick = () => setManual(S.manual > 0.5 ? 0 : 1);
    nearEl.oninput = () => setManual(+nearEl.value); setManual(0);

    // ---- 카메라 거리 감지 (MediaPipe Face Detector): 얼굴이 화면에서 차지하는 폭으로 가깝고 먼 정도를 추정 ----
    // 기본으로 켜져서 다가오는 사람이 '가까운 정도'를 움직임 (레바는 표시만). 카메라를 끄거나 못 쓸 때만 레바로 직접 조절
    const bCam2 = document.getElementById('bCam2'), camBox = document.getElementById('camBox'), camV = document.getElementById('camV'), camO = document.getElementById('camO');
    const oRaw = document.getElementById('oRaw'), oCam = document.getElementById('oCam'), camMsg2 = document.getElementById('camMsg2');
    const farR = document.getElementById('farR'), nearR = document.getElementById('nearR'), oFar = document.getElementById('oFar'), oNearR = document.getElementById('oNearR');
    const pct = v => Math.round(v * 100) + '%';
    try { const c = JSON.parse(localStorage.getItem('cam-cal') || 'null'); if (c){ farR.value = c.far; nearR.value = c.near; } } catch {}
    const uCal = () => { if (+nearR.value <= +farR.value + 0.02) nearR.value = (+farR.value + 0.02).toFixed(3); oFar.textContent = pct(+farR.value); oNearR.textContent = pct(+nearR.value);
      try { localStorage.setItem('cam-cal', JSON.stringify({ far: +farR.value, near: +nearR.value })); } catch {} };
    farR.oninput = uCal; nearR.oninput = uCal; uCal();
    let camOn = false, camStr = null, det = null, rawW = 0, rawS = 0, lastSeen = 0, camWant = false, gone = false;
    document.getElementById('bSetFar').onclick = () => { if (rawS > 0){ farR.value = rawS.toFixed(3); uCal(); } };
    document.getElementById('bSetNear').onclick = () => { if (rawS > 0){ nearR.value = rawS.toFixed(3); uCal(); } };
    async function loadDet(){
      if (det) return det;
      camMsg2.textContent = '얼굴 인식 모델을 불러오는 중…';
      const V = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14';
      const { FilesetResolver, FaceDetector } = await import(/* webpackIgnore: true */ /* turbopackIgnore: true */ V + '/vision_bundle.mjs');
      const fs = await FilesetResolver.forVisionTasks(V + '/wasm');
      det = await FaceDetector.createFromOptions(fs, { baseOptions:{ modelAssetPath:'https://storage.googleapis.com/mediapipe-models/face_detector/blaze_face_short_range/float16/1/blaze_face_short_range.tflite', delegate:'GPU' }, runningMode:'VIDEO', minDetectionConfidence:0.5 });
      return det;
    }
    function camLoop(){
      if (!camOn) return;
      if (camV.readyState >= 2){
        const now = performance.now(), res = det.detectForVideo(camV, now);
        const W = camV.videoWidth, H = camV.videoHeight, g = camO.getContext('2d');
        if (camO.width !== W){ camO.width = W; camO.height = H; }
        g.clearRect(0, 0, W, H);
        // 가장 큰 얼굴 하나만 사용
        let best = null; (res.detections || []).forEach(d => { const bb = d.boundingBox; if (!best || bb.width > best.width) best = bb; });
        if (best){ rawW = best.width / W; lastSeen = now; g.strokeStyle = '#ff9a3a'; g.lineWidth = 3; g.strokeRect(best.originX, best.originY, best.width, best.height); }
        else if (now - lastSeen > 1500) rawW = 0;                 // 얼굴이 1.5초 넘게 없으면 '멀다'
        rawS += (rawW - rawS) * (rawW > rawS ? 0.35 : 0.08);       // 떨림 줄이기: 다가올 땐 빠르게, 멀어질 땐 천천히
        const v = clamp01((rawS - +farR.value) / Math.max(0.02, +nearR.value - +farR.value));
        S.cam = v;
        oRaw.textContent = rawS > 0.005 ? pct(rawS) + ' (화면 폭 대비)' : '얼굴 없음';
        oCam.textContent = pct(v);
        nearEl.value = v; oN.textContent = pct(v) + ' · 카메라';
      }
      requestAnimationFrame(camLoop);
    }
    const camOff = msg => {
      camOn = camWant = false; if (camStr) camStr.getTracks().forEach(tr => tr.stop()); camStr = null; camV.srcObject = null; S.cam = 0; rawS = rawW = 0;
      camBox.hidden = !msg; nearEl.disabled = false; bCam2.setAttribute('aria-pressed', 'false'); bCam2.textContent = '카메라 거리 감지 켜기';
      camMsg2.textContent = msg || ''; setManual(S.manual);
    };
    async function setCam(on){
      if (!on) return camOff();
      if (camWant) return;
      camWant = true; nearEl.disabled = true;
      camBox.hidden = false; bCam2.setAttribute('aria-pressed', 'true'); bCam2.textContent = '카메라 끄고 레바로 조절';
      camMsg2.textContent = '카메라를 켜는 중…';
      try {
        camStr = await navigator.mediaDevices.getUserMedia({ video:{ width:640, height:480, facingMode:'user' } });
      } catch (e){ return camOff('카메라를 켤 수 없어 레바로 조절해요. 브라우저의 카메라 권한(https 또는 localhost)을 확인해 주세요.'); }
      if (gone || !camWant){ camStr.getTracks().forEach(tr => tr.stop()); camStr = null; return; }
      camV.srcObject = camStr; await camV.play().catch(() => {});
      try { await loadDet(); } catch (e){ return camOff('얼굴 인식 모델을 불러오지 못해 레바로 조절해요 (네트워크 확인). ' + (e.message || '')); }
      if (gone || !camWant) return camOff();
      camMsg2.textContent = '다가오면 가까운 정도가 바뀌어요. 먼 자리와 가까운 자리에 서서 기준 버튼으로 맞춰 보세요.';
      S.manual = 0; camOn = true; camLoop();
    }
    bCam2.onclick = () => setCam(!camWant);
    setCam(true);
    const br = document.getElementById('bright'), oB = document.getElementById('oB');
    const ub = () => { S.bright = +br.value; oB.textContent = Math.round(S.bright * 100) + '%'; }; br.oninput = ub; ub();

    // ---------- 엠비언트 사운드: 사인 톤만, 느린 어택, 높은 대역을 깎고 긴 리버브로 ----------
    const AUD = (() => {
      let ac = null, master, dry, wet, wind = null, padLP, pads = [], warm = null, on = false, vol = 0.6;
      let track = null, trLP = null, trDry = null, trWet = null, pauseT = 0;
      let an = null, spec = null, gAvg = 0.04, gEnv = 0, gBeat = 0, gLast = 0;
      const TRACK = '/soft-cozy-jazz-cozy-warm-relaxing-take-1.mp3';
      const hz = m => 440 * Math.pow(2, (m - 69) / 12);
      const CH_SKY = [62, 66, 69, 74, 76];        // D4 F#4 A4 D5 E5 (D장조 add9: 맑고 다정한 소리)
      const CH_ARC = [55, 62, 67, 71, 74];        // G3 D4 G4 B4 D5 (G장조: 따뜻하지만 어둡지 않게, 단조·저음 드론 제거)
      function impulse(sec){
        const len = Math.floor(ac.sampleRate * sec), buf = ac.createBuffer(2, len, ac.sampleRate);
        for (let ch = 0; ch < 2; ch++){ const d = buf.getChannelData(ch); let lp = 0;
          for (let i = 0; i < len; i++){ const n = Math.random() * 2 - 1; lp += (n - lp) * 0.18;   // 어두운 잔향
            d[i] = lp * Math.pow(1 - i / len, 2.6) * (i < ac.sampleRate * 0.03 ? i / (ac.sampleRate * 0.03) : 1); } }
        return buf;
      }
      function init(){
        ac = new (window.AudioContext || window.webkitAudioContext)();
        master = ac.createGain(); master.gain.value = 0;
        const comp = ac.createDynamicsCompressor(); comp.threshold.value = -22; comp.ratio.value = 3; comp.attack.value = 0.05; comp.release.value = 0.6;
        const out = ac.createBiquadFilter(); out.type = 'lowpass'; out.frequency.value = 3200; out.Q.value = 0.3;   // 날카로운 대역 제거
        dry = ac.createGain(); dry.gain.value = 0.35; wet = ac.createGain(); wet.gain.value = 0.9;
        const conv = ac.createConvolver(); conv.buffer = impulse(6.5);
        const pre = ac.createDelay(1); pre.delayTime.value = 0.045;
        dry.connect(out); wet.connect(pre); pre.connect(conv); conv.connect(out); out.connect(comp); comp.connect(master); master.connect(ac.destination);
        // 패드: 음마다 두 개의 사인을 살짝 어긋나게 + 느린 음량 일렁임
        padLP = ac.createBiquadFilter(); padLP.type = 'lowpass'; padLP.frequency.value = 900; padLP.Q.value = 0.2;
        const padG = ac.createGain(); padG.gain.value = 0.0;   // 패드는 재즈로 대체 padLP.connect(padG); padG.connect(dry); padG.connect(wet);
        CH_SKY.forEach((m, i) => {
          const g = ac.createGain(); g.gain.value = 0; g.connect(padLP);
          const o1 = ac.createOscillator(), o2 = ac.createOscillator(); o1.type = o2.type = 'sine';
          o1.frequency.value = hz(m); o2.frequency.value = hz(m); o2.detune.value = 3;   // 맥놀이를 줄여 불안한 떨림 제거
          const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 0.05 + i * 0.013; lg.gain.value = 0.35;
          const base = ac.createConstantSource ? ac.createConstantSource() : null;
          o1.connect(g); o2.connect(g); o1.start(); o2.start(); lfo.connect(lg); lfo.start();
          const amp = ac.createGain(); amp.gain.value = 0.65; g.disconnect(); g.connect(amp); amp.connect(padLP); lg.connect(amp.gain);
          pads.push({o1, o2, g});
        });
        // 사람이 다가올 때 겹쳐지는 따뜻한 5도 층
        warm = ac.createGain(); warm.gain.value = 0; const wl = ac.createBiquadFilter(); wl.type = 'lowpass'; wl.frequency.value = 700;
        [50, 57, 62].forEach(m => { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = hz(m); o.connect(wl); o.start(); });
        wl.connect(warm); warm.connect(dry); warm.connect(wet);
        // 바탕 음악: 재즈가 바람결과 함께 깔린다. 알림이 오면 곡이 잔향으로 물러나며 잦아든다.
        track = new Audio(TRACK); track.loop = true; track.preload = 'auto';
        const src = ac.createMediaElementSource(track);
        an = ac.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0.45; spec = new Uint8Array(an.frequencyBinCount);
        src.connect(an);   // 듣기 전용: 음량·잔향과 상관없이 곡의 리듬을 읽음
        trLP = ac.createBiquadFilter(); trLP.type = 'lowpass'; trLP.frequency.value = 9000; trLP.Q.value = 0.3;
        trDry = ac.createGain(); trDry.gain.value = 0.72; trWet = ac.createGain(); trWet.gain.value = 0.14;
        src.connect(trLP); trLP.connect(trDry); trDry.connect(comp); trLP.connect(trWet); trWet.connect(wet);
        // 잔잔한 바람은 재즈 아래에 계속 깔고, 가끔 부는 숨결은 air()가 얹는다
        const wSrc = ac.createBufferSource(); wSrc.buffer = noise(); wSrc.loop = true;
        const wF = ac.createBiquadFilter(); wF.type = 'bandpass'; wF.frequency.value = 460; wF.Q.value = 0.55;
        const wLp = ac.createBiquadFilter(); wLp.type = 'lowpass'; wLp.frequency.value = 1300;
        wind = ac.createGain(); wind.gain.value = 0;
        wSrc.connect(wF); wF.connect(wLp); wLp.connect(wind); wind.connect(dry); wSrc.start();
      }
      // ---- 엠비언트 텍스처 (타격음 없음: 모두 천천히 차오르고 천천히 사라짐) ----
      let noiseBuf = null;
      function noise(){ if (noiseBuf) return noiseBuf; const len = ac.sampleRate * 4; noiseBuf = ac.createBuffer(1, len, ac.sampleRate);
        const d = noiseBuf.getChannelData(0); let b = 0; for (let i = 0; i < len; i++){ b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 6; } return noiseBuf; }   // 갈색 노이즈(부드러운 바람결)
      // 바람·숨결: 대역을 좁힌 노이즈가 천천히 부풀었다 가라앉음. 필터가 함께 움직여 공기가 지나가는 느낌
      function air(center, atk, rel, gain = 0.15, sweep = 1.0, when = 0){
        if (!on) return; const t = ac.currentTime + when;
        const src = ac.createBufferSource(); src.buffer = noise(); src.loop = true;
        const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.8;
        f.frequency.setValueAtTime(center * 0.7, t); f.frequency.linearRampToValueAtTime(center * sweep, t + atk); f.frequency.linearRampToValueAtTime(center * 0.6, t + atk + rel);
        const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2400;
        const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + atk); g.gain.linearRampToValueAtTime(0, t + atk + rel);
        src.connect(f); f.connect(lp); lp.connect(g); g.connect(dry); g.connect(wet); src.start(t); src.stop(t + atk + rel + 0.2);
      }
      // 패드 부풂: 화음이 아주 느리게 피어나고 사라짐 (어택 수 초)
      function bloom(ms, atk, rel, gain = 0.05, cutoff = 900, when = 0){
        if (!on) return; const t = ac.currentTime + when;
        const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.2;
        f.frequency.setValueAtTime(cutoff * 0.5, t); f.frequency.linearRampToValueAtTime(cutoff, t + atk); f.frequency.linearRampToValueAtTime(cutoff * 0.5, t + atk + rel);
        const g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + atk); g.gain.linearRampToValueAtTime(0, t + atk + rel);
        f.connect(g); g.connect(dry); g.connect(wet);
        ms.forEach((m, k) => [0, 7].forEach(dt => { const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = hz(m); o.detune.value = dt + k * 2;
          o.connect(f); o.start(t); o.stop(t + atk + rel + 0.2); }));
      }
      return {
        get on(){ return on; },
        toggle(){ if (!ac) init(); on = !on; clearTimeout(pauseT);
          if (on){ ac.resume().then(() => track.play()).catch(() => {}); }
          else pauseT = setTimeout(() => { if (!on) track.pause(); }, 1500);
          master.gain.cancelScheduledValues(ac.currentTime);
          master.gain.setTargetAtTime(on ? vol : 0, ac.currentTime, on ? 1.2 : 0.4); return on; },
        setVol(v){ vol = v; if (ac && on) master.gain.setTargetAtTime(v, ac.currentTime, 0.2); },
        update(scene, near, closed){
          if (!ac || !on) return; const t = ac.currentTime;
          pads.forEach((p, i) => { const f = hz(CH_SKY[i] + (CH_ARC[i] - CH_SKY[i]) * scene);
            p.o1.frequency.setTargetAtTime(f, t, 1.5); p.o2.frequency.setTargetAtTime(f, t, 1.5);
            p.g.gain.setTargetAtTime(1 - 0.88 * closed, t, 1.2); });   // 알림이 오면 바탕음이 거의 사라질 만큼 조용히
          padLP.frequency.setTargetAtTime(Math.max(500, 1300 + 500 * (1 - scene) + 700 * near - 700 * closed), t, 0.8);
          warm.gain.setTargetAtTime(0.0, t, 1.0);
          // 시간만 보이는 기본 화면: 재즈가 또렷이 흐르고 잔잔한 바람이 같이 깔린다.
          // 다가와 시간 외의 정보가 보이면 잔향이 늘고, 알림이면 재즈와 바람이 잔향으로 잦아들다 사라진다.
          const open = 1 - closed;
          const info = Math.max(0, Math.min(1, (near - 0.25) / 0.5));
          const dryAmt = 0.78 * Math.pow(open, 1.35) * (1 - 0.4 * info);
          const wetAmt = open * (0.1 + 0.42 * info + 0.16 * Math.sin(Math.PI * closed));
          trDry.gain.setTargetAtTime(dryAmt, t, 0.45);
          trWet.gain.setTargetAtTime(wetAmt, t, 0.45);
          if (wind) wind.gain.setTargetAtTime(0.04 * open * (1 - 0.5 * info), t, 0.8);
          trLP.frequency.setTargetAtTime(9000 - 6500 * closed - 1800 * near * open, t, 0.8);
          if (track.paused) track.play().catch(() => {});
        },
        air, bloom,
        // 기본 화면용: 곡의 저·중음이 평균보다 커지는 만큼 0~1. 음이 커질 땐 빠르게, 잦아들면 천천히
        groove(dt){
          if (!an || !on || track.paused){ gEnv *= Math.exp(-dt * 2); gBeat *= Math.exp(-dt * 6); return Math.min(1, gEnv * 0.7 + gBeat); }
          an.getByteFrequencyData(spec);
          const hzBin = ac.sampleRate / an.fftSize;
          const band = (lo, hi) => { let s = 0, n = 0;
            for (let i = Math.max(1, lo / hzBin | 0); i <= hi / hzBin && i < spec.length; i++){ s += spec[i]; n++; }
            return n ? s / n / 255 : 0; };
          const e = band(50, 280) * 0.65 + band(280, 1400) * 0.35;
          gAvg += (e - gAvg) * (1 - Math.exp(-dt / 2.5));
          const rel = (e - gAvg) / Math.max(0.015, gAvg);
          const up = Math.min(1, Math.max(0, rel) * 1.6);
          gEnv += (up - gEnv) * (1 - Math.exp(-dt * (up > gEnv ? 10 : 2.5)));
          if (rel > 0.22 && ac.currentTime - gLast > 0.3){ gBeat = 1; gLast = ac.currentTime; }
          gBeat *= Math.exp(-dt * 5);
          return Math.min(1, gEnv * 0.75 + gBeat * 0.55);
        },
        destroy(){ clearTimeout(pauseT); on = false; if (track){ track.pause(); track.removeAttribute('src'); track.load(); } ac?.close(); }
      };
    })();
    const bSnd = document.getElementById('bSnd'), volEl = document.getElementById('vol'), oV = document.getElementById('oV');
    bSnd.onclick = () => { const on = AUD.toggle(); bSnd.setAttribute('aria-pressed', String(on)); bSnd.textContent = on ? '소리 끄기' : '소리 켜기'; };
    // 바탕음은 기본으로 켜짐: 브라우저 정책상 첫 터치/클릭 때 시작
    const autoSnd = e => { if (e.target === bSnd) return; window.removeEventListener('pointerdown', autoSnd, true); if (!AUD.on){ AUD.toggle(); bSnd.setAttribute('aria-pressed', 'true'); bSnd.textContent = '소리 끄기'; } };
    window.addEventListener('pointerdown', autoSnd, true);
    const uv = () => { AUD.setVol(+volEl.value); oV.textContent = Math.round(+volEl.value * 100) + '%'; }; volEl.oninput = uv; uv();
    let prevBar = -1, prevAppI = -1, prevCalX = -1, prevMsg = -1, prevView = -1;

    const t0 = performance.now() / 1000; let last = t0;
    function frame(ms){
      const now = ms / 1000, dt = Math.min(now - last, 0.1); last = now; const t = now - t0;
      S.near = camOn ? S.cam : S.manual;   // 카메라 켜짐: 실제 값 / 꺼짐: 레바 값
      S.nearV += (S.near - S.nearV) * (1 - Math.exp(-dt * (S.near > S.nearV ? 7 : 0.8)));   // 확 퍼지고, 천천히 돌아옴
      S.tr = Math.min(1, S.tr + dt / ([3, 4].includes(S.to) || [3, 4].includes(S.from) ? 4.2 : 3.2));                       // 효과 전환 3.2초: 같은 빛 덩어리가 모양·색을 바꿔 감
      const ph = (t % 32) / 32, sc = ph < 0.19 ? 0 : ph < 0.5 ? (ph - 0.19) / 0.31 : ph < 0.69 ? 1 : 1 - (ph - 0.69) / 0.31;   // 6초 머묾 · 10초 동안 천천히 물듦
      S.scene = sc * sc * (3 - 2 * sc);
      S.blr = S.to === 0 ? Math.pow(Math.sin(Math.PI * sc), 0.8) : 0;   // 배경이 바뀌는 동안 글자가 흐려졌다가, 다 바뀌면 또렷해짐
      // 리듬: 4 = 전화 따르릉 따르릉(0, ½, 2, 2½박) / 3 = 메시지 한 번 차오른 뒤 8박 호흡 (계속 반복)
      const lt = now - S.startAt; let pulse = 0;
      if (S.to === 4){ const bar = (lt / BEAT) % 4; [0, 0.5, 2, 2.5].forEach(h => { const a = (bar - h) * BEAT; if (a >= 0) pulse += (1 - Math.exp(-a * 6)) * Math.exp(-a * 1.8); }); pulse = Math.min(pulse, 1); }
      else { const cyc = lt % (BEAT * 16); pulse = Math.exp(-sqr(cyc - 1.2) * 1.5) + 0.25 * (0.5 + 0.5 * Math.sin(lt * Math.PI * 2 / (BEAT * 8))); }
      // 기본 화면(0·1·2): 음악이 커지는 박에 빛이 살짝 부풀고 밝아짐. 박자를 한 번 더 낮게 걸러 톡톡 튀지 않고 스며들게
      const groove = AUD.groove(dt), raw = S.to <= 2 ? groove : 0, prev = S.swayF || 0;
      S.swayF = prev + (raw - prev) * (1 - Math.exp(-dt / (raw > prev ? 0.18 : 0.34)));
      const sway = S.swayF;
      if (sway > 0.001) pulse = Math.min(1, pulse * 0.55 + sway * 0.7);
      // 앱 알림: 2마디(약 5.7초)마다 한 건씩(최대 6건), 들어올 때마다 배너 창이 살짝 부풂 / 일정: 10분 안에선 박자마다 맥박
      let app = 0, appT = 0, appN = 0, cal = 0, evtA = 0;
      if (S.to === 5){ const a = lt % APP_SW; pulse = (1 - Math.exp(-a * 5)) * Math.exp(-a * 1.6);   // 바뀔 때마다 살짝 부풂
        subEl.textContent = INFO[5][1] + '  · 지금: ' + appNow().name; }
      if (S.to === 6){ const c6 = calState();
        pulse = c6.minutes <= 10 && c6.x < 17 ? 0.5 * (1 - Math.exp(-((lt / BEAT) % 1) * 6)) * Math.exp(-((lt / BEAT) % 1) * 3) : 0;
        evtA = (S.tr) * (1 - c6.bloom) * (c6.x < 18 ? 1 : 1 - smooth(clamp01((c6.x - 18) / 1.5)));
        S.calKind = Math.floor(Math.max(0, lt) / CAL_LEN) % CAL_KIND.length;
        subEl.textContent = INFO[6][1] + '  · ' + CAL_KIND[S.calKind].ko + (c6.x < 17.2 ? ', 일정까지 ' + c6.minutes + '분' : ', 일정 시작'); }
      // 소리 이벤트
      if (AUD.on){
        const v = S.to, fresh = v !== prevView; prevView = v;
        // 재즈는 계속 흐르고, 기본 화면에서는 그 위에 바람 숨결이 가끔 지나간다. 알림이 오면 둘 다 잦아든다.
        if (v <= 2){ const i = Math.floor(t / 11); if (i !== prevMsg){ prevMsg = i; AUD.air([420, 560, 380, 700][i % 4], 3.5, 5.5, 0.05, 1.25); } }
        
        AUD.update(S.to === 0 ? S.scene : S.to === 2 ? 1 : S.to === 1 ? 0 : S.scene, S.nearV, S.to >= 3 ? Math.min(1, S.tr) : 0);
      }
      const d = new Date(), clock = d.getHours() + d.getMinutes() / 60;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const W = Math.round(cv.clientWidth * dpr), H = Math.round(cv.clientHeight * dpr);
      if (cv.width !== W || cv.height !== H){ cv.width = W; cv.height = H; }
      const w = 32, h = 64;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (w !== tw || h !== th){ gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); tw = w; th = h; }
      if (tl < 0){ gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); tl = 1; }
      { const dd = new Date(), p2 = n => String(n).padStart(2, '0'); drawClock(p2(dd.getHours() % 12 || 12), p2(dd.getMinutes())); }
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, clkTex); gl.activeTexture(gl.TEXTURE0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.viewport(0, 0, w, h); gl.useProgram(P1.p); gl.uniform1i(P1.U.u_ctex, 1);
      gl.uniform2f(P1.U.u_res, w, h); gl.uniform1f(P1.U.u_time, t);
      const e = S.tr < 0.5 ? 4 * S.tr ** 3 : 1 - (-2 * S.tr + 2) ** 3 / 2;   // 천천히 출발·도착
      const Q = mixSc(S.fromP && S.tr < 1 ? S.fromP : paramsOf(S.from), paramsOf(S.to), e); S.cur = Q;
      // 사람이 다가옴: 빛 덩어리가 확 퍼지고 따뜻한 톤으로 (빠르게 퍼지고 천천히 돌아옴)
      // 기본 ↔ 메시지/전화: 화면 전체가 크게 번졌다가, 번짐이 줄어들며 형태가 맺힘 (덩어리도 크게 부풀었다 제자리로)
      const modal = [3, 4].includes(S.to) || [3, 4].includes(S.from);
      const tb = modal && S.tr < 1 ? Math.pow(Math.sin(Math.PI * Math.min(1, S.tr * 1.1)), 0.85) : 0;
      if (tb > 0){ Q.hs = Q.hs.map(x => x * (1 + 0.55 * tb)); Q.soft += 0.2 * tb; Q.r += 0.05 * tb; }
      const n = S.nearV;
      if (n > 0.001){
        Q.hs = Q.hs.map(x => x * (1 + 0.22 * n)); Q.r += 0.08 * n; Q.soft += 0.06 * n; Q.wave *= 1 + 0.6 * n;
        Q.rim = lerp(Q.rim, [1.0, 0.62, 0.30], 0.3 * n);
        Q.rim2 = lerp(Q.rim2, [0.95, 0.40, 0.15], 0.2 * n);
        Q.clk *= 1 - 0.6 * n;
      }
      const U = P1.U;
      const hs = sway > 0 ? Q.hs.map(x => x * (1 + 0.08 * sway)) : Q.hs;
      gl.uniform2fv(U.u_c, Q.c); gl.uniform2fv(U.u_hs, hs); gl.uniform1f(U.u_r, Q.r); gl.uniform1f(U.u_skew, Q.skew);
      gl.uniform1f(U.u_tilt, Q.tilt); gl.uniform1f(U.u_rad, Q.rad); gl.uniform2fv(U.u_vy, Q.vy); gl.uniform2fv(U.u_dir, Q.dir);
      gl.uniform3fv(U.u_st, Q.st.flat()); gl.uniform3fv(U.u_rim, Q.rim); gl.uniform1f(U.u_rw, Q.rw);
      gl.uniform3fv(U.u_rim2, Q.rim2); gl.uniform3fv(U.u_out, Q.out); gl.uniform1f(U.u_bg, Q.bg); gl.uniform3fv(U.u_bgc, Q.bgc.flat()); gl.uniform1f(U.u_soft, Q.soft + 0.03 * sway);
      gl.uniform1f(U.u_wave, Q.wave * (1 + 0.22 * sway)); gl.uniform1f(U.u_ps, Math.max(Q.ps, sway > 0 ? 0.05 : 0)); gl.uniform1f(U.u_clk, Q.clk);
      gl.uniform1f(P1.U.u_pulse, pulse); gl.uniform1f(P1.U.u_near, S.nearV); gl.uniform1f(P1.U.u_app, app); gl.uniform1f(P1.U.u_appT, appT); gl.uniform1f(P1.U.u_appN, appN); gl.uniform1f(P1.U.u_cal, cal); const infoT = clamp01((S.nearV - 0.25) / 0.5); S.infoL = S.infoL || 0; S.infoL += Math.sign(infoT - S.infoL) * Math.min(Math.abs(infoT - S.infoL), dt / (infoT > S.infoL ? 3.0 : 1.6)); const info = smooth(S.infoL); gl.uniform1f(P1.U.u_info, info);   // 점이 흩어졌다 모이는 데 약 3초
      gl.uniform1f(P1.U.u_ck, S.calKind); gl.uniform1f(P1.U.u_heat, S.to === 6 ? calState().heat : 0);
      const tc = textCols(S.cur || Q); gl.uniform3fv(P1.U.u_tc1, tc[0]); gl.uniform3fv(P1.U.u_tc2, tc[1]); gl.uniform1f(P1.U.u_shd, S.to <= 2 ? 0 : 1); gl.uniform1f(P1.U.u_blr, S.blr || 0); gl.uniform1f(P1.U.u_scn, S.to === 1 ? 0 : S.to === 2 ? 1 : S.scene);
      if (info > 0.001){ const pk = packLines(infoLines()); gl.uniform1fv(P1.U.u_txt, pk.a); gl.uniform1fv(P1.U.u_len, pk.len); } gl.uniform1f(P1.U.u_evt, S.evtH); gl.uniform1f(P1.U.u_evtA, evtA);
      gl.uniform1f(P1.U.u_clock, clock); gl.uniform1f(P1.U.u_bright, S.bright * (1 + 0.08 * sway));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      if (led?.ready(ms)){ gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, ledBuf); led.send(ledBuf); }
      gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, W, H); gl.useProgram(P2.p);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.uniform1i(P2.U.u_tex, 0); gl.uniform2f(P2.U.u_res, W, H); gl.uniform1f(P2.U.u_tb, tb);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      raf = requestAnimationFrame(frame);
    }
    const sqr = x => x * x;
    const ledBuf = new Uint8Array(32 * 64 * 4);
    let raf = requestAnimationFrame(frame);
    api = {
      setView,
      destroy(){
        cancelAnimationFrame(raf);
        window.removeEventListener('pointerdown', autoSnd, true);
        gone = true; camOff();
        AUD.destroy();
      },
    };
  }
  return api;
}
