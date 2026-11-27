// authRoutes.js - maps URLs to controller functions.
const express = require('express');
const router = express.Router();
const auth = require('../controllers/authController');
const { requireLogin } = require('../middleware/auth');

router.post('/login', auth.login);
router.get('/me', requireLogin, auth.me);
router.post('/logout', requireLogin, auth.logout);
router.post('/change-password', requireLogin, auth.changePassword);

module.exports = router;
