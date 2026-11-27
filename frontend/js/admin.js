// admin.js - draws the admin dashboard using data from /api/admin/*

const $ = id => document.getElementById(id);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');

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

function setMsg(el, text, ok) { el.textContent = text; el.className = 'message' + (ok ? ' ok' : ''); if (text) toast(text, ok); }
const options = (list, label) => list.map(x => `<option value="${x.id}">${esc(label(x))}</option>`).join('');
const formData = form => Object.fromEntries(new FormData(form));
const small = 'data-sm="1"';   // table buttons are small by CSS

// ---------- Section loaders ----------
async function loadOverview() {
  const { data: s } = await api('/api/admin/stats');
  const max = Math.max(1, ...s.departments.map(d => d.count));
  $('overviewBox').innerHTML =
    `<div class="stats">${statTile('cap', 'Active students', s.students)}${statTile('users', 'Active faculty', s.faculty, 'info')}
     ${statTile('check', 'Average attendance', s.attendance === null ? '-' : s.attendance + '%', s.attendance === null ? '' : s.attendance < 75 ? 'bad' : 'ok')}
     ${statTile('alert', 'Open complaints', s.openComplaints, s.openComplaints ? 'warn' : 'ok')}</div>
     <div class="card"><h3>Department-wise Students</h3><div class="bars">` +
    (s.departments.length ? s.departments.map(d => `<p><span>${esc(d.code)}</span><span class="bar"><i style="width:${Math.max(3, Math.round(d.count / max * 100))}%"></i></span><b>${d.count}</b></p>`).join('') : emptyState('No departments yet.')) + '</div></div>';
}

async function loadStudents() {
  const { data } = await api('/api/admin/students?q=' + encodeURIComponent($('stSearch').value));
  $('stList').innerHTML = table(['USN', 'Name', 'Dept', 'Sem', 'Sec', 'Status', ''], data.map(s =>
    `<tr><td>${esc(s.usn)}</td><td>${esc(s.name)}</td><td>${esc(s.department)}</td><td>${s.semester}</td><td>${esc(s.section)}</td>
     <td>${badge(s.is_active ? 'Active' : 'Inactive')}</td>
     <td><button class="btn btn-grey" data-student="${s.id}" data-active="${s.is_active ? 0 : 1}">${s.is_active ? 'Deactivate' : 'Activate'}</button></td></tr>`));
}

async function loadFaculty() {
  const { data } = await api('/api/admin/faculty');
  $('facList').innerHTML = table(['ID', 'Name', 'Dept', 'Designation', 'Status', ''], data.map(f =>
    `<tr><td>${esc(f.faculty_code)}</td><td>${esc(f.name)}</td><td>${esc(f.department)}</td><td>${esc(f.designation || '-')}</td>
     <td>${badge(f.is_active ? 'Active' : 'Inactive')}</td>
     <td><button class="btn btn-grey" data-faculty="${f.id}" data-active="${f.is_active ? 0 : 1}">${f.is_active ? 'Deactivate' : 'Activate'}</button></td></tr>`));
  $('asFaculty').innerHTML = options(data, f => `${f.name} (${f.faculty_code})`);
  const { data: a } = await api('/api/admin/assignments');
  $('asList').innerHTML = table(['Faculty', 'Subject', 'Section', ''], a.map(x =>
    `<tr><td>${esc(x.faculty)}</td><td>${esc(x.subject)}</td><td>${esc(x.section)}</td>
     <td><button class="btn btn-red" data-assign="${x.id}">Remove</button></td></tr>`));
}

async function loadComplaints() {
  const { data } = await api('/api/admin/complaints');
  const statuses = ['submitted', 'in_progress', 'resolved'];
  $('compList').innerHTML = table(['USN', 'Category', 'Issue', 'Status', 'Response', ''], data.map(c =>
    `<tr><td>${esc(c.usn)}</td><td>${esc(c.category)}</td><td>${esc(c.description)}</td>
     <td><select id="cs${c.id}">${statuses.map(s => `<option ${s === c.status ? 'selected' : ''}>${s}</option>`).join('')}</select></td>
     <td><input id="cr${c.id}" value="${esc(c.admin_response || '')}" placeholder="Response" aria-label="Response" style="min-width:160px"></td>
     <td><button class="btn btn-grey" data-comp="${c.id}">Update</button></td></tr>`));
}

async function loadEvents() {
  const { data } = await api('/api/admin/events');
  $('evList').innerHTML = table(['Event', 'Type', 'Date', 'Venue', 'Registrations'], data.map(e =>
    `<tr><td>${esc(e.title)}</td><td><span class="badge">${esc(String(e.category).replace(/_/g, ' '))}</span></td><td>${esc(e.event_date)}</td><td>${esc(e.venue || '-')}</td><td>${e.registrations}</td></tr>`));
}

async function loadAnnouncements() {
  const { data } = await api('/api/admin/announcements');
  $('annList').innerHTML = data.length ? `<div class="feed">${data.map(n =>
    `<div class="note"><span class="note-ic">${icon('mega')}</span><div><b>${esc(n.title)}</b><p>${esc(n.message)}</p><small>${esc(n.created_at)}</small></div></div>`).join('')}</div>` : emptyState('No announcements yet.');
}

const loaders = { overview: loadOverview, students: loadStudents, faculty: loadFaculty,
  academics: loadAcademics, fees: loadFees, complaints: loadComplaints, events: loadEvents, announce: loadAnnouncements, password() {} };

function showView(name) {
  document.querySelectorAll('.view').forEach(v => v.classList.remove('show'));
  document.querySelectorAll('.sidebar button').forEach(b => b.classList.toggle('active', b.dataset.view === name));
  $('v-' + name).classList.add('show');
  setPage(name);
  loaders[name]();
}
document.querySelectorAll('.sidebar button').forEach(b => b.addEventListener('click', () => showView(b.dataset.view)));

// ---------- Form handler: send, show message, reload the list ----------
function handleForm(formId, url, msgId, reload) {
  $(formId).addEventListener('submit', async e => {
    e.preventDefault();
    const { ok, data } = await api(url, 'POST', formData(e.target));
    setMsg($(msgId), data.message, ok);
    if (ok) { e.target.reset(); reload(); }
  });
}
handleForm('stForm', '/api/admin/students', 'stMsg', loadStudents);
handleForm('facForm', '/api/admin/faculty', 'facMsg', loadFaculty);
handleForm('asForm', '/api/admin/assignments', 'asMsg', loadFaculty);
handleForm('evForm', '/api/admin/events', 'evMsg', loadEvents);
handleForm('annForm', '/api/admin/announcements', 'annMsg', loadAnnouncements);
handleForm('pwForm', '/api/auth/change-password', 'pwMsg', () => {});

$('stSearch').addEventListener('input', loadStudents);

// ---------- Buttons inside the lists ----------
$('stList').addEventListener('click', async e => {
  const id = e.target.dataset.student;
  if (!id || !(await confirmBox("Change this student's status?"))) return;
  await api(`/api/admin/students/${id}/active`, 'POST', { active: e.target.dataset.active === '1' });
  loadStudents();
});
$('facList').addEventListener('click', async e => {
  const id = e.target.dataset.faculty;
  if (!id || !(await confirmBox("Change this faculty member's status?"))) return;
  await api(`/api/admin/faculty/${id}/active`, 'POST', { active: e.target.dataset.active === '1' });
  loadFaculty();
});
$('asList').addEventListener('click', async e => {
  const id = e.target.dataset.assign;
  if (!id || !(await confirmBox('Remove this subject assignment?'))) return;
  await api(`/api/admin/assignments/${id}`, 'DELETE');
  loadFaculty();
});
$('compList').addEventListener('click', async e => {
  const id = e.target.dataset.comp;
  if (!id) return;
  const { ok, data } = await api(`/api/admin/complaints/${id}`, 'POST',
    { status: $('cs' + id).value, admin_response: $('cr' + id).value });
  setMsg($('compMsg'), data.message, ok);
});

$('logoutBtn').addEventListener('click', async () => {
  await api('/api/auth/logout', 'POST');
  location.href = '/';
});

// ---------- First load: fill drop-downs, then show the overview ----------
(async () => {
  const { ok, data } = await api('/api/auth/me');
  if (ok) $('who').textContent = `${data.name} (${data.loginId})`;
  const { data: l } = await api('/api/admin/lookups');
  $('stDept').innerHTML = $('facDept').innerHTML = options(l.departments, d => `${d.code} - ${d.name}`);
  $('stSem').innerHTML = options(l.semesters, s => 'Semester ' + s.sem_no);
  $('asSubject').innerHTML = $('ttSubject').innerHTML = $('exSubject').innerHTML = options(l.subjects, s => s.name);
  $('ttRoom').innerHTML = options(l.classrooms, c => c.room_no);
  $('exRoom').innerHTML = '<option value="">No room</option>' + options(l.classrooms, c => c.room_no);
  $('feeDept').innerHTML = options(l.departments, d => `${d.code} - ${d.name}`);
  $('feeSem').innerHTML = options(l.semesters, s => 'Semester ' + s.sem_no);
  loadOverview();
})();

// ---------- Timetable and exams ----------
const rupees = n => '&#8377;' + Number(n).toLocaleString('en-IN');

async function loadAcademics() {
  const { data: fac } = await api('/api/admin/faculty');
  $('ttFaculty').innerHTML = options(fac.filter(f => f.is_active), f => `${f.name} (${f.faculty_code})`);
  const { data: tt } = await api('/api/admin/timetable');
  $('ttList').innerHTML = table(['Class', 'Day', 'Time', 'Subject', 'Faculty', 'Room', ''], tt.map(t =>
    `<tr><td>${esc(t.department)} S${t.semester}-${esc(t.section)}</td><td>${t.day_of_week}</td><td>${t.start_time.slice(0, 5)}-${t.end_time.slice(0, 5)}</td>
     <td>${esc(t.subject)}</td><td>${esc(t.faculty)}</td><td>${esc(t.room)}</td>
     <td><button class="btn btn-red" data-tt="${t.id}">Delete</button></td></tr>`));
  const { data: ex } = await api('/api/admin/exams');
  $('exList').innerHTML = table(['Subject', 'Exam', 'Date', 'Time', 'Room', ''], ex.map(e =>
    `<tr><td>${esc(e.subject)}</td><td>${esc(e.exam_type)}</td><td>${esc(e.exam_date)}</td><td>${e.start_time.slice(0, 5)}</td><td>${esc(e.room || '-')}</td>
     <td><button class="btn btn-red" data-ex="${e.id}">Delete</button></td></tr>`));
}
handleForm('ttForm', '/api/admin/timetable', 'ttMsg', loadAcademics);
handleForm('exForm', '/api/admin/exams', 'exMsg', loadAcademics);
$('v-academics').addEventListener('click', async e => {
  const kind = e.target.dataset.tt ? 'timetable/' + e.target.dataset.tt : e.target.dataset.ex ? 'exams/' + e.target.dataset.ex : null;
  if (!kind || !(await confirmBox('Delete this entry?'))) return;
  const { ok, data } = await api('/api/admin/' + kind, 'DELETE');
  toast(data.message, ok);
  loadAcademics();
});

// ---------- Fees ----------
async function loadFees() {
  const { data: fees } = await api('/api/admin/fees');
  $('feeList').innerHTML = table(['Class', 'Item', 'Amount', 'Due', 'Collected'], fees.map(f =>
    `<tr><td>${esc(f.department)} Sem ${f.semester}</td><td>${esc(f.description)}</td><td>${rupees(f.amount)}</td><td>${esc(f.due_date)}</td><td>${rupees(f.collected)}</td></tr>`));
  $('payFee').innerHTML = options(fees, f => `${f.department} Sem ${f.semester} - ${f.description} (Rs ${f.amount})`);
  const { data: pays } = await api('/api/admin/payments');
  $('payList').innerHTML = table(['Receipt', 'USN', 'Item', 'Amount', 'Date', 'Method'], pays.map(p =>
    `<tr><td>${esc(p.receipt_no)}</td><td>${esc(p.usn)}</td><td>${esc(p.description)}</td><td>${rupees(p.amount_paid)}</td><td>${esc(p.paid_on)}</td><td>${esc(p.method)}</td></tr>`));
}
handleForm('feeForm', '/api/admin/fees', 'feeMsg', loadFees);
handleForm('payForm', '/api/admin/payments', 'payMsg', loadFees);
