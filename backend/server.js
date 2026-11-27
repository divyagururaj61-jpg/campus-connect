// server.js - starting point of the backend.
require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');

const app = express();

app.use(express.json());   // read JSON sent from the frontend

// Sessions: the server remembers who is logged in using a cookie
app.use(session({
  secret: process.env.SESSION_SECRET,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, maxAge: 1000 * 60 * 60 * 2 } // 2 hours
}));

// API routes
app.use('/api/auth', require('./routes/authRoutes'));
app.use('/api/student', require('./routes/studentRoutes'));   // Phase 2
app.use('/api/faculty', require('./routes/facultyRoutes'));   // Phase 3
app.use('/api/admin', require('./routes/adminRoutes'));       // Phase 4

// Dashboard pages are protected: the wrong role cannot even open the page
['student', 'faculty', 'admin'].forEach(role => {
  app.get(`/${role}.html`, (req, res, next) => {
    if (!req.session.user) return res.redirect('/');
    if (req.session.user.role !== role) return res.status(403).send('Access denied');
    next();
  });
});

// Serve the frontend folder (HTML, CSS, JS)
app.use(express.static(path.join(__dirname, '..', 'frontend')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Campus Connect running at http://localhost:${PORT}`));
