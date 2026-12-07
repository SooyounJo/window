import Head from 'next/head';
import { useEffect, useRef, useState } from 'react';
import { connectSocket } from '@/lib/socket';
import { unlock, play, startRing, stopRing } from '@/lib/mobile/alerts';
import { Img, Glyph, AppIcon, StatusBar, Card, MorePill, Widgets, Shortcuts } from '@/components/phone/ui';
import { startBackdrop } from '@/lib/window/backdrop';

// 판넬 장면 번호와 맞춤: 3 메시지 · 4 전화 · 5 앱 알림 · 6 일정 (0 = 평소)
const SITUATIONS = [
  { v: 3, label: '메시지', icon: 'msg' },
  { v: 4, label: '전화', icon: 'call' },
  { v: 5, label: '앱 알림', icon: 'apps' },
  { v: 6, label: '일정', icon: 'cal' },
  { v: 0, label: '평소로', icon: 'clear' },
];
const LABEL = { 3: '메시지 · 엄마', 4: '전화 · 엄마', 5: '앱 알림', 6: '일정 알림' };
// 판넬의 앱 알림 순서·간격(2초)과 같게
const APPS = [
  { name: '인스타그램', key: 'insta', text: 'soo.youn님이 회원님의 게시물을 좋아합니다.' },
  { name: '페이스북', key: 'fb', text: '새로운 친구 요청이 1건 있습니다.' },
  { name: '크롬', key: 'chrome', text: '다운로드 완료 · window_led.html' },
  { name: '네이버', key: 'naver', text: '오늘 날씨: 맑음, 최고 12° 최저 3°' },
];
const APP_SW = 2000;
// 판넬의 일정 압축(20초 = 1시간, 17초에 정각)과 같게
const CAL_LEN = 20, CAL_KIND = ['외출', '점심 식사'];
const DAYS = ['일', '월', '화', '수', '목', '금', '토'];
const W = 451, H0 = 978, CARDS_TOP = 477;
const p2 = n => String(n).padStart(2, '0');
const h12 = h => h % 12 || 12;
const ampm = h => (h < 12 ? '오전' : '오후');
const hm = d => `${h12(d.getHours())}:${p2(d.getMinutes())}`;
const dur = s => (s >= 3600 ? `${Math.floor(s / 3600)}:${p2(Math.floor(s / 60) % 60)}` : Math.floor(s / 60)) + `:${p2(s % 60)}`;

export default function Mobile() {
  const [view, setView] = useState(0);
  const [since, setSince] = useState(0);
  const [link, setLink] = useState({ online: false, displays: 0 });
  const [call, setCall] = useState(null);           // null | { phase: 'ringing' | 'active', start }
  const [muted, setMuted] = useState(false);
  const [panel, setPanel] = useState(false);
  const [hangup, setHangup] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [fit, setFit] = useState({ s: 1, H: H0, full: false, ready: false });
  const socketRef = useRef(null);
  const viewRef = useRef(0);
  const callRef = useRef(call);
  const mutedRef = useRef(muted);
  const firstState = useRef(true);
  const appCount = useRef(0);
  const drag = useRef(null);
  const bgRef = useRef(null);
  const bgApi = useRef(null);
  callRef.current = call;
  mutedRef.current = muted;

  useEffect(() => {
    const socket = connectSocket('mobile');
    socketRef.current = socket;
    socket.on('connect', () => setLink(l => ({ ...l, online: true })));
    socket.on('disconnect', () => setLink(l => ({ ...l, online: false })));
    socket.on('presence', n => setLink(l => ({ ...l, displays: n.display })));
    socket.on('state', s => { mutedRef.current = !!s.muted; setMuted(!!s.muted); applyView(s.view); });
    const tick = setInterval(() => setNow(new Date()), 250);
    const onTouch = () => unlock();
    window.addEventListener('pointerdown', onTouch);
    return () => { socket.disconnect(); clearInterval(tick); stopRing(); window.removeEventListener('pointerdown', onTouch); };
  }, []);

  useEffect(() => {
    bgApi.current = startBackdrop(bgRef.current);
    bgApi.current.setView(viewRef.current);
    return () => bgApi.current?.destroy();
  }, []);
  useEffect(() => { bgApi.current?.setView(view); }, [view]);

  // 데스크톱: Figma 화면(451×978) 그대로 축소 · 휴대폰: 가로를 맞추고 세로는 화면 끝까지
  useEffect(() => {
    const onResize = () => {
      const w = window.innerWidth, h = window.innerHeight;
      if (w < 600) { const s = w / W; setFit({ s, H: Math.max(h / s, 720), full: true, ready: true }); }
      else setFit({ s: Math.min(w / W, h / H0) * 0.94, H: H0, full: false, ready: true });
    };
    onResize();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // 장면이 바뀌면 휴대폰 화면·소리도 그 상황으로 (처음 접속 때 받은 상태는 조용히 반영)
  function applyView(v) {
    const quiet = firstState.current;
    firstState.current = false;
    if (v === viewRef.current && !quiet) return;
    viewRef.current = v;
    setView(v);
    setSince(Date.now());
    appCount.current = 0;
    if (v !== 4 && callRef.current?.phase === 'ringing') { stopRing(); setCall(null); }
    if (v === 4 && callRef.current?.phase !== 'active') { setCall({ phase: 'ringing' }); if (!quiet) startRing(mutedRef.current); }
    if (!quiet && v === 3) play('message', mutedRef.current);
    if (!quiet && v === 6) play('calendar', mutedRef.current);
  }

  const send = v => {
    unlock();
    const s = socketRef.current;
    if (s?.connected) s.emit('view', v);
    else applyView(v);
  };
  const pick = v => { setPanel(false); send(v); };
  const toggleMute = () => {
    const m = !muted;
    const s = socketRef.current;
    if (s?.connected) s.emit('mute', m);
    else setMuted(m);
  };

  const answer = () => {
    stopRing();
    callRef.current = { phase: 'active', start: Date.now() };
    setCall(callRef.current);
    send(0);
  };
  const decline = () => { stopRing(); callRef.current = null; setCall(null); send(0); };
  const endCall = () => { setHangup(false); setCall(null); };

  // 위에서 아래로 쓸어내리면 알림 패널, 패널에서 위로 쓸어올리면 닫기
  const toLocal = e => (e.clientY - e.currentTarget.getBoundingClientRect().top) / fit.s;
  const onDown = e => { drag.current = { y: toLocal(e), open: panel }; };
  const onMove = e => {
    const d = drag.current;
    if (!d) return;
    const dy = toLocal(e) - d.y;
    if (!d.open && d.y < 140 && dy > 36) { setPanel(true); drag.current = null; }
    else if (d.open && dy < -50) { setPanel(false); drag.current = null; }
  };
  const onUp = () => { drag.current = null; };

  const elapsed = Math.max(0, now.getTime() - since);

  // 앱 알림: 2초마다 하나씩 쌓임 (최신이 위)
  const appN = view === 5 ? Math.floor(elapsed / APP_SW) + 1 : 0;
  useEffect(() => {
    if (appN > appCount.current) { if (appCount.current > 0 || appN === 1) play('app', muted); appCount.current = appN; }
  }, [appN, muted]);
  const appList = Array.from({ length: appN }, (_, i) => ({ ...APPS[i % APPS.length], i })).reverse();
  const maxCards = Math.max(1, Math.floor((fit.H - 160 - CARDS_TOP - 41) / 92));
  const shown = appList.slice(0, maxCards), rest = appList.slice(maxCards);

  // 일정: 20초가 1시간. 17초에 정각
  const lt = elapsed / 1000, cx = lt % CAL_LEN;
  const minutes = Math.round(60 * (1 - Math.min(1, cx / 17)));
  const evtH = (new Date(since || now).getHours() + 1) % 24;
  const calKind = CAL_KIND[Math.floor(lt / CAL_LEN) % CAL_KIND.length];
  const calLeft = cx < 17.2 ? `${minutes}분 후` : '지금 시작';
  const calAt = `${ampm(evtH)} ${h12(evtH)}:00`;

  const callSec = call?.phase === 'active' ? Math.floor((now.getTime() - call.start) / 1000) : 0;
  const live = call?.phase === 'active' ? dur(callSec) : null;
  const eta = new Date(now.getTime() + 8 * 60000), eta2 = new Date(now.getTime() + 13 * 60000);

  const nowBar = live
    ? { tone: 'call', icon: <span className="ou-now-g call"><Glyph name="call" size={20} /></span>, title: '엄마', sub: `통화 중 · ${live}` }
    : view === 6
      ? { tone: 'cal', icon: <span className="ou-now-g cal"><Glyph name="cal" size={20} /></span>, title: `${calKind} · ${calLeft}`, sub: `${calAt} · 캘린더` }
      : { icon: <Img src="ubereats.png" className="ou-now-img" />, title: '8분 후 도착', sub: `${hm(eta)} - ${hm(eta2)} 도착 예정`, end: <Img src="car.svg" className="ou-now-end" /> };

  const linkText = !link.online ? '연결 중…' : link.displays ? (view ? `창에 표시 중 · ${LABEL[view]}` : '창에 연결됨') : '창 화면이 꺼져 있음';

  return (
    <>
      <Head>
        <title>창문 하나 · 휴대폰</title>
        <meta name="theme-color" content="#000000" />
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no" key="viewport" />
      </Head>
      <div className={`ou-fit${fit.full ? ' full' : ''}`} style={{ visibility: fit.ready ? 'visible' : 'hidden' }}>
        <div className="ou-box" style={{ width: W * fit.s, height: fit.H * fit.s }}>
          <div
            className="ou"
            style={{ height: fit.H, transform: `scale(${fit.s})` }}
            onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={onUp}
          >
            <canvas ref={bgRef} className="ou-bg" aria-hidden="true" />

            <div className={`ou-lock${call?.phase === 'ringing' ? ' hide' : ''}${panel ? ' under' : ''}`}>
              <div className="ou-sb-hit" onClick={() => setPanel(true)} role="button" aria-label="알림 패널 열기">
                <StatusBar left="SKT" apps={!live} live={live} onLive={e => { e.stopPropagation(); setHangup(true); }} />
              </div>
              <Img src="lock.svg" className="ou-lockic" />

              <div className="ou-head">
                <div className="ou-clock">
                  <p className="ou-date">
                    {now.getMonth() + 1}월 {now.getDate()}일 ({DAYS[now.getDay()]})
                    <Img src="apps.svg" className="ou-wx" />3°
                  </p>
                  <p className="ou-hh">{p2(h12(now.getHours()))}</p>
                  <p className="ou-hh">{p2(now.getMinutes())}</p>
                </div>
                <Widgets />
              </div>

              <div className="ou-cards" aria-live="polite" style={{ maxHeight: fit.H - 160 - CARDS_TOP }}>
                {view === 3 && (
                  <Card fresh app="msg" title="메시지" time="지금" body="엄마: 오늘 저녁 집에서 먹을 거니? 늦으면 연락 줘." count={1} onClick={() => send(0)} />
                )}
                {view === 6 && (
                  <Card fresh app="cal" title="캘린더" time="지금" body={`${calKind} · ${calAt} (${calLeft})`} onClick={() => send(0)} />
                )}
                {view === 5 && shown.map((a, k) => (
                  <Card key={a.i} fresh={k === 0} app={a.key} title={a.name} time={k === 0 ? '지금' : `${(appN - 1 - a.i) * 2}초 전`} body={a.text} onClick={() => send(0)} />
                ))}
                {view === 5 && rest.length > 0 && <MorePill apps={[...new Set(rest.map(a => a.key))].slice(0, 3)} count={rest.length} />}
              </div>

              <p className="ou-swipe">화면을 밀어 잠금 해제</p>
              <Shortcuts now={nowBar} />
            </div>

            <nav className="ou-rail" onPointerDown={e => e.stopPropagation()} aria-label="상황 선택">
              {SITUATIONS.map(s => (
                <button key={s.v} aria-pressed={view === s.v} aria-label={s.label} title={s.label} onClick={() => send(s.v)}>
                  <Glyph name={s.icon} size={16} />
                </button>
              ))}
            </nav>

            {call?.phase === 'ringing' && (
              <div className="ou-call">
                <StatusBar left={hm(now)} />
                <div className="ou-call-who">
                  <p className="ou-call-sub">휴대전화</p>
                  <p className="ou-call-name">엄마</p>
                  <p className="ou-call-num">010-2345-6789</p>
                </div>
                <span className="ou-call-av">엄</span>
                <div className="ou-call-btns">
                  <span>
                    <button className="ou-cb no" onClick={decline} aria-label="거절"><Glyph name="call" size={32} /></button>거절
                  </span>
                  <span>
                    <button className="ou-cb yes" onClick={answer} aria-label="받기"><Glyph name="call" size={32} /></button>받기
                  </span>
                </div>
              </div>
            )}

            {hangup && call?.phase === 'active' && <div className="ou-dlg-dim" onClick={() => setHangup(false)} />}
            {hangup && call?.phase === 'active' && (
              <div className="ou-dlg-wrap">
                <div className="ou-dlg">
                  <p className="ou-dlg-ti">통화를 종료할까요?</p>
                  <p className="ou-dlg-bd">엄마와 {live} 동안 통화 중이에요.</p>
                  <div className="ou-dlg-btns">
                    <button onClick={() => setHangup(false)}>취소</button>
                    <Img src="dialog-line.svg" className="ou-dlg-line" />
                    <button onClick={endCall}>종료</button>
                  </div>
                </div>
                <span className="ou-nav" />
              </div>
            )}

            <div className={`ou-panel${panel ? ' open' : ''}`} onClick={e => { if (e.target === e.currentTarget) setPanel(false); }} aria-hidden={!panel}>
              <span className="ou-pn-dim" />
              <StatusBar left={hm(now)} live={live} />
              <div className="ou-pn-top">
                <span className="ou-pn-time">{hm(now)}</span>
                <span className="ou-pn-date">{now.getMonth() + 1}월 {now.getDate()}일 {DAYS[now.getDay()]}요일</span>
                <button className={`ou-pn-btn${muted ? ' on' : ''}`} onClick={toggleMute} aria-pressed={muted} aria-label="무음">
                  <Glyph name={muted ? 'bell-off' : 'bell'} size={20} />
                </button>
              </div>

              <p className="ou-pn-label">실시간 알림</p>
              <div className="ou-media">
                <Img src="media.png" className="ou-fill" />
                <div className="ou-media-in">
                  <div className="ou-media-hd">
                    <span><Img src="music.svg" />Samsung Music</span>
                    <span className="ou-media-out"><Img src="device.svg" />휴대전화 스피커</span>
                  </div>
                  <div className="ou-media-ti"><b>창가에서</b><span>창문 하나</span></div>
                  <div className="ou-media-pg"><Img src="progress.svg" /><span><i>02:41</i><i>03:24</i></span></div>
                  <div className="ou-media-ctl">
                    <Img src="shuffle.svg" /><Img src="control-previous.svg" className="flip" /><Img src="control-pause.svg" /><Img src="control-next.svg" /><Img src="heart.svg" />
                  </div>
                </div>
              </div>

              <div className="ou-live-card">
                <AppIcon app="window" />
                <span className="ou-lc-tx"><b>창문 하나</b><span>{linkText}</span></span>
              </div>

              <p className="ou-pn-label">기타 알림</p>
              {view ? (
                <button className="ou-card ou-card-grad" onClick={() => pick(0)}>
                  <AppIcon app={view === 4 ? 'call' : view === 5 ? 'insta' : view === 6 ? 'cal' : 'msg'} />
                  <span className="ou-card-tx">
                    <span className="ou-card-hd"><b>{LABEL[view]}</b><em>창에 표시 중</em></span>
                    <span className="ou-card-bd">탭하면 창을 평소 화면으로 되돌려요</span>
                  </span>
                  <Img src="arrow-down.svg" className="ou-card-ar" />
                </button>
              ) : (
                <div className="ou-card ou-card-plain">
                  <AppIcon app="android" />
                  <span className="ou-card-tx">
                    <span className="ou-card-hd"><b>Android 시스템</b><em>{ampm(8)} 8:21</em></span>
                    <span className="ou-card-bd">기기가 업데이트되었습니다</span>
                  </span>
                </div>
              )}
              {view !== 0 && <button className="ou-pn-clear" onClick={() => pick(0)}>모두 지우기</button>}
              <span className="ou-nav" />
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
