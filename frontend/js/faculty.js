// faculty.js - draws the faculty dashboard using data from /api/faculty/*

const $ = id => document.getElementById(id);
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

// A class option looks like "3|A" = subject id 3, section A
const splitClass = value => { const [id, section] = value.split('|'); return { id, section }; };

// ---------- Sections ----------
const loaders = {
  // Dashboard home: today's classes, assigned subjects and pending leave requests (existing endpoints only)
  async home() {
    const [p, tt, lv] = (await Promise.all(['profile', 'timetable', 'leaves'].map(x => api('/api/faculty/' + x)))).map(r => r.data);
    const today = new Date().toLocaleDateString('en-US', { weekday: 'short' });
    const todays = tt.filter(t => t.day_of_week === today);
    const pending = lv.filter(l => l.status === 'pending').length;
    $('homeBox').innerHTML = `<div class="card"><div class="profile-hero" style="border:0;margin:0;padding:0"><span class="avatar">${esc(initials(p.name))}</span>
        <div><h3>Hello, ${esc(p.name)}</h3><p>${esc(p.designation)} &middot; ${esc(p.department)}</p></div></div></div>
      <div class="stats">${statTile('book', 'Assigned subjects', p.subjects.length)}${statTile('clock', "Today's classes", todays.length, 'info')}
        ${statTile('leave', 'Pending leave requests', pending, pending ? 'warn' : 'ok')}</div>
      <div class="card"><div class="card-head"><h3>Today's classes</h3></div>${todays.length ? `<div class="week">${todays.map(t =>
        `<div class="slot"><b>${esc(t.subject)}</b><span>${esc(t.start_time.slice(0, 5))} - ${esc(t.end_time.slice(0, 5))}</span><small>${esc(t.department)} Sem ${t.semester} Sec ${esc(t.section)} &middot; ${esc(t.room)}</small></div>`).join('')}</div>` : emptyState('No classes today.')}</div>`;
  },
  async profile() {
    const { data: p } = await api('/api/faculty/profile');
    $('profileBox').innerHTML = `<div class="profile-hero"><span class="avatar">${esc(initials(p.name))}</span>
        <div><h3>${esc(p.name)}</h3><p>${esc(p.faculty_code)} &middot; ${esc(p.designation)} &middot; ${esc(p.department)}</p></div></div>
      <div class="info-grid mb"><div><small>Email</small><span>${esc(p.email)}</span></div><div><small>Phone</small><span>${esc(p.phone)}</span></div></div>
      <h3 class="sub-h">Assigned Subjects</h3>` +
      table(['Code', 'Subject', 'Semester', 'Section'], p.subjects.map(s =>
        `<tr><td>${esc(s.code)}</td><td>${esc(s.name)}</td><td>${esc(s.semester)}</td><td>${esc(s.section)}</td></tr>`));
    // Fill the class drop-downs used by Attendance and Marks
    const options = p.subjects.map(s =>
      `<option value="${s.subject_id}|${esc(s.section)}">${esc(s.name)} (Sec ${esc(s.section)})</option>`).join('');
    $('attClass').innerHTML = options;
    $('markClass').innerHTML = options;
  },
  async timetable() {
    const { data } = await api('/api/faculty/timetable');
    $('ttBox').innerHTML = '<h3>My Timetable</h3>' + timetableGrid(data, t => `${esc(t.department)} Sem ${t.semester} Sec ${esc(t.section)} &middot; ${esc(t.room)}`);
  },
  attendance() {},
  marks() {},

  async leaves() {
    const { data } = await api('/api/faculty/leaves');
    $('leaveList').innerHTML = table(['USN', 'Name', 'From', 'To', 'Reason', 'Status', 'Action'], data.map(l => `
      <tr><td>${esc(l.usn)}</td><td>${esc(l.name)}</td><td>${esc(l.from_date)}</td><td>${esc(l.to_date)}</td>
      <td>${esc(l.reason)}</td><td>${badge(l.status)}</td>
      <td>${l.status === 'pending'
        ? `<input id="rem${l.id}" placeholder="Remarks (optional)" aria-label="Remarks" style="width:170px;min-height:34px;margin-bottom:6px"><br>
           <button class="btn" data-leave="${l.id}" data-status="approved">Approve</button>
           <button class="btn btn-red" data-leave="${l.id}" data-status="rejected">Reject</button>`
        : esc(l.remarks || '-')}</td></tr>`));
  },
  password() {}
};

function showView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('show'));
  document.querySelectorAll('.sidebar button').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  $('v-' + name).classList.add('show');
  setPage(name);
  loaders[name]();
}
document.querySelectorAll('.sidebar button').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));

// ---------- Attendance ----------
$('attDate').value = new Date().toLocaleDateString('en-CA');   // today as YYYY-MM-DD

$('attLoad').addEventListener('click', async () => {
  const { id, section } = splitClass($('attClass').value);
  const { ok, data } = await api(`/api/faculty/attendance?subject_id=${id}&section=${section}&date=${$('attDate').value}`);
  if (!ok) return setMsg($('attMsg'), data.message, false);
  setMsg($('attMsg'), '', true);
  // A student with no saved record is shown as present by default
  $('attList').innerHTML = table(['USN', 'Name', 'Present'], data.map(s =>
    `<tr><td>${esc(s.usn)}</td><td>${esc(s.name)}</td>
     <td><input type="checkbox" aria-label="Present" data-student="${s.id}" ${s.status === 'absent' ? '' : 'checked'}></td></tr>`)) +
    '<div class="form-actions mt"><button class="btn" id="attSave">Save attendance</button></div>';
});

$('attList').addEventListener('click', async e => {
  if (e.target.id !== 'attSave') return;
  const { id, section } = splitClass($('attClass').value);
  const records = [...document.querySelectorAll('[data-student]')].map(box => ({
    student_id: Number(box.dataset.student), status: box.checked ? 'present' : 'absent'
  }));
  const { ok, data } = await api('/api/faculty/attendance', 'POST',
    { subject_id: Number(id), section, date: $('attDate').value, records });
  setMsg($('attMsg'), data.message, ok);
});

// ---------- Marks ----------
$('markLoad').addEventListener('click', async () => {
  const { id, section } = splitClass($('markClass').value);
  const { ok, data } = await api(`/api/faculty/marks?subject_id=${id}&section=${section}&exam_type=${$('markExam').value}`);
  if (!ok) return setMsg($('markMsg'), data.message, false);
  setMsg($('markMsg'), '', true);
  $('markList').innerHTML = table(['USN', 'Name', 'Marks (0-50)'], data.map(s =>
    `<tr><td>${esc(s.usn)}</td><td>${esc(s.name)}</td>
     <td><input type="number" min="0" max="50" step="0.5" style="width:90px" data-mark="${s.id}" value="${esc(s.marks ?? '')}"></td></tr>`)) +
    '<div class="form-actions mt"><button class="btn" id="markSave">Save marks</button></div>';
});

$('markList').addEventListener('click', async e => {
  if (e.target.id !== 'markSave') return;
  const { id, section } = splitClass($('markClass').value);
  const records = [...document.querySelectorAll('[data-mark]')].map(inp => ({
    student_id: Number(inp.dataset.mark), marks: inp.value
  }));
  const { ok, data } = await api('/api/faculty/marks', 'POST',
    { subject_id: Number(id), section, exam_type: $('markExam').value, records });
  setMsg($('markMsg'), data.message, ok);
});

// ---------- Leave decisions ----------
$('leaveList').addEventListener('click', async e => {
  const id = e.target.dataset.leave;
  if (!id) return;
  const remarks = $('rem' + id).value;
  const { ok, data } = await api(`/api/faculty/leaves/${id}`, 'POST', { status: e.target.dataset.status, remarks });
  await loaders.leaves();
  setMsg($('leaveMsg'), data.message, ok);
});

// ---------- Password, logout, first load ----------
$('pwForm').addEventListener('submit', async e => {
  e.preventDefault();
  const body = Object.fromEntries(new FormData(e.target));
  const { ok, data } = await api('/api/auth/change-password', 'POST', body);
  setMsg($('pwMsg'), data.message, ok);
  if (ok) e.target.reset();
});

$('logoutBtn').addEventListener('click', async () => {
  await api('/api/auth/logout', 'POST');
  location.href = '/';
});

(async () => {
  const { ok, data } = await api('/api/auth/me');
  if (ok) $('who').textContent = `${data.name} (${data.loginId})`;
  loaders.profile();
  loaders.home();
})();
