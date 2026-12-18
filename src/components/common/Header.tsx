import React, { useState } from 'react';
import { User, UserRole, CompanySettings } from '../../types';
import { InstallAppModal } from './InstallAppModal';
import { CompanyLogo } from './CompanyLogo';
import { useLanguage } from '../../i18n/LanguageContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import {
  Wifi,
  WifiOff,
  RefreshCw,
  LogOut,
  ChevronDown,
  ShieldCheck,
  MonitorSmartphone,
  Languages,
} from 'lucide-react';

interface HeaderProps {
  currentUser: User;
  isOnline: boolean;
  onManualSync: () => void;
  onLogout: () => void;
  toggleSidebar: () => void;
  settings?: CompanySettings;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  isOnline,
  onManualSync,
  onLogout,
  toggleSidebar,
  settings,
}) => {
  const { language, setLanguage, t, translateRole } = useLanguage();
  const { isInstalled } = usePWAInstall();
  const [showUserDropdown, setShowUserDropdown] = useState(false);
  const [showInstallModal, setShowInstallModal] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSyncClick = () => {
    setIsSyncing(true);
    onManualSync();
    window.setTimeout(() => setIsSyncing(false), 800);
  };

  const getRoleBadgeColor = (role: UserRole) => {
    switch (role) {
      case 'ADMIN':
        return 'bg-emerald-100 text-emerald-800 border-emerald-300';
      case 'SALES_MANAGER':
        return 'bg-blue-100 text-blue-800 border-blue-300';
      case 'STOREKEEPER':
        return 'bg-amber-100 text-amber-800 border-amber-300';
      case 'BILLING_STAFF':
        return 'bg-indigo-100 text-indigo-800 border-indigo-300';
      case 'ACCOUNTANT':
        return 'bg-purple-100 text-purple-800 border-purple-300';
      default:
        return 'bg-slate-100 text-slate-800 border-slate-300';
    }
  };

  return (
    <header className="sticky top-0 z-30 bg-slate-900 text-white border-b border-slate-800 shadow-md px-4 py-2.5">
      <div className="flex items-center justify-between max-w-7xl mx-auto">
        {/* Left: Brand Logo & Title */}
        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={toggleSidebar}
            className="p-1.5 rounded-lg hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
            title={t.header.toggleMenu}
          >
            <span className="text-xl font-bold leading-none">☰</span>
          </button>

          <div className="flex items-center space-x-2.5">
            <CompanyLogo
              logoUrl={settings?.logoUrl}
              companyName={settings?.companyName || 'MICRO CROP SCIENCE'}
              className="w-10 h-10 rounded-xl bg-white p-1 shadow-inner flex items-center justify-center overflow-hidden shrink-0 border border-emerald-400/30"
              imgClassName="w-full h-full object-contain"
            />
            <div>
              <h1 className="text-base font-extrabold tracking-tight text-white leading-tight">
                {settings?.companyName || 'MICRO CROP SCIENCE'}
              </h1>
              <p className="text-xs text-slate-400 font-medium hidden sm:block">
                {t.brandSubtitle}
              </p>
            </div>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex items-center space-x-2 sm:space-x-3">
          {/* English / Hindi Language Toggle */}
          <div
            className="flex items-center bg-slate-800 border border-slate-700 rounded-lg p-0.5 text-[11px] font-bold"
            title={t.languageLabel}
          >
            <Languages className="w-3.5 h-3.5 text-emerald-400 mx-1.5 hidden sm:block" />
            <button
              type="button"
              onClick={() => setLanguage('en')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                language === 'en'
                  ? 'bg-emerald-500 text-slate-950 font-black'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              EN
            </button>
            <button
              type="button"
              onClick={() => setLanguage('hi')}
              className={`px-2 py-1 rounded-md transition-colors cursor-pointer ${
                language === 'hi'
                  ? 'bg-emerald-500 text-slate-950 font-black'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              हिंदी
            </button>
          </div>

          {/* Install on PC / Android / iPhone Button */}
          {!isInstalled && (
            <button
              type="button"
              onClick={() => setShowInstallModal(true)}
              className="flex items-center space-x-1.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs px-2.5 sm:px-3 py-1.5 rounded-lg shadow-md transition-all cursor-pointer"
              title={t.onlineAuth.installHeaderTitle}
            >
              <MonitorSmartphone className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.onlineAuth.installHeaderBtn}</span>
              <span className="sm:hidden">{t.header.installShort}</span>
            </button>
          )}

          {/* Online Cloud Sync Badge */}
          <div className="flex items-center space-x-2 bg-slate-800/80 px-3 py-1.5 rounded-lg border border-slate-700/60 text-xs">
            <div className="flex items-center space-x-1.5">
              {isOnline ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                  <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  <span className="text-emerald-300 font-medium hidden md:inline">
                    {t.header.online}
                  </span>
                </>
              ) : (
                <>
                  <span className="w-2 h-2 rounded-full bg-red-400" />
                  <WifiOff className="w-3.5 h-3.5 text-red-400" />
                  <span className="text-red-300 font-medium hidden md:inline">
                    {t.onlineAuth.offlineShort}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={handleSyncClick}
              disabled={isSyncing}
              className={`p-1 hover:bg-slate-700 text-slate-300 hover:text-white rounded transition-all cursor-pointer ${
                isSyncing ? 'animate-spin text-emerald-400' : ''
              }`}
              title={t.header.syncTooltip}
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Authenticated User Menu (No role switching without credentials) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowUserDropdown(!showUserDropdown)}
              className="flex items-center space-x-2 bg-slate-800 hover:bg-slate-750 px-3 py-1.5 rounded-lg border border-slate-700 transition-colors cursor-pointer"
            >
              <div className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center font-bold text-xs">
                {currentUser.name.charAt(0)}
              </div>
              <div className="text-left hidden md:block">
                <div className="text-xs font-semibold text-white leading-tight">
                  {currentUser.name}
                </div>
                <span
                  className={`inline-block text-[9px] font-bold px-1.5 py-0.2 rounded border ${getRoleBadgeColor(
                    currentUser.role
                  )}`}
                >
                  {translateRole(currentUser.role)}
                </span>
              </div>
              <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
            </button>

            {showUserDropdown && (
              <div className="absolute right-0 mt-2 w-60 bg-slate-900 border border-slate-700 rounded-xl shadow-2xl py-2 z-50 text-xs">
                <div className="px-3 py-2 border-b border-slate-800 space-y-0.5">
                  <div className="flex items-center justify-between text-slate-400 font-semibold uppercase text-[10px]">
                    <span>{t.onlineAuth.signedInSession}</span>
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  </div>
                  <div className="font-bold text-white truncate">{currentUser.name}</div>
                  <div className="text-[11px] text-emerald-300 font-mono truncate">
                    {currentUser.role === 'ADMIN'
                      ? currentUser.email
                      : `ID: ${currentUser.loginId}`}
                  </div>
                </div>

                <div className="pt-1 mt-1 px-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowUserDropdown(false);
                      onLogout();
                    }}
                    className="w-full flex items-center space-x-2 px-2 py-2 rounded-lg hover:bg-red-500/20 text-red-400 hover:text-red-300 transition-colors text-xs font-bold cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>{t.header.logOut}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {showInstallModal && (
        <InstallAppModal onClose={() => setShowInstallModal(false)} />
      )}
    </header>
  );
};
