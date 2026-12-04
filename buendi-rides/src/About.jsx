import React from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from './Layout';
import { usePageMeta } from './AppContext';
import './About.css';

const TERMINALS = [
  {
    name: 'DLTB Co.',
    routes: 'Batangas Pier, Lucena, Naga, Legazpi, Sorsogon, Daet',
    address: 'Sen. Gil J. Puyat Ave. cor. Taft Ave., Pasay City',
    contact: '(02) 8521-4643',
    hours: '24 Hours Daily',
  },
  {
    name: 'JAC Liner',
    routes: 'Biñan, Sta. Cruz, Lucena Grand Terminal, Marinduque (RoRo)',
    address: 'Sen. Gil J. Puyat Ave. near LRT-1 Gil Puyat Station, Pasay City',
    contact: '(02) 8404-2073',
    hours: '24 Hours Daily',
  },
  {
    name: 'ALPS The Bus',
    routes: 'Batangas City, Lipa, Batangas Pier, Iloilo (RoRo), Bicol',
    address: 'Sen. Gil J. Puyat Ave., Pasay City (across JAC Liner)',
    contact: '(02) 8832-3228',
    hours: '3:00 AM - 11:00 PM',
  },
  {
    name: 'Ceres Transport',
    routes: 'Batangas Pier, Mindoro, Iloilo, Dumaguete (RoRo)',
    address: 'Sen. Gil J. Puyat Ave. (Buendia Hub), Pasay City',
    contact: '(02) 8831-5120',
    hours: '4:00 AM - 10:00 PM',
  },
];

export default function About() {
  const navigate = useNavigate();

  usePageMeta(
    'About Buendia Terminals',
    'Directory of Gil Puyat (Buendia) bus terminals including DLTB Co., JAC Liner, ALPS The Bus, and Ceres Transport.'
  );

  return (
    <Layout wrapperClass="about-page">
      <main className="about-main">
        <section className="about-hero">
          <h1 className="about-title">ABOUT BUENDI-RIDES</h1>
          <p className="about-subtitle">YOUR CENTRALIZED GIL PUYAT (BUENDIA) BUS TERMINAL GUIDE</p>
          <p className="about-lead">
            Buendi-Rides unifies departure timetables, live seat availability, PH passenger
            discounts, and QR e-ticketing for major provincial bus operators located along Sen. Gil
            J. Puyat Avenue (Buendia), Pasay City.
          </p>
        </section>

        <section className="terminals-grid">
          {TERMINALS.map((term) => (
            <article key={term.name} className="terminal-card">
              <div className="terminal-card-top">
                <h2>{term.name}</h2>
                <span className="terminal-hours">{term.hours}</span>
              </div>
              <p><strong>Major Routes:</strong> {term.routes}</p>
              <p><strong>Location:</strong> {term.address}</p>
              <p><strong>Hotline:</strong> {term.contact}</p>
            </article>
          ))}
        </section>

        <section className="about-map-panel">
          <div className="about-map-info">
            <h2>HOW TO GET TO GIL PUYAT (BUENDIA) TERMINALS</h2>
            <ul>
              <li><strong>Via LRT-1:</strong> Ride to <em>Gil Puyat Station</em>; all four terminals are within a 2–5 minute walk along Sen. Gil J. Puyat Ave.</li>
              <li><strong>Via Bus / Jeepney:</strong> Take any Taft Avenue or Buendia-bound PUV and alight at LRT Buendia / Taft corner.</li>
              <li><strong>Helpdesk Email:</strong> support@buendirides.ph</li>
            </ul>
            <button
              type="button"
              className="confirm-book-btn"
              onClick={() => navigate('/schedule')}
            >
              VIEW LIVE SCHEDULES
            </button>
          </div>

          <div className="about-map-frame">
            <iframe
              title="Gil Puyat Buendia Bus Terminals Map"
              src="https://www.google.com/maps?q=Buendia+Bus+Terminal+Gil+Puyat+Pasay+City&output=embed"
              width="100%"
              height="320"
              style={{ border: 0 }}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </section>
      </main>
    </Layout>
  );
}