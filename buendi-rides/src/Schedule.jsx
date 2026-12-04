import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import Layout from './Layout';
import { usePageMeta } from './AppContext';
import { parseTimeToMinutes } from './utils/bookingLogic';
import './Schedule.css';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';
const POLL_INTERVAL_MS = 30000;

const OPERATOR_BACKGROUNDS = {
  'DLTB Co.': '/home_background/dltb.jpg',
  'ALPS The Bus': '/home_background/alps.webp',
  'JAC Liner': '/home_background/jac.webp',
  'Ceres Transport': '/home_background/ceres.jpg',
};

function getDepartureCountdown(departureStr, travelDateStr, status) {
  if (status === 'Departed') return 'Departed';
  if (status === 'Boarding') return 'Boarding now';
  if (status === 'Delayed') return 'Delayed';
  const todayStr = new Date().toISOString().split('T')[0];
  if (travelDateStr !== todayStr) return `Scheduled for ${travelDateStr}`;

  const now = new Date();
  const nowMins = now.getHours() * 60 + now.getMinutes();
  const depMins = parseTimeToMinutes(departureStr);
  const diff = depMins - nowMins;

  if (diff < -15) return 'Departed';
  if (diff <= 0) return 'Boarding now';
  if (diff < 60) return `Leaves in ${diff} min`;
  const h = Math.floor(diff / 60);
  const m = diff % 60;
  return m > 0 ? `Leaves in ${h}h ${m}m` : `Leaves in ${h}h`;
}

function getLiveStatus(trip, travelDate) {
  if (trip.status === 'Departed') return 'Departed';
  if (trip.status === 'Delayed') return 'Delayed';
  if (trip.status === 'Boarding') return 'Boarding now';
  if (trip.status === 'Full' || Number(trip.seatsLeft) === 0) return 'Few seats left';
  if (Number(trip.seatsLeft) <= 8) return 'Few seats left';
  const countdown = getDepartureCountdown(trip.departure, travelDate, trip.status);
  if (countdown === 'Boarding now') return 'Boarding now';
  return 'On time';
}

export default function Schedule() {
  const navigate = useNavigate();
  usePageMeta('Live Bus Schedules', 'Live bus departure timetable and seat availability from Buendia (Gil Puyat) terminals.');

  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lastUpdated, setLastUpdated] = useState('');

  const [selectedOperator, setSelectedOperator] = useState('ALL');
  const [classFilter, setClassFilter] = useState('ALL');
  const [timeFilter, setTimeFilter] = useState('ALL');
  const [priceFilter, setPriceFilter] = useState('ALL');
  const [capacityFilter, setCapacityFilter] = useState('ALL');
  const [originQuery, setOriginQuery] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('departure');
  const [travelDate, setTravelDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const prevStatusMapRef = useRef({});

  const [favorites, setFavorites] = useState(() => {
    try {
      const saved = localStorage.getItem('buendi_favorites');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [quickViewTrip, setQuickViewTrip] = useState(null);
  const [showFaqModal, setShowFaqModal] = useState(false);

  useEffect(() => {
    fetchSchedules(false);

    const timer = setInterval(() => {
      fetchSchedules(true);
    }, POLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [travelDate]);

  useEffect(() => {
    try {
      localStorage.setItem('buendi_favorites', JSON.stringify(favorites));
    } catch {
      // ignore storage errors
    }
  }, [favorites]);

  async function fetchSchedules(silent = false) {
    try {
      if (!silent) setLoading(true);
      const res = await fetch(`${API_URL}/schedules?date=${travelDate}`);
      if (!res.ok) throw new Error('Failed to load schedules');
      const data = await res.json();
      const list = Array.isArray(data) ? data : [];

      if (silent) {
        list.forEach((trip) => {
          const prev = prevStatusMapRef.current[trip.id];
          if (prev && prev !== trip.status) {
            if (trip.status === 'Delayed') {
              toast.error(`Trip ${trip.id} (${trip.destination}) is now Delayed.`);
            } else if (trip.status === 'Boarding') {
              toast.success(`Trip ${trip.id} (${trip.destination}) is now Boarding at ${trip.gate || 'Bay 1'}!`);
            }
          }
        });
      }

      const nextMap = {};
      list.forEach((trip) => {
        nextMap[trip.id] = trip.status;
      });
      prevStatusMapRef.current = nextMap;

      setSchedules(list);
      setLastUpdated(
        new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
      );
      setError('');
    } catch (err) {
      console.error(err);
      if (!silent) {
        setError('Unable to connect to the schedule server. Make sure your backend is running.');
      }
    } finally {
      if (!silent) setLoading(false);
    }
  }

  function handleResetFilters() {
    setSelectedOperator('ALL');
    setClassFilter('ALL');
    setTimeFilter('ALL');
    setPriceFilter('ALL');
    setCapacityFilter('ALL');
    setOriginQuery('');
    setSearchQuery('');
    setSortBy('departure');
    setShowFavoritesOnly(false);
    setTravelDate(new Date().toISOString().split('T')[0]);
  }

  function toggleFavorite(e, tripId) {
    e.stopPropagation();
    setFavorites((prev) =>
      prev.includes(tripId) ? prev.filter((id) => id !== tripId) : [...prev, tripId]
    );
  }

  function handleGoToBook(trip) {
    navigate('/book', {
      state: {
        selectedTrip: trip,
        travelDate,
      },
    });
  }

  const filteredSchedules = schedules
    .filter((trip) => {
      if (showFavoritesOnly && !favorites.includes(trip.id)) return false;

      const matchesOperator =
        selectedOperator === 'ALL' || trip.operator === selectedOperator;

      const tripOrigin = (trip.origin || 'Buendia (Gil Puyat), Manila').toLowerCase();
      const matchesOrigin = tripOrigin.includes(originQuery.toLowerCase());

      const matchesSearch =
        trip.destination.toLowerCase().includes(searchQuery.toLowerCase()) ||
        trip.operator.toLowerCase().includes(searchQuery.toLowerCase()) ||
        trip.id.toLowerCase().includes(searchQuery.toLowerCase());

      const price = Number(trip.price);
      let matchesPrice = true;
      if (priceFilter === '300') matchesPrice = price <= 300;
      else if (priceFilter === '500') matchesPrice = price <= 500;
      else if (priceFilter === '1000') matchesPrice = price <= 1000;
      else if (priceFilter === '1001') matchesPrice = price > 1000;

      const depUpper = (trip.departure || '').toUpperCase();
      const matchesTime =
        timeFilter === 'ALL' ||
        (timeFilter === 'AM' && depUpper.includes('AM')) ||
        (timeFilter === 'PM' && depUpper.includes('PM'));

      const matchesClass = classFilter === 'ALL' || trip.busClass === classFilter;
      const matchesCapacity =
        capacityFilter === 'ALL' || Number(trip.seatsLeft) >= Number(capacityFilter);

      return (
        matchesOperator &&
        matchesOrigin &&
        matchesSearch &&
        matchesPrice &&
        matchesTime &&
        matchesClass &&
        matchesCapacity
      );
    })
    .sort((a, b) => {
      if (sortBy === 'price-asc') return Number(a.price) - Number(b.price);
      if (sortBy === 'price-desc') return Number(b.price) - Number(a.price);
      if (sortBy === 'seats-desc') return Number(b.seatsLeft) - Number(a.seatsLeft);
      return parseTimeToMinutes(a.departure) - parseTimeToMinutes(b.departure);
    });

  return (
    <Layout wrapperClass="schedule-page">
      <main className="schedule-main">
        <div className="schedule-header">
          <h1 className="schedule-title">BUENDIA TERMINAL SCHEDULES</h1>
          <p className="schedule-subtitle">
            LIVE DEPARTURE TIMETABLE FROM GIL PUYAT BUS TERMINALS
          </p>
          <div className="live-meta-bar">
            <span className="live-dot" aria-hidden="true" />
            <span>
              {lastUpdated
                ? `Auto-updates every 30s • Last updated: ${lastUpdated}`
                : 'Connecting to live timetable...'}
            </span>
            <button
              type="button"
              className="refresh-btn"
              onClick={() => fetchSchedules(false)}
              aria-label="Refresh schedules"
            >
              REFRESH
            </button>
            <button
              type="button"
              className="refresh-btn"
              onClick={() => setShowFaqModal(true)}
            >
              HELP &amp; FAQ
            </button>
          </div>
        </div>

        <div className="mobile-filter-bar">
          <button
            type="button"
            className="mobile-filter-toggle"
            onClick={() => setMobileFiltersOpen((prev) => !prev)}
            aria-expanded={mobileFiltersOpen}
          >
            {mobileFiltersOpen ? 'HIDE FILTERS' : 'FILTERS & SORT'}
          </button>
          <span className="results-counter-mobile">
            Showing {filteredSchedules.length} of {schedules.length} trips
          </span>
        </div>

        <div className={`schedule-controls ${mobileFiltersOpen ? 'open' : ''}`}>
          <input
            type="date"
            className="filter-select date-input"
            value={travelDate}
            onChange={(e) => setTravelDate(e.target.value)}
            aria-label="Travel Date"
          />

          <input
            type="text"
            className="schedule-search"
            placeholder="Origin (e.g., Manila, Buendia)..."
            value={originQuery}
            onChange={(e) => setOriginQuery(e.target.value)}
            aria-label="Search origin"
          />

          <input
            type="text"
            className="schedule-search"
            placeholder="Destination or Trip ID..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            aria-label="Search destination or trip ID"
          />

          <select
            className="filter-select"
            value={selectedOperator}
            onChange={(e) => setSelectedOperator(e.target.value)}
            aria-label="Filter by Bus Operator"
          >
            <option value="ALL">Bus: All</option>
            <option value="DLTB Co.">DLTB Co.</option>
            <option value="ALPS The Bus">ALPS The Bus</option>
            <option value="JAC Liner">JAC Liner</option>
            <option value="Ceres Transport">Ceres Transport</option>
          </select>

          <select
            className="filter-select"
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter by Bus Class"
          >
            <option value="ALL">Class: All</option>
            <option value="Regular Aircon">Regular Aircon</option>
            <option value="First Class Aircon">First Class Aircon</option>
            <option value="Aircon Executive">Aircon Executive</option>
            <option value="Deluxe Sleeper">Deluxe Sleeper</option>
          </select>

          <select
            className="filter-select"
            value={timeFilter}
            onChange={(e) => setTimeFilter(e.target.value)}
            aria-label="Filter by Departure Time"
          >
            <option value="ALL">Time: Any</option>
            <option value="AM">Morning (AM)</option>
            <option value="PM">Afternoon / Evening (PM)</option>
          </select>

          <select
            className="filter-select"
            value={priceFilter}
            onChange={(e) => setPriceFilter(e.target.value)}
            aria-label="Filter by Price"
          >
            <option value="ALL">Price: All</option>
            <option value="300">PHP 300 &amp; Below</option>
            <option value="500">PHP 500 &amp; Below</option>
            <option value="1000">PHP 1,000 &amp; Below</option>
            <option value="1001">Above PHP 1,000</option>
          </select>

          <select
            className="filter-select"
            value={capacityFilter}
            onChange={(e) => setCapacityFilter(e.target.value)}
            aria-label="Filter by Minimum Seats Left"
          >
            <option value="ALL">Seats Left: Any</option>
            <option value="5">5+ Left</option>
            <option value="15">15+ Left</option>
            <option value="25">25+ Left</option>
          </select>

          <select
            className="filter-select"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            aria-label="Sort Trips"
          >
            <option value="departure">Sort: Departure</option>
            <option value="price-asc">Sort: Price (Low to High)</option>
            <option value="price-desc">Sort: Price (High to Low)</option>
            <option value="seats-desc">Sort: Most Seats Left</option>
          </select>

          <button
            type="button"
            className={`fav-filter-btn ${showFavoritesOnly ? 'active' : ''}`}
            onClick={() => setShowFavoritesOnly((prev) => !prev)}
            aria-pressed={showFavoritesOnly}
          >
            SAVED ({favorites.length})
          </button>

          <button type="button" className="reset-filters-btn" onClick={handleResetFilters}>
            RESET
          </button>
        </div>

        {!loading && !error && (
          <div className="results-bar">
            <span className="results-counter">
              Showing <strong>{filteredSchedules.length}</strong> of{' '}
              <strong>{schedules.length}</strong> trips for <strong>{travelDate}</strong>
            </span>
            <span className="results-hint">Click any card for route details &amp; policies</span>
          </div>
        )}

        {loading && (
          <div className="schedule-grid" aria-busy="true" aria-label="Loading schedules">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="skeleton-card">
                <div className="skeleton-line short" />
                <div className="skeleton-line title" />
                <div className="skeleton-box" />
                <div className="skeleton-line medium" />
              </div>
            ))}
          </div>
        )}

        {error && <div className="schedule-status error-box">{error}</div>}

        {!loading && !error && (
          <div className="schedule-grid">
            {filteredSchedules.map((trip) => {
              const bgImage = OPERATOR_BACKGROUNDS[trip.operator];
              const isFav = favorites.includes(trip.id);
              const isDeparted = trip.status === 'Departed';
              const isFull = trip.status === 'Full' || Number(trip.seatsLeft ?? trip.seats) === 0;
              const seatsLeft = isDeparted || isFull ? 0 : Number(trip.seatsLeft ?? trip.seats);
              const isLowSeats = seatsLeft <= 10;
              const liveStatus = getLiveStatus(trip, travelDate);
              const countdown = getDepartureCountdown(trip.departure, travelDate, trip.status);
              const amenitiesList = Array.isArray(trip.amenities) ? trip.amenities : [];

              return (
                <article
                  key={trip.id}
                  className={`trip-card ${isDeparted ? 'departed-card' : ''}`}
                  tabIndex={0}
                  onClick={() => setQuickViewTrip(trip)}
                  onKeyDown={(e) => e.key === 'Enter' && setQuickViewTrip(trip)}
                  style={
                    bgImage
                      ? {
                          backgroundImage: `linear-gradient(rgba(248, 236, 235, 0.88), rgba(236, 214, 214, 0.92)), url(${bgImage})`,
                        }
                      : {}
                  }
                >
                  <div className="trip-card-top">
                    <div className="trip-badges-left">
                      <span className="trip-operator">{trip.operator}</span>
                      <span
                        className={`live-status-badge status-${liveStatus
                          .toLowerCase()
                          .replace(/\s+/g, '-')}`}
                      >
                        {liveStatus}
                      </span>
                    </div>

                    <div className="trip-actions-top">
                      <span className="trip-id">{trip.id}</span>
                      <button
                        type="button"
                        className={`save-btn ${isFav ? 'favorited' : ''}`}
                        onClick={(e) => toggleFavorite(e, trip.id)}
                        aria-label={isFav ? 'Remove from saved trips' : 'Save trip'}
                      >
                        {isFav ? 'SAVED' : 'SAVE'}
                      </button>
                    </div>
                  </div>

                  <div>
                    <div className="detail-sub">
                      {trip.origin || 'Buendia (Gil Puyat), Manila'} to
                    </div>
                    <h2 className="trip-destination">{trip.destination}</h2>
                    <div className="trip-meta-row">
                      <span className="route-type-tag">{trip.routeType || 'Direct'}</span>
                      <span className="gate-tag">Gate: {trip.gate || 'Bay 1'}</span>
                      <span className="countdown-tag">{countdown}</span>
                    </div>
                  </div>

                  <div className="trip-details">
                    <div className="detail-item">
                      <span className="detail-label">DEPARTURE</span>
                      <span className="detail-value">{trip.departure}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">ARRIVAL</span>
                      <span className="detail-value">{trip.arrivalTime || 'TBA'}</span>
                      <span className="detail-sub">{trip.durationLabel || ''}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">CLASS</span>
                      <span className="detail-value">{trip.busClass}</span>
                    </div>
                    <div className="detail-item">
                      <span className="detail-label">SEATS LEFT</span>
                      <span className={`seats-live ${isLowSeats ? 'low' : 'ok'}`}>
                        {`${seatsLeft} left`}
                      </span>
                    </div>
                  </div>

                  {amenitiesList.length > 0 && (
                    <div className="amenities-row" aria-label="Bus amenities">
                      {amenitiesList.map((am) => (
                        <span key={am} className="amenity-pill">
                          {am}
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="trip-card-bottom">
                    <div className="trip-fare">PHP {Number(trip.price).toLocaleString()}</div>
                    <button
                      type="button"
                      className="book-trip-btn"
                      disabled={isDeparted || isFull}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleGoToBook(trip);
                      }}
                    >
                      {isDeparted ? 'DEPARTED' : isFull ? 'FULL' : 'BOOK SEAT'}
                    </button>
                  </div>
                </article>
              );
            })}

            {filteredSchedules.length === 0 && (
              <div className="empty-state-box">
                <h3>NO TRIPS MATCH YOUR FILTERS</h3>
                <p>
                  Try clearing your search, picking another bus operator, or switching to a
                  different departure time.
                </p>
                <button type="button" className="reset-filters-btn" onClick={handleResetFilters}>
                  SHOW ALL TRIPS
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {quickViewTrip && (
        <div
          className="modal-backdrop"
          onClick={() => setQuickViewTrip(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="quickview-title"
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <span className="trip-operator">{quickViewTrip.operator}</span>
                <h2 id="quickview-title" className="modal-title">
                  {quickViewTrip.destination} ({quickViewTrip.id})
                </h2>
              </div>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setQuickViewTrip(null)}
              >
                CLOSE
              </button>
            </div>

            <div className="modal-body">
              <div className="quickview-info-grid">
                <div>
                  <strong>Origin:</strong> {quickViewTrip.origin || 'Buendia (Gil Puyat), Manila'}
                </div>
                <div>
                  <strong>Departure:</strong> {quickViewTrip.departure} ({travelDate})
                </div>
                <div>
                  <strong>Est. Arrival:</strong> {quickViewTrip.arrivalTime || 'TBA'} ({quickViewTrip.durationLabel || 'Standard'})
                </div>
                <div>
                  <strong>Boarding Gate:</strong> {quickViewTrip.gate || 'Bay 1'}
                </div>
                <div>
                  <strong>Bus Class:</strong> {quickViewTrip.busClass}
                </div>
                <div>
                  <strong>Seats Left:</strong> {quickViewTrip.seatsLeft ?? quickViewTrip.seats} of {quickViewTrip.seats}
                </div>
                <div>
                  <strong>Base Fare:</strong> PHP {Number(quickViewTrip.price).toLocaleString()}
                </div>
              </div>

              <div className="modal-section">
                <h3>ROUTE &amp; STOPS</h3>
                <p>{quickViewTrip.stops || `Buendia (Gil Puyat) -> ${quickViewTrip.destination}`}</p>
              </div>

              <div className="modal-section">
                <h3>ONBOARD AMENITIES</h3>
                <div className="amenities-row">
                  {(Array.isArray(quickViewTrip.amenities) ? quickViewTrip.amenities : []).map((am) => (
                    <span key={am} className="amenity-pill">
                      {am}
                    </span>
                  ))}
                </div>
              </div>

              <div className="policy-note">
                <strong>Terminal Policy:</strong> Arrive at {quickViewTrip.gate || 'your boarding gate'} at least 30
                minutes before departure. Student, Senior Citizen, and PWD discounts (20%) can be
                applied on the Booking page with a valid ID.
              </div>
            </div>

            <div className="modal-footer">
              <button
                type="button"
                className="book-trip-btn full-width-btn"
                disabled={quickViewTrip.status === 'Departed' || quickViewTrip.status === 'Full'}
                onClick={() => handleGoToBook(quickViewTrip)}
              >
                {quickViewTrip.status === 'Departed'
                  ? 'BUS ALREADY DEPARTED'
                  : quickViewTrip.status === 'Full'
                  ? 'TRIP FULL'
                  : 'GO TO BOOKING PAGE'}
              </button>
            </div>
          </div>
        </div>
      )}

      {showFaqModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowFaqModal(false)}
          role="dialog"
          aria-modal="true"
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h2 className="modal-title">BUENDI-RIDES HELP &amp; FAQ</h2>
              <button
                type="button"
                className="modal-close-btn"
                onClick={() => setShowFaqModal(false)}
              >
                CLOSE
              </button>
            </div>
            <div className="modal-body faq-body">
              <div className="faq-item">
                <h4>How do Student / Senior / PWD discounts work?</h4>
                <p>
                  Select your discount on the Booking page for 20% off the base fare. Present your
                  valid ID at the Gil Puyat boarding gate before boarding.
                </p>
              </div>
              <div className="faq-item">
                <h4>How early should I arrive at Buendia Terminal?</h4>
                <p>
                  Arrive at least 30 minutes before departure (45 minutes during holidays/weekends)
                  for baggage check and e-ticket verification.
                </p>
              </div>
              <div className="faq-item">
                <h4>Where are the terminals located?</h4>
                <p>
                  DLTB Co., JAC Liner, ALPS, and Ceres Transport are located along Sen. Gil J.
                  Puyat Ave. (Buendia) near LRT-1 Gil Puyat Station, Pasay City.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </Layout>
  );
}