// adminController.js - logic for the admin APIs.
const bcrypt = require('bcrypt');
const db = require('../config/db');
const { balanceFor, receiptNo } = require('./feeHelper');

const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL_FORMAT = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const EVENT_TYPES = ['event', 'workshop', 'seminar', 'hackathon', 'competition', 'club_activity'];
const COMPLAINT_STATUS = ['submitted', 'in_progress', 'resolved'];

// Wraps a function: clean messages for common database errors
const safe = fn => async (req, res) => {
  try { await fn(req, res); }
  catch (err) {
    if (err.code === 'ER_DUP_ENTRY') return res.status(400).json({ message: 'That ID already exists.' });
    if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ message: 'Invalid department, semester or subject.' });
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
};

// Returns the trimmed text if its length is allowed, otherwise null
const text = (v, min, max) => { const s = String(v || '').trim(); return s.length >= min && s.length <= max ? s : null; };
const bad = (res, message) => res.status(400).json({ message });

// Creates a login (users row) + a profile row together.
// A TRANSACTION means: either both rows are saved, or neither.
async function createAccount(loginId, defaultPassword, role, addProfile) {
  const hash = await bcrypt.hash(defaultPassword, 10);
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    const [u] = await conn.query('INSERT INTO users (login_id, password_hash, role) VALUES (?, ?, ?)', [loginId, hash, role]);
    await addProfile(conn, u.insertId);
    await conn.commit();
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}

// ---------- Overview ----------
exports.getStats = safe(async (req, res) => {
  const [[st]] = await db.query('SELECT COUNT(*) AS n FROM students s JOIN users u ON u.id = s.user_id AND u.is_active = 1');
  const [[fa]] = await db.query('SELECT COUNT(*) AS n FROM faculty f JOIN users u ON u.id = f.user_id AND u.is_active = 1');
  const [[at]] = await db.query("SELECT ROUND(100 * SUM(status = 'present') / COUNT(*)) AS pct FROM attendance");
  const [[co]] = await db.query("SELECT COUNT(*) AS n FROM complaints WHERE status <> 'resolved'");
  const [depts] = await db.query(
    `SELECT d.code, COUNT(u.id) AS n
     FROM departments d
     LEFT JOIN students s ON s.department_id = d.id
     LEFT JOIN users u ON u.id = s.user_id AND u.is_active = 1
     GROUP BY d.id, d.code ORDER BY d.code`);
  res.json({
    students: st.n, faculty: fa.n, attendance: at.pct === null ? null : Number(at.pct),
    openComplaints: co.n, departments: depts.map(d => ({ code: d.code, count: Number(d.n) }))
  });
});

// Drop-down data for the forms
exports.getLookups = safe(async (req, res) => {
  const [departments] = await db.query('SELECT id, code, name FROM departments ORDER BY code');
  const [semesters] = await db.query('SELECT id, sem_no FROM semesters ORDER BY sem_no');
  const [subjects] = await db.query('SELECT id, code, name FROM subjects ORDER BY name');
  const [classrooms] = await db.query('SELECT id, room_no FROM classrooms ORDER BY room_no');
  res.json({ departments, semesters, subjects, classrooms });
});

// ---------- Students ----------
exports.getStudents = safe(async (req, res) => {
  const like = '%' + String(req.query.q || '').trim() + '%';
  const [rows] = await db.query(
    `SELECT s.id, s.usn, s.name, d.code AS department, sem.sem_no AS semester, s.section, u.is_active
     FROM students s
     JOIN users u ON u.id = s.user_id
     JOIN departments d ON d.id = s.department_id
     JOIN semesters sem ON sem.id = s.semester_id
     WHERE s.name LIKE ? OR s.usn LIKE ?
     ORDER BY s.usn LIMIT 200`, [like, like]);
  res.json(rows);
});

exports.addStudent = safe(async (req, res) => {
  const b = req.body;
  const usn = String(b.usn || '').trim().toUpperCase();
  const name = text(b.name, 2, 100);
  const section = String(b.section || '').trim().toUpperCase();
  const email = String(b.email || '').trim();
  const phone = String(b.phone || '').trim();
  if (!/^[A-Z0-9]{6,20}$/.test(usn)) return bad(res, 'USN must be 6-20 letters/digits.');
  if (!name) return bad(res, 'Name must be 2-100 characters.');
  if (!/^[A-Z]$/.test(section)) return bad(res, 'Section must be one letter.');
  if (email && !EMAIL_FORMAT.test(email)) return bad(res, 'Enter a valid email.');
  if (phone && !/^\d{10}$/.test(phone)) return bad(res, 'Phone must be 10 digits.');

  await createAccount(usn, 'Student@123', 'student', (conn, userId) =>
    conn.query(
      `INSERT INTO students (user_id, usn, name, department_id, semester_id, section, email, phone)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, usn, name, Number(b.department_id), Number(b.semester_id), section, email || null, phone || null]));
  res.json({ message: 'Student added. Default password: Student@123' });
});

exports.setStudentActive = safe(async (req, res) => {
  await db.query(
    'UPDATE users u JOIN students s ON s.user_id = u.id SET u.is_active = ? WHERE s.id = ?',
    [req.body.active ? 1 : 0, Number(req.params.id)]);
  res.json({ message: req.body.active ? 'Student activated.' : 'Student deactivated.' });
});

// ---------- Faculty ----------
exports.getFaculty = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT f.id, f.faculty_code, f.name, d.code AS department, f.designation, u.is_active
     FROM faculty f
     JOIN users u ON u.id = f.user_id
     JOIN departments d ON d.id = f.department_id
     ORDER BY f.faculty_code`);
  res.json(rows);
});

exports.addFaculty = safe(async (req, res) => {
  const b = req.body;
  const code = String(b.faculty_code || '').trim().toUpperCase();
  const name = text(b.name, 2, 100);
  const email = String(b.email || '').trim();
  const phone = String(b.phone || '').trim();
  if (!/^[A-Z0-9]{3,20}$/.test(code)) return bad(res, 'Faculty ID must be 3-20 letters/digits.');
  if (!name) return bad(res, 'Name must be 2-100 characters.');
  if (email && !EMAIL_FORMAT.test(email)) return bad(res, 'Enter a valid email.');
  if (phone && !/^\d{10}$/.test(phone)) return bad(res, 'Phone must be 10 digits.');

  await createAccount(code, 'Faculty@123', 'faculty', (conn, userId) =>
    conn.query(
      `INSERT INTO faculty (user_id, faculty_code, name, department_id, designation, email, phone)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [userId, code, name, Number(b.department_id), text(b.designation, 0, 60), email || null, phone || null]));
  res.json({ message: 'Faculty added. Default password: Faculty@123' });
});

exports.setFacultyActive = safe(async (req, res) => {
  await db.query(
    'UPDATE users u JOIN faculty f ON f.user_id = u.id SET u.is_active = ? WHERE f.id = ?',
    [req.body.active ? 1 : 0, Number(req.params.id)]);
  res.json({ message: req.body.active ? 'Faculty activated.' : 'Faculty deactivated.' });
});

// ---------- Subject assignments (faculty_subjects) ----------
exports.getAssignments = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT fs.id, f.name AS faculty, sub.name AS subject, fs.section
     FROM faculty_subjects fs
     JOIN faculty f ON f.id = fs.faculty_id
     JOIN subjects sub ON sub.id = fs.subject_id
     ORDER BY f.name, sub.name, fs.section`);
  res.json(rows);
});

exports.addAssignment = safe(async (req, res) => {
  const section = String(req.body.section || '').trim().toUpperCase();
  if (!/^[A-Z]$/.test(section)) return bad(res, 'Section must be one letter.');
  await db.query('INSERT INTO faculty_subjects (faculty_id, subject_id, section) VALUES (?, ?, ?)',
    [Number(req.body.faculty_id), Number(req.body.subject_id), section]);
  res.json({ message: 'Subject assigned.' });
});

exports.removeAssignment = safe(async (req, res) => {
  await db.query('DELETE FROM faculty_subjects WHERE id = ?', [Number(req.params.id)]);
  res.json({ message: 'Assignment removed.' });
});

// ---------- Complaints ----------
exports.getComplaints = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT c.id, s.usn, c.category, c.description, c.status, c.admin_response
     FROM complaints c JOIN students s ON s.id = c.student_id
     ORDER BY (c.status = 'resolved'), c.id DESC`);
  res.json(rows);
});

exports.updateComplaint = safe(async (req, res) => {
  const { status } = req.body;
  const response = String(req.body.admin_response || '').trim().slice(0, 1000);
  if (!COMPLAINT_STATUS.includes(status)) return bad(res, 'Invalid status.');
  const [found] = await db.query('SELECT id FROM complaints WHERE id = ?', [Number(req.params.id)]);
  if (!found.length) return res.status(404).json({ message: 'Complaint not found.' });
  await db.query('UPDATE complaints SET status = ?, admin_response = ? WHERE id = ?',
    [status, response || null, Number(req.params.id)]);
  res.json({ message: 'Complaint updated.' });
});

// ---------- Events ----------
exports.getEvents = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT e.id, e.title, e.category, e.event_date, e.venue,
            (SELECT COUNT(*) FROM event_registrations r WHERE r.event_id = e.id) AS registrations
     FROM events e ORDER BY e.event_date`);
  res.json(rows);
});

exports.addEvent = safe(async (req, res) => {
  const b = req.body;
  const title = text(b.title, 3, 150);
  if (!title) return bad(res, 'Title must be 3-150 characters.');
  if (!EVENT_TYPES.includes(b.category)) return bad(res, 'Choose a valid type.');
  if (!DATE_FORMAT.test(b.event_date)) return bad(res, 'Choose a valid date.');
  await db.query('INSERT INTO events (title, category, event_date, venue) VALUES (?, ?, ?, ?)',
    [title, b.category, b.event_date, text(b.venue, 0, 100)]);
  res.json({ message: 'Event added.' });
});

// ---------- Announcements (stored in the notifications table) ----------
exports.getAnnouncements = safe(async (req, res) => {
  const [rows] = await db.query(
    'SELECT id, title, message, created_at FROM notifications WHERE user_id IS NULL ORDER BY id DESC LIMIT 50');
  res.json(rows);
});

exports.addAnnouncement = safe(async (req, res) => {
  const title = text(req.body.title, 3, 150);
  const message = text(req.body.message, 5, 1000);
  if (!title || !message) return bad(res, 'Title (3+) and message (5+) are required.');
  await db.query("INSERT INTO notifications (user_id, target_role, title, message) VALUES (NULL, 'all', ?, ?)", [title, message]);
  res.json({ message: 'Announcement published. Students can see it in Notices.' });
});

// ---------- Timetable ----------
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIME_FORMAT = /^\d{2}:\d{2}$/;

exports.getTimetable = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT t.id, d.code AS department, sem.sem_no AS semester, t.section, t.day_of_week,
            t.start_time, t.end_time, sub.name AS subject, f.name AS faculty, c.room_no AS room
     FROM timetable t
     JOIN subjects sub ON sub.id = t.subject_id
     JOIN faculty f ON f.id = t.faculty_id
     JOIN departments d ON d.id = t.department_id
     JOIN semesters sem ON sem.id = t.semester_id
     JOIN classrooms c ON c.id = t.classroom_id
     ORDER BY d.code, sem.sem_no, t.section, FIELD(t.day_of_week, 'Mon','Tue','Wed','Thu','Fri','Sat'), t.start_time`);
  res.json(rows);
});

exports.addTimetable = safe(async (req, res) => {
  const b = req.body;
  const section = String(b.section || '').trim().toUpperCase();
  if (!/^[A-Z]$/.test(section)) return bad(res, 'Section must be one letter.');
  if (!DAYS.includes(b.day_of_week)) return bad(res, 'Choose a day.');
  if (!TIME_FORMAT.test(b.start_time) || !TIME_FORMAT.test(b.end_time) || b.end_time <= b.start_time) {
    return bad(res, 'End time must be after start time.');
  }
  const subjectId = Number(b.subject_id), facultyId = Number(b.faculty_id), roomId = Number(b.classroom_id);
  // Department and semester come from the subject itself
  const [sub] = await db.query('SELECT department_id, semester_id FROM subjects WHERE id = ?', [subjectId]);
  if (!sub.length) return bad(res, 'Choose a valid subject.');
  // The faculty must teach this subject + section (set in the Faculty tab)
  const [assigned] = await db.query(
    'SELECT id FROM faculty_subjects WHERE faculty_id = ? AND subject_id = ? AND section = ?', [facultyId, subjectId, section]);
  if (!assigned.length) return bad(res, 'First assign this subject and section to that faculty (Faculty tab).');
  // Clash check: same room, same faculty, or same class already busy at that time
  const [clash] = await db.query(
    `SELECT id FROM timetable
     WHERE day_of_week = ? AND start_time < ? AND end_time > ?
       AND (classroom_id = ? OR faculty_id = ? OR (department_id = ? AND semester_id = ? AND section = ?))`,
    [b.day_of_week, b.end_time, b.start_time, roomId, facultyId, sub[0].department_id, sub[0].semester_id, section]);
  if (clash.length) return bad(res, 'Clash: the room, faculty or class already has a lecture at that time.');

  await db.query(
    `INSERT INTO timetable (subject_id, faculty_id, department_id, semester_id, section, day_of_week, start_time, end_time, classroom_id)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [subjectId, facultyId, sub[0].department_id, sub[0].semester_id, section, b.day_of_week, b.start_time, b.end_time, roomId]);
  res.json({ message: 'Timetable slot added.' });
});

exports.removeTimetable = safe(async (req, res) => {
  await db.query('DELETE FROM timetable WHERE id = ?', [Number(req.params.id)]);
  res.json({ message: 'Slot removed.' });
});

// ---------- Examinations ----------
exports.getExams = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT e.id, sub.name AS subject, e.exam_type, e.exam_date, e.start_time, c.room_no AS room
     FROM examinations e JOIN subjects sub ON sub.id = e.subject_id
     LEFT JOIN classrooms c ON c.id = e.classroom_id
     ORDER BY e.exam_date, e.start_time`);
  res.json(rows);
});

exports.addExam = safe(async (req, res) => {
  const b = req.body;
  const type = text(b.exam_type, 2, 20);
  if (!type) return bad(res, 'Exam name must be 2-20 characters (e.g. IA2, SEE).');
  if (!DATE_FORMAT.test(b.exam_date) || !TIME_FORMAT.test(b.start_time)) return bad(res, 'Choose a valid date and time.');
  await db.query(
    'INSERT INTO examinations (subject_id, exam_type, exam_date, start_time, classroom_id) VALUES (?, ?, ?, ?, ?)',
    [Number(b.subject_id), type, b.exam_date, b.start_time, Number(b.classroom_id) || null]);
  res.json({ message: 'Exam scheduled.' });
});

exports.removeExam = safe(async (req, res) => {
  await db.query('DELETE FROM examinations WHERE id = ?', [Number(req.params.id)]);
  res.json({ message: 'Exam removed.' });
});

// ---------- Fees ----------
exports.getFees = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT f.id, d.code AS department, sem.sem_no AS semester, f.description, f.amount, f.due_date,
            COALESCE((SELECT SUM(p.amount_paid) FROM fee_payments p WHERE p.fee_id = f.id), 0) AS collected
     FROM fees f JOIN departments d ON d.id = f.department_id JOIN semesters sem ON sem.id = f.semester_id
     ORDER BY d.code, sem.sem_no, f.due_date`);
  res.json(rows);
});

exports.addFee = safe(async (req, res) => {
  const b = req.body;
  const description = text(b.description, 3, 100);
  const amount = Number(b.amount);
  if (!description) return bad(res, 'Description must be 3-100 characters.');
  if (!(amount > 0 && amount <= 10000000)) return bad(res, 'Enter a valid amount.');
  if (!DATE_FORMAT.test(b.due_date)) return bad(res, 'Choose a due date.');
  await db.query('INSERT INTO fees (department_id, semester_id, description, amount, due_date) VALUES (?, ?, ?, ?, ?)',
    [Number(b.department_id), Number(b.semester_id), description, amount, b.due_date]);
  res.json({ message: 'Fee item added.' });
});

exports.getPayments = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT p.receipt_no, s.usn, s.name, fe.description, p.amount_paid, p.paid_on, p.method
     FROM fee_payments p JOIN students s ON s.id = p.student_id JOIN fees fe ON fe.id = p.fee_id
     ORDER BY p.id DESC LIMIT 50`);
  res.json(rows);
});

// Record a payment received at the college office (cash or demand draft)
exports.addPayment = safe(async (req, res) => {
  const usn = String(req.body.usn || '').trim().toUpperCase();
  const amount = Number(req.body.amount_paid);
  if (!['cash', 'dd'].includes(req.body.method)) return bad(res, 'Choose cash or DD.');
  const [st] = await db.query('SELECT id FROM students WHERE usn = ?', [usn]);
  if (!st.length) return bad(res, 'No student with that USN.');
  const info = await balanceFor(st[0].id, Number(req.body.fee_id));
  if (!info) return bad(res, 'That fee item does not apply to this student.');
  if (!(amount > 0) || amount > info.balance) return bad(res, `Amount must be between 1 and the balance (${info.balance}).`);
  await db.query(
    'INSERT INTO fee_payments (student_id, fee_id, amount_paid, paid_on, method, receipt_no) VALUES (?, ?, ?, CURDATE(), ?, ?)',
    [st[0].id, info.id, amount, req.body.method, receiptNo()]);
  res.json({ message: 'Payment recorded.' });
});
