import React, { useState } from 'react';
import { Estimate, Customer, Product, CompanySettings, User, InvoiceItem } from '../../types';
import {
  Calculator,
  Plus,
  FileCheck,
  Search,
  Trash2,
  CheckCircle2,
  FileText,
  Download,
  Eye,
} from 'lucide-react';
import { PdfPreviewModal } from '../invoice/PdfPreviewModal';
import { downloadEstimatePdf } from '../../services/pdfService';
import { useLanguage } from '../../i18n/LanguageContext';

interface EstimateViewProps {
  estimates: Estimate[];
  customers: Customer[];
  products: Product[];
  settings: CompanySettings;
  currentUser: User;
  onSaveEstimate: (estimate: Estimate) => void;
  onConvertToInvoice: (estimate: Estimate) => void;
  onDeleteEstimate?: (estimateId: string) => void;
  initialNewOpen?: boolean;
}

function buildEstimateItem(product: Product, qty = 10, index = 1): InvoiceItem {
  const rate = Number(product.salePrice || 0);
  const gstRate = Number(product.gstRate || 0);
  const taxable = rate * qty;
  const gstAmount = Math.round((taxable * gstRate) / 100);
  return {
    id: `EST-ITEM-${Date.now()}-${index}`,
    productId: product.id,
    productName: product.productName,
    packing: product.packing,
    hsn: product.hsn,
    batchNumber: product.batches?.[0]?.batchNumber || 'BATCH-2026',
    quantity: qty,
    rate,
    gstRate,
    discountAmount: 0,
    taxableAmount: taxable,
    gstAmount,
    total: taxable + gstAmount,
  };
}

export const EstimateView: React.FC<EstimateViewProps> = ({
  estimates,
  customers,
  products,
  settings,
  onSaveEstimate,
  onConvertToInvoice,
  onDeleteEstimate,
  initialNewOpen = false,
}) => {
  const { t, translateStatus } = useLanguage();
  const estT = t.estimate;
  const [searchTerm, setSearchTerm] = useState('');
  const [showBuilder, setShowBuilder] = useState(initialNewOpen);
  const [selectedEstimateForPdf, setSelectedEstimateForPdf] = useState<Estimate | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  // Builder Form State
  const [selectedCustId, setSelectedCustId] = useState(customers[0]?.id || '');
  const [validUntil, setValidUntil] = useState(
    new Date(Date.now() + 15 * 86400000).toISOString().split('T')[0]
  );
  const [estDiscount, setEstDiscount] = useState<number>(0);

  const selectedCust = customers.find((c) => c.id === selectedCustId) || customers[0];

  const [estItems, setEstItems] = useState<InvoiceItem[]>(() =>
    products[0] ? [buildEstimateItem(products[0], 10, 1)] : []
  );

  const handleUpdateItemProduct = (rowIndex: number, productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    setEstItems((prev) =>
      prev.map((item, idx) =>
        idx === rowIndex ? buildEstimateItem(product, item.quantity || 1, idx + 1) : item
      )
    );
  };

  const handleUpdateItemQtyRate = (
    rowIndex: number,
    field: 'quantity' | 'rate',
    rawValue: number
  ) => {
    const safeVal = Math.max(field === 'quantity' ? 1 : 0, Number(rawValue) || 0);
    setEstItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== rowIndex) return item;
        const quantity = field === 'quantity' ? safeVal : item.quantity;
        const rate = field === 'rate' ? safeVal : item.rate;
        const taxable = rate * quantity;
        const gstAmount = Math.round((taxable * item.gstRate) / 100);
        return {
          ...item,
          quantity,
          rate,
          taxableAmount: taxable,
          gstAmount,
          total: taxable + gstAmount,
        };
      })
    );
  };

  const handleAddItemRow = () => {
    if (!products.length) return;
    const nextProd = products[estItems.length % products.length] || products[0];
    setEstItems((prev) => [...prev, buildEstimateItem(nextProd, 5, prev.length + 1)]);
  };

  const handleRemoveItemRow = (rowIndex: number) => {
    if (estItems.length <= 1) return;
    setEstItems((prev) => prev.filter((_, idx) => idx !== rowIndex));
  };

  const liveSubtotal = estItems.reduce((sum, item) => sum + item.rate * item.quantity, 0);
  const liveDiscount = Math.min(liveSubtotal, Math.max(0, Number(estDiscount) || 0));
  const discountRatio = liveSubtotal > 0 ? (liveSubtotal - liveDiscount) / liveSubtotal : 1;
  const liveTaxAmt = Math.round(
    estItems.reduce((sum, item) => sum + item.gstAmount, 0) * discountRatio
  );
  const liveGrandTotal = Math.max(0, liveSubtotal - liveDiscount + liveTaxAmt);

  const handleSaveQuotation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCust || estItems.length === 0) return;

    const isInterState =
      selectedCust.state.toLowerCase() !== settings.state.toLowerCase();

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
      validUntil,
      items: estItems,
      subtotal: liveSubtotal,
      cgst: isInterState ? 0 : Math.round(liveTaxAmt / 2),
      sgst: isInterState ? 0 : liveTaxAmt - Math.round(liveTaxAmt / 2),
      igst: isInterState ? liveTaxAmt : 0,
      discount: liveDiscount,
      grandTotal: liveGrandTotal,
      status: 'Sent',
      salesmanId: selectedCust.assignedSalesmanId,
      salesmanName: selectedCust.assignedSalesmanName,
    };

    onSaveEstimate(newEstimate);
    setShowBuilder(false);
    setSelectedEstimateForPdf(newEstimate);
  };

  const handleDirectDownload = async (est: Estimate) => {
    setDownloadingId(est.id);
    try {
      await downloadEstimatePdf(est, settings);
    } finally {
      setDownloadingId(null);
    }
  };

  const filteredEstimates = estimates.filter(
    (e) =>
      e.estimateNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.customerFirmName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      e.customerName.toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Estimate Document & PDF Preview Modal */}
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
          <h2 className="text-xl font-black text-slate-900">{estT.title}</h2>
          <p className="text-xs text-slate-500">{estT.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => setShowBuilder(true)}
          className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center space-x-1.5 cursor-pointer self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{estT.newEstimate}</span>
        </button>
      </div>

      {showBuilder ? (
        /* Multi-Item Estimate Builder Form */
        <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
          <h3 className="text-base font-bold text-slate-900 pb-2 border-b border-slate-100">
            {estT.builderTitle}
          </h3>

          <form onSubmit={handleSaveQuotation} className="space-y-5 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="sm:col-span-2">
                <label className="block font-bold text-slate-700 mb-1">
                  {estT.customerDealer}
                </label>
                <select
                  value={selectedCustId}
                  onChange={(e) => setSelectedCustId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firmName} ({c.name}) - {c.state}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {estT.validUntilLabel}
                </label>
                <input
                  type="date"
                  value={validUntil}
                  onChange={(e) => setValidUntil(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800"
                />
              </div>
            </div>

            {/* Line Items */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-800">{estT.itemsHeading}</span>
                <button
                  type="button"
                  onClick={handleAddItemRow}
                  className="px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold rounded-xl border border-indigo-200 flex items-center space-x-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{estT.addItemRow}</span>
                </button>
              </div>

              <div className="space-y-2">
                {estItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="grid grid-cols-1 md:grid-cols-12 gap-2 items-center bg-slate-50 p-3 rounded-xl border border-slate-200"
                  >
                    <div className="md:col-span-5">
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        {estT.selectProductItem}
                      </label>
                      <select
                        value={item.productId}
                        onChange={(e) => handleUpdateItemProduct(idx, e.target.value)}
                        className="w-full p-2 bg-white border border-slate-200 rounded-lg font-semibold"
                      >
                        {products.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.productName} ({p.packing}) - ₹{p.salePrice}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        {estT.qtyLabel}
                      </label>
                      <input
                        type="number"
                        min={1}
                        value={item.quantity}
                        onChange={(e) =>
                          handleUpdateItemQtyRate(idx, 'quantity', Number(e.target.value))
                        }
                        className="w-full p-2 bg-white border border-slate-200 rounded-lg font-bold text-right"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-[10px] font-bold text-slate-500 mb-0.5">
                        {estT.rateLabel}
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={item.rate}
                        onChange={(e) =>
                          handleUpdateItemQtyRate(idx, 'rate', Number(e.target.value))
                        }
                        className="w-full p-2 bg-white border border-slate-200 rounded-lg font-bold text-right"
                      />
                    </div>

                    <div className="md:col-span-2 text-right">
                      <span className="block text-[10px] font-bold text-slate-500">
                        GST {item.gstRate}%
                      </span>
                      <span className="font-black text-slate-900 text-sm">
                        ₹{item.total.toLocaleString('en-IN')}
                      </span>
                    </div>

                    <div className="md:col-span-1 flex justify-end">
                      {estItems.length > 1 && (
                        <button
                          type="button"
                          onClick={() => handleRemoveItemRow(idx)}
                          className="p-2 text-red-500 hover:bg-red-50 rounded-lg cursor-pointer"
                          title={estT.removeRow}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Discount & Summary */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {estT.discountLabel}
                </label>
                <input
                  type="number"
                  min={0}
                  value={estDiscount}
                  onChange={(e) => setEstDiscount(Math.max(0, Number(e.target.value) || 0))}
                  className="w-full sm:w-56 p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>

              <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-3.5 space-y-1">
                <div className="flex justify-between text-slate-600">
                  <span>{estT.subtotalLabel}</span>
                  <span className="font-bold text-slate-900">
                    ₹{liveSubtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>{estT.gstEstimateLabel}</span>
                  <span className="font-bold text-slate-900">
                    ₹{liveTaxAmt.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between text-sm font-black text-indigo-900 pt-1 border-t border-indigo-200">
                  <span>{estT.thEstimatedAmount}</span>
                  <span>₹{liveGrandTotal.toLocaleString('en-IN')}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
              <button
                type="button"
                onClick={() => setShowBuilder(false)}
                className="px-4 py-2 text-slate-600 font-bold cursor-pointer"
              >
                {estT.cancel}
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl shadow-md cursor-pointer"
              >
                {estT.saveEstimate}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <>
          {/* Search Bar */}
          <div className="bg-white p-3.5 rounded-xl border border-slate-200 shadow-sm flex items-center justify-between gap-3">
            <div className="relative w-full sm:w-96">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={estT.searchPlaceholder}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-indigo-500 font-medium"
              />
            </div>
          </div>

          {/* Estimates Table */}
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
                  {filteredEstimates.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="p-8 text-center text-slate-400">
                        {estT.noEstimates}
                      </td>
                    </tr>
                  ) : (
                    filteredEstimates.map((est) => (
                      <tr key={est.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-3 font-extrabold text-indigo-900 font-mono">
                          <button
                            type="button"
                            onClick={() => setSelectedEstimateForPdf(est)}
                            className="hover:underline text-left cursor-pointer flex items-center space-x-1.5"
                          >
                            <span>{est.estimateNumber}</span>
                          </button>
                        </td>
                        <td className="p-3">
                          <div className="font-bold text-slate-900">{est.customerFirmName}</div>
                          <div className="text-[10px] text-slate-400">{est.customerName}</div>
                        </td>
                        <td className="p-3">
                          <div className="font-semibold text-slate-800">{est.date}</div>
                          <div className="text-[10px] text-slate-400">
                            {estT.validTo} {est.validUntil}
                          </div>
                        </td>
                        <td className="p-3 text-right font-black text-slate-900 text-sm tabular-nums">
                          ₹{Number(est.grandTotal || 0).toLocaleString('en-IN')}
                        </td>
                        <td className="p-3 text-center">
                          <span
                            className={`inline-block font-extrabold text-[10px] px-2 py-0.5 rounded-full ${
                              est.status === 'Converted'
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-indigo-100 text-indigo-800'
                            }`}
                          >
                            {translateStatus(est.status)}
                          </span>
                        </td>
                        <td className="p-3 text-center">
                          <div className="flex items-center justify-center flex-wrap gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedEstimateForPdf(est)}
                              className="px-2.5 py-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 font-bold text-xs rounded-xl transition-all inline-flex items-center space-x-1 cursor-pointer border border-indigo-200"
                              title={estT.pdfEstimate}
                            >
                              <Eye className="w-3.5 h-3.5 text-indigo-600" />
                              <span>{estT.openEstimate}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleDirectDownload(est)}
                              disabled={downloadingId === est.id}
                              className="p-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl border border-slate-200 transition-colors cursor-pointer"
                              title={estT.downloadPdfBtn}
                            >
                              <Download className="w-3.5 h-3.5" />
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

                            {onDeleteEstimate && (
                              <button
                                type="button"
                                onClick={() => onDeleteEstimate(est.id)}
                                className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                title={estT.removeRow}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};
