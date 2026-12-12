// DOM helpers, icons, floating text and confetti.
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const el = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
export const fmt = (n) => Math.round(n).toLocaleString('en');
const S = (d, x = '') => `<svg viewBox="0 0 24 24" aria-hidden="true" ${x}>${d}</svg>`;
const L = 'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';
export const I = {
  pause: S('<rect x="6" y="5" width="4" height="14" rx="1.500"/><rect x="14" y="5" width="4" height="14" rx="1.500"/>'), back: S('<path d="M15 5l-7 7 7 7"/>', L), play: S('<path d="M7 4.800v14.400a1 1 0 001.500.86l12-7.200a1 1 0 000-1.720l-12-7.200A1 1 0 007 4.800z"/>'),
  next: S('<path d="M9 5l7 7-7 7"/>', L), retry: S('<path d="M4 12a8 8 0 108-8c-2.600 0-4.900 1.200-6.400 3.100M5 3v4.500h4.500"/>', L), home: S('<path d="M4 11l8-7 8 7M6 9.500V20h12V9.500"/>', L), map: S('<path d="M4 6l5-2 6 2 5-2v14l-5 2-6-2-5 2zM9 4v14M15 6v14"/>', L),
  gear: S('<circle cx="12" cy="12" r="3.200"/><path d="M12 2.800v3M12 18.200v3M2.800 12h3M18.200 12h3M5.500 5.500l2.100 2.100M16.400 16.400l2.100 2.100M18.500 5.500l-2.100 2.100M7.600 16.400l-2.100 2.100"/>', L), cup: S('<path d="M7 4h10v5a5 5 0 01-10 0zM7 6H4c0 3 1.200 4.500 3.400 4.800M17 6h3c0 3-1.200 4.500-3.400 4.800M12 14v3M8.500 20h7M10 17h4v3h-4z"/>', L), lock: S('<rect x="5.500" y="10.500" width="13" height="9.500" rx="2.500"/><path d="M8.500 10V7.500a3.500 3.500 0 017 0V10"/>', L),
  star: S('<path d="M12 2.600l2.800 6 6.600.8-4.900 4.500 1.300 6.500L12 17.200l-5.800 3.200 1.300-6.500L2.600 9.400l6.600-.8z"/>'), hammer: S('<path d="M13.500 3.500l7 7-2.600 2.600-2-2-8.800 8.800a2.100 2.100 0 01-3-3l8.800-8.800-2-2z"/>'), prism: S('<rect x="5" y="5" width="14" height="14" rx="3.500" fill="none" stroke="currentColor" stroke-width="2.200"/><path d="M12 8.500v7M8.500 12h7" fill="none" stroke="currentColor" stroke-width="2.400" stroke-linecap="round"/>'), swap: S('<path d="M5 9h12l-3.500-3.500M19 15H7l3.500 3.500"/>', L),
  layers: S('<path d="M12 4l9 4.500-9 4.500-9-4.500zM3.500 13l8.500 4.200 8.500-4.200M3.500 17l8.500 4.200 8.500-4.200"/>', L), gems: S('<path d="M7 4h10l4 5-9 11L3 9zM3 9h18M9 9l3 11 3-11-3-5z"/>', L), ice: S('<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.800 4.500L12 6.700l2.200-2.200M9.800 19.500L12 17.300l2.200 2.200"/>', L),
  vines: S('<path d="M12 21c0-8 1-12 7-17 1 8-2 12-7 12M12 17c-1-4-3-6-7-7 0 5 3 7 7 7"/>', L), bubbles: S('<circle cx="10" cy="13.500" r="6.500"/><circle cx="18" cy="6" r="3"/><path d="M7 12a3.200 3.200 0 012.500-2.500"/>', L), holes: S('<circle cx="12" cy="12" r="3.600" fill="currentColor"/><ellipse cx="12" cy="12" rx="10" ry="4" transform="rotate(-20 12 12)"/>', L), bombs: S('<circle cx="10.500" cy="14" r="6.500"/><path d="M15 9.500l2-2M17 7.500c.5-2.500 2-3 4-2.500"/>', L),
  score: S('<path d="M5 19V11M12 19V5M19 19v-6"/>', L), combo: S('<path d="M13 2.500L5 13.500h6L10 21.500l8.500-11.500h-6z"/>'), moves: S('<path d="M8 11V5.500a1.700 1.700 0 013.400 0V11l5.200 1.200a2.500 2.500 0 011.900 2.800l-.8 5.500H10l-4.800-5.600a1.600 1.600 0 012.400-2.100z"/>', L), lines: S('<path d="M4 12h16M4 7h10M4 17h13"/>', L),
  skin: S('<path d="M12 3l8 4.500v9L12 21l-8-4.500v-9zM4 7.500l8 4.500 8-4.500M12 12v9"/>', L), day: S('<rect x="4" y="5.500" width="16" height="14.500" rx="3"/><path d="M4 10.500h16M8.500 3v4M15.500 3v4"/>', L), up: S('<path d="M6 15l6-6 6 6"/>', L), down: S('<path d="M6 9l6 6 6-6"/>', L), help: S('<path d="M9 9a3 3 0 115 2.200c-1.200 1-2 1.500-2 3M12 18v.2"/>', L), check: S('<path d="M5 12.500l4.500 4.500L19 7.500"/>', L),
};
export function popup(text, x, y, cls = '', dur = 1.1) {
  const p = el(`<div class="pop ${cls}"><span></span></div>`); p.firstChild.textContent = text; $('#pops').append(p);
  const w = p.offsetWidth / 2 + 10; p.style.left = Math.max(w, Math.min(innerWidth - w, x)) + 'px'; p.style.top = Math.max(90, y) + 'px'; p.style.setProperty('--d', dur + 's'); setTimeout(() => p.remove(), dur * 1000 + 50);
}
let bannerT; export function banner(text, sub = '', cls = '', dur = 1.5) {
  $('.banner')?.remove(); const b = el(`<div class="banner ${cls}"><b></b><i></i></div>`); b.children[0].textContent = text; b.children[1].textContent = sub; b.style.setProperty('--d', dur + 's'); $('#pops').append(b); clearTimeout(bannerT); bannerT = setTimeout(() => b.remove(), dur * 1000 + 60);
}
const toasts = []; let tBusy = false;
export function toast(icon, title, sub) { toasts.push([icon, title, sub]); if (!tBusy) nextToast(); }
function nextToast() { const t = toasts.shift(); if (!t) { tBusy = false; return; } tBusy = true; const n = el(`<div class="toast"><em>${I[t[0]] || ''}</em><div><b></b><i></i></div></div>`); $('b', n).textContent = t[1]; $('i', n).textContent = t[2]; document.body.append(n); setTimeout(() => n.remove(), 2900); setTimeout(nextToast, 3000); }

const C = { parts: [], run: false };
export function confetti(n = 160, colors = ['#4db8ff', '#ffb52a', '#27d3a2', '#ffffff', '#ff7a2e', '#2f6bff']) {
  const c = $('#confetti'), g = c.getContext('2d'); c.width = innerWidth; c.height = innerHeight;
  for (let i = 0; i < n; i++) { const L = i % 2, a = (L ? -2.2 : -0.94) + (Math.random() - 0.5) * 0.7, v = 11 + Math.random() * 15 * Math.min(1.3, innerHeight / 800); C.parts.push({ x: L ? innerWidth + 10 : -10, y: innerHeight * 0.72, vx: Math.cos(a) * v * (innerWidth < 600 ? 0.5 : 1), vy: Math.sin(a) * v, w: 6 + Math.random() * 7, h: 8 + Math.random() * 10, r: Math.random() * 6, vr: (Math.random() - 0.5) * 0.3, c: colors[i % colors.length], t: 0, p: Math.random() * 6 }); }
  if (C.run) return; C.run = true; let last = performance.now();
  const f = (now) => { const k = Math.min(3, (now - last) / 16.7); last = now; g.clearRect(0, 0, c.width, c.height); C.parts = C.parts.filter((p) => p.y < c.height + 30 && p.t < 400); for (const p of C.parts) { p.t += k; p.vy += 0.34 * k; p.vx *= 0.985 ** k; p.vy *= 0.982 ** k; p.x += (p.vx + Math.sin(p.t * 0.08 + p.p) * 1.1) * k; p.y += p.vy * k; p.r += p.vr * k; g.save(); g.translate(p.x, p.y); g.rotate(p.r); g.scale(1, Math.cos(p.t * 0.16 + p.p)); g.fillStyle = p.c; g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); g.restore(); } if (C.parts.length) requestAnimationFrame(f); else { C.run = false; g.clearRect(0, 0, c.width, c.height); } }; requestAnimationFrame(f);
}
export function countUp(node, from, to, dur = 900, tick) { const t0 = performance.now(); const f = (n) => { const k = Math.min(1, (n - t0) / dur), e = 1 - (1 - k) ** 3; node.textContent = fmt(from + (to - from) * e); tick?.(k); if (k < 1 && node.isConnected) requestAnimationFrame(f); }; requestAnimationFrame(f); }
