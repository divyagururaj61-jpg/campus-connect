// seedAcademics.js - adds DEMO timetable slots and exams (only if the timetable is empty).
// Run once:  npm run seed:academics
require('dotenv').config();
const db = require('../config/db');

async function run() {
  const [[count]] = await db.query('SELECT COUNT(*) AS n FROM timetable');
  if (count.n > 0) { console.log('Timetable already has data. Nothing added.'); process.exit(0); }

  const [fac] = await db.query("SELECT id FROM faculty WHERE faculty_code = 'FAC001'");
  const [subs] = await db.query('SELECT id, department_id, semester_id FROM subjects ORDER BY id LIMIT 2');
  const [rooms] = await db.query('SELECT id FROM classrooms ORDER BY id');
  if (!fac.length || subs.length < 2 || rooms.length < 3) throw new Error('Run the SQL file and "npm run seed" first.');

  const [a, b] = subs;
  const slot = (sub, day, start, end, room) =>
    [sub.id, fac[0].id, sub.department_id, sub.semester_id, 'A', day, start, end, rooms[room].id];
  const slots = [
    slot(a, 'Mon', '09:00', '10:00', 0), slot(b, 'Mon', '10:00', '11:00', 0),
    slot(b, 'Tue', '09:00', '10:00', 1), slot(a, 'Wed', '11:00', '12:00', 2),
    slot(a, 'Thu', '09:00', '10:00', 0), slot(b, 'Fri', '10:00', '11:00', 1)
  ];
  await db.query(
    `INSERT INTO timetable (subject_id, faculty_id, department_id, semester_id, section, day_of_week, start_time, end_time, classroom_id)
     VALUES ?`, [slots]);
  await db.query(
    'INSERT INTO examinations (subject_id, exam_type, exam_date, start_time, classroom_id) VALUES ?',
    [[[a.id, 'IA3', '2026-11-23', '10:00', rooms[0].id], [b.id, 'IA3', '2026-11-25', '10:00', rooms[0].id]]]);
  console.log('Demo timetable and exams added.');
  process.exit(0);
}
run().catch(e => { console.error(e.message); process.exit(1); });
