import React, { useState } from 'react';
import { CompanySettings } from '../../types';
import { CompanyLogo } from '../common/CompanyLogo';
import { GoogleSignInButton } from '../common/GoogleSignInButton';
import { InstallAppModal } from '../common/InstallAppModal';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  Lock,
  Mail,
  UserCheck,
  ArrowRight,
  Eye,
  EyeOff,
  ShieldCheck,
  Wifi,
  Download,
  MonitorSmartphone,
} from 'lucide-react';

interface LoginScreenProps {
  onStaffLogin: (loginId: string, password: string) => Promise<void>;
  onAdminEmailLogin: (emailHint: string) => Promise<void>;
  isGoogleSigningIn?: boolean;
  authError?: string | null;
  settings?: CompanySettings;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  onStaffLogin,
  onAdminEmailLogin,
  isGoogleSigningIn = false,
  authError = null,
  settings,
}) => {
  const { language, setLanguage, t } = useLanguage();
  const l = t.login;
  const oa = t.onlineAuth;
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const [loginTab, setLoginTab] = useState<'staff' | 'admin'>('staff');
  const [loginId, setLoginId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [adminEmail, setAdminEmail] = useState('realparag20@gmail.com');
  const [localError, setLocalError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);

  const displayError = localError || authError;

  const handleStaffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!loginId.trim() || !password) {
      setLocalError(oa.enterIdPassword);
      return;
    }
    setIsSubmitting(true);
    try {
      await onStaffLogin(loginId.trim(), password);
    } catch (err) {
      setLocalError((err as Error).message || l.invalidError);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError('');
    if (!adminEmail.trim() || !adminEmail.includes('@')) {
      setLocalError(oa.enterValidAdminEmail);
      return;
    }
    await onAdminEmailLogin(adminEmail.trim());
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_right,_var(--tw-gradient-stops))] from-emerald-500/10 via-transparent to-transparent pointer-events-none" />

      <div className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-slate-100 z-10">
        {/* Header */}
        <div className="bg-slate-900 text-white p-7 text-center relative border-b border-emerald-900/50">
          <div className="absolute top-3 left-3 flex items-center space-x-1.5 bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 px-2.5 py-1 rounded-lg text-[10px] font-bold">
            <Wifi className="w-3 h-3" />
            <span>{oa.onlineRequiredShort}</span>
          </div>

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

          <div className="mx-auto w-20 h-20 rounded-2xl bg-white p-2 shadow-lg flex items-center justify-center mb-3 mt-4 border border-emerald-400/30">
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

        {/* Auth Mode Switcher: Staff (Login ID + Password) vs Admin (Email) */}
        <div className="p-6 sm:p-7 space-y-5">
          <div className="grid grid-cols-2 gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => {
                setLoginTab('staff');
                setLocalError('');
              }}
              className={`py-2.5 rounded-lg flex items-center justify-center space-x-1.5 cursor-pointer transition-all ${
                loginTab === 'staff'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5" />
              <span>{oa.staffTab}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setLoginTab('admin');
                setLocalError('');
              }}
              className={`py-2.5 rounded-lg flex items-center justify-center space-x-1.5 cursor-pointer transition-all ${
                loginTab === 'admin'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>{oa.adminTab}</span>
            </button>
          </div>

          {displayError && (
            <div className="p-3 text-xs font-semibold bg-red-50 text-red-700 border border-red-200 rounded-xl">
              {displayError}
            </div>
          )}

          {loginTab === 'staff' ? (
            <form onSubmit={handleStaffSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {oa.loginIdLabel}
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={loginId}
                    onChange={(e) => setLoginId(e.target.value)}
                    required
                    autoComplete="username"
                    placeholder={oa.loginIdPlaceholder}
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all font-semibold uppercase"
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
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                    placeholder={l.passwordPlaceholder}
                    className="w-full pl-9 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all font-medium"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold text-sm rounded-xl shadow-lg shadow-emerald-600/30 transition-all flex items-center justify-center space-x-2 cursor-pointer"
              >
                <span>{isSubmitting ? oa.verifying : l.loginBtn}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <p className="text-[11px] text-slate-500 text-center leading-relaxed">
                {oa.staffHelpNote}
              </p>
            </form>
          ) : (
            <form onSubmit={handleAdminSubmit} className="space-y-4">
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-900 font-medium leading-relaxed">
                {oa.adminEmailNotice}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                  {oa.adminEmailLabel}
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="email"
                    value={adminEmail}
                    onChange={(e) => setAdminEmail(e.target.value)}
                    required
                    placeholder="realparag20@gmail.com"
                    className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:border-emerald-500 focus:ring-2 focus:ring-emerald-200 outline-none transition-all font-semibold"
                  />
                </div>
              </div>

              <GoogleSignInButton
                onClick={() => void onAdminEmailLogin(adminEmail.trim())}
                disabled={isGoogleSigningIn}
                label={isGoogleSigningIn ? t.workspace.connecting : oa.adminEmailSignInBtn}
                className="w-full"
              />
            </form>
          )}

          {/* Install for PC & Android Action */}
          {!isInstalled && (
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center space-x-2 text-[11px] text-slate-600 font-semibold">
                <MonitorSmartphone className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{oa.installPcAndroidPrompt}</span>
              </div>
              {isInstallable ? (
                <button
                  type="button"
                  onClick={() => void install()}
                  className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-lg flex items-center space-x-1 shrink-0 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{oa.installBtnShort}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowInstallModal(true)}
                  className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-lg border border-slate-200 shrink-0 cursor-pointer"
                >
                  {oa.installGuideBtn}
                </button>
              )}
            </div>
          )}
        </div>

        <div className="bg-slate-50 p-3 text-center border-t border-slate-100 text-[11px] text-slate-500 font-medium">
          {oa.loginFooterOnline}
        </div>
      </div>

      {showInstallModal && (
        <InstallAppModal onClose={() => setShowInstallModal(false)} />
      )}
    </div>
  );
};
