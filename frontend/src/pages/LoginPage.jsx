import React, { useState } from 'react';
import axios from 'axios';

function LoginPage({ onLogin }) {
  const [isLogin, setIsLogin] = useState(true);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    role: 'employee'
  });
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [loading, setLoading] = useState(false);

  const API_BASE = 'http://localhost:5000/api';

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      if (isLogin) {
        // LOGIN
        const response = await axios.post(`${API_BASE}/auth/login`, {
          email: formData.email,
          password: formData.password
        });

        if (response.data.success) {
          // For demo purposes, create a token
          const token = 'demo-jwt-token-' + Date.now();
          onLogin(token, response.data.user);
        } else {
          setError(response.data.message || 'Login failed');
        }
      } else {
        // REGISTER
        const response = await axios.post(`${API_BASE}/auth/register`, {
          name: formData.name,
          email: formData.email,
          password: formData.password,
          role: formData.role
        });

        if (response.data.success) {
          setSuccess('Registration successful! You can now login.');
          // Switch to login form
          setIsLogin(true);
          // Clear form
          setFormData({
            name: '',
            email: '',
            password: '',
            role: 'employee'
          });
        } else {
          setError(response.data.message || 'Registration failed');
        }
      }
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = (demoEmail, demoPassword, demoName) => {
    setFormData({
      name: demoName,
      email: demoEmail,
      password: demoPassword,
      role: 'admin'
    });
  };

  return (
    <div className="login-container">
      <div className="login-card">
        <div className="login-header">
          <h1>🛠️ GearGuard</h1>
          <p>Maintenance Management System</p>
          <div className="auth-tabs">
            <button
              className={`tab-btn ${isLogin ? 'active' : ''}`}
              onClick={() => setIsLogin(true)}
            >
              Login
            </button>
            <button
              className={`tab-btn ${!isLogin ? 'active' : ''}`}
              onClick={() => setIsLogin(false)}
            >
              Register
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="login-form">
          {error && <div className="error-message">{error}</div>}
          {success && <div className="success-message">{success}</div>}
          
          {!isLogin && (
            <div className="form-group">
              <label>Full Name *</label>
              <input
                type="text"
                name="name"
                value={formData.name}
                onChange={handleChange}
                placeholder="Enter your full name"
                required={!isLogin}
              />
            </div>
          )}
          
          <div className="form-group">
            <label>Email *</label>
            <input
              type="email"
              name="email"
              value={formData.email}
              onChange={handleChange}
              placeholder="Enter your email"
              required
            />
          </div>

          <div className="form-group">
            <label>Password *</label>
            <input
              type="password"
              name="password"
              value={formData.password}
              onChange={handleChange}
              placeholder="Enter your password"
              required
            />
          </div>

          {!isLogin && (
            <div className="form-group">
              <label>Role</label>
              <select
                name="role"
                value={formData.role}
                onChange={handleChange}
              >
                <option value="employee">👤 Employee</option>
                <option value="technician">🔧 Technician</option>
                <option value="manager">👔 Manager</option>
                <option value="admin">👑 Admin</option>
              </select>
            </div>
          )}

          <button type="submit" className="login-btn" disabled={loading}>
            {loading ? 'Processing...' : (isLogin ? 'Login' : 'Register')}
          </button>

          <div className="demo-logins">
            <p>Demo Accounts (Click to auto-fill):</p>
            <div className="demo-buttons">
              <button 
                type="button" 
                className="demo-btn admin"
                onClick={() => handleDemoLogin('admin@gear.com', 'admin123', 'Admin User')}
              >
                Admin
              </button>
              <button 
                type="button" 
                className="demo-btn manager"
                onClick={() => handleDemoLogin('sarah@gear.com', 'manager123', 'Sarah Manager')}
              >
                Manager
              </button>
              <button 
                type="button" 
                className="demo-btn technician"
                onClick={() => handleDemoLogin('john@gear.com', 'tech123', 'John Technician')}
              >
                Technician
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export default LoginPage;