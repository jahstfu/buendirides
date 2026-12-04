const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bcrypt = require('bcryptjs');

const app = express();
app.use(cors());
app.use(express.json());

const db = mysql.createConnection({
  host: 'localhost',
  user: 'root',
  password: 'bomboclat1', // Replace with your actual MySQL root password
  database: 'buendi_rides',
  dateStrings: true,
});

db.connect((err) => {
  if (err) {
    console.error('MySQL connection error:', err);
    return;
  }
  console.log('Connected to MySQL database: buendi_rides');
});

function logAudit(adminName, action, targetId, details) {
  const actor = adminName || 'Admin';
  const sql =
    'INSERT INTO audit_logs (admin_name, action, target_id, details) VALUES (?, ?, ?, ?)';
  db.query(sql, [actor, action, targetId, details], (err) => {
    if (err) console.error('Audit log error:', err.message);
  });
}

// ============================================================================
// SCHEDULES ROUTES
// ============================================================================

// GET all schedules (with origin, blockedSeats, and live seatsLeft)
app.get('/api/schedules', (req, res) => {
  const travelDate = req.query.date || new Date().toISOString().split('T')[0];

  const sql = `
    SELECT 
      s.id,
      s.operator,
      s.origin,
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
      s.blocked_seats AS blockedSeats,
      (
        SELECT COUNT(*) 
        FROM bookings b 
        WHERE b.operator = s.operator 
          AND b.destination = s.destination 
          AND b.travel_date = ?
          AND b.status != 'Cancelled'
      ) AS bookedCount
    FROM schedules s
  `;

  db.query(sql, [travelDate], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });

    const formatted = results.map((row) => {
      const blockedList = row.blockedSeats
        ? row.blockedSeats.split(',').map((s) => s.trim()).filter(Boolean)
        : [];
      const bookedCount = Number(row.bookedCount) || 0;
      const seatsLeft =
        row.status === 'Full' || row.status === 'Departed'
          ? 0
          : Math.max(0, Number(row.seats) - bookedCount - blockedList.length);

      return {
        ...row,
        origin: row.origin || 'Buendia (Gil Puyat), Manila',
        blockedSeats: blockedList,
        seatsLeft,
        amenities: row.amenities
          ? row.amenities.split(',').map((a) => a.trim()).filter(Boolean)
          : [],
      };
    });

    res.json(formatted);
  });
});

// POST add a new schedule
app.post('/api/schedules', (req, res) => {
  const {
    id,
    operator,
    origin = 'Buendia (Gil Puyat), Manila',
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
    adminName = 'Admin',
  } = req.body;

  const amenitiesStr = Array.isArray(amenities) ? amenities.join(', ') : amenities;

  const sql = `
    INSERT INTO schedules 
      (id, operator, origin, destination, departure, arrival_time, duration, bus_class, price, seats, status, gate, route_type, stops, amenities, blocked_seats)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '')
  `;

  db.query(
    sql,
    [
      id,
      operator,
      origin,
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
      logAudit(adminName, 'CREATE_SCHEDULE', id, `Added ${operator} to ${destination} (${departure})`);
      res.status(201).json({
        id,
        operator,
        origin,
        destination,
        departure,
        arrivalTime,
        durationLabel,
        busClass,
        price,
        seats,
        seatsLeft: seats,
        blockedSeats: [],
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
    origin = 'Buendia (Gil Puyat), Manila',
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
    adminName = 'Admin',
  } = req.body;

  const amenitiesStr = Array.isArray(amenities) ? amenities.join(', ') : amenities;

  const sql = `
    UPDATE schedules 
    SET operator=?, origin=?, destination=?, departure=?, arrival_time=?, duration=?, bus_class=?, price=?, seats=?, status=?, gate=?, route_type=?, stops=?, amenities=?
    WHERE id=?
  `;

  db.query(
    sql,
    [
      operator,
      origin,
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
      logAudit(adminName, 'UPDATE_SCHEDULE', req.params.id, `Updated ${operator} to ${destination} (PHP ${price})`);
      res.json({
        id: req.params.id,
        operator,
        origin,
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

// PATCH update trip status (Scheduled, Boarding, Delayed, Full, Departed)
app.patch('/api/schedules/:id/status', (req, res) => {
  const { status, adminName = 'Admin' } = req.body;
  db.query('UPDATE schedules SET status = ? WHERE id = ?', [status, req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    logAudit(adminName, 'STATUS_CHANGE', req.params.id, `Changed trip status to ${status}`);
    res.json({ id: req.params.id, status });
  });
});

// PATCH update blocked seats for a schedule
app.patch('/api/schedules/:id/blocked-seats', (req, res) => {
  const { blockedSeats = [], adminName = 'Admin' } = req.body;
  const blockedStr = Array.isArray(blockedSeats) ? blockedSeats.join(', ') : String(blockedSeats);

  db.query(
    'UPDATE schedules SET blocked_seats = ? WHERE id = ?',
    [blockedStr, req.params.id],
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      logAudit(
        adminName,
        'BLOCK_SEATS',
        req.params.id,
        `Updated blocked seats (${blockedSeats.length} blocked)`
      );
      res.json({ id: req.params.id, blockedSeats });
    }
  );
});

// DELETE a schedule
app.delete('/api/schedules/:id', (req, res) => {
  const adminName = req.query.adminName || 'Admin';
  db.query('DELETE FROM schedules WHERE id = ?', [req.params.id], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    logAudit(adminName, 'DELETE_SCHEDULE', req.params.id, `Deleted schedule ${req.params.id}`);
    res.json({ deleted: req.params.id });
  });
});

// ============================================================================
// AUDIT LOGS ROUTE
// ============================================================================

app.get('/api/audit-logs', (req, res) => {
  const sql =
    'SELECT id, admin_name AS adminName, action, target_id AS targetId, details, created_at AS createdAt FROM audit_logs ORDER BY id DESC LIMIT 100';
  db.query(sql, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// ============================================================================
// BOOKINGS ROUTES
// ============================================================================

// GET bookings (filtered by userId for commuters, or all bookings for Admin)
app.get('/api/bookings', (req, res) => {
  const { userId } = req.query;

  let sql = `
    SELECT 
      ref,
      user_id AS userId,
      passenger,
      operator,
      destination,
      travel_date AS date,
      return_date AS returnDate,
      trip_type AS tripType,
      seat,
      fare,
      discount_type AS discountType,
      discount_id_ref AS discountIdRef,
      payment_method AS paymentMethod,
      status
    FROM bookings
  `;
  const params = [];

  if (userId) {
    sql += ' WHERE user_id = ?';
    params.push(userId);
  }

  sql += ' ORDER BY travel_date DESC';

  db.query(sql, params, (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json(results);
  });
});

// GET occupied seat numbers (combines booked seats + admin-blocked seats)
app.get('/api/bookings/occupied', (req, res) => {
  const { operator, destination, date } = req.query;

  const bookedSql = `
    SELECT seat 
    FROM bookings 
    WHERE operator = ? AND destination = ? AND travel_date = ? AND status != 'Cancelled'
  `;

  const blockedSql = `
    SELECT blocked_seats 
    FROM schedules 
    WHERE operator = ? AND destination = ?
    LIMIT 1
  `;

  db.query(bookedSql, [operator, destination, date], (err, bookedRows) => {
    if (err) return res.status(500).json({ error: err.message });

    db.query(blockedSql, [operator, destination], (err2, schedRows) => {
      if (err2) return res.status(500).json({ error: err2.message });

      const booked = bookedRows.map((r) => r.seat);
      const blocked =
        schedRows[0]?.blocked_seats
          ? schedRows[0].blocked_seats.split(',').map((s) => s.trim()).filter(Boolean)
          : [];

      const combined = Array.from(new Set([...booked, ...blocked]));
      res.json(combined);
    });
  });
});

// POST create a new booking (linked to logged-in userId)
app.post('/api/bookings', (req, res) => {
  const {
    ref,
    userId,
    passenger,
    operator,
    destination,
    date,
    returnDate = null,
    tripType = 'One-Way',
    seat,
    fare,
    discountType = 'none',
    discountIdRef = null,
    paymentMethod = 'GCash',
    status = 'Confirmed',
  } = req.body;

  if (!userId) {
    return res.status(401).json({ error: 'You must be logged in to book a ride.' });
  }

  const sql = `
    INSERT INTO bookings 
      (ref, user_id, passenger, operator, destination, travel_date, return_date, trip_type, seat, fare, discount_type, discount_id_ref, payment_method, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  db.query(
    sql,
    [
      ref,
      userId,
      passenger,
      operator,
      destination,
      date,
      returnDate,
      tripType,
      seat,
      fare,
      discountType,
      discountIdRef,
      paymentMethod,
      status,
    ],
    (err) => {
      if (err) return res.status(500).json({ error: err.message });
      res.status(201).json({
        ref,
        userId,
        passenger,
        operator,
        destination,
        date,
        returnDate,
        tripType,
        seat,
        fare,
        discountType,
        discountIdRef,
        paymentMethod,
        status,
      });
    }
  );
});

// PATCH commuter cancel booking
app.patch('/api/bookings/:ref/cancel', (req, res) => {
  const { userId } = req.body;
  const sql = 'UPDATE bookings SET status = "Cancelled" WHERE ref = ? AND user_id = ?';
  db.query(sql, [req.params.ref, userId], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Booking not found or unauthorized.' });
    }
    res.json({ ref: req.params.ref, status: 'Cancelled' });
  });
});

// PATCH commuter reschedule booking date
app.patch('/api/bookings/:ref/reschedule', (req, res) => {
  const { userId, newDate } = req.body;
  if (!newDate) {
    return res.status(400).json({ error: 'New travel date is required.' });
  }
  const sql =
    'UPDATE bookings SET travel_date = ? WHERE ref = ? AND user_id = ? AND status != "Cancelled"';
  db.query(sql, [newDate, req.params.ref, userId], (err, result) => {
    if (err) return res.status(500).json({ error: err.message });
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Booking not found or already cancelled.' });
    }
    res.json({ ref: req.params.ref, date: newDate });
  });
});

// PUT update booking status (Admin)
app.put('/api/bookings/:ref', (req, res) => {
  const { status } = req.body;
  db.query('UPDATE bookings SET status = ? WHERE ref = ?', [status, req.params.ref], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ ref: req.params.ref, status });
  });
});

// DELETE a booking (Admin)
app.delete('/api/bookings/:ref', (req, res) => {
  db.query('DELETE FROM bookings WHERE ref = ?', [req.params.ref], (err) => {
    if (err) return res.status(500).json({ error: err.message });
    res.json({ deleted: req.params.ref });
  });
});

// ============================================================================
// AUTHENTICATION ROUTES
// ============================================================================

app.post('/api/auth/register', async (req, res) => {
  const { fullName, email, password } = req.body;

  if (!fullName || !email || !password) {
    return res.status(400).json({ error: 'All fields are required.' });
  }
  if (password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }

  try {
    const hashedPassword = await bcrypt.hash(password, 10);
    const sql =
      'INSERT INTO users (full_name, email, password_hash, role) VALUES (?, ?, ?, ?)';

    db.query(
      sql,
      [fullName.trim(), email.trim().toLowerCase(), hashedPassword, 'commuter'],
      (err, result) => {
        if (err) {
          if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'An account with this email already exists.' });
          }
          return res.status(500).json({ error: err.message });
        }

        res.status(201).json({
          user: {
            id: result.insertId,
            fullName: fullName.trim(),
            email: email.trim().toLowerCase(),
            role: 'commuter',
          },
        });
      }
    );
  } catch (err) {
    res.status(500).json({ error: 'Server error while creating account.' });
  }
});

app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }

  const sql = 'SELECT id, full_name, email, password_hash, role FROM users WHERE email = ?';
  db.query(sql, [email.trim().toLowerCase()], async (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const user = results[0];
    const isMatch = await bcrypt.compare(password, user.password_hash);
    if (!isMatch) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    res.json({
      user: {
        id: user.id,
        fullName: user.full_name,
        email: user.email,
        role: user.role,
      },
    });
  });
});

const resetCodes = new Map();

app.post('/api/auth/forgot-password', (req, res) => {
  const { email } = req.body;
  if (!email) {
    return res.status(400).json({ error: 'Please enter your email address.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  db.query('SELECT id FROM users WHERE email = ?', [normalizedEmail], (err, results) => {
    if (err) return res.status(500).json({ error: err.message });
    if (results.length === 0) {
      return res.status(404).json({ error: 'No account found with that email address.' });
    }

    const code = String(Math.floor(100000 + Math.random() * 900000));
    resetCodes.set(normalizedEmail, {
      code,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    res.json({
      message: 'Reset code generated.',
      devCode: code,
    });
  });
});

app.post('/api/auth/reset-password', async (req, res) => {
  const { email, code, newPassword } = req.body;
  if (!email || !code || !newPassword) {
    return res.status(400).json({ error: 'Email, reset code, and new password are required.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters.' });
  }

  const normalizedEmail = email.trim().toLowerCase();
  const record = resetCodes.get(normalizedEmail);

  if (!record || record.code !== String(code).trim()) {
    return res.status(400).json({ error: 'Invalid reset code.' });
  }
  if (Date.now() > record.expiresAt) {
    resetCodes.delete(normalizedEmail);
    return res.status(400).json({ error: 'Reset code has expired. Please request a new one.' });
  }

  try {
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    db.query(
      'UPDATE users SET password_hash = ? WHERE email = ?',
      [hashedPassword, normalizedEmail],
      (err) => {
        if (err) return res.status(500).json({ error: err.message });
        resetCodes.delete(normalizedEmail);
        res.json({ message: 'Password updated successfully.' });
      }
    );
  } catch (err) {
    res.status(500).json({ error: 'Server error while resetting password.' });
  }
});

const PORT = 5000;
app.listen(PORT, () => {
  console.log(`Buendi-Rides server running on http://localhost:${PORT}`);
});