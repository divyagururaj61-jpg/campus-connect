// studentRoutes.js - every route here is for STUDENTS ONLY.
const express = require('express');
const router = express.Router();
const c = require('../controllers/studentController');
const { requireRole } = require('../middleware/auth');

router.use(requireRole('student'));   // runs before every route below

router.get('/profile', c.getProfile);
router.get('/announcements', c.getAnnouncements);
router.get('/attendance', c.getAttendance);
router.get('/marks', c.getMarks);
router.get('/leaves', c.getLeaves);
router.post('/leaves', c.applyLeave);
router.get('/complaints', c.getComplaints);
router.post('/complaints', c.addComplaint);
router.get('/events', c.getEvents);
router.post('/events/:id/register', c.registerEvent);

router.get('/timetable', c.getTimetable);
router.get('/exams', c.getExams);
router.get('/fees', c.getFees);
router.get('/payments', c.getPayments);
router.post('/fees/:id/pay', c.payFee);

module.exports = router;
