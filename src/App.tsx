import React, { useState, useEffect, useCallback } from 'react';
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
  SalesFollowUp,
} from './types';
import { db } from './services/db';
import {
  OnlineErpState,
  setApiSessionToken,
  loginAdminWithGoogleIdToken,
  loginStaffWithCredentials,
  fetchOnlineErpState,
  syncOnlineErpState,
} from './services/api';
import {
  initAuth,
  googleSignIn,
  googleLogout,
  subscribeGoogleAuth,
} from './services/googleAuth';
import { User as FirebaseUser } from 'firebase/auth';
import { LanguageProvider } from './i18n/LanguageContext';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { OnlineOnlyGate } from './components/common/OnlineOnlyGate';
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
import { GoogleWorkspaceView } from './components/workspace/GoogleWorkspaceView';
import { SettingsView } from './components/settings/SettingsView';
import { AdminView } from './components/admin/AdminView';

function AppContent() {
  const { isOnline, isChecking: isCheckingNetwork, recheckConnection } = useOnlineStatus();

  useEffect(() => {
    db.initStorage();
  }, []);

  // Auth & User State (ALWAYS starts logged out; no auto-login demo bypass)
  const [isLoggedIn, setIsLoggedIn] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<User>(() => db.getCurrentUser());
  const [allUsers, setAllUsers] = useState<User[]>(() => db.getUsers());
  const [loginError, setLoginError] = useState<string | null>(null);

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

  // Google Workspace Auth State (strict in-memory token)
  const [isCheckingGoogleAuth, setIsCheckingGoogleAuth] = useState<boolean>(true);
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(null);
  const [googleAccessToken, setGoogleAccessToken] = useState<string | null>(null);
  const [isGoogleSigningIn, setIsGoogleSigningIn] = useState<boolean>(false);
  const [googleAuthNotice, setGoogleAuthNotice] = useState<string | null>(null);

  useEffect(() => {
    const unsubAuth = initAuth(
      (usr, token) => {
        setGoogleUser(usr);
        setGoogleAccessToken(token);
        setIsCheckingGoogleAuth(false);
      },
      () => {
        setGoogleUser(null);
        setGoogleAccessToken(null);
        setIsCheckingGoogleAuth(false);
      }
    );
    const unsubToken = subscribeGoogleAuth((usr, token) => {
      setGoogleUser(usr);
      setGoogleAccessToken(token);
    });
    return () => {
      unsubAuth();
      unsubToken();
    };
  }, []);

  // Quick Action Modal Overrides
  const [initialNewInvoice, setInitialNewInvoice] = useState(false);
  const [initialNewEstimate, setInitialNewEstimate] = useState(false);
  const [initialAddCustomer, setInitialAddCustomer] = useState(false);
  const [initialReceivePayment, setInitialReceivePayment] = useState(false);
  const [initialAddFollowUp, setInitialAddFollowUp] = useState(false);

  const applyOnlineErpState = useCallback((erp: OnlineErpState, serverUsers?: User[]) => {
    setSettings(erp.settings);
    setCustomers(erp.customers);
    setProducts(erp.products);
    setInvoices(erp.invoices);
    setEstimates(erp.estimates);
    setPayments(erp.payments);
    setCropSchedules(erp.cropSchedules);
    setSalesmen(erp.salesmen);
    setFollowUps(erp.followUps);
    setSyncLogs(erp.syncLogs || []);
    if (serverUsers) {
      setAllUsers(serverUsers);
    }
    // Keep local PC backup snapshot up to date
    db.importBackupJSON(JSON.stringify(erp));
  }, []);

  const syncToCloud = useCallback(
    (action: string, overrides: Partial<OnlineErpState> = {}) => {
      const nextState: OnlineErpState = {
        settings: overrides.settings ?? settings,
        customers: overrides.customers ?? customers,
        products: overrides.products ?? products,
        invoices: overrides.invoices ?? invoices,
        estimates: overrides.estimates ?? estimates,
        payments: overrides.payments ?? payments,
        cropSchedules: overrides.cropSchedules ?? cropSchedules,
        salesmen: overrides.salesmen ?? salesmen,
        followUps: overrides.followUps ?? followUps,
        syncLogs: overrides.syncLogs ?? syncLogs,
      };
      void syncOnlineErpState(action, nextState)
        .then((res) => {
          if (res.erp) {
            applyOnlineErpState(res.erp);
          }
        })
        .catch((err) => {
          console.error('Online cloud sync failed:', err);
        });
    },
    [
      settings,
      customers,
      products,
      invoices,
      estimates,
      payments,
      cropSchedules,
      salesmen,
      followUps,
      syncLogs,
      applyOnlineErpState,
    ]
  );

  // Staff Login (Login ID + Password verified by server)
  const handleStaffLogin = async (loginId: string, password: string) => {
    setLoginError(null);
    const authRes = await loginStaffWithCredentials(loginId, password);
    setCurrentUser(authRes.user);
    db.setCurrentUser(authRes.user);
    const cloud = await fetchOnlineErpState();
    applyOnlineErpState(cloud.erp, cloud.users);
    setActiveTab('dashboard');
    setIsLoggedIn(true);
  };

  // Admin Login (Authorized Email verified via Google Firebase Auth + Server ID Token check)
  const handleAdminEmailLogin = async (emailHint: string) => {
    setIsGoogleSigningIn(true);
    setLoginError(null);
    setGoogleAuthNotice(null);
    try {
      const res = await googleSignIn(emailHint);
      if (!res) {
        throw new Error('Google sign-in was cancelled.');
      }
      const verified = await loginAdminWithGoogleIdToken(res.idToken);
      setGoogleUser(res.user);
      setGoogleAccessToken(res.accessToken);
      setCurrentUser(verified.user);
      db.setCurrentUser(verified.user);

      const cloud = await fetchOnlineErpState();
      applyOnlineErpState(cloud.erp, cloud.users);
      setActiveTab('dashboard');
      setIsLoggedIn(true);
    } catch (err) {
      await googleLogout().catch(() => undefined);
      setApiSessionToken(null);
      setGoogleUser(null);
      setGoogleAccessToken(null);
      setLoginError(
        (err as Error).message || 'Admin email verification failed. Please use your authorized Admin email.'
      );
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleLogout = () => {
    setApiSessionToken(null);
    void googleLogout();
    setGoogleUser(null);
    setGoogleAccessToken(null);
    setIsLoggedIn(false);
    setActiveTab('dashboard');
    setLoginError(null);
  };

  const handleManualSync = () => {
    void fetchOnlineErpState()
      .then((cloud) => {
        applyOnlineErpState(cloud.erp, cloud.users);
        db.addSyncLog('SYNC_ALL', 'Online cloud synchronization completed.');
        setSyncLogs(db.getSyncLogs());
      })
      .catch((err) => {
        console.error('Manual cloud sync error:', err);
      });
  };

  const handleSaveCustomer = (cust: Customer) => {
    const updated = db.saveCustomer(cust);
    const logs = db.getSyncLogs();
    setCustomers([...updated]);
    setSyncLogs(logs);
    syncToCloud('SAVE_CUSTOMER', { customers: updated, syncLogs: logs });
  };

  const handleSaveProduct = (prod: Product) => {
    const updated = db.saveProduct(prod);
    const logs = db.getSyncLogs();
    setProducts([...updated]);
    setSyncLogs(logs);
    syncToCloud('SAVE_PRODUCT', { products: updated, syncLogs: logs });
  };

  const handleSaveInvoice = (inv: Invoice) => {
    const result = db.saveInvoice(inv);
    const updatedCustomers = db.getCustomers();
    const logs = db.getSyncLogs();
    setInvoices([...result.invoices]);
    setProducts([...result.products]);
    setCustomers(updatedCustomers);
    setSyncLogs(logs);
    syncToCloud('SAVE_INVOICE', {
      invoices: result.invoices,
      products: result.products,
      customers: updatedCustomers,
      syncLogs: logs,
    });
  };

  const handleSaveEstimate = (est: Estimate) => {
    const updated = db.saveEstimate(est);
    const logs = db.getSyncLogs();
    setEstimates([...updated]);
    setSyncLogs(logs);
    syncToCloud('SAVE_ESTIMATE', { estimates: updated, syncLogs: logs });
  };

  const handleDeleteEstimate = (id: string) => {
    const updated = db.deleteEstimate(id);
    const logs = db.getSyncLogs();
    setEstimates([...updated]);
    setSyncLogs(logs);
    syncToCloud('DELETE_ESTIMATE', { estimates: updated, syncLogs: logs });
  };

  const handleConvertToInvoice = (est: Estimate) => {
    const customer = customers.find((c) => c.id === est.customerId);
    const salesmanId = est.salesmanId || customer?.assignedSalesmanId;
    const salesmanName =
      est.salesmanName ||
      customer?.assignedSalesmanName ||
      salesmen.find((s) => s.id === salesmanId)?.name;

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
      isSyncedLocally: false,
    };

    const invResult = db.saveInvoice(newInv);
    const updatedEsts = db.markEstimateConverted(est.id, newInv.id);
    const updatedCustomers = db.getCustomers();
    const logs = db.getSyncLogs();

    setInvoices([...invResult.invoices]);
    setProducts([...invResult.products]);
    setCustomers(updatedCustomers);
    setEstimates([...updatedEsts]);
    setSyncLogs(logs);

    syncToCloud('CONVERT_ESTIMATE', {
      invoices: invResult.invoices,
      products: invResult.products,
      customers: updatedCustomers,
      estimates: updatedEsts,
      syncLogs: logs,
    });

    setActiveTab('invoice');
  };

  const handleReceivePayment = (pmt: PaymentRecord) => {
    const res = db.savePayment(pmt);
    const logs = db.getSyncLogs();
    setPayments([...res.payments]);
    setCustomers([...res.customers]);
    setInvoices([...res.invoices]);
    setSyncLogs(logs);
    syncToCloud('SAVE_PAYMENT', {
      payments: res.payments,
      customers: res.customers,
      invoices: res.invoices,
      syncLogs: logs,
    });
  };

  const handleSaveSettings = (s: CompanySettings) => {
    db.saveSettings(s);
    const logs = db.getSyncLogs();
    setSettings(s);
    setSyncLogs(logs);
    syncToCloud('SETTINGS_SAVE', { settings: s, syncLogs: logs });
  };

  const handleSaveUsers = (usrs: User[]) => {
    db.saveUsers(usrs);
    setAllUsers(usrs);
  };

  const handleSaveSalesman = (salesman: Salesman) => {
    const updated = db.saveSalesman(salesman);
    const logs = db.getSyncLogs();
    setSalesmen([...updated]);
    setSyncLogs(logs);
    syncToCloud('SAVE_SALESMAN', { salesmen: updated, syncLogs: logs });
  };

  const handleSaveFollowUp = (followUp: SalesFollowUp) => {
    const updated = db.saveFollowUp(followUp);
    const logs = db.getSyncLogs();
    setFollowUps([...updated]);
    setSyncLogs(logs);
    syncToCloud('SAVE_FOLLOWUP', { followUps: updated, syncLogs: logs });
  };

  const handleDeleteFollowUp = (id: string) => {
    const updated = db.deleteFollowUp(id);
    setFollowUps([...updated]);
    syncToCloud('DELETE_FOLLOWUP', { followUps: updated });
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
      const nextSettings = db.getSettings();
      const nextCustomers = db.getCustomers();
      const nextProducts = db.getProducts();
      const nextInvoices = db.getInvoices();
      const nextEstimates = db.getEstimates();
      const nextPayments = db.getPayments();
      const nextCrops = db.getCropSchedules();
      const nextSalesmen = db.getSalesmen();
      const nextFollowUps = db.getFollowUps();
      const nextLogs = db.getSyncLogs();

      setSettings(nextSettings);
      setCustomers(nextCustomers);
      setProducts(nextProducts);
      setInvoices(nextInvoices);
      setEstimates(nextEstimates);
      setPayments(nextPayments);
      setCropSchedules(nextCrops);
      setSalesmen(nextSalesmen);
      setFollowUps(nextFollowUps);
      setSyncLogs(nextLogs);

      syncToCloud('IMPORT_BACKUP', {
        settings: nextSettings,
        customers: nextCustomers,
        products: nextProducts,
        invoices: nextInvoices,
        estimates: nextEstimates,
        payments: nextPayments,
        cropSchedules: nextCrops,
        salesmen: nextSalesmen,
        followUps: nextFollowUps,
        syncLogs: nextLogs,
      });
    }
  };

  const handleResetDemo = () => {
    db.resetToDemoData();
    syncToCloud('RESET_DEMO');
  };

  const handleWorkspaceConnect = async () => {
    setIsGoogleSigningIn(true);
    setGoogleAuthNotice(null);
    try {
      const res = await googleSignIn(currentUser.role === 'ADMIN' ? currentUser.email : undefined);
      if (res) {
        setGoogleUser(res.user);
        setGoogleAccessToken(res.accessToken);
      }
    } catch {
      setGoogleAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsGoogleSigningIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await googleLogout();
    setGoogleUser(null);
    setGoogleAccessToken(null);
  };

  const lowStockCount = products.filter((p) => p.stock <= p.minStockAlert).length;
  const unpaidInvoiceCount = invoices.filter((i) => i.status !== 'Paid').length;
  const pendingFollowUpsCount = followUps.filter(
    (f) => f.status === 'Pending' || f.status === 'Rescheduled'
  ).length;

  return (
    <>
      {!isOnline && (
        <OnlineOnlyGate
          isChecking={isCheckingNetwork}
          onRetry={() => void recheckConnection()}
        />
      )}

      {!isLoggedIn ? (
        <LoginScreen
          settings={settings}
          onStaffLogin={handleStaffLogin}
          onAdminEmailLogin={handleAdminEmailLogin}
          isGoogleSigningIn={isGoogleSigningIn}
          authError={loginError}
        />
      ) : (
        <div className="min-h-screen bg-slate-100 flex flex-col font-sans text-slate-800 antialiased selection:bg-emerald-500 selection:text-white">
          <Header
            currentUser={currentUser}
            isOnline={isOnline}
            onManualSync={handleManualSync}
            onLogout={handleLogout}
            toggleSidebar={() => setIsSidebarOpen(!isSidebarOpen)}
            settings={settings}
          />

          <div className="flex flex-1 max-w-7xl w-full mx-auto">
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
                <RoleGuard
                  currentRole={currentUser.role}
                  allowedRoles={[
                    'ADMIN',
                    'SALES_MANAGER',
                    'STOREKEEPER',
                    'BILLING_STAFF',
                    'ACCOUNTANT',
                  ]}
                >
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
                <RoleGuard
                  currentRole={currentUser.role}
                  allowedRoles={['ADMIN', 'SALES_MANAGER', 'BILLING_STAFF']}
                >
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
                <RoleGuard
                  currentRole={currentUser.role}
                  allowedRoles={['ADMIN', 'SALES_MANAGER', 'BILLING_STAFF', 'ACCOUNTANT']}
                >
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
                <RoleGuard
                  currentRole={currentUser.role}
                  allowedRoles={['ADMIN', 'SALES_MANAGER', 'BILLING_STAFF', 'ACCOUNTANT']}
                >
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
                <RoleGuard
                  currentRole={currentUser.role}
                  allowedRoles={['ADMIN', 'STOREKEEPER', 'SALES_MANAGER', 'BILLING_STAFF']}
                >
                  <ProductView
                    products={products}
                    onSaveProduct={handleSaveProduct}
                    userRole={currentUser.role}
                  />
                </RoleGuard>
              )}

              {activeTab === 'crops' && (
                <RoleGuard
                  currentRole={currentUser.role}
                  allowedRoles={['ADMIN', 'SALES_MANAGER', 'STOREKEEPER']}
                >
                  <CropYieldsView cropSchedules={cropSchedules} products={products} />
                </RoleGuard>
              )}

              {activeTab === 'reports' && (
                <RoleGuard
                  currentRole={currentUser.role}
                  allowedRoles={['ADMIN', 'SALES_MANAGER', 'ACCOUNTANT']}
                >
                  <ReportsView
                    invoices={invoices}
                    customers={customers}
                    products={products}
                    payments={payments}
                  />
                </RoleGuard>
              )}

              {activeTab === 'workspace' && (
                <RoleGuard
                  currentRole={currentUser.role}
                  allowedRoles={[
                    'ADMIN',
                    'SALES_MANAGER',
                    'STOREKEEPER',
                    'BILLING_STAFF',
                    'ACCOUNTANT',
                  ]}
                >
                  <GoogleWorkspaceView
                    googleUser={googleUser}
                    accessToken={googleAccessToken}
                    isCheckingAuth={isCheckingGoogleAuth}
                    authNotice={googleAuthNotice}
                    isSigningIn={isGoogleSigningIn}
                    onGoogleSignIn={() => void handleWorkspaceConnect()}
                    onGoogleSignOut={() => void handleGoogleSignOut()}
                    invoices={invoices}
                    estimates={estimates}
                    customers={customers}
                    settings={settings}
                    onImportBackup={handleImportBackup}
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
      )}
    </>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AppContent />
    </LanguageProvider>
  );
}
