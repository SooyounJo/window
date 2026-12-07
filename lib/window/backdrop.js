import { FS } from './shaders';

// 디스플레이와 같은 빛 덩어리. 글자·시계는 끄고 색과 일렁임만 휴대폰 배경으로 그린다.
const SC = [
  null,
  {c:[0.36,0.12], hs:[0.27,0.66], r:0.20, skew:0.10, tilt:0.0, rad:0.0, dir:[0,1], vy:[0.0,0.78],
   st:[[0.42,0.60,0.80],[0.71,0.63,0.82],[0.84,0.63,0.82],[0.90,0.58,0.62],[0.90,0.45,0.25]],
   rim:[0.82,0.32,0.07], rw:0.05, rim2:[0.28,0.09,0.03], out:[0.06,0.03,0.02], bg:0, bgc:[[0,0,0],[0,0,0],[0,0,0]], soft:0.06, wave:1.0, ps:0.0, clk:0},
  {c:[0.27,0.06], hs:[0.25,0.74], r:0.22, skew:0.05, tilt:-0.7, rad:0.65, dir:[0,1], vy:[0.0,0.85],
   st:[[0.0,0.0,0.0],[0.02,0.0,0.0],[0.07,0.01,0.01],[0.30,0.03,0.02],[0.68,0.08,0.04]],
   rim:[0.96,0.33,0.04], rw:0.07, rim2:[0.98,0.66,0.12], out:[0.84,0.69,0.93], bg:0, bgc:[[0,0,0],[0,0,0],[0,0,0]], soft:0.08, wave:1.0, ps:0.0, clk:0},
  {c:[0.25,0.50], hs:[0.19,0.30], r:0.07, skew:0.0, tilt:0.0, rad:0.0, dir:[0,1], vy:[0.20,0.80],
   st:[[0.30,0.46,0.72],[0.46,0.62,0.84],[0.74,0.64,0.86],[0.90,0.62,0.70],[0.94,0.50,0.24]],
   rim:[0.84,0.66,0.92], rw:0.07, rim2:[0.18,0.07,0.05], out:[0,0,0], bg:1, bgc:[[0.46,0.62,0.84],[0.74,0.64,0.86],[0.92,0.56,0.40]], soft:0.10, wave:0.45, ps:0.03, clk:0},
  {c:[0.25,0.50], hs:[0.14,0.28], r:0.14, skew:0.0, tilt:0.0, rad:1.0, dir:[0,1], vy:[0.20,0.80],
   st:[[0.96,0.40,0.10],[0.98,0.58,0.14],[0.92,0.62,0.66],[0.76,0.64,0.86],[0.46,0.60,0.82]],
   rim:[0.50,0.64,0.86], rw:0.07, rim2:[0.10,0.12,0.24], out:[0,0,0], bg:1, bgc:[[0.96,0.46,0.16],[0.90,0.58,0.62],[0.62,0.62,0.88]], soft:0.13, wave:0.45, ps:0.10, clk:0},
];
const APPS = [
  {st:[[1.0,0.84,0.36],[0.99,0.50,0.16],[0.93,0.20,0.40],[0.80,0.16,0.62],[0.46,0.26,0.86]], rim:[0.95,0.45,0.60], rim2:[0.20,0.05,0.18]},
  {st:[[0.30,0.90,1.0],[0.24,0.66,1.0],[0.10,0.45,0.98],[0.30,0.30,0.92],[0.52,0.26,0.88]], rim:[0.55,0.72,1.0], rim2:[0.06,0.06,0.30]},
  {st:[[0.93,0.24,0.20],[0.99,0.58,0.12],[0.98,0.82,0.14],[0.20,0.72,0.38],[0.24,0.50,0.98]], rim:[0.80,0.82,0.95], rim2:[0.08,0.10,0.22]},
  {st:[[0.88,0.98,0.30],[0.40,0.92,0.30],[0.02,0.80,0.28],[0.0,0.68,0.52],[0.04,0.48,0.62]], rim:[0.55,0.95,0.60], rim2:[0.02,0.14,0.12]},
];
const COOL = [[0.46,0.62,0.84],[0.62,0.64,0.86],[0.76,0.66,0.90],[0.40,0.54,0.78],[0.14,0.20,0.36]];
const WARMC = [[0.98,0.62,0.16],[0.96,0.48,0.20],[0.90,0.60,0.62],[0.80,0.62,0.86],[0.36,0.14,0.12]];
const DARK = [0.01,0.008,0.015];
const clamp01 = x => Math.max(0, Math.min(1, x)), smooth = x => x * x * (3 - 2 * x);
const lerp = (a, b, k) => Array.isArray(a) ? a.map((x, i) => lerp(x, b[i], k)) : a + (b - a) * k;
const mixSc = (A, B, k) => { const o = {}; for (const key in A) o[key] = lerp(A[key], B[key], k); return o; };
const flat3 = rows => rows.flat();

export function startBackdrop(canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false });
  if (!gl) return { setView() {}, destroy() {} };
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o);
    if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 p; void main(){ gl_Position = vec4(p,0.,1.); }'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS));
  gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p); gl.useProgram(p);
  const U = {};
  ['u_res','u_time','u_c','u_hs','u_r','u_skew','u_tilt','u_rad','u_vy','u_dir','u_st','u_rim','u_rw','u_rim2','u_out','u_bg','u_bgc','u_soft','u_wave','u_ps','u_clk','u_pulse','u_near','u_app','u_appT','u_appN','u_cal','u_evt','u_evtA','u_info','u_ck','u_heat','u_tc1','u_tc2','u_shd','u_scn','u_blr','u_ctex','u_txt','u_len','u_clock','u_bright']
    .forEach(n => U[n] = gl.getUniformLocation(p, n));
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 1,-1, -1,1, 1,1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const tex = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
  gl.uniform1i(U.u_ctex, 1);
  gl.uniform1fv(U.u_txt, new Float32Array(24)); gl.uniform1fv(U.u_len, new Float32Array(3));

  const S = { from: 0, to: 0, tr: 1, startAt: performance.now() / 1000, fromP: null, scene: 0 };
  const paramsOf = v => {
    if (v === 0) return mixSc(SC[1], SC[2], S.scene);
    if (v === 5) {
      const lt = performance.now() / 1000 - S.startAt, i = Math.floor(lt / 2), k = i === 0 ? 1 : smooth(clamp01((lt - i * 2) / 0.9));
      const A = APPS[(i + APPS.length - 1) % APPS.length], B = APPS[i % APPS.length], n = Math.min(i + 1, 6);
      return {c:[0.25,0.40], hs:[0.15 + 0.006 * n, 0.15 + 0.006 * n], r:0.075, skew:0, tilt:0, rad:0.18,
        dir:[0.7071,-0.7071], vy:[-0.30,0.05], st:A.st.map((c, j) => lerp(c, B.st[j], k)), rim:lerp(A.rim, B.rim, k), rw:0.05, rim2:lerp(A.rim2, B.rim2, k),
        out:[0.02,0.01,0.03], bg:1, bgc:[lerp(A.st[0], B.st[0], k), lerp(A.st[2], B.st[2], k), lerp(A.st[4], B.st[4], k)].map(c => c.map(x => x * 0.8 + 0.1)),
        soft:0.12, wave:0.45, ps:0.06, clk:0};
    }
    if (v === 6) {
      const x = ((performance.now() / 1000 - S.startAt) % 20);
      const pr = clamp01(x / 17), back = smooth(clamp01((x - 18) / 2));
      const h = (pr < 0.83 ? 0.6 * pr / 0.83 : 0.6 + 0.4 * (pr - 0.83) / 0.17) * (1 - back);
      return {c:[0.25, 1.6], hs:[0.012, 0.012], r:0.012, skew:0, tilt:0, rad:1, dir:[0,1], vy:[0.3,0.7],
        st:[DARK,DARK,DARK,DARK,DARK], rim:DARK, rw:0.03, rim2:DARK, out:DARK, bg:1,
        bgc:[lerp(COOL[0], WARMC[0], h), lerp(COOL[2], WARMC[2], h), lerp(COOL[1], WARMC[1], h)], soft:0.07, wave:0.3, ps:0, clk:0};
    }
    return SC[v];
  };

  const t0 = performance.now() / 1000; let last = t0, raf = 0, alive = true;
  const frame = ms => {
    if (!alive) return;
    raf = requestAnimationFrame(frame);
    const now = ms / 1000, dt = Math.min(now - last, 0.1); last = now; const t = now - t0;
    S.tr = Math.min(1, S.tr + dt / ([3, 4].includes(S.to) || [3, 4].includes(S.from) ? 4.2 : 3.2));
    const ph = (t % 32) / 32, sc = ph < 0.19 ? 0 : ph < 0.5 ? (ph - 0.19) / 0.31 : ph < 0.69 ? 1 : 1 - (ph - 0.69) / 0.31;
    S.scene = sc * sc * (3 - 2 * sc);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(2, Math.round(canvas.clientWidth * dpr)), h = Math.max(2, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, w, h);
    const e = S.tr < 0.5 ? 4 * S.tr ** 3 : 1 - (-2 * S.tr + 2) ** 3 / 2;
    const Q = mixSc(S.fromP && S.tr < 1 ? S.fromP : paramsOf(S.from), paramsOf(S.to), e);
    const lt = now - S.startAt; let pulse = 0;
    if (S.to === 4) { const bar = (lt / (60 / 84)) % 4; [0, 0.5, 2, 2.5].forEach(hit => { const a = (bar - hit) * (60 / 84); if (a >= 0) pulse += (1 - Math.exp(-a * 6)) * Math.exp(-a * 1.8); }); pulse = Math.min(pulse, 1); }
    else if (S.to === 5) { const a = lt % 2; pulse = (1 - Math.exp(-a * 5)) * Math.exp(-a * 1.6); }
    else pulse = 0.25 * (0.5 + 0.5 * Math.sin(lt * Math.PI * 2 / (60 / 84 * 8)));
    gl.uniform2f(U.u_res, w, h); gl.uniform1f(U.u_time, t);
    gl.uniform2fv(U.u_c, Q.c); gl.uniform2fv(U.u_hs, Q.hs); gl.uniform1f(U.u_r, Q.r); gl.uniform1f(U.u_skew, Q.skew);
    gl.uniform1f(U.u_tilt, Q.tilt); gl.uniform1f(U.u_rad, Q.rad); gl.uniform2fv(U.u_vy, Q.vy); gl.uniform2fv(U.u_dir, Q.dir);
    gl.uniform3fv(U.u_st, flat3(Q.st)); gl.uniform3fv(U.u_rim, Q.rim); gl.uniform1f(U.u_rw, Q.rw);
    gl.uniform3fv(U.u_rim2, Q.rim2); gl.uniform3fv(U.u_out, Q.out); gl.uniform1f(U.u_bg, Q.bg); gl.uniform3fv(U.u_bgc, flat3(Q.bgc));
    gl.uniform1f(U.u_soft, Q.soft); gl.uniform1f(U.u_wave, Q.wave); gl.uniform1f(U.u_ps, Q.ps); gl.uniform1f(U.u_clk, 0);
    gl.uniform1f(U.u_pulse, pulse); gl.uniform1f(U.u_near, 0); gl.uniform1f(U.u_app, 0); gl.uniform1f(U.u_appT, 0); gl.uniform1f(U.u_appN, 0);
    gl.uniform1f(U.u_cal, 0); gl.uniform1f(U.u_evt, 0); gl.uniform1f(U.u_evtA, 0); gl.uniform1f(U.u_info, 0); gl.uniform1f(U.u_ck, 0); gl.uniform1f(U.u_heat, 0);
    gl.uniform3fv(U.u_tc1, [1, 1, 1]); gl.uniform3fv(U.u_tc2, [1, 1, 1]); gl.uniform1f(U.u_shd, 0);
    gl.uniform1f(U.u_scn, S.to === 1 ? 0 : S.to === 2 ? 1 : S.scene); gl.uniform1f(U.u_blr, 0); gl.uniform1f(U.u_clock, 0); gl.uniform1f(U.u_bright, 1);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  };
  raf = requestAnimationFrame(frame);
  return {
    setView(v) {
      if (v === S.to) return;
      const e = S.tr < 0.5 ? 4 * S.tr ** 3 : 1 - (-2 * S.tr + 2) ** 3 / 2;
      S.fromP = mixSc(S.fromP && S.tr < 1 ? S.fromP : paramsOf(S.from), paramsOf(S.to), e);
      S.from = S.to; S.to = v; S.tr = 0; S.startAt = performance.now() / 1000;
    },
    destroy() { alive = false; cancelAnimationFrame(raf); },
  };
}
