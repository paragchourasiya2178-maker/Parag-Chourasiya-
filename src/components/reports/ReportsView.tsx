import React, { useState } from 'react';
import { Invoice, Customer, Product, PaymentRecord } from '../../types';
import { BarChart3, FileSpreadsheet } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface ReportsViewProps {
  invoices: Invoice[];
  customers: Customer[];
  products: Product[];
  payments: PaymentRecord[];
}

export const ReportsView: React.FC<ReportsViewProps> = ({
  invoices,
  customers,
  products,
  payments
}) => {
  const { t, translateCategory } = useLanguage();
  const [reportTab, setReportTab] = useState<'GST' | 'SALES' | 'OUTSTANDING' | 'STOCK'>('GST');

  // GST Totals
  const totalTaxable = invoices.reduce((s, i) => s + i.subtotal, 0);
  const totalCgst = invoices.reduce((s, i) => s + i.cgst, 0);
  const totalSgst = invoices.reduce((s, i) => s + i.sgst, 0);
  const totalIgst = invoices.reduce((s, i) => s + i.igst, 0);
  const grandTotal = invoices.reduce((s, i) => s + i.grandTotal, 0);

  // Stock valuation
  const totalStockValuation = products.reduce((s, p) => s + (p.stock * p.purchasePrice), 0);
  const totalMarketValuation = products.reduce((s, p) => s + (p.stock * p.salePrice), 0);

  const exportCSV = (filename: string, rows: string[][]) => {
    const csvContent = "data:text/csv;charset=utf-8," + rows.map(e => e.join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${filename}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportGstr1 = () => {
    const rows = [
      ["Invoice Number", "Invoice Date", "Customer GSTIN", "Customer Firm", "Customer State", "Taxable Value", "CGST", "SGST", "IGST", "Grand Total"],
      ...invoices.map(i => [
        i.invoiceNumber,
        i.date,
        i.customerGstin,
        `"${i.customerFirmName}"`,
        i.customerState,
        i.subtotal.toString(),
        i.cgst.toString(),
        i.sgst.toString(),
        i.igst.toString(),
        i.grandTotal.toString()
      ])
    ];
    exportCSV("GSTR1_Sales_Report_MicroCrop", rows);
  };

  return (
    <div className="space-y-6">
      
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-2 text-indigo-700 text-xs font-bold uppercase tracking-wider mb-1">
            <BarChart3 className="w-4 h-4" />
            <span>{t.reports.moduleTag}</span>
          </div>
          <h2 className="text-xl font-black text-slate-900">
            {t.reports.title}
          </h2>
          <p className="text-xs text-slate-500">
            {t.reports.subtitle}
          </p>
        </div>

        <button
          onClick={handleExportGstr1}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center space-x-1.5 cursor-pointer self-start md:self-auto"
        >
          <FileSpreadsheet className="w-4 h-4" />
          <span>{t.reports.exportGstr1}</span>
        </button>
      </div>

      {/* Report Type Selector Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2 text-xs font-bold">
        <button
          onClick={() => setReportTab('GST')}
          className={`px-4 py-2 rounded-xl transition-all ${
            reportTab === 'GST' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          {t.reports.tabGst}
        </button>
        <button
          onClick={() => setReportTab('OUTSTANDING')}
          className={`px-4 py-2 rounded-xl transition-all ${
            reportTab === 'OUTSTANDING' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          {t.reports.tabOutstanding}
        </button>
        <button
          onClick={() => setReportTab('STOCK')}
          className={`px-4 py-2 rounded-xl transition-all ${
            reportTab === 'STOCK' ? 'bg-indigo-600 text-white shadow-sm' : 'bg-white text-slate-600 hover:bg-slate-100'
          }`}
        >
          {t.reports.tabStock}
        </button>
      </div>

      {reportTab === 'GST' && (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-bold">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-slate-400 block mb-1">{t.reports.totalTaxableTurnover}</span>
              <span className="text-lg font-black text-slate-900 tabular-nums">₹{totalTaxable.toLocaleString('en-IN')}</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-slate-400 block mb-1">{t.reports.cgstCollected}</span>
              <span className="text-lg font-black text-indigo-900 tabular-nums">₹{totalCgst.toLocaleString('en-IN')}</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-slate-400 block mb-1">{t.reports.sgstCollected}</span>
              <span className="text-lg font-black text-indigo-900 tabular-nums">₹{totalSgst.toLocaleString('en-IN')}</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-slate-400 block mb-1">{t.reports.igstCollected}</span>
              <span className="text-lg font-black text-purple-900 tabular-nums">₹{totalIgst.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="p-4 bg-slate-900 text-white text-xs font-bold flex justify-between items-center">
              <span>{t.reports.gstr1Register} ({invoices.length} {t.reports.records})</span>
              <button onClick={handleExportGstr1} className="text-emerald-400 font-bold hover:underline">
                {t.reports.downloadCsv}
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                    <th className="p-2.5">{t.reports.thInvoice}</th>
                    <th className="p-2.5">{t.reports.thDate}</th>
                    <th className="p-2.5">{t.reports.thCustomerFirmGstin}</th>
                    <th className="p-2.5 text-right">{t.reports.thTaxableValue}</th>
                    <th className="p-2.5 text-right">{t.reports.thCgst}</th>
                    <th className="p-2.5 text-right">{t.reports.thSgst}</th>
                    <th className="p-2.5 text-right">{t.reports.thIgst}</th>
                    <th className="p-2.5 text-right">{t.reports.thGrandTotal}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium text-slate-800">
                  {invoices.map(i => (
                    <tr key={i.id} className="hover:bg-slate-50">
                      <td className="p-2.5 font-bold font-mono text-emerald-800">{i.invoiceNumber}</td>
                      <td className="p-2.5">{i.date}</td>
                      <td className="p-2.5">
                        <div className="font-bold">{i.customerFirmName}</div>
                        <div className="text-[10px] font-mono text-slate-400">{i.customerGstin}</div>
                      </td>
                      <td className="p-2.5 text-right font-semibold tabular-nums">₹{i.subtotal.toLocaleString('en-IN')}</td>
                      <td className="p-2.5 text-right tabular-nums">₹{i.cgst.toLocaleString('en-IN')}</td>
                      <td className="p-2.5 text-right tabular-nums">₹{i.sgst.toLocaleString('en-IN')}</td>
                      <td className="p-2.5 text-right font-bold text-purple-800 tabular-nums">₹{i.igst.toLocaleString('en-IN')}</td>
                      <td className="p-2.5 text-right font-black tabular-nums">₹{i.grandTotal.toLocaleString('en-IN')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {reportTab === 'OUTSTANDING' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden text-xs">
          <div className="p-4 bg-slate-900 text-white font-bold">
            {t.reports.dealerOutstandingSummary}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-100 text-slate-700 font-bold uppercase text-[10px]">
                  <th className="p-3">{t.reports.thCustomerId}</th>
                  <th className="p-3">{t.reports.thFirmName}</th>
                  <th className="p-3">{t.reports.thDistrict}</th>
                  <th className="p-3 text-right">{t.reports.thCreditLimit}</th>
                  <th className="p-3 text-right">{t.reports.thCurrentOutstanding}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-medium">
                {customers.map(c => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="p-3 font-bold font-mono text-slate-900">{c.id}</td>
                    <td className="p-3 font-bold text-slate-900">{c.firmName} ({c.name})</td>
                    <td className="p-3">{c.district}, {c.state}</td>
                    <td className="p-3 text-right font-semibold tabular-nums">₹{c.creditLimit.toLocaleString('en-IN')}</td>
                    <td className={`p-3 text-right font-black text-sm tabular-nums ${c.outstanding > 0 ? 'text-amber-800' : 'text-emerald-700'}`}>
                      ₹{c.outstanding.toLocaleString('en-IN')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {reportTab === 'STOCK' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs font-bold">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-slate-400 block mb-1">{t.reports.totalStockPurchaseCost}</span>
              <span className="text-xl font-black text-slate-900 tabular-nums">₹{totalStockValuation.toLocaleString('en-IN')}</span>
            </div>
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
              <span className="text-slate-400 block mb-1">{t.reports.totalExpectedRetail}</span>
              <span className="text-xl font-black text-emerald-800 tabular-nums">₹{totalMarketValuation.toLocaleString('en-IN')}</span>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden text-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-900 text-white font-bold uppercase text-[10px]">
                    <th className="p-3">{t.reports.thProductName}</th>
                    <th className="p-3">{t.reports.thCategory}</th>
                    <th className="p-3 text-center">{t.reports.thStockUnits}</th>
                    <th className="p-3 text-right">{t.reports.thPurchaseRate}</th>
                    <th className="p-3 text-right">{t.reports.thStockValuation}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 font-medium">
                  {products.map(p => (
                    <tr key={p.id} className="hover:bg-slate-50">
                      <td className="p-3 font-bold text-slate-900">{p.productName} ({p.packing})</td>
                      <td className="p-3">{translateCategory(p.category)}</td>
                      <td className="p-3 text-center font-bold">{p.stock}</td>
                      <td className="p-3 text-right tabular-nums">₹{p.purchasePrice}</td>
                      <td className="p-3 text-right font-black text-emerald-900 tabular-nums">
                        ₹{(p.stock * p.purchasePrice).toLocaleString('en-IN')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
