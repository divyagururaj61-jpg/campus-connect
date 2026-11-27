// authController.js - login, logout, current user, change password.
const bcrypt = require('bcryptjs');
const db = require('../config/db');

// Which table holds the profile (name etc.) for each role
const PROFILE_QUERY = {
  student: 'SELECT id, name FROM students WHERE user_id = ?',
  faculty: 'SELECT id, name FROM faculty WHERE user_id = ?',
  admin:   'SELECT id, name FROM admins WHERE user_id = ?'
};

// POST /api/auth/login   body: { role, loginId, password }
async function login(req, res) {
  try {
    const { role, loginId, password } = req.body;

    // 1. Validate input
    if (!['student', 'faculty', 'admin'].includes(role) || !loginId || !password) {
      return res.status(400).json({ message: 'Role, ID and password are required.' });
    }

    // 2. Find the user (? placeholders = parameterized query, stops SQL injection)
    const [rows] = await db.query(
      'SELECT * FROM users WHERE login_id = ? AND role = ? AND is_active = 1',
      [String(loginId).trim(), role]
    );
    const user = rows[0];

    // 3. Compare typed password with the stored hash
    const ok = user && await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      // Same message for both cases so attackers cannot guess valid IDs
      return res.status(401).json({ message: 'Invalid ID or password.' });
    }

    // 4. Load the profile and save details in the session
    const [profile] = await db.query(PROFILE_QUERY[role], [user.id]);
    req.session.user = {
      userId: user.id,
      role: user.role,
      loginId: user.login_id,
      profileId: profile[0].id,
      name: profile[0].name
    };

    res.json({ message: 'Login successful', role: user.role, name: profile[0].name });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
}

// GET /api/auth/me - tells the frontend who is logged in
function me(req, res) {
  res.json(req.session.user);
}

// POST /api/auth/logout
function logout(req, res) {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ message: 'Logged out' });
  });
}

// POST /api/auth/change-password   body: { currentPassword, newPassword }
async function changePassword(req, res) {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword || newPassword.length < 8) {
      return res.status(400).json({ message: 'New password must be at least 8 characters.' });
    }
    const [rows] = await db.query('SELECT password_hash FROM users WHERE id = ?', [req.session.user.userId]);
    if (!(await bcrypt.compare(currentPassword, rows[0].password_hash))) {
      return res.status(401).json({ message: 'Current password is wrong.' });
    }
    const hash = await bcrypt.hash(newPassword, 10);
    await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [hash, req.session.user.userId]);
    res.json({ message: 'Password changed successfully.' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ message: 'Server error.' });
  }
}

module.exports = { login, me, logout, changePassword };
