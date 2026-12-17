import React, { useState } from 'react';
import { Customer, Invoice, PaymentRecord, UserRole, Salesman } from '../../types';
import { 
  Users, 
  Plus, 
  Search, 
  FileText, 
  Wallet, 
  Phone, 
  X, 
  ArrowDownLeft,
  Filter
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface CustomerViewProps {
  customers: Customer[];
  invoices: Invoice[];
  payments: PaymentRecord[];
  salesmen?: Salesman[];
  onSaveCustomer: (customer: Customer) => void;
  onReceivePayment: (payment: PaymentRecord) => void;
  userRole: UserRole;
  initialAddOpen?: boolean;
  initialPaymentOpen?: boolean;
}

export const CustomerView: React.FC<CustomerViewProps> = ({
  customers,
  invoices,
  payments,
  salesmen = [],
  onSaveCustomer,
  onReceivePayment,
  userRole,
  initialAddOpen = false,
  initialPaymentOpen = false
}) => {
  const { t, translateStatus, translatePaymentMode } = useLanguage();
  const [searchTerm, setSearchTerm] = useState('');
  const [districtFilter, setDistrictFilter] = useState('ALL');
  
  // Modals
  const [showAddModal, setShowAddModal] = useState(initialAddOpen);
  const [showPaymentModal, setShowPaymentModal] = useState(initialPaymentOpen);
  const [selectedCustomerForLedger, setSelectedCustomerForLedger] = useState<Customer | null>(null);

  // Form States
  const [editingCust, setEditingCust] = useState<Partial<Customer>>({
    id: `CUST-${1000 + customers.length + 1}`,
    name: '',
    firmName: '',
    gstin: '',
    mobile: '',
    email: '',
    address: '',
    district: 'Surat',
    state: 'Gujarat',
    pincode: '395003',
    creditLimit: 100000,
    outstanding: 0,
    createdDate: new Date().toISOString().split('T')[0]
  });

  const [paymentForm, setPaymentForm] = useState({
    customerId: customers[0]?.id || '',
    amount: 10000,
    paymentMode: 'UPI' as const,
    referenceNo: '',
    notes: 'Payment towards outstanding balance'
  });

  const districtsList = Array.from(new Set(customers.map(c => c.district))).filter(Boolean);

  const filteredCustomers = customers.filter(c => {
    const matchesSearch = 
      c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.firmName.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.id.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.gstin.toLowerCase().includes(searchTerm.toLowerCase()) ||
      c.mobile.includes(searchTerm);
    
    const matchesDistrict = districtFilter === 'ALL' || c.district === districtFilter;

    return matchesSearch && matchesDistrict;
  });

  const handleSaveCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingCust.name || !editingCust.firmName || !editingCust.mobile) {
      alert(t.customer.alertMissingFields);
      return;
    }

    const selectedSalesman = salesmen.find(s => s.id === editingCust.assignedSalesmanId);

    const newCustomer: Customer = {
      id: editingCust.id || `CUST-${1000 + customers.length + 1}`,
      name: editingCust.name!,
      firmName: editingCust.firmName!,
      gstin: editingCust.gstin || '24AAACP0000A1Z0',
      mobile: editingCust.mobile!,
      email: editingCust.email,
      address: editingCust.address || 'GIDC Industrial Area',
      district: editingCust.district || 'Surat',
      state: editingCust.state || 'Gujarat',
      pincode: editingCust.pincode || '395003',
      creditLimit: Number(editingCust.creditLimit) || 100000,
      outstanding: Number(editingCust.outstanding) || 0,
      createdDate: editingCust.createdDate || new Date().toISOString().split('T')[0],
      assignedSalesmanId: selectedSalesman?.id,
      assignedSalesmanName: selectedSalesman?.name,
    };

    onSaveCustomer(newCustomer);
    setShowAddModal(false);
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetCust = customers.find(c => c.id === paymentForm.customerId);
    if (!targetCust) return;

    const newPayment: PaymentRecord = {
      id: `PMT-${Date.now()}`,
      receiptNo: `RCT/2026/${Math.floor(100 + Math.random() * 900)}`,
      customerId: targetCust.id,
      customerName: `${targetCust.name} (${targetCust.firmName})`,
      date: new Date().toISOString().split('T')[0],
      amount: Number(paymentForm.amount),
      paymentMode: paymentForm.paymentMode,
      referenceNo: paymentForm.referenceNo || `REF-${Math.floor(100000 + Math.random() * 900000)}`,
      notes: paymentForm.notes
    };

    onReceivePayment(newPayment);
    setShowPaymentModal(false);
  };

  return (
    <div className="space-y-6">
      
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-2 text-emerald-700 text-xs font-bold uppercase tracking-wider mb-1">
            <Users className="w-4 h-4" />
            <span>{t.customer.moduleTag}</span>
          </div>
          <h2 className="text-xl font-black text-slate-900">
            {t.customer.title}
          </h2>
          <p className="text-xs text-slate-500">
            {t.customer.subtitle}
          </p>
        </div>

        <div className="flex items-center space-x-2">
          <button
            onClick={() => setShowPaymentModal(true)}
            className="px-3.5 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center space-x-1.5 cursor-pointer"
          >
            <Wallet className="w-4 h-4" />
            <span>{t.customer.receivePayment}</span>
          </button>

          <button
            onClick={() => {
              setEditingCust({
                id: `CUST-${1000 + customers.length + 1}`,
                name: '',
                firmName: '',
                gstin: '',
                mobile: '',
                email: '',
                address: '',
                district: 'Surat',
                state: 'Gujarat',
                pincode: '395003',
                creditLimit: 100000,
                outstanding: 0,
                createdDate: new Date().toISOString().split('T')[0]
              });
              setShowAddModal(true);
            }}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md shadow-emerald-600/30 transition-all flex items-center space-x-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{t.customer.addNewCustomer}</span>
          </button>
        </div>
      </div>

      {/* Search & District Filter Controls */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t.customer.searchPlaceholder}
            className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none focus:bg-white focus:border-emerald-500 font-medium"
          />
        </div>

        <div className="flex items-center space-x-2 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400" />
          <span className="text-xs font-semibold text-slate-600">{t.customer.districtLabel}</span>
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl outline-none font-semibold text-slate-700"
          >
            <option value="ALL">{t.customer.allDistricts}</option>
            {districtsList.map(d => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Customer Table Required Fields: CustomerID, Name, FirmName, GSTIN, Mobile, Address, District, State, Pincode, CreditLimit, Outstanding, CreatedDate */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider">
                <th className="p-3">{t.customer.thCustomerId}</th>
                <th className="p-3">{t.customer.thFirmOwner}</th>
                <th className="p-3">{t.customer.thGstin}</th>
                <th className="p-3">{t.customer.thMobileAddress}</th>
                <th className="p-3">{t.customer.thLocation}</th>
                <th className="p-3 text-right">{t.customer.thCreditLimit}</th>
                <th className="p-3 text-right">{t.customer.thOutstanding}</th>
                <th className="p-3 text-center">{t.customer.thActions}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700">
              {filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400">
                    {t.customer.noCustomers}
                  </td>
                </tr>
              ) : (
                filteredCustomers.map((cust) => {
                  const isOverCredit = cust.outstanding > cust.creditLimit;
                  return (
                    <tr key={cust.id} className="hover:bg-slate-50 transition-colors">
                      <td className="p-3 font-extrabold text-emerald-800 whitespace-nowrap">
                        {cust.id}
                      </td>
                      <td className="p-3">
                        <div className="font-bold text-slate-900 text-sm">{cust.firmName}</div>
                        <div className="text-slate-500 font-medium">
                          {cust.name}
                          {cust.assignedSalesmanName ? ` · ${t.invoice.repPrefix} ${cust.assignedSalesmanName}` : ''}
                        </div>
                      </td>
                      <td className="p-3 font-mono font-bold text-slate-700">
                        {cust.gstin}
                      </td>
                      <td className="p-3">
                        <div className="flex items-center space-x-1 text-slate-900 font-semibold">
                          <Phone className="w-3 h-3 text-emerald-600" />
                          <span>{cust.mobile}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 truncate max-w-[180px]">
                          {cust.address}
                        </div>
                      </td>
                      <td className="p-3">
                        <div className="font-semibold text-slate-800">{cust.district}, {cust.state}</div>
                        <div className="text-[10px] text-slate-400">PIN: {cust.pincode}</div>
                      </td>
                      <td className="p-3 text-right font-bold text-slate-800 tabular-nums">
                        ₹{cust.creditLimit.toLocaleString('en-IN')}
                      </td>
                      <td className="p-3 text-right">
                        <div className={`font-black text-sm tabular-nums ${cust.outstanding > 0 ? 'text-amber-800' : 'text-emerald-700'}`}>
                          ₹{cust.outstanding.toLocaleString('en-IN')}
                        </div>
                        {isOverCredit && (
                          <span className="text-[9px] font-bold text-red-600 bg-red-50 px-1.5 py-0.2 rounded border border-red-200">
                            {t.customer.overLimit}
                          </span>
                        )}
                      </td>
                      <td className="p-3 text-center">
                        <div className="flex items-center justify-center space-x-2">
                          <button
                            onClick={() => setSelectedCustomerForLedger(cust)}
                            className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg transition-colors flex items-center space-x-1"
                            title={t.customer.ledger}
                          >
                            <FileText className="w-3.5 h-3.5 text-emerald-700" />
                            <span>{t.customer.ledger}</span>
                          </button>

                          <button
                            onClick={() => {
                              setEditingCust(cust);
                              setShowAddModal(true);
                            }}
                            className="px-2 py-1 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg"
                            title={t.customer.edit}
                          >
                            {t.customer.edit}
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

      {/* Modal: Add / Edit Customer Form */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-100">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900">
                {editingCust.id && customers.some(c => c.id === editingCust.id) ? t.customer.editProfileTitle : t.customer.addCustomerTitle}
              </h3>
              <button 
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveCustomerSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.customer.customerId}</label>
                  <input
                    type="text"
                    value={editingCust.id}
                    disabled
                    className="w-full p-2 bg-slate-100 border border-slate-200 rounded-xl font-mono text-slate-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.customer.gstinDigits}</label>
                  <input
                    type="text"
                    value={editingCust.gstin}
                    onChange={(e) => setEditingCust({ ...editingCust, gstin: e.target.value.toUpperCase() })}
                    placeholder="24AAACP1234A1Z5"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500 font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.customer.firmName}</label>
                  <input
                    type="text"
                    required
                    value={editingCust.firmName}
                    onChange={(e) => setEditingCust({ ...editingCust, firmName: e.target.value })}
                    placeholder="Patel Krishi Seva Kendra"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500 font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.customer.ownerContact}</label>
                  <input
                    type="text"
                    required
                    value={editingCust.name}
                    onChange={(e) => setEditingCust({ ...editingCust, name: e.target.value })}
                    placeholder="Ramesh Patel"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500 font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.customer.mobileNumber}</label>
                  <input
                    type="tel"
                    required
                    value={editingCust.mobile}
                    onChange={(e) => setEditingCust({ ...editingCust, mobile: e.target.value })}
                    placeholder="9825100201"
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500 font-semibold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.customer.creditLimit}</label>
                  <input
                    type="number"
                    value={editingCust.creditLimit}
                    onChange={(e) => setEditingCust({ ...editingCust, creditLimit: Number(e.target.value) })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500 font-semibold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.customer.address}</label>
                <input
                  type="text"
                  value={editingCust.address}
                  onChange={(e) => setEditingCust({ ...editingCust, address: e.target.value })}
                  placeholder="Main Market Road, APMC Yard"
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.customer.district}</label>
                  <input
                    type="text"
                    value={editingCust.district}
                    onChange={(e) => setEditingCust({ ...editingCust, district: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.customer.state}</label>
                  <input
                    type="text"
                    value={editingCust.state}
                    onChange={(e) => setEditingCust({ ...editingCust, state: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.customer.pincode}</label>
                  <input
                    type="text"
                    value={editingCust.pincode}
                    onChange={(e) => setEditingCust({ ...editingCust, pincode: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500"
                  />
                </div>
              </div>

              {salesmen.length > 0 && (
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.customer.assignedSalesman}</label>
                  <select
                    value={editingCust.assignedSalesmanId || ''}
                    onChange={(e) => setEditingCust({ ...editingCust, assignedSalesmanId: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500 font-semibold"
                  >
                    <option value="">{t.customer.unassigned}</option>
                    {salesmen.map(s => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.territory})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-slate-600 hover:bg-slate-100 rounded-xl font-bold"
                >
                  {t.customer.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-md"
                >
                  {t.customer.saveCustomer}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Receive Payment Form */}
      {showPaymentModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-slate-900 flex items-center space-x-2">
                <Wallet className="w-5 h-5 text-emerald-600" />
                <span>{t.customer.receivePayment}</span>
              </h3>
              <button onClick={() => setShowPaymentModal(false)} className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.customer.selectCustomer}</label>
                <select
                  value={paymentForm.customerId}
                  onChange={(e) => setPaymentForm({ ...paymentForm, customerId: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none font-bold text-slate-800"
                >
                  {customers.map(c => (
                    <option key={c.id} value={c.id}>
                      {c.firmName} ({c.name}) - {t.customer.balance} ₹{c.outstanding.toLocaleString('en-IN')}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.customer.amountReceived}</label>
                  <input
                    type="number"
                    required
                    value={paymentForm.amount}
                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: Number(e.target.value) })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none font-extrabold text-emerald-800 text-sm"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.customer.paymentMode}</label>
                  <select
                    value={paymentForm.paymentMode}
                    onChange={(e) => setPaymentForm({ ...paymentForm, paymentMode: e.target.value as any })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none font-semibold text-slate-800"
                  >
                    <option value="UPI">{translatePaymentMode('UPI')} / QR</option>
                    <option value="Cash">{translatePaymentMode('Cash')}</option>
                    <option value="Bank Transfer">{translatePaymentMode('Bank Transfer')} / NEFT</option>
                    <option value="Cheque">{translatePaymentMode('Cheque')}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.customer.transactionRef}</label>
                <input
                  type="text"
                  value={paymentForm.referenceNo}
                  onChange={(e) => setPaymentForm({ ...paymentForm, referenceNo: e.target.value })}
                  placeholder="UPI Transaction ID or Cheque No."
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.customer.notes}</label>
                <input
                  type="text"
                  value={paymentForm.notes}
                  onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowPaymentModal(false)}
                  className="px-4 py-2 text-slate-600 font-bold"
                >
                  {t.customer.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md"
                >
                  {t.customer.generateReceiptSave}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Detailed Customer Statement / Ledger */}
      {selectedCustomerForLedger && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 border border-slate-100 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div>
                <h3 className="text-base font-extrabold text-slate-900">
                  {t.customer.ledgerStatementTitle} {selectedCustomerForLedger.firmName}
                </h3>
                <p className="text-xs text-slate-500">
                  {t.customer.ownerPrefix} {selectedCustomerForLedger.name} • GSTIN: {selectedCustomerForLedger.gstin}
                </p>
              </div>
              <button 
                onClick={() => setSelectedCustomerForLedger(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs shrink-0">
              <div>
                <span className="text-slate-400 block">{t.customer.thCreditLimit}</span>
                <span className="font-extrabold text-slate-900 tabular-nums">₹{selectedCustomerForLedger.creditLimit.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-slate-400 block">{t.customer.currentOutstanding}</span>
                <span className="font-black text-amber-800 text-sm tabular-nums">₹{selectedCustomerForLedger.outstanding.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Invoices and Payments History */}
            <div className="overflow-y-auto space-y-2 flex-1 pr-1 text-xs">
              <div className="font-bold text-slate-700 uppercase tracking-wider text-[11px] mb-2">
                {t.customer.transactionHistory}
              </div>

              {invoices.filter(i => i.customerId === selectedCustomerForLedger.id).map(inv => (
                <div key={inv.id} className="p-3 bg-white border border-slate-200 rounded-xl flex items-center justify-between">
                  <div>
                    <div className="font-bold text-slate-900">
                      {t.customer.invoicePrefix}{inv.invoiceNumber}
                    </div>
                    <div className="text-[10px] text-slate-400">{inv.date} • {t.customer.modePrefix} {translatePaymentMode(inv.paymentMode)}</div>
                  </div>
                  <div className="text-right">
                    <span className="font-extrabold text-slate-900 tabular-nums">₹{inv.grandTotal.toLocaleString('en-IN')}</span>
                    <span className={`block text-[10px] font-bold ${inv.status === 'Paid' ? 'text-emerald-700' : 'text-amber-700'}`}>
                      {translateStatus(inv.status)} ({t.customer.paidPrefix} ₹{inv.paidAmount})
                    </span>
                  </div>
                </div>
              ))}

              {payments.filter(p => p.customerId === selectedCustomerForLedger.id).map(pmt => (
                <div key={pmt.id} className="p-3 bg-emerald-50/60 border border-emerald-200 rounded-xl flex items-center justify-between">
                  <div>
                    <div className="font-bold text-emerald-900 flex items-center space-x-1">
                      <ArrowDownLeft className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{t.customer.receiptPrefix}{pmt.receiptNo}</span>
                    </div>
                    <div className="text-[10px] text-emerald-700">{pmt.date} • {t.customer.refPrefix} {pmt.referenceNo}</div>
                  </div>
                  <div className="text-right">
                    <span className="font-extrabold text-emerald-800 text-sm tabular-nums">- ₹{pmt.amount.toLocaleString('en-IN')}</span>
                    <span className="block text-[10px] text-emerald-600">{t.customer.creditPaymentReceived}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-100 shrink-0">
              <button
                onClick={() => setSelectedCustomerForLedger(null)}
                className="px-4 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold"
              >
                {t.customer.closeStatement}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
