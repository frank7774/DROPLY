import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './components/Toast.jsx';
import { DEMO } from './services/api.js';
import './index.css';

const Router = DEMO ? MemoryRouter : BrowserRouter;
createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <Router><ToastProvider><AuthProvider><App /></AuthProvider></ToastProvider></Router>
  </React.StrictMode>
);
if (!DEMO && 'serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('/sw.js').catch(() => {});
