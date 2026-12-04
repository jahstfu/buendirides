import React, { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import Layout from './Layout';
import ETicketModal from './ETicketModal';
import './Book.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const TERMINAL_FEE = 25;
const DISCOUNT_RATE = 0.2;
const MAX_SEATS_PER_BOOKING = 5;

function generateSeatLayout(totalSeats = 40) {
  const cols = ['A', 'B', 'C', 'D'];
  const seats = [];
  const count = Math.max(16, Math.min(60, Number(totalSeats) || 40));

  for (let i = 0; i < count; i++) {
    const row = Math.floor(i / 4) + 1;
    const col = cols[i % 4];
    seats.push(`${row}${col}`);
  }
  return seats;
}

export default function Book() {
  const navigate = useNavigate();
  const location = useLocation();
  const incomingTrip = location.state?.selectedTrip || null;
  const incomingDate = location.state?.travelDate || new Date().toISOString().split('T')[0];

  const [user] = useState(() => {
    try {
      const saved = localStorage.getItem('buendi_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [schedules, setSchedules] = useState([]);
  const [occupiedSeats, setOccupiedSeats] = useState([]);
  const [loading, setLoading] = useState(true);

  // Booking Form State
  const [selectedTripId, setSelectedTripId] = useState(incomingTrip?.id || '');
  const [tripType, setTripType] = useState('One-Way');
  const [travelDate, setTravelDate] = useState(incomingDate);
  const [returnDate, setReturnDate] = useState('');
  const [passengerName, setPassengerName] = useState(user?.fullName || '');
  const [seatCount, setSeatCount] = useState(1);
  const [selectedSeats, setSelectedSeats] = useState([]);

  // Discount & ID Verification State
  const [discountType, setDiscountType] = useState('none');
  const [discountIdNumber, setDiscountIdNumber] = useState('');
  const [discountIdFileName, setDiscountIdFileName] = useState('');
  const [discountDeclared, setDiscountDeclared] = useState(false);

  // Mock Checkout Modal State
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);
  const [paymentMethod, setPaymentMethod] = useState('GCash');
  const [paymentAccount, setPaymentAccount] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Confirmed QR E-Ticket State
  const [activeTicket, setActiveTicket] = useState(null);

  useEffect(() => {
    if (!user) return;
    loadSchedules();
  }, [travelDate, user]);

  async function loadSchedules() {
    try {
      setLoading(true);
      const res = await fetch(`${API_URL}/schedules?date=${travelDate}`);
      const data = await res.json();
      const valid = Array.isArray(data) ? data.filter((s) => s.status !== 'Departed') : [];
      setSchedules(valid);
      if (!selectedTripId && valid.length > 0) {
        setSelectedTripId(valid[0].id);
      }
    } catch (err) {
      console.error(err);
      toast.error('Unable to connect to the schedule server.');
    } finally {
      setLoading(false);
    }
  }

  const currentTrip = schedules.find((s) => s.id === selectedTripId) || incomingTrip || null;

  useEffect(() => {
    if (!user || !currentTrip) {
      setOccupiedSeats([]);
      return;
    }

    async function fetchOccupied() {
      try {
        const params = new URLSearchParams({
          operator: currentTrip.operator,
          destination: currentTrip.destination,
          date: travelDate,
        });
        const res = await fetch(`${API_URL}/bookings/occupied?${params}`);
        const data = await res.json();
        setOccupiedSeats(Array.isArray(data) ? data : []);
      } catch (err) {
        console.error('Failed to fetch occupied seats:', err);
      }
    }

    fetchOccupied();
  }, [user, currentTrip?.id, travelDate]);

  // LOGIN REQUIRED GATE
  if (!user) {
    return (
      <Layout wrapperClass="book-page">
        <main className="book-main center-gate">
          <div className="book-card gate-card">
            <h1 className="section-title">LOGIN REQUIRED</h1>
            <p className="gate-desc">
              Please sign in or create an account to book a bus seat and manage your e-tickets.
            </p>
            <button type="button" className="confirm-book-btn" onClick={() => navigate('/login')}>
              GO TO LOGIN / REGISTER
            </button>
          </div>
        </main>
      </Layout>
    );
  }

  const seatLayout = generateSeatLayout(currentTrip?.seats);
  const availableSeatsCount = Math.max(0, seatLayout.length - occupiedSeats.length);
  const maxBookable = Math.min(MAX_SEATS_PER_BOOKING, availableSeatsCount);

  function handleSeatCountChange(newCount) {
    const count = Number(newCount);
    setSeatCount(count);
    setSelectedSeats((prev) => prev.slice(0, count));
  }

  function handleSeatClick(seatId) {
    setSelectedSeats((prev) => {
      if (prev.includes(seatId)) return prev.filter((s) => s !== seatId);
      if (prev.length >= seatCount) return [...prev.slice(1), seatId];
      return [...prev, seatId];
    });
  }

  // Fare Calculation (Round-Trip doubles the base fare & fee)
  const tripMultiplier = tripType === 'Round-Trip' ? 2 : 1;
  const baseFarePerSeat = currentTrip ? Number(currentTrip.price) * tripMultiplier : 0;
  const discountPerSeat = discountType !== 'none' ? Math.round(baseFarePerSeat * DISCOUNT_RATE) : 0;
  const feePerSeat = baseFarePerSeat > 0 ? TERMINAL_FEE * tripMultiplier : 0;
  const farePerSeat = baseFarePerSeat - discountPerSeat + feePerSeat;

  const totalBaseFare = baseFarePerSeat * seatCount;
  const totalDiscount = discountPerSeat * seatCount;
  const totalTerminalFee = feePerSeat * seatCount;
  const totalFare = farePerSeat * seatCount;

  // Step 1: Validate form and open Mock Checkout Modal
  function handleOpenCheckout(e) {
    e.preventDefault();

    if (!currentTrip) return toast.error('Please select a bus schedule.');
    if (!passengerName.trim()) return toast.error('Please enter the passenger full name.');
    if (tripType === 'Round-Trip') {
      if (!returnDate) return toast.error('Please select a return date for Round-Trip.');
      if (returnDate < travelDate) return toast.error('Return date cannot be earlier than departure date.');
    }
    if (discountType !== 'none') {
      if (!discountIdNumber.trim() && !discountIdFileName) {
        return toast.error('Please enter your ID number or upload an ID photo for the 20% discount.');
      }
      if (!discountDeclared) {
        return toast.error('Please check the ID verification declaration.');
      }
    }
    if (selectedSeats.length !== seatCount) {
      return toast.error(`Please select ${seatCount} seat(s) on the seat map.`);
    }
    if (selectedSeats.some((s) => occupiedSeats.includes(s))) {
      return toast.error('One of your selected seats was just taken. Please pick another.');
    }

    setShowCheckoutModal(true);
  }

  // Step 2: Process Mock Payment & Save to MySQL
  async function handleCompletePayment(e) {
    e.preventDefault();
    if (!paymentAccount.trim()) {
      return toast.error(
        paymentMethod === 'Card'
          ? 'Please enter the last 4 digits or mock card number.'
          : `Please enter your ${paymentMethod} mobile number.`
      );
    }

    const baseRef = 'BR-2026-' + Math.floor(1000 + Math.random() * 9000);
    const idSummary = [discountIdNumber.trim(), discountIdFileName].filter(Boolean).join(' | ');

    const bookingPayloads = selectedSeats.map((seatId, idx) => ({
      ref: seatCount > 1 ? `${baseRef}-${idx + 1}` : baseRef,
      userId: user.id,
      passenger: passengerName.trim(),
      operator: currentTrip.operator,
      destination: currentTrip.destination,
      date: travelDate,
      returnDate: tripType === 'Round-Trip' ? returnDate : null,
      tripType,
      seat: seatId,
      fare: farePerSeat,
      discountType,
      discountIdRef: discountType !== 'none' ? idSummary : null,
      paymentMethod,
      status: 'Confirmed',
    }));

    try {
      setSubmitting(true);
      const savedBookings = await Promise.all(
        bookingPayloads.map(async (payload) => {
          const res = await fetch(`${API_URL}/bookings`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
          });
          if (!res.ok) throw new Error('Failed to save booking');
          return res.json();
        })
      );

      setOccupiedSeats((prev) => [...prev, ...selectedSeats]);
      setShowCheckoutModal(false);
      setPaymentAccount('');
      toast.success(`Booked! Paid PHP ${totalFare.toLocaleString()} via ${paymentMethod}.`);

      setActiveTicket({
        refs: savedBookings.map((b) => b.ref),
        passenger: passengerName.trim(),
        operator: currentTrip.operator,
        destination: currentTrip.destination,
        date: travelDate,
        returnDate: tripType === 'Round-Trip' ? returnDate : null,
        tripType,
        departure: currentTrip.departure,
        seats: selectedSeats,
        totalFare,
        paymentMethod,
        discountType,
        discountIdRef: idSummary,
      });

      setSelectedSeats([]);
      setSeatCount(1);
    } catch (err) {
      console.error(err);
      toast.error('Payment failed. Check your backend connection.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Layout wrapperClass="book-page">
      <main className="book-main">
        <div className="book-header">
          <h1 className="book-title">BUENDI-RIDES RESERVATION</h1>
          <div className="book-tabs">
            <button type="button" className="book-tab-btn active">
              BOOK A SEAT
            </button>
            <button
              type="button"
              className="book-tab-btn"
              onClick={() => navigate('/profile')}
            >
              MY BOOKINGS &amp; PROFILE
            </button>
          </div>
        </div>

        {loading && <div className="book-status">LOADING TERMINAL DATA...</div>}

        {!loading && (
          <div className="book-grid">
            {/* LEFT COLUMN: FORM & SEAT MAP */}
            <form className="book-card" onSubmit={handleOpenCheckout}>
              <h2 className="section-title">1. TRIP &amp; PASSENGER DETAILS</h2>

              {/* ONE-WAY / ROUND-TRIP TOGGLE */}
              <div className="trip-type-toggle">
                <button
                  type="button"
                  className={`toggle-pill ${tripType === 'One-Way' ? 'active' : ''}`}
                  onClick={() => {
                    setTripType('One-Way');
                    setReturnDate('');
                  }}
                >
                  ONE-WAY
                </button>
                <button
                  type="button"
                  className={`toggle-pill ${tripType === 'Round-Trip' ? 'active' : ''}`}
                  onClick={() => setTripType('Round-Trip')}
                >
                  ROUND-TRIP (2x FARE)
                </button>
              </div>

              <div className="book-form-group">
                <label htmlFor="trip-select">SELECT SCHEDULE</label>
                <select
                  id="trip-select"
                  value={selectedTripId}
                  onChange={(e) => {
                    setSelectedTripId(e.target.value);
                    setSelectedSeats([]);
                    setSeatCount(1);
                  }}
                >
                  {schedules.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.operator} - {s.destination} ({s.departure}) | {s.busClass} - PHP {s.price}
                    </option>
                  ))}
                </select>
              </div>

              <div className="book-form-row">
                <div className="book-form-group">
                  <label htmlFor="passenger-input">PASSENGER FULL NAME</label>
                  <input
                    id="passenger-input"
                    type="text"
                    placeholder="Enter full name"
                    value={passengerName}
                    onChange={(e) => setPassengerName(e.target.value)}
                    required
                  />
                </div>

                <div className="book-form-group">
                  <label htmlFor="date-input">DEPARTURE DATE</label>
                  <input
                    id="date-input"
                    type="date"
                    value={travelDate}
                    onChange={(e) => {
                      setTravelDate(e.target.value);
                      setSelectedSeats([]);
                    }}
                    required
                  />
                </div>
              </div>

              {tripType === 'Round-Trip' && (
                <div className="book-form-group">
                  <label htmlFor="return-date-input">RETURN DATE</label>
                  <input
                    id="return-date-input"
                    type="date"
                    min={travelDate}
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    required
                  />
                </div>
              )}

              <div className="book-form-row">
                <div className="book-form-group">
                  <label htmlFor="seat-count-select">NUMBER OF SEATS</label>
                  <select
                    id="seat-count-select"
                    value={seatCount}
                    onChange={(e) => handleSeatCountChange(e.target.value)}
                    disabled={maxBookable === 0}
                  >
                    {maxBookable === 0 ? (
                      <option value={0}>Fully Booked</option>
                    ) : (
                      Array.from({ length: maxBookable }, (_, i) => i + 1).map((num) => (
                        <option key={num} value={num}>
                          {num} {num === 1 ? 'Seat' : 'Seats'}
                        </option>
                      ))
                    )}
                  </select>
                </div>

                <div className="book-form-group">
                  <label htmlFor="discount-select">PASSENGER DISCOUNT (PH)</label>
                  <select
                    id="discount-select"
                    value={discountType}
                    onChange={(e) => {
                      setDiscountType(e.target.value);
                      if (e.target.value === 'none') {
                        setDiscountIdNumber('');
                        setDiscountIdFileName('');
                        setDiscountDeclared(false);
                      }
                    }}
                  >
                    <option value="none">Regular (No Discount)</option>
                    <option value="student">Student (20% Off)</option>
                    <option value="senior">Senior Citizen (20% Off)</option>
                    <option value="pwd">PWD (20% Off)</option>
                  </select>
                </div>
              </div>

              {/* PH DISCOUNT ID VERIFICATION BOX */}
              {discountType !== 'none' && (
                <div className="discount-verify-box">
                  <div className="book-form-row">
                    <div className="book-form-group" style={{ marginBottom: 0 }}>
                      <label htmlFor="id-number-input">
                        {discountType.toUpperCase()} ID NUMBER
                      </label>
                      <input
                        id="id-number-input"
                        type="text"
                        placeholder="e.g., 2026-102938"
                        value={discountIdNumber}
                        onChange={(e) => setDiscountIdNumber(e.target.value)}
                      />
                    </div>
                    <div className="book-form-group" style={{ marginBottom: 0 }}>
                      <label htmlFor="id-file-input">UPLOAD ID PHOTO (OPTIONAL)</label>
                      <input
                        id="id-file-input"
                        type="file"
                        accept="image/*,.pdf"
                        onChange={(e) =>
                          setDiscountIdFileName(e.target.files?.[0]?.name || '')
                        }
                      />
                    </div>
                  </div>
                  <label className="declaration-label">
                    <input
                      type="checkbox"
                      checked={discountDeclared}
                      onChange={(e) => setDiscountDeclared(e.target.checked)}
                    />
                    <span>
                      I declare that I hold a valid {discountType.toUpperCase()} ID and will
                      present it at the Buendia boarding gate.
                    </span>
                  </label>
                </div>
              )}

              {/* SEAT SELECTION */}
              <h2 className="section-title" style={{ marginTop: '20px' }}>
                2. SELECT YOUR SEATS ({selectedSeats.length} / {seatCount} SELECTED)
              </h2>
              <div className="seat-legend">
                <span><i className="legend-box open" /> Available ({availableSeatsCount})</span>
                <span><i className="legend-box selected" /> Selected</span>
                <span><i className="legend-box taken" /> Occupied</span>
              </div>

              <div className="bus-front-label">DRIVER / FRONT OF BUS</div>
              <div className="book-seat-grid">
                {seatLayout.map((seatId) => {
                  const isTaken = occupiedSeats.includes(seatId);
                  const isSelected = selectedSeats.includes(seatId);
                  return (
                    <button
                      key={seatId}
                      type="button"
                      disabled={isTaken}
                      className={`seat-btn ${isTaken ? 'taken' : ''} ${
                        isSelected ? 'selected' : ''
                      }`}
                      onClick={() => handleSeatClick(seatId)}
                    >
                      {seatId}
                    </button>
                  );
                })}
              </div>

              <button
                type="submit"
                className="confirm-book-btn"
                disabled={maxBookable === 0}
              >
                PROCEED TO PAYMENT (PHP {totalFare.toLocaleString()})
              </button>
            </form>

            {/* RIGHT COLUMN: FARE SUMMARY */}
            <aside className="book-summary-col">
              <div className="book-card">
                <h2 className="section-title">FARE BREAKDOWN</h2>
                {currentTrip ? (
                  <div className="summary-content">
                    <div className="summary-row">
                      <span>Account</span>
                      <strong>{user.email}</strong>
                    </div>
                    <div className="summary-row">
                      <span>Trip Type</span>
                      <strong>{tripType}</strong>
                    </div>
                    <div className="summary-row">
                      <span>Operator</span>
                      <strong>{currentTrip.operator}</strong>
                    </div>
                    <div className="summary-row">
                      <span>Destination</span>
                      <strong>{currentTrip.destination}</strong>
                    </div>
                    <div className="summary-row">
                      <span>Departure</span>
                      <strong>{currentTrip.departure} ({travelDate})</strong>
                    </div>
                    {tripType === 'Round-Trip' && (
                      <div className="summary-row">
                        <span>Return Date</span>
                        <strong>{returnDate || 'Not selected'}</strong>
                      </div>
                    )}
                    <div className="summary-row">
                      <span>Seats ({seatCount})</span>
                      <strong>
                        {selectedSeats.length > 0 ? selectedSeats.join(', ') : 'None selected'}
                      </strong>
                    </div>

                    <div className="summary-divider" />

                    <div className="summary-row">
                      <span>
                        Base Fare ({currentTrip.busClass}) x {seatCount}
                        {tripType === 'Round-Trip' ? ' (Round-Trip)' : ''}
                      </span>
                      <span>PHP {totalBaseFare.toLocaleString()}</span>
                    </div>
                    {totalDiscount > 0 && (
                      <div className="summary-row discount-text">
                        <span>20% {discountType.toUpperCase()} Discount</span>
                        <span>- PHP {totalDiscount.toLocaleString()}</span>
                      </div>
                    )}
                    <div className="summary-row">
                      <span>Terminal &amp; Booking Fee</span>
                      <span>PHP {totalTerminalFee.toLocaleString()}</span>
                    </div>
                    <div className="summary-row total-row">
                      <span>TOTAL DUE</span>
                      <span>PHP {totalFare.toLocaleString()}</span>
                    </div>
                  </div>
                ) : (
                  <p>No active schedules available.</p>
                )}
              </div>
            </aside>
          </div>
        )}
      </main>

      {/* MOCK CHECKOUT MODAL (GCash / Maya / Card) */}
      {showCheckoutModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowCheckoutModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="checkout-modal" onClick={(e) => e.stopPropagation()}>
            <div className="eticket-header">
              <div>
                <span className="eticket-brand">MOCK PAYMENT GATEWAY</span>
                <h2 className="eticket-ref">PAY PHP {totalFare.toLocaleString()}</h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowCheckoutModal(false)}
              >
                CANCEL
              </button>
            </div>

            <form className="checkout-body" onSubmit={handleCompletePayment}>
              <label className="checkout-label">CHOOSE PAYMENT METHOD</label>
              <div className="payment-methods-grid">
                {['GCash', 'Maya', 'Card'].map((method) => (
                  <button
                    key={method}
                    type="button"
                    className={`payment-method-btn ${paymentMethod === method ? 'active' : ''}`}
                    onClick={() => {
                      setPaymentMethod(method);
                      setPaymentAccount('');
                    }}
                  >
                    {method === 'Card' ? 'CREDIT / DEBIT CARD' : method.toUpperCase()}
                  </button>
                ))}
              </div>

              <div className="book-form-group">
                <label htmlFor="pay-account-input">
                  {paymentMethod === 'Card'
                    ? 'CARD NUMBER (MOCK)'
                    : `${paymentMethod.toUpperCase()} MOBILE NUMBER`}
                </label>
                <input
                  id="pay-account-input"
                  type="text"
                  placeholder={
                    paymentMethod === 'Card' ? '4242 •••• •••• 4242' : '09XX XXX XXXX'
                  }
                  value={paymentAccount}
                  onChange={(e) => setPaymentAccount(e.target.value)}
                  required
                />
              </div>

              <p className="mock-pay-note">
                This is a simulated checkout for Buendi-Rides. No real money will be charged.
              </p>

              <button type="submit" className="confirm-book-btn" disabled={submitting}>
                {submitting
                  ? 'PROCESSING PAYMENT...'
                  : `PAY PHP ${totalFare.toLocaleString()} WITH ${paymentMethod.toUpperCase()}`}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* QR E-TICKET MODAL */}
      <ETicketModal ticket={activeTicket} onClose={() => setActiveTicket(null)} />
    </Layout>
  );
}