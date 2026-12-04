import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import ErrorBoundary from './ErrorBoundary.jsx';
import './index.css';
import App from './App.jsx';
import Admin from './Admin.jsx';
import Schedule from './Schedule.jsx';
import Book from './Book.jsx';
import Auth from './Auth.jsx';
import Profile from './Profile.jsx';
import About from './About.jsx';

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.error('ServiceWorker registration failed:', err);
    });
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              border: '2px solid #000000',
              background: '#ecd8d6',
              color: '#000000',
              fontWeight: 700,
            },
          }}
        />
        <Routes>
          <Route path="/" element={<App />} />
          <Route path="/schedule" element={<Schedule />} />
          <Route path="/book" element={<Book />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Auth />} />
          <Route path="/admin" element={<Admin />} />
        </Routes>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>
);