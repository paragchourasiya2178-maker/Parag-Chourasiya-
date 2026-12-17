import React, { useState } from 'react';
import { 
  X, 
  Smartphone, 
  Share, 
  PlusSquare, 
  Check, 
  Copy, 
  Sparkles, 
  Info,
  Apple
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface IosInstallModalProps {
  onClose: () => void;
}

export const IosInstallModal: React.FC<IosInstallModalProps> = ({ onClose }) => {
  const { t } = useLanguage();
  const [copied, setCopied] = useState(false);
  const currentUrl = window.location.href;

  const handleCopyUrl = () => {
    navigator.clipboard.writeText(currentUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-50 flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-white rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl border border-slate-200">
        
        {/* Modal Header */}
        <div className="bg-slate-900 text-white p-5 px-6 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 text-white flex items-center justify-center shadow-md">
              <Smartphone className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wider">
                  {t.iosInstall.badge}
                </span>
              </div>
              <h2 className="text-base font-black text-white mt-0.5">
                {t.iosInstall.title}
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Content */}
        <div className="p-6 space-y-5 text-slate-800 text-xs">
          
          {/* Note regarding iOS APK vs PWA */}
          <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-start space-x-3">
            <Info className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h4 className="font-extrabold text-emerald-950 text-xs">
                {t.iosInstall.infoTitle}
              </h4>
              <p className="text-slate-600 leading-relaxed">
                {t.iosInstall.infoDesc}
              </p>
            </div>
          </div>

          {/* iPhone Installation Steps */}
          <div className="space-y-3">
            <h3 className="font-extrabold text-xs flex items-center space-x-1.5 uppercase tracking-wide text-slate-500">
              <Apple className="w-4 h-4 text-slate-800" />
              <span>{t.iosInstall.stepsHeader}</span>
            </h3>

            <div className="space-y-2.5">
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
          </div>

          {/* Copy URL Section for iPhone */}
          <div className="bg-slate-900 p-4 rounded-2xl text-white space-y-2">
            <div className="text-[11px] font-bold text-slate-300">
              {t.iosInstall.linkLabel}
            </div>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={currentUrl}
                className="w-full bg-slate-800 text-emerald-300 font-mono text-[11px] p-2.5 rounded-xl border border-slate-700 outline-none select-all truncate"
              />
              <button
                onClick={handleCopyUrl}
                className="px-3 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl transition-all flex items-center space-x-1 shrink-0 cursor-pointer text-xs"
              >
                {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? t.iosInstall.copied : t.iosInstall.copyLink}</span>
              </button>
            </div>
          </div>

          {/* Advantages */}
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2.5 bg-slate-100 rounded-xl flex items-center space-x-2 text-slate-700 font-bold">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{t.iosInstall.adv1}</span>
            </div>
            <div className="p-2.5 bg-slate-100 rounded-xl flex items-center space-x-2 text-slate-700 font-bold">
              <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{t.iosInstall.adv2}</span>
            </div>
          </div>

        </div>

        {/* Modal Footer */}
        <div className="bg-slate-50 p-4 px-6 border-t border-slate-200 flex justify-end">
          <button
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
