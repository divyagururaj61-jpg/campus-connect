// seed.js - inserts DEMO users with bcrypt-hashed passwords.
// Run once after creating the database:  npm run seed
require('dotenv').config();
const bcrypt = require('bcrypt');
const db = require('../config/db');

async function addUser(loginId, password, role) {
  const hash = await bcrypt.hash(password, 10);
  const [r] = await db.query(
    'INSERT INTO users (login_id, password_hash, role) VALUES (?, ?, ?)', [loginId, hash, role]);
  return r.insertId;
}

async function seed() {
  // ---- Admin ----
  const adminUser = await addUser('ADMIN001', 'Admin@123', 'admin');
  await db.query('INSERT INTO admins (user_id, admin_code, name, email) VALUES (?,?,?,?)',
    [adminUser, 'ADMIN001', 'Demo Administrator', 'admin@demo.edu']);

  // ---- Faculty (department 2 = ISE) ----
  const facUser = await addUser('FAC001', 'Faculty@123', 'faculty');
  const [f] = await db.query(
    'INSERT INTO faculty (user_id, faculty_code, name, department_id, designation, email, phone) VALUES (?,?,?,?,?,?,?)',
    [facUser, 'FAC001', 'Demo Faculty One', 2, 'Assistant Professor', 'faculty1@demo.edu', '9000000001']);
  const facultyId = f.insertId;

  // Faculty 1 teaches subjects 1 and 2 to section A
  await db.query('INSERT INTO faculty_subjects (faculty_id, subject_id, section) VALUES (?,1,"A"),(?,2,"A")',
    [facultyId, facultyId]);

  // ---- Students (department 2, semester 5, section A) ----
  const students = [
    ['1DEMO23IS001', 'Demo Student One', 'student1@demo.edu'],
    ['1DEMO23IS002', 'Demo Student Two', 'student2@demo.edu']
  ];
  for (const [usn, name, email] of students) {
    const uid = await addUser(usn, 'Student@123', 'student');
    const [s] = await db.query(
      `INSERT INTO students (user_id, usn, name, department_id, semester_id, section, email, phone, guardian_name, guardian_phone)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [uid, usn, name, 2, 5, 'A', email, '9000000010', 'Demo Guardian', '9000000020']);
    await db.query('INSERT INTO mentors (faculty_id, student_id) VALUES (?,?)', [facultyId, s.insertId]);
  }

  console.log('Seed complete.');
  console.log('Admin:   ADMIN001     / Admin@123');
  console.log('Faculty: FAC001       / Faculty@123');
  console.log('Student: 1DEMO23IS001 / Student@123');
  process.exit(0);
}

seed().catch(e => { console.error(e.message); process.exit(1); });
