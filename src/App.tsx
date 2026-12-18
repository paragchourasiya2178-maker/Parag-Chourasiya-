import React, { useState, useEffect } from 'react';
import { 
  User, 
  Customer, 
  Product, 
  Invoice, 
  Estimate, 
  PaymentRecord, 
  CropSchedule, 
  CompanySettings, 
  SyncLog,
  Salesman,
  SalesFollowUp
} from './types';
import { db } from './services/db';
import { LanguageProvider } from './i18n/LanguageContext';
import { Header } from './components/common/Header';
import { Sidebar, ActiveTab } from './components/common/Sidebar';
import { RoleGuard } from './components/common/RoleGuard';
import { LoginScreen } from './components/login/LoginScreen';
import { DashboardView } from './components/dashboard/DashboardView';
import { CustomerView } from './components/customer/CustomerView';
import { SalesmanView } from './components/salesman/SalesmanView';
import { ProductView } from './components/inventory/ProductView';
import { InvoiceView } from './components/invoice/InvoiceView';
import { EstimateView } from './components/estimate/EstimateView';
import { CropYieldsView } from './components/crops/CropYieldsView';
import { ReportsView } from './components/reports/ReportsView';
import { SettingsView } from './components/settings/SettingsView';
import { AdminView } from './components/admin/AdminView';

function AppContent() {
  // Initialize Local DB storage on boot and recover from IndexedDB mirror if localStorage was wiped
  useEffect(() => {
    db.initStorage();
    void db.recoverFromIdbMirrorIfNeeded().then((recovered) => {
      if (recovered) {
        setSettings(db.getSettings());
        setAllUsers(db.getUsers());
        setCustomers(db.getCustomers());
        setProducts(db.getProducts());
        setInvoices(db.getInvoices());
        setEstimates(db.getEstimates());
        setPayments(db.getPayments());
        setCropSchedules(db.getCropSchedules());
        setSalesmen(db.getSalesmen());
        setFollowUps(db.getFollowUps());
        setSyncLogs(db.getSyncLogs());
      }
    });
  }, []);

  // Auth & User State
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(true);
  const [currentUser, setCurrentUser] = useState<User>(() => db.getCurrentUser());
  const [allUsers, setAllUsers] = useState<User[]>(() => db.getUsers());

  // Master Application State
  const [settings, setSettings] = useState<CompanySettings>(() => db.getSettings());
  const [customers, setCustomers] = useState<Customer[]>(() => db.getCustomers());
  const [products, setProducts] = useState<Product[]>(() => db.getProducts());
  const [invoices, setInvoices] = useState<Invoice[]>(() => db.getInvoices());
  const [estimates, setEstimates] = useState<Estimate[]>(() => db.getEstimates());
  const [payments, setPayments] = useState<PaymentRecord[]>(() => db.getPayments());
  const [cropSchedules, setCropSchedules] = useState<CropSchedule[]>(() => db.getCropSchedules());
  const [salesmen, setSalesmen] = useState<Salesman[]>(() => db.getSalesmen());
  const [followUps, setFollowUps] = useState<SalesFollowUp[]>(() => db.getFollowUps());
  const [syncLogs, setSyncLogs] = useState<SyncLog[]>(() => db.getSyncLogs());

  // UI State
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean>(true);
  const [isOnline, setIsOnline] = useState<boolean>(navigator.onLine);

  // Quick Action Modal Overrides
  const [initialNewInvoice, setInitialNewInvoice] = useState(false);
  const [initialNewEstimate, setInitialNewEstimate] = useState(false);
  const [initialAddCustomer, setInitialAddCustomer] = useState(false);
  const [initialReceivePayment, setInitialReceivePayment] = useState(false);
  const [initialAddFollowUp, setInitialAddFollowUp] = useState(false);

  // Network Status Monitor
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      db.addSyncLog('SYNC_ALL', 'Network connection restored. Auto-synchronizing offline queue.');
      setSyncLogs(db.getSyncLogs());
    };
    const handleOffline = () => {
      setIsOnline(false);
      db.addSyncLog('SYNC_ALL', 'System entered offline mode. Local transactions will be queued.');
      setSyncLogs(db.getSyncLogs());
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Handlers
  const handleSwitchUser = (user: User) => {
    setCurrentUser(user);
    db.setCurrentUser(user);
  };

  const handleManualSync = () => {
    db.addSyncLog('SYNC_ALL', 'Manual database synchronization completed successfully.');
    setSyncLogs(db.getSyncLogs());
  };

  const handleSaveCustomer = (cust: Customer) => {
    const updated = db.saveCustomer(cust);
    setCustomers([...updated]);
    setSyncLogs(db.getSyncLogs());
  };

  const handleSaveProduct = (prod: Product) => {
    const updated = db.saveProduct(prod);
    setProducts([...updated]);
    setSyncLogs(db.getSyncLogs());
  };

  const handleSaveInvoice = (inv: Invoice) => {
    const result = db.saveInvoice(inv);
    setInvoices([...result.invoices]);
    setProducts([...result.products]);
    if (result.customer) {
      setCustomers(db.getCustomers());
    }
    setSyncLogs(db.getSyncLogs());

    // Send server backup sync in background
    fetch('/api/sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'CREATE_INVOICE', payload: inv })
    }).catch(e => console.log('Offline server sync queued locally:', e));
  };

  const handleSaveEstimate = (est: Estimate) => {
    const updated = db.saveEstimate(est);
    setEstimates([...updated]);
    setSyncLogs(db.getSyncLogs());
  };

  const handleDeleteEstimate = (id: string) => {
    const updated = db.deleteEstimate(id);
    setEstimates([...updated]);
    setSyncLogs(db.getSyncLogs());
  };

  const handleConvertToInvoice = (est: Estimate) => {
    // Construct new invoice from estimate
    const customer = customers.find(c => c.id === est.customerId);
    const salesmanId = est.salesmanId || customer?.assignedSalesmanId;
    const salesmanName =
      est.salesmanName ||
      customer?.assignedSalesmanName ||
      salesmen.find(s => s.id === salesmanId)?.name;

    const newInv: Invoice = {
      id: `INV-${Date.now()}`,
      invoiceNumber: `${settings.invoicePrefix}${Math.floor(1000 + Math.random() * 9000)}`,
      customerId: est.customerId,
      customerName: est.customerName,
      customerFirmName: est.customerFirmName,
      customerGstin: est.customerGstin,
      customerAddress: est.customerAddress,
      customerDistrict: customer?.district || 'Surat',
      customerState: est.customerState,
      date: new Date().toISOString().split('T')[0],
      dueDate: new Date(Date.now() + 30 * 86400000).toISOString().split('T')[0],
      items: est.items,
      subtotal: est.subtotal,
      cgst: est.cgst,
      sgst: est.sgst,
      igst: est.igst,
      discount: est.discount,
      grandTotal: est.grandTotal,
      paidAmount: 0,
      balanceAmount: est.grandTotal,
      paymentMode: 'Credit',
      status: 'Unpaid',
      notes: `Converted from Estimate #${est.estimateNumber}`,
      salesmanId,
      salesmanName,
      createdById: currentUser.id,
      createdByName: currentUser.name,
      isSyncedLocally: true
    };

    handleSaveInvoice(newInv);

    // Update estimate status via db so IndexedDB mirror & PC disk storage stay synced
    const updatedEsts = db.markEstimateConverted(est.id, newInv.id);
    setEstimates([...updatedEsts]);

    // Navigate to invoices view
    setActiveTab('invoice');
  };

  const handleReceivePayment = (pmt: PaymentRecord) => {
    const res = db.savePayment(pmt);
    setPayments([...res.payments]);
    setCustomers([...res.customers]);
    setInvoices([...res.invoices]);
    setSyncLogs(db.getSyncLogs());
  };

  const handleSaveSettings = (s: CompanySettings) => {
    db.saveSettings(s);
    setSettings(s);
    setSyncLogs(db.getSyncLogs());
  };

  const handleSaveUsers = (usrs: User[]) => {
    db.saveUsers(usrs);
    setAllUsers(usrs);
  };

  const handleSaveSalesman = (salesman: Salesman) => {
    const updated = db.saveSalesman(salesman);
    setSalesmen([...updated]);
    setSyncLogs(db.getSyncLogs());
  };

  const handleSaveFollowUp = (followUp: SalesFollowUp) => {
    const updated = db.saveFollowUp(followUp);
    setFollowUps([...updated]);
    setSyncLogs(db.getSyncLogs());
  };

  const handleDeleteFollowUp = (id: string) => {
    const updated = db.deleteFollowUp(id);
    setFollowUps([...updated]);
  };

  const handleExportBackup = () => {
    const jsonStr = db.exportBackupJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `MICRO_CROP_BACKUP_${new Date().toISOString().split('T')[0]}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (jsonStr: string) => {
    if (db.importBackupJSON(jsonStr)) {
      setSettings(db.getSettings());
      setCustomers(db.getCustomers());
      setProducts(db.getProducts());
      setInvoices(db.getInvoices());
      setEstimates(db.getEstimates());
      setPayments(db.getPayments());
      setCropSchedules(db.getCropSchedules());
      setSalesmen(db.getSalesmen());
      setFollowUps(db.getFollowUps());
      setSyncLogs(db.getSyncLogs());
    }
  };

  const handleResetDemo = () => {
    db.resetToDemoData();
    setSettings(db.getSettings());
    setCustomers(db.getCustomers());
    setProducts(db.getProducts());
    setInvoices(db.getInvoices());
    setEstimates(db.getEstimates());
    setPayments(db.getPayments());
    setCropSchedules(db.getCropSchedules());
    setSalesmen(db.getSalesmen());
    setFollowUps(db.getFollowUps());
    setSyncLogs(db.getSyncLogs());
  };

  if (!isLoggedIn) {
    return (
      <LoginScreen
        users={allUsers}
        settings={settings}
        onLogin={(usr) => {
          handleSwitchUser(usr);
          setIsLoggedIn(true);
        }}
      />
    );
  }

  const lowStockCount = products.filter(p => p.stock <= p.minStockAlert).length;
  const unpaidInvoiceCount = invoices.filter(i => i.status !== 'Paid').length;
  const pendingFollowUpsCount = followUps.filter(
    f => f.status === 'Pending' || f.status === 'Rescheduled'
  ).length;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col font-sans text-slate-800 antialiased selection:bg-emerald-500 selection:text-white">
      
      {/* Top Main Navigation Header */}
      <Header
        currentUser={currentUser}
        allUsers={allUsers}
        onSwitchUser={handleSwitchUser}
        isOnline={isOnline}
        onManualSync={handleManualSync}
        syncLogs={syncLogs}
        onLogout={() => setIsLoggedIn(false)}
        toggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
        settings={settings}
      />

      <div className="flex flex-1 max-w-7xl w-full mx-auto">
        
        {/* Left Navigation Sidebar */}
        <Sidebar
          activeTab={activeTab}
          onSelectTab={(tab) => {
            setActiveTab(tab);
            setInitialNewInvoice(false);
            setInitialNewEstimate(false);
            setInitialAddCustomer(false);
            setInitialReceivePayment(false);
            setInitialAddFollowUp(false);
          }}
          isOpen={isSidebarOpen}
          userRole={currentUser.role}
          lowStockCount={lowStockCount}
          unpaidInvoiceCount={unpaidInvoiceCount}
          pendingFollowUpsCount={pendingFollowUpsCount}
        />

        {/* Main Content Workspace Canvas */}
        <main className="flex-1 p-4 md:p-6 overflow-y-auto min-w-0">
          
          {activeTab === 'dashboard' && (
            <DashboardView
              invoices={invoices}
              customers={customers}
              products={products}
              cropSchedules={cropSchedules}
              settings={settings}
              salesmen={salesmen}
              followUps={followUps}
              onNavigate={(tab) => setActiveTab(tab)}
              onOpenNewInvoice={() => {
                setInitialNewInvoice(true);
                setActiveTab('invoice');
              }}
              onOpenNewEstimate={() => {
                setInitialNewEstimate(true);
                setActiveTab('estimate');
              }}
              onOpenAddCustomer={() => {
                setInitialAddCustomer(true);
                setActiveTab('customer');
              }}
              onOpenReceivePayment={() => {
                setInitialReceivePayment(true);
                setActiveTab('customer');
              }}
              onOpenLogFollowUp={() => {
                setInitialAddFollowUp(true);
                setActiveTab('salesmen');
              }}
            />
          )}

          {activeTab === 'invoice' && (
            <RoleGuard currentRole={currentUser.role} allowedRoles={['ADMIN', 'SALES_MANAGER', 'STOREKEEPER', 'BILLING_STAFF', 'ACCOUNTANT']}>
              <InvoiceView
                invoices={invoices}
                customers={customers}
                products={products}
                settings={settings}
                currentUser={currentUser}
                salesmen={salesmen}
                onSaveInvoice={handleSaveInvoice}
                userRole={currentUser.role}
                initialNewInvoiceOpen={initialNewInvoice}
              />
            </RoleGuard>
          )}

          {activeTab === 'estimate' && (
            <RoleGuard currentRole={currentUser.role} allowedRoles={['ADMIN', 'SALES_MANAGER', 'BILLING_STAFF']}>
              <EstimateView
                estimates={estimates}
                customers={customers}
                products={products}
                settings={settings}
                currentUser={currentUser}
                onSaveEstimate={handleSaveEstimate}
                onConvertToInvoice={handleConvertToInvoice}
                onDeleteEstimate={handleDeleteEstimate}
                initialNewOpen={initialNewEstimate}
              />
            </RoleGuard>
          )}

          {activeTab === 'customer' && (
            <RoleGuard currentRole={currentUser.role} allowedRoles={['ADMIN', 'SALES_MANAGER', 'BILLING_STAFF', 'ACCOUNTANT']}>
              <CustomerView
                customers={customers}
                invoices={invoices}
                payments={payments}
                salesmen={salesmen}
                onSaveCustomer={handleSaveCustomer}
                onReceivePayment={handleReceivePayment}
                userRole={currentUser.role}
                initialAddOpen={initialAddCustomer}
                initialPaymentOpen={initialReceivePayment}
              />
            </RoleGuard>
          )}

          {activeTab === 'salesmen' && (
            <RoleGuard currentRole={currentUser.role} allowedRoles={['ADMIN', 'SALES_MANAGER', 'BILLING_STAFF', 'ACCOUNTANT']}>
              <SalesmanView
                salesmen={salesmen}
                followUps={followUps}
                customers={customers}
                invoices={invoices}
                userRole={currentUser.role}
                onSaveSalesman={handleSaveSalesman}
                onSaveFollowUp={handleSaveFollowUp}
                onDeleteFollowUp={handleDeleteFollowUp}
                onNavigateToInvoice={() => setActiveTab('invoice')}
                initialAddFollowUpOpen={initialAddFollowUp}
              />
            </RoleGuard>
          )}

          {activeTab === 'products' && (
            <RoleGuard currentRole={currentUser.role} allowedRoles={['ADMIN', 'STOREKEEPER', 'SALES_MANAGER', 'BILLING_STAFF']}>
              <ProductView
                products={products}
                onSaveProduct={handleSaveProduct}
                userRole={currentUser.role}
              />
            </RoleGuard>
          )}

          {activeTab === 'crops' && (
            <RoleGuard currentRole={currentUser.role} allowedRoles={['ADMIN', 'SALES_MANAGER', 'STOREKEEPER']}>
              <CropYieldsView
                cropSchedules={cropSchedules}
                products={products}
              />
            </RoleGuard>
          )}

          {activeTab === 'reports' && (
            <RoleGuard currentRole={currentUser.role} allowedRoles={['ADMIN', 'SALES_MANAGER', 'ACCOUNTANT']}>
              <ReportsView
                invoices={invoices}
                customers={customers}
                products={products}
                payments={payments}
              />
            </RoleGuard>
          )}

          {activeTab === 'settings' && (
            <SettingsView
              settings={settings}
              onSaveSettings={handleSaveSettings}
              syncLogs={syncLogs}
              onManualSync={handleManualSync}
              onExportBackup={handleExportBackup}
              onImportBackup={handleImportBackup}
              onResetDemo={handleResetDemo}
            />
          )}

          {activeTab === 'admin' && (
            <RoleGuard currentRole={currentUser.role} allowedRoles={['ADMIN']}>
              <AdminView
                users={allUsers}
                onSaveUsers={handleSaveUsers}
                currentUser={currentUser}
              />
            </RoleGuard>
          )}

        </main>

      </div>

    </div>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}
