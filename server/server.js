const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');

const app = express();
app.use(cors());
app.use(express.json());

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'bomboclat1', // Update if your MySQL has a password
  database: 'buendi_rides',
});

db.connect((err) => {
  if (err) {
    console.error('MySQL connection error:', err);
    return;
  }
  console.log('Connected to MySQL database: buendi_rides');
});

// ============================================================================
// SCHEDULES ROUTES
// ============================================================================

// GET all schedules (with live seatsLeft calculated from bookings)
app.get('/api/schedules', (req, res) => {
  const travelDate = req.query.date || new Date().toISOString().split('T')[0];

  const sql = `
    SELECT 
      s.id,
      s.operator,
      s.destination,
      s.departure,
      s.arrival_time AS arrivalTime,
      s.duration AS durationLabel,
      s.bus_class AS busClass,
      s.price,
      s.seats,
      s.status,
      s.gate,
      s.route_type AS routeType,
      s.stops,
      s.amenities,
      GREATEST(0, s.seats - (
        SELECT COUNT(*) 
        FROM bookings b 
        WHERE b.operator = s.operator 
          AND b.destination = s.destination 
          AND b.travel_date = ?
          AND b.status != 'Cancelled'
      )) AS seatsLeft
    FROM schedules s
  `;

  db.query(sql, [travelDate], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });

    const formatted = results.map((row) => ({
      ...row,
      amenities: row.amenities
        ? row.amenities.split(',').map((a) => a.trim()).filter(Boolean)
        : [],
    }));

    res.json(formatted);
  });
});

// POST add a new schedule
app.post('/api/schedules', (req, res) => {
  const {
    id,
    operator,
    destination,
    departure,
    arrivalTime = '12:00 PM',
    durationLabel = 'Est. 3h',
    busClass,
    price,
    seats,
    status = 'Scheduled',
    gate = 'Bay 1',
    routeType = 'Direct',
    stops = '',
    amenities = 'Reclining Seats, Charging Ports',
  } = req.body;

  const amenitiesStr = Array.isArray(amenities) ? amenities.join(', ') : amenities;

  const sql = `
    INSERT INTO schedules 
      (id, operator, destination, departure, arrival_time, duration, bus_class, price, seats, status, gate, route_type, stops, amenities)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.query(
    sql,
    [
      id,
      operator,
      destination,
      departure,
      arrivalTime,
      durationLabel,
      busClass,
      price,
      seats,
      status,
      gate,
      routeType,
      stops,
      amenitiesStr,
    ],
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({
        id,
        operator,
        destination,
        departure,
        arrivalTime,
        durationLabel,
        busClass,
        price,
        seats,
        seatsLeft: seats,
        status,
        gate,
        routeType,
        stops,
        amenities: amenitiesStr.split(',').map((a) => a.trim()).filter(Boolean),
      });
    }
  );
});

// PUT update a schedule
app.put('/api/schedules/:id', (req, res) => {
  const {
    operator,
    destination,
    departure,
    arrivalTime = '12:00 PM',
    durationLabel = 'Est. 3h',
    busClass,
    price,
    seats,
    status = 'Scheduled',
    gate = 'Bay 1',
    routeType = 'Direct',
    stops = '',
    amenities = 'Reclining Seats, Charging Ports',
  } = req.body;

  const amenitiesStr = Array.isArray(amenities) ? amenities.join(', ') : amenities;

  const sql = `
    UPDATE schedules 
    SET operator=?, destination=?, departure=?, arrival_time=?, duration=?, bus_class=?, price=?, seats=?, status=?, gate=?, route_type=?, stops=?, amenities=?
    WHERE id=?
  `;

  db.query(
    sql,
    [
      operator,
      destination,
      departure,
      arrivalTime,
      durationLabel,
      busClass,
      price,
      seats,
      status,
      gate,
      routeType,
      stops,
      amenitiesStr,
      req.params.id,
    ],
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.json({
        id: req.params.id,
        operator,
        destination,
        departure,
        arrivalTime,
        durationLabel,
        busClass,
        price,
        seats,
        status,
        gate,
        routeType,
        stops,
        amenities: amenitiesStr.split(',').map((a) => a.trim()).filter(Boolean),
      });
    }
  );
});

// PATCH toggle bus departure status (Scheduled <-> Departed)
app.patch('/api/schedules/:id/status', (req, res) => {
  const { status } = req.body;
  db.query('UPDATE schedules SET status = ? WHERE id = ?', [status, req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ id: req.params.id, status });
  });
});

// DELETE a schedule
app.delete('/api/schedules/:id', (req, res) => {
  db.query('DELETE FROM schedules WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ deleted: req.params.id });
  });
});

// ============================================================================
// BOOKINGS ROUTES
// ============================================================================

// GET all bookings
app.get('/api/bookings', (req, res) => {
  const sql =
    'SELECT ref, passenger, operator, destination, travel_date AS date, seat, fare, status FROM bookings ORDER BY travel_date DESC';
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// POST create a new booking
app.post('/api/bookings', (req, res) => {
  const { ref, passenger, operator, destination, date, seat, fare, status = 'Confirmed' } = req.body;
  const sql =
    'INSERT INTO bookings (ref, passenger, operator, destination, travel_date, seat, fare, status) VALUES (?, ?, ?, ?, ?, ?, ?, ?)';
  db.query(sql, [ref, passenger, operator, destination, date, seat, fare, status], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.status(201).json({ ref, passenger, operator, destination, date, seat, fare, status });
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
    res.json({ deleted: req.params.ref });
  });
});

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Buendi-Rides server running on http://localhost:${PORT}`);
});