-- =====================================================
-- CAMPUS CONNECT - Database script (Phase 1)
-- Run:  mysql -u root -p < sql/campus_connect.sql
-- Users, students, faculty, attendance and marks are inserted
-- by backend/database/seed.js (it needs bcrypt for passwords).
-- =====================================================
DROP DATABASE IF EXISTS campus_connect_db;
CREATE DATABASE campus_connect_db;
USE campus_connect_db;

-- 1. users: one row per login (student, faculty or admin)
CREATE TABLE users (
  id INT AUTO_INCREMENT PRIMARY KEY,
  login_id VARCHAR(30) NOT NULL UNIQUE,      -- USN / Faculty ID / Admin ID
  password_hash VARCHAR(100) NOT NULL,       -- bcrypt hash, never plain text
  role ENUM('student','faculty','admin') NOT NULL,
  is_active TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  INDEX idx_users_role (role)
);

-- 5. departments
CREATE TABLE departments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(10) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL
);

-- 6. semesters
CREATE TABLE semesters (
  id INT AUTO_INCREMENT PRIMARY KEY,
  sem_no TINYINT NOT NULL UNIQUE,
  academic_year VARCHAR(9) NOT NULL
);

-- 2. students
CREATE TABLE students (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  usn VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  department_id INT NOT NULL,
  semester_id INT NOT NULL,
  section CHAR(1) NOT NULL,
  email VARCHAR(100),
  phone VARCHAR(15),
  guardian_name VARCHAR(100),
  guardian_phone VARCHAR(15),
  photo VARCHAR(255),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  FOREIGN KEY (semester_id) REFERENCES semesters(id),
  INDEX idx_students_class (department_id, semester_id, section)
);

-- 3. faculty
CREATE TABLE faculty (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  faculty_code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  department_id INT NOT NULL,
  designation VARCHAR(60),
  email VARCHAR(100),
  phone VARCHAR(15),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  FOREIGN KEY (department_id) REFERENCES departments(id)
);

-- 4. admins
CREATE TABLE admins (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NOT NULL UNIQUE,
  admin_code VARCHAR(20) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(100),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

-- 30. classrooms (created early because other tables use it)
CREATE TABLE classrooms (
  id INT AUTO_INCREMENT PRIMARY KEY,
  room_no VARCHAR(20) NOT NULL UNIQUE,
  building VARCHAR(50) NOT NULL,
  floor TINYINT NOT NULL,
  capacity INT,
  room_type ENUM('classroom','lab','seminar_hall') DEFAULT 'classroom'
);

-- 7. subjects
CREATE TABLE subjects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  code VARCHAR(15) NOT NULL UNIQUE,
  name VARCHAR(100) NOT NULL,
  department_id INT NOT NULL,
  semester_id INT NOT NULL,
  credits TINYINT DEFAULT 3,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  FOREIGN KEY (semester_id) REFERENCES semesters(id)
);

-- 8. faculty_subjects: which faculty teaches which subject to which section
CREATE TABLE faculty_subjects (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  subject_id INT NOT NULL,
  section CHAR(1) NOT NULL,
  UNIQUE KEY uq_fac_sub (faculty_id, subject_id, section),
  FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

-- 9. attendance
CREATE TABLE attendance (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  subject_id INT NOT NULL,
  att_date DATE NOT NULL,
  status ENUM('present','absent') NOT NULL,
  marked_by INT,
  UNIQUE KEY uq_att (student_id, subject_id, att_date),
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  FOREIGN KEY (marked_by) REFERENCES faculty(id) ON DELETE SET NULL
);

-- 10. marks
CREATE TABLE marks (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  subject_id INT NOT NULL,
  exam_type ENUM('IA1','IA2','IA3','Assignment','SEE') NOT NULL,
  marks_obtained DECIMAL(5,2) NOT NULL,
  max_marks DECIMAL(5,2) NOT NULL DEFAULT 50,
  UNIQUE KEY uq_marks (student_id, subject_id, exam_type),
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
);

-- 11. assignments
CREATE TABLE assignments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  subject_id INT NOT NULL,
  faculty_id INT NOT NULL,
  section CHAR(1) NOT NULL,
  title VARCHAR(150) NOT NULL,
  description TEXT,
  due_date DATE NOT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE CASCADE
);

-- 12. assignment_submissions
CREATE TABLE assignment_submissions (
  id INT AUTO_INCREMENT PRIMARY KEY,
  assignment_id INT NOT NULL,
  student_id INT NOT NULL,
  file_path VARCHAR(255) NOT NULL,
  submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  grade DECIMAL(5,2),
  remarks VARCHAR(255),
  UNIQUE KEY uq_sub (assignment_id, student_id),
  FOREIGN KEY (assignment_id) REFERENCES assignments(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- 13. study_materials
CREATE TABLE study_materials (
  id INT AUTO_INCREMENT PRIMARY KEY,
  subject_id INT NOT NULL,
  faculty_id INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  material_type ENUM('notes','lab_manual','pdf','other') DEFAULT 'notes',
  file_path VARCHAR(255) NOT NULL,
  uploaded_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE CASCADE
);

-- 14. fees (fee structure)
CREATE TABLE fees (
  id INT AUTO_INCREMENT PRIMARY KEY,
  department_id INT NOT NULL,
  semester_id INT NOT NULL,
  description VARCHAR(100) NOT NULL,
  amount DECIMAL(10,2) NOT NULL,
  due_date DATE NOT NULL,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  FOREIGN KEY (semester_id) REFERENCES semesters(id)
);

-- 15. fee_payments (SIMULATED payments only - no real gateway)
CREATE TABLE fee_payments (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  fee_id INT NOT NULL,
  amount_paid DECIMAL(10,2) NOT NULL,
  paid_on DATE NOT NULL,
  method ENUM('cash','online_demo','dd') DEFAULT 'online_demo',
  receipt_no VARCHAR(30) NOT NULL UNIQUE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (fee_id) REFERENCES fees(id) ON DELETE CASCADE
);

-- 16. leave_requests
CREATE TABLE leave_requests (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  from_date DATE NOT NULL,
  to_date DATE NOT NULL,
  reason VARCHAR(255) NOT NULL,
  status ENUM('pending','approved','rejected') DEFAULT 'pending',
  reviewed_by INT,
  remarks VARCHAR(255),
  applied_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (reviewed_by) REFERENCES faculty(id) ON DELETE SET NULL
);

-- 17. timetable
CREATE TABLE timetable (
  id INT AUTO_INCREMENT PRIMARY KEY,
  subject_id INT NOT NULL,
  faculty_id INT NOT NULL,
  department_id INT NOT NULL,
  semester_id INT NOT NULL,
  section CHAR(1) NOT NULL,
  day_of_week ENUM('Mon','Tue','Wed','Thu','Fri','Sat') NOT NULL,
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  classroom_id INT NOT NULL,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE CASCADE,
  FOREIGN KEY (department_id) REFERENCES departments(id),
  FOREIGN KEY (semester_id) REFERENCES semesters(id),
  FOREIGN KEY (classroom_id) REFERENCES classrooms(id)
);

-- 18. examinations
CREATE TABLE examinations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  subject_id INT NOT NULL,
  exam_type VARCHAR(20) NOT NULL,
  exam_date DATE NOT NULL,
  start_time TIME NOT NULL,
  classroom_id INT,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  FOREIGN KEY (classroom_id) REFERENCES classrooms(id) ON DELETE SET NULL
);

-- 19. notifications (user_id NULL + target_role = broadcast to a whole role)
CREATE TABLE notifications (
  id INT AUTO_INCREMENT PRIMARY KEY,
  user_id INT NULL,
  target_role ENUM('student','faculty','admin','all') DEFAULT 'all',
  title VARCHAR(150) NOT NULL,
  message TEXT NOT NULL,
  is_read TINYINT(1) DEFAULT 0,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  INDEX idx_notif_user (user_id)
);

-- 21. clubs
CREATE TABLE clubs (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL UNIQUE,
  description TEXT,
  coordinator_id INT,
  FOREIGN KEY (coordinator_id) REFERENCES faculty(id) ON DELETE SET NULL
);

-- 20. events
CREATE TABLE events (
  id INT AUTO_INCREMENT PRIMARY KEY,
  title VARCHAR(150) NOT NULL,
  description TEXT,
  category ENUM('event','workshop','seminar','hackathon','competition','club_activity') NOT NULL,
  event_date DATE NOT NULL,
  venue VARCHAR(100),
  club_id INT,
  FOREIGN KEY (club_id) REFERENCES clubs(id) ON DELETE SET NULL
);

-- 22. event_registrations
CREATE TABLE event_registrations (
  id INT AUTO_INCREMENT PRIMARY KEY,
  event_id INT NOT NULL,
  student_id INT NOT NULL,
  registered_on TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_reg (event_id, student_id),
  FOREIGN KEY (event_id) REFERENCES events(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- 23. complaints
CREATE TABLE complaints (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  category ENUM('classroom','laboratory','wifi','electrical','cleanliness','other') NOT NULL,
  description TEXT NOT NULL,
  status ENUM('submitted','in_progress','resolved') DEFAULT 'submitted',
  assigned_department_id INT,
  admin_response TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (assigned_department_id) REFERENCES departments(id) ON DELETE SET NULL
);

-- 24. feedback
CREATE TABLE feedback (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  subject_id INT,
  rating TINYINT NOT NULL,
  comments TEXT,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL
);

-- 25. lost_found
CREATE TABLE lost_found (
  id INT AUTO_INCREMENT PRIMARY KEY,
  reported_by INT NOT NULL,                 -- students.id
  report_type ENUM('lost','found') NOT NULL,
  item_name VARCHAR(100) NOT NULL,
  description TEXT,
  location VARCHAR(100),
  image_path VARCHAR(255),
  status ENUM('open','claimed','closed') DEFAULT 'open',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (reported_by) REFERENCES students(id) ON DELETE CASCADE
);

-- 26. achievements (shown only after admin approval)
CREATE TABLE achievements (
  id INT AUTO_INCREMENT PRIMARY KEY,
  student_id INT NOT NULL,
  title VARCHAR(150) NOT NULL,
  category ENUM('academic','competition','certificate') NOT NULL,
  description TEXT,
  certificate_path VARCHAR(255),
  status ENUM('pending','approved','rejected') DEFAULT 'pending',
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- 27. mentors: one mentor per student
CREATE TABLE mentors (
  id INT AUTO_INCREMENT PRIMARY KEY,
  faculty_id INT NOT NULL,
  student_id INT NOT NULL UNIQUE,
  FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE CASCADE,
  FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
);

-- 28. mentor_queries
CREATE TABLE mentor_queries (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mentor_id INT NOT NULL,
  query_text TEXT NOT NULL,
  reply_text TEXT,
  status ENUM('open','answered') DEFAULT 'open',
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (mentor_id) REFERENCES mentors(id) ON DELETE CASCADE
);

-- 29. alumni
CREATE TABLE alumni (
  id INT AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  batch_year YEAR NOT NULL,
  company VARCHAR(100),
  designation VARCHAR(100),
  achievement TEXT,
  career_guidance TEXT
);

-- ---------------- SAMPLE DATA (no real people) ----------------
INSERT INTO departments (code, name) VALUES
 ('CSE','Computer Science and Engineering'),
 ('ISE','Information Science and Engineering'),
 ('ECE','Electronics and Communication Engineering');

INSERT INTO semesters (sem_no, academic_year) VALUES
 (1,'2026-2027'),(2,'2026-2027'),(3,'2026-2027'),(4,'2026-2027'),
 (5,'2026-2027'),(6,'2026-2027'),(7,'2026-2027'),(8,'2026-2027');

INSERT INTO classrooms (room_no, building, floor, capacity, room_type) VALUES
 ('A-101','Main Block',1,60,'classroom'),
 ('A-102','Main Block',1,60,'classroom'),
 ('B-201','Block B',2,60,'classroom'),
 ('LAB-1','Block B',1,40,'lab'),
 ('SH-1','Main Block',0,200,'seminar_hall');

INSERT INTO subjects (code, name, department_id, semester_id, credits) VALUES
 ('DEMO501','Web Technology',2,5,4),
 ('DEMO502','Database Management Systems',2,5,4),
 ('DEMO503','Computer Networks',2,5,3),
 ('DEMO504','Software Engineering',2,5,3);

INSERT INTO fees (department_id, semester_id, description, amount, due_date) VALUES
 (2,5,'Tuition Fee',60000.00,'2026-12-15'),
 (2,5,'Exam Fee',3000.00,'2026-12-20');

INSERT INTO clubs (name, description) VALUES
 ('Coding Club','Weekly coding practice and contests'),
 ('Cultural Club','Music, dance and drama activities');

INSERT INTO events (title, description, category, event_date, venue, club_id) VALUES
 ('Demo Hackathon','24-hour sample hackathon','hackathon','2026-12-05','Seminar Hall',1),
 ('Web Dev Workshop','Intro to full-stack web','workshop','2026-11-25','LAB-1',1);

INSERT INTO alumni (name, batch_year, company, designation, achievement, career_guidance) VALUES
 ('Sample Alumnus One',2020,'Demo Tech Pvt Ltd','Software Engineer','Led a demo product launch','Build projects and practise problem solving.');
