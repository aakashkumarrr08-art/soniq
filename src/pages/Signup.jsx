import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { User, Mail, Lock, ArrowRight, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export const Signup = () => {
  const navigate = useNavigate();
  const { signup } = useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const cleanUser = username.trim();
    const cleanEmail = email.trim();
    const cleanPass = password.trim();
    if (!cleanUser || !cleanEmail || !cleanPass) {
      setError('Please fill out all fields.');
      return;
    }
    if (cleanUser.length < 3) {
      setError('Username must be at least 3 characters.');
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(cleanEmail)) {
      setError('Please enter a valid email address (e.g. name@example.com).');
      return;
    }
    if (cleanPass.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    setError('');
    signup(cleanUser, cleanEmail, cleanPass);
    navigate('/');
  };

  return (
    <div className="min-h-full flex flex-col items-center justify-center py-6 px-4 sm:p-6 pb-40 sm:pb-16 select-none animate-in fade-in duration-300">
      <div className="w-full max-w-md bg-vasufy-surface border border-vasufy-border/80 rounded-3xl p-5 sm:p-8 shadow-2xl relative overflow-hidden">
        {/* Top Decorative Glow */}
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-48 h-1 bg-gradient-to-r from-emerald-500 via-cyan-500 to-indigo-600"></div>

        {/* Brand Header */}
        <div className="text-center mb-6 sm:mb-8">
          <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-gradient-to-br from-emerald-500 via-cyan-500 to-indigo-600 p-0.5 mx-auto mb-3 shadow-lg shadow-emerald-500/20">
            <div className="w-full h-full bg-vasufy-surface rounded-[14px] flex items-center justify-center">
              <img src="/logo.svg" alt="SONIQ" className="w-7 h-7 sm:w-8 sm:h-8" />
            </div>
          </div>
          <h1 className="font-display font-black text-xl sm:text-2xl text-white tracking-tight">
            Create Your Free Account
          </h1>
          <p className="text-xs text-vasufy-subdued mt-1">
            Join SONIQ to stream and build your music library
          </p>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-vasufy-subdued mb-1.5 uppercase tracking-wider">
              Profile Username
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-vasufy-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                placeholder="MusicFan2026"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full bg-vasufy-input text-white text-base pl-10 pr-4 py-3 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none focus:ring-1 focus:ring-vasufy-primary transition-all placeholder:text-vasufy-muted"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-vasufy-subdued mb-1.5 uppercase tracking-wider">
              Email Address
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-vasufy-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                placeholder="name@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full bg-vasufy-input text-white text-base pl-10 pr-4 py-3 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none focus:ring-1 focus:ring-vasufy-primary transition-all placeholder:text-vasufy-muted"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-vasufy-subdued mb-1.5 uppercase tracking-wider">
              Password
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-vasufy-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Create a password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full bg-vasufy-input text-white text-base pl-10 pr-12 py-3 rounded-xl border border-vasufy-border focus:border-vasufy-primary focus:outline-none focus:ring-1 focus:ring-vasufy-primary transition-all placeholder:text-vasufy-muted"
              />
              <button
                type="button"
                onClick={() => setShowPassword(p => !p)}
                title={showPassword ? "Hide password" : "Show password"}
                className="w-10 h-10 rounded-lg flex items-center justify-center absolute right-1 top-1/2 -translate-y-1/2 text-vasufy-muted hover:text-white"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="w-full bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-black font-bold text-sm py-3.5 min-h-[48px] rounded-xl shadow-play-btn active:scale-[0.99] transition-all flex items-center justify-center gap-2 mt-2"
          >
            <span>Create Account</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <p className="text-center text-xs text-vasufy-subdued mt-5">
          Already have an account?{' '}
          <Link to="/login" className="text-vasufy-primary font-bold hover:underline">
            Log in here
          </Link>
        </p>
      </div>
    </div>
  );
};
