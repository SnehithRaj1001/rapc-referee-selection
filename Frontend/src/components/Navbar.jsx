import React from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import api from '../api';
import uomLogo from '../assets/uom-logo.png';

const Navbar = () => {
  const navigate = useNavigate();
  const userJson = localStorage.getItem('user');
  let user = null;

  if (userJson) {
    try {
      user = JSON.parse(userJson);
    } catch (e) {
      console.error(e);
    }
  }

  const [showPasswordModal, setShowPasswordModal] = React.useState(false);
  const [currentPassword, setCurrentPassword] = React.useState('');
  const [newPassword, setNewPassword] = React.useState('');
  const [isUpdating, setIsUpdating] = React.useState(false);

  const handleLogout = async () => {
    try {
      await api.post('/api/auth/logout');
    } catch (e) {
      // ignore — clear local state regardless
    }
    localStorage.removeItem('user');
    navigate('/login');
  };

  const submitPasswordChange = async (e) => {
    e.preventDefault();
    if (!currentPassword || !newPassword) return;

    setIsUpdating(true);
    try {
      await api.put('/api/auth/me/password',
        { current_password: currentPassword, new_password: newPassword }
      );
      alert('Password updated successfully! Please login again.');
      await handleLogout();
    } catch (err) {
      console.error(err);
      alert('Failed to update password: ' + (err.response?.data?.error || 'Unknown error'));
      setIsUpdating(false);
    }
  };

  return (
    <header className="app-header">
      <div className="header-brand" onClick={() => user ? navigate(`/${user.role}`) : navigate('/login')} style={{ cursor: 'pointer' }}>
        <img src={uomLogo} alt="University of Mumbai Logo" className="header-img-logo" />
        <div>
          <h1>University of Mumbai</h1>
          <p style={{ margin: '0', fontSize: '14px', opacity: '0.8' }}>RRC Referee Selection Portal</p>
        </div>
      </div>
      <div className="header-controls">
        {user && (
          <span className="user-badge">
            {user.role === 'rapcStaff'
              ? `${user.full_name || user.username} Faculty (STAFF)`
              : `${user.full_name || user.username} (${user.role.toUpperCase()})`
            }
          </span>
        )}
        {user ? (
          <>
            <button className="btn btn-secondary" type="button" onClick={() => setShowPasswordModal(true)}>
              Change Password
            </button>
            <button className="btn btn-secondary" type="button" onClick={handleLogout}>
              Logout
            </button>
          </>
        ) : (
          <button className="btn btn-primary" type="button" onClick={() => navigate('/login')}>
            Login
          </button>
        )}
      </div>

      {/* Change Password Modal */}
      {showPasswordModal && createPortal(
        <div className="modal-overlay">
          <div className="modal-content glassmorphism">
            <h3>Change Password</h3>
            <form onSubmit={submitPasswordChange}>
              <div className="form-group">
                <label>Current Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  required
                  autoFocus
                />
              </div>
              <div className="form-group" style={{ marginTop: '10px' }}>
                <label>New Password</label>
                <input
                  type="password"
                  className="form-control"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <div className="modal-actions" style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                <button type="button" className="btn btn-secondary" onClick={() => { setShowPasswordModal(false); setCurrentPassword(''); setNewPassword(''); }}>Cancel</button>
                <button type="submit" className="btn btn-primary" disabled={isUpdating}>{isUpdating ? 'Updating...' : 'Update Password'}</button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}
    </header>
  );
};

export default Navbar;

