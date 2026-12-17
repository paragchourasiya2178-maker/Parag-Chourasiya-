import React, { useState } from 'react';
import { Estimate, Customer, Product, Invoice, CompanySettings, User } from '../../types';
import { Calculator, Plus, ArrowRight, FileCheck, Search, Trash2, CheckCircle2, FileText, Download, Share2 } from 'lucide-react';
import { PdfPreviewModal } from '../invoice/PdfPreviewModal';
import { useLanguage } from '../../i18n/LanguageContext';

interface EstimateViewProps {
  estimates: Estimate[];
  customers: Customer[];
  products: Product[];
  settings: CompanySettings;
  currentUser: User;
  onSaveEstimate: (estimate: Estimate) => void;
  onConvertToInvoice: (estimate: Estimate) => void;
  initialNewOpen?: boolean;
}

export const EstimateView: React.FC<EstimateViewProps> = ({
  estimates,
  customers,
  products,
  settings,
  currentUser,
  onSaveEstimate,
  onConvertToInvoice,
  initialNewOpen = false
}) => {
  const { t, translateStatus } = useLanguage();
  const estT = t.estimate;
  const [searchTerm, setSearchTerm] = useState('');
  const [showBuilder, setShowBuilder] = useState(initialNewOpen);
  const [selectedEstimateForPdf, setSelectedEstimateForPdf] = useState<Estimate | null>(null);

  // Builder Form State
  const [selectedCustId, setSelectedCustId] = useState(customers[0]?.id || '');
  const selectedCust = customers.find(c => c.id === selectedCustId) || customers[0];

  const [estItems, setEstItems] = useState([
    {
      id: 'EST-ITEM-1',
      productId: products[0]?.id || '',
      productName: products[0]?.productName || '',
      packing: products[0]?.packing || '1 L',
      hsn: products[0]?.hsn || '3808',
      batchNumber: products[0]?.batches[0]?.batchNumber || 'BATCH-2026',
      quantity: 10,
      rate: products[0]?.salePrice || 450,
      gstRate: products[0]?.gstRate || 18,
      gstAmount: Math.round(((products[0]?.salePrice || 450) * 10 * (products[0]?.gstRate || 18)) / 100),
      total: Math.round((products[0]?.salePrice || 450) * 10 * (1 + (products[0]?.gstRate || 18) / 100))
    }
  ]);

  const handleSaveQuotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCust) return;

    const subtotal = estItems.reduce((sum, item) => sum + (item.rate * item.quantity), 0);
    const taxAmt = estItems.reduce((sum, item) => sum + item.gstAmount, 0);

    const isInterState = selectedCust.state.toLowerCase() !== settings.state.toLowerCase();

    const newEstimate: Estimate = {
      id: `EST-${Date.now()}`,
      estimateNumber: `EST/2026-27/${Math.floor(1000 + Math.random() * 9000)}`,
      customerId: selectedCust.id,
      customerName: selectedCust.name,
      customerFirmName: selectedCust.firmName,
      customerGstin: selectedCust.gstin,
      customerAddress: selectedCust.address,
      customerState: selectedCust.state,
      date: new Date().toISOString().split('T')[0],
      validUntil: new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0],
      items: estItems,
      subtotal,
      cgst: isInterState ? 0 : Math.round(taxAmt / 2),
      sgst: isInterState ? 0 : taxAmt - Math.round(taxAmt / 2),
      igst: isInterState ? taxAmt : 0,
      discount: 0,
      grandTotal: subtotal + taxAmt,
      status: 'Sent'
    };

    onSaveEstimate(newEstimate);
    setShowBuilder(false);
  };

  const filteredEstimates = estimates.filter(e => 
    e.estimateNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
    e.customerFirmName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      
      {/* Estimate PDF Vector Preview Modal */}
      {selectedEstimateForPdf && (
        <PdfPreviewModal
          document={selectedEstimateForPdf}
          type="estimate"
          settings={settings}
          onClose={() => setSelectedEstimateForPdf(null)}
        />
      )}

      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-2 text-indigo-700 text-xs font-bold uppercase tracking-wider mb-1">
            <Calculator className="w-4 h-4" />
            <span>{estT.moduleTag}</span>
          </div>
          <h2 className="text-xl font-black text-slate-900">
            {estT.title}
          </h2>
          <p className="text-xs text-slate-500">
            {estT.subtitle}
          </p>
        </div>

        <button
          onClick={() => setShowBuilder(true)}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center space-x-1.5 cursor-pointer self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{estT.newEstimate}</span>
        </button>
      </div>

      {showBuilder ? (
        /* Estimate Builder Form */
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-4">
          <h3 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-100">
            {estT.builderTitle}
          </h3>

          <form onSubmit={handleSaveQuotation} className="space-y-4 text-xs">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{estT.customerDealer}</label>
                <select
                  value={selectedCustId}
                  onChange={(e) => setSelectedCustId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                >
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>{c.firmName} ({c.name})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{estT.selectProductItem}</label>
                <select
                  onChange={(e) => {
                    const p = products.find(prod => prod.id === e.target.value);
                    if (!p) return;
                    setEstItems([{
                      id: `EST-ITEM-1`,
                      productId: p.id,
                      productName: p.productName,
                      packing: p.packing,
                      hsn: p.hsn,
                      batchNumber: p.batches[0]?.batchNumber || 'BATCH-2026',
                      quantity: 10,
                      rate: p.salePrice,
                      gstRate: p.gstRate,
                      gstAmount: Math.round((p.salePrice * 10 * p.gstRate) / 100),
                      total: Math.round(p.salePrice * 10 * (1 + p.gstRate / 100))
                    }]);
                  }}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                >
                  {products.map(p => (
                    <option key={p.id} value={p.id}>{p.productName} ({p.packing}) - ₹{p.salePrice}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="px-4 py-2 text-slate-600 font-bold"
              >
                {estT.cancel}
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md"
              >
                {estT.saveEstimate}
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* Estimates Table */
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider">
                  <th className="p-3">{estT.thEstimateNumber}</th>
                  <th className="p-3">{estT.thCustomerFirm}</th>
                  <th className="p-3">{estT.thDateValidity}</th>
                  <th className="p-3 text-right">{estT.thEstimatedAmount}</th>
                  <th className="p-3 text-center">{estT.thStatus}</th>
                  <th className="p-3 text-center">{estT.thAction}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
                {filteredEstimates.map(est => (
                  <tr key={est.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3 font-extrabold text-indigo-900 font-mono">
                      {est.estimateNumber}
                    </td>
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{est.customerFirmName}</div>
                      <div className="text-[10px] text-slate-400">{est.customerName}</div>
                    </td>
                    <td className="p-3">
                      <div className="font-semibold text-slate-800">{est.date}</div>
                      <div className="text-[10px] text-slate-400">{estT.validTo} {est.validUntil}</div>
                    </td>
                    <td className="p-3 text-right font-black text-slate-900 text-sm tabular-nums">
                      ₹{est.grandTotal.toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 text-center">
                      <span className={`inline-block font-extrabold text-[10px] px-2 py-0.5 rounded-full ${
                        est.status === 'Converted' ? 'bg-emerald-100 text-emerald-800' : 'bg-indigo-100 text-indigo-800'
                      }`}>
                        {translateStatus(est.status)}
                      </span>
                    </td>
                    <td className="p-3 text-center">
                      <div className="flex items-center justify-center space-x-2">
                        <button
                          type="button"
                          onClick={() => setSelectedEstimateForPdf(est)}
                          className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold text-xs rounded-xl transition-all inline-flex items-center space-x-1 cursor-pointer border border-indigo-200"
                          title={estT.pdfEstimate}
                        >
                          <FileText className="w-3.5 h-3.5 text-indigo-600" />
                          <span>{estT.pdfEstimate}</span>
                        </button>

                        {est.status !== 'Converted' ? (
                          <button
                            type="button"
                            onClick={() => onConvertToInvoice(est)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow transition-all inline-flex items-center space-x-1 cursor-pointer"
                          >
                            <FileCheck className="w-3.5 h-3.5" />
                            <span>{estT.convertToInvoice}</span>
                          </button>
                        ) : (
                          <span className="text-[11px] font-semibold text-emerald-700 flex items-center justify-center space-x-1 px-2 py-1 bg-emerald-50 rounded-lg">
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{estT.invoiced}</span>
                          </span>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

    </div>
  );
};
