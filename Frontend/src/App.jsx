import React, { useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import api from './api';
import LoginPage from './pages/LoginPage';
import AdminDashboard from './pages/AdminDashboard';
import VCDashboard from './pages/VCDashboard';
import RapcStaffDashboard from './pages/RapcStaffDashboard';
import PrivateRoute from './components/PrivateRoute';
import './App.css';

// Default redirect based on stored user object
function DefaultRedirect() {
  const userJson = localStorage.getItem('user');

  if (userJson) {
    try {
      const user = JSON.parse(userJson);
      if (!user || !user.role) throw new Error('Invalid user');

      if (user.role === 'admin') return <Navigate to="/admin" replace />;
      if (user.role === 'vc') return <Navigate to="/vc" replace />;
      return <Navigate to="/rapcStaff" replace />;
    } catch (e) {
      localStorage.removeItem('user');
    }
  }
  return <Navigate to="/login" replace />;
}

const SESSION_DURATION_MS = 8 * 60 * 60 * 1000;

export default function App() {
  useEffect(() => {
    const loginAt = Number(localStorage.getItem('loginAt'));
    const userJson = localStorage.getItem('user');
    if (!userJson || !loginAt) return;

    const logoutUser = () => {
      localStorage.removeItem('user');
      localStorage.removeItem('loginAt');
      api.post('/api/auth/logout').catch(() => {}).finally(() => {
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      });
    };

    const elapsed = Date.now() - loginAt;
    if (elapsed >= SESSION_DURATION_MS) {
      logoutUser();
      return;
    }

    const timer = setTimeout(logoutUser, SESSION_DURATION_MS - elapsed);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Routes>
      <Route path="/" element={<DefaultRedirect />} />
      <Route path="/login" element={<LoginPage />} />

      <Route
        path="/admin"
        element={
          <PrivateRoute allowedRoles={['admin']}>
            <AdminDashboard />
          </PrivateRoute>
        }
      />

      <Route
        path="/vc"
        element={
          <PrivateRoute allowedRoles={['vc']}>
            <VCDashboard />
          </PrivateRoute>
        }
      />

      <Route
        path="/rapcStaff"
        element={
          <PrivateRoute allowedRoles={['rapcStaff']}>
            <RapcStaffDashboard />
          </PrivateRoute>
        }
      />

      {/* Fallback route */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
