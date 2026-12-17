import React, { useState } from 'react';
import { Customer, Product, Invoice, InvoiceItem, CompanySettings, User, Salesman } from '../../types';
import { db } from '../../services/db';
import { 
  Plus, 
  Trash2, 
  ArrowLeft, 
  Save, 
  Calculator, 
  User as UserIcon, 
  Package, 
  AlertCircle,
  Search,
  Scan,
  UserPlus,
  X
} from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface InvoiceBuilderProps {
  customers: Customer[];
  products: Product[];
  settings: CompanySettings;
  currentUser: User;
  salesmen?: Salesman[];
  onSaveInvoice: (invoice: Invoice) => void;
  onCancel: () => void;
  onAddCustomer?: (customer: Customer) => void;
}

export const InvoiceBuilder: React.FC<InvoiceBuilderProps> = ({
  customers: initialCustomers,
  products,
  settings,
  currentUser,
  salesmen = [],
  onSaveInvoice,
  onCancel,
  onAddCustomer
}) => {
  const { t, translatePaymentMode } = useLanguage();
  // Local Customers State (allows on-the-fly customer creation)
  const [customerList, setCustomerList] = useState<Customer[]>(initialCustomers);
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(initialCustomers[0]?.id || '');
  const selectedCustomer = customerList.find(c => c.id === selectedCustomerId) || customerList[0];

  // Salesman Attribution
  const [selectedSalesmanId, setSelectedSalesmanId] = useState<string>(
    initialCustomers[0]?.assignedSalesmanId || salesmen.find(s => s.active)?.id || ''
  );

  // Header Details
  const [invoiceNumber, setInvoiceNumber] = useState<string>('MCS250001');
  const [invoiceDate, setInvoiceDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [paymentMode, setPaymentMode] = useState<'Cash' | 'UPI' | 'Bank Transfer' | 'Cheque' | 'Credit'>('UPI');
  const [paymentReceived, setPaymentReceived] = useState<number>(0);
  const [notes, setNotes] = useState<string>('Standard GST Tax Invoice - Micro Crop Science');

  // Customer Search & Add Modal States
  const [showCustomerSearchModal, setShowCustomerSearchModal] = useState<boolean>(false);
  const [customerSearchQuery, setCustomerSearchQuery] = useState<string>('');
  const [customerSearchFilter, setCustomerSearchFilter] = useState<'all' | 'name' | 'mobile' | 'gstin'>('all');

  const [showAddCustomerModal, setShowAddCustomerModal] = useState<boolean>(false);
  const [newCustomerForm, setNewCustomerForm] = useState({
    firmName: '',
    name: '',
    gstin: '23ABCDE1234A1Z5',
    mobile: '',
    address: 'Main Market, Agro Hub',
    district: 'Indore',
    state: 'Madhya Pradesh',
    pincode: '452001',
    creditLimit: 250000
  });

  // Product Master Quick Search & Barcode Scanner States
  const [showProductCatalogModal, setShowProductCatalogModal] = useState<boolean>(false);
  const [showBarcodeScannerModal, setShowBarcodeScannerModal] = useState<boolean>(false);
  const [productSearchQuery, setProductSearchQuery] = useState<string>('');
  const [productSearchCategory, setProductSearchCategory] = useState<string>('All');
  const [scannedBarcode, setScannedBarcode] = useState<string>('');

  // Line Items State
  const defaultProd = products.find(p => p.productName.includes('Humic Acid')) || products[0];
  const [items, setItems] = useState<InvoiceItem[]>([
    {
      id: `ITEM-1`,
      productId: defaultProd?.id || 'PROD0001',
      productName: defaultProd?.productName || 'Humic Acid 6%',
      packing: defaultProd?.packing || '1 Litre',
      hsn: defaultProd?.hsn || '3808',
      batchNumber: defaultProd?.batches[0]?.batchNumber || 'MCS-B2026',
      expiryDate: defaultProd?.batches[0]?.expiryDate || '2028-05-01',
      quantity: 10,
      rate: 258,
      mrp: defaultProd?.mrp || 773,
      discountType: 'percent',
      discountValue: 5,
      discountAmount: 129, // 5% of 2580 = 129
      taxableAmount: 2451, // 2580 - 129 = 2451
      gstRate: 18,
      cgstAmount: 220.59,
      sgstAmount: 220.59,
      gstAmount: 441.18,
      total: 2892.18
    }
  ]);

  // Recalculate item financials cleanly
  const calculateItemTotals = (
    qty: number,
    rate: number,
    gstRate: number,
    discType: 'percent' | 'amount' = 'percent',
    discVal: number = 0
  ) => {
    const validQty = Math.max(1, qty);
    const validRate = Math.max(0, rate);
    const subtotal = validQty * validRate;

    let discAmt = 0;
    if (discType === 'percent') {
      discAmt = Math.round((subtotal * (discVal || 0)) / 100);
    } else {
      discAmt = Math.min(subtotal, discVal || 0);
    }

    const taxable = Math.max(0, subtotal - discAmt);
    const totalGst = Number(((taxable * gstRate) / 100).toFixed(2));
    const cgstAmt = Number((totalGst / 2).toFixed(2));
    const sgstAmt = Number((totalGst - cgstAmt).toFixed(2));
    const grandItemTotal = Number((taxable + totalGst).toFixed(2));

    return {
      quantity: validQty,
      rate: validRate,
      discountType: discType,
      discountValue: discVal,
      discountAmount: discAmt,
      taxableAmount: taxable,
      gstAmount: totalGst,
      cgstAmount: cgstAmt,
      sgstAmount: sgstAmt,
      total: grandItemTotal
    };
  };

  const handleProductSelect = (index: number, productId: string) => {
    const prod = products.find(p => p.id === productId);
    if (!prod) return;

    const newItems = [...items];
    const current = newItems[index];
    const calculated = calculateItemTotals(
      current.quantity,
      prod.salePrice,
      prod.gstRate,
      current.discountType || 'percent',
      current.discountValue || 0
    );

    newItems[index] = {
      ...current,
      productId: prod.id,
      productName: prod.productName,
      packing: prod.packing,
      hsn: prod.hsn,
      batchNumber: prod.batches[0]?.batchNumber || 'MCS-B2026',
      expiryDate: prod.batches[0]?.expiryDate || '2028-05-01',
      mrp: prod.mrp,
      gstRate: prod.gstRate,
      ...calculated
    };
    setItems(newItems);
  };

  const handleQuantityChange = (index: number, newQty: number) => {
    const newItems = [...items];
    const item = newItems[index];
    const calculated = calculateItemTotals(
      newQty,
      item.rate,
      item.gstRate,
      item.discountType,
      item.discountValue
    );
    newItems[index] = { ...item, ...calculated };
    setItems(newItems);
  };

  const handleRateChange = (index: number, newRate: number) => {
    const newItems = [...items];
    const item = newItems[index];
    const calculated = calculateItemTotals(
      item.quantity,
      newRate,
      item.gstRate,
      item.discountType,
      item.discountValue
    );
    newItems[index] = { ...item, ...calculated };
    setItems(newItems);
  };

  const handleDiscountChange = (index: number, type: 'percent' | 'amount', val: number) => {
    const newItems = [...items];
    const item = newItems[index];
    const calculated = calculateItemTotals(
      item.quantity,
      item.rate,
      item.gstRate,
      type,
      val
    );
    newItems[index] = { ...item, ...calculated };
    setItems(newItems);
  };

  const addItemRow = (prodToInsert?: Product) => {
    const targetProd = prodToInsert || products[0];
    if (!targetProd) return;

    const calculated = calculateItemTotals(10, targetProd.salePrice, targetProd.gstRate, 'percent', 0);
    setItems([
      ...items,
      {
        id: `ITEM-${Date.now()}-${Math.random()}`,
        productId: targetProd.id,
        productName: targetProd.productName,
        packing: targetProd.packing,
        hsn: targetProd.hsn,
        batchNumber: targetProd.batches[0]?.batchNumber || 'MCS-B2026',
        expiryDate: targetProd.batches[0]?.expiryDate || '2028-05-01',
        mrp: targetProd.mrp,
        gstRate: targetProd.gstRate,
        ...calculated
      }
    ]);
  };

  const removeItemRow = (index: number) => {
    if (items.length <= 1) return;
    setItems(items.filter((_, i) => i !== index));
  };

  // Add new customer handler
  const handleAddNewCustomerSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerForm.firmName || !newCustomerForm.name || !newCustomerForm.mobile) {
      alert(t.invoiceBuilder.alertFillDealer);
      return;
    }

    const createdCust: Customer = {
      id: `CUST-${Date.now()}`,
      firmName: newCustomerForm.firmName,
      name: newCustomerForm.name,
      gstin: newCustomerForm.gstin || 'UNREGISTERED',
      mobile: newCustomerForm.mobile,
      address: newCustomerForm.address,
      district: newCustomerForm.district,
      state: newCustomerForm.state,
      pincode: newCustomerForm.pincode,
      creditLimit: newCustomerForm.creditLimit,
      outstanding: 0,
      createdDate: new Date().toISOString().split('T')[0]
    };

    // Save to DB and local state
    db.saveCustomer(createdCust);
    setCustomerList([createdCust, ...customerList]);
    setSelectedCustomerId(createdCust.id);
    if (onAddCustomer) onAddCustomer(createdCust);

    setShowAddCustomerModal(false);
    setNewCustomerForm({
      firmName: '',
      name: '',
      gstin: '23ABCDE1234A1Z5',
      mobile: '',
      address: 'Main Market, Agro Hub',
      district: 'Indore',
      state: 'Madhya Pradesh',
      pincode: '452001',
      creditLimit: 250000
    });
  };

  // Barcode Scanner Handler
  const handleSimulateBarcodeScan = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scannedBarcode) return;
    
    // Find matching product by HSN or ID or barcode prefix
    const foundProduct = products.find(p => 
      p.id.toLowerCase().includes(scannedBarcode.toLowerCase()) || 
      p.hsn.includes(scannedBarcode) || 
      p.productName.toLowerCase().includes(scannedBarcode.toLowerCase())
    ) || products[0];

    addItemRow(foundProduct);
    setShowBarcodeScannerModal(false);
    setScannedBarcode('');
  };

  // Totals Aggregations
  const isInterState = selectedCustomer?.state.toLowerCase() !== settings.state.toLowerCase();
  
  const rawSubtotal = items.reduce((sum, item) => sum + (item.rate * item.quantity), 0);
  const totalItemDiscounts = items.reduce((sum, item) => sum + (item.discountAmount || 0), 0);
  const taxableSubtotal = items.reduce((sum, item) => sum + (item.taxableAmount || (item.rate * item.quantity)), 0);
  const totalGstAmount = items.reduce((sum, item) => sum + item.gstAmount, 0);

  let cgst = 0;
  let sgst = 0;
  let igst = 0;

  if (isInterState) {
    igst = Number(totalGstAmount.toFixed(2));
  } else {
    cgst = Number((totalGstAmount / 2).toFixed(2));
    sgst = Number((totalGstAmount - cgst).toFixed(2));
  }

  const grandTotal = Number((taxableSubtotal + totalGstAmount).toFixed(2));

  // Submit Invoice Handler
  const handleSubmitInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCustomer) {
      alert(t.invoiceBuilder.alertSelectCustomer);
      return;
    }

    const paidAmt = paymentMode === 'Credit' ? paymentReceived : (paymentReceived || grandTotal);
    const balAmt = Math.max(0, Number((grandTotal - paidAmt).toFixed(2)));
    const invStatus = balAmt === 0 ? 'Paid' : paidAmt > 0 ? 'Partial' : 'Unpaid';

    const selectedSalesman = salesmen.find(s => s.id === selectedSalesmanId);

    const newInvoice: Invoice = {
      id: `INV-${Date.now()}`,
      invoiceNumber: invoiceNumber,
      customerId: selectedCustomer.id,
      customerName: selectedCustomer.name,
      customerFirmName: selectedCustomer.firmName,
      customerGstin: selectedCustomer.gstin,
      customerAddress: selectedCustomer.address,
      customerDistrict: selectedCustomer.district,
      customerState: selectedCustomer.state,
      date: invoiceDate,
      dueDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      items,
      subtotal: rawSubtotal,
      cgst,
      sgst,
      igst,
      discount: totalItemDiscounts,
      grandTotal,
      paidAmount: paidAmt,
      balanceAmount: balAmt,
      paymentMode,
      status: invStatus,
      notes,
      salesmanId: selectedSalesman?.id,
      salesmanName: selectedSalesman?.name,
      createdById: currentUser.id,
      createdByName: currentUser.name,
      isSyncedLocally: true
    };

    onSaveInvoice(newInvoice);
  };

  // Filtered customer list for modal
  const filteredCustomers = customerList.filter(c => {
    const q = customerSearchQuery.toLowerCase();
    if (!q) return true;
    if (customerSearchFilter === 'name') return c.firmName.toLowerCase().includes(q) || c.name.toLowerCase().includes(q);
    if (customerSearchFilter === 'mobile') return c.mobile.includes(q);
    if (customerSearchFilter === 'gstin') return c.gstin.toLowerCase().includes(q);
    return c.firmName.toLowerCase().includes(q) || c.name.toLowerCase().includes(q) || c.mobile.includes(q) || c.gstin.toLowerCase().includes(q);
  });

  // Filtered products list for catalog modal
  const filteredProducts = products.filter(p => {
    const q = productSearchQuery.toLowerCase();
    const matchesCat = productSearchCategory === 'All' || p.category === productSearchCategory;
    const matchesQ = !q || (
      p.productName.toLowerCase().includes(q) ||
      p.hsn.includes(q) ||
      p.category.toLowerCase().includes(q)
    );
    return matchesCat && matchesQ;
  });

  return (
    <div className="space-y-6 pb-12">
      
      {/* Top Banner & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between bg-white p-5 rounded-2xl border border-slate-200 shadow-sm gap-4">
        <div className="flex items-center space-x-3">
          <button
            onClick={onCancel}
            className="p-2 hover:bg-slate-100 rounded-xl text-slate-600 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center space-x-2">
              <span className="px-2.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[11px] font-black uppercase tracking-wider">
                MICRO CROP SCIENCE
              </span>
              <span className="text-xs text-slate-400">{t.invoiceBuilder.headerTag}</span>
            </div>
            <h1 className="text-xl font-black text-slate-900 mt-0.5">
              {t.invoiceBuilder.title}
            </h1>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            type="button"
            onClick={() => setShowBarcodeScannerModal(true)}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs rounded-xl transition-all flex items-center space-x-1.5 cursor-pointer"
          >
            <Scan className="w-4 h-4 text-emerald-700" />
            <span>{t.invoiceBuilder.scanBarcode}</span>
          </button>

          <button
            onClick={handleSubmitInvoice}
            className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-lg shadow-emerald-600/30 transition-all flex items-center space-x-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{t.invoiceBuilder.saveGenerate}</span>
          </button>
        </div>
      </div>

      {/* Main Form Grid */}
      <form onSubmit={handleSubmitInvoice} className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column (2 Cols): Invoice Metadata, Customer & Line Items */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Invoice Header Details Box */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.invoiceBuilder.companyName}</label>
                <input
                  type="text"
                  readOnly
                  value={settings.companyName}
                  className="w-full p-2.5 bg-emerald-50/60 border border-emerald-200 rounded-xl font-black text-emerald-950 text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.invoiceBuilder.invoiceNumber}</label>
                <input
                  type="text"
                  value={invoiceNumber}
                  onChange={(e) => setInvoiceNumber(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-black text-slate-900 text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.invoiceBuilder.invoiceDate}</label>
                <input
                  type="date"
                  value={invoiceDate}
                  onChange={(e) => setInvoiceDate(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 text-xs"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.invoiceBuilder.salesmanRep}</label>
                <select
                  value={selectedSalesmanId}
                  onChange={(e) => setSelectedSalesmanId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-900 text-xs outline-none"
                >
                  <option value="">{t.invoiceBuilder.directUnassigned}</option>
                  {salesmen.filter(s => s.active).map(s => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.territory})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Customer Selection Block */}
            <div className="pt-3 border-t border-slate-100 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-2 font-bold text-slate-900 text-sm">
                  <UserIcon className="w-4 h-4 text-emerald-600" />
                  <span>{t.invoiceBuilder.customerDetailsTitle}</span>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    type="button"
                    onClick={() => setShowCustomerSearchModal(true)}
                    className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg flex items-center space-x-1 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5" />
                    <span>{t.invoiceBuilder.searchDealer}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAddCustomerModal(true)}
                    className="px-3 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-lg border border-emerald-200 flex items-center space-x-1 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>{t.invoiceBuilder.addCustomer}</span>
                  </button>
                </div>
              </div>

              {/* Customer Dropdown */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-[11px] font-bold text-slate-500 mb-1">{t.invoiceBuilder.selectCustomer}</label>
                  <select
                    value={selectedCustomerId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setSelectedCustomerId(nextId);
                      const cust = customerList.find(c => c.id === nextId);
                      if (cust?.assignedSalesmanId) {
                        setSelectedSalesmanId(cust.assignedSalesmanId);
                      }
                    }}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-extrabold text-slate-900 text-xs outline-none"
                  >
                    {customerList.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.firmName} ({c.name}) - {c.district}, {c.state}
                      </option>
                    ))}
                  </select>
                </div>

                {selectedCustomer && (
                  <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs flex justify-between items-center">
                    <div>
                      <span className="font-extrabold text-slate-900 block">{selectedCustomer.firmName}</span>
                      <span className="text-slate-500 text-[11px] block">{selectedCustomer.address}, {selectedCustomer.district}</span>
                      <span className="text-slate-500 text-[10px]">{t.invoiceBuilder.mobile} {selectedCustomer.mobile}</span>
                    </div>
                    <div className="text-right">
                      <span className="font-mono font-extrabold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded text-[11px] block">
                        {t.invoiceBuilder.gstPrefix} {selectedCustomer.gstin}
                      </span>
                      <span className="text-[10px] text-slate-400 mt-1 block">
                        {isInterState ? t.invoiceBuilder.interStateLabel : t.invoiceBuilder.intraStateLabel}
                      </span>
                    </div>
                  </div>
                )}
              </div>

            </div>

          </div>

          {/* Product Cards & Line Items Container */}
          <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm space-y-4">
            
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <div className="flex items-center space-x-2 font-bold text-slate-900 text-sm">
                  <Package className="w-4 h-4 text-emerald-600" />
                  <span>{t.invoiceBuilder.productCardsTitle}</span>
                </div>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  {t.invoiceBuilder.productCardsSub}
                </p>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  type="button"
                  onClick={() => setShowProductCatalogModal(true)}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md flex items-center space-x-1.5 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{t.invoiceBuilder.addProductBtn}</span>
                </button>
              </div>
            </div>

            {/* Render Each Product Item as a Rich Live Interactive Card */}
            <div className="space-y-4">
              {items.map((item, index) => {
                const prodMaster = products.find(p => p.id === item.productId);
                return (
                  <div 
                    key={item.id}
                    className="p-4 bg-slate-50 rounded-2xl border border-slate-200 space-y-3 relative hover:border-emerald-300 transition-all"
                  >
                    
                    {/* Top Row: Product Selector & Remove */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-center space-x-3 flex-1">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 font-black text-xs flex items-center justify-center shrink-0">
                          {item.packing.includes('L') ? '1L' : item.packing.includes('500') ? '500m' : 'PKG'}
                        </div>
                        
                        <div className="flex-1">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">{t.invoiceBuilder.productLabel}</label>
                          <select
                            value={item.productId}
                            onChange={(e) => handleProductSelect(index, e.target.value)}
                            className="w-full p-2 bg-white border border-slate-200 rounded-xl font-black text-slate-900 text-sm outline-none"
                          >
                            {products.map(p => (
                              <option key={p.id} value={p.id}>
                                {p.productName} ({p.packing}) - {t.invoiceBuilder.stockPrefix} {p.stock} {t.invoiceBuilder.unitsLabel}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div className="flex items-center space-x-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => removeItemRow(index)}
                          disabled={items.length <= 1}
                          className="p-2 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-xl disabled:opacity-30 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {/* Middle Row: Product Metadata Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs pt-1 border-t border-slate-200/60">
                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block">{t.invoiceBuilder.packingLabel}</span>
                        <span className="font-extrabold text-slate-800">{item.packing}</span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block">{t.invoiceBuilder.rateLabel}</span>
                        <div className="flex items-center space-x-1">
                          <span className="font-bold text-slate-500">₹</span>
                          <input
                            type="number"
                            value={item.rate}
                            onChange={(e) => handleRateChange(index, Number(e.target.value))}
                            className="w-20 p-1 bg-white border border-slate-200 rounded font-black text-slate-900 text-xs text-right"
                          />
                        </div>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block">{t.invoiceBuilder.mrpLabel}</span>
                        <span className="font-bold text-slate-500 line-through">₹{item.mrp || (item.rate * 2.5)}</span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block">{t.invoiceBuilder.gstRateLabel}</span>
                        <span className="font-extrabold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded">
                          {item.gstRate}%
                        </span>
                      </div>

                      <div>
                        <span className="text-[10px] text-slate-400 font-bold block">{t.invoiceBuilder.stockAvailableLabel}</span>
                        <span className="font-bold text-slate-800">{prodMaster?.stock || 520} {t.invoiceBuilder.unitsLabel}</span>
                      </div>
                    </div>

                    {/* Controls Row: Quantity & Dealer Discount */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-white p-3 rounded-xl border border-slate-200 text-xs">
                      
                      {/* Quantity Controller (+ 10 -) */}
                      <div>
                        <label className="block text-[10px] font-bold text-slate-500 mb-1">{t.invoiceBuilder.quantityLabel}</label>
                        <div className="flex items-center space-x-2">
                          <button
                            type="button"
                            onClick={() => handleQuantityChange(index, Math.max(1, item.quantity - 1))}
                            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-black text-slate-800 flex items-center justify-center cursor-pointer"
                          >
                            -
                          </button>
                          
                          <input
                            type="number"
                            min={1}
                            value={item.quantity}
                            onChange={(e) => handleQuantityChange(index, Number(e.target.value))}
                            className="w-16 p-1.5 bg-slate-50 border border-slate-200 rounded-lg text-center font-black text-slate-900 text-sm"
                          />

                          <button
                            type="button"
                            onClick={() => handleQuantityChange(index, item.quantity + 1)}
                            className="w-8 h-8 rounded-lg bg-slate-100 hover:bg-slate-200 font-black text-slate-800 flex items-center justify-center cursor-pointer"
                          >
                            +
                          </button>

                          <div className="flex items-center space-x-1 pl-2">
                            <button
                              type="button"
                              onClick={() => handleQuantityChange(index, item.quantity + 5)}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 rounded cursor-pointer"
                            >
                              +5
                            </button>
                            <button
                              type="button"
                              onClick={() => handleQuantityChange(index, item.quantity + 10)}
                              className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-[10px] font-bold text-slate-700 rounded cursor-pointer"
                            >
                              +10
                            </button>
                          </div>
                        </div>
                      </div>

                      {/* Dealer Discount Selector (5% or ₹50) */}
                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="text-[10px] font-bold text-slate-500">{t.invoiceBuilder.dealerDiscountLabel}</label>
                          <div className="flex items-center space-x-1">
                            <button
                              type="button"
                              onClick={() => handleDiscountChange(index, 'percent', item.discountValue || 5)}
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${item.discountType === 'percent' ? 'bg-emerald-800 text-white' : 'bg-slate-100 text-slate-600'}`}
                            >
                              %
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDiscountChange(index, 'amount', item.discountValue || 50)}
                              className={`px-2 py-0.5 rounded text-[10px] font-extrabold ${item.discountType === 'amount' ? 'bg-emerald-800 text-white' : 'bg-slate-100 text-slate-600'}`}
                            >
                              ₹
                            </button>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2">
                          <input
                            type="number"
                            value={item.discountValue || 0}
                            onChange={(e) => handleDiscountChange(index, item.discountType || 'percent', Number(e.target.value))}
                            className="w-full p-1.5 bg-slate-50 border border-slate-200 rounded-lg text-right font-extrabold text-slate-900"
                            placeholder={item.discountType === 'percent' ? 'e.g. 5%' : 'e.g. ₹50'}
                          />
                          <span className="text-[10px] font-bold text-red-600 shrink-0">
                            (-₹{item.discountAmount})
                          </span>
                        </div>
                      </div>

                    </div>

                    {/* Live Total Card Breakdown for this item */}
                    <div className="bg-emerald-950 text-white p-3 rounded-xl flex flex-wrap items-center justify-between text-xs gap-2">
                      <div className="flex items-center space-x-4">
                        <div>
                          <span className="text-[9px] text-emerald-300 font-bold block uppercase">{t.invoiceBuilder.subtotal}</span>
                          <span className="font-extrabold">₹{(item.rate * item.quantity).toLocaleString('en-IN')}</span>
                        </div>

                        <div>
                          <span className="text-[9px] text-emerald-300 font-bold block uppercase">{t.invoiceBuilder.discount}</span>
                          <span className="font-extrabold text-red-300">-₹{item.discountAmount}</span>
                        </div>

                        <div>
                          <span className="text-[9px] text-emerald-300 font-bold block uppercase">{t.invoiceBuilder.taxable}</span>
                          <span className="font-extrabold">₹{item.taxableAmount?.toLocaleString('en-IN')}</span>
                        </div>

                        <div>
                          <span className="text-[9px] text-emerald-300 font-bold block uppercase">{t.invoiceBuilder.gst} ({item.gstRate}%)</span>
                          <span className="font-extrabold text-amber-300">₹{item.gstAmount}</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <span className="text-[9px] text-emerald-300 font-bold block uppercase">{t.invoiceBuilder.itemGrandTotal}</span>
                        <span className="text-base font-black text-emerald-400">₹{item.total.toLocaleString('en-IN')}</span>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>

            {/* Add More Product Button */}
            <button
              type="button"
              onClick={() => setShowProductCatalogModal(true)}
              className="w-full py-3 border-2 border-dashed border-slate-200 hover:border-emerald-500 rounded-2xl text-slate-600 hover:text-emerald-700 font-bold text-xs flex items-center justify-center space-x-2 transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{t.invoiceBuilder.addMoreProduct}</span>
            </button>

          </div>

        </div>

        {/* Right Column (1 Col): Live Invoice Summary & Receive Payment */}
        <div className="space-y-6">
          
          <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-xl space-y-4 border border-slate-800">
            
            <div className="flex items-center space-x-2 font-bold text-emerald-400 text-sm pb-2 border-b border-slate-800">
              <Calculator className="w-4 h-4" />
              <span>{t.invoiceBuilder.liveTaxSummary}</span>
            </div>

            {/* Live Financial Breakdown */}
            <div className="space-y-2 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>{t.invoiceBuilder.subtotalExclTax}</span>
                <span className="font-bold text-white">₹{rawSubtotal.toLocaleString('en-IN')}</span>
              </div>

              {totalItemDiscounts > 0 && (
                <div className="flex justify-between text-red-400 font-semibold">
                  <span>{t.invoiceBuilder.totalDiscountAllowed}</span>
                  <span>- ₹{totalItemDiscounts.toLocaleString('en-IN')}</span>
                </div>
              )}

              <div className="flex justify-between text-slate-300">
                <span>{t.invoiceBuilder.taxableValue}</span>
                <span className="font-bold text-white">₹{taxableSubtotal.toLocaleString('en-IN')}</span>
              </div>

              {isInterState ? (
                <div className="flex justify-between text-indigo-300 font-semibold">
                  <span>{t.invoiceBuilder.igst18}</span>
                  <span>₹{igst.toLocaleString('en-IN')}</span>
                </div>
              ) : (
                <>
                  <div className="flex justify-between text-slate-300">
                    <span>{t.invoiceBuilder.cgst9}</span>
                    <span>₹{cgst.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>{t.invoiceBuilder.sgst9}</span>
                    <span>₹{sgst.toLocaleString('en-IN')}</span>
                  </div>
                </>
              )}

              <div className="pt-3 border-t border-slate-800 flex justify-between items-center text-xl font-black text-emerald-400">
                <span>{t.invoiceBuilder.grandTotal}</span>
                <span>₹{grandTotal.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Receive Payment Options */}
            <div className="pt-3 border-t border-slate-800 space-y-3 text-xs">
              <span className="text-emerald-400 font-extrabold uppercase text-[11px] block">{t.invoiceBuilder.receivePaymentTitle}</span>
              
              <div>
                <label className="block text-slate-300 font-bold mb-1">{t.invoiceBuilder.paymentMode}</label>
                <div className="grid grid-cols-3 gap-1.5 mb-2">
                  {(['UPI', 'Cash', 'Cheque', 'Bank Transfer', 'Credit'] as const).map(mode => (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setPaymentMode(mode)}
                      className={`p-2 rounded-xl text-[11px] font-extrabold border transition-all cursor-pointer ${
                        paymentMode === mode 
                          ? 'bg-emerald-500 text-slate-950 border-emerald-400 shadow-md' 
                          : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
                      }`}
                    >
                      {translatePaymentMode(mode)}
                    </button>
                  ))}
                </div>
              </div>

              {paymentMode === 'Credit' && (
                <div className="p-3 bg-amber-950/80 border border-amber-600/50 rounded-xl text-amber-200 text-[11px] space-y-1">
                  <div className="font-extrabold flex items-center space-x-1">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                    <span>{t.invoiceBuilder.creditSelected}</span>
                  </div>
                  <p>{t.invoiceBuilder.creditUpdateNote} ({selectedCustomer?.firmName}).</p>
                </div>
              )}

              <div>
                <label className="block text-slate-300 font-bold mb-1">{t.invoiceBuilder.amountReceivedNow}</label>
                <input
                  type="number"
                  value={paymentReceived}
                  onChange={(e) => setPaymentReceived(Number(e.target.value))}
                  placeholder={`${t.invoiceBuilder.defaultPrefix} ₹${grandTotal}`}
                  className="w-full p-2.5 bg-slate-800 border border-slate-700 rounded-xl text-right font-extrabold text-white outline-none"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-bold mb-1">{t.invoiceBuilder.invoiceNotes}</label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  rows={2}
                  className="w-full p-2 bg-slate-800 border border-slate-700 rounded-xl text-slate-200 outline-none text-xs"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-xs rounded-xl shadow-xl transition-all cursor-pointer"
            >
              {t.invoiceBuilder.savePrintBtn}
            </button>
          </div>

        </div>

      </form>

      {/* Customer Search / Selection Modal */}
      {showCustomerSearchModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white max-w-xl w-full rounded-2xl p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">{t.invoiceBuilder.searchDealerModalTitle}</h3>
                <p className="text-xs text-slate-500">{t.invoiceBuilder.searchDealerModalSub}</p>
              </div>
              <button 
                onClick={() => setShowCustomerSearchModal(false)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Filter Tabs & Search Bar */}
            <div className="space-y-2">
              <div className="flex space-x-1 bg-slate-100 p-1 rounded-xl text-xs font-bold">
                {(['all', 'name', 'mobile', 'gstin'] as const).map(filter => (
                  <button
                    key={filter}
                    type="button"
                    onClick={() => setCustomerSearchFilter(filter)}
                    className={`flex-1 py-1.5 rounded-lg capitalize transition-all ${
                      customerSearchFilter === filter ? 'bg-white text-emerald-800 shadow-sm' : 'text-slate-600'
                    }`}
                  >
                    {filter === 'all' ? t.invoiceBuilder.filterAll : filter === 'name' ? t.invoiceBuilder.filterName : filter === 'mobile' ? t.invoiceBuilder.filterMobile : t.invoiceBuilder.filterGst}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={customerSearchQuery}
                  onChange={(e) => setCustomerSearchQuery(e.target.value)}
                  placeholder={t.invoiceBuilder.searchDealerInput}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none"
                />
              </div>
            </div>

            {/* Customer List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {filteredCustomers.map(cust => (
                <div
                  key={cust.id}
                  onClick={() => {
                    setSelectedCustomerId(cust.id);
                    if (cust.assignedSalesmanId) {
                      setSelectedSalesmanId(cust.assignedSalesmanId);
                    }
                    setShowCustomerSearchModal(false);
                  }}
                  className={`p-3 rounded-xl border text-xs cursor-pointer flex justify-between items-center transition-all ${
                    selectedCustomerId === cust.id 
                      ? 'bg-emerald-50 border-emerald-300' 
                      : 'bg-slate-50 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div>
                    <span className="font-black text-slate-900 block text-sm">{cust.firmName}</span>
                    <span className="text-slate-600 block">{t.invoiceBuilder.propPrefix} {cust.name} • {t.invoiceBuilder.mobile} {cust.mobile}</span>
                    <span className="text-slate-400 text-[10px]">{cust.address}, {cust.district}</span>
                  </div>

                  <div className="text-right shrink-0">
                    <span className="font-mono font-bold text-emerald-800 bg-emerald-100 px-2 py-0.5 rounded block text-[10px]">
                      {t.invoiceBuilder.gstPrefix} {cust.gstin}
                    </span>
                    <span className="text-[10px] text-slate-500 mt-1 block">
                      {t.invoiceBuilder.outstandingPrefix} ₹{cust.outstanding.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-between items-center text-xs">
              <button
                type="button"
                onClick={() => {
                  setShowCustomerSearchModal(false);
                  setShowAddCustomerModal(true);
                }}
                className="text-emerald-700 font-bold hover:underline"
              >
                {t.invoiceBuilder.addNewDealerLink}
              </button>
              <button
                type="button"
                onClick={() => setShowCustomerSearchModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl"
              >
                {t.invoiceBuilder.close}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add New Customer Modal */}
      {showAddCustomerModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white max-w-lg w-full rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">{t.invoiceBuilder.addCustomerModalTitle}</h3>
                <p className="text-xs text-slate-500">{t.invoiceBuilder.addCustomerModalSub}</p>
              </div>
              <button 
                onClick={() => setShowAddCustomerModal(false)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddNewCustomerSubmit} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.invoiceBuilder.dealerFirmName}</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Sharma Traders"
                    value={newCustomerForm.firmName}
                    onChange={(e) => setNewCustomerForm({ ...newCustomerForm, firmName: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.invoiceBuilder.proprietorName}</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Ramesh Sharma"
                    value={newCustomerForm.name}
                    onChange={(e) => setNewCustomerForm({ ...newCustomerForm, name: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.invoiceBuilder.gstNumber}</label>
                  <input
                    type="text"
                    placeholder="23ABCDE1234A1Z5"
                    value={newCustomerForm.gstin}
                    onChange={(e) => setNewCustomerForm({ ...newCustomerForm, gstin: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono uppercase"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.invoiceBuilder.mobileNumber}</label>
                  <input
                    type="tel"
                    required
                    placeholder="98260XXXXX"
                    value={newCustomerForm.mobile}
                    onChange={(e) => setNewCustomerForm({ ...newCustomerForm, mobile: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.invoiceBuilder.address}</label>
                <input
                  type="text"
                  value={newCustomerForm.address}
                  onChange={(e) => setNewCustomerForm({ ...newCustomerForm, address: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.invoiceBuilder.district}</label>
                  <input
                    type="text"
                    value={newCustomerForm.district}
                    onChange={(e) => setNewCustomerForm({ ...newCustomerForm, district: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.invoiceBuilder.state}</label>
                  <input
                    type="text"
                    value={newCustomerForm.state}
                    onChange={(e) => setNewCustomerForm({ ...newCustomerForm, state: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>

                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.invoiceBuilder.pincode}</label>
                  <input
                    type="text"
                    value={newCustomerForm.pincode}
                    onChange={(e) => setNewCustomerForm({ ...newCustomerForm, pincode: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-mono"
                  />
                </div>
              </div>

              <div className="pt-3 flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowAddCustomerModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl"
                >
                  {t.invoiceBuilder.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md"
                >
                  {t.invoiceBuilder.saveSelectDealer}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Product Catalog Modal (＋ Add Product) */}
      {showProductCatalogModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white max-w-2xl w-full rounded-2xl p-6 shadow-2xl space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <h3 className="text-base font-black text-slate-900">{t.invoiceBuilder.selectProductModalTitle}</h3>
                <p className="text-xs text-slate-500">{t.invoiceBuilder.selectProductModalSub}</p>
              </div>
              <button 
                onClick={() => setShowProductCatalogModal(false)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                <input
                  type="text"
                  value={productSearchQuery}
                  onChange={(e) => setProductSearchQuery(e.target.value)}
                  placeholder={t.invoiceBuilder.searchProductInput}
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-900 outline-none"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3 pr-1">
              {filteredProducts.map(p => (
                <div
                  key={p.id}
                  onClick={() => {
                    addItemRow(p);
                    setShowProductCatalogModal(false);
                  }}
                  className="p-3.5 bg-slate-50 hover:bg-emerald-50 rounded-xl border border-slate-200 hover:border-emerald-300 text-xs cursor-pointer transition-all space-y-2"
                >
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-extrabold text-slate-900 block text-sm">{p.productName}</span>
                      <span className="text-slate-500 font-medium">{t.invoiceBuilder.packingLabel}: {p.packing}</span>
                    </div>
                    <span className="bg-emerald-100 text-emerald-900 font-extrabold text-[10px] px-2 py-0.5 rounded">
                      ₹{p.salePrice}
                    </span>
                  </div>

                  <div className="flex justify-between text-[10px] text-slate-500 pt-1 border-t border-slate-200/50">
                    <span>HSN: {p.hsn}</span>
                    <span>{t.invoiceBuilder.gst}: {p.gstRate}%</span>
                    <span className="font-bold text-slate-700">{t.invoiceBuilder.stockPrefix} {p.stock}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setShowProductCatalogModal(false)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-xl text-xs"
              >
                {t.invoiceBuilder.done}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Barcode Scanner Simulator Modal */}
      {showBarcodeScannerModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white max-w-md w-full rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center space-x-2">
                <Scan className="w-5 h-5 text-emerald-600" />
                <h3 className="text-base font-black text-slate-900">{t.invoiceBuilder.barcodeModalTitle}</h3>
              </div>
              <button 
                onClick={() => setShowBarcodeScannerModal(false)}
                className="p-1 hover:bg-slate-100 rounded-lg text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="text-center p-6 bg-slate-900 text-white rounded-2xl space-y-3">
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 mx-auto flex items-center justify-center">
                <Scan className="w-8 h-8 animate-pulse" />
              </div>
              <h4 className="font-extrabold text-sm">{t.invoiceBuilder.scanBarcodeHeading}</h4>
              <p className="text-xs text-slate-400">{t.invoiceBuilder.scanBarcodeSub}</p>
            </div>

            <form onSubmit={handleSimulateBarcodeScan} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.invoiceBuilder.enterScanLabel}</label>
                <input
                  type="text"
                  autoFocus
                  placeholder="e.g. 3808 or NPK"
                  value={scannedBarcode}
                  onChange={(e) => setScannedBarcode(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold text-slate-900 text-sm"
                />
              </div>

              <div className="flex justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowBarcodeScannerModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 font-bold rounded-xl"
                >
                  {t.invoiceBuilder.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 text-white font-bold rounded-xl shadow-md"
                >
                  {t.invoiceBuilder.findAddProduct}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
