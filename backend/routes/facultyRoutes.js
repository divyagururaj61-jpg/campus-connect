// facultyRoutes.js - every route here is for FACULTY ONLY.
const express = require('express');
const router = express.Router();
const c = require('../controllers/facultyController');
const { requireRole } = require('../middleware/auth');

router.use(requireRole('faculty'));   // runs before every route below

router.get('/profile', c.getProfile);
router.get('/attendance', c.getAttendance);
router.post('/attendance', c.saveAttendance);
router.get('/marks', c.getMarks);
router.post('/marks', c.saveMarks);
router.get('/leaves', c.getLeaves);
router.post('/leaves/:id', c.decideLeave);

router.get('/timetable', c.getTimetable);

module.exports = router;
