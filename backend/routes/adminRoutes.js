// adminRoutes.js - every route here is for ADMINS ONLY.
const express = require('express');
const router = express.Router();
const c = require('../controllers/adminController');
const { requireRole } = require('../middleware/auth');

router.use(requireRole('admin'));   // runs before every route below

router.get('/stats', c.getStats);
router.get('/lookups', c.getLookups);

router.get('/students', c.getStudents);
router.post('/students', c.addStudent);
router.post('/students/:id/active', c.setStudentActive);

router.get('/faculty', c.getFaculty);
router.post('/faculty', c.addFaculty);
router.post('/faculty/:id/active', c.setFacultyActive);

router.get('/assignments', c.getAssignments);
router.post('/assignments', c.addAssignment);
router.delete('/assignments/:id', c.removeAssignment);

router.get('/complaints', c.getComplaints);
router.post('/complaints/:id', c.updateComplaint);

router.get('/events', c.getEvents);
router.post('/events', c.addEvent);

router.get('/announcements', c.getAnnouncements);
router.post('/announcements', c.addAnnouncement);

router.get('/timetable', c.getTimetable);
router.post('/timetable', c.addTimetable);
router.delete('/timetable/:id', c.removeTimetable);

router.get('/exams', c.getExams);
router.post('/exams', c.addExam);
router.delete('/exams/:id', c.removeExam);

router.get('/fees', c.getFees);
router.post('/fees', c.addFee);
router.get('/payments', c.getPayments);
router.post('/payments', c.addPayment);

module.exports = router;
