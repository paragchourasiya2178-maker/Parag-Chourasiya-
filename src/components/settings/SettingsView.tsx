import React, { useEffect, useState } from 'react';
import { CompanySettings, SyncLog } from '../../types';
import { CompanyLogo } from '../common/CompanyLogo';
import { DEFAULT_COMPANY_LOGO } from '../../data/initialData';
import { 
  Settings, 
  Building2, 
  Save, 
  RefreshCw, 
  Database, 
  Download, 
  Upload, 
  RotateCcw, 
  CheckCircle2,
  Image as ImageIcon,
  AlertTriangle
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { PcLocalStorageCard } from './PcLocalStorageCard';

interface SettingsViewProps {
  settings: CompanySettings;
  onSaveSettings: (s: CompanySettings) => void;
  syncLogs: SyncLog[];
  onManualSync: () => void;
  onExportBackup: () => void;
  onImportBackup: (json: string) => void;
  onResetDemo: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  settings,
  onSaveSettings,
  syncLogs,
  onManualSync,
  onExportBackup,
  onImportBackup,
  onResetDemo
}) => {
  const { t } = useLanguage();
  const [formData, setFormData] = useState<CompanySettings>({ ...settings });
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [confirmResetOpen, setConfirmResetOpen] = useState(false);

  useEffect(() => {
    setFormData({ ...settings });
  }, [settings]);

  const showNotice = (type: 'success' | 'error', text: string) => {
    setStatusNotice({ type, text });
    window.setTimeout(() => {
      setStatusNotice((prev) => (prev?.text === text ? null : prev));
    }, 4000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveSettings(formData);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        onImportBackup(content);
        showNotice('success', t.settings.restoreSuccess);
      }
    };
    reader.readAsText(file);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showNotice('error', t.settings.logoTooLarge);
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        const updated = { ...formData, logoUrl: dataUrl };
        setFormData(updated);
        onSaveSettings(updated);
        setSaveSuccess(true);
        setTimeout(() => setSaveSuccess(false), 2000);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleResetDefaultLogo = () => {
    const updated = { ...formData, logoUrl: DEFAULT_COMPANY_LOGO };
    setFormData(updated);
    onSaveSettings(updated);
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 2000);
  };

  return (
    <div className="space-y-6">
      
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-2 text-slate-700 text-xs font-bold uppercase tracking-wider mb-1">
            <Settings className="w-4 h-4" />
            <span>{t.settings.moduleTag}</span>
          </div>
          <h2 className="text-xl font-black text-slate-900">
            {t.settings.title}
          </h2>
          <p className="text-xs text-slate-500">
            {t.settings.subtitle}
          </p>
        </div>

        {statusNotice && (
          <div
            className={`px-3.5 py-2 rounded-xl border text-xs font-bold flex items-center space-x-2 ${
              statusNotice.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            {statusNotice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span>{statusNotice.text}</span>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Company Settings Form (2 Cols) */}
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
              <Building2 className="w-5 h-5 text-emerald-600" />
              <span>{t.settings.companyInfoTitle}</span>
            </h3>

            {saveSuccess && (
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center space-x-1">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>{t.settings.settingsSaved}</span>
              </span>
            )}
          </div>

          {/* Company Brand Logo Management */}
          <div className="p-4 bg-slate-50 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center space-x-4">
              <CompanyLogo
                logoUrl={formData.logoUrl}
                companyName={formData.companyName}
                className="w-16 h-16 rounded-2xl bg-white p-1.5 border border-slate-200 shadow-sm flex items-center justify-center overflow-hidden shrink-0"
                imgClassName="w-full h-full object-contain"
              />
              <div>
                <h4 className="text-xs font-extrabold text-slate-900 flex items-center space-x-1.5">
                  <ImageIcon className="w-3.5 h-3.5 text-emerald-700" />
                  <span>{t.settings.brandLogoTitle}</span>
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {t.settings.brandLogoDesc}
                </p>
              </div>
            </div>

            <div className="flex items-center space-x-2 shrink-0 text-xs">
              <label className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer transition-colors flex items-center space-x-1.5">
                <Upload className="w-3.5 h-3.5" />
                <span>{t.settings.uploadLogo}</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>

              {formData.logoUrl !== DEFAULT_COMPANY_LOGO && (
                <button
                  type="button"
                  onClick={handleResetDefaultLogo}
                  className="px-3 py-2 bg-white hover:bg-slate-100 text-slate-700 font-bold rounded-xl border border-slate-200 transition-colors cursor-pointer"
                >
                  {t.settings.resetOfficial}
                </button>
              )}
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.settings.companyName}</label>
                <input
                  type="text"
                  required
                  value={formData.companyName}
                  onChange={(e) => setFormData({ ...formData, companyName: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-slate-900 text-sm"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.settings.tagline}</label>
                <input
                  type="text"
                  value={formData.tagline}
                  onChange={(e) => setFormData({ ...formData, tagline: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.settings.companyGstin}</label>
                <input
                  type="text"
                  required
                  value={formData.gstin}
                  onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-emerald-800"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.settings.invoicePrefix}</label>
                <input
                  type="text"
                  value={formData.invoicePrefix}
                  onChange={(e) => setFormData({ ...formData, invoicePrefix: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.settings.phoneNumbers}</label>
                <input
                  type="text"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.settings.email}</label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div>
              <label className="block font-bold text-slate-700 mb-1">{t.settings.address}</label>
              <input
                type="text"
                value={formData.address}
                onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.settings.district}</label>
                <input
                  type="text"
                  value={formData.district}
                  onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.settings.state}</label>
                <input
                  type="text"
                  value={formData.state}
                  onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                />
              </div>
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.settings.pincode}</label>
                <input
                  type="text"
                  value={formData.pincode}
                  onChange={(e) => setFormData({ ...formData, pincode: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100">
              <span className="font-bold text-slate-900 block mb-2">{t.settings.bankUpiTitle}</span>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-600 mb-1">{t.settings.bankName}</label>
                  <input
                    type="text"
                    value={formData.bankName}
                    onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">{t.settings.accountNumber}</label>
                  <input
                    type="text"
                    value={formData.accountNumber}
                    onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 mt-2">
                <div>
                  <label className="block text-slate-600 mb-1">{t.settings.ifscCode}</label>
                  <input
                    type="text"
                    value={formData.ifscCode}
                    onChange={(e) => setFormData({ ...formData, ifscCode: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
                <div>
                  <label className="block text-slate-600 mb-1">{t.settings.upiId}</label>
                  <input
                    type="text"
                    value={formData.upiId}
                    onChange={(e) => setFormData({ ...formData, upiId: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-emerald-800"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-3">
              <button
                type="submit"
                className="px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md flex items-center space-x-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                <span>{t.settings.saveCompanyProfile}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Sync & Backup Management (1 Col) */}
        <div className="space-y-6">

          {/* Direct PC Local Storage & Loss Prevention */}
          <PcLocalStorageCard
            onImportBackup={onImportBackup}
            onSyncCompleted={onManualSync}
          />
          
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            <div className="flex items-center space-x-2 font-bold text-slate-900 text-sm pb-2 border-b border-slate-100">
              <Database className="w-4 h-4 text-emerald-600" />
              <span>{t.settings.offlineSyncTitle}</span>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2 text-xs">
              <div className="flex items-center justify-between font-bold text-slate-800">
                <span>{t.settings.manualSyncTitle}</span>
                <button
                  onClick={onManualSync}
                  className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg transition-colors flex items-center space-x-1 cursor-pointer"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{t.settings.syncNow}</span>
                </button>
              </div>
              <p className="text-[11px] text-slate-500">
                {t.settings.manualSyncDesc}
              </p>
            </div>

            <div className="space-y-2 text-xs">
              <span className="font-bold text-slate-700 block">{t.settings.backupRestore}</span>

              <button
                onClick={onExportBackup}
                className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl border border-slate-200 transition-colors flex items-center justify-center space-x-2 cursor-pointer"
              >
                <Download className="w-4 h-4 text-emerald-700" />
                <span>{t.settings.exportJson}</span>
              </button>

              <label className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl border border-slate-200 transition-colors flex items-center justify-center space-x-2 cursor-pointer">
                <Upload className="w-4 h-4 text-indigo-700" />
                <span>{t.settings.restoreJson}</span>
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              {confirmResetOpen ? (
                <div className="p-3 bg-red-50 border border-red-200 rounded-xl space-y-2 mt-3">
                  <p className="text-[11px] font-semibold text-red-900">{t.settings.resetConfirm}</p>
                  <div className="flex items-center justify-end space-x-2">
                    <button
                      type="button"
                      onClick={() => setConfirmResetOpen(false)}
                      className="px-3 py-1 bg-white text-slate-700 font-bold rounded-lg border border-slate-200 cursor-pointer"
                    >
                      {t.estimate.cancel}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onResetDemo();
                        setConfirmResetOpen(false);
                      }}
                      className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg cursor-pointer"
                    >
                      {t.settings.resetFactory}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmResetOpen(true)}
                  className="w-full py-2 bg-red-50 hover:bg-red-100 text-red-800 font-bold rounded-xl border border-red-200 transition-colors flex items-center justify-center space-x-2 cursor-pointer mt-3"
                >
                  <RotateCcw className="w-4 h-4 text-red-600" />
                  <span>{t.settings.resetFactory}</span>
                </button>
              )}
            </div>
          </div>

          {/* Sync Activity Logs */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-3">
            <span className="font-bold text-slate-900 text-xs block pb-2 border-b border-slate-100">
              {t.settings.recentSyncLog}
            </span>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1 text-[11px]">
              {syncLogs.slice(0, 10).map((log) => (
                <div key={log.id} className="p-2 bg-slate-50 rounded-lg border border-slate-200">
                  <div className="flex justify-between font-bold text-slate-800">
                    <span className="text-emerald-800">{log.action}</span>
                    <span className="text-slate-400 text-[9px]">{new Date(log.timestamp).toLocaleTimeString()}</span>
                  </div>
                  <div className="text-slate-600 text-[10px] mt-0.5">{log.details}</div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

    </div>
  );
};
