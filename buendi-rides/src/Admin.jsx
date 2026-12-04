import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import './Admin.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const EMPTY_FORM = {
  id: '',
  operator: 'DLTB Co.',
  origin: 'Buendia (Gil Puyat), Manila',
  destination: '',
  departure: '',
  arrivalTime: '',
  durationLabel: '',
  busClass: 'Regular Aircon',
  price: '',
  seats: 45,
  gate: 'Bay 1',
  routeType: 'Direct',
  stops: '',
  amenities: 'Reclining Seats, Charging Ports',
  status: 'Scheduled',
};

function generateSeatLayout(totalSeats = 40) {
  const cols = ['A', 'B', 'C', 'D'];
  const seats = [];
  const count = Math.max(16, Math.min(60, Number(totalSeats) || 40));
  for (let i = 0; i < count; i++) {
    seats.push(`${Math.floor(i / 4) + 1}${cols[i % 4]}`);
  }
  return seats;
}

function downloadCSV(filename, headers, rows) {
  const escape = (val) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const csvContent = [
    headers.map(escape).join(','),
    ...rows.map((row) => row.map(escape).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

export default function Admin() {
  const navigate = useNavigate();
  const [adminUser] = useState(() => {
    try {
      const saved = localStorage.getItem('buendi_user');
      return saved ? JSON.parse(saved) : { fullName: 'Admin' };
    } catch {
      return { fullName: 'Admin' };
    }
  });

  const [activeTab, setActiveTab] = useState('dashboard');
  const [schedules, setSchedules] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Seat Blocker Modal State
  const [seatManagerTrip, setSeatManagerTrip] = useState(null);
  const [tempBlockedSeats, setTempBlockedSeats] = useState([]);

  // Passenger Manifest State
  const [manifestTripId, setManifestTripId] = useState('');
  const [manifestDate, setManifestDate] = useState(() => new Date().toISOString().split('T')[0]);

  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    try {
      const [schedRes, bookRes, auditRes] = await Promise.all([
        fetch(`${API_URL}/schedules`),
        fetch(`${API_URL}/bookings`),
        fetch(`${API_URL}/audit-logs`),
      ]);
      const schedData = await schedRes.json();
      const bookData = await bookRes.json();
      const auditData = await auditRes.json();

      const sList = Array.isArray(schedData) ? schedData : [];
      setSchedules(sList);
      setBookings(Array.isArray(bookData) ? bookData : []);
      setAuditLogs(Array.isArray(auditData) ? auditData : []);

      if (!manifestTripId && sList.length > 0) {
        setManifestTripId(sList[0].id);
      }
    } catch (err) {
      console.error('Admin fetch error:', err);
      toast.error('Failed to load admin data.');
    }
  }

  // --- ANALYTICS DATA ---
  const activeBookings = bookings.filter((b) => b.status !== 'Cancelled');
  const totalRevenue = activeBookings.reduce((sum, b) => sum + Number(b.fare), 0);
  const totalSeatsCapacity = schedules.reduce((sum, s) => sum + Number(s.seats), 0);

  const revenueByOperator = Object.values(
    activeBookings.reduce((acc, b) => {
      if (!acc[b.operator]) acc[b.operator] = { operator: b.operator, revenue: 0 };
      acc[b.operator].revenue += Number(b.fare);
      return acc;
    }, {})
  );

  const bookingsPerDay = Object.values(
    activeBookings.reduce((acc, b) => {
      if (!acc[b.date]) acc[b.date] = { date: b.date, count: 0 };
      acc[b.date].count += 1;
      return acc;
    }, {})
  ).sort((a, b) => a.date.localeCompare(b.date));

  const popularRoutes = Object.values(
    activeBookings.reduce((acc, b) => {
      if (!acc[b.destination]) acc[b.destination] = { route: b.destination, bookings: 0 };
      acc[b.destination].bookings += 1;
      return acc;
    }, {})
  )
    .sort((a, b) => b.bookings - a.bookings)
    .slice(0, 6);

  // --- SCHEDULE HANDLERS ---
  function handleFormChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSaveSchedule(e) {
    e.preventDefault();
    if (!formData.destination.trim() || !formData.departure.trim() || !formData.price) return;

    const payload = {
      ...formData,
      price: Number(formData.price),
      seats: Number(formData.seats),
      origin: formData.origin.trim() || 'Buendia (Gil Puyat), Manila',
      arrivalTime: formData.arrivalTime.trim() || '12:00 PM',
      durationLabel: formData.durationLabel.trim() || 'Est. 3h',
      gate: formData.gate.trim() || 'Bay 1',
      routeType: formData.routeType.trim() || 'Direct',
      stops: formData.stops.trim() || `Buendia (Gil Puyat) -> ${formData.destination.trim()}`,
      amenities: formData.amenities,
      status: formData.status || 'Scheduled',
      adminName: adminUser.fullName,
    };

    try {
      if (editingId) {
        const res = await fetch(`${API_URL}/schedules/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        const updated = await res.json();
        setSchedules((prev) => prev.map((item) => (item.id === editingId ? updated : item)));
        setEditingId(null);
        toast.success(`Schedule ${editingId} updated.`);
      } else {
        const newId =
          formData.operator.split(' ')[0].toUpperCase() +
          '-' +
          Math.floor(100 + Math.random() * 900);

        const res = await fetch(`${API_URL}/schedules`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...payload, id: newId }),
        });
        const created = await res.json();
        setSchedules((prev) => [...prev, created]);
        toast.success(`Schedule ${newId} added.`);
      }

      setFormData(EMPTY_FORM);
      fetchData();
    } catch (err) {
      console.error(err);
      toast.error('Failed to save schedule.');
    }
  }

  function handleEditClick(schedule) {
    setEditingId(schedule.id);
    setFormData({
      ...EMPTY_FORM,
      ...schedule,
      amenities: Array.isArray(schedule.amenities)
        ? schedule.amenities.join(', ')
        : schedule.amenities || '',
    });
  }

  function handleCancelEdit() {
    setEditingId(null);
    setFormData(EMPTY_FORM);
  }

  async function handleDeleteSchedule(id) {
    if (!window.confirm(`Delete schedule ${id}?`)) return;
    try {
      await fetch(`${API_URL}/schedules/${id}?adminName=${encodeURIComponent(adminUser.fullName)}`, {
        method: 'DELETE',
      });
      setSchedules((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) handleCancelEdit();
      toast.success(`Schedule ${id} removed.`);
      fetchData();
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete schedule.');
    }
  }

  async function handleScheduleStatusChange(id, newStatus) {
    try {
      await fetch(`${API_URL}/schedules/${id}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus, adminName: adminUser.fullName }),
      });
      setSchedules((prev) =>
        prev.map((item) => (item.id === id ? { ...item, status: newStatus } : item))
      );
      toast.success(`Trip ${id} marked as ${newStatus}.`);
      fetchData();
    } catch (err) {
      console.error(err);
      toast.error('Failed to update bus status.');
    }
  }

  // --- SEAT BLOCKER HANDLERS ---
  function openSeatManager(trip) {
    setSeatManagerTrip(trip);
    setTempBlockedSeats(Array.isArray(trip.blockedSeats) ? trip.blockedSeats : []);
  }

  function toggleBlockedSeat(seatId) {
    setTempBlockedSeats((prev) =>
      prev.includes(seatId) ? prev.filter((s) => s !== seatId) : [...prev, seatId]
    );
  }

  async function saveBlockedSeats() {
    if (!seatManagerTrip) return;
    try {
      await fetch(`${API_URL}/schedules/${seatManagerTrip.id}/blocked-seats`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blockedSeats: tempBlockedSeats,
          adminName: adminUser.fullName,
        }),
      });
      toast.success(`Updated blocked seats for ${seatManagerTrip.id}.`);
      setSeatManagerTrip(null);
      fetchData();
    } catch (err) {
      console.error(err);
      toast.error('Failed to save blocked seats.');
    }
  }

  // --- BOOKING HANDLERS ---
  async function handleStatusChange(ref, newStatus) {
    try {
      await fetch(`${API_URL}/bookings/${ref}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      setBookings((prev) =>
        prev.map((b) => (b.ref === ref ? { ...b, status: newStatus } : b))
      );
      toast.success(`Booking ${ref} set to ${newStatus}.`);
    } catch (err) {
      console.error(err);
      toast.error('Failed to update booking status.');
    }
  }

  async function handleDeleteBooking(ref) {
    if (!window.confirm(`Delete booking ${ref}?`)) return;
    try {
      await fetch(`${API_URL}/bookings/${ref}`, { method: 'DELETE' });
      setBookings((prev) => prev.filter((b) => b.ref !== ref));
      toast.success(`Booking ${ref} deleted.`);
    } catch (err) {
      console.error(err);
      toast.error('Failed to delete booking.');
    }
  }

  // --- CSV EXPORTS ---
  function exportAllBookingsCSV() {
    downloadCSV(
      `buendi-rides-bookings-${new Date().toISOString().split('T')[0]}.csv`,
      ['Ref', 'Passenger', 'Operator', 'Destination', 'Date', 'Trip Type', 'Seat', 'Fare', 'Payment', 'Status'],
      filteredBookings.map((b) => [
        b.ref,
        b.passenger,
        b.operator,
        b.destination,
        b.date,
        b.tripType || 'One-Way',
        b.seat,
        b.fare,
        b.paymentMethod || 'GCash',
        b.status,
      ])
    );
    toast.success('Bookings exported to CSV.');
  }

  const manifestTrip = schedules.find((s) => s.id === manifestTripId) || null;
  const manifestPassengers = bookings.filter(
    (b) =>
      manifestTrip &&
      b.operator === manifestTrip.operator &&
      b.destination === manifestTrip.destination &&
      b.date === manifestDate &&
      b.status !== 'Cancelled'
  );

  function exportManifestCSV() {
    if (!manifestTrip) return;
    downloadCSV(
      `manifest-${manifestTrip.id}-${manifestDate}.csv`,
      ['Seat', 'Ref', 'Passenger', 'Discount', 'ID Ref', 'Status'],
      manifestPassengers.map((b) => [
        b.seat,
        b.ref,
        b.passenger,
        b.discountType || 'none',
        b.discountIdRef || '',
        b.status,
      ])
    );
    toast.success('Passenger manifest exported to CSV.');
  }

  const filteredBookings = bookings.filter(
    (b) =>
      b.passenger.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.ref.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.operator.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="admin-layout">
      {/* LEFT SIDEBAR */}
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <h2>BUENDI-RIDES</h2>
          <span>ADMIN PORTAL</span>
        </div>

        <nav className="admin-nav">
          <button
            type="button"
            className={`admin-nav-btn ${activeTab === 'dashboard' ? 'active' : ''}`}
            onClick={() => setActiveTab('dashboard')}
          >
            DASHBOARD
          </button>
          <button
            type="button"
            className={`admin-nav-btn ${activeTab === 'schedules' ? 'active' : ''}`}
            onClick={() => setActiveTab('schedules')}
          >
            BUS SCHEDULES
          </button>
          <button
            type="button"
            className={`admin-nav-btn ${activeTab === 'manifest' ? 'active' : ''}`}
            onClick={() => setActiveTab('manifest')}
          >
            PASSENGER MANIFEST
          </button>
          <button
            type="button"
            className={`admin-nav-btn ${activeTab === 'bookings' ? 'active' : ''}`}
            onClick={() => setActiveTab('bookings')}
          >
            MANAGE BOOKINGS
          </button>
          <button
            type="button"
            className={`admin-nav-btn ${activeTab === 'audit' ? 'active' : ''}`}
            onClick={() => setActiveTab('audit')}
          >
            AUDIT LOG
          </button>
        </nav>

        <div className="admin-sidebar-footer">
          <button type="button" className="admin-exit-btn" onClick={() => navigate('/')}>
            BACK TO WEBSITE
          </button>
        </div>
      </aside>

      {/* MAIN CONTENT AREA */}
      <main className="admin-main">
        <header className="admin-topbar">
          <h1 className="admin-page-title">
            {activeTab === 'dashboard' && 'TERMINAL DASHBOARD'}
            {activeTab === 'schedules' && 'MANAGE BUS SCHEDULES'}
            {activeTab === 'manifest' && 'PASSENGER BOARDING MANIFEST'}
            {activeTab === 'bookings' && 'PASSENGER BOOKINGS'}
            {activeTab === 'audit' && 'SCHEDULE AUDIT LOG'}
          </h1>
          <div className="admin-badge">BUENDIA HUB - {adminUser.fullName.toUpperCase()}</div>
        </header>

        <div className="admin-content">
          {/* TAB 1: DASHBOARD + RECHARTS */}
          {activeTab === 'dashboard' && (
            <div className="dashboard-section">
              <div className="stats-grid">
                <div className="stat-card">
                  <span className="stat-label">ACTIVE SCHEDULES</span>
                  <span className="stat-value">{schedules.length}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">ACTIVE BOOKINGS</span>
                  <span className="stat-value">{activeBookings.length}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">TOTAL REVENUE</span>
                  <span className="stat-value">PHP {totalRevenue.toLocaleString()}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">FLEET SEAT CAPACITY</span>
                  <span className="stat-value">{totalSeatsCapacity}</span>
                </div>
              </div>

              {/* ANALYTICS CHARTS */}
              <div className="charts-grid">
                <div className="admin-panel chart-panel">
                  <h2 className="panel-title">REVENUE PER OPERATOR (PHP)</h2>
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height={240}>
                      <BarChart data={revenueByOperator}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="operator" />
                        <YAxis />
                        <Tooltip />
                        <Bar dataKey="revenue" fill="#a86d7d" stroke="#000000" strokeWidth={1.5} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="admin-panel chart-panel">
                  <h2 className="panel-title">BOOKINGS PER DAY</h2>
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height={240}>
                      <LineChart data={bookingsPerDay}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="date" />
                        <YAxis allowDecimals={false} />
                        <Tooltip />
                        <Line
                          type="monotone"
                          dataKey="count"
                          stroke="#000000"
                          strokeWidth={3}
                          dot={{ r: 5, fill: '#a86d7d' }}
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="admin-panel chart-panel full-span-chart">
                  <h2 className="panel-title">MOST POPULAR ROUTES</h2>
                  <div className="chart-box">
                    <ResponsiveContainer width="100%" height={220}>
                      <BarChart data={popularRoutes} layout="vertical">
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis type="number" allowDecimals={false} />
                        <YAxis dataKey="route" type="category" width={160} />
                        <Tooltip />
                        <Bar dataKey="bookings" fill="#d8a7a7" stroke="#000000" strokeWidth={1.5} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: BUS SCHEDULES + TRIP STATUS + SEAT BLOCKER */}
          {activeTab === 'schedules' && (
            <div className="schedules-section">
              <div className="admin-panel">
                <h2 className="panel-title">
                  {editingId ? `EDIT SCHEDULE (${editingId})` : 'ADD NEW BUS SCHEDULE'}
                </h2>

                <form className="schedule-form" onSubmit={handleSaveSchedule}>
                  <div className="form-group">
                    <label>BUS OPERATOR</label>
                    <select name="operator" value={formData.operator} onChange={handleFormChange}>
                      <option value="DLTB Co.">DLTB Co.</option>
                      <option value="ALPS The Bus">ALPS The Bus</option>
                      <option value="JAC Liner">JAC Liner</option>
                      <option value="Ceres Transport">Ceres Transport</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>ORIGIN</label>
                    <input
                      type="text"
                      name="origin"
                      value={formData.origin}
                      onChange={handleFormChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>DESTINATION</label>
                    <input
                      type="text"
                      name="destination"
                      placeholder="e.g., Batangas Pier"
                      value={formData.destination}
                      onChange={handleFormChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>DEPARTURE TIME</label>
                    <input
                      type="text"
                      name="departure"
                      placeholder="e.g., 08:30 AM"
                      value={formData.departure}
                      onChange={handleFormChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>ARRIVAL TIME</label>
                    <input
                      type="text"
                      name="arrivalTime"
                      placeholder="e.g., 11:00 AM"
                      value={formData.arrivalTime}
                      onChange={handleFormChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>EST. DURATION</label>
                    <input
                      type="text"
                      name="durationLabel"
                      placeholder="e.g., Est. 2h 30m"
                      value={formData.durationLabel}
                      onChange={handleFormChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>BUS CLASS</label>
                    <select name="busClass" value={formData.busClass} onChange={handleFormChange}>
                      <option value="Regular Aircon">Regular Aircon</option>
                      <option value="First Class Aircon">First Class Aircon</option>
                      <option value="Aircon Executive">Aircon Executive</option>
                      <option value="Deluxe Sleeper">Deluxe Sleeper</option>
                    </select>
                  </div>

                  <div className="form-group">
                    <label>FARE (PHP)</label>
                    <input
                      type="number"
                      name="price"
                      placeholder="350"
                      value={formData.price}
                      onChange={handleFormChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>TOTAL SEATS</label>
                    <input
                      type="number"
                      name="seats"
                      value={formData.seats}
                      onChange={handleFormChange}
                      required
                    />
                  </div>

                  <div className="form-group">
                    <label>GATE / BAY</label>
                    <input
                      type="text"
                      name="gate"
                      placeholder="e.g., Bay 2"
                      value={formData.gate}
                      onChange={handleFormChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>ROUTE TYPE</label>
                    <input
                      type="text"
                      name="routeType"
                      placeholder="e.g., Direct / Via SLEX"
                      value={formData.routeType}
                      onChange={handleFormChange}
                    />
                  </div>

                  <div className="form-group">
                    <label>AMENITIES (COMMA-SEPARATED)</label>
                    <input
                      type="text"
                      name="amenities"
                      placeholder="Wi-Fi, Charging Ports, Restroom"
                      value={formData.amenities}
                      onChange={handleFormChange}
                    />
                  </div>

                  <div className="form-actions">
                    <button type="submit" className="btn-primary">
                      {editingId ? 'UPDATE SCHEDULE' : 'ADD SCHEDULE'}
                    </button>
                    {editingId && (
                      <button type="button" className="btn-secondary" onClick={handleCancelEdit}>
                        CANCEL
                      </button>
                    )}
                  </div>
                </form>
              </div>

              <div className="admin-panel">
                <h2 className="panel-title">CURRENT BUENDIA SCHEDULES</h2>
                <div className="table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>TRIP ID</th>
                        <th>OPERATOR</th>
                        <th>DESTINATION</th>
                        <th>TIME</th>
                        <th>GATE</th>
                        <th>FARE</th>
                        <th>SEATS</th>
                        <th>TRIP STATUS</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {schedules.map((s) => (
                        <tr key={s.id}>
                          <td><strong>{s.id}</strong></td>
                          <td>{s.operator}</td>
                          <td>{s.destination}</td>
                          <td>{s.departure} - {s.arrivalTime || 'TBA'}</td>
                          <td>{s.gate || 'Bay 1'}</td>
                          <td>PHP {s.price}</td>
                          <td>
                            {s.seatsLeft ?? s.seats}/{s.seats}
                            {s.blockedSeats?.length > 0 && (
                              <span className="blocked-tag"> ({s.blockedSeats.length} blocked)</span>
                            )}
                          </td>
                          <td>
                            <select
                              className="status-select"
                              value={s.status || 'Scheduled'}
                              onChange={(e) => handleScheduleStatusChange(s.id, e.target.value)}
                            >
                              <option value="Scheduled">Scheduled (On Time)</option>
                              <option value="Boarding">Boarding Now</option>
                              <option value="Delayed">Delayed</option>
                              <option value="Full">Full</option>
                              <option value="Departed">Departed</option>
                            </select>
                          </td>
                          <td className="action-cell">
                            <button
                              type="button"
                              className="btn-edit"
                              onClick={() => openSeatManager(s)}
                            >
                              SEATS
                            </button>
                            <button
                              type="button"
                              className="btn-edit"
                              onClick={() => handleEditClick(s)}
                            >
                              EDIT
                            </button>
                            <button
                              type="button"
                              className="btn-delete"
                              onClick={() => handleDeleteSchedule(s.id)}
                            >
                              REMOVE
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PASSENGER MANIFEST PER TRIP */}
          {activeTab === 'manifest' && (
            <div className="admin-panel">
              <div className="panel-header-row">
                <h2 className="panel-title">TRIP PASSENGER MANIFEST</h2>
                <button type="button" className="btn-primary" onClick={exportManifestCSV}>
                  EXPORT MANIFEST CSV
                </button>
              </div>

              <div className="manifest-controls">
                <select
                  className="status-select"
                  value={manifestTripId}
                  onChange={(e) => setManifestTripId(e.target.value)}
                >
                  {schedules.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.id} | {s.operator} - {s.destination} ({s.departure})
                    </option>
                  ))}
                </select>

                <input
                  type="date"
                  className="status-select"
                  value={manifestDate}
                  onChange={(e) => setManifestDate(e.target.value)}
                />

                <span className="manifest-count">
                  Passengers: <strong>{manifestPassengers.length}</strong> /{' '}
                  {manifestTrip?.seats || 0}
                </span>
              </div>

              <div className="table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>SEAT</th>
                      <th>REF NO.</th>
                      <th>PASSENGER</th>
                      <th>DISCOUNT / ID</th>
                      <th>PAYMENT</th>
                      <th>BOARDING STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {manifestPassengers.map((b) => (
                      <tr key={b.ref}>
                        <td><strong>{b.seat}</strong></td>
                        <td>{b.ref}</td>
                        <td>{b.passenger}</td>
                        <td>
                          {b.discountType && b.discountType !== 'none'
                            ? `${b.discountType.toUpperCase()} (${b.discountIdRef || 'Check ID'})`
                            : 'Regular'}
                        </td>
                        <td>{b.paymentMethod || 'GCash'}</td>
                        <td>
                          <select
                            className="status-select"
                            value={b.status}
                            onChange={(e) => handleStatusChange(b.ref, e.target.value)}
                          >
                            <option value="Confirmed">Confirmed</option>
                            <option value="Boarded">Boarded</option>
                            <option value="Pending">Pending</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                    {manifestPassengers.length === 0 && (
                      <tr>
                        <td colSpan="6" style={{ textAlign: 'center', padding: '24px' }}>
                          No passengers booked for this trip on {manifestDate}.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: MANAGE BOOKINGS + CSV EXPORT */}
          {activeTab === 'bookings' && (
            <div className="admin-panel">
              <div className="panel-header-row">
                <h2 className="panel-title">ALL PASSENGER RESERVATIONS</h2>
                <div className="panel-actions-right">
                  <input
                    type="text"
                    className="search-input"
                    placeholder="Search passenger, ref, or operator..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                  />
                  <button type="button" className="btn-primary" onClick={exportAllBookingsCSV}>
                    EXPORT CSV
                  </button>
                </div>
              </div>

              <div className="table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>REF NO.</th>
                      <th>PASSENGER</th>
                      <th>OPERATOR</th>
                      <th>DESTINATION</th>
                      <th>DATE</th>
                      <th>SEAT</th>
                      <th>FARE</th>
                      <th>STATUS</th>
                      <th>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBookings.map((b) => (
                      <tr key={b.ref}>
                        <td><strong>{b.ref}</strong></td>
                        <td>{b.passenger}</td>
                        <td>{b.operator}</td>
                        <td>{b.destination}</td>
                        <td>{b.date}</td>
                        <td>{b.seat}</td>
                        <td>PHP {b.fare}</td>
                        <td>
                          <select
                            className="status-select"
                            value={b.status}
                            onChange={(e) => handleStatusChange(b.ref, e.target.value)}
                          >
                            <option value="Pending">Pending</option>
                            <option value="Confirmed">Confirmed</option>
                            <option value="Boarded">Boarded</option>
                            <option value="Cancelled">Cancelled</option>
                          </select>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn-delete"
                            onClick={() => handleDeleteBooking(b.ref)}
                          >
                            DELETE
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: AUDIT LOG */}
          {activeTab === 'audit' && (
            <div className="admin-panel">
              <h2 className="panel-title">SCHEDULE CHANGE AUDIT LOG</h2>
              <div className="table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>TIMESTAMP</th>
                      <th>ADMIN</th>
                      <th>ACTION</th>
                      <th>TARGET ID</th>
                      <th>DETAILS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.map((log) => (
                      <tr key={log.id}>
                        <td>{log.createdAt}</td>
                        <td><strong>{log.adminName}</strong></td>
                        <td><span className="status-pill status-boarded">{log.action}</span></td>
                        <td><strong>{log.targetId}</strong></td>
                        <td>{log.details}</td>
                      </tr>
                    ))}
                    {auditLogs.length === 0 && (
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'center', padding: '24px' }}>
                          No audit log entries yet.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </main>

      {/* SEAT BLOCKER MODAL */}
      {seatManagerTrip && (
        <div
          className="admin-modal-backdrop"
          onClick={() => setSeatManagerTrip(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="admin-modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="admin-modal-header">
              <h2>
                SEAT MANAGER — {seatManagerTrip.id} ({seatManagerTrip.destination})
              </h2>
              <button
                type="button"
                className="btn-secondary"
                onClick={() => setSeatManagerTrip(null)}
              >
                CLOSE
              </button>
            </div>
            <p className="seat-manager-hint">
              Click seats to block or unblock them (blocked seats cannot be booked by commuters).
            </p>
            <div className="admin-seat-grid">
              {generateSeatLayout(seatManagerTrip.seats).map((seatId) => {
                const isBlocked = tempBlockedSeats.includes(seatId);
                return (
                  <button
                    key={seatId}
                    type="button"
                    className={`admin-seat-btn ${isBlocked ? 'blocked' : ''}`}
                    onClick={() => toggleBlockedSeat(seatId)}
                  >
                    {seatId}
                  </button>
                );
              })}
            </div>
            <div className="admin-modal-footer">
              <span>{tempBlockedSeats.length} seat(s) blocked</span>
              <button type="button" className="btn-primary" onClick={saveBlockedSeats}>
                SAVE BLOCKED SEATS
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}