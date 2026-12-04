import React from 'react';
import { useNavigate } from 'react-router-dom';
import Layout from './Layout';
import { usePageMeta } from './AppContext';
import './index.css';

export default function App() {
  const navigate = useNavigate();

  usePageMeta(
    'Home',
    'Book provincial bus trips from Gil Puyat (Buendia) terminals — DLTB, JAC Liner, ALPS, and Ceres Transport.'
  );

  return (
    <Layout wrapperClass="landing-wrapper">
      <main className="hero-content">
        <h1 className="hero-title">BUENDI-RIDES</h1>
        <p className="hero-subtitle">YOUR LOCAL BUS TERMINAL WEBSITE</p>

        <div className="cta-row">
          <button
            type="button"
            className="cta-card-btn"
            onClick={() => navigate('/schedule')}
          >
            <span className="cta-big-text">LOOK</span>
            <span className="cta-small-text">AT THE SCHEDULE</span>
          </button>

          <button
            type="button"
            className="cta-card-btn"
            onClick={() => navigate('/book')}
          >
            <span className="cta-big-text">BOOK</span>
            <span className="cta-small-text">YOUR TRIP NOW</span>
          </button>
        </div>
      </main>
    </Layout>
  );
}