import React, { useEffect, useState, useCallback } from 'react';
import { pcStorage, PcStorageStatus } from '../../services/pcStorage';
import { db } from '../../services/db';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  HardDrive,
  FolderSync,
  FileJson,
  ShieldCheck,
  RefreshCw,
  Download,
  Upload,
  Link2Off,
  AlertTriangle,
  CheckCircle2,
  DatabaseBackup,
} from 'lucide-react';

interface PcLocalStorageCardProps {
  onImportBackup: (json: string) => void;
  onSyncCompleted?: () => void;
}

export const PcLocalStorageCard: React.FC<PcLocalStorageCardProps> = ({
  onImportBackup,
  onSyncCompleted,
}) => {
  const { t } = useLanguage();
  const pcT = t.pcStorage;

  const [status, setStatus] = useState<PcStorageStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [banner, setBanner] = useState<{
    type: 'success' | 'warning' | 'error';
    message: string;
  } | null>(null);

  const refreshStatus = useCallback(async () => {
    const next = await pcStorage.getStatus();
    setStatus(next);
  }, []);

  useEffect(() => {
    void refreshStatus();
    const unsub = pcStorage.subscribe(() => {
      void refreshStatus();
    });
    return unsub;
  }, [refreshStatus]);

  const showNotice = (type: 'success' | 'warning' | 'error', message: string) => {
    setBanner({ type, message });
    window.setTimeout(() => {
      setBanner((prev) => (prev?.message === message ? null : prev));
    }, 6000);
  };

  const handleLinkFolder = async () => {
    setBusy(true);
    try {
      const json = db.exportBackupJSON();
      const res = await pcStorage.linkPcFolder(json);
      if (res.ok) {
        showNotice('success', `${pcT.folderLinkedSuccess} (${res.folderName})`);
        db.addSyncLog('SYNC_ALL', `Linked PC backup folder: ${res.folderName}`);
        onSyncCompleted?.();
      } else if (res.errorCode === 'iframe_blocked') {
        showNotice('warning', pcT.iframeBlockedMsg);
      } else if (res.errorCode === 'unsupported') {
        showNotice('warning', pcT.browserUnsupportedMsg);
      } else if (res.errorCode !== 'cancelled') {
        showNotice('error', res.message || pcT.linkFailedMsg);
      }
      await refreshStatus();
    } finally {
      setBusy(false);
    }
  };

  const handleLinkFile = async () => {
    setBusy(true);
    try {
      const json = db.exportBackupJSON();
      const res = await pcStorage.linkPcFile(json);
      if (res.ok) {
        showNotice('success', `${pcT.fileLinkedSuccess} (${res.fileName})`);
        db.addSyncLog('SYNC_ALL', `Linked PC backup file: ${res.fileName}`);
        onSyncCompleted?.();
      } else if (res.errorCode === 'iframe_blocked') {
        showNotice('warning', pcT.iframeBlockedMsg);
      } else if (res.errorCode === 'unsupported') {
        showNotice('warning', pcT.browserUnsupportedMsg);
      } else if (res.errorCode !== 'cancelled') {
        showNotice('error', res.message || pcT.linkFailedMsg);
      }
      await refreshStatus();
    } finally {
      setBusy(false);
    }
  };

  const handleSaveToPcNow = async () => {
    setBusy(true);
    try {
      const json = db.exportBackupJSON();
      await pcStorage.saveIdbMirror(json);

      if (status && status.mode !== 'none') {
        const ok = await pcStorage.writeToConnectedHandle(json, true);
        if (ok) {
          showNotice('success', pcT.savedToPcSuccess);
          db.addSyncLog('SYNC_ALL', 'Saved database snapshot directly to linked PC file/folder');
          onSyncCompleted?.();
          await refreshStatus();
          return;
        }
      }

      // Universal fallback download to PC Downloads folder
      pcStorage.downloadSnapshotToPc(json);
      showNotice('success', pcT.downloadedPcBackupSuccess);
      db.addSyncLog('SYNC_ALL', 'Saved master JSON backup file to PC Downloads');
      onSyncCompleted?.();
      await refreshStatus();
    } finally {
      setBusy(false);
    }
  };

  const handleRestoreFromLinkedPc = async () => {
    setBusy(true);
    try {
      const json = await pcStorage.readFromConnectedHandle();
      if (json) {
        onImportBackup(json);
        showNotice('success', pcT.restoredFromPcSuccess);
        onSyncCompleted?.();
      } else {
        showNotice('warning', pcT.noLinkedReadMsg);
      }
      await refreshStatus();
    } finally {
      setBusy(false);
    }
  };

  const handleRecoverFromMirror = async () => {
    setBusy(true);
    try {
      const mirror = await pcStorage.getIdbMirror();
      if (mirror?.json) {
        onImportBackup(mirror.json);
        showNotice('success', pcT.mirrorRestoredSuccess);
        onSyncCompleted?.();
      } else {
        showNotice('warning', pcT.noMirrorMsg);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAutoSync = async (checked: boolean) => {
    await pcStorage.saveMeta({ autoSyncEnabled: checked });
    await refreshStatus();
  };

  const handleToggleAutoDownload = async (checked: boolean) => {
    await pcStorage.saveMeta({ autoDownloadFallback: checked });
    await refreshStatus();
  };

  const handleDisconnect = async () => {
    await pcStorage.disconnectPcStorage();
    showNotice('success', pcT.disconnectedMsg);
    await refreshStatus();
  };

  const isConnected = status && status.mode !== 'none';
  const needsReconnect = isConnected && status.permissionState !== 'granted';

  return (
    <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
      <div className="flex items-start justify-between gap-2 pb-2 border-b border-slate-100">
        <div className="flex items-center space-x-2">
          <div className="w-8 h-8 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
            <HardDrive className="w-4 h-4" />
          </div>
          <div>
            <h3 className="font-bold text-slate-900 text-sm">{pcT.title}</h3>
            <p className="text-[11px] text-slate-500">{pcT.subtitle}</p>
          </div>
        </div>

        <span
          className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
            isConnected && !needsReconnect
              ? 'bg-emerald-100 text-emerald-800'
              : needsReconnect
              ? 'bg-amber-100 text-amber-800'
              : 'bg-slate-100 text-slate-600'
          }`}
        >
          {isConnected && !needsReconnect
            ? pcT.statusProtected
            : needsReconnect
            ? pcT.statusReconnect
            : pcT.statusMirrorOnly}
        </span>
      </div>

      {banner && (
        <div
          className={`p-3 rounded-xl border text-[11px] font-semibold flex items-start space-x-2 ${
            banner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : banner.type === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {banner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          )}
          <span>{banner.message}</span>
        </div>
      )}

      {/* Protection Layer Status Summary */}
      <div className="bg-slate-50 rounded-xl border border-slate-200 p-3 space-y-2 text-[11px]">
        <div className="flex items-center justify-between">
          <span className="text-slate-600 font-semibold flex items-center space-x-1.5">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
            <span>{pcT.idbMirrorLabel}</span>
          </span>
          <span className="font-bold text-emerald-700">
            {status?.hasIdbMirror ? pcT.active : pcT.initializing}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-slate-600 font-semibold">{pcT.linkedTargetLabel}</span>
          <span className="font-mono font-bold text-slate-900 truncate max-w-[160px]">
            {status?.linkedName || pcT.notLinked}
          </span>
        </div>

        {status?.lastPcSaveTime && (
          <div className="flex items-center justify-between text-[10px] text-slate-500">
            <span>{pcT.lastPcSaveLabel}</span>
            <span className="font-semibold text-slate-700">
              {new Date(status.lastPcSaveTime).toLocaleString()}
            </span>
          </div>
        )}
      </div>

      {/* Auto-Save Toggles */}
      <div className="space-y-2 text-xs">
        <label className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
          <div>
            <div className="font-bold text-slate-800">{pcT.autoSyncToggle}</div>
            <div className="text-[10px] text-slate-500">{pcT.autoSyncDesc}</div>
          </div>
          <input
            type="checkbox"
            checked={status?.autoSyncEnabled ?? true}
            onChange={(e) => void handleToggleAutoSync(e.target.checked)}
            className="w-4 h-4 accent-emerald-600"
          />
        </label>

        <label className="flex items-center justify-between p-2.5 bg-slate-50 rounded-xl border border-slate-200 cursor-pointer">
          <div>
            <div className="font-bold text-slate-800">{pcT.autoDownloadToggle}</div>
            <div className="text-[10px] text-slate-500">{pcT.autoDownloadDesc}</div>
          </div>
          <input
            type="checkbox"
            checked={status?.autoDownloadFallback ?? false}
            onChange={(e) => void handleToggleAutoDownload(e.target.checked)}
            className="w-4 h-4 accent-emerald-600"
          />
        </label>
      </div>

      {/* Primary PC Link Actions */}
      <div className="space-y-2 text-xs">
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLinkFolder()}
            className="py-2 px-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-xl transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
          >
            <FolderSync className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{pcT.linkFolderBtn}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleLinkFile()}
            className="py-2 px-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-white font-bold rounded-xl transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
          >
            <FileJson className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">{pcT.linkFileBtn}</span>
          </button>
        </div>

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleSaveToPcNow()}
          className="w-full py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-900 font-bold rounded-xl border border-emerald-200 transition-colors flex items-center justify-center space-x-2 cursor-pointer"
        >
          {needsReconnect ? (
            <RefreshCw className="w-3.5 h-3.5 text-emerald-700" />
          ) : (
            <Download className="w-3.5 h-3.5 text-emerald-700" />
          )}
          <span>{needsReconnect ? pcT.reconnectSaveBtn : pcT.saveNowBtn}</span>
        </button>

        {isConnected && (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRestoreFromLinkedPc()}
              className="py-2 px-2.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold rounded-xl border border-indigo-200 transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{pcT.loadLinkedBtn}</span>
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleDisconnect()}
              className="py-2 px-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl border border-slate-200 transition-colors flex items-center justify-center space-x-1.5 cursor-pointer"
            >
              <Link2Off className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{pcT.disconnectBtn}</span>
            </button>
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleRecoverFromMirror()}
          className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl border border-slate-200 transition-colors flex items-center justify-center space-x-2 cursor-pointer"
        >
          <DatabaseBackup className="w-3.5 h-3.5 text-indigo-700" />
          <span>{pcT.recoverMirrorBtn}</span>
        </button>
      </div>
    </div>
  );
};
