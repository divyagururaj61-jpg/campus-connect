// facultyController.js - logic for the faculty APIs.
// RULES: the faculty id comes from the login session, and a faculty member can
// only touch a (subject + section) that is listed for them in faculty_subjects.
const db = require('../config/db');

const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}$/;
const EXAMS = ['IA1', 'IA2', 'IA3'];
const MAX_MARKS = 50;
const facultyId = req => req.session.user.profileId;

// Wraps a function so any database error returns a clean "Server error"
const safe = fn => async (req, res) => {
  try { await fn(req, res); }
  catch (err) { console.error(err); res.status(500).json({ message: 'Server error.' }); }
};

// Returns the students of a class ONLY if this faculty teaches that subject + section.
// Returns null when not assigned (the caller then answers 403).
async function getClass(req, subjectId, section) {
  const [assigned] = await db.query(
    'SELECT id FROM faculty_subjects WHERE faculty_id = ? AND subject_id = ? AND section = ?',
    [facultyId(req), subjectId, section]);
  if (!assigned.length) return null;

  const [students] = await db.query(
    `SELECT s.id, s.usn, s.name
     FROM subjects sub
     JOIN students s ON s.department_id = sub.department_id AND s.semester_id = sub.semester_id AND s.section = ?
     JOIN users u ON u.id = s.user_id AND u.is_active = 1
     WHERE sub.id = ? ORDER BY s.usn`, [section, subjectId]);
  return students;
}
const NOT_ASSIGNED = { message: 'This subject/section is not assigned to you.' };

// GET /api/faculty/profile  -> faculty details + assigned subjects
exports.getProfile = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT f.faculty_code, f.name, f.designation, f.email, f.phone, d.name AS department
     FROM faculty f JOIN departments d ON d.id = f.department_id WHERE f.id = ?`, [facultyId(req)]);
  const [subjects] = await db.query(
    `SELECT sub.id AS subject_id, sub.code, sub.name, fs.section, sem.sem_no AS semester
     FROM faculty_subjects fs
     JOIN subjects sub ON sub.id = fs.subject_id
     JOIN semesters sem ON sem.id = sub.semester_id
     WHERE fs.faculty_id = ? ORDER BY sub.name, fs.section`, [facultyId(req)]);
  res.json({ ...rows[0], subjects });
});

// GET /api/faculty/attendance?subject_id=1&section=A&date=2026-11-09
exports.getAttendance = safe(async (req, res) => {
  const subjectId = Number(req.query.subject_id);
  const section = String(req.query.section || '');
  const date = String(req.query.date || '');
  if (!DATE_FORMAT.test(date)) return res.status(400).json({ message: 'Choose a valid date.' });

  const students = await getClass(req, subjectId, section);
  if (!students) return res.status(403).json(NOT_ASSIGNED);

  const [saved] = await db.query(
    'SELECT student_id, status FROM attendance WHERE subject_id = ? AND att_date = ?', [subjectId, date]);
  const statusOf = Object.fromEntries(saved.map(r => [r.student_id, r.status]));
  res.json(students.map(s => ({ ...s, status: statusOf[s.id] || null })));
});

// POST /api/faculty/attendance   body: { subject_id, section, date, records: [{student_id, status}] }
exports.saveAttendance = safe(async (req, res) => {
  const subjectId = Number(req.body.subject_id);
  const { section, date, records } = req.body;
  if (!DATE_FORMAT.test(date) || !Array.isArray(records) || !records.length) {
    return res.status(400).json({ message: 'Date and student records are required.' });
  }
  const students = await getClass(req, subjectId, section);
  if (!students) return res.status(403).json(NOT_ASSIGNED);

  const classIds = new Set(students.map(s => s.id));
  const rows = [];
  for (const r of records) {
    if (!classIds.has(Number(r.student_id)) || !['present', 'absent'].includes(r.status)) {
      return res.status(400).json({ message: 'Invalid attendance data.' });
    }
    rows.push([Number(r.student_id), subjectId, date, r.status, facultyId(req)]);
  }
  // If a row for (student, subject, date) already exists, UPDATE it instead of adding a duplicate
  await db.query(
    `INSERT INTO attendance (student_id, subject_id, att_date, status, marked_by) VALUES ?
     ON DUPLICATE KEY UPDATE status = VALUES(status), marked_by = VALUES(marked_by)`, [rows]);
  res.json({ message: 'Attendance saved.' });
});

// GET /api/faculty/marks?subject_id=1&section=A&exam_type=IA1
exports.getMarks = safe(async (req, res) => {
  const subjectId = Number(req.query.subject_id);
  const section = String(req.query.section || '');
  const exam = String(req.query.exam_type || '');
  if (!EXAMS.includes(exam)) return res.status(400).json({ message: 'Choose a valid exam.' });

  const students = await getClass(req, subjectId, section);
  if (!students) return res.status(403).json(NOT_ASSIGNED);

  const [saved] = await db.query(
    'SELECT student_id, marks_obtained FROM marks WHERE subject_id = ? AND exam_type = ?', [subjectId, exam]);
  const markOf = Object.fromEntries(saved.map(r => [r.student_id, r.marks_obtained]));
  res.json(students.map(s => ({ ...s, marks: markOf[s.id] ?? null })));
});

// POST /api/faculty/marks   body: { subject_id, section, exam_type, records: [{student_id, marks}] }
exports.saveMarks = safe(async (req, res) => {
  const subjectId = Number(req.body.subject_id);
  const { section, exam_type, records } = req.body;
  if (!EXAMS.includes(exam_type) || !Array.isArray(records)) {
    return res.status(400).json({ message: 'Choose an exam and enter marks.' });
  }
  const students = await getClass(req, subjectId, section);
  if (!students) return res.status(403).json(NOT_ASSIGNED);

  const classIds = new Set(students.map(s => s.id));
  const rows = [];
  for (const r of records) {
    if (r.marks === '' || r.marks === null || r.marks === undefined) continue;   // blank = skip
    const m = Number(r.marks);
    if (!classIds.has(Number(r.student_id)) || Number.isNaN(m) || m < 0 || m > MAX_MARKS) {
      return res.status(400).json({ message: `Marks must be numbers from 0 to ${MAX_MARKS}.` });
    }
    rows.push([Number(r.student_id), subjectId, exam_type, m, MAX_MARKS]);
  }
  if (!rows.length) return res.status(400).json({ message: 'Enter at least one mark.' });

  await db.query(
    `INSERT INTO marks (student_id, subject_id, exam_type, marks_obtained, max_marks) VALUES ?
     ON DUPLICATE KEY UPDATE marks_obtained = VALUES(marks_obtained)`, [rows]);
  res.json({ message: 'Marks saved.' });
});

// GET /api/faculty/leaves  -> leave requests of the students this faculty MENTORS
exports.getLeaves = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT l.id, s.usn, s.name, l.from_date, l.to_date, l.reason, l.status, l.remarks
     FROM leave_requests l
     JOIN students s ON s.id = l.student_id
     JOIN mentors m ON m.student_id = s.id
     WHERE m.faculty_id = ?
     ORDER BY (l.status = 'pending') DESC, l.id DESC`, [facultyId(req)]);
  res.json(rows);
});

// POST /api/faculty/leaves/:id   body: { status: 'approved' | 'rejected', remarks }
exports.decideLeave = safe(async (req, res) => {
  const { status } = req.body;
  const remarks = String(req.body.remarks || '').trim().slice(0, 255);
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ message: 'Status must be approved or rejected.' });
  }
  // The JOIN on mentors means only the student's own mentor can decide
  const [result] = await db.query(
    `UPDATE leave_requests l JOIN mentors m ON m.student_id = l.student_id
     SET l.status = ?, l.reviewed_by = ?, l.remarks = ?
     WHERE l.id = ? AND m.faculty_id = ? AND l.status = 'pending'`,
    [status, facultyId(req), remarks, Number(req.params.id), facultyId(req)]);
  if (result.affectedRows === 0) {
    return res.status(404).json({ message: 'Request not found or already decided.' });
  }
  res.json({ message: `Leave ${status}.` });
});

// GET /api/faculty/timetable -> MY lectures
exports.getTimetable = safe(async (req, res) => {
  const [rows] = await db.query(
    `SELECT t.day_of_week, t.start_time, t.end_time, sub.name AS subject, d.code AS department,
            sem.sem_no AS semester, t.section, c.room_no AS room
     FROM timetable t
     JOIN subjects sub ON sub.id = t.subject_id
     JOIN departments d ON d.id = t.department_id
     JOIN semesters sem ON sem.id = t.semester_id
     JOIN classrooms c ON c.id = t.classroom_id
     WHERE t.faculty_id = ?
     ORDER BY FIELD(t.day_of_week, 'Mon','Tue','Wed','Thu','Fri','Sat'), t.start_time`, [facultyId(req)]);
  res.json(rows);
});
