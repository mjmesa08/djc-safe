/* ======================================================================
   DJC SAFE — web app (GitHub Pages) → Apps Script JSON API
   ====================================================================== */
const CFG = window.SG_CONFIG || {};
const HUMAN_VER = '3.3.6';
const HUMAN_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/human@' + HUMAN_VER + '/dist/human.js';
const MODEL_URL = 'https://cdn.jsdelivr.net/npm/@vladmandic/human@' + HUMAN_VER + '/models/';
const LOGO = 'assets/logo.png';
const DOMAINS = CFG.DOMAINS || [CFG.DOMAIN || 'deped.gov.ph'];

const S = { boot: null, me: null, sess: null, view: '', opts: null, students: null, report: null, reportParams: null, reportPreset: 'day', pending: 0 };
const $ = (sel, el) => (el || document).querySelector(sel);
const $$ = (sel, el) => [...(el || document).querySelectorAll(sel)];
const esc = v => String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { } }
};

/* ---------------------------- icons ---------------------------- */
const IP = {
  scan: '<path d="M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2"/><path d="M8 14s1.5 2 4 2 4-2 4-2M9 9h.01M15 9h.01"/>',
  chart: '<path d="M3 3v18h18M7 16v-5M12 16V8M17 16v-3"/>',
  grad: '<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  chevL: '<path d="m15 18-6-6 6-6"/>', chevD: '<path d="m6 9 6 6 6-6"/>', chevUD: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8M21 3v5h-5M21 12a9 9 0 0 1-15 6.7L3 16M3 21v-5h5"/>',
  play: '<path d="M7 4v16l13-8z"/>', stop: '<rect x="6" y="6" width="12" height="12" rx="2"/>',
  max: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
  video: '<path d="m22 8-6 4 6 4V8Z"/><rect x="2" y="6" width="14" height="12" rx="2"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  alert: '<circle cx="12" cy="8" r="4"/><path d="M4 21v-1a6 6 0 0 1 9-5.2M17 14v4M17 21h.01"/>',
  cal: '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18M9 16l2 2 4-4"/>',
  monitor: '<rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>',
  flip: '<path d="M12 3v18M8 7 3 12l5 5M16 7l5 5-5 5"/>'
};
const ic = (n, cls) => '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24">' + IP[n] + '</svg>';

/* ---------------------------- api ---------------------------- */
async function api(fn, ...args) {
  if (!CFG.API_URL || CFG.API_URL.indexOf('PASTE') === 0) throw new Error('API_URL is not set in config.js');
  const body = fn === 'login' ? { fn, idToken: args[0] } : { fn, args, session: S.sess && S.sess.session };
  let res;
  try {
    res = await fetch(CFG.API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(body), redirect: 'follow' });
  } catch (e) { throw new Error('Cannot reach the server. Check the internet connection.'); }
  let j;
  try { j = await res.json(); } catch (e) { throw new Error('Server error (' + res.status + '). Check the Apps Script deployment access is "Anyone".'); }
  if (!j.ok) {
    if (j.error === 'SESSION_EXPIRED') { sessionExpired(); throw new Error('Session expired. Please sign in again.'); }
    throw new Error(j.error);
  }
  return j.data;
}

let toastT;
function toast(msg, err) {
  const t = $('#toast'); t.textContent = msg; t.className = 'toast' + (err ? ' err' : '');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.add('hidden'), 3800);
}
function fail(e) { console.error(e); toast(e.message || String(e), true); }
function modal(html) { $('#modalRoot').innerHTML = '<div class="modal"><div class="box glass">' + html + '</div></div>'; return $('#modalRoot .box'); }
function closeModal() { $('#modalRoot').innerHTML = ''; }
function t12(hms) {
  if (!hms) return '';
  const p = hms.split(':').map(Number); const h = p[0] % 12 || 12;
  return h + ':' + String(p[1]).padStart(2, '0') + ' ' + (p[0] < 12 ? 'AM' : 'PM');
}
function longDate(ymd) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' });
}
function badge(st) {
  const map = { 'On Time': 'b-ok', 'Late': 'b-late', 'Absent': 'b-bad', 'Early Out': 'b-late', 'Out': 'b-info',
    'No Time In': 'b-bad', 'No Class': 'b-mute', 'Unrecognized': 'b-bad', 'Visitor': 'b-info', 'Resolved': 'b-ok', 'Student – not enrolled': 'b-late', 'Staff': 'b-info', 'Approved': 'b-ok', 'Pending': 'b-late', 'Declined': 'b-bad', 'Disabled': 'b-mute' };
  return st ? '<span class="badge ' + (map[st] || 'b-mute') + '">' + esc(st) + '</span>' : '';
}
const initials = n => (n || '?').split(/[ ,.@]+/).filter(Boolean).slice(0, 2).map(x => x[0].toUpperCase()).join('');

/* ============================ LOGIN ============================ */
window.addEventListener('load', async () => {
  if (store.get('sg_light', false)) document.body.classList.add('light');
  if (store.get('sg_collapsed', false)) document.body.classList.add('collapsed');
  S.sess = store.get('sg_sess', null);
  if (S.sess && S.sess.expires > Date.now() + 60000) {
    loginState('busy', 'Welcome back…');
    try { S.boot = await api('getBoot'); S.me = S.boot.me; return afterLogin(); }
    catch (e) { S.sess = null; store.del('sg_sess'); }
  }
  loginState('signin');
});

function loginState(st, msg) {
  const f = $('#lgForm'), card = $('#lgCard');
  card.classList.toggle('swap', st === 'request');
  const head = '';
  const note = '<div class="note">' + ic('shield') + ' Only ' + DOMAINS.map(d => '@' + d).join(' or ') + ' accounts approved by the system owner can enter.</div>';
  const err = msg && st !== 'busy' && st !== 'enter' ? '<div class="lg-err">' + esc(msg) + '</div>' : '';
  if (st === 'signin') {
    f.innerHTML = head + '<h2>Welcome back</h2><div class="sub">Sign in with your DepEd Google account to continue.</div><div class="gbtn-wrap" id="gbtn"><div class="spin" style="margin:0"></div></div>' + err + note;
    renderGoogleButton();
  } else if (st === 'busy' || st === 'enter') {
    f.innerHTML = head + '<div style="margin:auto 0;text-align:center"><div class="spin"></div><h2>' + (st === 'enter' ? 'You are in' : esc(msg || 'Signing in…')) + '</h2>' +
      (st === 'enter' ? '<div class="sub">Opening ' + esc(S.boot.appName) + '…</div>' : '') + '</div>' + note;
  } else if (st === 'request') {
    f.innerHTML = head + '<h2>Join us</h2><div class="sub">Signed in as <b>' + esc(S.me.email) + '</b>. Request access and the system owner will approve or decline it.</div>' +
      '<div class="field"><label>Full name</label><input id="rqName" value="' + esc(S.sess.name || '') + '" placeholder="Juan Dela Cruz"></div>' +
      '<div class="field"><label>Position / designation</label><input id="rqPos" placeholder="Teacher II, Guard, Adviser…"></div>' +
      '<button class="lg-dark-btn" id="rqBtn">Request access</button>' + err +
      '<div class="note" style="margin-top:14px"><a href="#" id="lgOut" style="color:#4f8a1b;font-weight:700">Use another account</a></div>';
    $('#lgHeadline').innerHTML = 'Start your<br>journey.';
    $('#rqBtn').onclick = async () => {
      $('#rqBtn').disabled = true;
      try { S.me = await api('requestAccess', $('#rqName').value, $('#rqPos').value); $('#lgHeadline').innerHTML = 'Every Josefian,<br>on time.'; loginState('pending'); }
      catch (e) { loginState('request', e.message); }
    };
    $('#lgOut').onclick = e => { e.preventDefault(); signOut(); };
  } else if (st === 'pending' || st === 'denied') {
    const pend = st === 'pending';
    f.innerHTML = head + '<div style="margin:auto 0"><span class="badge ' + (pend ? 'b-late' : 'b-bad') + '" style="background:' + (pend ? '#fff1d9;color:#a86400' : '#fde4e1;color:#b2352a') + '">' + (pend ? 'Pending approval' : esc(S.me.status)) + '</span>' +
      '<h2>' + (pend ? 'Request sent' : 'No access') + '</h2><div class="sub">' + (pend ? 'The system owner was notified. You will get an email once approved.' : 'Your access was ' + esc(String(S.me.status).toLowerCase()) + '. Please contact the system owner.') + '</div>' +
      (pend ? '<button class="lg-dark-btn" id="lgCheck">Check again</button>' : '') + '</div>' +
      '<div class="note"><a href="#" id="lgOut" style="color:#4f8a1b;font-weight:700">Sign out</a></div>';
    if ($('#lgCheck')) $('#lgCheck').onclick = async () => { try { S.boot = await api('getBoot'); S.me = S.boot.me; afterLogin(); } catch (e) { fail(e); } };
    $('#lgOut').onclick = e => { e.preventDefault(); signOut(); };
  }
}

async function renderGoogleButton() {
  if (!CFG.CLIENT_ID || CFG.CLIENT_ID.indexOf('PASTE') === 0) { $('#gbtn').innerHTML = '<div class="lg-err">CLIENT_ID is not set in config.js</div>'; return; }
  for (let i = 0; i < 100 && !(window.google && google.accounts && google.accounts.id); i++) await sleep(100);
  if (!(window.google && google.accounts && google.accounts.id)) { $('#gbtn').innerHTML = '<div class="lg-err">Google Sign-In failed to load. Check the internet connection.</div>'; return; }
  google.accounts.id.initialize({ client_id: CFG.CLIENT_ID, callback: r => loginWith(r.credential), auto_select: true, ux_mode: 'popup', use_fedcm_for_prompt: true });
  const el = $('#gbtn'); if (!el) return; el.innerHTML = '';
  google.accounts.id.renderButton(el, { theme: 'filled_black', size: 'large', shape: 'pill', text: 'signin_with', logo_alignment: 'left', width: 290 });
}

async function loginWith(idToken) {
  loginState('busy', 'Signing in…');
  try {
    const r = await api('login', idToken);
    S.sess = { session: r.session, email: r.email, name: r.name, picture: r.picture, expires: r.expires };
    store.set('sg_sess', S.sess);
    S.boot = r.boot; S.me = r.boot.me;
    afterLogin();
  } catch (e) { loginState('signin', e.message); }
}

function afterLogin() {
  const st = S.me.status;
  if (st === 'Approved') {
    $('#login').classList.remove('hidden');
    loginState('enter');
    setTimeout(startApp, 900);
  } else if (st === 'New') loginState('request');
  else if (st === 'Pending') loginState('pending');
  else loginState('denied');
}

function signOut() {
  stopGate();
  store.del('sg_sess'); S.sess = null;
  try { google.accounts.id.disableAutoSelect(); } catch (e) { }
  location.reload();
}
function sessionExpired() { store.del('sg_sess'); S.sess = null; stopGate(); $('#side').classList.add('hidden'); $('#main').classList.add('hidden'); $('#login').classList.remove('hidden'); loginState('signin', 'Your session expired. Please sign in again.'); }

/* ============================ SHELL / SIDEBAR ============================ */
const NAV = [
  { sec: 'MAIN' },
  { id: 'gate', label: 'Gate Scanner', icon: 'scan', roles: ['Owner', 'Admin', 'Guard', 'Officer'], dot: true },
  { id: 'unknown', label: 'Face Database', icon: 'alert', roles: ['Owner', 'Admin'], badge: 'unk' },
  { id: 'reports', label: 'Reports', icon: 'chart', roles: ['Owner', 'Admin', 'Viewer', 'Adviser'],
    sub: [['day', 'Daily', '#c4f04d'], ['week', 'Weekly', '#6cb6ff'], ['month', 'Monthly', '#ffb547'], ['custom', 'Custom range', '#d38cff']] },
  { sec: 'MANAGE', roles: ['Owner', 'Admin', 'Adviser'] },
  { id: 'students', label: 'Students & Faces', icon: 'grad', roles: ['Owner', 'Admin', 'Adviser'] },
  { id: 'officers', label: 'Officer of the Day', icon: 'cal', roles: ['Owner'] },
  { id: 'users', label: 'Users', icon: 'users', roles: ['Owner'], badge: 'pending' },
  { id: 'settings', label: 'Settings', icon: 'sliders', roles: ['Owner'] }
];

function startApp() {
  $('#login').classList.add('hidden');
  $('#side').classList.remove('hidden'); $('#main').classList.remove('hidden');
  renderSide();
  const first = NAV.find(n => n.id && n.roles.includes(S.me.role));
  go(first ? first.id : 'reports');
  if (S.me.role === 'Owner') api('getUsers').then(u => { S.pending = u.filter(x => x.Status === 'Pending').length; renderSide(); }).catch(() => { });
}

function renderSide() {
  const role = S.me.role;
  const name = (S.sess && S.sess.name) || S.me.name || S.me.email;
  const pic = S.sess && S.sess.picture;
  let html = `<div class="sb-head"><img src="${LOGO}" alt=""><div class="sb-title"><b>${esc(S.boot.appName)}</b><small>LPCNSHS – DJC</small></div>
    <button class="sb-toggle" id="sbToggle" data-tip="Expand">${ic('chevL')}</button></div>
    <label class="sb-search" data-tip="Search">${ic('search')}<input id="sbQ" placeholder="Search tools"><kbd>⌘K</kbd></label><div class="sb-scroll" id="sbNav">`;
  NAV.forEach(n => {
    if (n.sec) { if (!n.roles || n.roles.includes(role)) html += `<div class="sb-label">${n.sec}</div>`; return; }
    if (!n.roles.includes(role)) return;
    const extra = n.badge === 'pending' && S.pending ? `<span class="bdg hot">${S.pending}</span>` : n.badge === 'unk' && S.unkToday ? `<span class="bdg hot">${S.unkToday}</span>` : n.dot ? '<span class="dot"></span>' : n.sub ? ic('chevD', 'chev') : '';
    html += `<div class="sb-item ${S.view === n.id ? 'on' : ''} ${n.sub && S.subOpen ? 'open' : ''}" data-v="${n.id}" data-tip="${esc(n.label)}" data-label="${esc(n.label.toLowerCase())}">${ic(n.icon)}<span>${esc(n.label)}</span>${extra}</div>`;
    if (n.sub) html += `<div class="sb-sub ${S.subOpen ? 'open' : ''}">${n.sub.map(([k, l, c]) => `<div class="sb-item" style="--c:${c}" data-v="reports" data-preset="${k}" data-label="${esc(l.toLowerCase())} report"><span>${l}</span></div>`).join('')}</div>`;
  });
  html += `</div><div class="sb-foot">
    <div class="sb-item" id="sbNight" data-tip="Night mode">${ic('moon')}<span>Night mode</span><div class="switch ${document.body.classList.contains('light') ? '' : 'on'}"></div></div>
    <div class="sb-user" id="sbUser" data-tip="${esc(S.me.email)}">
      <div class="avatar-wrap"><div class="avatar">${pic ? `<img src="${esc(pic)}" referrerpolicy="no-referrer" alt="">` : esc(initials(name))}</div></div>
      <div class="who"><b>${esc(name)}</b><small>${esc(role)} · ${esc(S.me.email.split('@')[0])}</small></div>
      <span style="margin-left:auto" class="who">${ic('chevUD')}</span>
    </div></div>`;
  const side = $('#side'); side.innerHTML = html;

  $('#sbToggle').onclick = () => { document.body.classList.toggle('collapsed'); store.set('sg_collapsed', document.body.classList.contains('collapsed')); hideTip(); };
  $('#sbNav').onclick = e => {
    const it = e.target.closest('.sb-item'); if (!it) return;
    const n = NAV.find(x => x.id === it.dataset.v);
    if (it.dataset.preset) { S.reportPreset = it.dataset.preset; go('reports'); return; }
    if (n && n.sub && !document.body.classList.contains('collapsed') && S.view === 'reports') { S.subOpen = !S.subOpen; renderSide(); return; }
    if (n && n.sub) S.subOpen = true;
    go(it.dataset.v);
  };
  $('#sbQ').oninput = e => {
    const q = e.target.value.trim().toLowerCase();
    $$('#sbNav .sb-item').forEach(it => it.style.display = !q || it.dataset.label.includes(q) ? '' : 'none');
    $$('#sbNav .sb-sub').forEach(s => s.classList.toggle('open', !!q || !!S.subOpen));
    $$('#sbNav .sb-label').forEach(l => l.style.display = q ? 'none' : '');
  };
  $('#sbQ').onkeydown = e => { if (e.key === 'Enter') { const it = $$('#sbNav .sb-item').find(x => x.style.display !== 'none'); if (it) it.click(); } };
  $('#sbNight').onclick = () => { document.body.classList.toggle('light'); store.set('sg_light', document.body.classList.contains('light')); renderSide(); };
  $('#sbUser').onclick = e => {
    e.stopPropagation();
    const ex = $('#sbMenu'); if (ex) { ex.remove(); return; }
    side.insertAdjacentHTML('beforeend', `<div class="menu glass" id="sbMenu"><div class="help" style="padding:6px 8px">${esc(S.me.email)}</div><div class="sb-item" id="sbOut">${ic('logout')}<span>Sign out</span></div></div>`);
    $('#sbOut').onclick = signOut;
  };
  document.onclick = () => { const m = $('#sbMenu'); if (m) m.remove(); };
  side.onmouseover = e => {
    const it = e.target.closest('[data-tip]');
    if (!it || !document.body.classList.contains('collapsed')) return hideTip();
    const r = it.getBoundingClientRect(), t = $('#tip');
    t.textContent = it.dataset.tip; t.classList.remove('hidden');
    t.style.left = (r.right + 12) + 'px'; t.style.top = (r.top + r.height / 2 - 14) + 'px';
  };
  side.onmouseleave = hideTip;
}
function hideTip() { $('#tip').classList.add('hidden'); }
document.addEventListener('keydown', e => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); document.body.classList.remove('collapsed'); const q = $('#sbQ'); if (q) q.focus(); } });

function go(v) {
  if (S.view === 'gate' && v !== 'gate') stopGate();
  S.view = v;
  $('#main').onclick = null;
  renderSide();
  ({ gate: viewGate, students: viewStudents, reports: viewReports, users: viewUsers, settings: viewSettings, officers: viewOfficers, unknown: viewUnknown })[v]();
}
function pageHead(title, sub, right) {
  return `<div class="page-head"><div><h1>${title}</h1><div class="sub">${sub || ''}</div></div><div class="sp"></div>${right || ''}</div>`;
}

/* ============================ FACE ENGINE ============================ */
let human = null, humanLoading = null;
function loadScript(src) {
  return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('Failed to load ' + src)); document.head.appendChild(s); });
}
async function getHuman() {
  if (human) return human;
  if (humanLoading) return humanLoading;
  humanLoading = (async () => {
    await loadScript(HUMAN_URL);
    const H = window.Human.Human || window.Human.default;
    const h = new H({
      modelBasePath: MODEL_URL, backend: 'webgl', debug: false, cacheSensitivity: 0,
      filter: { enabled: true, equalization: true, flip: false },
      face: {
        enabled: true,
        detector: { rotation: false, maxDetected: 2, minConfidence: 0.5, return: false },
        mesh: { enabled: true }, iris: { enabled: false }, attention: { enabled: false },
        description: { enabled: false }, emotion: { enabled: false },
        antispoof: { enabled: true }, liveness: { enabled: false }
      },
      body: { enabled: false }, hand: { enabled: false }, object: { enabled: false },
      gesture: { enabled: false }, segmentation: { enabled: false }
    });
    // never wait forever: the warm-up is optional, and a stuck load can be started again
    await Promise.race([h.load(), sleep(40000).then(() => { throw new Error('The face engine did not finish loading. Refresh the page (Ctrl+Shift+R), then press Start again.'); })]);
    await Promise.race([h.warmup().catch(() => null), sleep(6000)]);
    human = h; return h;
  })();
  try { return await humanLoading; } catch (e) { humanLoading = null; throw e; }
}

function localToday() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
const modelProgress = p => { const el = $('#modelP') || $('#eSay'); if (el) el.textContent = 'Downloading the face model… ' + p + '% (only once on this computer)'; };
function encEmb(arr) {
  let mx = 0; for (const v of arr) mx = Math.max(mx, Math.abs(v));
  const s = (mx || 1) / 127, b = new Int8Array(arr.length);
  for (let i = 0; i < arr.length; i++) b[i] = Math.round(arr[i] / s);
  let bin = ''; const u = new Uint8Array(b.buffer); for (let i = 0; i < u.length; i++) bin += String.fromCharCode(u[i]);
  return { e: btoa(bin), s: s };
}
function decEmb(e, s) {
  const bin = atob(e), out = new Array(bin.length);
  for (let i = 0; i < bin.length; i++) { let v = bin.charCodeAt(i); if (v > 127) v -= 256; out[i] = v * s; }
  return FACE.norm(out);
}
let DB = null;
async function loadDB() {
  const d = await api('getScannerData');
  if (d.model !== FACE.MODEL) throw new Error('The server is an old version. Paste the new Code.gs in Apps Script, then Deploy → New version.');
  const by = {};
  d.faces.forEach(f => (by[f.l] = by[f.l] || []).push(decEmb(f.e, f.s)));
  DB = { students: d.students, cfg: d.config, schedule: d.schedule, today: d.today, lrns: Object.keys(by), count: d.faces.length,
    done: d.done, people: d.people.map(p => ({ id: p.id, n: p.n, st: p.st, v: p.v, e: decEmb(p.e, p.s) })) };
  DB.sets = DB.lrns.map(l => by[l]);
  DB.lrn = DB.lrns; DB.emb = d.faces; // counts for info line
  return DB;
}

/**
 * Compares a face with every enrolled student. A student's score is the average of
 * the 2 best-matching enrolled poses, so one lucky sample cannot cause a false match.
 * Returns { lrn, sim, second, margin } or null.
 */
function identify(emb, exclude) {
  if (!DB || !DB.lrns || !DB.lrns.length || !emb || !emb.length) return null;
  let best = null, second = null;
  for (let i = 0; i < DB.lrns.length; i++) {
    const l = DB.lrns[i]; if (l === exclude) continue;
    const sims = DB.sets[i].map(x => FACE.sim(emb, x)).sort((a, b) => b - a);
    const sc = sims.length >= 2 ? (sims[0] + sims[1]) / 2 : sims[0];
    const o = { lrn: l, sim: sc };
    if (!best || sc > best.sim) { second = best; best = o; } else if (!second || sc > second.sim) second = o;
  }
  if (!best) return null;
  best.second = second ? second.sim : 0;
  best.margin = best.sim - best.second;
  return best;
}
/** A match must pass the threshold AND be clearly better than the next student. */
function isMatch(m) {
  return !!m && m.sim >= DB.cfg.matchThreshold && m.margin >= (DB.cfg.matchMargin || 0.05);
}

/* ============================ CAMERAS ============================ */
const CAM = { list: [], granted: false, active: null };

function camSupported() { return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia); }

/** Lists every video input on this computer. Labels appear only after camera permission is granted. */
async function listCameras() {
  if (!camSupported()) return [];
  const devs = (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput');
  CAM.granted = devs.some(d => d.label);
  CAM.list = devs.map((d, i) => ({ id: d.deviceId, label: d.label || 'Camera ' + (i + 1) }));
  return CAM.list;
}
/** Asks the browser for permission once, so names of all cameras become visible. */
async function askCameraPermission() {
  const s = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  s.getTracks().forEach(t => t.stop());
  return listCameras();
}
function camError(e) {
  const n = e && e.name;
  if (!camSupported()) return { t: 'Camera not supported here', d: 'Open the site using https:// in Chrome or Edge.' };
  if (n === 'NotAllowedError' || n === 'SecurityError') return { t: 'Camera is blocked', d: 'Click the camera/lock icon at the left of the address bar → Camera → Allow, then press Start again. On Windows, also check Settings → Privacy & security → Camera.' };
  if (n === 'NotFoundError' || n === 'OverconstrainedError') return { t: 'No camera found', d: 'Plug in the USB camera, then press the refresh button beside the camera list.' };
  if (n === 'NotReadableError' || n === 'AbortError') return { t: 'Camera is busy', d: 'Another app (Zoom, Meet, Camera app, another browser tab) is using it. Close that app and try again.' };
  return { t: 'Camera error', d: (e && e.message) || String(e) };
}
async function openCamera(video, deviceId) {
  const base = { width: { ideal: 1280 }, height: { ideal: 720 } };
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: deviceId ? Object.assign({ deviceId: { exact: deviceId } }, base) : base });
  } catch (e) {
    if (e.name === 'OverconstrainedError' || (deviceId && e.name === 'NotFoundError')) stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    else throw e;
  }
  video.srcObject = stream;
  await new Promise(r => { if (video.readyState >= 1) r(); else video.onloadedmetadata = r; });
  await video.play();
  const tr = stream.getVideoTracks()[0], st = tr.getSettings ? tr.getSettings() : {};
  CAM.active = { label: tr.label, id: st.deviceId, w: video.videoWidth, h: video.videoHeight };
  if (st.deviceId) store.set('sg_cam', st.deviceId);
  listCameras();
  return stream;
}
function stopStream(stream) { if (stream) stream.getTracks().forEach(t => t.stop()); }
if (camSupported()) navigator.mediaDevices.addEventListener('devicechange', () => { if (S.view === 'gate') fillCamSelect(); });

let audioCtx;
function beep(kind) {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const seq = kind === 'late' ? [[880, .12], [0, .06], [880, .12]] : kind === 'dup' ? [[330, .15]] : kind === 'err' ? [[220, .3]] : [[1046, .14]];
    let t = audioCtx.currentTime;
    seq.forEach(([f, d]) => {
      if (f) { const o = audioCtx.createOscillator(), g = audioCtx.createGain(); o.frequency.value = f; o.connect(g); g.connect(audioCtx.destination);
        g.gain.setValueAtTime(.2, t); g.gain.exponentialRampToValueAtTime(.001, t + d); o.start(t); o.stop(t + d); }
      t += d;
    });
  } catch (e) { }
}

/* box + label (canvas not mirrored; video may be) */
function drawFace(ctx, W, box, color, lines, mirror) {
  const [bx, by, bw, bh] = box; const x = mirror ? W - bx - bw : bx, y = by;
  const L = Math.max(16, bw * 0.22), r = Math.max(10, bw * 0.08);
  ctx.lineWidth = Math.max(2, W / 420); ctx.strokeStyle = color; ctx.globalAlpha = .55;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, bw, bh, r) : ctx.rect(x, y, bw, bh); ctx.stroke(); ctx.globalAlpha = 1;
  ctx.lineWidth = Math.max(4, W / 200); ctx.lineCap = 'round';
  [[x, y, 1, 1], [x + bw, y, -1, 1], [x, y + bh, 1, -1], [x + bw, y + bh, -1, -1]].forEach(([cx, cy, dx, dy]) => {
    ctx.beginPath(); ctx.moveTo(cx + dx * L, cy); ctx.lineTo(cx, cy); ctx.lineTo(cx, cy + dy * L); ctx.stroke();
  });
  lines = (lines || []).filter(Boolean);
  if (!lines.length) return;
  const fs = Math.max(14, Math.round(W / 52)), fsS = Math.round(fs * .78);
  const fnt = i => (i ? '600 ' + fsS : '800 ' + fs) + 'px "Plus Jakarta Sans",sans-serif';
  const lh = i => (i ? fsS : fs) * 1.32, pad = fs * 0.55;
  let w = bw; lines.forEach((l, i) => { ctx.font = fnt(i); w = Math.max(w, ctx.measureText(l).width + pad * 2); });
  const h = lines.reduce((a, l, i) => a + lh(i), 0) + pad;
  let ly = y - h - 8; if (ly < 0) ly = y + bh + 8;
  ctx.fillStyle = color; ctx.globalAlpha = .92;
  ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, ly, w, h, 12) : ctx.rect(x, ly, w, h); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = color === '#c4f04d' ? '#13200a' : '#fff'; ctx.textBaseline = 'top';
  let yy = ly + pad / 2; lines.forEach((l, i) => { ctx.font = fnt(i); ctx.fillText(l, x + pad, yy); yy += lh(i); });
}

/* ============================ GATE SCANNER ============================ */
const G = { running: false, stream: null, mode: 'AUTO', hist: {}, wait: {}, seenP: {}, tracks: [], recent: [], count: 0, clockT: null, fps: 0, mirror: store.get('sg_mirror', true) };

function viewGate() {
  if (S.me.role === 'Officer' && !S.boot.isOfficerToday) {
    $('#main').innerHTML = pageHead('Gate Scanner', '') + `<div class="card glass" style="max-width:560px"><h3>${ic('cal')} Not assigned today</h3><div class="help">You are not the Attendance Officer of the Day for ${longDate(S.boot.today)}. Please ask the system owner to assign you.</div></div>`;
    return;
  }
  $('#main').innerHTML = pageHead('Gate Scanner', 'Students face the camera one at a time, about 1 meter away.', '<div class="help" id="gInfo"></div>') + `
  <div class="toolbar glass">
    <div class="seg" id="modes">${['AUTO', 'IN', 'OUT'].map(m => `<button data-m="${m}" class="${G.mode === m ? 'on' : ''}">${m === 'AUTO' ? 'Auto In/Out' : 'Time ' + m}</button>`).join('')}</div>
    <div class="camsel">${ic('video')}<select id="camSel"></select><button class="btn sm" id="camRef" title="Refresh camera list">${ic('refresh')}</button></div>
    <button class="btn sm hidden" id="camAllow">${ic('video')} Allow camera to show names</button>
    <button class="btn sm" id="gMirror" title="Mirror video">${ic('flip')} Mirror</button>
    <div class="grow"></div>
    <button class="btn p" id="gStart">${ic('play')} Start scanning</button>
    <button class="btn" id="gStop">${ic('stop')} Stop</button>
    <button class="btn" id="gReload" title="Reload enrolled faces">${ic('refresh')}</button>
    <button class="btn" id="gFull" title="Fullscreen">${ic('max')}</button>
    <button class="btn" id="gDisp" title="Open the student display on the 2nd monitor">${ic('monitor')} Display</button>
  </div>
  <div class="gate">
    <div class="cam" id="cam">
      <video id="gVideo" playsinline muted class="${G.mirror ? 'mirror' : ''}"></video>
      <canvas id="gCanvas"></canvas>
      <div class="pill" style="left:14px;top:14px"><span class="led" id="gLed"></span><span id="gStatus">Camera off</span></div>
      <div class="pill hidden" style="left:14px;bottom:14px" id="gCamName"></div>
      <div class="clock"><div class="big mono" id="gClock">--:--</div><div class="sm" id="gSched"></div></div>
      <div class="idle" id="gIdle"><div><div class="ic">${ic('scan')}</div><b style="font-size:16px">Ready to scan</b><div class="help" style="color:#cfdcc0">Choose the camera above, then press <b>Start scanning</b>.</div></div></div>
    </div>
    <div>
      <div class="result glass" id="gResult"><div class="ph">${ic('scan')}</div><div class="nm">Waiting for student…</div><div class="meta">Name, LRN and Grade / Cluster / Section will appear here.</div></div>
      <div class="card glass recent" style="margin-top:14px"><h3>Recent scans <span class="badge b-info" id="gCount">0</span></h3><div id="gRecent"></div></div>
    </div>
  </div>`;
  $('#modes').onclick = e => { const m = e.target.dataset.m; if (!m) return; G.mode = m; $$('#modes button').forEach(b => b.classList.toggle('on', b.dataset.m === m)); };
  $('#gStart').onclick = startGate;
  $('#gStop').onclick = stopGate;
  $('#gReload').onclick = async () => { try { await loadDB(); gInfo(); toast('Faces reloaded: ' + DB.lrns.length + ' students'); } catch (e) { fail(e); } };
  $('#gFull').onclick = () => { const el = $('#cam'); (el.requestFullscreen ? el.requestFullscreen() : Promise.reject()).catch(() => toast('Press F11 for fullscreen.')); };
  $('#gDisp').onclick = openDisplay;
  $('#gMirror').onclick = () => { G.mirror = !G.mirror; store.set('sg_mirror', G.mirror); $('#gVideo').classList.toggle('mirror', G.mirror); };
  $('#camRef').onclick = () => fillCamSelect(true);
  $('#camAllow').onclick = async () => { try { await askCameraPermission(); fillCamSelect(); toast('Cameras found: ' + CAM.list.length); } catch (e) { showCamError(e); } };
  $('#camSel').onchange = () => { store.set('sg_cam', $('#camSel').value); if (G.running) { stopGate(); startGate(); } };
  renderRecent();
  clearInterval(G.clockT);
  const tick = () => { const c = $('#gClock'); if (!c) return clearInterval(G.clockT); c.textContent = new Date().toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', second: '2-digit' }); };
  tick(); G.clockT = setInterval(tick, 1000);
  fillCamSelect();
  if (DB && DB.today === localToday()) gInfo(); else loadDB().then(gInfo).catch(fail);
}

async function fillCamSelect(announce) {
  const sel = $('#camSel'); if (!sel) return;
  if (!camSupported()) { sel.innerHTML = '<option>Camera not supported</option>'; return; }
  try {
    const list = await listCameras();
    const cur = store.get('sg_cam', '');
    if (!list.length) sel.innerHTML = '<option value="">No camera detected — plug in the USB camera</option>';
    else sel.innerHTML = list.map(c => `<option value="${esc(c.id)}" ${c.id === cur ? 'selected' : ''}>${esc(c.label)}</option>`).join('');
    $('#camAllow').classList.toggle('hidden', CAM.granted || !list.length);
    if (announce) toast(list.length + ' camera(s) detected');
  } catch (e) { sel.innerHTML = '<option value="">Cannot list cameras</option>'; }
}
function gInfo() {
  if (!DB) return;
  const sc = DB.schedule;
  if ($('#gSched')) $('#gSched').textContent = sc.classDay ? 'In ' + t12(sc.timeIn + ':00') + ' · Out ' + t12(sc.timeOut + ':00') : 'No class today';
  if ($('#gInfo')) $('#gInfo').textContent = Object.keys(DB.students).length + ' students · ' + DB.lrns.length + ' enrolled faces';
}
function showCamError(e) {
  const m = camError(e);
  const idle = $('#gIdle'); if (!idle) return toast(m.t, true);
  idle.classList.remove('hidden');
  idle.innerHTML = `<div><div class="ic" style="color:var(--bad);border-color:rgba(255,107,94,.4);background:rgba(255,107,94,.12)">${ic('video')}</div><div class="err">${esc(m.t)}</div><div class="help" style="color:#cfdcc0;max-width:460px;margin:6px auto 0">${esc(m.d)}</div></div>`;
}

async function startGate() {
  if (G.running) return;
  const st = $('#gStatus');
  try {
    st.textContent = 'Loading face engine…';
    $('#gIdle').innerHTML = `<div><div class="spin"></div><b>Loading face recognition…</b><div class="help" style="color:#cfdcc0"><span id="modelP">Please wait…</span></div></div>`;
    await Promise.all([getHuman(), FACE.load(modelProgress), DB && DB.today === localToday() ? null : loadDB()]);
    gInfo();
    st.textContent = 'Opening camera…';
    const v = $('#gVideo');
    G.stream = await openCamera(v, $('#camSel').value || store.get('sg_cam', ''));
    await fillCamSelect();
    if (CAM.active && CAM.active.id) $('#camSel').value = CAM.active.id;
    $('#cam').style.aspectRatio = v.videoWidth + '/' + v.videoHeight;
    $('#gCamName').classList.remove('hidden');
    $('#gCamName').textContent = (CAM.active.label || 'Camera') + ' · ' + v.videoWidth + '×' + v.videoHeight;
    $('#gIdle').classList.add('hidden');
    $('#gLed').classList.add('live');
    G.running = true; G.hist = {};
    st.textContent = 'Scanning';
    if (!DB.emb.length) toast('No enrolled faces yet. Enroll students first in “Students & Faces”.', true);
    loopGate();
  } catch (e) {
    st.textContent = 'Camera off';
    if (e && e.name) showCamError(e); else { showCamError({ name: 'x', message: e.message }); fail(e); }
  }
}
function stopGate() {
  G.running = false; stopStream(G.stream); G.stream = null;
  if ($('#gStatus')) $('#gStatus').textContent = 'Camera off';
  if ($('#gLed')) $('#gLed').classList.remove('live');
  const c = $('#gCanvas'); if (c) c.getContext('2d').clearRect(0, 0, c.width, c.height);
  const idle = $('#gIdle'); if (idle && idle.classList.contains('hidden')) { idle.classList.remove('hidden'); idle.innerHTML = `<div><div class="ic">${ic('scan')}</div><b>Scanner stopped</b></div>`; }
}
/** The camera picture that was analyzed. Face points and photo always come from the same frame. */
function grab(video, cv) {
  const W = video.videoWidth, H = video.videoHeight;
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  cv.getContext('2d').drawImage(video, 0, 0, W, H);
  return cv;
}
async function loopGate() {
  const v = $('#gVideo'), c = $('#gCanvas'), frame = document.createElement('canvas');
  let last = performance.now();
  G.tracks = [];
  while (G.running && v && document.body.contains(v)) {
    if (v.readyState < 2) { await sleep(50); continue; }
    if (DB.today !== localToday() && Date.now() - (G.dayTry || 0) > 300000) { G.dayTry = Date.now(); try { await loadDB(); gInfo(); } catch (e) { } } // new day: everyone may time in again
    const draws = [];
    try {
      grab(v, frame);
      const res = await human.detect(frame), used = new Set();
      for (const f of res.face || []) { const d = await handleFace(f, frame, used); if (d) draws.push([f.box, d]); if (!G.running) break; }
    } catch (e) { console.warn(e); await sleep(200); continue; }
    if (!G.running) break;
    const W = frame.width, H = frame.height;
    if (c.width !== W || c.height !== H) { c.width = W; c.height = H; }
    const ctx = c.getContext('2d'); ctx.clearRect(0, 0, W, H);
    draws.forEach(([box, d]) => drawFace(ctx, W, box, d[0], d[1], G.mirror));
    const now = performance.now(); G.fps = G.fps * .9 + (1000 / (now - last)) * .1; last = now;
    if ($('#gStatus')) $('#gStatus').textContent = 'Scanning · ' + G.fps.toFixed(0) + ' fps';
    await sleep(0);
  }
}

/* A "track" is one person standing in front of the camera. The name is shown only after several
   frames agree, so a single unclear frame can never put a wrong name on someone. */
function trackOf(f, used) {
  const now = performance.now(), x = f.box[0] + f.box[2] / 2, y = f.box[1] + f.box[3] / 2;
  G.tracks = G.tracks.filter(t => now - t.at < 900);
  let best = null, bd = f.box[2] * 0.6;
  G.tracks.forEach(t => { const d = Math.hypot(t.x - x, t.y - y); if (!used.has(t) && d < bd) { bd = d; best = t; } });
  if (!best) { best = { votes: [], out: null, checked: 0 }; G.tracks.push(best); }
  best.x = x; best.y = y; best.at = now; used.add(best);
  return best;
}
/** One frame = one vote: an enrolled student (LRN), '?' (nobody enrolled), '~' (not clear)
    or '=' (looks like two enrolled students, so the app must not choose). */
function vote(t, emb, f, W) {
  const cfg = DB.cfg, m = identify(emb), now = performance.now();
  const rot = f.rotation && f.rotation.angle, front = !rot || (Math.abs(rot.yaw) < 0.35 && Math.abs(rot.pitch) < 0.35);
  let k = isMatch(m) ? m.lrn : m && m.sim >= cfg.matchThreshold ? '=' : m && m.sim >= cfg.matchThreshold - 0.1 ? '~' : '?';
  if (k === '?' && (!front || f.box[2] < W * 0.09)) k = '~';
  if (t.out && k !== '~' && k !== t.out.k && !(k === '=' && m.lrn === t.out.k)) { t.out = null; t.votes = []; } // somebody else stepped in
  // the face must keep looking like the name on the box: when somebody else takes the place, the old name is removed
  if (t.out && (t.out.k !== '?' || front)) {
    const own = t.out.k === '?' ? [t.out.emb] : DB.sets[DB.lrns.indexOf(t.out.k)] || [];
    t.diff = Math.max(-1, ...own.map(x => FACE.sim(emb, x))) < 0.3 ? (t.diff || 0) + 1 : 0;
    if (t.diff >= 2) { t.out = null; t.votes = []; t.diff = 0; }
  } else t.diff = 0;
  t.votes = t.votes.filter(x => now - x.at < 4000).slice(-24);
  t.votes.push({ at: now, k, sim: m ? m.sim : 0, emb });
  t.twin = false;
  if (t.out) return;
  const cnt = {}; t.votes.forEach(x => cnt[x.k] = (cnt[x.k] || 0) + 1);
  t.twin = (cnt['='] || 0) >= 5;
  const n = t.votes.length, top = Object.keys(cnt).filter(x => x !== '?' && x !== '~' && x !== '=').sort((a, b) => cnt[b] - cnt[a])[0];
  if (top && cnt[top] >= Math.max(3, cfg.confirmFrames) && cnt[top] / n >= 0.7) {
    const sims = t.votes.filter(x => x.k === top).map(x => x.sim);
    t.out = { k: top, sim: sims.reduce((a, b) => a + b, 0) / sims.length };
  } else if (!cnt['='] && (top ? cnt[top] : 0) / n <= 0.2 && ((cnt['?'] || 0) >= 5 || n >= 14)) {
    const e = FACE.norm(avgEmb(t.votes.filter(x => x.k === '?' || x.k === '~').map(x => x.emb)));
    t.out = { k: '?', emb: e, m, person: findPerson(e) };
  }
}
/** Looks for the face among people who are not enrolled but were seen before. */
function findPerson(e) {
  let best = null, bs = DB.cfg.matchThreshold + 0.05;
  DB.people.forEach(p => { const s = FACE.sim(e, p.e); if (s >= bs) { bs = s; best = p; } });
  return best;
}
const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
const hmMin = t => { const p = String(t || '').split(':').map(Number); return p[0] * 60 + (p[1] || 0); };
/** One time in and one time out per student per day. The server checks the same rule again. */
function needScan(lrn) {
  const d = DB.done[lrn], sc = DB.schedule;
  if (!d) return true;
  if (d[1] || G.mode === 'IN') return false;
  if (nowMin() - hmMin(d[0]) < Math.max(1, DB.cfg.cooldownMinutes)) return false;
  return G.mode === 'OUT' || (sc.classDay && !!sc.timeOut && nowMin() >= hmMin(sc.timeOut));
}
/* Recent-frame window, used for photo/screen detection. */
function hit(key, ms) {
  const now = performance.now();
  const h = (G.hist[key] = (G.hist[key] || []).filter(t => now - t < ms));
  h.push(now);
  return h.length;
}
/** Returns [color, lines] for the box, and records the person when the decision is sure. */
async function handleFace(f, src, used) {
  const cfg = DB.cfg, W = src.width;
  if (f.box[2] < W * 0.07) return ['#9aa391', ['Come closer']];
  if (cfg.antispoof && typeof f.real === 'number' && f.real < cfg.antispoofMin) {
    if (cfg.recordUnknown && hit('__spoof', 3000) >= 10 && f.box[2] >= W * 0.09) { G.hist.__spoof = []; submitUnknown(f, src, null, 'Not a live face (photo/screen suspected)'); }
    return ['#ff6b5e', ['Not a live face', 'Photo / screen suspected']];
  }
  const t = trackOf(f, used);
  // undecided: check every frame. Decided: re-check often enough to notice another person.
  if (!t.out || performance.now() - t.checked > 300) {
    const emb = await FACE.embed(src, f);
    if (emb) { t.checked = performance.now(); vote(t, emb, f, W); }
  }
  const o = t.out;
  if (!o) return ['#ffb547', t.twin ? ['Looks like more than one student', 'Call the officer to check'] : ['Recognizing…', 'Look at the camera']];
  if (o.k === '?') {
    if (cfg.recordUnknown && !o.sent) o.sent = submitUnknown(f, src, o, '');
    const p = o.person, named = p && p.n;
    if (named && (p.st === 'Visitor' || p.st === 'Staff')) return ['#8e7bff', [p.n, p.st.toUpperCase() + ' · ' + p.id, 'Not a student']];
    return ['#ff6b5e', ['NOT REGISTERED YET', named ? p.n : p && p.id ? p.id + ' · seen ' + p.v + (p.v === 1 ? ' time' : ' times') : 'Not in the student list']];
  }
  const s = DB.students[o.k] || { n: o.k, g: '', c: '', s: '' }, need = needScan(o.k);
  if (need && !(G.wait[o.k] > Date.now())) submitScan(o.k, o.sim, s, f, src);
  const d = DB.done[o.k];
  return [need ? '#c4f04d' : '#6cb6ff', [s.n, 'LRN ' + o.k + ' · ' + Math.round(o.sim * 100) + '%', [s.g, s.t, s.c, s.s].filter(Boolean).join(' / '),
    need || !d ? '' : d[1] ? '✓ Timed out ' + t12(d[1]) : '✓ Timed in ' + t12(d[0])]];
}

/** Records a person who is not enrolled (visitor, student not yet enrolled, or a photo/screen). Returns false to try again later. */
function submitUnknown(f, src, o, note) {
  if (G.unkBusy) return false;
  const now = Date.now(), cd = Math.max(1, DB.cfg.unknownCooldownMinutes || 10) * 60000;
  // the same person standing at the gate is recorded only once per cooldown
  if (o && o.person && now - (G.seenP[o.person.id || o.person.tmp] || 0) < cd) return true;
  if (!o && now - (G.spoofAt || 0) < 60000) return true;
  G.unkBusy = true;
  if (!o) G.spoofAt = now;
  const p = o && o.person, known = !!(p && p.n && (p.st === 'Visitor' || p.st === 'Staff'));
  const photo = thumb(src, f.box, 220, G.mirror);
  const clock = new Date().toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' });
  const name = p && p.n ? p.n : 'Unknown person', enc = o ? encEmb(o.emb) : null;
  const show = tm => showResult({ cls: known ? 'out' : 'unk', meta: esc(note || (known ? 'Known visitor / staff. Not a student.' : 'Not in the student list.')), st: known ? p.st.toUpperCase() : note ? 'NOT A LIVE FACE' : 'NOT REGISTERED YET', tm }, name, photo);
  if (!known) beep('err');
  show('Recording…');
  sendDisplay({ type: 'unknown', photo, time: clock, note, person: known ? { n: p.n, st: p.st } : null });
  const m = o && o.m, rec = { photo, best: m ? Math.round(m.sim * 1000) / 1000 : '', lrn: m ? m.lrn : '', device: (CAM.active && CAM.active.label || 'Gate').slice(0, 40), note: note || '', face: enc, pid: p ? p.id || '' : '' };
  if (o && !p) { o.person = { id: '', tmp: 't' + now, n: '', st: 'Pending', v: 1, e: o.emb }; DB.people.push(o.person); }
  if (o) G.seenP[o.person.id || o.person.tmp] = now;
  (async () => {
    try {
      const r = await api('logUnknown', rec.photo, rec.best, rec.lrn, rec.device, rec.note, rec.face, rec.pid);
      if (o && r.person) { Object.assign(o.person, r.person); G.seenP[r.person.id] = now; }
      show('Recorded ' + t12(r.time) + (r.person ? ' · ' + r.person.id + (r.person.v > 1 ? ' · visit no. ' + r.person.v : '') : ''));
      if (!known) { S.unkToday = (S.unkToday || 0) + 1; renderSide(); }
    } catch (e) {
      queueUnknown(rec);
      show('Saved on this computer; will upload when online.');
    } finally {
      G.unkBusy = false;
      G.recent.unshift({ name: known ? p.n : 'Not registered yet', sec: note ? 'Photo/screen suspected' : o && o.person.id || '', time: clock, action: 'LOG', status: known ? p.st : 'Unrecognized' });
      G.recent = G.recent.slice(0, 12); renderRecent();
    }
  })();
  return true;
}
/* Offline safety: unrecognized records that failed to upload are kept and retried. */
function queueUnknown(rec) { const q = store.get('sg_unk_q', []); q.push(Object.assign({ at: Date.now() }, rec)); store.set('sg_unk_q', q.slice(-50)); }
async function flushUnknown() {
  const q = store.get('sg_unk_q', []); if (!q.length || !S.sess || G.flushing) return;
  G.flushing = true;
  try {
    for (const r of q) {
      const x = await api('logUnknown', r.photo, r.best, r.lrn, r.device, (r.note ? r.note + ' · ' : '') + 'uploaded late, seen ' + new Date(r.at).toLocaleString('en-PH'), r.face || null, r.pid || '');
      if (r.face && x.person && DB) { const e = decEmb(r.face.e, r.face.s), p = DB.people.find(y => !y.id && FACE.sim(y.e, e) > .95); if (p) { G.seenP[x.person.id] = G.seenP[p.tmp]; Object.assign(p, x.person); } }
      store.set('sg_unk_q', store.get('sg_unk_q', []).filter(y => y.at !== r.at));
    }
  } catch (e) { /* still offline: the rest stay in the queue */ } finally { G.flushing = false; }
}
setInterval(flushUnknown, 30000);

async function submitScan(lrn, sim, s, f, src) {
  G.wait[lrn] = Date.now() + 60000; // one request at a time for each student
  const live = f ? thumb(src, f.box, 240, G.mirror) : '';  const cls4 = [s.g, s.t, s.c, s.s];
  const id = 'scan' + Date.now();
  // show the student right away; the server result (time in/late) follows a moment later
  const pre = { lrn, name: s.n, displayName: s.n, grade: s.g, track: s.t, cluster: s.c, section: s.s };
  sendDisplay({ type: 'scan', id, pending: true, action: 'IN', status: '', message: 'Recording…', time: new Date().toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit' }), student: pre, live });
  showResult({ cls: 'ok', meta: 'LRN ' + esc(lrn) + '<br>' + esc(cls4.filter(Boolean).join(' / ')), st: 'Recording…', tm: '' }, s.n, live);
  try {
    const r = await api('recordScan', lrn, G.mode, Math.round(sim * 1000) / 1000, (CAM.active && CAM.active.label || 'Gate').slice(0, 40));
    if (DB) DB.done[lrn] = r.done;
    const cls = r.action === 'DUP' ? 'dup' : r.action === 'OUT' ? 'out' : r.status === 'Late' ? 'late' : 'ok';
    if (r.action !== 'DUP') beep(r.status === 'Late' ? 'late' : 'ok');
    sendDisplay({ type: 'scan', id, cls, action: r.action, status: r.status, message: r.message, time: t12(r.time), student: r.student, photo: r.photo, live });
    showResult({ cls, meta: 'LRN ' + esc(r.student.lrn) + '<br>' + esc([r.student.grade, r.student.track, r.student.cluster, r.student.section].filter(Boolean).join(' / ')),
      st: (r.action === 'OUT' ? 'TIME OUT · ' : r.action === 'IN' ? 'TIME IN · ' : '') + r.message, tm: t12(r.time) }, r.student.name, live || r.photo);
    if (r.action !== 'DUP') {
      G.count++;
      G.recent.unshift({ name: r.student.name, sec: [r.student.grade, r.student.section].filter(Boolean).join(' '), time: t12(r.time), action: r.action, status: r.status });
      G.recent = G.recent.slice(0, 12); renderRecent();
    }
  } catch (e) {
    G.wait[lrn] = Date.now() + 5000; beep('err');
    sendDisplay({ type: 'scan', id, action: 'DUP', status: '', message: 'Not saved — please scan again', time: '', student: pre, live });
    showResult({ cls: 'dup', meta: 'LRN ' + esc(lrn), st: 'NOT SAVED', tm: e.message }, s.n, live);
  }
}

function showResult(o, name, photo) {
  const el = $('#gResult'); if (!el) return;
  el.className = 'result glass ' + (o.cls || '');
  el.innerHTML = `<div class="ph">${photo ? '<img src="' + esc(photo) + '">' : esc(initials(name))}</div>
    <div class="nm">${esc(name)}</div><div class="meta">${o.meta}</div><div class="st">${esc(o.st)}</div><div class="tm">${esc(o.tm)}</div>`;
}
function renderRecent() {
  const el = $('#gRecent'); if (!el) return;
  $('#gCount').textContent = G.count;
  el.innerHTML = G.recent.length ? G.recent.map(r => `<div class="it"><div class="n">${esc(r.name)}<div class="s">${esc(r.sec)} · ${r.action} ${esc(r.time)}</div></div>${badge(r.status)}</div>`).join('') : '<div class="help">No scans yet.</div>';
}

/* ============================ STUDENTS ============================ */
async function viewStudents() {
  $('#main').innerHTML = pageHead('Students & Faces', 'Add learners and enroll their faces for the gate scanner.') + '<div class="loading">Loading students…</div>';
  try { S.students = await api('getStudents'); renderStudents(); } catch (e) { fail(e); }
}
function renderStudents() {
  const list = S.students;
  const adviser = S.me.role === 'Adviser';
  // sections grouped by grade
  const secMap = {};
  list.forEach(s => {
    const k = s.Section || '(No section)';
    const o = secMap[k] || (secMap[k] = { name: k, grade: s.GradeLevel || '', total: 0, enrolled: 0 });
    o.total++; if (s.Faces > 0) o.enrolled++;
  });
  const secs = Object.values(secMap).sort((a, b) => (a.grade + a.name).localeCompare(b.grade + b.name));
  if (S.stSec == null || (S.stSec !== '' && !secMap[S.stSec])) S.stSec = adviser || secs.length === 1 ? (secs[0] ? secs[0].name : '') : '';
  const grades = [...new Set(secs.map(s => s.grade))];
  const enrolled = list.filter(s => s.Faces > 0).length;
  const prog = (a, b) => `<div class="mini-bar"><div style="width:${b ? Math.round(a / b * 100) : 0}%"></div></div>`;
  $('#main').innerHTML = pageHead('Students & Faces', adviser ? 'Your advisory class: ' + esc(S.boot.advisory || '') : 'Choose a section, then add learners and enroll their faces.', `<button class="btn p" id="stAdd">${ic('plus')} Add student</button>`) + `
  <div class="tiles">
    <div class="tile glass"><div class="k">Students</div><div class="v">${list.length}</div></div>
    <div class="tile glass"><div class="k">Faces enrolled</div><div class="v" style="color:var(--ok)">${enrolled}</div></div>
    <div class="tile glass"><div class="k">Not yet enrolled</div><div class="v" style="color:var(--late)">${list.length - enrolled}</div></div>
    <div class="tile glass"><div class="k">Sections</div><div class="v">${secs.length}</div></div>
  </div>
  <div class="sec-layout">
    <div class="card glass sec-list" id="secList">
      <h3>Sections</h3>
      ${adviser ? '' : `<div class="sec-it ${S.stSec === '' ? 'on' : ''}" data-sec=""><div class="grow"><b>All sections</b><small>${list.length} students · ${enrolled} enrolled</small></div></div>`}
      ${grades.map(g => `<div class="sb-label" style="margin:12px 4px 6px">${esc(g || 'No grade')}</div>` + secs.filter(s => s.grade === g).map(s => `
        <div class="sec-it ${S.stSec === s.name ? 'on' : ''}" data-sec="${esc(s.name)}"><div class="grow"><b>${esc(s.name)}</b><small>${s.total} students · ${s.enrolled} enrolled</small>${prog(s.enrolled, s.total)}</div></div>`).join('')).join('')}
      ${secs.length ? '' : '<div class="help">No students yet.</div>'}
    </div>
    <div class="card glass" style="min-width:0">
      <div class="row" style="margin-bottom:12px">
        <div class="grow"><b style="font-size:16px">${esc(S.stSec || 'All sections')}</b><div class="help" id="stCount"></div></div>
        <div class="field" style="margin:0"><label>Search</label><input id="stQ" placeholder="Name or LRN"></div>
        <div class="field" style="margin:0"><label>Face</label><select id="stF"><option value="">All</option><option value="1">Enrolled</option><option value="0">Not enrolled</option></select></div>
      </div>
      <div class="tablewrap"><table class="t"><thead><tr><th>#</th><th>LRN</th><th>Name</th><th>Sex</th><th>Grade · Track · Cluster</th>${S.stSec === '' ? '<th>Section</th>' : ''}<th>Face</th><th></th></tr></thead><tbody id="stBody"></tbody></table></div>
      ${adviser ? '' : '<div class="help" style="margin-top:10px">Tip: for many students, paste them into the <b>Students</b> tab of the database Google Sheet (same columns), then reload this page.</div>'}
    </div>
  </div>`;
  const draw = () => {
    const q = $('#stQ').value.toLowerCase(), f = $('#stF').value;
    const rows = list.filter(s => (S.stSec === '' || (s.Section || '(No section)') === S.stSec) && (!q || (s.LastName + ' ' + s.FirstName + ' ' + s.LRN).toLowerCase().includes(q)) && (!f || (f === '1' ? s.Faces > 0 : s.Faces === 0)))
      .sort((a, b) => ((a.Sex === 'M' ? '0' : '1') + a.LastName + a.FirstName).localeCompare((b.Sex === 'M' ? '0' : '1') + b.LastName + b.FirstName));
    $('#stCount').textContent = rows.length + ' student(s)';
    $('#stBody').innerHTML = rows.slice(0, 800).map((s, i) => `<tr>
      <td>${i + 1}</td><td class="mono">${esc(s.LRN)}</td><td><b>${esc(s.LastName)}</b>, ${esc(s.FirstName)} ${esc(s.MiddleName)}</td><td>${esc(s.Sex)}</td>
      <td class="cls">${esc(s.GradeLevel)}<br>${esc(s.Track === 'Technical-Professional' ? 'TechPro' : s.Track)}${s.Cluster ? ' · ' + esc(s.Cluster) : ''}</td>${S.stSec === '' ? `<td>${esc(s.Section)}</td>` : ''}
      <td class="nowrap">${s.Faces ? '<span class="badge b-ok">Enrolled</span>' : s.OldFace ? '<span class="badge b-late">Re-enroll</span>' : '<span class="badge b-late">None</span>'}</td>
      <td style="white-space:nowrap"><button class="btn sm" data-ed="${esc(s.LRN)}">Edit</button> <button class="btn sm p" data-en="${esc(s.LRN)}">${s.Faces ? 'Re-enroll' : 'Enroll face'}</button></td></tr>`).join('') ||
      '<tr><td colspan="8" class="loading">No students in this section.</td></tr>';
  };
  ['stQ', 'stF'].forEach(id => $('#' + id).oninput = draw);
  $('#secList').onclick = e => { const it = e.target.closest('.sec-it'); if (!it) return; S.stSec = it.dataset.sec; renderStudents(); };
  $('#stBody').onclick = e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ed) studentForm(list.find(s => s.LRN === b.dataset.ed));
    if (b.dataset.en) enrollFace(list.find(s => s.LRN === b.dataset.en));
  };
  $('#stAdd').onclick = () => studentForm({ Section: S.stSec && S.stSec !== '(No section)' ? S.stSec : '' });
  draw();
}

const CLUSTERS = {
  'Academic': [['ASSH', 'Arts, Social Sciences, and Humanities (ASSH)'], ['BE', 'Business and Entrepreneurship (BE)'], ['STEM', 'Science, Technology, Engineering, and Mathematics (STEM)']],
  'Technical-Professional': [['H&T', 'Hospitality and Tourism (H&T)'], ['ICT', 'ICT Support and Computer Programming Technologies (ICT)']]
};
function studentForm(s) {
  const adviser = S.me.role === 'Adviser';
  const advSecs = String(S.boot.advisory || '').split(',').map(x => x.trim()).filter(Boolean);
  const knownSecs = [...new Set((S.students || []).map(x => x.Section).filter(Boolean))].sort();
  const f = (k, l, ph, type) => `<div class="field"><label>${l}</label><input id="sf_${k}" type="${type || 'text'}" value="${esc(s[k] || '')}" placeholder="${ph || ''}"></div>`;
  const sel = (id, label, opts, cur, ph) => `<div class="field"><label>${label}</label><select id="${id}">${ph ? `<option value="">${ph}</option>` : ''}${opts.map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
  const track = s.Track === 'TechPro' ? 'Technical-Professional' : (s.Track || '');
  modal(`<h2>${s.LRN ? 'Edit student' : 'Add student'}</h2>
    <div class="grid2">${f('LRN', 'LRN (12 digits)', '136xxxxxxxxx')}${sel('sf_Sex', 'Sex', [['M', 'Male'], ['F', 'Female']], s.Sex || 'M')}</div>
    <div class="grid3">${f('LastName', 'Last name')}${f('FirstName', 'First name')}${f('MiddleName', 'Middle name')}</div>
    <div class="grid2">${sel('sf_GradeLevel', 'Grade level', [['Grade 11', 'Grade 11'], ['Grade 12', 'Grade 12']], s.GradeLevel || '', 'Choose grade level')}
      ${sel('sf_Track', 'Track', [['Academic', 'Academic'], ['Technical-Professional', 'Technical-Professional']], track, 'Choose track')}</div>
    <div class="field"><label>Cluster</label><select id="sf_Cluster"></select></div>
    <div class="field"><label>Section</label>${adviser
      ? `<select id="sf_Section">${advSecs.map(x => `<option ${x === s.Section ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>`
      : `<input id="sf_Section" list="secList2" value="${esc(s.Section || '')}" placeholder="Type or choose a section"><datalist id="secList2">${knownSecs.map(x => `<option>${esc(x)}</option>`).join('')}</datalist>`}</div>
    <div class="grid3">${f('ParentName', 'Parent / guardian')}${f('ParentEmail', 'Parent email', '', 'email')}${f('ParentPhone', 'Parent mobile', '09xxxxxxxxx')}</div>
    ${sel('sf_Status', 'Status', ['Active', 'Inactive', 'Transferred', 'Dropped'].map(x => [x, x]), s.Status || 'Active')}
    <div class="row" style="justify-content:flex-end"><button class="btn" id="sfCancel">Cancel</button><button class="btn p" id="sfSave">Save</button></div>`);
  const fillCluster = () => {
    const opts = CLUSTERS[$('#sf_Track').value] || [];
    const cur = s.Cluster || '';
    const extra = cur && !opts.some(o => o[0] === cur) && !$('#sf_Track').dataset.changed ? [[cur, cur]] : [];
    $('#sf_Cluster').innerHTML = (opts.length ? '<option value="">Choose cluster</option>' : '<option value="">Choose a track first</option>') +
      extra.concat(opts).map(([v, l]) => `<option value="${esc(v)}" ${v === cur ? 'selected' : ''}>${esc(l)}</option>`).join('');
  };
  $('#sf_Track').onchange = () => { $('#sf_Track').dataset.changed = 1; fillCluster(); };
  fillCluster();
  if (s.LRN) $('#sf_LRN').readOnly = true;
  $('#sfCancel').onclick = closeModal;
  $('#sfSave').onclick = async () => {
    const o = {}; ['LRN', 'Sex', 'LastName', 'FirstName', 'MiddleName', 'GradeLevel', 'Track', 'Cluster', 'Section', 'ParentName', 'ParentEmail', 'ParentPhone', 'Status'].forEach(k => o[k] = $('#sf_' + k).value.trim());
    if (!o.GradeLevel || !o.Track || !o.Cluster || !o.Section) return toast('Please choose Grade level, Track, Cluster and Section.', true);
    $('#sfSave').disabled = true;
    try { S.students = await api('saveStudent', o); S.stSec = o.Section; closeModal(); renderStudents(); toast('Student saved'); }
    catch (e) { fail(e); $('#sfSave').disabled = false; }
  };
}

/* Guided enrollment: 5 head poses × 3 good samples each. Each pose is averaged into one
   descriptor, so the system knows the whole face (front, both sides, up, down). */
const POSES = [
  { k: 'front', t: 'Front', say: 'Look straight at the camera.', ok: (y, p) => Math.abs(y) < 0.14 && Math.abs(p) < 0.16 },
  { k: 'sideA', t: 'Side 1', say: 'Slowly turn your head to one side.', ok: (y) => Math.abs(y) > 0.2 && Math.abs(y) < 0.65 },
  { k: 'sideB', t: 'Side 2', say: 'Now turn to the other side.', ok: (y, p, st) => Math.abs(y) > 0.2 && Math.abs(y) < 0.65 && Math.sign(y) !== st.ySign },
  { k: 'tiltA', t: 'Chin up', say: 'Raise your chin a little.', ok: (y, p) => Math.abs(p) > 0.12 && Math.abs(p) < 0.55 && Math.abs(y) < 0.22 },
  { k: 'tiltB', t: 'Chin down', say: 'Lower your chin a little.', ok: (y, p, st) => Math.abs(p) > 0.12 && Math.abs(p) < 0.55 && Math.abs(y) < 0.22 && Math.sign(p) !== st.pSign }
];
const PER_POSE = 3;
function avgEmb(list) {
  const n = list[0].length, out = new Array(n).fill(0);
  list.forEach(e => { for (let i = 0; i < n; i++) out[i] += e[i]; });
  for (let i = 0; i < n; i++) out[i] /= list.length;
  return out;
}
async function enrollFace(s) {
  const name = s.LastName + ', ' + s.FirstName;
  const camOpts = CAM.list.map(c => `<option value="${esc(c.id)}" ${c.id === store.get('sg_cam', '') ? 'selected' : ''}>${esc(c.label)}</option>`).join('');
  modal(`<h2>Enroll face — ${esc(name)}</h2>
    <div class="row" style="margin-bottom:10px;align-items:center"><div class="help grow">LRN ${esc(s.LRN)} · ${esc([s.GradeLevel, s.Track, s.Cluster, s.Section].filter(Boolean).join(' / '))}</div>
      <div class="camsel" style="min-width:220px">${ic('video')}<select id="eCam">${camOpts || '<option value="">Default camera</option>'}</select></div></div>
    <div class="enroll-cam"><video id="eVideo" playsinline muted></video><canvas id="eCanvas"></canvas><div class="e-say" id="eSay">Loading…</div></div>
    <div class="poses" id="ePoses">${POSES.map(p => `<div class="pose" data-k="${p.k}"><b>${p.t}</b><span>0/${PER_POSE}</span></div>`).join('')}</div>
    <div class="progress"><div id="eBar"></div></div>
    <div id="eMsg" style="font-weight:700;margin-bottom:6px;min-height:20px"></div>
    <div class="help">One student only, good light in front of the face, no cap, mask or hair covering the face. Eyeglasses are OK if they are worn every day.</div>
    <div class="row" style="justify-content:space-between;margin-top:14px">
      <div>${s.Faces ? '<button class="btn r" id="eClear">Remove enrolled face</button>' : ''}</div>
      <div class="row"><button class="btn" id="eCancel">Cancel</button><button class="btn" id="eRetry">Start over</button><button class="btn p" id="eSave" disabled>Save face</button></div>
    </div>`);
  let stream = null, running = false, lastT = 0, photo = '', photoScore = 0;
  let st = { step: 0, got: POSES.map(() => []), ySign: 0, pSign: 0, noRot: false };
  const v = $('#eVideo'), c = $('#eCanvas');
  const msg = t => { const m = $('#eMsg'); if (m) m.textContent = t; };
  const say = t => { const m = $('#eSay'); if (m) m.textContent = t; };
  const thr = () => (DB && DB.cfg ? DB.cfg.matchThreshold : 0.5);
  const paint = () => {
    $$('#ePoses .pose').forEach((el, i) => { el.classList.toggle('on', i === st.step); el.classList.toggle('done', st.got[i].length >= PER_POSE); el.querySelector('span').textContent = st.got[i].length + '/' + PER_POSE; });
    const n = st.got.reduce((a, g) => a + g.length, 0);
    $('#eBar').style.width = (n / (POSES.length * PER_POSE) * 100) + '%';
  };
  const reset = () => { st = { step: 0, got: POSES.map(() => []), ySign: 0, pSign: 0, noRot: false }; photo = ''; photoScore = 0; $('#eSave').disabled = true; paint(); msg(''); };
  const end = () => { running = false; stopStream(stream); };
  $('#eCancel').onclick = () => { end(); closeModal(); };
  if ($('#eClear')) $('#eClear').onclick = async () => {
    if (!confirm('Remove the enrolled face of ' + name + '?')) return;
    try { await api('clearFaces', s.LRN); end(); closeModal(); toast('Face removed'); DB = null; viewStudents(); } catch (e) { fail(e); }
  };
  const start = async () => {
    try { stopStream(stream); stream = await openCamera(v, $('#eCam').value); running = true; loop(); }
    catch (e) { const m = camError(e); msg(m.t + ' — ' + m.d); }
  };
  $('#eCam').onchange = () => { running = false; store.set('sg_cam', $('#eCam').value); setTimeout(start, 100); };
  $('#eRetry').onclick = () => { reset(); if (!running) { running = true; loop(); } };
  $('#eSave').onclick = async () => {
    const poses = st.got.filter(g => g.length).map(g => avgEmb(g));
    // uniqueness: this face must not already belong to another student
    if (DB && DB.lrns && DB.lrns.length) {
      let worst = null;
      poses.forEach(e => { const m = identify(FACE.norm(e), s.LRN); if (m && (!worst || m.sim > worst.sim)) worst = m; });
      if (worst && worst.sim >= thr()) {
        const o = DB.students[worst.lrn];
        const who = o ? o.n + ' (' + [o.g, o.s].filter(Boolean).join(' ') + ')' : worst.lrn;
        if (S.me.role !== 'Owner') { msg('This face is already enrolled as ' + who + '. Ask the Owner to check.'); return; }
        if (!confirm('This face is already enrolled as ' + who + ' (' + Math.round(worst.sim * 100) + '%).\n\nSave anyway? Only do this if you are sure they are different people.')) return;
      }
    }
    $('#eSave').disabled = true; msg('Saving…');
    try {
      await api('saveFaces', s.LRN, poses.map(e => encEmb(e)), photo, FACE.MODEL);
      end(); closeModal(); toast('Face enrolled: ' + name); DB = null; viewStudents();
    } catch (e) { fail(e); $('#eSave').disabled = false; msg('Save failed. Try again.'); }
  };
  paint();
  try { await Promise.all([getHuman(), FACE.load(modelProgress)]); if (!DB) await loadDB().catch(() => null); await start(); }
  catch (e) { msg('Error: ' + e.message); }

  async function loop() {
    const frame = document.createElement('canvas');
    while (running && document.body.contains(v)) {
      let res; try { res = await human.detect(grab(v, frame)); } catch (e) { await sleep(200); continue; }
      const W = v.videoWidth, H = v.videoHeight; if (c.width !== W) { c.width = W; c.height = H; }
      const ctx = c.getContext('2d'); ctx.clearRect(0, 0, W, H);
      const P = POSES[st.step];
      say(P ? P.say : 'Done!');
      const faces = res.face || [];
      if (faces.length !== 1) { msg(faces.length ? 'Only one face should be in the camera.' : 'No face detected.'); faces.forEach(f => drawFace(ctx, W, f.box, '#ff6b5e', null, true)); await sleep(0); continue; }
      const f = faces[0];
      const rot = f.rotation && f.rotation.angle;
      const yaw = rot ? rot.yaw : 0, pitch = rot ? rot.pitch : 0;
      if (!rot) st.noRot = true;
      const okSize = f.box[2] >= W * 0.2, okScore = (f.faceScore || f.score) >= 0.75;
      const okLive = !(DB && DB.cfg && DB.cfg.antispoof) || typeof f.real !== 'number' || f.real >= DB.cfg.antispoofMin;
      const okPose = st.noRot || P.ok(yaw, pitch, st);
      const good = okSize && okScore && okLive && okPose;
      drawFace(ctx, W, f.box, good ? '#c4f04d' : '#ffb547', null, true);
      if (!okSize) msg('Come closer to the camera.');
      else if (!okLive) msg('Live face not detected. Remove the phone/photo and face the camera.');
      else if (!okScore) msg('Hold still and face the camera.');
      else if (!okPose) msg(P.say);
      else if (performance.now() - lastT > 350) {
        lastT = performance.now();
        const emb = await FACE.embed(frame, f);
        if (!running) break;
        if (!emb) { await sleep(0); continue; }
        // consistency: every sample must look like the same person as the front samples
        const front = st.got[0];
        if (front.length) {
          const sim = FACE.sim(emb, FACE.norm(avgEmb(front)));
          const need = st.step === 0 ? thr() : thr() - 0.15;
          if (sim < need) { msg('The sample is not clear. Move slowly.'); await sleep(0); continue; }
        }
        st.got[st.step].push(emb);
        if (st.step === 1 && !st.ySign) st.ySign = Math.sign(yaw) || 1;
        if (st.step === 3 && !st.pSign) st.pSign = Math.sign(pitch) || 1;
        if (st.step === 0 && (f.faceScore || f.score) >= photoScore) { photoScore = f.faceScore || f.score; photo = thumb(frame, f.box, 240, true); }
        if (st.got[st.step].length >= PER_POSE) st.step++;
        paint();
        msg(st.step < POSES.length ? 'Good! ' + POSES[st.step].say : 'Complete! Press “Save face”.');
        if (st.step >= POSES.length) { running = false; say('Complete!'); $('#eSave').disabled = false; }
      }
      await sleep(0);
    }
  }
}

function thumb(video, box, sz, mirror) {
  sz = sz || 240; if (mirror === undefined) mirror = true;
  const [x, y, w, h] = box, pad = w * 0.35;
  const c = document.createElement('canvas'); c.width = c.height = sz;
  const ctx = c.getContext('2d');
  if (mirror) { ctx.translate(sz, 0); ctx.scale(-1, 1); }
  // a square around the face that never goes outside the picture
  const vw = video.videoWidth || video.width, vh = video.videoHeight || video.height, side = Math.min(Math.max(w, h) + pad * 2, vw, vh);
  const sx = Math.min(Math.max(0, x + w / 2 - side / 2), vw - side), sy = Math.min(Math.max(0, y + h / 2 - side / 2), vh - side);
  ctx.drawImage(video, sx, sy, side, side, 0, 0, sz, sz);
  return c.toDataURL('image/jpeg', 0.8);
}

/* ============================ REPORTS ============================ */
async function viewReports() {
  const today = S.boot.today;
  const P = S.reportPreset || 'day';
  $('#main').innerHTML = pageHead('Reports', 'Daily, weekly, monthly and per-section attendance.') + `
  <div class="card glass" style="margin-bottom:14px">
    <div class="row">
      <div class="field" style="margin:0"><label>Report</label><select id="rP">
        ${[['day', 'Daily'], ['week', 'Weekly'], ['month', 'Monthly'], ['custom', 'Custom range']].map(([k, l]) => `<option value="${k}" ${k === P ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div class="field" style="margin:0" id="rDateF"><label>Date</label><input type="date" id="rD" value="${today}"></div>
      <div class="field hidden" style="margin:0" id="rFromF"><label>From</label><input type="date" id="rFrom" value="${today}"></div>
      <div class="field hidden" style="margin:0" id="rToF"><label>To</label><input type="date" id="rTo" value="${today}"></div>
      <div class="field" style="margin:0"><label>Grade</label><select id="rG"><option value="">All</option></select></div>
      <div class="field" style="margin:0"><label>Cluster</label><select id="rC"><option value="">All</option></select></div>
      <div class="field" style="margin:0"><label>Section</label><select id="rS"><option value="">All sections</option></select></div>
      <button class="btn p" id="rGo">Generate</button>
    </div>
  </div>
  <div class="card glass" id="rSf2" style="margin-bottom:14px">
    <div class="row" style="align-items:center">
      <div class="grow" style="min-width:220px"><b style="font-size:15px">School Form 2 (SF2)</b><div class="help">Choose the section and date above. Excel and PDF contain the whole month.</div></div>
      <button class="btn p" data-k="xlsx">Save (Excel)</button>
      <button class="btn p" data-k="pdf">Save (PDF)</button>
      ${S.me.role === 'Viewer' ? '' : '<button class="btn p" data-k="send">Send to Adviser (SF2)</button>'}
    </div>
    <div class="help" id="sf2Msg"></div>
  </div>
  <div id="rOut"></div>`;
  $('#rSf2').onclick = e => { const b = e.target.closest('button[data-k]'); if (b) sf2Do(b.dataset.k); };
  const syncP = () => {
    const c = $('#rP').value === 'custom';
    $('#rDateF').classList.toggle('hidden', c); $('#rFromF').classList.toggle('hidden', !c); $('#rToF').classList.toggle('hidden', !c);
    S.reportPreset = $('#rP').value;
  };
  $('#rP').onchange = syncP; syncP();
  $('#rGo').onclick = runReport;
  try {
    S.opts = S.opts || await api('getFilterOptions');
    $('#rG').innerHTML += S.opts.grades.map(g => `<option>${esc(g)}</option>`).join('');
    $('#rC').innerHTML += S.opts.clusters.map(g => `<option>${esc(g)}</option>`).join('');
    const fillSec = () => {
      const g = $('#rG').value, c = $('#rC').value;
      $('#rS').innerHTML = '<option value="">All sections</option>' + S.opts.sections.filter(s => (!g || s.grade === g) && (!c || s.cluster === c)).map(s => `<option>${esc(s.name)}</option>`).join('');
    };
    $('#rG').onchange = fillSec; $('#rC').onchange = fillSec; fillSec();
    if (S.opts.sections.length === 1) $('#rS').value = S.opts.sections[0].name;
  } catch (e) { fail(e); }
  runReport();
}
const formParams = () => ({ period: $('#rP').value, date: $('#rD').value, from: $('#rFrom').value, to: $('#rTo').value, grade: $('#rG').value, cluster: $('#rC').value, section: $('#rS').value });
async function runReport() {
  const p = formParams();
  S.reportParams = p;
  $('#rOut').innerHTML = '<div class="loading">Generating report…</div>';
  try { S.report = await api('getReport', p); renderReport(); } catch (e) { S.report = null; $('#rOut').innerHTML = ''; fail(e); }
}
/* ============================ SF2: Save (Excel) / Save (PDF) / Send to Adviser ============================ */
function monthsOf(a, b) {
  const out = []; let [y, m] = a.split('-').map(Number); const end = b.slice(0, 7);
  for (let i = 0; i < 24; i++) { const k = y + '-' + String(m).padStart(2, '0'); if (k > end) break; out.push(k); if (++m > 12) { m = 1; y++; } }
  return out;
}
const dayList = a => a.map(x => new Date(x + 'T12:00:00').toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })).join(', ');
const nameList = (t, a) => a.length ? `<details class="sf2-d"><summary>${t} (${a.length})</summary><div>${a.map(esc).join('<br>')}</div></details>` : '';
function skipList(a) { const by = {}; a.forEach(x => (by[x.why] = by[x.why] || []).push(x.ymd)); return Object.keys(by).map(w => `<li>${esc(dayList(by[w]))}: ${esc(w)}</li>`).join(''); }
/** The section and dates on the screen. Uses the current filters even if Generate was not pressed again. */
async function sf2Params() {
  if (!$('#rS').value) { $('#rS').focus(); throw new Error('Choose a Section first. The SF2 is per section.'); }
  const now = formParams();
  if (JSON.stringify(now) !== JSON.stringify(S.reportParams) || !S.report) { await runReport(); if (!S.report) throw new Error('The report was not generated.'); }
  return { section: now.section, grade: now.grade, from: S.report.from, to: S.report.to };
}
async function sf2Do(kind) {
  if (S.sf2Busy) return;
  S.sf2Busy = true;
  const lock = on => $$('#rSf2 button').forEach(b => b.disabled = on);
  try {
    const p = await sf2Params(); lock(true);
    toast(kind === 'send' ? 'Checking the adviser’s SF2…' : 'Creating the SF2…');
    const months = monthsOf(p.from, p.to), list = [];
    for (const month of months) list.push(await api('getSf2', Object.assign({ month }, kind === 'send' ? p : { section: p.section, grade: p.grade })));
    if (kind === 'send') return sendModal(p, months, list);
    for (const d of list) SF2.download(await (kind === 'xlsx' ? SF2.excelBlob(d) : SF2.pdfBlob(d)), SF2.fileName(d) + '.' + kind);
    const L = list[list.length - 1], miss = [...new Set(list.flatMap(d => d.missing))], un = list.flatMap(d => d.unseen || []);
    $('#sf2Msg').innerHTML = `<b>Saved: ${esc(list.map(d => 'SF2 ' + d.key).join(', '))}</b>${L.linked ? '' : `<div>${esc(L.why)} The student list of SAFE was used instead.</div>`}` + (un.length ? '<div>The gate does not mark anyone absent. Learners not seen are left blank.</div>' + unseenList(un) : '') + nameList('No enrolled face yet', miss);
    toast('SF2 saved');
  } catch (e) { fail(e); } finally { S.sf2Busy = false; lock(false); }
}
const unseenList = a => a.length ? `<details class="sf2-d"><summary>Not seen at the gate, for the adviser to check (${a.length} ${a.length === 1 ? 'day' : 'days'})</summary>${a.map(x => `<div><b>${dayList([x.ymd])}</b> (${x.names.length}): ${x.names.map(esc).join('; ')}</div>`).join('')}</details>` : '';
function dayCounts(d) {
  const M = d.sf2.months[d.key], n = (o, x) => d.students.filter(s => ((o || {})[s.sid] || []).includes(x)).length;
  return d.days.map(y => { const l = n(M.lt, Number(y.slice(8))), u = ((d.unseen || []).find(z => z.ymd === y) || { names: [] }).names.length; return `<tr><td>${dayList([y])}</td><td>${l}</td><td>${d.students.length - l}</td><td>${u}</td></tr>`; });
}
function sendModal(p, months, list) {
  const bad = list.find(d => !d.linked);
  if (bad) {
    modal(`<h2>Cannot send yet</h2><p>${esc(bad.why)}</p><div class="row" style="justify-content:flex-end"><button class="btn p" id="snX">OK</button></div>`);
    $('#snX').onclick = closeModal; return;
  }
  const days = list.flatMap(d => d.days), sk = list.flatMap(d => d.skipped), uniq = k => [...new Set(list.flatMap(d => d[k]))].sort();
  const box = modal(`<h2>Send to Adviser (SF2)</h2>
    <div class="grid2" style="margin-bottom:10px"><div><span class="help">Adviser</span><br><b>${esc(list[0].school.adviser)}</b></div><div><span class="help">Section</span><br><b>Grade ${esc(list[0].school.grade)} – ${esc(list[0].school.section)}</b></div></div>
    <p><b>${days.length} ${days.length === 1 ? 'day' : 'days'} will be placed in the SF2 in DJC One Click</b></p>
    ${days.length ? `<div class="tablewrap" style="max-height:210px;margin-bottom:10px"><table class="t"><thead><tr><th>Day</th><th>Late (L)</th><th>Blank</th><th>Not seen at the gate</th></tr></thead><tbody>${list.flatMap(dayCounts).join('')}</tbody></table></div>` : ''}
    ${sk.length ? `<div class="help">Not included:</div><ul class="help sf2-ul">${skipList(sk)}</ul>` : ''}
    ${days.length ? '<p class="help">No X will be placed. L = late. Learners not seen at the gate are left blank and shaded light orange in One Click and One Tap (not printed). The adviser marks X if they are really absent. Days already recorded by the adviser are not replaced.</p>' : ''}
    ${list.some(d => d.includesToday) ? '<p class="help">Today is included. If more students arrive, press Send again later to update.</p>' : ''}
    ${unseenList(list.flatMap(d => d.unseen || []))}${nameList('No enrolled face yet', uniq('missing'))}${nameList('In SAFE but not in the adviser’s class list', uniq('notInOneClick'))}
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="btn" id="snX">${days.length ? 'Cancel' : 'Close'}</button>${days.length ? '<button class="btn p" id="snGo">Send to Adviser</button>' : ''}</div>`);
  $('#snX').onclick = closeModal;
  if ($('#snGo')) $('#snGo').onclick = async () => {
    $('#snGo').disabled = $('#snX').disabled = true; $('#snGo').textContent = 'Sending…';
    const sent = [];
    try {
      for (let i = 0; i < months.length; i++) if (list[i].days.length) sent.push(...(await api('sendSf2', Object.assign({ month: months[i] }, p))).sent);
      closeModal(); toast('Sent to the SF2 of ' + list[0].school.adviser);
      if ($('#sf2Msg')) $('#sf2Msg').innerHTML = `<b>Sent to ${esc(list[0].school.adviser)}: ${esc(dayList(sent))}</b><div>It will appear in the adviser’s SF2 in DJC One Click within 30 seconds and can be edited anytime.</div>` + unseenList(list.flatMap(d => d.unseen || []));
    } catch (e) { fail(e); if (document.body.contains(box)) { $('#snX').disabled = $('#snGo').disabled = false; $('#snGo').textContent = 'Send to Adviser'; } }
  };
}
function reportTitle(r) { const k = { day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', custom: '' }[r.period] || ''; return (k ? k + ' ' : '') + 'ATTENDANCE REPORT'; }
function reportRange(r) { return r.single ? longDate(r.from) : longDate(r.from) + ' – ' + longDate(r.to); }
function renderReport() {
  const r = S.report;
  let present = 0, late = 0, absent = 0;
  r.sections.forEach(s => { present += s.present; late += s.late; absent += s.absent; });
  const rate = present + absent ? (present / (present + absent) * 100).toFixed(1) : '0.0';
  const secTable = `<table class="t"><thead><tr><th>Grade</th><th>Cluster</th><th>Section</th><th>Students</th><th>Present</th><th>Late</th><th>Absent</th><th>Attendance %</th></tr></thead><tbody>
    ${r.sections.map(s => `<tr><td>${esc(s.grade)}</td><td>${esc(s.cluster)}</td><td><b>${esc(s.section)}</b></td><td>${s.students}</td><td>${s.present}</td><td>${s.late}</td><td>${s.absent}</td><td><b>${s.rate}%</b></td></tr>`).join('') || '<tr><td colspan="8" class="loading">No data</td></tr>'}</tbody></table>`;
  const stTable = r.single
    ? `<table class="t"><thead><tr><th>#</th><th>LRN</th><th>Name</th><th>Grade / Section</th><th>Time in</th><th>Status</th><th>Min. late</th><th>Time out</th><th>Out</th></tr></thead><tbody>
      ${r.rows.map((x, i) => `<tr><td>${i + 1}</td><td class="mono">${esc(x.lrn)}</td><td>${esc(x.name)}</td><td>${esc(x.grade)} ${esc(x.section)}</td><td>${t12(x.timeIn)}</td><td>${badge(x.inStatus)}</td><td>${x.minutesLate || ''}</td><td>${t12(x.timeOut)}</td><td>${badge(x.outStatus)}</td></tr>`).join('')}</tbody></table>`
    : `<table class="t"><thead><tr><th>#</th><th>LRN</th><th>Name</th><th>Grade / Section</th><th>Present</th><th>Late</th><th>Absent</th><th>Min. late</th><th>Early out</th></tr></thead><tbody>
      ${r.rows.map((x, i) => `<tr><td>${i + 1}</td><td class="mono">${esc(x.lrn)}</td><td>${esc(x.name)}</td><td>${esc(x.grade)} ${esc(x.section)}</td><td>${x.present}</td><td>${x.late ? '<span class="badge b-late">' + x.late + '</span>' : 0}</td><td>${x.absent ? '<span class="badge b-bad">' + x.absent + '</span>' : 0}</td><td>${x.minutesLate}</td><td>${x.earlyOut}</td></tr>`).join('')}</tbody></table>`;
  $('#rOut').innerHTML = `
  <div class="row" style="margin-bottom:12px;align-items:center">
    <div class="grow"><b style="font-size:16px">${reportTitle(r)}</b><div class="help">${reportRange(r)}${r.single ? '' : ' · ' + r.days.length + ' class day(s)'}${r.filters.section ? ' · Section ' + esc(r.filters.section) : ''}</div></div>
    <button class="btn p" id="rPrev">${ic('print')} Print preview</button>
    <button class="btn" id="rExp">Export to Google Sheets</button>
    <button class="btn" id="rCsv">Download CSV</button>
  </div>
  <div class="tiles">
    <div class="tile glass"><div class="k">Students</div><div class="v">${r.rows.length}</div></div>
    <div class="tile glass"><div class="k">${r.single ? 'Present' : 'Present (days)'}</div><div class="v" style="color:var(--ok)">${present}</div></div>
    <div class="tile glass"><div class="k">${r.single ? 'Late' : 'Late (days)'}</div><div class="v" style="color:var(--late)">${late}</div></div>
    <div class="tile glass"><div class="k">${r.single ? 'Absent' : 'Absent (days)'}</div><div class="v" style="color:var(--bad)">${absent}</div></div>
    <div class="tile glass"><div class="k">Attendance rate</div><div class="v">${rate}%</div></div>
    ${S.me.role === 'Adviser' ? '' : `<div class="tile glass"><div class="k">Unrecognized faces</div><div class="v" style="color:var(--bad)">${r.unrecognized || 0}</div></div>`}
  </div>
  <div class="card glass" style="margin-bottom:14px"><h3>Per section</h3><div class="tablewrap" style="max-height:300px">${secTable}</div></div>
  <div class="card glass"><h3>Per student</h3><div class="tablewrap">${stTable}</div></div>`;
  $('#rPrev').onclick = printPreview;
  $('#rCsv').onclick = downloadCsv;
  $('#rExp').onclick = async () => {
    $('#rExp').disabled = true; toast('Exporting…');
    try { const url = await api('exportReport', S.reportParams); window.open(url, '_blank'); toast('Exported to Google Sheets'); }
    catch (e) { fail(e); } finally { $('#rExp').disabled = false; }
  };
}
function downloadCsv() {
  const r = S.report;
  const rows = r.single
    ? [['LRN', 'Name', 'Sex', 'Grade', 'Cluster', 'Section', 'Time In', 'Status', 'Minutes Late', 'Time Out', 'Out Status']].concat(r.rows.map(x => [x.lrn, x.name, x.sex, x.grade, x.cluster, x.section, x.timeIn, x.inStatus, x.minutesLate, x.timeOut, x.outStatus]))
    : [['LRN', 'Name', 'Sex', 'Grade', 'Cluster', 'Section', 'Present', 'Late', 'Absent', 'Minutes Late', 'Early Out'].concat(r.days)].concat(r.rows.map(x => [x.lrn, x.name, x.sex, x.grade, x.cluster, x.section, x.present, x.late, x.absent, x.minutesLate, x.earlyOut].concat(x.marks)));
  const csv = '\ufeff' + rows.map(rw => rw.map(v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"').join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = 'Attendance_' + r.from + (r.single ? '' : '_to_' + r.to) + (r.filters.section ? '_' + r.filters.section : '') + '.csv';
  document.body.appendChild(a); a.click(); a.remove();
}
function printPreview() {
  const r = S.report, land = !r.single;
  const filt = [r.filters.grade, r.filters.cluster, r.filters.section ? 'Section ' + r.filters.section : ''].filter(Boolean).join(' · ') || 'All grade levels and sections';
  let body;
  if (r.single) {
    body = `<table><thead><tr><th>#</th><th>LRN</th><th>Name of Learner</th><th>Sex</th><th>Grade / Cluster / Section</th><th>Time In</th><th>Status</th><th>Min. Late</th><th>Time Out</th><th>Remarks</th></tr></thead><tbody>
      ${r.rows.map((x, i) => `<tr><td class="c">${i + 1}</td><td class="c">${esc(x.lrn)}</td><td>${esc(x.name)}</td><td class="c">${esc(x.sex)}</td><td>${esc([x.grade, x.cluster, x.section].join(' / '))}</td><td class="c">${t12(x.timeIn)}</td><td class="c">${esc(x.inStatus)}</td><td class="c">${x.minutesLate || ''}</td><td class="c">${t12(x.timeOut)}</td><td class="c">${esc(x.outStatus)}</td></tr>`).join('')}</tbody></table>`;
  } else {
    const showDays = r.days.length <= 31;
    body = `<table><thead><tr><th>#</th><th>LRN</th><th>Name of Learner</th><th>Section</th>
      ${showDays ? r.days.map(d => `<th class="c">${Number(d.substring(8))}</th>`).join('') : ''}<th>P</th><th>L</th><th>A</th><th>Min. Late</th></tr></thead><tbody>
      ${r.rows.map((x, i) => `<tr><td class="c">${i + 1}</td><td class="c">${esc(x.lrn)}</td><td>${esc(x.name)}</td><td>${esc(x.section)}</td>
        ${showDays ? x.marks.map(m => `<td class="c" style="${m === 'A' ? 'color:#c00;font-weight:700' : m === 'L' ? 'color:#b36b00;font-weight:700' : ''}">${m === 'P' ? '✓' : m}</td>`).join('') : ''}
        <td class="c">${x.present}</td><td class="c">${x.late}</td><td class="c">${x.absent}</td><td class="c">${x.minutesLate}</td></tr>`).join('')}</tbody></table>
      <div style="margin-top:6px;font-size:9.5px">Legend: ✓ present on time · L late · A absent</div>`;
  }
  const secSum = r.filters.section ? '' : `<div style="font-weight:700;margin:4px 0">Summary per section</div><table style="margin-bottom:12px"><thead><tr><th>Grade</th><th>Cluster</th><th>Section</th><th>Students</th><th>Present</th><th>Late</th><th>Absent</th><th>Attendance %</th></tr></thead><tbody>
    ${r.sections.map(s => `<tr><td>${esc(s.grade)}</td><td>${esc(s.cluster)}</td><td>${esc(s.section)}</td><td class="c">${s.students}</td><td class="c">${s.present}</td><td class="c">${s.late}</td><td class="c">${s.absent}</td><td class="c">${s.rate}%</td></tr>`).join('')}</tbody></table>`;
  const offs = r.officers || [];
  const preparer = offs.length ? offs.map(o => o.name).join(', ') : ((S.sess && S.sess.name) || S.me.email);
  const prepPos = offs.length === 1 ? (offs[0].position || 'Attendance Officer of the Day') : (offs.length ? 'Attendance Officer(s) of the Day' : '');
  const wrap = document.createElement('div');
  wrap.className = 'pp-wrap';
  wrap.innerHTML = `<div class="pp-bar"><button class="btn p" id="ppPrint">${ic('print')} Print</button><button class="btn" id="ppClose" style="color:#fff">Close preview</button></div>
  <div class="paper ${land ? 'landscape' : 'portrait'}">
    <style>@page{size:${land ? 'A4 landscape' : 'A4 portrait'};margin:8mm}</style>
    <div class="ph-head"><img src="${LOGO}"><div class="c">
      <div class="a">Republic of the Philippines</div><div class="a"><b>Department of Education</b></div>
      <div class="a">National Capital Region · Schools Division Office of Las Piñas City</div>
      <div class="b">${esc(S.boot.schoolName)}</div></div></div>
    <div class="ph-title">${reportTitle(r)}</div>
    <div class="ph-sub">${reportRange(r)} · ${esc(filt)}</div>
    ${secSum}${body}
    <div class="sign">
      <div>Prepared by:<div class="ln">${esc(preparer)}</div><div>${esc(prepPos)}</div></div>
      <div>Noted by:<div class="ln">${esc(S.boot.principalName || '______________________')}</div><div>${esc(S.boot.principalPosition || '')}</div></div>
    </div>
    <div style="margin-top:18px;font-size:9px;color:#555">Generated by ${esc(S.boot.appName)} on ${esc(r.generatedAt)}</div>
  </div>`;
  document.body.appendChild(wrap);
  $('#ppPrint').onclick = () => {
    if (window.DJCPrint) DJCPrint.next({ name: reportTitle(r) + ' ' + reportRange(r) });
    window.print();
  };
  $('#ppClose').onclick = () => wrap.remove();
}

/* ============================ USERS (Owner) ============================ */
async function viewUsers() {
  $('#main').innerHTML = pageHead('Users', 'Approve or decline access requests from ' + DOMAINS.map(d => '@' + d).join(' / ') + ' accounts.') + '<div class="loading">Loading users…</div>';
  try { renderUsers(await api('getUsers')); } catch (e) { fail(e); }
}
function renderUsers(list) {
  const pend = list.filter(u => u.Status === 'Pending');
  S.pending = pend.length; renderSide();
  const ROLES = ['Officer', 'Adviser', 'Guard', 'Admin', 'Viewer'];
  const roleSel = (cur, id) => `<select data-role="${esc(id)}">${ROLES.map(r => `<option ${cur === r ? 'selected' : ''}>${r}</option>`).join('')}</select>`;
  const secIn = (u) => `<input data-sec="${esc(u.Email)}" value="${esc(u.Sections || '')}" placeholder="Advisory section(s)" style="width:160px">`;
  $('#main').innerHTML = pageHead('Users', 'Approve or decline access requests from ' + DOMAINS.map(d => '@' + d).join(' / ') + ' accounts.') + `
  <div class="card glass" style="margin-bottom:14px"><h3>Pending requests <span class="badge b-late">${pend.length}</span></h3>
    ${pend.length ? `<div class="tablewrap"><table class="t"><thead><tr><th>Name</th><th>Email</th><th>Position</th><th>Requested</th><th>Role</th><th>Advisory</th><th></th></tr></thead><tbody>
    ${pend.map(u => `<tr><td><b>${esc(u.Name)}</b></td><td>${esc(u.Email)}</td><td>${esc(u.Position)}</td><td class="help">${esc(u.RequestedAt)}</td><td>${roleSel('Officer', u.Email)}</td><td>${secIn(u)}</td>
      <td style="white-space:nowrap"><button class="btn sm p" data-ap="${esc(u.Email)}">Approve</button> <button class="btn sm r" data-de="${esc(u.Email)}">Decline</button></td></tr>`).join('')}</tbody></table></div>` : '<div class="help">No pending requests.</div>'}
  </div>
  <div class="card glass"><h3>All users</h3>
    <div class="help" style="margin-bottom:10px"><b>Officer</b> – gate scanner only on assigned days · <b>Adviser</b> – sees and enrolls only their advisory section(s), and their reports · <b>Guard</b> – gate scanner any day · <b>Admin</b> – scanner, all students &amp; faces, reports · <b>Viewer</b> – reports only. For an Adviser, type the section name(s) exactly as in Students, separated by commas.</div>
    <div class="tablewrap"><table class="t"><thead><tr><th>Name</th><th>Email</th><th>Position</th><th>Role</th><th>Advisory</th><th>Status</th><th></th></tr></thead><tbody>
    ${list.filter(u => u.Status !== 'Pending').map(u => `<tr><td>${esc(u.Name)}</td><td>${esc(u.Email)}</td><td>${esc(u.Position)}</td><td>${roleSel(u.Role, u.Email)}</td><td>${secIn(u)}</td><td>${badge(u.Status)}</td>
      <td style="white-space:nowrap">${u.Status === 'Approved' ? `<button class="btn sm" data-ap="${esc(u.Email)}">Update</button> <button class="btn sm r" data-di="${esc(u.Email)}">Disable</button>` : `<button class="btn sm p" data-ap="${esc(u.Email)}">Approve</button>`}</td></tr>`).join('') || '<tr><td colspan="7" class="loading">No users yet.</td></tr>'}</tbody></table></div>
  </div>`;
  $('#main').onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    const d = b.dataset, email = d.ap || d.de || d.di; if (!email) return;
    const role = ($$('select[data-role]').find(x => x.dataset.role === email) || {}).value;
    const secs = ($$('input[data-sec]').find(x => x.dataset.sec === email) || {}).value || '';
    const status = d.ap ? 'Approved' : d.de ? 'Declined' : 'Disabled';
    if (status !== 'Approved' && !confirm((status === 'Declined' ? 'Decline ' : 'Disable ') + email + '?')) return;
    b.disabled = true;
    try { renderUsers(await api('setUserStatus', email, status, role, secs)); toast(email + ' → ' + status); } catch (err) { fail(err); b.disabled = false; }
  };
}

/* ============================ SETTINGS (Owner) ============================ */
async function viewSettings() {
  $('#main').innerHTML = pageHead('Settings', 'Official time, recognition and notifications.') + '<div class="loading">Loading settings…</div>';
  try { renderSettings(await api('getSettings')); } catch (e) { fail(e); }
}
function renderSettings(d) {
  const s = d.settings;
  const inp = (k, l, type, help) => `<div class="field"><label>${l}</label><input id="set_${k}" type="${type || 'text'}" value="${esc(s[k])}" ${type === 'number' ? 'step="any"' : ''}>${help ? '<span class="help">' + help + '</span>' : ''}</div>`;
  const chk = (k, l) => `<label style="display:flex;gap:9px;align-items:center;margin:7px 0;font-weight:600"><input type="checkbox" id="set_${k}" ${String(s[k]) === 'true' ? 'checked' : ''}> ${l}</label>`;
  const week = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
  const dayName = { MON: 'Monday', TUE: 'Tuesday', WED: 'Wednesday', THU: 'Thursday', FRI: 'Friday', SAT: 'Saturday', SUN: 'Sunday' };
  const sch = d.schedule;
  const wkRows = week.map(k => sch.find(r => r.Key === k) || { Key: k, TimeIn: '07:00', TimeOut: '17:00', ClassDay: 'FALSE', Note: '' });
  const ovRows = sch.filter(r => /^\d{4}-/.test(r.Key)).sort((a, b) => a.Key.localeCompare(b.Key));
  const schRow = (r, isDate) => `<tr class="schr">
    <td>${isDate ? `<input type="date" class="sk" value="${esc(r.Key)}">` : `<input type="hidden" class="sk" value="${r.Key}"><b>${dayName[r.Key]}</b>`}</td>
    <td><input type="checkbox" class="sc" ${String(r.ClassDay).toUpperCase() === 'TRUE' ? 'checked' : ''}></td>
    <td><input type="time" class="si" value="${esc(r.TimeIn)}"></td><td><input type="time" class="so" value="${esc(r.TimeOut)}"></td>
    <td><input class="sn" value="${esc(r.Note)}" placeholder="${isDate ? 'Holiday / Half day' : ''}"></td>
    <td>${isDate ? '<button class="btn sm r" data-rm="1">✕</button>' : ''}</td></tr>`;
  $('#main').innerHTML = pageHead('Settings', 'Official time, recognition and notifications.') + `
  <div class="set-grid">
    <div class="card glass"><h3>Official time in / time out per day</h3>
      <div class="help" style="margin-bottom:10px">Only the Owner can change this. Students scanned after <b>Time in + grace period</b> are LATE. Each student has one time in and one time out per day. In Auto mode, time out is accepted from the official <b>Time out</b>; for early dismissal or half day, use <b>Time OUT</b> in the Gate Scanner.</div>
      <div class="tablewrap" style="max-height:none"><table class="t"><thead><tr><th>Day</th><th>Class</th><th>Time in</th><th>Time out</th><th>Note</th><th></th></tr></thead>
      <tbody id="schBody">${wkRows.map(r => schRow(r, false)).join('')}</tbody></table></div>
      <h3 style="margin-top:18px">Special dates</h3>
      <div class="help" style="margin-bottom:10px">Holidays, suspensions, half days or Saturday classes. A special date overrides the weekday.</div>
      <div class="tablewrap" style="max-height:none"><table class="t"><thead><tr><th>Date</th><th>Class</th><th>Time in</th><th>Time out</th><th>Note</th><th></th></tr></thead>
      <tbody id="ovBody">${ovRows.map(r => schRow(r, true)).join('')}</tbody></table></div>
      <div class="row" style="margin-top:12px;justify-content:space-between"><button class="btn" id="ovAdd">${ic('plus')} Add special date</button><button class="btn p" id="schSave">Save schedule</button></div>
      <div style="margin-top:12px">${inp('graceMinutes', 'Grace period (minutes)', 'number', '0 = late right after the official time in.')}</div>
    </div>
    <div>
      <div class="card glass" style="margin-bottom:14px"><h3>School</h3>
        ${inp('schoolName', 'School name')}${inp('appName', 'App name')}
        <div class="grid2">${inp('principalName', 'Principal (for “Noted by”)')}${inp('principalPosition', 'Position')}</div>
      </div>
      <div class="card glass" style="margin-bottom:14px"><h3>DJC One Click (SF2)</h3>
        ${inp('oneClickDb', 'Link of the Google Sheet “DJC One Click Database”', 'text', 'Open the Sheet in Google Drive, copy the link and paste it here.')}
        <div class="row" style="justify-content:flex-end"><button class="btn p" id="ocTest">Save and test connection</button></div>
        <div class="help" id="ocOut"></div>
      </div>
      <div class="card glass" style="margin-bottom:14px"><h3>Face recognition</h3>
        <div class="grid2">
          ${inp('faceThreshold', 'Match threshold (0.40–0.70)', 'number', 'Higher = stricter. Default 0.50. Raise it if a wrong name appears.')}
          ${inp('faceMargin', 'Margin vs next student', 'number', 'Best match must beat the 2nd best by this much (0.05).')}
          ${inp('confirmFrames', 'Confirm frames', 'number', 'How many frames must match before the name appears (3 or more).')}
          ${inp('cooldownMinutes', 'Minutes from time in to time out', 'number', 'Only one time in and one time out per day.')}
          ${inp('antispoofMin', 'Anti-spoof minimum (0–1)', 'number', 'Lower it if real students are rejected.')}
        </div>
        ${chk('antispoof', 'Block photos / phone screens (anti-spoof)')}
        ${chk('recordUnknown', 'Record unrecognized faces (visitors / not enrolled)')}
        ${inp('unknownCooldownMinutes', 'Record the same unrecognized person again after (minutes)', 'number')}
      </div>
      <div class="card glass"><h3>Parent notifications</h3>
        ${chk('notifyEmail', 'Send email to parent (free)')}${chk('notifyOnIn', 'Notify on Time In')}${chk('notifyOnOut', 'Notify on Time Out')}
        <div class="help" style="margin:4px 0 10px">Emails remaining today: <b>${d.emailQuota}</b>. Sent by the background job about once a minute.</div>
        ${chk('notifySms', 'Send SMS (optional, paid — Semaphore)')}
        <div class="grid2">${inp('smsApiKey', 'Semaphore API key', 'password')}${inp('smsSender', 'Sender name (approved)')}</div>
        <div class="row" style="justify-content:flex-end"><button class="btn p" id="setSave">Save settings</button></div>
      </div>
    </div>
  </div>`;
  $('#ovAdd').onclick = () => $('#ovBody').insertAdjacentHTML('beforeend', schRow({ Key: S.boot.today, TimeIn: '', TimeOut: '', ClassDay: 'FALSE', Note: 'Holiday' }, true));
  $('#ovBody').onclick = e => { if (e.target.dataset.rm) e.target.closest('tr').remove(); };
  $('#schSave').onclick = async () => {
    const rows = $$('.schr').map(tr => ({ Key: $('.sk', tr).value, ClassDay: $('.sc', tr).checked, TimeIn: $('.si', tr).value, TimeOut: $('.so', tr).value, Note: $('.sn', tr).value })).filter(r => r.Key);
    try { await api('saveSettings', { graceMinutes: $('#set_graceMinutes').value }); renderSettings(await api('saveSchedule', rows)); DB = null; toast('Schedule saved'); }
    catch (e) { fail(e); }
  };
  $('#ocTest').onclick = async () => {
    const b = $('#ocTest'); b.disabled = true; $('#ocOut').textContent = 'Connecting…';
    try {
      await api('saveSettings', { oneClickDb: $('#set_oneClickDb').value.trim() });
      const r = await api('testOneClick');
      $('#ocOut').innerHTML = '<b style="color:var(--ok)">Connected: ' + esc(r.name) + '</b><br>' + (r.classes.map(c => 'Grade ' + esc(c.grade) + ' ' + esc(c.section) + ' · ' + esc(c.adviser) + ' · ' + c.learners + ' learners' + (c.inSafe ? '' : ' <span style="color:var(--late)">(this section is not in SAFE yet)</span>')).join('<br>') || 'No class with a section and learners yet.');
    } catch (e) { $('#ocOut').innerHTML = '<b style="color:var(--bad)">' + esc(e.message) + '</b>'; } finally { b.disabled = false; }
  };
  $('#setSave').onclick = async () => {
    const o = {};
    ['schoolName', 'appName', 'principalName', 'principalPosition', 'faceThreshold', 'faceMargin', 'oneClickDb', 'unknownCooldownMinutes', 'confirmFrames', 'cooldownMinutes', 'antispoofMin', 'smsApiKey', 'smsSender', 'graceMinutes'].forEach(k => o[k] = $('#set_' + k).value);
    ['antispoof', 'recordUnknown', 'notifyEmail', 'notifyOnIn', 'notifyOnOut', 'notifySms'].forEach(k => o[k] = $('#set_' + k).checked ? 'true' : 'false');
    try {
      renderSettings(await api('saveSettings', o)); DB = null;
      Object.assign(S.boot, { schoolName: o.schoolName, appName: o.appName, principalName: o.principalName, principalPosition: o.principalPosition });
      renderSide(); toast('Settings saved');
    } catch (e) { fail(e); }
  };
}

/* ============================ 2nd MONITOR DISPLAY ============================ */
const DISP = { ch: ('BroadcastChannel' in window) ? new BroadcastChannel('sg-display') : null, win: null };
/* Sends to the 2nd-monitor window through 3 routes, so it works however the window was opened
   (Display button, new tab, or typed URL) as long as it is the same browser. */
function sendDisplay(msg) {
  msg = Object.assign({ id: msg.type + Date.now() + Math.random() }, msg);
  try { if (DISP.ch) DISP.ch.postMessage(msg); } catch (e) { }
  try { if (DISP.win && !DISP.win.closed) DISP.win.postMessage(msg, location.origin); } catch (e) { }
  if (msg.type !== 'hb') { try { localStorage.setItem('sg_disp_msg', JSON.stringify(msg)); } catch (e) { /* photo too large for storage: other routes still work */ } }
}
function attachLive() {
  try { if (DISP.win && !DISP.win.closed && DISP.win.attachStream) DISP.win.attachStream(G.running ? G.stream : null); } catch (e) { }
}
setInterval(() => { if (S.view === 'gate') { sendDisplay({ type: 'hb', running: G.running }); attachLive(); } }, 2000);
if (DISP.ch) DISP.ch.onmessage = e => { if (e.data && e.data.type === 'hello') { sendDisplay(displayInfo()); attachLive(); } };
window.addEventListener('message', e => { if (e.origin === location.origin && e.data && e.data.type === 'hello') { sendDisplay(displayInfo()); attachLive(); } });
function displayInfo() {
  return { type: 'info', schoolName: S.boot && S.boot.schoolName, appName: S.boot && S.boot.appName,
    schedule: DB && DB.schedule, officers: (S.boot && S.boot.officersToday) || [] };
}
/** Opens display.html; on Chrome/Edge with 2 monitors it is placed on the other screen. */
async function openDisplay() {
  let feat = 'popup,width=1280,height=720';
  try {
    if ('getScreenDetails' in window) {
      const sd = await window.getScreenDetails();
      const other = sd.screens.find(x => x !== sd.currentScreen);
      if (other) feat = `popup,left=${other.availLeft},top=${other.availTop},width=${other.availWidth},height=${other.availHeight}`;
    }
  } catch (e) { /* permission denied: open normally */ }
  DISP.win = window.open('display.html', 'sgDisplay', feat);
  if (!DISP.win) return toast('Pop-up blocked. Allow pop-ups for this site, then press Display again.', true);
  setTimeout(() => { sendDisplay(displayInfo()); attachLive(); }, 1200);
  toast('Display opened. Drag it to the 2nd monitor if needed, then click it once for full screen.');
}

/* ============================ OFFICER OF THE DAY (Owner) ============================ */
async function viewOfficers() {
  const t = S.boot.today, d = new Date(t + 'T12:00:00');
  const mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  const end = new Date(mon); end.setDate(mon.getDate() + 27);
  const ymd = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  S.ofView = S.ofView || { from: ymd(mon), to: ymd(end) };
  $('#main').innerHTML = pageHead('Officer of the Day', 'Assign who runs the gate scanner each day. Their name appears as “Prepared by” in reports.') + '<div class="loading">Loading…</div>';
  try { renderOfficers(await api('getOfficers', S.ofView.from, S.ofView.to)); } catch (e) { fail(e); }
}
function renderOfficers(d) {
  const V = S.ofView;
  const byDate = {};
  d.rows.forEach(r => (byDate[r.Date] = byDate[r.Date] || []).push(r));
  const days = [];
  for (let x = new Date(V.from + 'T12:00:00'); ; x.setDate(x.getDate() + 1)) {
    const k = x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
    if (k > V.to) break; days.push({ k, dow: x.toLocaleDateString('en-PH', { weekday: 'short' }), day: x.getDate(), mon: x.toLocaleDateString('en-PH', { month: 'short' }) });
  }
  const users = d.users;
  $('#main').innerHTML = pageHead('Officer of the Day', 'Assign who runs the gate scanner each day. Their name appears as “Prepared by” in reports.') + `
  <div class="of-grid">
    <div class="card glass"><h3>${ic('cal')} Assign officer</h3>
      <div class="field"><label>Officer name</label><input id="ofName" list="ofUsers" placeholder="Type a name or choose a user"><datalist id="ofUsers">${users.map(u => `<option value="${esc(u.name)}">${esc(u.email)} · ${esc(u.role)}</option>`).join('')}</datalist>
        <span class="help" id="ofHint">You can type any name. Choosing an approved user also lets them open the Gate Scanner on those days.</span></div>
      <div class="field"><label>Position</label><input id="ofPos" placeholder="e.g. Teacher III"></div>
      <div class="grid2"><div class="field"><label>From</label><input type="date" id="ofF" value="${d.today}"></div><div class="field"><label>To</label><input type="date" id="ofT" value="${d.today}"></div></div>
      <label style="display:flex;gap:9px;align-items:center;margin:4px 0 12px;font-weight:600"><input type="checkbox" id="ofC" checked> Class days only (skip weekends/holidays)</label>
      <button class="btn p" id="ofAdd" style="width:100%;justify-content:center">${ic('plus')} Assign</button>
    </div>
    <div class="card glass" style="min-width:0">
      <div class="row" style="margin-bottom:12px;align-items:center"><h3 style="margin:0" class="grow">Schedule</h3>
        <input type="date" id="ofVF" value="${V.from}"><span class="help">to</span><input type="date" id="ofVT" value="${V.to}"><button class="btn sm" id="ofGo">Show</button></div>
      <div class="cal7">
        ${days.map(x => `<div class="glass calday ${x.k === d.today ? 'today' : ''}">
          <div class="cal-h"><span>${x.dow}</span><span>${x.mon} ${x.day}</span></div>
          ${(byDate[x.k] || []).map(r => `<div class="cal-o"><span title="${esc(r.Email || 'Typed name')}">${esc(r.Name)}${r.Email ? '' : '<small class="help" style="display:block;font-weight:600">typed name</small>'}</span><button data-rm="${esc(r.Date)}|${esc(r.Email || r.Name)}" aria-label="Remove">✕</button></div>`).join('')}
        </div>`).join('')}
      </div>
    </div>
  </div>`;
  const findUser = () => users.find(u => u.name.toLowerCase() === $('#ofName').value.trim().toLowerCase());
  $('#ofName').oninput = () => {
    const u = findUser();
    $('#ofHint').textContent = u ? 'Approved user: ' + u.email + ' (' + u.role + ')' : 'Typed name (will appear in reports only).';
    if (u && !$('#ofPos').value) $('#ofPos').value = u.position || '';
  };
  $('#ofAdd').onclick = async () => {
    const u = findUser(), nm = $('#ofName').value.trim();
    if (!nm) return toast('Type the officer’s name.', true);
    $('#ofAdd').disabled = true;
    try { renderOfficers(await api('assignOfficer', { email: u ? u.email : '', name: nm, position: $('#ofPos').value.trim(), from: $('#ofF').value, to: $('#ofT').value, classDaysOnly: $('#ofC').checked, viewFrom: V.from, viewTo: V.to })); toast('Officer assigned'); }
    catch (e) { fail(e); $('#ofAdd').disabled = false; }
  };
  $('#ofGo').onclick = () => { S.ofView = { from: $('#ofVF').value, to: $('#ofVT').value }; viewOfficers(); };
  $('#main').onclick = async e => {
    const b = e.target.closest('button[data-rm]'); if (!b) return;
    const ix = b.dataset.rm.indexOf('|');
    try { renderOfficers(await api('removeOfficer', b.dataset.rm.slice(0, ix), b.dataset.rm.slice(ix + 1), V.from, V.to)); } catch (err) { fail(err); }
  };
}

/* ============================ FACE DATABASE: people who are not enrolled (Owner/Admin) ============================ */
const UNK_STATUS = ['Pending', 'Visitor', 'Student – not enrolled', 'Staff', 'Resolved'];
const unkOpts = cur => UNK_STATUS.map(x => `<option ${x === cur ? 'selected' : ''}>${x}</option>`).join('');
function unkHead(right) {
  return pageHead('Face Database', 'People who entered the gate and are not registered students: guests, visitors and students without an enrolled face.', right || '') +
    `<div class="seg" id="ukTabs" style="margin-bottom:14px"><button data-t="people" class="${S.unkTab !== 'log' ? 'on' : ''}">Faces</button><button data-t="log" class="${S.unkTab === 'log' ? 'on' : ''}">Entry log</button></div>`;
}
function bindTabs() { $('#ukTabs').onclick = e => { const t = e.target.dataset.t; if (!t) return; S.unkTab = t; viewUnknown(); }; }
async function viewUnknown() {
  $('#main').onclick = null;
  $('#main').innerHTML = unkHead() + '<div class="loading">Loading…</div>'; bindTabs();
  const tab = S.unkTab;
  try {
    if (tab === 'log') { S.unkView = S.unkView || { from: S.boot.today, to: S.boot.today }; const d = await api('getUnknown', S.unkView.from, S.unkView.to); if (S.view === 'unknown' && S.unkTab === tab) renderUnknown(d); }
    else { S.ppl = S.ppl || { q: '', status: '', offset: 0 }; const d = await api('getPeople', S.ppl); if (S.view === 'unknown' && S.unkTab === tab) renderPeople(d); }
  } catch (e) { fail(e); }
}
function renderPeople(d) {
  const Q = S.ppl, end = d.offset + d.rows.length, n = k => d.counts[k] || 0;
  $('#main').innerHTML = unkHead() + `
  <div class="tiles">
    <div class="tile glass"><div class="k">People seen</div><div class="v">${d.all}</div></div>
    <div class="tile glass"><div class="k">Not identified yet</div><div class="v" style="color:var(--late)">${n('Pending')}</div></div>
    <div class="tile glass"><div class="k">Visitors</div><div class="v" style="color:var(--info)">${n('Visitor')}</div></div>
    <div class="tile glass"><div class="k">Students not enrolled</div><div class="v" style="color:var(--bad)">${n('Student – not enrolled')}</div></div>
  </div>
  <div class="card glass" style="margin-bottom:14px"><div class="row">
    <div class="field grow" style="margin:0;min-width:180px"><label>Search</label><input id="ppQ" value="${esc(Q.q)}" placeholder="Name, note or ID (P-0001)"></div>
    <div class="field" style="margin:0"><label>Status</label><select id="ppS"><option value="">All</option>${unkOpts(Q.status)}</select></div>
    <button class="btn p" id="ppGo">Search</button></div></div>
  <div class="unk-grid">
    ${d.rows.map(r => `<div class="card glass unk-card" data-id="${esc(r.ID)}">
      <div class="unk-ph">${r.Photo ? `<img src="${esc(r.Photo)}" alt="">` : ic('alert')}</div>
      <div class="unk-b">
        <div class="unk-top"><b>${esc(r.Name || 'Not registered yet')}</b>${badge(r.Status)}</div>
        <div class="help">${esc(r.ID)} · Seen ${r.Visits} ${Number(r.Visits) === 1 ? 'time' : 'times'}<br>First: ${esc(longDate(r.FirstSeen.slice(0, 10)))}, ${t12(r.FirstSeen.slice(11))}<br>Last: ${esc(longDate(r.LastSeen.slice(0, 10)))}, ${t12(r.LastSeen.slice(11))}</div>
        <div class="field" style="margin:8px 0 6px"><label>Name</label><input data-f="name" value="${esc(r.Name)}" placeholder="Full name"></div>
        <div class="field" style="margin:0 0 6px"><label>Who is this?</label><select data-f="status">${unkOpts(r.Status)}</select></div>
        <div class="field" style="margin:0 0 8px"><label>Note</label><input data-f="note" value="${esc(r.Note)}" placeholder="Purpose of visit, with whom…"></div>
        <div class="row"><button class="btn sm p" data-a="save">Save</button><button class="btn sm r" data-a="del">Delete</button></div>
      </div></div>`).join('') || '<div class="card glass"><div class="help">No records found.</div></div>'}
  </div>
  <div class="row" style="margin-top:14px;align-items:center;justify-content:center"><button class="btn sm" id="ppPrev" ${d.offset ? '' : 'disabled'}>Previous</button><span class="help">${d.total ? d.offset + 1 : 0}–${end} of ${d.total}</span><button class="btn sm" id="ppNext" ${end < d.total ? '' : 'disabled'}>Next</button></div>`;
  bindTabs();
  const go_ = off => { S.ppl = { q: $('#ppQ').value.trim(), status: $('#ppS').value, offset: off }; viewUnknown(); };
  $('#ppGo').onclick = () => go_(0); $('#ppS').onchange = () => go_(0); $('#ppQ').onkeydown = e => { if (e.key === 'Enter') go_(0); };
  $('#ppPrev').onclick = () => go_(Math.max(0, d.offset - 48)); $('#ppNext').onclick = () => go_(end);
  $('#main').onclick = async e => {
    const b = e.target.closest('button[data-a]'); if (!b) return;
    const card = b.closest('.unk-card'), id = card.dataset.id, val = k => $(`[data-f="${k}"]`, card).value.trim();
    if (b.dataset.a === 'del' && !confirm('Delete ' + id + '? The face, photo and entry log of this person will be deleted. This cannot be undone.')) return;
    b.disabled = true;
    try {
      if (b.dataset.a === 'del') await api('deletePerson', id); else await api('updatePerson', id, { name: val('name'), status: val('status'), note: val('note') });
      DB = null; toast(b.dataset.a === 'del' ? id + ' deleted' : 'Saved'); viewUnknown();
    } catch (err) { fail(err); b.disabled = false; }
  };
}
function renderUnknown(list) {
  const V = S.unkView;
  if (V.from === S.boot.today && V.to === S.boot.today) { S.unkToday = list.filter(r => r.Status === 'Pending').length; renderSide(); }
  const cnt = st => list.filter(r => r.Status === st).length;
  $('#main').innerHTML = unkHead(`
    <div class="row" style="align-items:center"><input type="date" id="ukF" value="${V.from}"><span class="help">to</span><input type="date" id="ukT" value="${V.to}"><button class="btn" id="ukGo">Show</button></div>`) + `
  <div class="tiles">
    <div class="tile glass"><div class="k">Recorded</div><div class="v">${list.length}</div></div>
    <div class="tile glass"><div class="k">Pending review</div><div class="v" style="color:var(--late)">${cnt('Pending')}</div></div>
    <div class="tile glass"><div class="k">Visitors</div><div class="v" style="color:var(--info)">${cnt('Visitor')}</div></div>
    <div class="tile glass"><div class="k">Students not enrolled</div><div class="v" style="color:var(--bad)">${cnt('Student – not enrolled')}</div></div>
  </div>
  <div class="unk-grid">
    ${list.map(r => `<div class="card glass unk-card" data-id="${esc(r.ID)}">
      <div class="unk-ph">${r.Photo ? `<img src="${esc(r.Photo)}" alt="">` : ic('alert')}</div>
      <div class="unk-b">
        <div class="unk-top"><b>${esc(r.Name || (r.PersonID ? 'Not registered yet' : 'Unknown'))}</b>${badge(r.Status)}</div>
        <div class="help">${esc(longDate(r.Date))} · ${t12(r.Time)} · ${esc(r.Device || 'Gate')}${r.PersonID ? '<br>' + esc(r.PersonID) + ' · seen ' + (r.Visits || 1) + (Number(r.Visits || 1) === 1 ? ' time' : ' times') : ''}${r.Note ? '<br>' + esc(r.Note) : ''}</div>
        ${r.PersonID ? `<button class="btn sm" data-p="${esc(r.PersonID)}" style="margin-top:10px">Open in Faces</button>` : `
        <div class="field" style="margin:8px 0 6px"><label>Who is this?</label><select data-f="status">${unkOpts(r.Status)}</select></div>
        <div class="field" style="margin:0 0 8px"><label>Note</label><input data-f="note" value="${esc(r.Note)}" placeholder="Name, purpose of visit…"></div>
        <button class="btn sm p" data-sv="1">Save</button>`}
      </div></div>`).join('') || '<div class="card glass"><div class="help">No records on these dates.</div></div>'}
  </div>`;
  bindTabs();
  $('#ukGo').onclick = () => { S.unkView = { from: $('#ukF').value, to: $('#ukT').value || $('#ukF').value }; viewUnknown(); };
  $('#main').onclick = async e => {
    const p = e.target.closest('button[data-p]');
    if (p) { S.unkTab = 'people'; S.ppl = { q: p.dataset.p, status: '', offset: 0 }; return viewUnknown(); }
    const b = e.target.closest('button[data-sv]'); if (!b) return;
    const card = b.closest('.unk-card'); b.disabled = true;
    try { await api('updateUnknown', card.dataset.id, $('[data-f="status"]', card).value, $('[data-f="note"]', card).value); toast('Saved'); viewUnknown(); } catch (err) { fail(err); b.disabled = false; }
  };
}