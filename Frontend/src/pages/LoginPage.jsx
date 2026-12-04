import React, { useState, useEffect, useCallback } from 'react';
import api from '../api';
import { useNavigate } from 'react-router-dom';
import uomLogo from '../assets/uom-logo.png';

export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [captchaId, setCaptchaId] = useState('');
  const [captchaSvg, setCaptchaSvg] = useState('');
  const [captchaText, setCaptchaText] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const fetchCaptcha = useCallback(async () => {
    try {
      const res = await api.get('/api/auth/captcha');
      setCaptchaId(res.data.captchaId);
      setCaptchaSvg(res.data.svg);
      setCaptchaText('');
    } catch (err) {
      console.error('Failed to load CAPTCHA:', err);
    }
  }, []);

  useEffect(() => {
    fetchCaptcha();
  }, [fetchCaptcha]);

  useEffect(() => {
    const userJson = localStorage.getItem('user');
    if (userJson) {
      try {
        const user = JSON.parse(userJson);
        if (user.role === 'admin') navigate('/admin', { replace: true });
        else if (user.role === 'vc') navigate('/vc', { replace: true });
        else navigate('/rapcStaff', { replace: true });
      } catch (e) {
        localStorage.removeItem('user');
      }
    }
  }, [navigate]);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await api.post('/api/auth/login', {
        username,
        password,
        captchaId,
        captchaText
      });

      const { user } = response.data;
      localStorage.setItem('user', JSON.stringify(user));
      localStorage.setItem('loginAt', String(Date.now()));

      // Redirect based on role
      if (user.role === 'admin') {
        navigate('/admin');
      } else if (user.role === 'vc') {
        navigate('/vc');
      } else {
        navigate('/rapcStaff');
      }
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.error || 'Invalid credentials or connection error');
      fetchCaptcha();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-container">
      <div className="login-card glassmorphism animate-fade-in">
        <div className="login-header">
          <img src={uomLogo} alt="University of Mumbai Logo" className="brand-logo-large-img" />
          <div className="brand-logo-large">University of Mumbai</div>
          <h2>RRC Referees Selection Portal</h2>
          <p>Please enter your credentials to login</p>
        </div>

        {error && <div className="error-alert">{error}</div>}

        <form onSubmit={handleLogin} className="login-form">
          <div className="form-group">
            <label htmlFor="username" className="form-label">Username</label>
            <input
              type="text"
              id="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. rapcStaff1"
              required
              disabled={loading}
              className="form-control"
            />
          </div>

          <div className="form-group" style={{ position: 'relative' }}>
            <label htmlFor="password" className="form-label">Password</label>
            <input
              type={showPassword ? "text" : "password"}
              id="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              required
              disabled={loading}
              className="form-control"
              style={{ paddingRight: '40px' }}
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              style={{
                position: 'absolute',
                right: '10px',
                top: '38px',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                opacity: 0.6
              }}
            >
              {showPassword ? '👁️' : '👁️‍🗨️'}
            </button>
          </div>

          <div className="form-group">
            <label htmlFor="captcha" className="form-label">CAPTCHA</label>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
              <div
                dangerouslySetInnerHTML={{ __html: captchaSvg }}
                style={{ lineHeight: 0, border: '1px solid #cbd5e1', borderRadius: '6px', overflow: 'hidden' }}
              />
              <button
                type="button"
                onClick={fetchCaptcha}
                disabled={loading}
                className="btn btn-sm"
                title="Refresh CAPTCHA"
                style={{ padding: '6px 10px', fontSize: '1rem' }}
              >
                ↻
              </button>
            </div>
            <input
              type="text"
              id="captcha"
              value={captchaText}
              onChange={(e) => setCaptchaText(e.target.value)}
              placeholder="Enter characters shown above"
              required
              disabled={loading}
              autoComplete="off"
              className="form-control"
            />
          </div>

          <button type="submit" className="btn btn-primary login-btn" disabled={loading}>
            {loading ? 'Logging in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}

