// One UI 잠금화면 부품 (Figma: 현실적인 작업 공간 / 2484:14432)
const A = n => `/phone/${n}`;

export function Img({ src, className, style }) {
  return <img alt="" src={A(src)} className={className} style={style} draggable={false} />;
}

export function Glyph({ name, size = 24 }) {
  const s = { width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.7, strokeLinecap: 'round', strokeLinejoin: 'round' };
  if (name === 'msg') return <svg {...s}><path d="M12 4c4.7 0 8.5 3.1 8.5 7s-3.8 7-8.5 7c-.9 0-1.8-.1-2.6-.3L5 19.5l1.2-3.6C4.5 14.6 3.5 12.9 3.5 11c0-3.9 3.8-7 8.5-7z" /></svg>;
  if (name === 'call') return <svg {...s}><path d="M6.6 3.5h2.6l1.6 4.2-2 1.3a10.5 10.5 0 0 0 5.6 5.6l1.3-2 4.2 1.6v2.6a2 2 0 0 1-2.1 2A15.5 15.5 0 0 1 4.5 5.6a2 2 0 0 1 2.1-2.1z" /></svg>;
  if (name === 'apps') return <svg {...s}><rect x="4" y="4" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="4" width="6.5" height="6.5" rx="2" /><rect x="4" y="13.5" width="6.5" height="6.5" rx="2" /><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" /></svg>;
  if (name === 'cal') return <svg {...s}><rect x="4" y="5" width="16" height="15" rx="3" /><path d="M4 10h16M9 3v4M15 3v4" /></svg>;
  if (name === 'bell') return <svg {...s}><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 1.5h-15zM10 20.5a2 2 0 0 0 4 0" /></svg>;
  if (name === 'bell-off') return <svg {...s}><path d="M8.5 6A6 6 0 0 1 18 11v4M6 11v5.5L4.5 18H17M10 20.5a2 2 0 0 0 4 0M4 4l16 16" /></svg>;
  if (name === 'window') return <svg {...s}><rect x="6" y="3.5" width="12" height="17" rx="2" /><path d="M12 3.5v17M6 12h12" /></svg>;
  if (name === 'clear') return <svg {...s}><path d="M7 7l10 10M17 7L7 17" /></svg>;
  return null;
}

// 상황별 앱 아이콘 (Figma 알림 카드의 56px 원형 아이콘 자리)
export function AppIcon({ app, size = 56 }) {
  if (app === 'twitter') return (
    <span className="ou-ic" style={{ width: size, height: size }}><Img src="shape-bg.svg" className="ou-fill" /><Img src="twitter.svg" className="ou-ic-g" /></span>
  );
  if (app === 'android') return (
    <span className="ou-ic ou-ic-android" style={{ width: size, height: size }}><Img src="android.svg" className="ou-ic-g" /></span>
  );
  if (app === 'wallet') return (
    <span className="ou-ic" style={{ width: size, height: size }}><Img src="wallet.png" className="ou-fill" /></span>
  );
  if (app === 'window') return (
    <span className="ou-ic" style={{ width: size, height: size }}><Img src="shape-bg.svg" className="ou-fill" /><span className="ou-ic-g ou-ic-svg"><Glyph name="window" size={30} /></span></span>
  );
  if (app === 'msg' || app === 'call' || app === 'cal') return (
    <span className={`ou-ic ou-app-${app}`} style={{ width: size, height: size }}><span className="ou-ic-g ou-ic-svg"><Glyph name={app} /></span></span>
  );
  return <span className={`ou-ic ou-app-${app}`} style={{ width: size, height: size, fontSize: size }} />;
}

export function StatusBar({ left, apps, live, onLive }) {
  return (
    <div className="ou-sb">
      <span className="ou-sb-t">{left}</span>
      {apps && (
        <span className="ou-sb-apps">
          <Img src="samsung-health.svg" /><Img src="samsung-account.svg" /><Img src="google.svg" />
        </span>
      )}
      {live && (
        <button className="ou-live" onClick={onLive} aria-label="통화 중">
          <Img src="phone.svg" /><span>{live}</span>
        </button>
      )}
      <span className="ou-sb-sp" />
      <span className="ou-sb-ic"><Img src="wifi.svg" /><Img src="cellular.svg" /><Img src="battery.svg" className="ou-bat" /></span>
    </div>
  );
}

export function Card({ app, title, time, body, count, onClick, fresh }) {
  return (
    <button className={`ou-card${fresh ? ' fresh' : ''}`} onClick={onClick}>
      <AppIcon app={app} />
      <span className="ou-card-tx">
        <span className="ou-card-hd"><b>{title}</b><em>{time}</em></span>
        <span className="ou-card-bd">{body}</span>
      </span>
      {count ? <span className="ou-card-n">{count}</span> : <Img src="arrow-down.svg" className="ou-card-ar" />}
    </button>
  );
}

export function MorePill({ apps, count }) {
  return (
    <div className="ou-more">
      {apps.map((a, i) => <AppIcon key={i} app={a} size={19} />)}
      <span className="ou-more-n">{count}</span>
    </div>
  );
}

export function Widgets() {
  return (
    <div className="ou-widgets">
      <div className="ou-wg">
        <span className="ou-arc"><Img src="battery-arc.svg" className="ou-arc-a" /><Img src="watch.svg" className="ou-arc-i" /><b>29</b></span>
        <span className="ou-arc"><Img src="battery-arc-2.svg" className="ou-arc-a" /><Img src="ring.svg" className="ou-arc-i" /><b>74</b></span>
      </div>
      <div className="ou-wg ou-wg-act">
        <Img src="daily-activity.svg" className="ou-act" />
        <span className="ou-act-rows">
          <span><i><Img src="steps.svg" /></i>4,209</span>
          <span><i><Img src="time.svg" /></i>25</span>
          <span><i><Img src="exercise.svg" /></i>650</span>
        </span>
      </div>
    </div>
  );
}

// 화면 아래 바로가기 + Now Bar
export function Shortcuts({ now }) {
  return (
    <div className="ou-short">
      <span className="ou-sc"><Img src="phone-new.svg" /></span>
      <div className={`ou-now${now.tone ? ` ${now.tone}` : ''}`}>
        <span className="ou-now-ic">{now.icon}</span>
        <span className="ou-now-tx"><b>{now.title}</b><span>{now.sub}</span></span>
        {now.end}
      </div>
      <span className="ou-sc"><Img src="camera.svg" className="ou-cam" /></span>
    </div>
  );
}
