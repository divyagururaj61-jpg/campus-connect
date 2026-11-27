// seedStudentData.js - adds DEMO attendance and marks for the demo students.
// Run once:  npm run seed:data     (safe to run again: INSERT IGNORE skips duplicates)
require('dotenv').config();
const db = require('../config/db');

async function run() {
  const [students] = await db.query('SELECT id FROM students ORDER BY id');
  const [subjects] = await db.query('SELECT id FROM subjects ORDER BY id');
  if (!students.length || !subjects.length) throw new Error('Run "npm run seed" first.');

  // Weekdays from 1 to 14 October 2026
  const dates = [];
  for (let d = 1; d <= 14; d++) {
    const day = new Date(2026, 9, d).getDay();           // 0 = Sunday, 6 = Saturday
    if (day !== 0 && day !== 6) dates.push('2026-10-' + String(d).padStart(2, '0'));
  }

  const attendance = [];
  const marks = [];
  students.forEach((st, si) => {
    subjects.forEach((sub, ui) => {
      dates.forEach((date, di) => {
        // Student 1: a few absences. Student 2: many absences (shows the shortage warning).
        const absent = si === 0 ? (di + ui) % 6 === 0 : (di + ui) % 3 === 0;
        attendance.push([st.id, sub.id, date, absent ? 'absent' : 'present']);
      });
      marks.push([st.id, sub.id, 'IA1', 30 + ((ui * 3 + si * 5) % 18), 50]);
      marks.push([st.id, sub.id, 'IA2', 28 + ((ui * 4 + si * 3) % 20), 50]);
    });
  });

  await db.query('INSERT IGNORE INTO attendance (student_id, subject_id, att_date, status) VALUES ?', [attendance]);
  await db.query('INSERT IGNORE INTO marks (student_id, subject_id, exam_type, marks_obtained, max_marks) VALUES ?', [marks]);
  console.log('Demo attendance and marks added.');
  process.exit(0);
}

run().catch(e => { console.error(e.message); process.exit(1); });
