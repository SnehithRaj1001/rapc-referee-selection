import React from 'react';
import { Navigate } from 'react-router-dom';

export default function PrivateRoute({ children, allowedRoles }) {
  const userJson = localStorage.getItem('user');

  if (!userJson) {
    return <Navigate to="/login" replace />;
  }

  try {
    const user = JSON.parse(userJson);
    if (!user || !user.role) throw new Error('Invalid user');

    if (allowedRoles && !allowedRoles.includes(user.role)) {
      if (user.role === 'admin') return <Navigate to="/admin" replace />;
      if (user.role === 'vc') return <Navigate to="/vc" replace />;
      return <Navigate to="/rapcStaff" replace />;
    }
  } catch (e) {
    localStorage.removeItem('user');
    return <Navigate to="/login" replace />;
  }

  return children;
}
