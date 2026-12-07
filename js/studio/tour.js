// The first-visit tour: one offer, a handful of camera stops, and a way out on every one.
// Words are the site's own; numbers are read from the same figures the wall screens use.
const KEY = 'studio.tour', HOLD = 7;

export function makeTour({ flyTo, camera, look, enter, wide, onStop, reduce, stops }) {
  const el = (t, a = {}, ...kids) => { const e = document.createElement(t); for (const k in a) k === 'on' ? e.addEventListener('click', a[k]) : e.setAttribute(k, a[k]); e.append(...kids); return e; };
  const remember = () => { try { localStorage.setItem(KEY, '1'); } catch { /* storage blocked */ } };
  let at = -1, timers = [], card = null, offerEl = null;
  const later = (fn, s) => timers.push(setTimeout(fn, s * 1000));
  const clear = () => { timers.forEach(clearTimeout); timers = []; };
  document.head.append(el('style', {}, `
  .tr-card,.tr-offer{position:fixed;z-index:60;left:clamp(14px,4vw,56px);bottom:calc(clamp(14px,5vh,56px) + env(safe-area-inset-bottom));width:min(430px,calc(100vw - 28px));padding:18px 20px;
    font-family:Archivo,"Arial Narrow",sans-serif;color:#eefcff;background:#031420f2;border:1px solid #5ff2ff;box-shadow:0 0 28px #5ff2ff55;animation:trin .45s ease-out}
  @keyframes trin{from{opacity:0;transform:translateY(16px)}}
  .tr-card small,.tr-offer small{font:700 10px "JetBrains Mono",monospace;letter-spacing:.2em;color:#5ff2ff;text-transform:uppercase}
  .tr-card h3,.tr-offer h3{margin:7px 0 6px;font-size:28px;font-stretch:72%;font-weight:900;line-height:1.05;text-transform:uppercase}
  .tr-card p,.tr-offer p{margin:0 0 14px;font-size:15px;line-height:1.45}
  .tr-row{display:flex;gap:8px;flex-wrap:wrap}
  .tr-row button,.tr-row a{display:flex;align-items:center;justify-content:center;min-height:46px;padding:0 18px;font:900 italic 15px Archivo,sans-serif;text-transform:uppercase;color:#eefcff;background:none;border:1px solid #5ff2ff88;text-decoration:none;cursor:pointer}
  .tr-row .hot{background:#5ff2ff;color:#02121c;border-color:#5ff2ff}
  .tr-bar{position:absolute;left:0;top:-1px;height:3px;background:#ff3d9a;width:0}
  .tr-bar.run{width:100%;transition:width ${HOLD}s linear}
  body.touring #cf .cf-panel,body.touring #cf .cf-tabs,body.touring #cf .cf-quick,body.touring #cf .cf-dof,body.touring .hint,body.touring .tip,body.touring #slate{display:none!important}
  body.touring #cf .cf-tag{opacity:0}
  body.warping .tr-card,body.warping .tr-offer{display:none}
  @media (max-width:760px){.tr-card,.tr-offer{left:14px;bottom:calc(14px + env(safe-area-inset-bottom));padding:15px 16px}.tr-card h3,.tr-offer h3{font-size:23px}.tr-card p,.tr-offer p{font-size:14px}}`));

  const withdraw = () => { offerEl?.remove(); offerEl = null; };
  function end(how) {
    if (at < 0) return;
    clear(); at = -1; card?.remove(); card = null; document.body.classList.remove('touring');
    if (how === 'out') wide();
    if (how === 'menu') onStop(0);
  }
  function stop(i) {
    clear(); at = i;
    const s = stops[i], last = i === stops.length - 1;
    s.go();
    // arrive, then keep creeping in so the frame never sits still
    if (!reduce) later(() => flyTo(camera.position.clone().lerp(look, .09), look.clone(), HOLD - 1), 1.55);
    const bar = el('i', { class: 'tr-bar' });
    const next = el('button', { type: 'button', class: 'hot', on: () => stop(i + 1) }, 'Next');
    const row = last
      ? [el('a', { href: '/book', class: 'hot' }, 'Book a call'), el('a', { href: '/cv' }, 'Résumé'), el('button', { type: 'button', on: () => end('menu') }, 'Keep exploring')]
      : [next, ...(i ? [el('button', { type: 'button', on: () => stop(i - 1) }, 'Back')] : []), el('button', { type: 'button', on: () => end('out') }, 'Exit tour')];
    const fresh = el('div', { class: 'tr-card', role: 'dialog', 'aria-label': 'Tour' }, bar, el('small', {}, `Tour ${i + 1} / ${stops.length}`), el('h3', {}, s.title), el('p', {}, s.text()), el('div', { class: 'tr-row' }, ...row));
    card ? card.replaceWith(fresh) : document.body.append(fresh); card = fresh;
    if (!last && !reduce) { requestAnimationFrame(() => requestAnimationFrame(() => bar.classList.add('run'))); later(() => stop(i + 1), HOLD); }
    // a touch on the card holds the stop for as long as they want to read
    card.addEventListener('pointerdown', () => { clear(); bar.classList.remove('run'); });
  }
  const start = () => { remember(); withdraw(); end(); enter(); document.body.classList.add('touring'); stop(0); };
  function offer() {
    let seen = null;
    try { seen = localStorage.getItem(KEY); } catch { /* treat as new */ }
    if (seen || /[?&](warp|notour)\b/.test(location.search) || location.hash) return;
    offerEl = el('div', { class: 'tr-offer', role: 'dialog', 'aria-label': 'Take the tour' }, el('small', {}, 'First time on set'), el('h3', {}, 'Hiring? Take the one minute tour'),
      el('p', {}, 'The work, the crew of agents and how to reach James. Leave whenever you like.'),
      el('div', { class: 'tr-row' }, el('button', { type: 'button', class: 'hot', on: start }, 'Start tour'), el('button', { type: 'button', on: () => { remember(); withdraw(); } }, 'Look around myself')));
    document.body.append(offerEl);
  }
  return { start, offer, withdraw, end, get on() { return at >= 0; } };
}
