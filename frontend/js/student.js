// student.js - draws the student dashboard using data from /api/student/*

const $ = id => document.getElementById(id);

// Makes text safe before putting it inside HTML (stops HTML injection)
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

// One helper for all server calls. If the session ended (401), go back to login.
async function api(url, method = 'GET', body) {
  const res = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined
  });
  if (res.status === 401) { location.href = '/'; return { ok: false, data: {} }; }
  return { ok: res.ok, data: await res.json().catch(() => ({})) };
}

const table = buildTable;   // shared helper from ui.js (scroll wrapper + empty state)

function setMsg(el, text, ok) {
  el.textContent = text;
  el.className = 'message' + (ok ? ' ok' : ''); if (text) toast(text, ok);
}

// ---------- Section loaders (one per sidebar button) ----------
const rs = n => '&#8377;' + Number(n).toLocaleString('en-IN');
const daysUntil = d => Math.round((new Date(d) - new Date(new Date().toLocaleDateString('en-CA'))) / 86400000);
const pctBar = p => `<div class="pct"><div class="bar ${p < 75 ? 'low' : ''}"><i style="width:${Math.min(100, p)}%"></i></div><b class="${p < 75 ? 'warn' : 'good'}">${p}%</b></div>`;

const loaders = {
  // Dashboard home: everything here comes from the existing student endpoints
  async home() {
    const [p, att, fees, exams, notes, tt, ev] = (await Promise.all(['profile', 'attendance', 'fees', 'exams', 'announcements', 'timetable', 'events']
      .map(x => api('/api/student/' + x)))).map(r => r.data);
    const total = att.reduce((t, r) => t + r.total, 0), present = att.reduce((t, r) => t + r.present, 0);
    const overall = total ? Math.round(100 * present / total) : null;
    const pending = fees.reduce((t, f) => t + f.balance, 0);
    const next = exams.filter(e => daysUntil(e.exam_date) >= 0).sort((a, b) => a.exam_date.localeCompare(b.exam_date))[0];
    const today = new Date().toLocaleDateString('en-US', { weekday: 'short' });
    const todays = tt.filter(t => t.day_of_week === today);
    $('homeBox').innerHTML = `
      <div class="card"><div class="profile-hero" style="border:0;margin:0;padding:0"><span class="avatar">${esc(initials(p.name))}</span>
        <div><h3>Hello, ${esc((p.name || '').split(' ')[0])}</h3><p>${esc(p.department)} &middot; Semester ${esc(p.semester)} &middot; Section ${esc(p.section)}</p></div></div></div>
      <div class="stats">
        ${statTile('check', 'Overall attendance', overall === null ? '-' : overall + '%', overall === null ? '' : overall < 75 ? 'bad' : 'ok', overall !== null && overall < 75 ? 'Below 75%' : '')}
        ${statTile('wallet', 'Fees pending', rs(pending), pending > 0 ? 'warn' : 'ok', fees.some(f => f.overdue) ? 'Some fees overdue' : '')}
        ${statTile('file', 'Next exam', next ? esc(next.subject) : 'None', 'info', next ? esc(next.exam_date) + ' (' + (daysUntil(next.exam_date) === 0 ? 'today' : daysUntil(next.exam_date) + ' days') + ')' : '')}
        ${statTile('spark', 'Events registered', ev.filter(e => e.registered).length, '', ev.length + ' open')}
      </div>
      <div class="grid-2">
        <div class="card"><div class="card-head"><h3>Today's classes</h3></div>${todays.length ? `<div class="feed">${todays.map(t =>
          `<div class="slot"><b>${esc(t.subject)}</b><span>${esc(t.start_time.slice(0, 5))} - ${esc(t.end_time.slice(0, 5))}</span><small>${esc(t.faculty)} &middot; ${esc(t.room)}</small></div>`).join('')}</div>` : emptyState('No classes today.')}</div>
        <div class="card"><div class="card-head"><h3>Latest notices</h3></div>${notes.length ? `<div class="feed">${notes.slice(0, 3).map(n =>
          `<div class="note"><span class="note-ic">${icon('bell')}</span><div><b>${esc(n.title)}</b><p>${esc(n.message)}</p><small>${esc(n.created_at)}</small></div></div>`).join('')}</div>` : emptyState('No notices yet.')}</div>
      </div>`;
  },

  async profile() {
    const { data: p } = await api('/api/student/profile');
    $('profileBox').innerHTML = `<div class="profile-hero"><span class="avatar">${esc(initials(p.name))}</span>
        <div><h3>${esc(p.name)}</h3><p>${esc(p.usn)}</p></div></div>
      <div class="info-grid">
        <div><small>Department</small><span>${esc(p.department)}</span></div>
        <div><small>Semester / Section</small><span>Semester ${esc(p.semester)} &middot; Section ${esc(p.section)}</span></div>
        <div><small>Email</small><span>${esc(p.email)}</span></div>
        <div><small>Phone</small><span>${esc(p.phone)}</span></div>
        <div><small>Guardian</small><span>${esc(p.guardian_name)}</span></div>
        <div><small>Guardian phone</small><span>${esc(p.guardian_phone)}</span></div>
      </div>`;
  },

  async attendance() {
    const { data } = await api('/api/student/attendance');
    const total = data.reduce((t, r) => t + r.total, 0);
    const present = data.reduce((t, r) => t + r.present, 0);
    const overall = total ? Math.round(100 * present / total) : 0;
    const warning = overall < 75 && total ? `<p class="warn">${icon('alert')} Warning: your attendance is below 75%.</p>` : '';
    $('attBox').innerHTML = `<div class="summary"><div class="ring" style="--p:${overall};--c:${overall < 75 ? 'var(--bad)' : 'var(--ok)'}"><span>${overall}%</span></div>
        <div><h3>Overall attendance</h3><p>${present} of ${total} classes attended</p></div></div>${warning}` +
      table(['Subject', 'Present', 'Total', 'Attendance', 'Status'], data.map(r =>
        `<tr><td>${esc(r.subject)}</td><td>${r.present}</td><td>${r.total}</td><td>${pctBar(Number(r.percentage))}</td>
         <td>${badge(r.percentage < 75 ? 'Shortage' : 'OK')}</td></tr>`));
  },

  async marks() {
    const { data } = await api('/api/student/marks');
    $('marksBox').innerHTML = '<h3>Internal Assessment Marks</h3>' +
      table(['Subject', 'Exam', 'Marks'], data.map(m =>
        `<tr><td>${esc(m.subject)}</td><td>${esc(m.exam_type)}</td><td><b>${esc(m.marks_obtained)}</b> / ${esc(m.max_marks)}</td></tr>`));
  },

  async leave() {
    const { data } = await api('/api/student/leaves');
    $('leaveList').innerHTML = table(['From', 'To', 'Reason', 'Status'], data.map(l =>
      `<tr><td>${esc(l.from_date)}</td><td>${esc(l.to_date)}</td><td>${esc(l.reason)}</td><td>${badge(l.status)}</td></tr>`));
  },

  async complaints() {
    const { data } = await api('/api/student/complaints');
    $('compList').innerHTML = table(['Category', 'Issue', 'Status', 'Admin response'], data.map(c =>
      `<tr><td>${esc(c.category)}</td><td>${esc(c.description)}</td><td>${badge(c.status)}</td><td>${esc(c.admin_response || '-')}</td></tr>`));
  },

  async events() {
    const { data } = await api('/api/student/events');
    $('eventList').innerHTML = data.length ? data.map(e =>
      `<div class="event"><span class="badge">${esc(String(e.category).replace(/_/g, ' '))}</span><h4>${esc(e.title)}</h4>
       <div class="meta">${icon('cal', 16)}${esc(e.event_date)}</div><div class="meta">${icon('pin', 16)}${esc(e.venue || 'Venue to be announced')}</div>
       ${e.registered ? `<span class="badge b-ok" style="align-self:flex-start">Registered</span>` : `<button class="btn" data-event="${e.id}">Register</button>`}</div>`).join('')
      : emptyState('No events right now.', 'Check back soon.');
  },

  async notices() {
    const { data } = await api('/api/student/announcements');
    $('noticeBox').innerHTML = '<h3>Notices</h3>' + (data.length ? `<div class="feed">${data.map(n =>
      `<div class="note"><span class="note-ic">${icon('bell')}</span><div><b>${esc(n.title)}</b><p>${esc(n.message)}</p><small>${esc(n.created_at)}</small></div></div>`).join('')}</div>` : emptyState('No notices yet.'));
  },

  async timetable() {
    const { data } = await api('/api/student/timetable');
    $('ttBox').innerHTML = '<h3>Class Timetable</h3>' + timetableGrid(data, t => `${esc(t.faculty)} &middot; ${esc(t.room)}`);
  },

  async exams() {
    const { data } = await api('/api/student/exams');
    $('examBox').innerHTML = '<h3>Examination Schedule</h3>' + table(['Subject', 'Exam', 'Date', 'Time', 'Room', 'Countdown'], data.map(e => {
      const days = daysUntil(e.exam_date);
      return `<tr><td>${esc(e.subject)}</td><td>${esc(e.exam_type)}</td><td>${esc(e.exam_date)}</td><td>${esc(e.start_time.slice(0, 5))}</td>
        <td>${esc(e.room || '-')}</td><td>${days >= 0 && days <= 7 ? `<span class="badge b-bad">${days === 0 ? 'Today' : days + ' days left'}</span>`
          : days > 7 ? `<span class="badge b-info">${days} days left</span>` : `<span class="badge b-ok">Completed</span>`}</td></tr>`;
    }));
  },

  async fees() {
    const { data: fees } = await api('/api/student/fees');
    const { data: pay } = await api('/api/student/payments');
    receipts = pay.payments; receiptStudent = pay.student;
    const pending = fees.reduce((t, f) => t + f.balance, 0);
    const paid = fees.reduce((t, f) => t + f.paid, 0);
    $('feeBox').innerHTML = `<h3>Fee Details</h3><div class="stats">${statTile('wallet', 'Total pending', rs(pending), pending > 0 ? 'warn' : 'ok')}${statTile('check', 'Paid so far', rs(paid), 'ok')}</div>` +
      (fees.some(f => f.overdue) ? `<p class="warn">${icon('alert')} Reminder: one or more fees are past the due date.</p>` : '') +
      table(['Item', 'Amount', 'Paid', 'Balance', 'Due date', 'Status', ''], fees.map(f =>
        `<tr><td>${esc(f.description)}</td><td>${rs(f.amount)}</td><td>${rs(f.paid)}</td><td>${rs(f.balance)}</td><td>${esc(f.due_date)}</td>
         <td>${badge(f.status + (f.overdue ? ' (overdue)' : ''))}</td>
         <td>${f.balance > 0 ? `<button class="btn" data-pay="${f.id}" data-amount="${f.balance}">Pay (demo)</button>` : ''}</td></tr>`));
    $('payBox').innerHTML = '<h3>Payment History</h3>' + table(['Receipt', 'Item', 'Amount', 'Date', 'Method', ''], receipts.map((p, i) =>
      `<tr><td>${esc(p.receipt_no)}</td><td>${esc(p.description)}</td><td>${rs(p.amount_paid)}</td><td>${esc(p.paid_on)}</td><td>${esc(p.method)}</td>
       <td><button class="btn btn-grey" data-receipt="${i}">Receipt</button></td></tr>`));
  },

  async assistant() {},

  async password() { /* the form is already in the HTML */ }
};

// ---------- Sidebar buttons ----------
function showView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('show'));
  document.querySelectorAll('.sidebar button').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  $('v-' + name).classList.add('show');
  setPage(name);
  loaders[name]();
}
document.querySelectorAll('.sidebar button').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));

// ---------- Forms ----------
$('leaveForm').addEventListener('submit', async e => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  const { ok, data } = await api('/api/student/leaves', 'POST', body);
  setMsg($('leaveMsg'), data.message, ok);
  if (ok) { e.target.reset(); loaders.leave(); }
});

$('compForm').addEventListener('submit', async e => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  const { ok, data } = await api('/api/student/complaints', 'POST', body);
  setMsg($('compMsg'), data.message, ok);
  if (ok) { e.target.reset(); loaders.complaints(); }
});

$('pwForm').addEventListener('submit', async e => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  const { ok, data } = await api('/api/auth/change-password', 'POST', body);
  setMsg($('pwMsg'), data.message, ok);
  if (ok) e.target.reset();
});

// Event "Register" buttons (one listener handles all of them)
$('eventList').addEventListener('click', async e => {
  const id = e.target.closest('[data-event]')?.dataset.event;
  if (!id) return;
  const { ok, data } = await api(`/api/student/events/${id}/register`, 'POST');
  setMsg($('eventMsg'), data.message, ok);
  loaders.events();
});

// ---------- Logout and first load ----------
$('logoutBtn').addEventListener('click', async () => {
  await api('/api/auth/logout', 'POST');
  location.href = '/';
});

(async () => {
  const { ok, data } = await api('/api/auth/me');
  if (ok) $('who').textContent = `${data.name} (${data.loginId})`;
  loaders.home();
})();

// ---------- Fees: pay (demo) and print receipt ----------
let receipts = [], receiptStudent = {};
$('v-fees').addEventListener('click', async e => {
  if (e.target.dataset.pay) {
    if (!(await confirmBox(`Make a DEMO payment of Rs ${e.target.dataset.amount}? No real money is used.`))) return;
    const { ok, data } = await api(`/api/student/fees/${e.target.dataset.pay}/pay`, 'POST');
    toast(data.message, ok);
    loaders.fees();
  }
  if (e.target.dataset.receipt !== undefined) {
    const p = receipts[Number(e.target.dataset.receipt)];
    const w = window.open('', '_blank');
    w.document.write(`<html><head><title>Receipt ${esc(p.receipt_no)}</title></head><body style="font-family:Arial;max-width:480px;margin:30px auto">
      <h2>Global Academy of Technology, Bengaluru</h2><h3>Fee Receipt (demo)</h3><hr>
      <p>Receipt No: <b>${esc(p.receipt_no)}</b><br>Date: ${esc(p.paid_on)}<br>Student: ${esc(receiptStudent.name)} (${esc(receiptStudent.usn)})<br>
      Item: ${esc(p.description)}<br>Amount paid: <b>Rs ${esc(p.amount_paid)}</b><br>Method: ${esc(p.method)}</p>
      <hr><small>Computer-generated demo receipt from the Campus Connect mini-project.</small></body></html>`);
    w.document.close();
    w.print();
  }
});

// ---------- College Assistant (FAQ based, answers only from fixed portal information) ----------
const FAQ = [
  [/timetable|schedule|class time/, 'Open the Timetable tab to see your weekly lectures with room numbers.'],
  [/attendance|shortage|75/, 'Open the Attendance tab. It shows subject-wise percentage and warns you when you are below 75%.'],
  [/fee|pay|receipt|due/, 'Open the Fees tab to see pending amounts. Use "Pay (demo)" and then "Receipt" in Payment History to print a receipt.'],
  [/exam|countdown/, 'Open the Exams tab for dates, time, room and the days left.'],
  [/mark|result|\bia\b|internal/, 'Open the Marks tab to see your internal assessment marks.'],
  [/leave/, 'Open the Leave tab, choose dates, write a reason and submit. Your mentor approves or rejects it and the status shows there.'],
  [/complain|wifi|wi-fi|issue|problem/, 'Open the Complaints tab, pick a category and describe the issue. The admin reply appears in the same tab.'],
  [/event|workshop|hackathon|club/, 'Open the Events tab to see upcoming events and click Register.'],
  [/notice|announce/, 'Open the Notices tab to read announcements from the admin.'],
  [/password/, 'Open the Password tab to change your password.'],
  [/address|contact|phone|email|website|where/, 'Global Academy of Technology, Ideal Homes Township, Rajarajeshwari Nagar, Bengaluru - 560098. Phone 080-28603158, email info@gat.ac.in, website gat.ac.in.']
];
$('chatForm').addEventListener('submit', e => {
  e.preventDefault();
  const q = $('chatInput').value.trim();
  const hit = FAQ.find(([pattern]) => pattern.test(q.toLowerCase()));
  const reply = hit ? hit[1] : 'Sorry, I only know about the timetable, attendance, fees, exams, marks, leave, complaints, events, notices, password and the college address.';
  $('chatBox').insertAdjacentHTML('beforeend', `<p class="me">${esc(q)}</p><p class="bot">${esc(reply)}</p>`);
  $('chatInput').value = '';
  $('chatBox').scrollTop = $('chatBox').scrollHeight;
});
