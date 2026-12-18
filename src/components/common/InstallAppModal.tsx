import React, { useState } from 'react';
import {
  X,
  Smartphone,
  Monitor,
  Download,
  Share,
  PlusSquare,
  Check,
  Copy,
  CheckCircle2,
  Globe,
  Apple,
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface InstallAppModalProps {
  onClose: () => void;
}

export const InstallAppModal: React.FC<InstallAppModalProps> = ({ onClose }) => {
  const { t } = useLanguage();
  const { isInstallable, isInstalled, isIOS, isAndroid, install } = usePWAInstall();
  const [copied, setCopied] = useState(false);
  const [activePlatform, setActivePlatform] = useState<'android' | 'pc' | 'ios'>(
    isIOS ? 'ios' : isAndroid ? 'android' : 'pc'
  );
  const currentUrl = window.location.origin;

  const handleCopyUrl = () => {
    void navigator.clipboard.writeText(currentUrl);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  const handleInstallClick = async () => {
    await install();
  };

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200">
        {/* Header */}
        <div className="bg-slate-900 text-white p-5 px-6 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 text-white flex items-center justify-center shadow-md">
              <Download className="w-5 h-5" />
            </div>
            <div>
              <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wider">
                {t.onlineAuth.installBadge}
              </span>
              <h2 className="text-base font-black text-white mt-0.5">
                {t.onlineAuth.installTitle}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs text-slate-800">
          {/* Online-only Banner */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5 flex items-start space-x-2.5">
            <Globe className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
            <p className="text-emerald-950 font-semibold leading-relaxed">
              {t.onlineAuth.installOnlineNote}
            </p>
          </div>

          {/* One-Click Native Install Button when browser supports beforeinstallprompt (PC & Android) */}
          {isInstalled ? (
            <div className="p-4 bg-emerald-100 border border-emerald-300 rounded-2xl flex items-center space-x-2.5 text-emerald-900 font-bold">
              <CheckCircle2 className="w-5 h-5 text-emerald-700 shrink-0" />
              <span>{t.onlineAuth.alreadyInstalled}</span>
            </div>
          ) : isInstallable ? (
            <button
              type="button"
              onClick={() => void handleInstallClick()}
              className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm rounded-2xl shadow-lg shadow-emerald-600/25 flex items-center justify-center space-x-2 cursor-pointer transition-all"
            >
              <Download className="w-4 h-4" />
              <span>{t.onlineAuth.installNowBtn}</span>
            </button>
          ) : null}

          {/* Platform Switcher Tabs */}
          <div className="grid grid-cols-3 gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 font-bold">
            <button
              type="button"
              onClick={() => setActivePlatform('pc')}
              className={`py-2 rounded-lg flex items-center justify-center space-x-1.5 cursor-pointer transition-colors ${
                activePlatform === 'pc'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Monitor className="w-3.5 h-3.5" />
              <span>{t.onlineAuth.platformPc}</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePlatform('android')}
              className={`py-2 rounded-lg flex items-center justify-center space-x-1.5 cursor-pointer transition-colors ${
                activePlatform === 'android'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5" />
              <span>{t.onlineAuth.platformAndroid}</span>
            </button>
            <button
              type="button"
              onClick={() => setActivePlatform('ios')}
              className={`py-2 rounded-lg flex items-center justify-center space-x-1.5 cursor-pointer transition-colors ${
                activePlatform === 'ios'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Apple className="w-3.5 h-3.5" />
              <span>iPhone</span>
            </button>
          </div>

          {/* Platform Specific Steps */}
          {activePlatform === 'pc' && (
            <div className="space-y-2">
              <div className="flex items-center space-x-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div className="w-7 h-7 rounded-xl bg-slate-900 text-white font-black flex items-center justify-center shrink-0">
                  1
                </div>
                <div>
                  <div className="font-extrabold text-slate-900">{t.onlineAuth.pcStep1Title}</div>
                  <div className="text-slate-500 text-[11px]">{t.onlineAuth.pcStep1Desc}</div>
                </div>
              </div>
              <div className="flex items-center space-x-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div className="w-7 h-7 rounded-xl bg-emerald-600 text-white font-black flex items-center justify-center shrink-0">
                  2
                </div>
                <div>
                  <div className="font-extrabold text-slate-900">{t.onlineAuth.pcStep2Title}</div>
                  <div className="text-slate-500 text-[11px]">{t.onlineAuth.pcStep2Desc}</div>
                </div>
              </div>
            </div>
          )}

          {activePlatform === 'android' && (
            <div className="space-y-2">
              <div className="flex items-center space-x-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div className="w-7 h-7 rounded-xl bg-slate-900 text-white font-black flex items-center justify-center shrink-0">
                  1
                </div>
                <div>
                  <div className="font-extrabold text-slate-900">{t.onlineAuth.androidStep1Title}</div>
                  <div className="text-slate-500 text-[11px]">{t.onlineAuth.androidStep1Desc}</div>
                </div>
              </div>
              <div className="flex items-center space-x-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div className="w-7 h-7 rounded-xl bg-emerald-600 text-white font-black flex items-center justify-center shrink-0">
                  2
                </div>
                <div>
                  <div className="font-extrabold text-slate-900">{t.onlineAuth.androidStep2Title}</div>
                  <div className="text-slate-500 text-[11px]">{t.onlineAuth.androidStep2Desc}</div>
                </div>
              </div>
            </div>
          )}

          {activePlatform === 'ios' && (
            <div className="space-y-2">
              <div className="flex items-center space-x-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div className="w-7 h-7 rounded-xl bg-slate-900 text-white font-black flex items-center justify-center shrink-0">
                  1
                </div>
                <div>
                  <div className="font-extrabold text-slate-900">{t.iosInstall.step1Title}</div>
                  <div className="text-slate-500 text-[11px]">{t.iosInstall.step1Desc}</div>
                </div>
              </div>
              <div className="flex items-center space-x-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div className="w-7 h-7 rounded-xl bg-blue-600 text-white font-black flex items-center justify-center shrink-0">
                  <Share className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-extrabold text-slate-900">{t.iosInstall.step2Title}</div>
                  <div className="text-slate-500 text-[11px]">{t.iosInstall.step2Desc}</div>
                </div>
              </div>
              <div className="flex items-center space-x-3 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                <div className="w-7 h-7 rounded-xl bg-emerald-600 text-white font-black flex items-center justify-center shrink-0">
                  <PlusSquare className="w-4 h-4" />
                </div>
                <div>
                  <div className="font-extrabold text-slate-900">{t.iosInstall.step3Title}</div>
                  <div className="text-slate-500 text-[11px]">{t.iosInstall.step3Desc}</div>
                </div>
              </div>
            </div>
          )}

          {/* Shareable App URL */}
          <div className="bg-slate-900 p-4 rounded-2xl text-white space-y-2">
            <div className="text-[11px] font-bold text-slate-300">
              {t.onlineAuth.appUrlLabel}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={currentUrl}
                className="w-full bg-slate-800 text-emerald-300 font-mono text-[11px] p-2.5 rounded-xl border border-slate-700 outline-none select-all truncate"
              />
              <button
                type="button"
                onClick={handleCopyUrl}
                className="px-3 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl transition-all flex items-center space-x-1 shrink-0 cursor-pointer text-xs"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? t.iosInstall.copied : t.iosInstall.copyLink}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="bg-slate-50 p-4 px-6 border-t border-slate-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-extrabold rounded-xl transition-all cursor-pointer text-xs"
          >
            {t.iosInstall.closeGuide}
          </button>
        </div>
      </div>
    </div>
  );
};
