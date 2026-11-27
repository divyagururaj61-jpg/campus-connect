// studentController.js - the logic for each student API.
// IMPORTANT: the student id ALWAYS comes from the login session (profileId),
// never from the browser. So a student can never read another student's data.
const db = require('../config/db');
const { balanceFor, receiptNo } = require('./feeHelper');

const CATEGORIES = ['classroom', 'laboratory', 'wifi', 'electrical', 'cleanliness', 'other'];
const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
const studentId = req => req.session.user.profileId;

// Wraps a function so any database error returns a clean "Server error"
const safe = fn => async (req, res) => {
  try { await fn(req, res); }
  catch (err) { console.error(err); res.status(500).json({ message: 'Server error.' }); }
};

// GET /api/student/profile
exports.getProfile = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT s.usn, s.name, s.section, s.email, s.phone, s.guardian_name, s.guardian_phone,
            d.name AS department, sem.sem_no AS semester
     FROM students s
     JOIN departments d ON d.id = s.department_id
     JOIN semesters sem ON sem.id = s.semester_id
     WHERE s.id = ?`, [studentId(req)]);
  res.json(rows[0]);
});

// GET /api/student/attendance  -> subject-wise totals and percentage
exports.getAttendance = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT sub.name AS subject, COUNT(a.id) AS total, COALESCE(SUM(a.status = 'present'), 0) AS present
     FROM students st
     JOIN subjects sub ON sub.department_id = st.department_id AND sub.semester_id = st.semester_id
     LEFT JOIN attendance a ON a.subject_id = sub.id AND a.student_id = st.id
     WHERE st.id = ?
     GROUP BY sub.id, sub.name`, [studentId(req)]);
  const result = rows.map(r => ({
    subject: r.subject,
    total: Number(r.total),
    present: Number(r.present),
    percentage: Number(r.total) ? Math.round(100 * Number(r.present) / Number(r.total)) : 0
  }));
  res.json(result);
});

// GET /api/student/marks
exports.getMarks = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT sub.name AS subject, m.exam_type, m.marks_obtained, m.max_marks
     FROM marks m JOIN subjects sub ON sub.id = m.subject_id
     WHERE m.student_id = ? ORDER BY sub.name, m.exam_type`, [studentId(req)]);
  res.json(rows);
});

// GET /api/student/leaves
exports.getLeaves = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT id, from_date, to_date, reason, status, remarks
     FROM leave_requests WHERE student_id = ? ORDER BY id DESC`, [studentId(req)]);
  res.json(rows);
});

// POST /api/student/leaves   body: { from_date, to_date, reason }
exports.applyLeave = safe(async (req, res) => {
  const { from_date, to_date } = req.body;
  const reason = String(req.body.reason || '').trim();
  if (!DATE_FORMAT.test(from_date) || !DATE_FORMAT.test(to_date)) {
    return res.status(400).json({ message: 'Please choose valid dates.' });
  }
  if (to_date < from_date) {
    return res.status(400).json({ message: 'End date cannot be before start date.' });
  }
  if (reason.length < 5 || reason.length > 255) {
    return res.status(400).json({ message: 'Reason must be 5 to 255 characters.' });
  }
  await db.query(
    'INSERT INTO leave_requests (student_id, from_date, to_date, reason) VALUES (?, ?, ?, ?)',
    [studentId(req), from_date, to_date, reason]);
  res.json({ message: 'Leave request submitted.' });
});

// GET /api/student/complaints
exports.getComplaints = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT id, category, description, status, admin_response, created_at
     FROM complaints WHERE student_id = ? ORDER BY id DESC`, [studentId(req)]);
  res.json(rows);
});

// POST /api/student/complaints   body: { category, description }
exports.addComplaint = safe(async (req, res) => {
  const { category } = req.body;
  const description = String(req.body.description || '').trim();
  if (!CATEGORIES.includes(category)) {
    return res.status(400).json({ message: 'Please choose a valid category.' });
  }
  if (description.length < 10 || description.length > 1000) {
    return res.status(400).json({ message: 'Description must be 10 to 1000 characters.' });
  }
  await db.query(
    'INSERT INTO complaints (student_id, category, description) VALUES (?, ?, ?)',
    [studentId(req), category, description]);
  res.json({ message: 'Complaint submitted.' });
});

// GET /api/student/events  -> all events + whether THIS student registered
exports.getEvents = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT e.id, e.title, e.category, e.event_date, e.venue,
            (SELECT COUNT(*) FROM event_registrations r
             WHERE r.event_id = e.id AND r.student_id = ?) AS registered
     FROM events e ORDER BY e.event_date`, [studentId(req)]);
  res.json(rows.map(r => ({ ...r, registered: Number(r.registered) > 0 })));
});

// POST /api/student/events/:id/register
exports.registerEvent = safe(async (req, res) => {
  const eventId = Number(req.params.id);
  const [events] = await db.query('SELECT id FROM events WHERE id = ?', [eventId]);
  if (!events.length) return res.status(404).json({ message: 'Event not found.' });
  // INSERT IGNORE: if already registered, the UNIQUE key blocks the duplicate silently
  await db.query('INSERT IGNORE INTO event_registrations (event_id, student_id) VALUES (?, ?)',
    [eventId, studentId(req)]);
  res.json({ message: 'Registered for the event.' });
});

// GET /api/student/announcements -> notices published by the admin
exports.getAnnouncements = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT id, title, message, created_at FROM notifications
     WHERE user_id IS NULL AND target_role IN ('student', 'all')
     ORDER BY id DESC LIMIT 20`);
  res.json(rows);
});

const DAY_ORDER = "FIELD(t.day_of_week, 'Mon','Tue','Wed','Thu','Fri','Sat')";

// GET /api/student/timetable -> the lectures of MY class (department + semester + section)
exports.getTimetable = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT t.day_of_week, t.start_time, t.end_time, sub.name AS subject, f.name AS faculty, c.room_no AS room
     FROM students st
     JOIN timetable t ON t.department_id = st.department_id AND t.semester_id = st.semester_id AND t.section = st.section
     JOIN subjects sub ON sub.id = t.subject_id
     JOIN faculty f ON f.id = t.faculty_id
     JOIN classrooms c ON c.id = t.classroom_id
     WHERE st.id = ? ORDER BY ${DAY_ORDER}, t.start_time`, [studentId(req)]);
  res.json(rows);
});

// GET /api/student/exams
exports.getExams = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT sub.name AS subject, e.exam_type, e.exam_date, e.start_time, c.room_no AS room
     FROM students st
     JOIN subjects sub ON sub.department_id = st.department_id AND sub.semester_id = st.semester_id
     JOIN examinations e ON e.subject_id = sub.id
     LEFT JOIN classrooms c ON c.id = e.classroom_id
     WHERE st.id = ? ORDER BY e.exam_date, e.start_time`, [studentId(req)]);
  res.json(rows);
});

// GET /api/student/fees -> my fee items with paid / balance / status
exports.getFees = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT f.id, f.description, f.amount, f.due_date, COALESCE(SUM(p.amount_paid), 0) AS paid
     FROM students st
     JOIN fees f ON f.department_id = st.department_id AND f.semester_id = st.semester_id
     LEFT JOIN fee_payments p ON p.fee_id = f.id AND p.student_id = st.id
     WHERE st.id = ? GROUP BY f.id, f.description, f.amount, f.due_date ORDER BY f.due_date`, [studentId(req)]);
  const today = new Date().toLocaleDateString('en-CA');   // YYYY-MM-DD
  res.json(rows.map(r => {
    const amount = Number(r.amount), paid = Number(r.paid), balance = amount - paid;
    return { id: r.id, description: r.description, amount, paid, balance, due_date: r.due_date,
      status: balance <= 0 ? 'Paid' : (paid > 0 ? 'Partial' : 'Pending'), overdue: balance > 0 && r.due_date < today };
  }));
});

// GET /api/student/payments -> payment history (for receipts)
exports.getPayments = safe(async (req, res) => {
  const [[me]] = await db.query('SELECT name, usn FROM students WHERE id = ?', [studentId(req)]);
  const [payments] = await db.query(
    `SELECT p.receipt_no, fe.description, p.amount_paid, p.paid_on, p.method
     FROM fee_payments p JOIN fees fe ON fe.id = p.fee_id
     WHERE p.student_id = ? ORDER BY p.id DESC`, [studentId(req)]);
  res.json({ student: me, payments });
});

// POST /api/student/fees/:id/pay -> SIMULATED payment of the remaining balance (no real money)
exports.payFee = safe(async (req, res) => {
  const info = await balanceFor(studentId(req), Number(req.params.id));
  if (!info) return res.status(404).json({ message: 'Fee item not found.' });
  if (info.balance <= 0) return res.status(400).json({ message: 'This fee is already paid.' });
  await db.query(
    "INSERT INTO fee_payments (student_id, fee_id, amount_paid, paid_on, method, receipt_no) VALUES (?, ?, ?, CURDATE(), 'online_demo', ?)",
    [studentId(req), info.id, info.balance, receiptNo()]);
  res.json({ message: 'Demo payment successful. Receipt is in Payment History.' });
});
