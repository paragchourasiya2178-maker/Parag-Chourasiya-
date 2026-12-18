import React, { useState, useEffect, useRef } from 'react';
import { Invoice, Estimate, CompanySettings } from '../../types';
import { CompanyLogo } from '../common/CompanyLogo';
import {
  getInvoicePdfDataUrl,
  getEstimatePdfDataUrl,
  downloadInvoicePdf,
  downloadEstimatePdf,
  shareInvoicePdfWhatsApp,
  shareInvoicePdfEmail,
  getInvoicePdfBlob,
  getEstimatePdfBlob,
} from '../../services/pdfService';
import { getAccessToken, googleSignIn } from '../../services/googleAuth';
import { ensureErpDriveFolder, uploadFileToDrive, sendGmailMessage } from '../../services/googleWorkspace';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  X,
  Download,
  Printer,
  MessageSquare,
  Mail,
  FileText,
  Eye,
  ExternalLink,
  Sparkles,
  Loader2,
  AlertCircle,
  FileCheck2,
  HardDrive,
  Send,
  AlertTriangle,
} from 'lucide-react';

interface PdfPreviewModalProps {
  document: Invoice | Estimate;
  type: 'invoice' | 'estimate';
  settings: CompanySettings;
  onClose: () => void;
}

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  document: docData,
  type,
  settings,
  onClose,
}) => {
  const { t, translateStatus, translatePaymentMode } = useLanguage();
  const pm = t.pdfModal;
  const p = t.invoicePrint;

  const [pdfBlobUrl, setPdfBlobUrl] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [pdfError, setPdfError] = useState<string>('');
  const [viewMode, setViewMode] = useState<'document' | 'pdf'>('document');
  const [copiedMessage, setCopiedMessage] = useState<string>('');
  const [workspaceBusy, setWorkspaceBusy] = useState<boolean>(false);
  const [showGmailSendModal, setShowGmailSendModal] = useState<boolean>(false);
  const [gmailTo, setGmailTo] = useState<string>('');
  const [gmailSubject, setGmailSubject] = useState<string>('');
  const [gmailBody, setGmailBody] = useState<string>('');
  const objectRef = useRef<HTMLIFrameElement>(null);

  const isInvoice = type === 'invoice';
  const invoiceDoc = isInvoice ? (docData as Invoice) : null;
  const estimateDoc = !isInvoice ? (docData as Estimate) : null;

  const docNumber = isInvoice
    ? invoiceDoc!.invoiceNumber
    : estimateDoc!.estimateNumber;

  const docTitle = isInvoice ? pm.gstTaxInvoice : pm.proformaEstimate;

  useEffect(() => {
    let active = true;
    let createdUrl = '';
    setIsLoading(true);
    setPdfError('');

    (async () => {
      try {
        const url = isInvoice
          ? await getInvoicePdfDataUrl(docData as Invoice, settings)
          : await getEstimatePdfDataUrl(docData as Estimate, settings);
        createdUrl = url;
        if (active) {
          setPdfBlobUrl(url);
        } else if (url.startsWith('blob:')) {
          URL.revokeObjectURL(url);
        }
      } catch (err) {
        console.error('Error generating PDF preview:', err);
        if (active) {
          setPdfError(pm.unableToRender);
        }
      } finally {
        if (active) setIsLoading(false);
      }
    })();

    return () => {
      active = false;
      if (createdUrl && createdUrl.startsWith('blob:')) {
        URL.revokeObjectURL(createdUrl);
      }
    };
  }, [docData, isInvoice, settings, pm.unableToRender]);

  const showToast = (msg: string) => {
    setCopiedMessage(msg);
    window.setTimeout(() => setCopiedMessage(''), 3000);
  };

  const handleDownload = async () => {
    if (isInvoice) {
      await downloadInvoicePdf(docData as Invoice, settings);
    } else {
      await downloadEstimatePdf(docData as Estimate, settings);
    }
    showToast(pm.toastDownloaded);
  };

  const handleWhatsAppShare = async () => {
    if (isInvoice) {
      await shareInvoicePdfWhatsApp(docData as Invoice, settings);
    } else {
      await downloadEstimatePdf(docData as Estimate, settings);
      const total = Number(docData.grandTotal || 0).toLocaleString('en-IN');
      const text =
        `*MICRO CROP SCIENCE - Estimate / Quotation #${docNumber}*\n` +
        `*Customer:* ${docData.customerFirmName} (${docData.customerName})\n` +
        `*Estimated Total:* INR ${total}\n` +
        `*Valid Until:* ${estimateDoc?.validUntil || '-'}\n\n` +
        `PDF estimate file has been downloaded to your device.`;
      window.open(
        `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`,
        '_blank',
        'noopener,noreferrer'
      );
    }
    showToast(pm.toastWhatsapp);
  };

  const handleEmailShare = async () => {
    if (isInvoice) {
      await shareInvoicePdfEmail(docData as Invoice, settings);
    } else {
      await downloadEstimatePdf(docData as Estimate, settings);
      const subject = `Estimate / Quotation #${docNumber} - ${settings.companyName}`;
      const total = Number(docData.grandTotal || 0).toLocaleString('en-IN');
      const body =
        `Dear ${docData.customerName} (${docData.customerFirmName}),\n\n` +
        `Please find attached Estimate / Proforma Quotation #${docNumber}.\n` +
        `Estimated Grand Total: INR ${total}\n` +
        `Valid Until: ${estimateDoc?.validUntil || '-'}\n\n` +
        `Note: The PDF estimate has been downloaded to your device. Please attach it to this email.\n\n` +
        `Regards,\n${settings.companyName}`;
      window.open(
        `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
      );
    }
    showToast(pm.toastEmail);
  };

  const handlePrint = () => {
    if (viewMode === 'pdf' && objectRef.current?.contentWindow) {
      try {
        objectRef.current.contentWindow.print();
        return;
      } catch {
        // Fallback to window.print in document view
      }
    }
    if (viewMode === 'pdf') {
      setViewMode('document');
      window.setTimeout(() => window.print(), 150);
    } else {
      window.print();
    }
  };

  const ensureWorkspaceToken = async (): Promise<string | null> => {
    const existing = await getAccessToken();
    if (existing) return existing;
    try {
      const res = await googleSignIn();
      return res?.accessToken || null;
    } catch {
      showToast(t.workspace.signInCancelled);
      return null;
    }
  };

  const handleSaveToDrive = async () => {
    setWorkspaceBusy(true);
    try {
      const token = await ensureWorkspaceToken();
      if (!token) return;
      const folderId = await ensureErpDriveFolder(token);
      const pdfBlob = isInvoice
        ? await getInvoicePdfBlob(docData as Invoice, settings)
        : await getEstimatePdfBlob(docData as Estimate, settings);
      const safeFilename = `${docNumber.replace(/[/\\?%*:|"<>]/g, '_')}_${
        isInvoice ? 'GST_Invoice' : 'Estimate'
      }.pdf`;
      await uploadFileToDrive(token, safeFilename, 'application/pdf', pdfBlob, folderId);
      showToast(`${t.workspace.pdfUploaded} (${safeFilename})`);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setWorkspaceBusy(false);
    }
  };

  const handleOpenGmailSend = async () => {
    const token = await ensureWorkspaceToken();
    if (!token) return;
    setGmailSubject(`${docTitle} #${docNumber} - ${settings.companyName}`);
    setGmailBody(
      `Dear ${docData.customerName} (${docData.customerFirmName}),\n\n` +
        `Please find attached ${docTitle} #${docNumber}.\n` +
        `Total Amount: INR ${Number(docData.grandTotal || 0).toLocaleString('en-IN')}\n\n` +
        `Regards,\n${settings.companyName}`
    );
    setShowGmailSendModal(true);
  };

  const handleConfirmGmailSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gmailTo.trim()) return;
    setWorkspaceBusy(true);
    try {
      const token = await ensureWorkspaceToken();
      if (!token) return;
      const pdfBlob = isInvoice
        ? await getInvoicePdfBlob(docData as Invoice, settings)
        : await getEstimatePdfBlob(docData as Estimate, settings);
      const safeFilename = `${docNumber.replace(/[/\\?%*:|"<>]/g, '_')}_${
        isInvoice ? 'GST_Invoice' : 'Estimate'
      }.pdf`;
      await sendGmailMessage(token, {
        to: gmailTo.trim(),
        subject: gmailSubject.trim(),
        body: gmailBody,
        attachment: {
          filename: safeFilename,
          mimeType: 'application/pdf',
          blob: pdfBlob,
        },
      });
      setShowGmailSendModal(false);
      showToast(`${t.workspace.emailSentSuccess} (${gmailTo.trim()})`);
    } catch (err) {
      showToast((err as Error).message);
    } finally {
      setWorkspaceBusy(false);
    }
  };

  const items = Array.isArray(docData.items) ? docData.items : [];
  const subtotal = Number(docData.subtotal || 0);
  const discount = Number(docData.discount || 0);
  const cgst = Number(docData.cgst || 0);
  const sgst = Number(docData.sgst || 0);
  const igst = Number(docData.igst || 0);
  const grandTotal = Number(docData.grandTotal || 0);
  const isInterState =
    igst > 0 ||
    docData.customerState?.toLowerCase() !== settings.state?.toLowerCase();

  const upiQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=110x110&data=${encodeURIComponent(
    `upi://pay?pa=${settings.upiId}&pn=${encodeURIComponent(settings.companyName)}&am=${grandTotal}&cu=INR`
  )}`;

  return (
    <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-md z-50 flex items-center justify-center p-2 sm:p-5 print:p-0 print:bg-white print:static">
      <div className="bg-white rounded-2xl max-w-5xl w-full h-[92vh] print:h-auto print:max-w-none print:rounded-none print:border-0 flex flex-col shadow-2xl overflow-hidden border border-slate-200">
        {/* Modal Header (Hidden on Print) */}
        <div className="bg-slate-900 text-white p-4 px-5 flex flex-wrap items-center justify-between gap-3 shrink-0 print:hidden">
          <div className="flex items-center space-x-3">
            <div
              className={`w-10 h-10 rounded-xl border flex items-center justify-center font-bold ${
                isInvoice
                  ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                  : 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30'
              }`}
            >
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-wider ${
                    isInvoice
                      ? 'bg-emerald-500 text-slate-950'
                      : 'bg-indigo-500 text-white'
                  }`}
                >
                  {pm.badge}
                </span>
                <span className="text-xs text-slate-400">{pm.vectorRendered}</span>
              </div>
              <h2 className="text-base font-black text-white mt-0.5">
                {docTitle} - {docNumber}
              </h2>
            </div>
          </div>

          <div className="flex items-center space-x-2">
            {copiedMessage && (
              <span className="text-xs font-bold text-emerald-400 bg-emerald-950/80 px-3 py-1 rounded-lg border border-emerald-800 animate-pulse">
                {copiedMessage}
              </span>
            )}

            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              title={pm.closePreview}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Toolbar Actions (Hidden on Print) */}
        <div className="bg-slate-100 p-3 px-5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs font-bold print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center space-x-1.5 text-slate-700 mr-2">
              <Eye className="w-4 h-4 text-emerald-600" />
              <span>
                {pm.documentPreview} • {docData.customerFirmName || docData.customerName}
              </span>
            </div>

            {/* Mode Switcher */}
            <div className="inline-flex bg-white p-0.5 rounded-xl border border-slate-300 shadow-xs">
              <button
                type="button"
                onClick={() => setViewMode('document')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center space-x-1 ${
                  viewMode === 'document'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <FileCheck2 className="w-3.5 h-3.5" />
                <span>{pm.documentSheetTab}</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('pdf')}
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer flex items-center space-x-1 ${
                  viewMode === 'pdf'
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>{pm.rawPdfTab}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="px-3 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{pm.whatsappPdf}</span>
            </button>

            <button
              type="button"
              onClick={handleEmailShare}
              className="px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              <span>{pm.emailPdf}</span>
            </button>

            <button
              type="button"
              disabled={workspaceBusy}
              onClick={() => void handleOpenGmailSend()}
              className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white rounded-xl shadow-sm transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{t.workspace.sendViaGmailBtn}</span>
            </button>

            <button
              type="button"
              disabled={workspaceBusy}
              onClick={() => void handleSaveToDrive()}
              className="px-3 py-2 bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white rounded-xl shadow-sm transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <HardDrive className="w-3.5 h-3.5" />
              <span>{t.workspace.saveDriveBtn}</span>
            </button>

            {pdfBlobUrl && (
              <a
                href={pdfBlobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3 py-2 bg-white hover:bg-slate-200 text-slate-800 border border-slate-300 rounded-xl transition-all flex items-center space-x-1.5"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>{pm.openInTab}</span>
              </a>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-2 bg-slate-700 hover:bg-slate-800 text-white rounded-xl transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>{pm.print}</span>
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black rounded-xl shadow-lg shadow-emerald-500/20 transition-all flex items-center space-x-2 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>{pm.downloadPdf}</span>
            </button>
          </div>
        </div>

        {/* Main Viewer Body */}
        <div className="flex-1 bg-slate-200/80 p-3 sm:p-5 overflow-y-auto relative print:p-0 print:bg-white">
          {viewMode === 'pdf' ? (
            <div className="w-full h-full flex flex-col gap-3">
              {isLoading ? (
                <div className="flex-1 flex flex-col items-center justify-center space-y-3 text-slate-600 bg-white rounded-xl">
                  <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
                  <span className="font-bold text-xs">{pm.generating}</span>
                </div>
              ) : pdfBlobUrl && !pdfError ? (
                <>
                  <div className="bg-amber-50 border border-amber-200 text-amber-900 rounded-xl px-3.5 py-2 text-[11px] flex flex-wrap items-center justify-between gap-2 shrink-0">
                    <span className="flex items-center space-x-1.5 font-semibold">
                      <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                      <span>{pm.pdfPluginHint}</span>
                    </span>
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => setViewMode('document')}
                        className="px-2.5 py-1 bg-amber-900 text-white rounded-lg font-bold cursor-pointer"
                      >
                        {pm.documentSheetTab}
                      </button>
                      <a
                        href={pdfBlobUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 bg-white border border-amber-300 text-amber-900 rounded-lg font-bold"
                      >
                        {pm.openInTab}
                      </a>
                    </div>
                  </div>
                  <object
                    data={pdfBlobUrl}
                    type="application/pdf"
                    className="w-full flex-1 rounded-xl border border-slate-300 shadow-md bg-white min-h-[420px]"
                  >
                    <iframe
                      ref={objectRef}
                      src={pdfBlobUrl}
                      className="w-full h-full rounded-xl border-0 bg-white"
                      title={`PDF Preview ${docNumber}`}
                    />
                  </object>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-white rounded-2xl shadow-sm space-y-3">
                  <FileText className="w-12 h-12 text-slate-400 mx-auto" />
                  <p className="font-bold text-slate-700 text-sm">{pdfError || pm.unableToRender}</p>
                  <div className="flex flex-wrap gap-2 justify-center">
                    <button
                      type="button"
                      onClick={() => setViewMode('document')}
                      className="px-4 py-2 bg-slate-900 text-white font-bold rounded-xl text-xs cursor-pointer"
                    >
                      {pm.documentSheetTab}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="px-4 py-2 bg-emerald-600 text-white font-bold rounded-xl text-xs cursor-pointer"
                    >
                      {pm.downloadInstead}
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* Guaranteed Interactive Formatted A4 Sheet (Estimates & Invoices) */
            <div className="max-w-4xl w-full mx-auto bg-white text-slate-900 p-6 sm:p-8 shadow-xl rounded-xl border border-slate-200 print:shadow-none print:border-0 print:rounded-none print:p-4 text-xs font-sans leading-snug">
              {/* Header */}
              <div
                className={`pb-3 border-b-2 mb-4 flex flex-wrap justify-between items-center gap-3 ${
                  isInvoice ? 'border-emerald-800' : 'border-indigo-800'
                }`}
              >
                <div className="flex items-center space-x-3 text-left">
                  <CompanyLogo
                    logoUrl={settings.logoUrl}
                    companyName={settings.companyName}
                    className="w-14 h-14 rounded-xl bg-white p-1 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0"
                    imgClassName="w-full h-full object-contain"
                  />
                  <div>
                    <h1
                      className={`text-lg font-black uppercase tracking-tight ${
                        isInvoice ? 'text-emerald-900' : 'text-indigo-900'
                      }`}
                    >
                      {settings.companyName}
                    </h1>
                    <p className="text-[11px] font-semibold text-slate-600">
                      {settings.tagline}
                    </p>
                    <p className="text-[10px] text-slate-500 mt-0.5">
                      {settings.address}, {settings.district}, {settings.state} - {settings.pincode}
                    </p>
                  </div>
                </div>

                <div className="text-right">
                  <span
                    className={`inline-block font-black uppercase tracking-wider text-xs px-3 py-1 rounded-lg ${
                      isInvoice
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-indigo-100 text-indigo-900'
                    }`}
                  >
                    {docTitle}
                  </span>
                  <div className="font-mono font-black text-sm text-slate-900 mt-1">
                    {docNumber}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    GSTIN: <span className="font-mono font-bold text-slate-800">{settings.gstin}</span>
                  </div>
                </div>
              </div>

              {/* Meta & Customer Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-3 border-b border-slate-200 mb-4">
                <div className="space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    {isInvoice ? p.invoiceDetails : pm.estimateDetails}
                  </span>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{isInvoice ? p.invoiceNumber : pm.estimateNo}</span>
                    <span className="font-mono font-black text-slate-900">{docNumber}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-500">{pm.issueDate}</span>
                    <span className="font-bold text-slate-900">{docData.date}</span>
                  </div>
                  {isInvoice && invoiceDoc ? (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-500">{p.paymentMode}</span>
                        <span className="font-bold text-slate-900">
                          {translatePaymentMode(invoiceDoc.paymentMode)}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">{p.paymentStatus}</span>
                        <span className="font-black text-emerald-700">
                          {translateStatus(invoiceDoc.status)}
                        </span>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="flex justify-between">
                        <span className="text-slate-500">{pm.validUntil}</span>
                        <span className="font-bold text-indigo-800">
                          {estimateDoc?.validUntil || '-'}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-500">{p.paymentStatus}</span>
                        <span className="font-black text-indigo-700">
                          {translateStatus(estimateDoc?.status || 'Sent')}
                        </span>
                      </div>
                    </>
                  )}
                </div>

                <div className="space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-200">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    {p.customerDetails}
                  </span>
                  <div className="font-black text-slate-900 text-sm">
                    {docData.customerFirmName}
                  </div>
                  <div className="font-semibold text-slate-700">
                    {p.proprietor} {docData.customerName}
                  </div>
                  <div className="text-[11px] text-slate-600">
                    {docData.customerAddress}, {docData.customerState}
                  </div>
                  <div className="flex justify-between pt-1">
                    <span className="text-slate-500">{p.dealerGstNumber}</span>
                    <span className="font-mono font-bold text-slate-900">
                      {docData.customerGstin || 'UNREGISTERED'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Products Table */}
              <div className="overflow-x-auto my-4">
                <table className="w-full text-left border-collapse border border-slate-300 text-[11px]">
                  <thead>
                    <tr className="bg-slate-100 text-slate-900 font-bold uppercase border-b border-slate-300">
                      <th className="p-2 border-r border-slate-300 text-center w-8">#</th>
                      <th className="p-2 border-r border-slate-300">{p.thProductName}</th>
                      <th className="p-2 border-r border-slate-300 text-center">{p.thHsn}</th>
                      <th className="p-2 border-r border-slate-300 text-right">{p.thQty}</th>
                      <th className="p-2 border-r border-slate-300 text-right">{p.thRate}</th>
                      <th className="p-2 border-r border-slate-300 text-center">{p.thGstPct}</th>
                      <th className="p-2 text-right">{p.thAmount}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 font-medium">
                    {items.map((item, index) => (
                      <tr key={item.id || index}>
                        <td className="p-2 border-r border-slate-300 text-center font-bold text-slate-500">
                          {index + 1}
                        </td>
                        <td className="p-2 border-r border-slate-300">
                          <div className="font-bold text-slate-900">{item.productName}</div>
                          <div className="text-[10px] text-slate-500">
                            {t.dashboard.packing} {item.packing}
                            {item.batchNumber ? ` • Batch: ${item.batchNumber}` : ''}
                          </div>
                        </td>
                        <td className="p-2 border-r border-slate-300 text-center font-mono">
                          {item.hsn || '3808'}
                        </td>
                        <td className="p-2 border-r border-slate-300 text-right font-bold text-slate-900">
                          {Number(item.quantity || 0)}
                        </td>
                        <td className="p-2 border-r border-slate-300 text-right">
                          ₹{Number(item.rate || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="p-2 border-r border-slate-300 text-center font-bold">
                          {Number(item.gstRate || 0)}%
                        </td>
                        <td className="p-2 text-right font-bold text-slate-900">
                          ₹{Number(item.total || 0).toLocaleString('en-IN')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Bank & Totals Grid */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex justify-between items-center text-[10px]">
                  <div className="space-y-0.5">
                    <span className="font-bold text-slate-800 block">
                      {p.bankDetailsTitle}
                    </span>
                    <div>
                      {p.bank}{' '}
                      <span className="font-semibold text-slate-900">{settings.bankName}</span>
                    </div>
                    <div>
                      {p.acNo}{' '}
                      <span className="font-mono font-bold text-slate-900">
                        {settings.accountNumber}
                      </span>
                    </div>
                    <div>
                      {p.ifsc}{' '}
                      <span className="font-mono font-bold text-slate-900">
                        {settings.ifscCode}
                      </span>
                    </div>
                    <div>
                      {p.upiId}{' '}
                      <span className="font-mono font-bold text-emerald-800">
                        {settings.upiId}
                      </span>
                    </div>
                  </div>
                  <div className="text-center shrink-0 pl-2 border-l border-slate-200">
                    <img
                      src={upiQrUrl}
                      alt="UPI QR"
                      className="w-16 h-16 rounded border border-slate-300 p-0.5 bg-white mx-auto"
                    />
                    <span className="text-[8px] font-bold text-slate-500 mt-1 block">
                      {p.scanPayUpi}
                    </span>
                  </div>
                </div>

                <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-slate-600 font-medium">{p.subtotalExclTax}</span>
                    <span className="font-bold text-slate-900">
                      ₹{subtotal.toLocaleString('en-IN')}
                    </span>
                  </div>
                  {discount > 0 && (
                    <div className="flex justify-between text-red-600 font-medium">
                      <span>{p.dealerDiscount}</span>
                      <span>- ₹{discount.toLocaleString('en-IN')}</span>
                    </div>
                  )}
                  {isInterState ? (
                    <div className="flex justify-between text-indigo-900 font-semibold">
                      <span>{p.igstInterState}</span>
                      <span>₹{igst.toLocaleString('en-IN')}</span>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between text-slate-700">
                        <span>{p.cgst9}</span>
                        <span>₹{cgst.toLocaleString('en-IN')}</span>
                      </div>
                      <div className="flex justify-between text-slate-700">
                        <span>{p.sgst9}</span>
                        <span>₹{sgst.toLocaleString('en-IN')}</span>
                      </div>
                    </>
                  )}
                  <div
                    className={`flex justify-between text-base font-black pt-2 border-t border-slate-300 ${
                      isInvoice ? 'text-emerald-950' : 'text-indigo-950'
                    }`}
                  >
                    <span>{p.grandTotal}</span>
                    <span>₹{grandTotal.toLocaleString('en-IN')}</span>
                  </div>
                  {isInvoice && invoiceDoc && (
                    <div className="pt-1.5 border-t border-slate-200 text-[11px] space-y-0.5">
                      <div className="flex justify-between">
                        <span className="text-slate-600">{p.amountReceived}</span>
                        <span className="font-bold text-emerald-800">
                          ₹{Number(invoiceDoc.paidAmount || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-slate-600">{p.balanceDue}</span>
                        <span className="font-bold text-amber-800">
                          ₹{Number(invoiceDoc.balanceAmount || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Terms & Signature */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-4 border-t border-slate-200 mt-5 text-[10px]">
                <div>
                  <span className="font-bold text-slate-800 uppercase block mb-1">
                    {p.termsConditions}
                  </span>
                  <ol className="list-decimal list-inside text-slate-600 space-y-0.5">
                    {(settings.termsAndConditions || []).slice(0, 3).map((term, i) => (
                      <li key={i}>{term}</li>
                    ))}
                  </ol>
                </div>
                <div className="text-right flex flex-col justify-between min-h-[72px]">
                  <span className="font-bold text-slate-900 uppercase">
                    {p.forCompany} {settings.companyName}
                  </span>
                  <div className="border-b border-dashed border-slate-400 w-44 ml-auto pb-1 text-center text-slate-500 text-[9px] mt-8">
                    {p.authorisedSignature}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer (Hidden on Print) */}
        <div className="bg-white p-3 px-5 border-t border-slate-200 flex items-center justify-between text-slate-500 text-[11px] shrink-0 print:hidden">
          <div className="flex items-center space-x-2">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>{pm.footerNote}</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl transition-colors cursor-pointer"
          >
            {pm.closePreview}
          </button>
        </div>
      </div>

      {/* Gmail Direct Send Confirmation Modal */}
      {showGmailSendModal && (
        <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-slate-200 space-y-4 text-xs">
            <div className="flex items-start space-x-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-100 text-indigo-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-black text-slate-900 text-base">
                  {t.workspace.confirmSendTitle}
                </h3>
                <p className="text-slate-600 mt-0.5">
                  {t.workspace.confirmSendPdfDesc} ({docNumber}.pdf)
                </p>
              </div>
            </div>

            <form onSubmit={(e) => void handleConfirmGmailSend(e)} className="space-y-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t.workspace.toLabel}
                </label>
                <input
                  type="email"
                  required
                  value={gmailTo}
                  onChange={(e) => setGmailTo(e.target.value)}
                  placeholder="customer@example.com"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t.workspace.subjectLabel}
                </label>
                <input
                  type="text"
                  required
                  value={gmailSubject}
                  onChange={(e) => setGmailSubject(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {t.workspace.messageBodyLabel}
                </label>
                <textarea
                  rows={4}
                  required
                  value={gmailBody}
                  onChange={(e) => setGmailBody(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={workspaceBusy}
                  onClick={() => setShowGmailSendModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl cursor-pointer"
                >
                  {t.workspace.cancel}
                </button>
                <button
                  type="submit"
                  disabled={workspaceBusy}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl flex items-center space-x-1.5 cursor-pointer"
                >
                  {workspaceBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{t.workspace.confirmProceed}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
