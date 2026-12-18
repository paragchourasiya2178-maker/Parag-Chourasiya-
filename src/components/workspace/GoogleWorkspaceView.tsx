import React, { useState, useEffect, useCallback } from 'react';
import { User as FirebaseUser } from 'firebase/auth';
import { Invoice, Estimate, Customer, CompanySettings } from '../../types';
import { GoogleSignInButton } from '../common/GoogleSignInButton';
import { db } from '../../services/db';
import { getInvoicePdfBlob, getEstimatePdfBlob } from '../../services/pdfService';
import {
  DriveFileItem,
  GmailMessageSummary,
  GmailMessageDetail,
  WorkspaceAuthError,
  listDriveFiles,
  ensureErpDriveFolder,
  uploadFileToDrive,
  downloadDriveFileText,
  downloadDriveFileBlob,
  deleteDriveFile,
  listGmailMessages,
  getGmailMessageDetail,
  sendGmailMessage,
  trashGmailMessage,
} from '../../services/googleWorkspace';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  Cloud,
  HardDrive,
  Mail,
  Search,
  RefreshCw,
  Upload,
  Download,
  Trash2,
  ExternalLink,
  Send,
  FileText,
  FolderUp,
  RotateCcw,
  AlertTriangle,
  CheckCircle2,
  LogOut,
  Loader2,
  Inbox,
  Paperclip,
  X,
} from 'lucide-react';

interface GoogleWorkspaceViewProps {
  googleUser: FirebaseUser | null;
  accessToken: string | null;
  isCheckingAuth: boolean;
  authNotice: string | null;
  isSigningIn: boolean;
  onGoogleSignIn: () => void;
  onGoogleSignOut: () => void;
  invoices: Invoice[];
  estimates: Estimate[];
  customers: Customer[];
  settings: CompanySettings;
  onImportBackup: (jsonStr: string) => void;
}

type ConfirmActionState =
  | null
  | { type: 'DELETE_DRIVE_FILE'; file: DriveFileItem }
  | { type: 'RESTORE_DRIVE_BACKUP'; file: DriveFileItem }
  | {
      type: 'SEND_GMAIL';
      to: string;
      subject: string;
      body: string;
      attachmentDocKey: string;
      attachmentLabel: string;
    }
  | { type: 'TRASH_GMAIL'; message: GmailMessageSummary };

export const GoogleWorkspaceView: React.FC<GoogleWorkspaceViewProps> = ({
  googleUser,
  accessToken,
  isCheckingAuth,
  authNotice,
  isSigningIn,
  onGoogleSignIn,
  onGoogleSignOut,
  invoices,
  estimates,
  customers,
  settings,
  onImportBackup,
}) => {
  const { t } = useLanguage();
  const wt = t.workspace;

  const [activeServiceTab, setActiveServiceTab] = useState<'drive' | 'gmail'>('drive');

  // Drive State (real API data only, never fake seeded)
  const [driveFiles, setDriveFiles] = useState<DriveFileItem[]>([]);
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveSearch, setDriveSearch] = useState('');
  const [driveError, setDriveError] = useState<string | null>(null);
  const [selectedDocToUpload, setSelectedDocToUpload] = useState<string>(
    invoices[0] ? `invoice:${invoices[0].id}` : estimates[0] ? `estimate:${estimates[0].id}` : ''
  );

  // Gmail State (real API data only, never fake seeded)
  const [gmailMessages, setGmailMessages] = useState<GmailMessageSummary[]>([]);
  const [gmailLoading, setGmailLoading] = useState(false);
  const [gmailSearch, setGmailSearch] = useState('');
  const [gmailError, setGmailError] = useState<string | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<GmailMessageDetail | null>(null);
  const [loadingMessageDetail, setLoadingMessageDetail] = useState(false);

  // Gmail Compose Modal State
  const [showComposeModal, setShowComposeModal] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [composeAttachmentKey, setComposeAttachmentKey] = useState('');

  // Mandatory Confirmation Dialog & Feedback Banner State
  const [confirmAction, setConfirmAction] = useState<ConfirmActionState>(null);
  const [mutating, setMutating] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);

  const showStatus = useCallback((type: 'success' | 'error', message: string) => {
    setStatusBanner({ type, message });
    window.setTimeout(() => {
      setStatusBanner((prev) => (prev?.message === message ? null : prev));
    }, 5000);
  }, []);

  const fetchDrive = useCallback(
    async (query = '') => {
      if (!accessToken) return;
      setDriveLoading(true);
      setDriveError(null);
      try {
        const files = await listDriveFiles(accessToken, query, 30);
        setDriveFiles(files);
      } catch (err) {
        if (err instanceof WorkspaceAuthError) {
          setDriveError(wt.sessionExpired);
        } else {
          setDriveError((err as Error).message || wt.fetchError);
        }
      } finally {
        setDriveLoading(false);
      }
    },
    [accessToken, wt.sessionExpired, wt.fetchError]
  );

  const fetchGmail = useCallback(
    async (query = '') => {
      if (!accessToken) return;
      setGmailLoading(true);
      setGmailError(null);
      try {
        const msgs = await listGmailMessages(accessToken, query, 15);
        setGmailMessages(msgs);
      } catch (err) {
        if (err instanceof WorkspaceAuthError) {
          setGmailError(wt.sessionExpired);
        } else {
          setGmailError((err as Error).message || wt.fetchError);
        }
      } finally {
        setGmailLoading(false);
      }
    },
    [accessToken, wt.sessionExpired, wt.fetchError]
  );

  useEffect(() => {
    if (accessToken) {
      void fetchDrive(driveSearch);
      void fetchGmail(gmailSearch);
    } else {
      setDriveFiles([]);
      setGmailMessages([]);
      setSelectedMessage(null);
    }
    // Initial fetch when token becomes available
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const handleUploadBackupToDrive = async () => {
    if (!accessToken) return;
    setMutating(true);
    try {
      const folderId = await ensureErpDriveFolder(accessToken);
      const json = db.exportBackupJSON();
      const fileName = `MicroCrop_ERP_Backup_${new Date().toISOString().split('T')[0]}.json`;
      await uploadFileToDrive(accessToken, fileName, 'application/json', json, folderId);
      db.addSyncLog('SYNC_ALL', `Uploaded master ERP backup (${fileName}) to Google Drive`);
      showStatus('success', `${wt.backupUploaded} (${fileName})`);
      await fetchDrive(driveSearch);
    } catch (err) {
      showStatus('error', (err as Error).message);
    } finally {
      setMutating(false);
    }
  };

  const handleUploadSelectedPdfToDrive = async () => {
    if (!accessToken || !selectedDocToUpload) return;
    setMutating(true);
    try {
      const folderId = await ensureErpDriveFolder(accessToken);
      const [kind, id] = selectedDocToUpload.split(':');
      if (kind === 'invoice') {
        const inv = invoices.find((i) => i.id === id);
        if (!inv) return;
        const blob = await getInvoicePdfBlob(inv, settings);
        const safeName = `${inv.invoiceNumber.replace(/[/\\?%*:|"<>]/g, '_')}_GST_Invoice.pdf`;
        await uploadFileToDrive(accessToken, safeName, 'application/pdf', blob, folderId);
        showStatus('success', `${wt.pdfUploaded} (${safeName})`);
      } else {
        const est = estimates.find((e) => e.id === id);
        if (!est) return;
        const blob = await getEstimatePdfBlob(est, settings);
        const safeName = `${est.estimateNumber.replace(/[/\\?%*:|"<>]/g, '_')}_Estimate.pdf`;
        await uploadFileToDrive(accessToken, safeName, 'application/pdf', blob, folderId);
        showStatus('success', `${wt.pdfUploaded} (${safeName})`);
      }
      await fetchDrive(driveSearch);
    } catch (err) {
      showStatus('error', (err as Error).message);
    } finally {
      setMutating(false);
    }
  };

  const handleLocalFileUploadToDrive = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !accessToken) return;
    setMutating(true);
    try {
      const folderId = await ensureErpDriveFolder(accessToken);
      await uploadFileToDrive(
        accessToken,
        file.name,
        file.type || 'application/octet-stream',
        file,
        folderId
      );
      showStatus('success', `${wt.fileUploaded} (${file.name})`);
      await fetchDrive(driveSearch);
    } catch (err) {
      showStatus('error', (err as Error).message);
    } finally {
      setMutating(false);
    }
  };

  const handleDownloadDriveFile = async (file: DriveFileItem) => {
    if (!accessToken) return;
    setMutating(true);
    try {
      const blob = await downloadDriveFileBlob(accessToken, file.id);
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = file.name;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.setTimeout(() => URL.revokeObjectURL(url), 2500);
    } catch (err) {
      showStatus('error', (err as Error).message);
    } finally {
      setMutating(false);
    }
  };

  const handleOpenGmailMessage = async (msg: GmailMessageSummary) => {
    if (!accessToken) return;
    setLoadingMessageDetail(true);
    try {
      const detail = await getGmailMessageDetail(accessToken, msg.id);
      setSelectedMessage(detail);
    } catch (err) {
      showStatus('error', (err as Error).message);
    } finally {
      setLoadingMessageDetail(false);
    }
  };

  const getAttachmentLabel = (docKey: string): string => {
    if (!docKey) return '';
    const [kind, id] = docKey.split(':');
    if (kind === 'invoice') {
      const inv = invoices.find((i) => i.id === id);
      return inv ? `${inv.invoiceNumber}_GST_Invoice.pdf` : '';
    }
    const est = estimates.find((e) => e.id === id);
    return est ? `${est.estimateNumber}_Estimate.pdf` : '';
  };

  const handleRequestSendGmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTo.trim() || !composeSubject.trim()) return;
    setConfirmAction({
      type: 'SEND_GMAIL',
      to: composeTo.trim(),
      subject: composeSubject.trim(),
      body: composeBody,
      attachmentDocKey: composeAttachmentKey,
      attachmentLabel: getAttachmentLabel(composeAttachmentKey),
    });
  };

  const executeConfirmedAction = async () => {
    if (!confirmAction || !accessToken) return;
    setMutating(true);
    try {
      if (confirmAction.type === 'DELETE_DRIVE_FILE') {
        await deleteDriveFile(accessToken, confirmAction.file.id);
        showStatus('success', `${wt.driveDeleted} (${confirmAction.file.name})`);
        setConfirmAction(null);
        await fetchDrive(driveSearch);
      } else if (confirmAction.type === 'RESTORE_DRIVE_BACKUP') {
        const jsonText = await downloadDriveFileText(accessToken, confirmAction.file.id);
        onImportBackup(jsonText);
        showStatus('success', `${wt.driveRestored} (${confirmAction.file.name})`);
        setConfirmAction(null);
      } else if (confirmAction.type === 'SEND_GMAIL') {
        let attachment: { filename: string; mimeType: string; blob: Blob } | undefined;
        if (confirmAction.attachmentDocKey) {
          const [kind, id] = confirmAction.attachmentDocKey.split(':');
          if (kind === 'invoice') {
            const inv = invoices.find((i) => i.id === id);
            if (inv) {
              attachment = {
                filename: `${inv.invoiceNumber.replace(/[/\\?%*:|"<>]/g, '_')}_GST_Invoice.pdf`,
                mimeType: 'application/pdf',
                blob: await getInvoicePdfBlob(inv, settings),
              };
            }
          } else {
            const est = estimates.find((e) => e.id === id);
            if (est) {
              attachment = {
                filename: `${est.estimateNumber.replace(/[/\\?%*:|"<>]/g, '_')}_Estimate.pdf`,
                mimeType: 'application/pdf',
                blob: await getEstimatePdfBlob(est, settings),
              };
            }
          }
        }

        await sendGmailMessage(accessToken, {
          to: confirmAction.to,
          subject: confirmAction.subject,
          body: confirmAction.body,
          attachment,
        });
        db.addSyncLog('SYNC_ALL', `Sent Gmail to ${confirmAction.to}: ${confirmAction.subject}`);
        showStatus('success', `${wt.emailSentSuccess} (${confirmAction.to})`);
        setConfirmAction(null);
        setShowComposeModal(false);
        setComposeTo('');
        setComposeSubject('');
        setComposeBody('');
        setComposeAttachmentKey('');
        await fetchGmail(gmailSearch);
      } else if (confirmAction.type === 'TRASH_GMAIL') {
        await trashGmailMessage(accessToken, confirmAction.message.id);
        showStatus('success', wt.emailTrashedSuccess);
        if (selectedMessage?.id === confirmAction.message.id) {
          setSelectedMessage(null);
        }
        setConfirmAction(null);
        await fetchGmail(gmailSearch);
      }
    } catch (err) {
      showStatus('error', (err as Error).message);
    } finally {
      setMutating(false);
    }
  };

  // Auth loading state
  if (isCheckingAuth) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-12 flex flex-col items-center justify-center space-y-3 shadow-sm">
        <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
        <p className="text-xs font-bold text-slate-600">{wt.checkingSession}</p>
      </div>
    );
  }

  // Signed-out Gate (strictly no fake/mocked Workspace data)
  if (!accessToken || !googleUser) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="bg-slate-900 text-white p-6 sm:p-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800">
          <div>
            <div className="flex items-center space-x-2 text-emerald-400 text-xs font-bold uppercase tracking-wider mb-1">
              <Cloud className="w-4 h-4" />
              <span>{wt.moduleTag}</span>
            </div>
            <h2 className="text-xl font-black">{wt.connectTitle}</h2>
            <p className="text-xs text-slate-300 mt-1">{wt.connectSubtitle}</p>
          </div>
        </div>

        <div className="p-6 sm:p-8 space-y-6">
          {authNotice && (
            <div className="p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs font-semibold text-amber-900 flex items-start space-x-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <span>{authNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center space-x-2 text-emerald-800 font-bold text-sm">
                <HardDrive className="w-4 h-4" />
                <span>{wt.driveCardTitle}</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{wt.driveCardDesc}</p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center space-x-2 text-blue-800 font-bold text-sm">
                <Mail className="w-4 h-4" />
                <span>{wt.gmailCardTitle}</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">{wt.gmailCardDesc}</p>
            </div>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-slate-100">
            <p className="text-[11px] text-slate-500">{wt.permissionNote}</p>
            <GoogleSignInButton
              onClick={onGoogleSignIn}
              disabled={isSigningIn}
              label={isSigningIn ? wt.connecting : wt.signInBtn}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center space-x-2 text-emerald-700 text-xs font-bold uppercase tracking-wider mb-1">
            <Cloud className="w-4 h-4" />
            <span>{wt.moduleTag}</span>
          </div>
          <h2 className="text-xl font-black text-slate-900">{wt.title}</h2>
          <p className="text-xs text-slate-500">
            {wt.connectedAs}{' '}
            <span className="font-bold text-slate-800">
              {googleUser.email || googleUser.displayName}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex bg-slate-100 p-1 rounded-xl border border-slate-200 text-xs font-bold">
            <button
              type="button"
              onClick={() => setActiveServiceTab('drive')}
              className={`px-3.5 py-1.5 rounded-lg flex items-center space-x-1.5 cursor-pointer transition-colors ${
                activeServiceTab === 'drive'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>{wt.tabDrive}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveServiceTab('gmail')}
              className={`px-3.5 py-1.5 rounded-lg flex items-center space-x-1.5 cursor-pointer transition-colors ${
                activeServiceTab === 'gmail'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Mail className="w-3.5 h-3.5" />
              <span>{wt.tabGmail}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={onGoogleSignOut}
            className="px-3 py-2 bg-red-50 hover:bg-red-100 text-red-700 font-bold text-xs rounded-xl border border-red-200 flex items-center space-x-1.5 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>{wt.disconnectGoogle}</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center space-x-2 ${
            statusBanner.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {statusBanner.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{statusBanner.message}</span>
        </div>
      )}

      {activeServiceTab === 'drive' ? (
        <div className="space-y-4">
          {/* Drive Actions Bar */}
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-3 items-center text-xs">
            <div className="lg:col-span-4 flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={driveSearch}
                  onChange={(e) => setDriveSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void fetchDrive(driveSearch);
                  }}
                  placeholder={wt.searchDrivePlaceholder}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500"
                />
              </div>
              <button
                type="button"
                onClick={() => void fetchDrive(driveSearch)}
                className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl border border-slate-200 cursor-pointer"
                title={wt.refresh}
              >
                <RefreshCw className={`w-4 h-4 ${driveLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <div className="lg:col-span-5 flex items-center gap-2">
              <select
                value={selectedDocToUpload}
                onChange={(e) => setSelectedDocToUpload(e.target.value)}
                className="flex-1 p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800"
              >
                {invoices.map((inv) => (
                  <option key={inv.id} value={`invoice:${inv.id}`}>
                    {inv.invoiceNumber} — {inv.customerFirmName}
                  </option>
                ))}
                {estimates.map((est) => (
                  <option key={est.id} value={`estimate:${est.id}`}>
                    {est.estimateNumber} — {est.customerFirmName}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={mutating || !selectedDocToUpload}
                onClick={() => void handleUploadSelectedPdfToDrive()}
                className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-bold rounded-xl flex items-center space-x-1.5 shrink-0 cursor-pointer"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{wt.savePdfToDrive}</span>
              </button>
            </div>

            <div className="lg:col-span-3 flex items-center justify-end gap-2">
              <button
                type="button"
                disabled={mutating}
                onClick={() => void handleUploadBackupToDrive()}
                className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold rounded-xl flex items-center space-x-1.5 cursor-pointer"
              >
                <FolderUp className="w-3.5 h-3.5" />
                <span>{wt.backupDbToDrive}</span>
              </button>

              <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl border border-slate-200 flex items-center space-x-1.5 cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>{wt.uploadFile}</span>
                <input
                  type="file"
                  onChange={(e) => void handleLocalFileUploadToDrive(e)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          {driveError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between text-xs text-red-900">
              <span className="font-semibold">{driveError}</span>
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="px-3 py-1.5 bg-red-600 text-white font-bold rounded-lg cursor-pointer"
              >
                {wt.reconnectBtn}
              </button>
            </div>
          )}

          {/* Drive Files Table */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            {driveLoading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4].map((row) => (
                  <div
                    key={row}
                    className="h-10 bg-slate-100 rounded-xl animate-pulse"
                  />
                ))}
              </div>
            ) : driveFiles.length === 0 ? (
              <div className="p-10 text-center space-y-2 text-slate-500 text-xs">
                <HardDrive className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="font-bold text-slate-700">{wt.noDriveFiles}</p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider">
                      <th className="p-3">{wt.thFileName}</th>
                      <th className="p-3">{wt.thType}</th>
                      <th className="p-3">{wt.thModified}</th>
                      <th className="p-3 text-center">{wt.thActions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {driveFiles.map((file) => {
                      const isJson =
                        file.name.toLowerCase().endsWith('.json') ||
                        file.mimeType === 'application/json';
                      const isFolder =
                        file.mimeType === 'application/vnd.google-apps.folder';
                      return (
                        <tr key={file.id} className="hover:bg-slate-50">
                          <td className="p-3 font-bold text-slate-900">{file.name}</td>
                          <td className="p-3 text-slate-500 font-mono text-[11px]">
                            {isFolder
                              ? 'Folder'
                              : file.mimeType.split('/').pop() || file.mimeType}
                          </td>
                          <td className="p-3 text-slate-500">
                            {file.modifiedTime
                              ? new Date(file.modifiedTime).toLocaleString()
                              : '-'}
                          </td>
                          <td className="p-3">
                            <div className="flex items-center justify-center gap-1.5 flex-wrap">
                              {file.webViewLink && (
                                <a
                                  href={file.webViewLink}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg inline-flex items-center space-x-1"
                                >
                                  <ExternalLink className="w-3 h-3" />
                                  <span>{wt.open}</span>
                                </a>
                              )}

                              {!isFolder && (
                                <button
                                  type="button"
                                  disabled={mutating}
                                  onClick={() => void handleDownloadDriveFile(file)}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg inline-flex items-center space-x-1 cursor-pointer"
                                >
                                  <Download className="w-3 h-3" />
                                  <span>{wt.download}</span>
                                </button>
                              )}

                              {isJson && (
                                <button
                                  type="button"
                                  disabled={mutating}
                                  onClick={() =>
                                    setConfirmAction({
                                      type: 'RESTORE_DRIVE_BACKUP',
                                      file,
                                    })
                                  }
                                  className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 font-bold rounded-lg inline-flex items-center space-x-1 cursor-pointer"
                                >
                                  <RotateCcw className="w-3 h-3" />
                                  <span>{wt.restoreDb}</span>
                                </button>
                              )}

                              <button
                                type="button"
                                disabled={mutating}
                                onClick={() =>
                                  setConfirmAction({ type: 'DELETE_DRIVE_FILE', file })
                                }
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                                title={wt.delete}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* GMAIL VIEW */
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={gmailSearch}
                  onChange={(e) => setGmailSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void fetchGmail(gmailSearch);
                  }}
                  placeholder={wt.searchGmailPlaceholder}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-blue-500"
                />
              </div>
              <button
                type="button"
                onClick={() => void fetchGmail(gmailSearch)}
                className="p-2 bg-slate-100 hover:bg-slate-200 rounded-xl border border-slate-200 cursor-pointer"
                title={wt.refresh}
              >
                <RefreshCw className={`w-4 h-4 ${gmailLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setShowComposeModal(true)}
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow-sm flex items-center space-x-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{wt.composeEmail}</span>
            </button>
          </div>

          {gmailError && (
            <div className="p-4 bg-red-50 border border-red-200 rounded-xl flex items-center justify-between text-xs text-red-900">
              <span className="font-semibold">{gmailError}</span>
              <button
                type="button"
                onClick={onGoogleSignIn}
                className="px-3 py-1.5 bg-red-600 text-white font-bold rounded-lg cursor-pointer"
              >
                {wt.reconnectBtn}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Message List */}
            <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              {gmailLoading ? (
                <div className="p-4 space-y-2.5">
                  {[1, 2, 3, 4, 5].map((i) => (
                    <div
                      key={i}
                      className="h-16 bg-slate-100 rounded-xl animate-pulse"
                    />
                  ))}
                </div>
              ) : gmailMessages.length === 0 ? (
                <div className="p-10 text-center space-y-2 text-slate-500 text-xs">
                  <Inbox className="w-10 h-10 text-slate-300 mx-auto" />
                  <p className="font-bold text-slate-700">{wt.noEmails}</p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100 max-h-[540px] overflow-y-auto">
                  {gmailMessages.map((msg) => (
                    <div
                      key={msg.id}
                      onClick={() => void handleOpenGmailMessage(msg)}
                      className={`p-3.5 cursor-pointer transition-colors hover:bg-slate-50 ${
                        selectedMessage?.id === msg.id ? 'bg-blue-50/70' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="font-bold text-xs text-slate-900 truncate">
                          {msg.from}
                        </span>
                        <span className="text-[10px] text-slate-400 shrink-0">
                          {msg.date ? new Date(msg.date).toLocaleDateString() : ''}
                        </span>
                      </div>
                      <div className="text-xs font-semibold text-slate-800 truncate mt-0.5">
                        {msg.subject}
                      </div>
                      <div className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">
                        {msg.snippet}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Selected Email Reader */}
            <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 shadow-sm p-5 min-h-[360px]">
              {loadingMessageDetail ? (
                <div className="h-full flex items-center justify-center py-16">
                  <Loader2 className="w-7 h-7 text-blue-600 animate-spin" />
                </div>
              ) : selectedMessage ? (
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-3 pb-3 border-b border-slate-200">
                    <div>
                      <h3 className="text-base font-black text-slate-900">
                        {selectedMessage.subject}
                      </h3>
                      <p className="text-xs text-slate-600 mt-1">
                        <span className="font-bold">{wt.fromLabel}</span>{' '}
                        {selectedMessage.from}
                      </p>
                      <p className="text-[11px] text-slate-400">{selectedMessage.date}</p>
                    </div>

                    <div className="flex items-center space-x-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const emailMatch = selectedMessage.from.match(/<([^>]+)>/);
                          setComposeTo(emailMatch ? emailMatch[1] : selectedMessage.from);
                          setComposeSubject(
                            selectedMessage.subject.startsWith('Re:')
                              ? selectedMessage.subject
                              : `Re: ${selectedMessage.subject}`
                          );
                          setComposeBody('');
                          setShowComposeModal(true);
                        }}
                        className="px-3 py-1.5 bg-blue-50 hover:bg-blue-100 text-blue-800 font-bold text-xs rounded-xl border border-blue-200 cursor-pointer"
                      >
                        {wt.reply}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmAction({ type: 'TRASH_GMAIL', message: selectedMessage })
                        }
                        className="p-2 text-red-600 hover:bg-red-50 rounded-xl border border-red-200 cursor-pointer"
                        title={wt.moveToTrash}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed max-h-[380px] overflow-y-auto bg-slate-50 p-4 rounded-xl border border-slate-200">
                    {selectedMessage.bodyText || selectedMessage.snippet}
                  </div>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center py-16 text-slate-400 text-xs space-y-2">
                  <Mail className="w-10 h-10 text-slate-300" />
                  <p className="font-semibold">{wt.selectEmailHint}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Compose Gmail Modal */}
      {showComposeModal && (
        <div className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-slate-200 overflow-hidden">
            <div className="bg-slate-900 text-white p-4 px-5 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <Mail className="w-4 h-4 text-blue-400" />
                <h3 className="font-bold text-sm">{wt.composeModalTitle}</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowComposeModal(false)}
                className="p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleRequestSendGmail} className="p-5 space-y-3.5 text-xs">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="font-bold text-slate-700">{wt.toLabel}</label>
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) setComposeTo(e.target.value);
                    }}
                    className="text-[11px] bg-slate-100 border border-slate-200 rounded-lg px-2 py-0.5 font-semibold text-slate-700"
                  >
                    <option value="">{wt.pickCustomerEmail}</option>
                    {customers
                      .filter((c) => c.email)
                      .map((c) => (
                        <option key={c.id} value={c.email}>
                          {c.firmName} ({c.email})
                        </option>
                      ))}
                  </select>
                </div>
                <input
                  type="email"
                  required
                  value={composeTo}
                  onChange={(e) => setComposeTo(e.target.value)}
                  placeholder="dealer@example.com"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-medium"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {wt.subjectLabel}
                </label>
                <input
                  type="text"
                  required
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder={wt.subjectPlaceholder}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1 flex items-center space-x-1">
                  <Paperclip className="w-3.5 h-3.5 text-slate-500" />
                  <span>{wt.attachPdfLabel}</span>
                </label>
                <select
                  value={composeAttachmentKey}
                  onChange={(e) => setComposeAttachmentKey(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                >
                  <option value="">{wt.noAttachment}</option>
                  {invoices.map((inv) => (
                    <option key={inv.id} value={`invoice:${inv.id}`}>
                      GST Invoice: {inv.invoiceNumber} — {inv.customerFirmName}
                    </option>
                  ))}
                  {estimates.map((est) => (
                    <option key={est.id} value={`estimate:${est.id}`}>
                      Estimate: {est.estimateNumber} — {est.customerFirmName}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {wt.messageBodyLabel}
                </label>
                <textarea
                  rows={5}
                  required
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  placeholder={wt.messageBodyPlaceholder}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowComposeModal(false)}
                  className="px-4 py-2 text-slate-600 font-bold cursor-pointer"
                >
                  {wt.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow flex items-center space-x-1.5 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{wt.reviewSendBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mandatory Confirmation Dialog for ALL Mutating / Destructive Workspace Operations */}
      {confirmAction && (
        <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-slate-900 text-base">
                  {wt.confirmTitle}
                </h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  {confirmAction.type === 'DELETE_DRIVE_FILE' &&
                    `${wt.confirmDeleteDrive} "${confirmAction.file.name}"?`}
                  {confirmAction.type === 'RESTORE_DRIVE_BACKUP' &&
                    `${wt.confirmRestoreDrive} "${confirmAction.file.name}"?`}
                  {confirmAction.type === 'TRASH_GMAIL' &&
                    `${wt.confirmTrashEmail} "${confirmAction.message.subject}"?`}
                  {confirmAction.type === 'SEND_GMAIL' &&
                    `${wt.confirmSendEmailPrefix} ${confirmAction.to} — "${confirmAction.subject}"${
                      confirmAction.attachmentLabel
                        ? ` (${wt.attachmentPrefix} ${confirmAction.attachmentLabel})`
                        : ''
                    }?`}
                </p>
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100 text-xs">
              <button
                type="button"
                disabled={mutating}
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl cursor-pointer"
              >
                {wt.cancel}
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={() => void executeConfirmedAction()}
                className={`px-4 py-2 text-white font-bold rounded-xl flex items-center space-x-1.5 cursor-pointer ${
                  confirmAction.type === 'DELETE_DRIVE_FILE' ||
                  confirmAction.type === 'TRASH_GMAIL'
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-emerald-600 hover:bg-emerald-700'
                }`}
              >
                {mutating && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>{wt.confirmProceed}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
