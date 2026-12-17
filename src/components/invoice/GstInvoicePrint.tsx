import React, { useRef, useState } from 'react';
import { Invoice, CompanySettings } from '../../types';
import { CompanyLogo } from '../common/CompanyLogo';
import { useLanguage } from '../../i18n/LanguageContext';
import { Printer, Download, ArrowLeft, Mail, MessageSquare, Loader2 } from 'lucide-react';
import { downloadInvoicePdf, shareInvoicePdfWhatsApp, shareInvoicePdfEmail } from '../../utils/pdfGenerator';

interface GstInvoicePrintProps {
  invoice: Invoice;
  settings: CompanySettings;
  onClose: () => void;
}

export const GstInvoicePrint: React.FC<GstInvoicePrintProps> = ({
  invoice,
  settings,
  onClose
}) => {
  const { t, translateStatus, translatePaymentMode } = useLanguage();
  const p = t.invoicePrint;
  const invoiceRef = useRef<HTMLDivElement>(null);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string>('');

  const handlePrint = () => {
    window.print();
  };

  const handleSavePdf = async () => {
    if (!invoiceRef.current) return;
    setIsGeneratingPdf(true);
    setStatusMessage(p.generatingPdf);
    try {
      await downloadInvoicePdf(invoiceRef.current, `${invoice.invoiceNumber}_GST_Invoice.pdf`);
      setStatusMessage(p.pdfDownloaded);
      setTimeout(() => setStatusMessage(''), 3000);
    } catch (err) {
      console.error('PDF generation error:', err);
      window.print();
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // WhatsApp PDF Share Handler
  const handleWhatsAppShare = async () => {
    if (!invoiceRef.current) return;
    setIsGeneratingPdf(true);
    setStatusMessage(p.preparingWhatsapp);
    try {
      await shareInvoicePdfWhatsApp(invoiceRef.current, invoice, settings);
      setStatusMessage(p.whatsappOpened);
      setTimeout(() => setStatusMessage(''), 3000);
    } catch (err) {
      console.error('WhatsApp share error:', err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  // Email PDF Share Handler
  const handleEmailShare = async () => {
    if (!invoiceRef.current) return;
    setIsGeneratingPdf(true);
    setStatusMessage(p.preparingEmail);
    try {
      await shareInvoicePdfEmail(invoiceRef.current, invoice, settings);
      setStatusMessage(p.emailOpened);
      setTimeout(() => setStatusMessage(''), 3000);
    } catch (err) {
      console.error('Email share error:', err);
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const isInterState = invoice.customerState.toLowerCase() !== settings.state.toLowerCase();

  // HSN summary calculation
  const hsnSummaryMap: Record<string, { taxable: number; gstRate: number; taxAmt: number }> = {};
  invoice.items.forEach(item => {
    if (!hsnSummaryMap[item.hsn]) {
      hsnSummaryMap[item.hsn] = { taxable: 0, gstRate: item.gstRate, taxAmt: 0 };
    }
    hsnSummaryMap[item.hsn].taxable += (item.rate * item.quantity);
    hsnSummaryMap[item.hsn].taxAmt += item.gstAmount;
  });

  const upiQrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=${encodeURIComponent(
    `upi://pay?pa=${settings.upiId}&pn=${encodeURIComponent(settings.companyName)}&am=${invoice.grandTotal}&cu=INR`
  )}`;

  return (
    <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-md flex flex-col z-50 overflow-y-auto p-4 sm:p-6 print:p-0 print:bg-white print:fixed print:inset-0">
      
      {/* Action Bar (Hidden during window.print()) */}
      <div className="max-w-4xl w-full mx-auto bg-slate-900 text-white p-3.5 rounded-t-2xl flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 print:hidden shrink-0">
        <div className="flex items-center space-x-3">
          <button
            onClick={onClose}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 rounded-xl text-xs font-bold transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{p.backToInvoices}</span>
          </button>

          {statusMessage && (
            <span className="text-xs font-bold text-emerald-400 animate-pulse bg-emerald-950/80 px-3 py-1 rounded-lg border border-emerald-800">
              {statusMessage}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* WhatsApp Button */}
          <button
            onClick={handleWhatsAppShare}
            disabled={isGeneratingPdf}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            {isGeneratingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <MessageSquare className="w-3.5 h-3.5" />}
            <span>{p.whatsappPdf}</span>
          </button>

          {/* Email Button */}
          <button
            onClick={handleEmailShare}
            disabled={isGeneratingPdf}
            className="flex items-center space-x-1.5 px-3 py-1.5 bg-blue-700 hover:bg-blue-600 disabled:opacity-50 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            {isGeneratingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Mail className="w-3.5 h-3.5" />}
            <span>{p.emailPdf}</span>
          </button>

          {/* Print Button */}
          <button
            onClick={handlePrint}
            disabled={isGeneratingPdf}
            className="flex items-center space-x-1.5 px-3.5 py-1.5 bg-slate-700 hover:bg-slate-600 text-white rounded-xl text-xs font-bold transition-all cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{p.print}</span>
          </button>

          {/* Save PDF Button */}
          <button
            onClick={handleSavePdf}
            disabled={isGeneratingPdf}
            className="flex items-center space-x-1.5 px-4 py-1.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 rounded-xl text-xs font-black shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
          >
            {isGeneratingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            <span>{p.savePdf}</span>
          </button>
        </div>
      </div>

      {/* A4 Tax Invoice Paper Document */}
      <div 
        ref={invoiceRef}
        className="max-w-4xl w-full mx-auto bg-white text-slate-900 p-8 shadow-2xl print:shadow-none print:m-0 print:w-full print:max-w-none print:p-6 text-xs font-sans leading-snug border border-slate-200"
      >
        
        {/* Tax Invoice Title & Type */}
        <div className="text-center pb-3 border-b-2 border-emerald-800 mb-4 flex justify-between items-center gap-3">
          <div className="flex items-center space-x-2.5 text-left">
            <CompanyLogo
              logoUrl={settings.logoUrl}
              companyName={settings.companyName}
              className="w-12 h-12 rounded-xl bg-white p-1 border border-emerald-200 flex items-center justify-center overflow-hidden shrink-0"
              imgClassName="w-full h-full object-contain"
            />
            <div>
              <span className="text-base font-black text-emerald-900 uppercase tracking-tight block leading-tight">
                {settings.companyName}
              </span>
              <span className="text-[10px] font-semibold text-emerald-700 block">
                {settings.tagline}
              </span>
            </div>
          </div>
          <div className="text-center">
            <h1 className="text-xl font-black uppercase tracking-widest text-emerald-900">
              {p.gstInvoiceTitle}
            </h1>
            <p className="text-[10px] text-slate-500 font-bold tracking-wider uppercase">
              {p.ruleSubtitle}
            </p>
          </div>
          <div className="text-right">
            <span className="bg-emerald-100 text-emerald-900 font-mono font-black text-xs px-2.5 py-1 rounded-lg">
              {invoice.invoiceNumber}
            </span>
          </div>
        </div>

        {/* Company Header Block */}
        <div className="flex justify-between items-start pb-4 border-b border-slate-200 gap-4">
          <div className="flex items-start space-x-3">
            <CompanyLogo
              logoUrl={settings.logoUrl}
              companyName={settings.companyName}
              className="w-14 h-14 rounded-xl bg-white p-1.5 border border-slate-200 flex items-center justify-center overflow-hidden shrink-0"
              imgClassName="w-full h-full object-contain"
            />
            <div>
              <h2 className="text-lg font-black tracking-tight text-slate-900 uppercase">
                {settings.companyName}
              </h2>
              <p className="text-[11px] font-bold text-emerald-800">{settings.tagline}</p>
              <p className="text-[11px] text-slate-600 max-w-sm mt-0.5">
                {settings.address}, {settings.district}, {settings.state} - {settings.pincode}
              </p>
              <p className="text-[10px] text-slate-600 mt-0.5">
                {p.phone} {settings.phone} | {p.email} {settings.email}
              </p>
            </div>
          </div>

          <div className="text-right border-l border-slate-200 pl-4 space-y-1 shrink-0">
            <div className="bg-emerald-50 p-2 rounded border border-emerald-200">
              <span className="text-[10px] text-slate-500 block font-bold">{p.companyGstNumber}</span>
              <span className="font-mono font-black text-sm text-emerald-950">{settings.gstin}</span>
            </div>
            <div className="text-[10px] text-slate-500">
              {p.state} <span className="font-semibold text-slate-800">{settings.state} (23)</span>
            </div>
          </div>
        </div>

        {/* Invoice & Customer Details Grid */}
        <div className="grid grid-cols-2 gap-4 py-3 border-b border-slate-200 my-2">
          
          {/* Left: Invoice Details */}
          <div className="space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              {p.invoiceDetails}
            </span>
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">{p.invoiceNumber}</span>
              <span className="font-extrabold text-slate-900 font-mono">{invoice.invoiceNumber}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">{p.invoiceDate}</span>
              <span className="font-bold text-slate-900">{invoice.date}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">{p.paymentMode}</span>
              <span className="font-bold text-slate-900">{translatePaymentMode(invoice.paymentMode)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500 font-medium">{p.paymentStatus}</span>
              <span className={`font-black ${invoice.status === 'Paid' ? 'text-emerald-700' : 'text-amber-700'}`}>
                {translateStatus(invoice.status)}
              </span>
            </div>
            {invoice.salesmanName && (
              <div className="flex justify-between">
                <span className="text-slate-500 font-medium">{p.salesmanRep}</span>
                <span className="font-bold text-slate-900">{invoice.salesmanName}</span>
              </div>
            )}
          </div>

          {/* Right: Billed To Customer Details */}
          <div className="space-y-1 border-l border-slate-200 pl-4">
            <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
              {p.customerDetails}
            </span>
            <div className="font-black text-slate-900 text-sm">{invoice.customerFirmName}</div>
            <div className="font-semibold text-slate-700">{p.proprietor} {invoice.customerName}</div>
            <div className="text-[11px] text-slate-600">{invoice.customerAddress}, {invoice.customerDistrict}, {invoice.customerState}</div>
            <div className="flex justify-between pt-1">
              <span className="text-slate-500 font-medium">{p.dealerGstNumber}</span>
              <span className="font-mono font-bold text-slate-900">{invoice.customerGstin}</span>
            </div>
          </div>

        </div>

        {/* Product Table */}
        <div className="my-4">
          <table className="w-full text-left border-collapse border border-slate-300 text-[11px]">
            <thead>
              <tr className="bg-slate-100 text-slate-900 font-bold uppercase border-b border-slate-300">
                <th className="p-2 border-r border-slate-300 text-center w-8">#</th>
                <th className="p-2 border-r border-slate-300">{p.thProductName}</th>
                <th className="p-2 border-r border-slate-300 text-center">{p.thHsn}</th>
                <th className="p-2 border-r border-slate-300 text-center">{p.thBatch}</th>
                <th className="p-2 border-r border-slate-300 text-right">{p.thQty}</th>
                <th className="p-2 border-r border-slate-300 text-right">{p.thRate}</th>
                <th className="p-2 border-r border-slate-300 text-center">{p.thGstPct}</th>
                <th className="p-2 text-right">{p.thAmount}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-medium">
              {invoice.items.map((item, index) => (
                <tr key={item.id}>
                  <td className="p-2 border-r border-slate-300 text-center font-bold text-slate-500">{index + 1}</td>
                  <td className="p-2 border-r border-slate-300">
                    <div className="font-bold text-slate-900">{item.productName}</div>
                    <div className="text-[10px] text-slate-500">{t.dashboard.packing} {item.packing}</div>
                  </td>
                  <td className="p-2 border-r border-slate-300 text-center font-mono">{item.hsn}</td>
                  <td className="p-2 border-r border-slate-300 text-center font-mono">{item.batchNumber}</td>
                  <td className="p-2 border-r border-slate-300 text-right font-bold text-slate-900">{item.quantity}</td>
                  <td className="p-2 border-r border-slate-300 text-right">₹{item.rate.toLocaleString('en-IN')}</td>
                  <td className="p-2 border-r border-slate-300 text-center font-bold">{item.gstRate}%</td>
                  <td className="p-2 text-right font-bold text-slate-900">₹{item.total.toLocaleString('en-IN')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* GST Summary, Bank Details & QR Code Block */}
        <div className="grid grid-cols-2 gap-4 my-4 pt-2">
          
          {/* GST Summary & Bank Details */}
          <div className="space-y-3">
            <div>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                {p.gstSummaryBreakdown}
              </span>
              <table className="w-full text-left border-collapse border border-slate-200 text-[10px]">
                <thead>
                  <tr className="bg-slate-50 text-slate-700 font-bold border-b border-slate-200">
                    <th className="p-1 border-r border-slate-200">HSN</th>
                    <th className="p-1 border-r border-slate-200 text-right">{p.thTaxable}</th>
                    <th className="p-1 border-r border-slate-200 text-center">{p.thGstPct}</th>
                    <th className="p-1 text-right">{p.thTaxAmt}</th>
                  </tr>
                </thead>
                <tbody>
                  {Object.entries(hsnSummaryMap).map(([hsn, data]) => (
                    <tr key={hsn} className="border-b border-slate-100 font-medium">
                      <td className="p-1 border-r border-slate-200 font-mono">{hsn}</td>
                      <td className="p-1 border-r border-slate-200 text-right">₹{data.taxable.toLocaleString('en-IN')}</td>
                      <td className="p-1 border-r border-slate-200 text-center">{data.gstRate}%</td>
                      <td className="p-1 text-right font-bold">₹{data.taxAmt.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Bank Details & QR Code */}
            <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-xl flex justify-between items-center text-[10px]">
              <div className="space-y-0.5">
                <span className="font-bold text-slate-800 block">{p.bankDetailsTitle}</span>
                <div>{p.bank} <span className="font-semibold text-slate-900">{settings.bankName}</span></div>
                <div>{p.acNo} <span className="font-mono font-bold text-slate-900">{settings.accountNumber}</span></div>
                <div>{p.ifsc} <span className="font-mono font-bold text-slate-900">{settings.ifscCode}</span></div>
                <div>{p.upiId} <span className="font-mono font-bold text-emerald-800">{settings.upiId}</span></div>
              </div>

              {/* QR Code */}
              <div className="text-center shrink-0 pl-2 border-l border-slate-200">
                <img 
                  src={upiQrUrl} 
                  alt="UPI Payment QR Code" 
                  className="w-16 h-16 rounded border border-slate-300 p-0.5 bg-white mx-auto"
                />
                <span className="text-[8px] font-bold text-slate-500 mt-1 block">{p.scanPayUpi}</span>
              </div>
            </div>
          </div>

          {/* Grand Total Summary Box */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-600 font-medium">{p.subtotalExclTax}</span>
              <span className="font-bold text-slate-900">₹{invoice.subtotal.toLocaleString('en-IN')}</span>
            </div>

            {isInterState ? (
              <div className="flex justify-between text-indigo-900 font-semibold">
                <span>{p.igstInterState}</span>
                <span>₹{invoice.igst.toLocaleString('en-IN')}</span>
              </div>
            ) : (
              <>
                <div className="flex justify-between text-slate-700">
                  <span>{p.cgst9}</span>
                  <span>₹{invoice.cgst.toLocaleString('en-IN')}</span>
                </div>
                <div className="flex justify-between text-slate-700">
                  <span>{p.sgst9}</span>
                  <span>₹{invoice.sgst.toLocaleString('en-IN')}</span>
                </div>
              </>
            )}

            {invoice.discount > 0 && (
              <div className="flex justify-between text-red-600 font-medium">
                <span>{p.dealerDiscount}</span>
                <span>- ₹{invoice.discount.toLocaleString('en-IN')}</span>
              </div>
            )}

            <div className="flex justify-between text-lg font-black text-emerald-950 pt-2 border-t border-slate-300">
              <span>{p.grandTotal}</span>
              <span>₹{invoice.grandTotal.toLocaleString('en-IN')}</span>
            </div>

            <div className="pt-2 border-t border-slate-200 text-[11px] font-medium text-slate-700 space-y-1">
              <div className="flex justify-between">
                <span>{p.amountReceived}</span>
                <span className="font-extrabold text-emerald-800">₹{invoice.paidAmount.toLocaleString('en-IN')}</span>
              </div>
              <div className="flex justify-between">
                <span>{p.balanceDue}</span>
                <span className="font-extrabold text-amber-800">₹{invoice.balanceAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>

        </div>

        {/* Terms & Authorised Signature */}
        <div className="grid grid-cols-2 gap-4 pt-4 border-t border-slate-300 mt-6 text-[10px]">
          <div>
            <span className="font-bold text-slate-800 uppercase block mb-1">{p.termsConditions}</span>
            <ol className="list-decimal list-inside text-slate-600 space-y-0.5">
              {settings.termsAndConditions.map((term, i) => (
                <li key={i}>{term}</li>
              ))}
            </ol>
          </div>

          <div className="text-right flex flex-col justify-between h-24">
            <span className="font-bold text-slate-900 uppercase">{p.forCompany} {settings.companyName}</span>
            <div className="border-b border-dashed border-slate-400 w-44 ml-auto pb-1 text-center text-slate-500 text-[9px]">
              {p.authorisedSignature}
            </div>
          </div>
        </div>

      </div>

    </div>
  );
};

