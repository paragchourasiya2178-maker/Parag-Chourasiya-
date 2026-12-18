import React from 'react';
import { WifiOff, RefreshCw, ShieldAlert, Globe } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface OnlineOnlyGateProps {
  isChecking: boolean;
  onRetry: () => void;
}

export const OnlineOnlyGate: React.FC<OnlineOnlyGateProps> = ({ isChecking, onRetry }) => {
  const { t } = useLanguage();

  return (
    <div className="fixed inset-0 z-[100] bg-slate-950/95 backdrop-blur-md flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden text-center">
        <div className="bg-slate-900 text-white p-7 border-b border-slate-800">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-red-500/20 border border-red-500/40 text-red-400 flex items-center justify-center mb-4">
            <WifiOff className="w-8 h-8" />
          </div>
          <div className="inline-flex items-center space-x-1.5 px-2.5 py-0.5 rounded bg-red-500/20 text-red-300 text-[10px] font-black uppercase tracking-wider mb-2">
            <ShieldAlert className="w-3 h-3" />
            <span>{t.onlineAuth.onlineOnlyBadge}</span>
          </div>
          <h2 className="text-xl font-black text-white">{t.onlineAuth.offlineBlockedTitle}</h2>
        </div>

        <div className="p-6 space-y-5 text-xs text-slate-600">
          <p className="leading-relaxed font-medium">{t.onlineAuth.offlineBlockedDesc}</p>

          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 flex items-center space-x-3 text-left">
            <Globe className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="text-[11px] font-semibold text-slate-700">
              {t.onlineAuth.offlineBlockedHint}
            </span>
          </div>

          <button
            type="button"
            disabled={isChecking}
            onClick={onRetry}
            className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-black text-sm rounded-xl shadow-lg flex items-center justify-center space-x-2 cursor-pointer transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${isChecking ? 'animate-spin' : ''}`} />
            <span>{isChecking ? t.onlineAuth.checkingConnection : t.onlineAuth.retryConnection}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
