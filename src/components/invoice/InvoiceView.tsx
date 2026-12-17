import React, { useState } from 'react';
import { Invoice, Customer, Product, CompanySettings, User, UserRole, Salesman } from '../../types';
import { GstInvoicePrint } from './GstInvoicePrint';
import { InvoiceBuilder } from './InvoiceBuilder';
import { PdfPreviewModal } from './PdfPreviewModal';
import { useLanguage } from '../../i18n/LanguageContext';
import { 
  FileText, 
  Plus, 
  Search, 
  Filter, 
  Printer
} from 'lucide-react';

interface InvoiceViewProps {
  invoices: Invoice[];
  customers: Customer[];
  products: Product[];
  settings: CompanySettings;
  currentUser: User;
  salesmen?: Salesman[];
  onSaveInvoice: (invoice: Invoice) => void;
  userRole: UserRole;
  initialNewInvoiceOpen?: boolean;
}

export const InvoiceView: React.FC<InvoiceViewProps> = ({
  invoices,
  customers,
  products,
  settings,
  currentUser,
  salesmen = [],
  onSaveInvoice,
  userRole,
  initialNewInvoiceOpen = false
}) => {
  const { t, translateStatus, translatePaymentMode } = useLanguage();
  const invT = t.invoice;
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  
  const [isCreatingInvoice, setIsCreatingInvoice] = useState(initialNewInvoiceOpen);
  const [selectedInvoiceForPrint, setSelectedInvoiceForPrint] = useState<Invoice | null>(null);
  const [selectedInvoiceForVectorPdf, setSelectedInvoiceForVectorPdf] = useState<Invoice | null>(null);

  const filteredInvoices = invoices.filter(inv => {
    const matchesSearch = 
      inv.invoiceNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.customerFirmName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      inv.id.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = statusFilter === 'ALL' || inv.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  if (isCreatingInvoice) {
    return (
      <InvoiceBuilder
        customers={customers}
        products={products}
        settings={settings}
        currentUser={currentUser}
        salesmen={salesmen}
        onSaveInvoice={(newInv) => {
          onSaveInvoice(newInv);
          setIsCreatingInvoice(false);
          setSelectedInvoiceForPrint(newInv);
        }}
        onCancel={() => setIsCreatingInvoice(false)}
      />
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Printable GST Tax Invoice Modal */}
      {selectedInvoiceForPrint && (
        <GstInvoicePrint
          invoice={selectedInvoiceForPrint}
          settings={settings}
          onClose={() => setSelectedInvoiceForPrint(null)}
        />
      )}

      {/* Vector PDF Preview Modal */}
      {selectedInvoiceForVectorPdf && (
        <PdfPreviewModal
          document={selectedInvoiceForVectorPdf}
          type="invoice"
          settings={settings}
          onClose={() => setSelectedInvoiceForVectorPdf(null)}
        />
      )}

      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-2 text-emerald-700 text-xs font-bold uppercase tracking-wider mb-1">
            <FileText className="w-4 h-4" />
            <span>{invT.moduleTag}</span>
          </div>
          <h2 className="text-xl font-black text-slate-900">
            {invT.title}
          </h2>
          <p className="text-xs text-slate-500">
            {invT.subtitle}
          </p>
        </div>

        <button
          onClick={() => setIsCreatingInvoice(true)}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md shadow-emerald-600/30 transition-all flex items-center space-x-1.5 cursor-pointer self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>{invT.newInvoiceBtn}</span>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={invT.searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-medium"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-semibold text-slate-600">{invT.statusLabel}</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none font-semibold text-slate-700"
          >
            <option value="ALL">{invT.allInvoices}</option>
            <option value="Paid">{translateStatus('Paid')}</option>
            <option value="Partial">{translateStatus('Partial')}</option>
            <option value="Unpaid">{translateStatus('Unpaid')}</option>
          </select>
        </div>
      </div>

      {/* Invoices List Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider">
                <th className="p-3">{invT.thInvoiceNumber}</th>
                <th className="p-3">{invT.thCustomerFirm}</th>
                <th className="p-3">{invT.thDate}</th>
                <th className="p-3 text-right">{invT.thSubtotal}</th>
                <th className="p-3 text-right">{invT.thTax}</th>
                <th className="p-3 text-right">{invT.thGrandTotal}</th>
                <th className="p-3 text-center">{invT.thPaymentMode}</th>
                <th className="p-3 text-center">{invT.thStatus}</th>
                <th className="p-3 text-center">{invT.thPrintView}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-8 text-center text-slate-400">
                    {invT.noInvoices}
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => {
                  const totalTax = inv.cgst + inv.sgst + inv.igst;
                  return (
                    <tr key={inv.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-extrabold text-emerald-800 font-mono whitespace-nowrap">
                        <div>{inv.invoiceNumber}</div>
                        {inv.salesmanName && (
                          <div className="text-[10px] font-sans font-semibold text-slate-500 mt-0.5">
                            {invT.repPrefix} {inv.salesmanName}
                          </div>
                        )}
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-slate-900">{inv.customerFirmName}</div>
                        <div className="text-[11px] text-slate-500">{inv.customerName} ({inv.customerState})</div>
                      </td>
                      <td className="p-3 whitespace-nowrap text-slate-600 font-semibold">
                        {inv.date}
                      </td>
                      <td className="p-3 text-right font-semibold text-slate-700 tabular-nums">
                        ₹{inv.subtotal.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3 text-right font-semibold text-slate-600 tabular-nums">
                        ₹{totalTax.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3 text-right font-black text-slate-900 text-sm tabular-nums">
                        ₹{inv.grandTotal.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3 text-center font-semibold text-slate-600">
                        {translatePaymentMode(inv.paymentMode)}
                      </td>
                      <td className="p-3 text-center">
                        <span className={`inline-block font-extrabold text-[10px] px-2 py-0.5 rounded-full ${
                          inv.status === 'Paid' ? 'bg-emerald-100 text-emerald-800' :
                          inv.status === 'Partial' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
                        }`}>
                          {translateStatus(inv.status)}
                        </span>
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center space-x-2">
                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceForVectorPdf(inv)}
                            className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-xl border border-emerald-200 transition-all inline-flex items-center space-x-1 cursor-pointer"
                            title={invT.pdfPreview}
                          >
                            <FileText className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{invT.pdfPreview}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedInvoiceForPrint(inv)}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg shadow-sm transition-all inline-flex items-center space-x-1.5 cursor-pointer"
                            title={invT.viewPrint}
                          >
                            <Printer className="w-3.5 h-3.5" />
                            <span>{invT.viewPrint}</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
};
