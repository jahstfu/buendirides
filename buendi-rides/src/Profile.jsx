import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Layout from './Layout';
import ETicketModal from './ETicketModal';
import './Profile.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export default function Profile() {
  const navigate = useNavigate();
  const [user] = useState(() => {
    try {
      const saved = localStorage.getItem('buendi_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('upcoming'); // 'upcoming' | 'past'
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTicket, setActiveTicket] = useState(null);

  // Reschedule state
  const [rescheduleRef, setRescheduleRef] = useState(null);
  const [newDate, setNewDate] = useState('');

  useEffect(() => {
    if (!user) return;
    fetchMyBookings();
  }, [user]);

  async function fetchMyBookings() {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/bookings?userId=${user.id}`);
      const data = await res.json();
      setBookings(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load your bookings.');
    } finally {
      setLoading(false);
    }
  }

  async function handleCancelBooking(ref) {
    if (!window.confirm(`Cancel booking ${ref}? This cannot be undone.`)) return;

    try {
      const res = await fetch(`${API_URL}/bookings/${ref}/cancel`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id }),
      });
      if (!res.ok) throw new Error('Cancel failed');
      setBookings((prev) =>
        prev.map((b) => (b.ref === ref ? { ...b, status: 'Cancelled' } : b))
      );
      toast.success(`Booking ${ref} cancelled.`);
    } catch (err) {
      console.error(err);
      toast.error('Could not cancel booking.');
    }
  }

  async function handleSaveReschedule(ref) {
    if (!newDate) return toast.error('Pick a new travel date.');
    try {
      const res = await fetch(`${API_URL}/bookings/${ref}/reschedule`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: user.id, newDate }),
      });
      if (!res.ok) throw new Error('Reschedule failed');
      setBookings((prev) =>
        prev.map((b) => (b.ref === ref ? { ...b, date: newDate } : b))
      );
      setRescheduleRef(null);
      setNewDate('');
      toast.success(`Booking ${ref} rescheduled to ${newDate}.`);
    } catch (err) {
      console.error(err);
      toast.error('Could not reschedule booking.');
    }
  }

  if (!user) {
    return (
      <Layout wrapperClass="profile-page">
        <main className="profile-main center-gate">
          <div className="profile-card gate-card">
            <h1 className="section-title">LOGIN REQUIRED</h1>
            <p className="gate-desc">Sign in to view your profile and booked bus tickets.</p>
            <button type="button" className="confirm-book-btn" onClick={() => navigate('/login')}>
              GO TO LOGIN
            </button>
          </div>
        </main>
      </Layout>
    );
  }

  const todayStr = new Date().toISOString().split('T')[0];

  const upcomingTrips = bookings.filter(
    (b) => b.status !== 'Cancelled' && b.status !== 'Boarded' && b.date >= todayStr
  );
  const pastTrips = bookings.filter(
    (b) => b.status === 'Cancelled' || b.status === 'Boarded' || b.date < todayStr
  );

  const visibleList = (tab === 'upcoming' ? upcomingTrips : pastTrips).filter(
    (b) =>
      b.ref.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.destination.toLowerCase().includes(searchQuery.toLowerCase()) ||
      b.operator.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <Layout wrapperClass="profile-page">
      <main className="profile-main">
        {/* PROFILE SUMMARY CARD */}
        <section className="profile-banner">
          <div>
            <span className="profile-role-badge">{user.role?.toUpperCase() || 'COMMUTER'}</span>
            <h1 className="profile-name">{user.fullName}</h1>
            <p className="profile-email">{user.email}</p>
          </div>

          <div className="profile-stats">
            <div className="p-stat-box">
              <span className="p-stat-num">{upcomingTrips.length}</span>
              <span className="p-stat-lbl">UPCOMING</span>
            </div>
            <div className="p-stat-box">
              <span className="p-stat-num">{bookings.length}</span>
              <span className="p-stat-lbl">TOTAL TRIPS</span>
            </div>
            <button
              type="button"
              className="book-trip-btn"
              onClick={() => navigate('/book')}
            >
              BOOK NEW TRIP
            </button>
          </div>
        </section>

        {/* TABS + SEARCH */}
        <section className="profile-card">
          <div className="profile-controls">
            <div className="profile-tabs">
              <button
                type="button"
                className={`book-tab-btn ${tab === 'upcoming' ? 'active' : ''}`}
                onClick={() => setTab('upcoming')}
              >
                UPCOMING ({upcomingTrips.length})
              </button>
              <button
                type="button"
                className={`book-tab-btn ${tab === 'past' ? 'active' : ''}`}
                onClick={() => setTab('past')}
              >
                PAST &amp; CANCELLED ({pastTrips.length})
              </button>
            </div>

            <input
              type="text"
              className="lookup-search"
              placeholder="Search ref, destination, or operator..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {loading && <div className="book-status">LOADING YOUR BOOKINGS...</div>}

          {!loading && (
            <div className="bookings-list">
              {visibleList.map((b) => (
                <div key={b.ref} className="booking-ticket">
                  <div className="ticket-left">
                    <div className="ticket-top-badges">
                      <span className="ticket-ref">{b.ref}</span>
                      <span className="ticket-type-badge">{b.tripType || 'One-Way'}</span>
                      <span className={`ticket-status status-${b.status.toLowerCase()}`}>
                        {b.status}
                      </span>
                    </div>
                    <h3 className="ticket-route">
                      {b.operator} - {b.destination}
                    </h3>
                    <p className="ticket-meta">
                      Passenger: <strong>{b.passenger}</strong> | Date: <strong>{b.date}</strong>
                      {b.returnDate ? ` | Return: ${b.returnDate}` : ''} | Seat:{' '}
                      <strong>{b.seat}</strong> | Paid via <strong>{b.paymentMethod || 'GCash'}</strong>
                    </p>

                    {/* INLINE RESCHEDULE BAR */}
                    {rescheduleRef === b.ref && (
                      <div className="reschedule-bar">
                        <input
                          type="date"
                          min={todayStr}
                          value={newDate}
                          onChange={(e) => setNewDate(e.target.value)}
                        />
                        <button
                          type="button"
                          className="ticket-action-btn primary"
                          onClick={() => handleSaveReschedule(b.ref)}
                        >
                          SAVE DATE
                        </button>
                        <button
                          type="button"
                          className="ticket-action-btn"
                          onClick={() => setRescheduleRef(null)}
                        >
                          CANCEL
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="ticket-right">
                    <span className="ticket-fare">PHP {Number(b.fare).toLocaleString()}</span>
                    <div className="ticket-actions">
                      {b.status !== 'Cancelled' && (
                        <button
                          type="button"
                          className="ticket-action-btn primary"
                          onClick={() => setActiveTicket(b)}
                        >
                          QR E-TICKET
                        </button>
                      )}
                      {tab === 'upcoming' && b.status !== 'Cancelled' && (
                        <>
                          <button
                            type="button"
                            className="ticket-action-btn"
                            onClick={() => {
                              setRescheduleRef(b.ref);
                              setNewDate(b.date);
                            }}
                          >
                            RESCHEDULE
                          </button>
                          <button
                            type="button"
                            className="ticket-action-btn danger"
                            onClick={() => handleCancelBooking(b.ref)}
                          >
                            CANCEL
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              ))}

              {visibleList.length === 0 && (
                <div className="book-status">
                  {tab === 'upcoming'
                    ? 'NO UPCOMING TRIPS FOUND.'
                    : 'NO PAST OR CANCELLED TRIPS.'}
                </div>
              )}
            </div>
          )}
        </section>
      </main>

      <ETicketModal ticket={activeTicket} onClose={() => setActiveTicket(null)} />
    </Layout>
  );
}