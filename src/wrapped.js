// Odoo Wrapped player: plays one person's year in Odoo back as a story, inside the current tab.
(() => {
  if (typeof window.__odooWrapped?.open === 'function') {
    window.__odooWrapped.open();
    return;
  }
  const {MONTHS} = window.OdooWrappedStats;
  const Data = window.OdooWrappedData;
  const Slides = window.OdooWrappedSlides;
  const Music = window.OdooWrappedMusic;
  const {esc, fmt, pct} = Slides;
  const MUTE_KEY = 'odooWrapped.muted';
  const NAMES_KEY = 'odooWrapped.hideNames';
  const OLDEST_YEAR_BACK = 5;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cache = new Map(); // year -> {scan, stats: Promise}
  let session = null;
  let openHost = null;

  const firstName = () => (session?.name || '').split(' ')[0];
  const defaultYear = () => {
    const now = new Date();
    return now.getMonth() >= 10 ? now.getFullYear() : now.getFullYear() - 1;
  };

  // ---------- look ----------
  const THEMES = {
    night: {bg: 'radial-gradient(120% 80% at 15% 0%, #3d1d4f 0%, #140a1f 55%, #07060c 100%)', fg: '#ffffff', accent: '#ff5fa2', accent2: '#7c5cff', onAccent: '#140816'},
    plum: {bg: 'linear-gradient(160deg, #8a5a7e 0%, #714b67 35%, #3a1832 100%)', fg: '#ffffff', accent: '#ffd23f', accent2: '#ff7ab6', onAccent: '#2a1226'},
    lime: {bg: '#c9f53b', fg: '#14120f', accent: '#14120f', accent2: '#6b3cff', onAccent: '#c9f53b'},
    blue: {bg: 'linear-gradient(170deg, #2441ff 0%, #5b2bff 100%)', fg: '#ffffff', accent: '#c9f53b', accent2: '#ff5fa2', onAccent: '#14120f'},
    sun: {bg: 'linear-gradient(180deg, #ff6a3d 0%, #ff2e63 100%)', fg: '#fff7ee', accent: '#ffe14d', accent2: '#2a1226', onAccent: '#2a1226'},
    teal: {bg: 'linear-gradient(165deg, #01949b 0%, #017e84 40%, #00393c 100%)', fg: '#eafffb', accent: '#7cf5d4', accent2: '#ffd23f', onAccent: '#00363a'},
    pink: {bg: '#ff8fc8', fg: '#2a0f24', accent: '#2a0f24', accent2: '#fff35c', onAccent: '#ff8fc8'},
    cream: {bg: '#f6eedc', fg: '#2a1226', accent: '#714b67', accent2: '#ff6a3d', onAccent: '#f6eedc'},
  };
  const STAR = `polygon(${Array.from({length: 32}, (_, index) => {
    const angle = (index / 32) * Math.PI * 2;
    const radius = index % 2 ? 36 : 50;
    return `${(50 + radius * Math.cos(angle)).toFixed(1)}% ${(50 + radius * Math.sin(angle)).toFixed(1)}%`;
  }).join(',')})`;
  const SHAPES = ['circle', 'ring', 'burst', 'stripes', 'blob', 'squiggle'];
  const SQUIGGLE = '<svg viewBox="0 0 200 60"><path d="M5 30 Q 27 2 50 30 T 95 30 T 140 30 T 195 30" fill="none" stroke="currentColor" stroke-width="12" stroke-linecap="round"/></svg>';
  const ICON = {
    sound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19.5 5.5a9 9 0 0 1 0 13"/></svg>',
    muted: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9v6h4l5 4V5L8 9z" fill="currentColor"/><path d="M17 9l5 6M22 9l-5 6"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    eyeOff: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M2 12s3.5-7 10-7c2 0 3.7.6 5.1 1.5M22 12s-3.5 7-10 7c-2 0-3.7-.6-5.1-1.5"/><path d="M4 20L20 4"/></svg>',
  };
  const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";

  const CSS = `
    :host { all: initial; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    [hidden] { display: none !important; }
    .masked .nm { filter: blur(.32em); }
    button { font: inherit; color: inherit; cursor: pointer; border: 0; background: none; }
    a { color: inherit; font-weight: 800; }
    :focus-visible { outline: 3px solid #fff35c; outline-offset: 3px; }

    .backdrop { position: fixed; inset: 0; z-index: 2147483647; display: flex; align-items: center; justify-content: center;
      background: rgba(12, 6, 14, .8); backdrop-filter: blur(16px); color: #fff; animation: fade-in .35s ease both;
      font-family: "Inter", "Montserrat", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; -webkit-font-smoothing: antialiased; }
    .backdrop.closing { animation: fade-out .3s ease both; }
    .nav { width: 52px; height: 52px; margin: 0 20px; border-radius: 50%; background: rgba(255,255,255,.12); color: #fff; font-size: 30px; line-height: 1; }
    .nav:hover { background: rgba(255,255,255,.22); }
    .nav:disabled { opacity: .25; cursor: default; }
    .hint { position: absolute; bottom: 14px; left: 0; right: 0; text-align: center; color: rgba(255,255,255,.55); font-size: 13px; }

    .story { position: relative; width: min(calc(100vw - 200px), calc(90vh * 9 / 16)); min-width: 300px; aspect-ratio: 9 / 16;
      border-radius: 22px; overflow: hidden; container-type: inline-size; color: var(--fg, #fff); background: #07060c;
      box-shadow: 0 30px 120px rgba(0,0,0,.6); user-select: none; touch-action: none; cursor: pointer; transition: color .5s ease; }
    .story::after { content: ''; position: absolute; inset: 0; z-index: 4; pointer-events: none; background-image: ${GRAIN}; opacity: .16; mix-blend-mode: overlay; }
    .bars { position: absolute; z-index: 5; top: 2.6cqw; left: 3.5cqw; right: 3.5cqw; display: flex; gap: 1cqw; }
    .bars i { flex: 1; height: max(3px, .8cqw); border-radius: 99px; overflow: hidden; background: color-mix(in srgb, var(--fg, #fff) 28%, transparent); }
    .bars b { display: block; height: 100%; width: 0; background: var(--fg, #fff); }
    .top { position: absolute; z-index: 5; top: 5.5cqw; left: 5cqw; right: 3cqw; display: flex; align-items: center; justify-content: space-between; }
    .brand { font-size: 3.8cqw; font-weight: 600; letter-spacing: .02em; }
    .brand b { font-weight: 900; }
    .tools { display: flex; gap: 1cqw; }
    .tools button { width: 9cqw; aspect-ratio: 1; border-radius: 50%; display: grid; place-items: center; }
    .tools button:hover { background: color-mix(in srgb, var(--fg, #fff) 14%, transparent); }
    .tools svg { width: 5.2cqw; height: 5.2cqw; }
    .viz { position: absolute; z-index: 3; left: 0; bottom: 0; width: 100%; height: 14cqw; pointer-events: none; }
    .stage { position: absolute; inset: 0; }

    .slide { position: absolute; inset: 0; overflow: hidden; background: var(--bg); color: var(--fg); animation: enter .6s cubic-bezier(.2,.8,.2,1) both; }
    .slide.leaving { animation: leave .5s ease both; }
    .content { position: relative; z-index: 1; height: 100%; display: flex; flex-direction: column; justify-content: center; gap: 3.2cqw;
      padding: 20cqw 8cqw 17cqw; pointer-events: none; }
    .content button, .content a { pointer-events: auto; }
    .in { animation: rise .75s cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--d, 0) * 140ms + 150ms); }

    .kicker { font-size: 4.6cqw; font-weight: 700; letter-spacing: .01em; opacity: .9; }
    .huge { font-size: 30cqw; font-weight: 900; letter-spacing: -.06em; line-height: .82; font-variant-numeric: tabular-nums; }
    .huge.mid { font-size: 22cqw; }
    .big { font-size: 13cqw; font-weight: 900; letter-spacing: -.045em; line-height: .92; overflow-wrap: anywhere; }
    .big.date { font-size: 10cqw; }
    .unit { font-size: 8cqw; font-weight: 800; letter-spacing: -.03em; margin-top: 0; }
    .lead { font-size: 5cqw; font-weight: 600; line-height: 1.25; }
    .fine { font-size: 3.3cqw; line-height: 1.4; opacity: .75; }
    .chip { align-self: flex-start; padding: 1.6cqw 3.6cqw; border-radius: 99px; background: var(--accent); color: var(--onAccent); font-size: 4cqw; font-weight: 800; }
    .card { padding: 4cqw 4.4cqw; border-radius: 4cqw; background: color-mix(in srgb, var(--fg) 11%, transparent); font-size: 4.3cqw; font-weight: 500; line-height: 1.35; }
    .card q { display: block; margin-top: 2cqw; font-style: italic; opacity: .85; }
    .mega { font-size: 30cqw; font-weight: 900; letter-spacing: -.07em; line-height: .8; color: transparent;
      background: linear-gradient(90deg, var(--accent), var(--accent2), #ffd23f, var(--accent)); background-size: 300% 100%;
      -webkit-background-clip: text; background-clip: text; animation: shimmer 8s linear infinite; }

    .play, .actions button { display: inline-flex; align-items: center; gap: 2.4cqw; align-self: flex-start; padding: 3.6cqw 6.4cqw; border-radius: 99px;
      background: var(--accent); color: var(--onAccent); font-size: 4.8cqw; font-weight: 800; transition: transform .15s ease; }
    .play:hover:not(:disabled), .actions button:hover { transform: scale(1.04); }
    .play:disabled { opacity: .75; cursor: progress; }
    .play svg { width: 4.6cqw; height: 4.6cqw; }
    .spin { width: 4.2cqw; aspect-ratio: 1; border-radius: 50%; border: .8cqw solid currentColor; border-right-color: transparent; animation: spin .8s linear infinite; }
    .years { display: inline-flex; align-items: center; gap: 2.4cqw; align-self: flex-start; padding: 1.2cqw; border-radius: 99px;
      background: color-mix(in srgb, var(--fg) 10%, transparent); font-size: 4.6cqw; font-weight: 800; }
    .years button { width: 8cqw; aspect-ratio: 1; border-radius: 50%; font-size: 5.4cqw; line-height: 1; }
    .years button:hover:not(:disabled) { background: color-mix(in srgb, var(--fg) 16%, transparent); }
    .years button:disabled { opacity: .3; cursor: default; }
    .actions { display: flex; gap: 3cqw; justify-content: center; }
    .actions .ghost { background: transparent; color: var(--fg); box-shadow: inset 0 0 0 .5cqw var(--fg); }

    .shape { position: absolute; left: var(--x); top: var(--y); width: var(--size); aspect-ratio: 1; z-index: 0; pointer-events: none;
      transform: translate(-50%, -50%) scale(calc(1 + var(--e, 0) * .3)); }
    .shape i { display: block; width: 100%; height: 100%; animation: float 9s ease-in-out infinite alternate; animation-delay: var(--delay); }
    .circle i { border-radius: 50%; background: var(--accent2); }
    .ring i { border-radius: 50%; border: calc(var(--size) * .13) solid var(--accent); opacity: .9; }
    .burst i { background: var(--accent2); clip-path: ${STAR}; animation: spin var(--spin) linear infinite; }
    .stripes i { border-radius: 50%; background: repeating-linear-gradient(45deg, var(--accent) 0 1.6cqw, transparent 1.6cqw 3.2cqw); animation: spin var(--spin) linear infinite; }
    .blob i { border-radius: 50%; background: var(--accent2); filter: blur(7cqw); opacity: .6; }
    .squiggle { aspect-ratio: 10 / 3; }
    .squiggle i { color: var(--accent); }
    .squiggle svg { width: 100%; height: 100%; }

    .chart { display: flex; align-items: flex-end; gap: 1.6cqw; height: 46cqw; }
    .col { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 1.6cqw; }
    .col i { display: block; width: 100%; height: calc(var(--h) * 38cqw + 1cqw); border-radius: 1.6cqw 1.6cqw .6cqw .6cqw;
      background: color-mix(in srgb, var(--fg) 32%, transparent); transform-origin: bottom; animation: grow 1s cubic-bezier(.2,.8,.2,1) both;
      animation-delay: calc(var(--i) * 70ms + 450ms); }
    .col.peak i { background: var(--accent); box-shadow: 0 0 6cqw color-mix(in srgb, var(--accent) 60%, transparent); }
    .col span { font-size: 3.4cqw; font-weight: 800; opacity: .85; }
    .bubbles { display: flex; justify-content: space-between; }
    .bubble { display: grid; grid-template-rows: 13cqw auto; place-items: center; gap: 1.6cqw; font-size: 3.3cqw; font-weight: 800; }
    .bubble b { width: calc(var(--s) * 11.5cqw + 1cqw); aspect-ratio: 1; border-radius: 50%; background: color-mix(in srgb, var(--fg) 30%, transparent);
      animation: pop .7s cubic-bezier(.3,1.6,.5,1) both; animation-delay: calc(var(--i) * 80ms + 550ms); }
    .bubble.fav b { background: var(--accent); }
    .ranks { list-style: none; display: flex; flex-direction: column; gap: 2.2cqw; margin-top: 2cqw; }
    .ranks li { display: grid; grid-template-columns: 7cqw 1fr auto; align-items: baseline; gap: 2.4cqw; font-size: 4.4cqw; font-weight: 700; }
    .ranks b { font-size: 6cqw; font-weight: 900; }
    .ranks span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .ranks em { font-style: normal; opacity: .75; }
    .vinyl { width: 50cqw; aspect-ratio: 1; margin: 0 auto; border-radius: 50%; position: relative; animation: spin 2.4s linear infinite;
      background: radial-gradient(circle, #14120f 0 3%, var(--accent) 3.5% 17%, #0c0c0c 17.5% 19%, transparent 19%),
        repeating-radial-gradient(circle, #1c1c1c 0 1.1%, #0b0b0b 1.1% 2.1%);
      box-shadow: 0 2cqw 9cqw rgba(0,0,0,.55); }
    .vinyl::after { content: ''; position: absolute; inset: 0; border-radius: 50%;
      background: conic-gradient(transparent 0 18%, rgba(255,255,255,.14) 24%, transparent 30% 68%, rgba(255,255,255,.09) 74%, transparent 80%); }
    .donut { position: relative; width: 58cqw; margin: 0 auto; }
    .donut svg { display: block; width: 100%; transform: rotate(-90deg); }
    .donut circle { fill: none; stroke-width: 14; }
    .donut .track { stroke: color-mix(in srgb, var(--fg) 18%, transparent); }
    .donut .value { stroke: var(--accent); stroke-linecap: round; stroke-dasharray: 314.16px; stroke-dashoffset: 314.16px;
      animation: dash 1.8s .5s cubic-bezier(.2,.8,.2,1) forwards; }
    .donut span { position: absolute; inset: 0; display: grid; place-items: center; font-size: 15cqw; font-weight: 900; letter-spacing: -.05em; }
    .checks i { position: absolute; z-index: 0; top: -12%; left: var(--x); font-size: var(--s); font-style: normal; font-weight: 900;
      color: var(--accent2); opacity: .3; animation: fall var(--t) linear infinite; animation-delay: var(--delay); }
    .cloud { display: flex; flex-wrap: wrap; align-items: baseline; gap: 1cqw 3.4cqw; }
    .cloud span { font-weight: 900; letter-spacing: -.04em; line-height: 1.02; }
    .cloud span:first-child { color: var(--accent2); }
    .meter .track { position: relative; height: 3cqw; border-radius: 99px; background: color-mix(in srgb, var(--fg) 25%, transparent); }
    .meter .track i { position: absolute; top: 50%; left: calc(var(--p) * 100%); width: 7cqw; aspect-ratio: 1; border-radius: 50%; background: var(--accent);
      transform: translate(-50%, -50%); box-shadow: 0 0 0 1.6cqw color-mix(in srgb, var(--accent) 35%, transparent); animation: slide-x 1.6s .7s cubic-bezier(.2,.8,.2,1) both; }
    .meter .ticks { display: flex; justify-content: space-between; margin-top: 2.6cqw; font-size: 3.3cqw; font-weight: 700; opacity: .85; }
    .radial { width: 64cqw; aspect-ratio: 1; margin: -4cqw auto; display: block; }
    .badge { width: 46cqw; aspect-ratio: 1; margin: 0 auto; display: grid; place-items: center; background: var(--accent); clip-path: ${STAR};
      animation: spin 20s linear infinite; font-size: 19cqw; }
    .badge span { animation: spin 20s linear infinite reverse; }
    .card-img { display: block; width: 60cqw; margin: 0 auto; border-radius: 3cqw; box-shadow: 0 3cqw 12cqw rgba(0,0,0,.55); transform: rotate(-3deg); }

    .scan { list-style: none; display: grid; grid-template-columns: 1fr 1fr; gap: 1.4cqw 4cqw; font-size: 3.5cqw; font-weight: 600; }
    .scan li { display: flex; align-items: center; gap: 1.8cqw; opacity: .45; transition: opacity .3s ease; white-space: nowrap; }
    .scan li::before { content: ''; flex: none; width: 2.2cqw; aspect-ratio: 1; border-radius: 50%; background: currentColor; opacity: .55; }
    .scan li[data-state="checking"]::before, .scan li[data-state="loading"]::before { animation: blink .7s ease-in-out infinite alternate; }
    .scan li[data-state="loading"], .scan li[data-state="done"] { opacity: 1; }
    .scan li[data-state="done"]::before { content: '✓'; width: auto; aspect-ratio: auto; background: none; opacity: 1; color: var(--accent); font-weight: 900; }
    .scan li[data-state="none"], .scan li[data-state="failed"] { opacity: .28; }
    .scan small { font-size: 3cqw; font-weight: 500; opacity: .7; }
    .split { display: flex; height: 8cqw; border-radius: 99px; overflow: hidden; }
    .split i { width: calc(var(--p) * 100%); background: var(--accent2); transform-origin: left; animation: grow-x 1.4s .6s cubic-bezier(.2,.8,.2,1) both; }
    .split b { flex: 1; background: color-mix(in srgb, var(--fg) 22%, transparent); }
    .legend { display: flex; justify-content: space-between; font-size: 3.6cqw; font-weight: 700; }
    .clock { position: relative; width: 62cqw; aspect-ratio: 1; margin: 1cqw auto; }
    .clock i { position: absolute; left: 50%; bottom: 50%; width: 2.2cqw; margin-left: -1.1cqw; height: calc(var(--v) * 16cqw + 1cqw); border-radius: 99px;
      transform-origin: 50% 100%; transform: rotate(calc(var(--i) * 15deg)) translateY(-13.5cqw); background: color-mix(in srgb, var(--fg) 40%, transparent);
      animation: stretch .9s cubic-bezier(.2,.8,.2,1) both; animation-delay: calc(var(--i) * 35ms + 450ms); }
    .clock i.peak { background: var(--accent); box-shadow: 0 0 4cqw var(--accent); }
    .clock .hour { position: absolute; inset: 0; display: grid; place-items: center; font-size: 7cqw; font-weight: 900; letter-spacing: -.04em; }
    .clock em { position: absolute; transform: translate(-50%, -50%); font-size: 2.8cqw; font-style: normal; font-weight: 700; opacity: .6; white-space: nowrap; }
    @keyframes blink { to { opacity: .12; } }
    @keyframes grow-x { from { transform: scaleX(0); } }
    @keyframes stretch { from { height: 0; } }
    @keyframes fade-in { from { opacity: 0; } }
    @keyframes fade-out { to { opacity: 0; } }
    @keyframes enter { from { opacity: 0; transform: scale(1.06); } }
    @keyframes leave { to { opacity: 0; transform: scale(.96); } }
    @keyframes rise { from { opacity: 0; transform: translateY(6cqw); } }
    @keyframes grow { from { transform: scaleY(0); } }
    @keyframes pop { from { transform: scale(0); } }
    @keyframes spin { to { transform: rotate(360deg); } }
    @keyframes float { from { transform: translate(0, 0) rotate(0deg); } to { transform: translate(3cqw, -4cqw) rotate(12deg); } }
    @keyframes shimmer { to { background-position: 300% 0; } }
    @keyframes dash { to { stroke-dashoffset: calc(314.16px * (1 - var(--p))); } }
    @keyframes fall { from { top: -12%; transform: rotate(0deg); } to { top: 110%; transform: rotate(var(--r)); } }
    @keyframes slide-x { from { left: 0; } }
    /* Phones: the story fills the screen; taps on the left or right third replace the side arrows. */
    @media (max-width: 600px) {
      .nav, .hint { display: none; }
      .story { width: 100vw; height: 100dvh; min-width: 0; aspect-ratio: auto; border-radius: 0; box-shadow: none; }
      .bars { top: calc(2.6cqw + env(safe-area-inset-top, 0px)); }
      .top { top: calc(5.5cqw + env(safe-area-inset-top, 0px)); }
    }
    @media (prefers-reduced-motion: reduce) {
      *, *::before, *::after { animation-duration: 1ms !important; animation-iteration-count: 1 !important; animation-delay: 0ms !important; transition: none !important; }
    }
  `;

  function decor(index) {
    let seed = index * 7919 + 17;
    const random = () => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    return Array.from({length: 4}, (_, number) => {
      const kind = SHAPES[(index + number * 2) % SHAPES.length];
      // One shape tucked in the top-right corner, the rest along the bottom edge, clear of the text.
      const x = number === 0 ? 92 + random() * 12 : number % 2 ? 80 + random() * 22 : random() * 20;
      const y = number === 0 ? random() * 8 : 93 + random() * 12;
      const size = number === 0 ? 16 + random() * 14 : 16 + random() * 22;
      return `<div class="shape ${kind}" style="--x:${x.toFixed(1)}cqw; --y:${y.toFixed(1)}%; --size:${size.toFixed(1)}cqw; --spin:${(10 + random() * 16).toFixed(1)}s; --delay:-${(random() * 9).toFixed(1)}s"><i>${kind === 'squiggle' ? SQUIGGLE : ''}</i></div>`;
    }).join('');
  }

  // ---------- intro and share card ----------
  const INTRO = {
    theme: 'night', level: 0, duration: Infinity, intro: true, html: `
      <p class="kicker in">Your year in Odoo</p>
      <div class="in" style="--d:1"><h1 class="mega year-value"></h1></div>
      <p class="lead in greet" style="--d:2"></p>
      <div class="years in" style="--d:3"><button data-act="year-prev" aria-label="Previous year">‹</button><span class="year-value"></span><button data-act="year-next" aria-label="Next year">›</button></div>
      <ul class="scan in" style="--d:4" aria-live="polite">${Data.SOURCES.map((source) => `<li data-source="${source.key}">${source.label}</li>`).join('')}</ul>
      <div class="action in" style="--d:5"></div>
      <p class="fine in" style="--d:6">Turn your sound on. Read-only: your data never leaves this tab.</p>`,
  };

  // Numbers and persona only: no client, project or customer names on anything meant to be shared.
  function drawCard(s) {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const g = canvas.getContext('2d');
    const font = (weight, size) => `${weight} ${size}px Inter, Montserrat, system-ui, sans-serif`;
    const fitText = (text, weight, size, maxWidth) => {
      let current = size;
      g.font = font(weight, current);
      while (g.measureText(text).width > maxWidth && current > 30) g.font = font(weight, (current -= 4));
    };
    const format = ({value, kind}) => ({percent: pct(value), days: `${fmt(value)} days`, bpm: `${value} BPM`}[kind] ?? fmt(value));
    const background = g.createLinearGradient(0, 0, 1080, 1920);
    background.addColorStop(0, '#8a5a7e');
    background.addColorStop(0.5, '#3a1b5c');
    background.addColorStop(1, '#2441ff');
    g.fillStyle = background;
    g.fillRect(0, 0, 1080, 1920);
    const circle = (x, y, radius, color) => {
      g.fillStyle = color;
      g.beginPath();
      g.arc(x, y, radius, 0, Math.PI * 2);
      g.fill();
    };
    circle(1000, 210, 220, '#ff5fa2');
    circle(1020, 470, 80, '#ffd23f');
    g.strokeStyle = '#c9f53b';
    g.lineWidth = 34;
    g.beginPath();
    g.arc(1010, 1840, 170, 0, Math.PI * 2);
    g.stroke();

    g.fillStyle = '#ffffff';
    g.font = font(800, 42);
    g.fillText('WRAPPED FOR ODOO', 90, 160);
    g.font = font(900, 300);
    g.fillText(String(s.year), 70, 430);
    fitText(session?.name || '', 700, 54, 900);
    g.fillText(session?.name || '', 92, 530);

    g.fillStyle = '#c9f53b';
    g.beginPath();
    g.roundRect(90, 600, 900, 250, 44);
    g.fill();
    g.fillStyle = '#14120f';
    g.font = font(800, 34);
    g.fillText('MY ODOO PERSONALITY', 136, 680);
    fitText(`${s.persona.emoji} ${s.persona.title}`, 900, 86, 810);
    g.fillText(`${s.persona.emoji} ${s.persona.title}`, 136, 790);

    s.card.forEach((cell, index) => {
      const x = 92 + (index % 2) * 460;
      const y = 960 + Math.floor(index / 2) * 250;
      g.fillStyle = 'rgba(255,255,255,.72)';
      g.font = font(700, 34);
      g.fillText(cell.title.toUpperCase(), x, y);
      g.fillStyle = '#ffffff';
      fitText(format(cell), 900, 100, 420);
      g.fillText(format(cell), x, y + 110);
    });
    g.fillStyle = 'rgba(255,255,255,.85)';
    g.font = font(600, 38);
    if (s.busiestMonth !== null) g.fillText(`Busiest month: ${MONTHS[s.busiestMonth]}`, 92, 1730);
    g.font = font(500, 30);
    g.fillStyle = 'rgba(255,255,255,.6)';
    g.fillText(`${s.sound.key} · made from my year in Odoo`, 92, 1800);
    return canvas;
  }

  // ---------- player ----------
  function open() {
    if (openHost?.isConnected) return;
    const host = document.createElement('odoo-wrapped');
    const root = host.attachShadow({mode: 'open'});
    root.innerHTML = `<style>${CSS}</style>
      <div class="backdrop">
        <button class="nav" data-act="prev" aria-label="Previous slide">‹</button>
        <div class="story" role="dialog" aria-modal="true" aria-label="Wrapped for Odoo">
          <div class="stage"></div>
          <canvas class="viz" width="540" height="76"></canvas>
          <div class="bars" hidden></div>
          <div class="top"><span class="brand"><b>wrapped</b> for odoo</span><span class="tools">
            <button data-act="names"></button><button data-act="mute"></button><button data-act="close" aria-label="Close">${ICON.close}</button></span></div>
        </div>
        <button class="nav" data-act="next" aria-label="Next slide">›</button>
        <p class="hint">← → to skip · hold to pause · M to mute · H to hide names · Esc to close</p>
      </div>`;
    document.documentElement.append(host);
    openHost = host;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';

    const backdrop = root.querySelector('.backdrop');
    const story = root.querySelector('.story');
    const stage = root.querySelector('.stage');
    const bars = root.querySelector('.bars');
    const viz = root.querySelector('.viz');
    const muteButton = root.querySelector('[data-act="mute"]');
    const namesButton = root.querySelector('[data-act="names"]');
    const state = {
      year: defaultYear(), status: 'loading', error: '', stats: null, slides: [INTRO], index: 0,
      elapsed: 0, paused: false, held: false, music: null, muted: localStorage.getItem(MUTE_KEY) === '1', hideNames: localStorage.getItem(NAMES_KEY) === '1',
      last: performance.now(), frame: 0, loadToken: 0, fg: '#fff',
    };

    function renderMute() {
      muteButton.innerHTML = state.muted ? ICON.muted : ICON.sound;
      muteButton.setAttribute('aria-label', state.muted ? 'Unmute' : 'Mute');
    }

    function renderNames() {
      story.classList.toggle('masked', state.hideNames);
      namesButton.innerHTML = state.hideNames ? ICON.eyeOff : ICON.eye;
      namesButton.setAttribute('aria-label', state.hideNames ? 'Show client and project names' : 'Hide client and project names');
      namesButton.title = state.hideNames ? 'Names hidden: safe to screenshot' : 'Hide names before you screenshot';
    }

    function countUp(element) {
      for (const node of element.querySelectorAll('[data-count]')) {
        const target = Number(node.dataset.count);
        const digits = Number(node.dataset.digits || 0);
        const suffix = node.dataset.suffix || '';
        if (node.classList.contains('huge')) {
          // Fit the final number on one line: about 0.6em per character across 84cqw.
          const base = node.classList.contains('mid') ? 22 : 30;
          node.style.fontSize = `${Math.min(base, 140 / (fmt(target, digits) + suffix).length).toFixed(1)}cqw`;
        }
        if (reducedMotion) {
          node.textContent = fmt(target, digits) + suffix;
          continue;
        }
        const startAt = performance.now() + 300;
        const frame = (now) => {
          const progress = Math.min(Math.max((now - startAt) / 1700, 0), 1);
          node.textContent = fmt(target * (1 - (1 - progress) ** 4), digits) + suffix;
          if (progress < 1 && node.isConnected) requestAnimationFrame(frame);
        };
        requestAnimationFrame(frame);
      }
    }

    function show(index) {
      const slide = state.slides[index];
      const theme = THEMES[slide.theme];
      state.index = index;
      state.elapsed = 0;
      state.fg = theme.fg;
      const element = document.createElement('section');
      element.className = `slide${slide.intro ? ' intro' : ''}`;
      for (const [name, value] of Object.entries(theme)) element.style.setProperty(`--${name}`, value);
      element.innerHTML = `${decor(index)}<div class="content">${slide.html}</div>`;
      story.style.setProperty('--fg', theme.fg);
      for (const old of stage.querySelectorAll('.slide:not(.leaving)')) {
        old.classList.add('leaving');
        setTimeout(() => old.remove(), 500);
      }
      stage.append(element);
      countUp(element);
      if (slide.intro) updateIntro();
      if (slide.summary) element.querySelector('.card-img').src = drawCard(state.stats).toDataURL('image/png');
      bars.hidden = index === 0;
      bars.innerHTML = state.slides.slice(1).map((_, position) => `<i><b style="width:${position + 1 < index ? 100 : 0}%"></b></i>`).join('');
      root.querySelector('[data-act="prev"]').disabled = index <= 1;
      root.querySelector('[data-act="next"]').disabled = index === state.slides.length - 1 || (index === 0 && state.status !== 'ready');
      if (state.music) {
        state.music.setLevel(slide.level);
        if (index > 1) state.music.whoosh();
      }
    }

    function actionHtml() {
      switch (state.status) {
        case 'loading': return '<button class="play" disabled><span class="spin"></span>Crunching your year…</button>';
        case 'ready': return `<button class="play" data-act="play">${ICON.play}Press play</button>`;
        case 'empty': return `<p class="card">Nothing to rewind in ${state.year} yet. Try another year.</p>`;
        case 'loggedOut': return '<p class="card">You\'re not logged in on this tab. Log in to Odoo, then open Wrapped again.</p>';
        case 'notOdoo': return '<p class="card">This tab isn\'t an Odoo database. Open <a href="https://www.odoo.com/odoo">odoo.com</a>, then click <b>🎁 Wrapped</b> at the top.</p>';
        default: return `<p class="card">Couldn't read your year: ${esc(state.error)}</p>`;
      }
    }

    function updateIntro() {
      const element = stage.querySelector('.slide.intro:not(.leaving)');
      if (!element) return;
      const name = esc(firstName());
      const hey = (text) => (name ? `Hey ${name}, ${text}` : text[0].toUpperCase() + text.slice(1));
      const greetings = {
        loading: hey(`rewinding your ${state.year}…`),
        ready: hey(`your ${state.year} is ready.`),
        loggedOut: 'Almost there.',
        notOdoo: 'Almost there.',
      };
      element.querySelectorAll('.year-value').forEach((node) => { node.textContent = state.year; });
      element.querySelector('.greet').innerHTML = greetings[state.status] || (name ? `Hey ${name}.` : '');
      element.querySelector('.years').hidden = !session?.uid;
      element.querySelector('.scan').hidden = !session?.uid;
      renderScan(cache.get(state.year)?.scan || {});
      element.querySelector('[data-act="year-next"]').disabled = state.year >= new Date().getFullYear();
      element.querySelector('[data-act="year-prev"]').disabled = state.year <= new Date().getFullYear() - OLDEST_YEAR_BACK;
      element.querySelector('.action').innerHTML = actionHtml();
      element.querySelector('[data-act="play"]')?.focus();
      root.querySelector('[data-act="next"]').disabled = state.status !== 'ready';
    }

    function renderScan(scan) {
      for (const item of stage.querySelectorAll('.slide.intro:not(.leaving) .scan li')) {
        const source = Data.SOURCES.find((candidate) => candidate.key === item.dataset.source);
        const progress = scan[source.key];
        item.dataset.state = progress?.phase || 'checking';
        item.innerHTML = progress?.phase === 'done' ? `${source.label} <small>${fmt(progress.found)}</small>` : source.label;
      }
    }

    function loadStats(year) {
      if (!cache.has(year)) {
        const entry = {scan: {}};
        entry.stats = Data.loadYear(session, year, (key, phase, found) => {
          entry.scan[key] = {phase, found};
          if (state.year === year) renderScan(entry.scan);
        });
        entry.stats.catch(() => cache.delete(year));
        cache.set(year, entry);
      }
      return cache.get(year).stats;
    }

    async function load() {
      const token = ++state.loadToken;
      state.status = 'loading';
      updateIntro();
      try {
        if (!session?.uid) session = await Data.loadSession();
        if (session.notOdoo || session.loggedOut) {
          state.status = session.notOdoo ? 'notOdoo' : 'loggedOut';
          session = null;
        } else {
          updateIntro();
          const stats = await loadStats(state.year);
          if (token !== state.loadToken) return;
          state.stats = stats;
          state.status = stats.empty ? 'empty' : 'ready';
        }
      } catch (error) {
        if (token !== state.loadToken) return;
        state.status = 'error';
        state.error = error.message;
      }
      updateIntro();
    }

    async function play() {
      if (state.status !== 'ready') return;
      state.slides = [INTRO, ...Slides.build(state.stats, firstName())];
      if (!state.music) {
        try {
          state.music = Music.create(state.stats.sound);
          await state.music.start(state.muted);
        } catch {
          state.music = null; // no Web Audio: the story still plays, silently
        }
      }
      show(1);
    }

    const next = () => {
      if (state.index === 0) play();
      else if (state.index < state.slides.length - 1) show(state.index + 1);
    };
    const prev = () => {
      if (state.index > 1) show(state.index - 1);
      else state.elapsed = 0;
    };
    const togglePause = () => { state.paused = !state.paused; };
    const toggleMute = () => {
      state.muted = !state.muted;
      localStorage.setItem(MUTE_KEY, state.muted ? '1' : '0');
      state.music?.setMuted(state.muted);
      renderMute();
    };
    const toggleNames = () => {
      state.hideNames = !state.hideNames;
      localStorage.setItem(NAMES_KEY, state.hideNames ? '1' : '0');
      renderNames();
    };

    function download() {
      drawCard(state.stats).toBlob((blob) => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `wrapped-for-odoo-${state.stats.year}.png`;
        root.append(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 5000);
      });
    }

    function close() {
      cancelAnimationFrame(state.frame);
      window.removeEventListener('keydown', onKey, true);
      state.loadToken += 1;
      state.music?.stop();
      backdrop.classList.add('closing');
      setTimeout(() => {
        host.remove();
        document.documentElement.style.overflow = previousOverflow;
      }, 300);
    }

    function drawViz(levels) {
      const g = viz.getContext('2d');
      const {width, height} = viz;
      g.clearRect(0, 0, width, height);
      g.fillStyle = state.fg;
      g.globalAlpha = 0.3;
      const count = 48;
      const barWidth = width / count;
      for (let index = 0; index < count; index++) {
        const barHeight = Math.max(2, (levels[index + 1] / 255) * height);
        g.fillRect(index * barWidth + 1.5, height - barHeight, barWidth - 3, barHeight);
      }
    }

    function drawRadial(canvas, levels, now) {
      const g = canvas.getContext('2d');
      const size = canvas.width;
      const center = size / 2;
      const radius = size * 0.2;
      const energy = (levels[0] + levels[1] + levels[2]) / 765;
      g.clearRect(0, 0, size, size);
      g.lineCap = 'round';
      g.lineWidth = size * 0.016;
      for (let index = 0; index < 72; index++) {
        const value = levels[1 + (index % 36)] / 255;
        const angle = (index / 72) * Math.PI * 2 + now / 5000;
        const length = radius * (0.12 + value * 1.05);
        g.strokeStyle = `hsl(${(310 + index * 3) % 360} 95% ${55 + value * 20}%)`;
        g.beginPath();
        g.moveTo(center + Math.cos(angle) * radius, center + Math.sin(angle) * radius);
        g.lineTo(center + Math.cos(angle) * (radius + length), center + Math.sin(angle) * (radius + length));
        g.stroke();
      }
      g.fillStyle = THEMES.night.accent;
      g.beginPath();
      g.arc(center, center, radius * (0.78 + energy * 0.22), 0, Math.PI * 2);
      g.fill();
    }

    function loop(now) {
      const elapsed = now - state.last;
      state.last = now;
      const slide = state.slides[state.index];
      if (state.index > 0 && !state.paused && !state.held && slide.duration !== Infinity) {
        state.elapsed += elapsed;
        const fill = bars.children[state.index - 1]?.firstElementChild;
        if (fill) fill.style.width = `${Math.min(state.elapsed / slide.duration, 1) * 100}%`;
        if (state.elapsed >= slide.duration) next();
      }
      if (state.music) {
        const levels = state.music.levels();
        if (!reducedMotion) story.style.setProperty('--e', ((levels[0] + levels[1] + levels[2]) / 765).toFixed(3));
        drawViz(levels);
        const radial = stage.querySelector('.slide:not(.leaving) .radial');
        if (radial) drawRadial(radial, levels, now);
      }
      state.frame = requestAnimationFrame(loop);
    }

    function onKey(event) {
      if (state.index === 0 && (event.key === ' ' || event.key === 'Enter')) return; // let the focused button act
      const actions = {Escape: close, ArrowRight: next, ArrowLeft: prev, ' ': togglePause, m: toggleMute, M: toggleMute, h: toggleNames, H: toggleNames};
      const action = actions[event.key];
      if (!action) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      action();
    }

    root.addEventListener('click', (event) => {
      if (event.target === backdrop) return close();
      const act = event.target.closest('[data-act]')?.dataset.act;
      const actions = {
        play, next, prev, close, download,
        mute: toggleMute,
        names: toggleNames,
        replay: () => show(1),
        'year-prev': () => { state.year = Math.max(state.year - 1, new Date().getFullYear() - OLDEST_YEAR_BACK); load(); },
        'year-next': () => { state.year += 1; load(); },
      };
      actions[act]?.();
    });

    // Tap the left third to go back, the rest to go forward; hold anywhere to pause.
    let downAt = null;
    story.addEventListener('pointerdown', (event) => {
      if (state.index === 0 || event.target.closest('button, a')) return;
      downAt = performance.now();
      state.held = true;
    });
    story.addEventListener('pointerup', (event) => {
      if (downAt === null) return;
      const heldFor = performance.now() - downAt;
      downAt = null;
      state.held = false;
      if (heldFor < 250) {
        const box = story.getBoundingClientRect();
        (event.clientX - box.left < box.width / 3 ? prev : next)();
      }
    });
    story.addEventListener('pointerleave', () => {
      downAt = null;
      state.held = false;
    });
    window.addEventListener('keydown', onKey, true);

    renderMute();
    renderNames();
    show(0);
    load();
    state.frame = requestAnimationFrame(loop);
  }

  window.__odooWrapped = {open};
  open();
})();
