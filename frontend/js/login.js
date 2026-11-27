// login.js - handles the role tabs and sends the login request to the backend.
let selectedRole = 'student';
const labels = { student: 'USN', faculty: 'Faculty ID', admin: 'Admin ID' };

// Feature highlights and the password eye icon (icons come from ui.js)
document.getElementById('featureRow').innerHTML = [['check', 'Attendance'], ['chart', 'Marks'], ['clock', 'Timetable'], ['wallet', 'Fees']]
  .map(([i, t]) => `<div>${icon(i, 18)}${t}</div>`).join('');
const pwToggle = document.getElementById('pwToggle');
pwToggle.innerHTML = icon('eye', 18);
pwToggle.addEventListener('click', () => {
  const pw = document.getElementById('password');
  const show = pw.type === 'password';
  pw.type = show ? 'text' : 'password';
  pwToggle.innerHTML = icon(show ? 'eyeoff' : 'eye', 18);
  pwToggle.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
});

function selectRole(role) {
  selectedRole = role;
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.dataset.role === role));
  document.getElementById('idLabel').textContent = labels[role];
}
// Change the selected role when a tab is clicked
document.querySelectorAll('.tab').forEach(tab => tab.addEventListener('click', () => selectRole(tab.dataset.role)));

// Demo chips fill the form (same demo accounts as before)
document.querySelectorAll('.demo-chip').forEach(chip => chip.addEventListener('click', () => {
  selectRole(chip.dataset.role);
  document.getElementById('loginId').value = chip.dataset.id;
  document.getElementById('password').value = chip.dataset.pw;
}));

// Send login data to POST /api/auth/login
document.getElementById('loginForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  const message = document.getElementById('message');
  const btn = document.getElementById('loginBtn');
  message.textContent = '';
  btn.disabled = true; btn.textContent = 'Signing in...';
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        role: selectedRole,
        loginId: document.getElementById('loginId').value,
        password: document.getElementById('password').value
      })
    });
    const data = await response.json().catch(() => ({}));
    if (response.ok) {
      window.location.href = `/${data.role}.html`;
      return;
    }
    message.textContent = data.message || 'Login failed. Please try again.';
  } catch (err) {
    message.textContent = 'Cannot reach the server. Is it running?';
  }
  btn.disabled = false; btn.textContent = 'Login';
});
