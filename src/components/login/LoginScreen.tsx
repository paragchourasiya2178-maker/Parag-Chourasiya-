import React, { useState } from 'react';
import { User, UserRole, CompanySettings } from '../../types';
import { CompanyLogo } from '../common/CompanyLogo';
import { useLanguage } from '../../i18n/LanguageContext';
import { Lock, Mail, CheckSquare, Square, ArrowRight, HelpCircle } from 'lucide-react';

interface LoginScreenProps {
  users: User[];
  onLogin: (user: User) => void;
  settings?: CompanySettings;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({ users, onLogin, settings }) => {
  const { language, setLanguage, t } = useLanguage();
  const l = t.login;
  const [email, setEmail] = useState('admin@microcrop.com');
  const [password, setPassword] = useState('••••••••');
  const [rememberMe, setRememberMe] = useState(true);
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSent, setForgotSent] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const matched = users.find(u => u.email.toLowerCase() === email.trim().toLowerCase());
    if (matched) {
      onLogin(matched);
    } else {
      // Default to first user if typed email not found
      if (users.length > 0) {
        onLogin(users[0]);
      } else {
        setErrorMsg(l.invalidError);
      }
    }
  };

  const handleQuickRoleSelect = (role: UserRole) => {
    const matchedUser = users.find(u => u.role === role);
    if (matchedUser) {
      setEmail(matchedUser.email);
      onLogin(matchedUser);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 flex items-center justify-center p-4">
      
      {/* Background Subtle Leaf Accent Overlay */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-emerald-500/10 via-transparent to-transparent pointer-events-none" />

      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-100 z-10">
        
        {/* Header */}
        <div className="bg-slate-900 text-white p-8 text-center relative border-b border-emerald-900/50">
          <div className="absolute top-3 right-3 flex items-center bg-slate-800 border border-slate-700 rounded-lg p-0.5 text-[11px] font-bold">
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2 py-0.5 rounded-md cursor-pointer ${
                language === 'en' ? 'bg-emerald-500 text-slate-950 font-black' : 'text-slate-300'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hi')}
              className={`px-2 py-0.5 rounded-md cursor-pointer ${
                language === 'hi' ? 'bg-emerald-500 text-slate-950 font-black' : 'text-slate-300'
              }`}
            >
              हिंदी
            </button>
          </div>

          <div className="mx-auto w-20 h-20 rounded-2xl bg-white p-2 shadow-lg flex items-center justify-center mb-3 border border-emerald-400/30">
            <CompanyLogo
              logoUrl={settings?.logoUrl}
              companyName={settings?.companyName || 'MICRO CROP SCIENCE'}
              className="w-full h-full flex items-center justify-center overflow-hidden"
              imgClassName="w-full h-full object-contain"
            />
          </div>

          <h1 className="text-xl font-black tracking-tight text-white uppercase">
            {settings?.companyName || 'MICRO CROP SCIENCE'}
          </h1>
          <p className="text-xs font-semibold text-emerald-400 mt-1 tracking-wide">
            {l.subtitle}
          </p>
        </div>

        {/* Login Form Body */}
        <div className="p-8 space-y-5">
          {errorMsg && (
            <div className="p-3 text-xs bg-red-50 text-red-700 border border-red-200 rounded-lg">
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                {l.email}
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  placeholder={l.emailPlaceholder}
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all font-medium"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                {l.password}
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  placeholder={l.passwordPlaceholder}
                  className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all font-medium"
                />
              </div>
            </div>

            {/* Remember Me & Forgot Password Row */}
            <div className="flex items-center justify-between text-xs pt-1">
              <button
                type="button"
                onClick={() => setRememberMe(!rememberMe)}
                className="flex items-center space-x-2 text-slate-600 hover:text-slate-900 font-medium"
              >
                {rememberMe ? (
                  <CheckSquare className="w-4 h-4 text-emerald-600 fill-emerald-100" />
                ) : (
                  <Square className="w-4 h-4 text-slate-400" />
                )}
                <span>{l.rememberMe}</span>
              </button>

              <button
                type="button"
                onClick={() => setShowForgotModal(true)}
                className="text-emerald-700 hover:text-emerald-800 font-bold hover:underline"
              >
                {l.forgotPassword}
              </button>
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center space-x-2 cursor-pointer mt-2"
            >
              <span>{l.loginBtn}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick RBAC Role Launcher for Evaluation */}
          <div className="pt-4 border-t border-slate-100">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 text-center">
              {l.quickLauncher}
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-xs">
              <button
                onClick={() => handleQuickRoleSelect('ADMIN')}
                className="px-2 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-semibold rounded-lg border border-emerald-200 text-left transition-colors"
              >
                🔑 {l.adminOwner}
              </button>
              <button
                onClick={() => handleQuickRoleSelect('SALES_MANAGER')}
                className="px-2 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 font-semibold rounded-lg border border-blue-200 text-left transition-colors"
              >
                📊 {l.salesManager}
              </button>
              <button
                onClick={() => handleQuickRoleSelect('STOREKEEPER')}
                className="px-2 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 font-semibold rounded-lg border border-amber-200 text-left transition-colors"
              >
                📦 {l.storekeeper}
              </button>
              <button
                onClick={() => handleQuickRoleSelect('BILLING_STAFF')}
                className="px-2 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-semibold rounded-lg border border-indigo-200 text-left transition-colors"
              >
                🧾 {l.billingStaff}
              </button>
            </div>
          </div>

        </div>

        <div className="bg-slate-50 p-3 text-center border-t border-slate-100 text-[11px] text-slate-500 font-medium">
          {l.footer}
        </div>

      </div>

      {/* Forgot Password Modal */}
      {showForgotModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center space-x-2 text-emerald-700">
              <HelpCircle className="w-6 h-6" />
              <h3 className="font-bold text-base text-slate-900">{l.passwordRecovery}</h3>
            </div>

            {forgotSent ? (
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 space-y-1">
                <div className="font-bold">{l.resetSentTitle}</div>
                <p>{l.resetSentBodyPrefix} <b>{forgotEmail}</b>. {l.resetSentBodySuffix}</p>
              </div>
            ) : (
              <>
                <p className="text-xs text-slate-600">
                  {l.resetPrompt}
                </p>
                <input
                  type="email"
                  value={forgotEmail}
                  onChange={(e) => setForgotEmail(e.target.value)}
                  placeholder="admin@microcrop.com"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-xl outline-none focus:border-emerald-500"
                />
              </>
            )}

            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => {
                  setShowForgotModal(false);
                  setForgotSent(false);
                }}
                className="px-3 py-1.5 text-xs text-slate-600 hover:bg-slate-100 rounded-lg font-semibold"
              >
                {l.close}
              </button>
              {!forgotSent && (
                <button
                  onClick={() => setForgotSent(true)}
                  className="px-4 py-1.5 text-xs bg-emerald-600 text-white rounded-lg font-bold hover:bg-emerald-700"
                >
                  {l.sendLink}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
