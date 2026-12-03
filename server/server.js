const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

// MySQL Connection Pool
const db = mysql.createPool({
  host: 'localhost',
  user: 'root',        // Change to your MySQL username
  password: 'bomboclat1',        // Change to your MySQL password
  database: 'buendi_rides',
});

// ========================
// SCHEDULES ROUTES
// ========================

// GET all schedules
app.get('/api/schedules', (req, res) => {
  const sql = 'SELECT id, operator, destination, departure, bus_class AS busClass, price, seats FROM schedules';
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// POST add a new schedule
app.post('/api/schedules', (req, res) => {
  const { id, operator, destination, departure, busClass, price, seats } = req.body;
  const sql = 'INSERT INTO schedules (id, operator, destination, departure, bus_class, price, seats) VALUES (?, ?, ?, ?, ?, ?, ?)';
  db.query(sql, [id, operator, destination, departure, busClass, price, seats], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ id, operator, destination, departure, busClass, price, seats });
  });
});

// PUT update a schedule
app.put('/api/schedules/:id', (req, res) => {
  const { operator, destination, departure, busClass, price, seats } = req.body;
  const sql = 'UPDATE schedules SET operator=?, destination=?, departure=?, bus_class=?, price=?, seats=? WHERE id=?';
  db.query(sql, [operator, destination, departure, busClass, price, seats, req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: req.params.id, operator, destination, departure, busClass, price, seats });
  });
});

// DELETE a schedule
app.delete('/api/schedules/:id', (req, res) => {
  db.query('DELETE FROM schedules WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ deleted: true });
  });
});

// ========================
// BOOKINGS ROUTES
// ========================

// GET all bookings
app.get('/api/bookings', (req, res) => {
  const sql = "SELECT ref, passenger, operator, destination, DATE_FORMAT(travel_date, '%Y-%m-%d') AS date, seat, fare, status FROM bookings ORDER BY travel_date DESC";
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// PUT update booking status
app.put('/api/bookings/:ref', (req, res) => {
  const { status } = req.body;
  db.query('UPDATE bookings SET status = ? WHERE ref = ?', [status, req.params.ref], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ ref: req.params.ref, status });
  });
});

// DELETE a booking
app.delete('/api/bookings/:ref', (req, res) => {
  db.query('DELETE FROM bookings WHERE ref = ?', [req.params.ref], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ deleted: true });
  });
});

app.listen(5000, () => {
  console.log('BUENDI-RIDES API running on http://localhost:5000');
});