// ui.js - shared interface helpers: icons, pop-ups, confirm box, loading bar, page header, skeletons, badges.

// ---------- Icons (inline SVG, 24x24 stroke icons) ----------
const ICONS = {
  home: '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6.5 6.5 0 0 1 3.5 6"/>',
  bell: '<path d="M6 8a6 6 0 0 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10 21a2 2 0 0 0 4 0"/>',
  check: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M9 16l2 2 4-4"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  leave: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18M9.5 14.5l5 5M14.5 14.5l-5 5"/>',
  alert: '<path d="M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 8v3M12 14h.01"/>',
  spark: '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 17l.7 1.8L21.5 19.5l-1.8.7L19 22l-.7-1.8-1.8-.7 1.8-.7z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h6"/>',
  wallet: '<path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1V10a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2z"/><circle cx="16.5" cy="14.5" r="1"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="3"/><path d="M12 8V4M8.5 13.5v1M15.5 13.5v1M9 17.5h6"/><circle cx="12" cy="3.5" r="1"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  book: '<path d="M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2z"/><path d="M4 19V5M8 8h7"/>',
  cap: '<path d="M2 9l10-5 10 5-10 5z"/><path d="M6 11.5V16c0 1.5 3 3 6 3s6-1.5 6-3v-4.5"/>',
  mega: '<path d="M3 11v3a1 1 0 0 0 1 1h2l8 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M18 9a4 4 0 0 1 0 6"/>',
  rupee: '<path d="M6 4h12M6 9h12M6 4c6 0 8 2 8 5s-2 5-8 5l8 7"/>',
  out: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  eyeoff: '<path d="M3 3l18 18M10.6 6.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4M6.5 6.8C3.8 8.6 2 12 2 12s3.5 7 10 7c1.7 0 3.2-.4 4.5-1"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>',
  inbox: '<path d="M3 13l3-8h12l3 8v6a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z"/><path d="M3 13h5l1 3h6l1-3h5"/>',
  pin: '<path d="M12 21s7-6.2 7-11.5a7 7 0 0 0-14 0C5 14.800 12 21 12 21z"/><circle cx="12" cy="9.500" r="2.500"/>',
  cal: '<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/>',
  send: '<path d="M22 2 11 13M22 2l-7 20-4-9-9-4z"/>',
  print: '<path d="M6 9V3h12v6M6 18H4a1 1 0 0 1-1-1v-6a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v6a1 1 0 0 1-1 1h-2"/><rect x="6" y="14" width="12" height="7"/>',
  phone: '<path d="M5 4h4l2 5-2.500 1.500a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'
};
function icon(name, size = 18) {
  return `<svg class="ic" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ''}</svg>`;
}
// Which icon each sidebar section uses
const VIEW_ICONS = { home: 'home', profile: 'user', notices: 'bell', attendance: 'check', marks: 'chart', leave: 'leave', leaves: 'leave',
  complaints: 'alert', events: 'spark', timetable: 'clock', exams: 'file', fees: 'wallet', assistant: 'bot', password: 'lock',
  overview: 'home', students: 'cap', faculty: 'users', academics: 'book', announce: 'mega' };

// ---------- Small helpers used by the page scripts ----------
// Coloured status pill: approved/resolved/paid -> green, pending/submitted/partial -> amber, rejected/overdue -> red
function badge(status) {
  const s = String(status ?? '');
  const k = s.toLowerCase();
  const cls = /approved|resolved|paid|active|registered|^ok$/.test(k) && !/in/.test(k.replace('active', '')) ? 'b-ok'
    : /reject|overdue|inactive|shortage/.test(k) ? 'b-bad'
    : /pending|submitted|partial|progress/.test(k) ? 'b-warn' : 'b-info';
  return `<span class="badge ${cls}">${s.replace(/_/g, ' ').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')}</span>`;
}
function emptyState(text = 'Nothing here yet.', sub = '') {
  return `<div class="empty">${icon('inbox', 34)}<b>${text}</b>${sub ? `<span>${sub}</span>` : ''}</div>`;
}
// Table inside a scroll wrapper; shows a friendly empty state when there are no rows.
function buildTable(head, rows) {
  if (!rows.length) return emptyState('No records yet.', 'New entries will appear here.');
  return `<div class="table-wrap"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}
// Stat tile used on dashboards
function statTile(iconName, label, value, tone = '', hint = '') {
  return `<div class="stat ${tone}"><span class="stat-ic">${icon(iconName, 20)}</span><div><small>${label}</small><b>${value}</b>${hint ? `<em>${hint}</em>` : ''}</div></div>`;
}
// Timetable grouped by day. rows need day_of_week, start_time, end_time, subject, and 'detail' + 'room'.
function timetableGrid(rows, detailOf) {
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today = new Date().toLocaleDateString('en-US', { weekday: 'short' });
  const by = d => rows.filter(r => r.day_of_week === d);
  const cols = days.filter(d => by(d).length).map(d => `<div class="day ${d === today ? 'today' : ''}"><h4>${d}${d === today ? ' <span class="badge b-info">Today</span>' : ''}</h4>` +
    by(d).map(r => `<div class="slot"><b>${r.subject.replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';')}</b><span>${r.start_time.slice(0, 5)} - ${r.end_time.slice(0, 5)}</span><small>${detailOf(r)}</small></div>`).join('') + '</div>').join('');
  return cols ? `<div class="week">${cols}</div>` : emptyState('No timetable yet.');
}
const initials = name => String(name || '?').replace(/\(.*\)/, '').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();

// Called by every page's showView(): sets the page title, closes the mobile menu, shows skeletons while loading
const PAGE_TITLES = { home: 'Dashboard', profile: 'My Profile', notices: 'Notices', attendance: 'Attendance', marks: 'Marks', leave: 'Leave', leaves: 'Leave Requests',
  complaints: 'Complaints', events: 'Events & Clubs', timetable: 'Timetable', exams: 'Examinations', fees: 'Fees', assistant: 'College Assistant',
  password: 'Change Password', overview: 'Overview', students: 'Students', faculty: 'Faculty', academics: 'Timetable & Exams', announce: 'Announcements' };
function setPage(name) {
  const t = document.getElementById('pageTitle');
  if (t) t.textContent = PAGE_TITLES[name] || name;
  document.body.classList.remove('nav-open');
  const view = document.getElementById('v-' + name);
  if (view) view.querySelectorAll('[id$="Box"], [id$="List"]').forEach(el => {
    if (!el.innerHTML.trim()) el.innerHTML = '<div class="skeleton"></div><div class="skeleton short"></div><div class="skeleton"></div>';
  });
  window.scrollTo({ top: 0 });
}

// ---------- Pop-up message (green = success, red = error) ----------
function toast(text, ok = true) {
  let box = document.getElementById('toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
  const t = document.createElement('div');
  t.className = 'toast ' + (ok ? 'ok' : 'err');
  t.textContent = text;
  box.appendChild(t);
  setTimeout(() => t.classList.add('hide'), 3000);
  setTimeout(() => t.remove(), 3600);
}

// ---------- Confirmation dialog: await confirmBox('Delete it?') gives true or false ----------
function confirmBox(message) {
  return new Promise(resolve => {
    const back = document.createElement('div');
    back.className = 'modal-back';
    back.innerHTML = '<div class="modal" role="dialog" aria-modal="true"><p></p><div class="modal-actions"><button class="btn btn-grey" data-no="1">Cancel</button><button class="btn" data-ok="1">Yes, continue</button></div></div>';
    back.querySelector('p').textContent = message;
    document.body.appendChild(back);
    back.querySelector('[data-ok]').focus();
    const done = v => { back.remove(); document.removeEventListener('keydown', onKey); resolve(v); };
    const onKey = e => { if (e.key === 'Escape') done(false); };
    document.addEventListener('keydown', onKey);
    back.addEventListener('click', e => {
      if (e.target.dataset.ok) done(true);
      else if (e.target.dataset.no || e.target === back) done(false);
    });
  });
}

// ---------- Loading bar: a thin moving line at the top while any request is running ----------
(() => {
  const realFetch = window.fetch;
  let running = 0;
  window.fetch = async (...args) => {
    running++;
    document.body.classList.add('loading');
    try { return await realFetch(...args); }
    finally { if (--running === 0) document.body.classList.remove('loading'); }
  };
})();

// ---------- Dashboard chrome: sidebar icons, mobile menu, user avatar, labels for stacked mobile tables ----------
document.addEventListener('DOMContentLoaded', () => {
  document.querySelectorAll('.sidebar button[data-view]').forEach(b => {
    b.innerHTML = `${icon(VIEW_ICONS[b.dataset.view] || 'home')}<span>${b.textContent}</span>`;
  });
  const logout = document.getElementById('logoutBtn');
  if (logout) logout.innerHTML = `${icon('out', 16)}<span>Logout</span>`;
  const menu = document.getElementById('menuBtn');
  if (menu) { menu.innerHTML = icon('menu', 22); menu.addEventListener('click', () => document.body.classList.toggle('nav-open')); }
  const scrim = document.getElementById('scrim');
  if (scrim) scrim.addEventListener('click', () => document.body.classList.remove('nav-open'));
  const who = document.getElementById('who'), av = document.getElementById('avatar');
  if (who && av) new MutationObserver(() => { av.textContent = initials(who.textContent); }).observe(who, { childList: true, characterData: true, subtree: true });
  // Give every table cell its column name so tables turn into readable cards on phones
  new MutationObserver(muts => muts.forEach(m => m.addedNodes.forEach(n => {
    if (n.nodeType !== 1) return;
    (n.matches('table') ? [n] : [...n.querySelectorAll('table')]).forEach(tb => {
      const heads = [...tb.querySelectorAll('th')].map(h => h.textContent);
      tb.querySelectorAll('tbody tr').forEach(tr => [...tr.children].forEach((td, i) => { if (heads[i] && !td.dataset.label) td.dataset.label = heads[i]; }));
    });
  }))).observe(document.body, { childList: true, subtree: true });
});
