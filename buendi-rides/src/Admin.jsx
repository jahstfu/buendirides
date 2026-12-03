import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import './Admin.css';

const API_URL = 'http://localhost:5000/api';

const EMPTY_FORM = {
  id: '',
  operator: 'DLTB Co.',
  destination: '',
  departure: '',
  busClass: 'Regular Aircon',
  price: '',
  seats: 45,
};

export default function Admin() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('dashboard');
  const [schedules, setSchedules] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Load schedules and bookings from MySQL on mount
  useEffect(() => {
    fetchData();
  }, []);

  async function fetchData() {
    try {
      const [schedRes, bookRes] = await Promise.all([
        fetch(`${API_URL}/schedules`),
        fetch(`${API_URL}/bookings`),
      ]);
      const schedData = await schedRes.json();
      const bookData = await bookRes.json();
      setSchedules(Array.isArray(schedData) ? schedData : []);
      setBookings(Array.isArray(bookData) ? bookData : []);
    } catch (err) {
      console.error('Failed to connect to MySQL API:', err);
    }
  }

  // Dashboard Metrics
  const totalRevenue = bookings
    .filter((b) => b.status !== 'Cancelled')
    .reduce((sum, b) => sum + Number(b.fare), 0);
  const activeBookingsCount = bookings.filter((b) => b.status !== 'Cancelled').length;
  const totalSeatsCapacity = schedules.reduce((sum, s) => sum + Number(s.seats), 0);

  // --- SCHEDULE HANDLERS ---
  function handleFormChange(e) {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  }

  async function handleSaveSchedule(e) {
    e.preventDefault();
    if (!formData.destination.trim() || !formData.departure.trim() || !formData.price) {
      return;
    }

    try {
      if (editingId) {
        const res = await fetch(`${API_URL}/schedules/${editingId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...formData,
            price: Number(formData.price),
            seats: Number(formData.seats),
          }),
        });
        const updated = await res.json();
        setSchedules((prev) => prev.map((item) => (item.id === editingId ? updated : item)));
        setEditingId(null);
      } else {
        const newId =
          formData.operator.split(' ')[0].toUpperCase() +
          '-' +
          Math.floor(100 + Math.random() * 900);

        const res = await fetch(`${API_URL}/schedules`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...formData,
            id: newId,
            price: Number(formData.price),
            seats: Number(formData.seats),
          }),
        });
        const created = await res.json();
        setSchedules((prev) => [...prev, created]);
      }

      setFormData(EMPTY_FORM);
    } catch (err) {
      console.error('Failed to save schedule:', err);
    }
  }

  function handleEditClick(schedule) {
    setEditingId(schedule.id);
    setFormData(schedule);
  }

  function handleCancelEdit() {
    setEditingId(null);
    setFormData(EMPTY_FORM);
  }

  async function handleDeleteSchedule(id) {
    try {
      await fetch(`${API_URL}/schedules/${id}`, { method: 'DELETE' });
      setSchedules((prev) => prev.filter((item) => item.id !== id));
      if (editingId === id) {
        handleCancelEdit();
      }
    } catch (err) {
      console.error('Failed to delete schedule:', err);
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
    } catch (err) {
      console.error('Failed to update booking status:', err);
    }
  }

  async function handleDeleteBooking(ref) {
    try {
      await fetch(`${API_URL}/bookings/${ref}`, { method: 'DELETE' });
      setBookings((prev) => prev.filter((b) => b.ref !== ref));
    } catch (err) {
      console.error('Failed to delete booking:', err);
    }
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
            className={`admin-nav-btn ${activeTab === 'bookings' ? 'active' : ''}`}
            onClick={() => setActiveTab('bookings')}
          >
            MANAGE BOOKINGS
          </button>
        </nav>

        <div className="admin-sidebar-footer">
          <button
            type="button"
            className="admin-exit-btn"
            onClick={() => navigate('/')}
          >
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
            {activeTab === 'bookings' && 'PASSENGER BOOKINGS'}
          </h1>
          <div className="admin-badge">BUENDIA HUB • 2026</div>
        </header>

        <div className="admin-content">
          {/* TAB 1: DASHBOARD */}
          {activeTab === 'dashboard' && (
            <div className="dashboard-section">
              <div className="stats-grid">
                <div className="stat-card">
                  <span className="stat-label">ACTIVE SCHEDULES</span>
                  <span className="stat-value">{schedules.length}</span>
                </div>
                <div className="stat-card">
                  <span className="stat-label">ACTIVE BOOKINGS</span>
                  <span className="stat-value">{activeBookingsCount}</span>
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

              <div className="admin-panel">
                <h2 className="panel-title">RECENT RESERVATIONS</h2>
                <div className="table-wrap">
                  <table className="admin-table">
                    <thead>
                      <tr>
                        <th>REF NO.</th>
                        <th>PASSENGER</th>
                        <th>OPERATOR &amp; ROUTE</th>
                        <th>DATE</th>
                        <th>SEAT</th>
                        <th>STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {bookings.slice(0, 5).map((b) => (
                        <tr key={b.ref}>
                          <td><strong>{b.ref}</strong></td>
                          <td>{b.passenger}</td>
                          <td>{b.operator} — {b.destination}</td>
                          <td>{b.date}</td>
                          <td>{b.seat}</td>
                          <td>
                            <span className={`status-pill status-${b.status.toLowerCase()}`}>
                              {b.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                      {bookings.length === 0 && (
                        <tr>
                          <td colSpan="6" style={{ textAlign: 'center', padding: '20px' }}>
                            No reservations yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: ADD / EDIT / REMOVE BUS SCHEDULES */}
          {activeTab === 'schedules' && (
            <div className="schedules-section">
              <div className="admin-panel">
                <h2 className="panel-title">
                  {editingId ? `EDIT SCHEDULE (${editingId})` : 'ADD NEW BUS SCHEDULE'}
                </h2>

                <form className="schedule-form" onSubmit={handleSaveSchedule}>
                  <div className="form-group">
                    <label>BUS OPERATOR</label>
                    <select
                      name="operator"
                      value={formData.operator}
                      onChange={handleFormChange}
                    >
                      <option value="DLTB Co.">DLTB Co.</option>
                      <option value="ALPS The Bus">ALPS The Bus</option>
                      <option value="JAC Liner">JAC Liner</option>
                      <option value="Ceres Transport">Ceres Transport</option>
                    </select>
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
                    <label>BUS CLASS</label>
                    <select
                      name="busClass"
                      value={formData.busClass}
                      onChange={handleFormChange}
                    >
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

                  <div className="form-actions">
                    <button type="submit" className="btn-primary">
                      {editingId ? 'UPDATE SCHEDULE' : 'ADD SCHEDULE'}
                    </button>
                    {editingId && (
                      <button
                        type="button"
                        className="btn-secondary"
                        onClick={handleCancelEdit}
                      >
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
                        <th>DEPARTURE</th>
                        <th>CLASS</th>
                        <th>FARE</th>
                        <th>SEATS</th>
                        <th>ACTIONS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {schedules.map((s) => (
                        <tr key={s.id}>
                          <td><strong>{s.id}</strong></td>
                          <td>{s.operator}</td>
                          <td>{s.destination}</td>
                          <td>{s.departure}</td>
                          <td>{s.busClass}</td>
                          <td>PHP {s.price}</td>
                          <td>{s.seats}</td>
                          <td className="action-cell">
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
                      {schedules.length === 0 && (
                        <tr>
                          <td colSpan="8" style={{ textAlign: 'center', padding: '20px' }}>
                            No schedules found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: MANAGE BOOKINGS */}
          {activeTab === 'bookings' && (
            <div className="admin-panel">
              <div className="panel-header-row">
                <h2 className="panel-title">ALL PASSENGER RESERVATIONS</h2>
                <input
                  type="text"
                  className="search-input"
                  placeholder="Search passenger, ref, or operator..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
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
                    {filteredBookings.length === 0 && (
                      <tr>
                        <td colSpan="9" style={{ textAlign: 'center', padding: '20px' }}>
                          No bookings found.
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
    </div>
  );
}