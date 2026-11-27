// db.js - ONE shared connection pool to MySQL (reuses connections).
require('dotenv').config();
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true   // dates come back as plain "2026-10-05" text (no timezone surprises)
});

module.exports = pool;
