// feeHelper.js - small shared helpers for fee logic (used by admin and student).
const db = require('../config/db');

// Returns { id, description, amount, paid, balance } for ONE student and ONE fee item.
// Returns null if that fee does not belong to the student's department + semester.
async function balanceFor(studentId, feeId) {
  const [rows] = await db.query(
    `SELECT f.id, f.description, f.amount,
            COALESCE((SELECT SUM(p.amount_paid) FROM fee_payments p
                      WHERE p.fee_id = f.id AND p.student_id = ?), 0) AS paid
     FROM fees f
     JOIN students s ON s.id = ? AND s.department_id = f.department_id AND s.semester_id = f.semester_id
     WHERE f.id = ?`, [studentId, studentId, feeId]);
  if (!rows.length) return null;
  const amount = Number(rows[0].amount), paid = Number(rows[0].paid);
  return { id: rows[0].id, description: rows[0].description, amount, paid, balance: amount - paid };
}

// A unique-looking receipt number, e.g. GAT4821907345
const receiptNo = () => 'GAT' + Date.now().toString().slice(-8) + Math.floor(10 + Math.random() * 90);

module.exports = { balanceFor, receiptNo };
