import React, { useState, useEffect, useRef } from 'react';
import { Invoice, Estimate, CompanySettings } from '../../types';
import { 
  getInvoicePdfDataUrl, 
  getEstimatePdfDataUrl, 
  downloadInvoicePdf, 
  downloadEstimatePdf,
  shareInvoicePdfWhatsApp,
  shareInvoicePdfEmail 
} from '../../services/pdfService';
import { useLanguage } from '../../i18n/LanguageContext';
import { 
  X, 
  Download, 
  Printer, 
  Share2, 
  MessageSquare, 
  Mail, 
  FileText, 
  Eye, 
  Check, 
  ExternalLink,
  Sparkles,
  Loader2
} from 'lucide-react';

interface PdfPreviewModalProps {
  document: Invoice | Estimate;
  type: 'invoice' | 'estimate';
  settings: CompanySettings;
  onClose: () => void;
}

export const PdfPreviewModal: React.FC<PdfPreviewModalProps> = ({
  document,
  type,
  settings,
  onClose
}) => {
  const { t } = useLanguage();
  const pm = t.pdfModal;
  const [pdfDataUrl, setPdfDataUrl] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [copiedMessage, setCopiedMessage] = useState<string>('');
  const iframeRef = useRef<HTMLIFrameElement>(null);

  const docNumber = type === 'invoice' 
    ? (document as Invoice).invoiceNumber 
    : (document as Estimate).estimateNumber;

  const docTitle = type === 'invoice' ? pm.gstTaxInvoice : pm.proformaEstimate;

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    (async () => {
      try {
        let dataUrl = '';
        if (type === 'invoice') {
          dataUrl = await getInvoicePdfDataUrl(document as Invoice, settings);
        } else {
          dataUrl = await getEstimatePdfDataUrl(document as Estimate, settings);
        }
        if (active) setPdfDataUrl(dataUrl);
      } catch (err) {
        console.error('Error generating PDF preview data URL:', err);
      } finally {
        if (active) setIsLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [document, type, settings]);

  const handleDownload = async () => {
    if (type === 'invoice') {
      await downloadInvoicePdf(document as Invoice, settings);
    } else {
      await downloadEstimatePdf(document as Estimate, settings);
    }
    showToast(pm.toastDownloaded);
  };

  const handleWhatsAppShare = async () => {
    if (type === 'invoice') {
      await shareInvoicePdfWhatsApp(document as Invoice, settings);
    } else {
      await downloadEstimatePdf(document as Estimate, settings);
      const text = `*MICRO CROP SCIENCE - Estimate #${docNumber}*\nPlease find the PDF estimate for ${document.customerFirmName} downloaded to your device.`;
      window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
    }
    showToast(pm.toastWhatsapp);
  };

  const handleEmailShare = async () => {
    if (type === 'invoice') {
      await shareInvoicePdfEmail(document as Invoice, settings);
    } else {
      await downloadEstimatePdf(document as Estimate, settings);
      const subject = `Estimate #${docNumber} - ${settings.companyName}`;
      const body = `Dear ${document.customerName},\n\nPlease find attached Estimate #${docNumber}.\n\nRegards,\n${settings.companyName}`;
      window.open(`mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
    }
    showToast(pm.toastEmail);
  };

  const handlePrint = () => {
    if (iframeRef.current && iframeRef.current.contentWindow) {
      iframeRef.current.contentWindow.print();
    } else {
      window.print();
    }
  };

  const showToast = (msg: string) => {
    setCopiedMessage(msg);
    setTimeout(() => setCopiedMessage(''), 3000);
  };

  return (
    <div className="fixed inset-0 bg-slate-950/70 backdrop-blur-md z-50 flex items-center justify-center p-3 sm:p-6 animate-fadeIn">
      <div className="bg-white rounded-2xl max-w-5xl w-full h-[90vh] flex flex-col shadow-2xl overflow-hidden border border-slate-200">
        
        {/* Modal Header */}
        <div className="bg-slate-900 text-white p-4 px-6 flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center space-x-2">
                <span className="px-2 py-0.5 rounded bg-emerald-500 text-slate-950 text-[10px] font-black uppercase tracking-wider">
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
              onClick={onClose}
              className="p-2 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
              title={pm.closePreview}
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Modal Toolbar Actions */}
        <div className="bg-slate-100 p-3 px-6 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0 text-xs font-bold">
          <div className="flex items-center space-x-2 text-slate-600">
            <Eye className="w-4 h-4 text-emerald-600" />
            <span>{pm.documentPreview} • {document.customerFirmName || document.customerName}</span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleWhatsAppShare}
              className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl shadow-sm transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <MessageSquare className="w-4 h-4" />
              <span>{pm.whatsappPdf}</span>
            </button>

            <button
              type="button"
              onClick={handleEmailShare}
              className="px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl shadow-sm transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <Mail className="w-4 h-4" />
              <span>{pm.emailPdf}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-3.5 py-2 bg-slate-700 hover:bg-slate-800 text-white rounded-xl transition-all flex items-center space-x-1.5 cursor-pointer"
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

        {/* Main PDF Viewer Body */}
        <div className="flex-1 bg-slate-200/80 p-4 overflow-hidden relative flex items-center justify-center">
          {isLoading ? (
            <div className="flex flex-col items-center space-y-3 text-slate-600">
              <Loader2 className="w-8 h-8 text-emerald-600 animate-spin" />
              <span className="font-bold text-xs">{pm.generating}</span>
            </div>
          ) : pdfDataUrl ? (
            <iframe
              ref={iframeRef}
              src={pdfDataUrl}
              className="w-full h-full rounded-xl border border-slate-300 shadow-md bg-white"
              title={`PDF Preview ${docNumber}`}
            />
          ) : (
            <div className="text-center p-8 bg-white rounded-2xl shadow-sm space-y-3">
              <FileText className="w-12 h-12 text-slate-400 mx-auto" />
              <p className="font-bold text-slate-700 text-sm">{pm.unableToRender}</p>
              <button
                type="button"
                onClick={handleDownload}
                className="px-4 py-2 bg-emerald-600 text-white font-bold rounded-xl text-xs"
              >
                {pm.downloadInstead}
              </button>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-white p-3 px-6 border-t border-slate-200 flex items-center justify-between text-slate-500 text-[11px] shrink-0">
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
    </div>
  );
};
