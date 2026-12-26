import React, { useState } from 'react';
import BrandMark from '../components/BrandMark';
import { useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import AlertMessage from '../components/AlertMessage';
import Icon from '../components/Icon';

export default function SetupPage({ onComplete }) {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const requirements = [
    { text: 'At least 8 characters', met: password.length >= 8 },
    { text: 'Contains an uppercase letter', met: /[A-Z]/.test(password) },
    { text: 'Contains a number', met: /[0-9]/.test(password) },
    { text: 'Passwords match', met: password && password === confirmPassword }
  ];

  const allMet = requirements.every(r => r.met);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!allMet) { setError('All requirements must be met'); return; }

    setLoading(true);
    try {
      await api.setup(username, email, password);
      onComplete();
      navigate('/login');
    } catch (err) {
      const msg = err.message || 'Setup failed';
      setError(msg.startsWith('[') ? 'Check all fields and try again.' : msg);
    } finally { setLoading(false); }
  };

  const field = (id, label, type, value, set, complete, extra = '') => (
    <div className="form-group">
      <label className="form-label" htmlFor={id}>{label}</label>
      <input id={id} type={type} className={`form-input ${extra}`} value={value} required autoComplete={complete} onChange={e => set(e.target.value)} />
    </div>
  );

  // Same page as the sign-in: whoever lands here already knows where they are.
  return (
    <div className="auth-wrapper">
      <div className="auth-col">
        <header className="auth-head">
          <BrandMark size={48} className="auth-mark" />
          <h1 className="auth-title">Wealth</h1>
          <p className="auth-subtitle">Create your account</p>
        </header>

        <form className="auth-card" onSubmit={handleSubmit}>
          {field('setup-username', 'Username', 'text', username, setUsername, 'username')}
          {field('setup-email', 'Email', 'email', email, setEmail, 'email', 'form-input--lower')}
          {field('setup-password', 'Password', 'password', password, setPassword, 'new-password')}
          {field('setup-confirm', 'Confirm Password', 'password', confirmPassword, setConfirmPassword, 'new-password')}

          <ul className="req-list" aria-label="Password rules">
            {requirements.map(req => (
              <li key={req.text} className={`req-item ${req.met ? 'req-item--met' : 'req-item--unmet'}`}>
                <Icon name={req.met ? 'check' : 'circle'} size={14} />{req.text}
              </li>
            ))}
          </ul>

          <div role="alert"><AlertMessage type="error" message={error} /></div>

          <button type="submit" className="btn btn--primary btn--full btn--lg" disabled={loading || !allMet}>
            {loading ? 'Creating…' : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
