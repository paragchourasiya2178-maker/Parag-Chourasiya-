import { 
  CompanySettings, 
  Customer, 
  Product, 
  Invoice, 
  Estimate, 
  PaymentRecord, 
  CropSchedule, 
  User, 
  SyncLog,
  Salesman,
  SalesFollowUp
} from '../types';
import { 
  INITIAL_COMPANY_SETTINGS, 
  INITIAL_CUSTOMERS, 
  INITIAL_PRODUCTS, 
  INITIAL_INVOICES, 
  INITIAL_ESTIMATES, 
  INITIAL_PAYMENTS, 
  INITIAL_CROP_SCHEDULES, 
  INITIAL_USERS,
  INITIAL_SALESMEN,
  INITIAL_FOLLOWUPS,
  DEFAULT_COMPANY_LOGO
} from '../data/initialData';
import { pcStorage } from './pcStorage';

const STORAGE_KEYS = {
  SETTINGS: 'mcs_company_settings',
  USERS: 'mcs_users',
  CURRENT_USER: 'mcs_current_user',
  CUSTOMERS: 'mcs_customers',
  PRODUCTS: 'mcs_products',
  INVOICES: 'mcs_invoices',
  ESTIMATES: 'mcs_estimates',
  PAYMENTS: 'mcs_payments',
  CROPS: 'mcs_crop_schedules',
  SALESMEN: 'mcs_salesmen',
  FOLLOWUPS: 'mcs_followups',
  SYNC_LOGS: 'mcs_sync_logs',
  IS_OFFLINE: 'mcs_is_offline_override'
};

class LocalDatabase {
  // Initialize storage if missing
  public initStorage(): void {
    if (!localStorage.getItem(STORAGE_KEYS.SETTINGS)) {
      localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(INITIAL_COMPANY_SETTINGS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.USERS)) {
      localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.CURRENT_USER)) {
      localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(INITIAL_USERS[0])); // Default Admin
    }
    if (!localStorage.getItem(STORAGE_KEYS.CUSTOMERS)) {
      localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(INITIAL_CUSTOMERS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.PRODUCTS)) {
      localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(INITIAL_PRODUCTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.INVOICES)) {
      localStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(INITIAL_INVOICES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.ESTIMATES)) {
      localStorage.setItem(STORAGE_KEYS.ESTIMATES, JSON.stringify(INITIAL_ESTIMATES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.PAYMENTS)) {
      localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(INITIAL_PAYMENTS));
    }
    if (!localStorage.getItem(STORAGE_KEYS.CROPS)) {
      localStorage.setItem(STORAGE_KEYS.CROPS, JSON.stringify(INITIAL_CROP_SCHEDULES));
    }
    if (!localStorage.getItem(STORAGE_KEYS.SALESMEN)) {
      localStorage.setItem(STORAGE_KEYS.SALESMEN, JSON.stringify(INITIAL_SALESMEN));
    }
    if (!localStorage.getItem(STORAGE_KEYS.FOLLOWUPS)) {
      localStorage.setItem(STORAGE_KEYS.FOLLOWUPS, JSON.stringify(INITIAL_FOLLOWUPS));
    }

    // Non-destructive migration for existing demo records missing salesman attribution
    try {
      const storedInvoices = localStorage.getItem(STORAGE_KEYS.INVOICES);
      if (storedInvoices) {
        const parsedInvs: Invoice[] = JSON.parse(storedInvoices);
        let invChanged = false;
        const migratedInvs = parsedInvs.map(inv => {
          if (!inv.salesmanId) {
            const match = INITIAL_INVOICES.find(d => d.id === inv.id);
            if (match?.salesmanId) {
              invChanged = true;
              return { ...inv, salesmanId: match.salesmanId, salesmanName: match.salesmanName };
            }
          }
          return inv;
        });
        if (invChanged) {
          localStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(migratedInvs));
        }
      }

      const storedCusts = localStorage.getItem(STORAGE_KEYS.CUSTOMERS);
      if (storedCusts) {
        const parsedCusts: Customer[] = JSON.parse(storedCusts);
        let custChanged = false;
        const migratedCusts = parsedCusts.map(c => {
          if (!c.assignedSalesmanId) {
            const match = INITIAL_CUSTOMERS.find(d => d.id === c.id);
            if (match?.assignedSalesmanId) {
              custChanged = true;
              return {
                ...c,
                assignedSalesmanId: match.assignedSalesmanId,
                assignedSalesmanName: match.assignedSalesmanName
              };
            }
          }
          return c;
        });
        if (custChanged) {
          localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(migratedCusts));
        }
      }
    } catch {
      // Ignore storage migration parsing issues
    }

    if (!localStorage.getItem(STORAGE_KEYS.SYNC_LOGS)) {
      const initialLogs: SyncLog[] = [
        {
          id: 'SYNC-001',
          timestamp: new Date().toISOString(),
          action: 'SYNC_ALL',
          details: 'Local Database Initialized successfully with Master Records',
          status: 'SUCCESS'
        }
      ];
      localStorage.setItem(STORAGE_KEYS.SYNC_LOGS, JSON.stringify(initialLogs));
    }
    // Ensure initial IndexedDB mirror exists
    void pcStorage.getIdbMirror().then((existing) => {
      if (!existing) {
        void pcStorage.saveIdbMirror(this.exportBackupJSON());
      }
    });
  }

  /**
   * Checks IndexedDB mirror on boot and restores if localStorage appears wiped/empty
   * while a richer mirror snapshot exists.
   */
  public async recoverFromIdbMirrorIfNeeded(): Promise<boolean> {
    try {
      const mirror = await pcStorage.getIdbMirror();
      if (!mirror?.json) return false;

      const parsed = JSON.parse(mirror.json);
      const localInvoices = this.getInvoices();
      const localCustomers = this.getCustomers();
      const localEstimates = this.getEstimates();

      const looksLikePristineDemo =
        localInvoices.length <= INITIAL_INVOICES.length &&
        localCustomers.length <= INITIAL_CUSTOMERS.length &&
        localEstimates.length <= INITIAL_ESTIMATES.length;

      const mirrorHasMoreRecords =
        (Array.isArray(parsed.invoices) && parsed.invoices.length > localInvoices.length) ||
        (Array.isArray(parsed.customers) && parsed.customers.length > localCustomers.length) ||
        (Array.isArray(parsed.estimates) && parsed.estimates.length > localEstimates.length);

      if (looksLikePristineDemo && mirrorHasMoreRecords) {
        return this.importBackupJSON(mirror.json, false);
      }
      return false;
    } catch {
      return false;
    }
  }

  private triggerPcBackup(isCritical = false): void {
    pcStorage.scheduleAutoSync(() => this.exportBackupJSON(), isCritical);
  }

  // Getters
  public getSettings(): CompanySettings {
    const data = localStorage.getItem(STORAGE_KEYS.SETTINGS);
    if (!data) return INITIAL_COMPANY_SETTINGS;
    const parsed = JSON.parse(data) as Partial<CompanySettings>;
    return {
      ...INITIAL_COMPANY_SETTINGS,
      ...parsed,
      logoUrl: parsed.logoUrl || DEFAULT_COMPANY_LOGO,
    };
  }

  public saveSettings(settings: CompanySettings): void {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(settings));
    this.addSyncLog('SYNC_ALL', 'Updated Company Settings & Tax Configuration');
    this.triggerPcBackup(false);
  }

  public getUsers(): User[] {
    const data = localStorage.getItem(STORAGE_KEYS.USERS);
    return data ? JSON.parse(data) : INITIAL_USERS;
  }

  public saveUsers(users: User[]): void {
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(users));
  }

  public getCurrentUser(): User {
    const data = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
    return data ? JSON.parse(data) : INITIAL_USERS[0];
  }

  public setCurrentUser(user: User): void {
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(user));
  }

  public getCustomers(): Customer[] {
    const data = localStorage.getItem(STORAGE_KEYS.CUSTOMERS);
    return data ? JSON.parse(data) : INITIAL_CUSTOMERS;
  }

  public saveCustomer(customer: Customer): Customer[] {
    const customers = this.getCustomers();
    const index = customers.findIndex(c => c.id === customer.id);
    if (index >= 0) {
      customers[index] = customer;
    } else {
      customers.unshift(customer);
    }
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
    this.addSyncLog('ADD_CUSTOMER', `Saved customer: ${customer.firmName} (${customer.name})`);
    this.triggerPcBackup(false);
    return customers;
  }

  public getProducts(): Product[] {
    const data = localStorage.getItem(STORAGE_KEYS.PRODUCTS);
    return data ? JSON.parse(data) : INITIAL_PRODUCTS;
  }

  public saveProduct(product: Product): Product[] {
    const products = this.getProducts();
    const index = products.findIndex(p => p.id === product.id);
    if (index >= 0) {
      products[index] = product;
    } else {
      products.unshift(product);
    }
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));
    this.addSyncLog('UPDATE_STOCK', `Updated product: ${product.productName} (Stock: ${product.stock})`);
    this.triggerPcBackup(false);
    return products;
  }

  public getInvoices(): Invoice[] {
    const data = localStorage.getItem(STORAGE_KEYS.INVOICES);
    return data ? JSON.parse(data) : INITIAL_INVOICES;
  }

  public saveInvoice(invoice: Invoice): { invoices: Invoice[]; products: Product[]; customer: Customer | null } {
    const invoices = this.getInvoices();
    const existingIndex = invoices.findIndex(i => i.id === invoice.id);
    if (existingIndex >= 0) {
      invoices[existingIndex] = invoice;
    } else {
      invoices.unshift(invoice);
    }
    localStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(invoices));

    // Deduct stock from products
    const products = this.getProducts();
    invoice.items.forEach(item => {
      const pIndex = products.findIndex(p => p.id === item.productId);
      if (pIndex >= 0) {
        products[pIndex].stock = Math.max(0, products[pIndex].stock - item.quantity);
        // Also adjust batch if present
        if (products[pIndex].batches && products[pIndex].batches.length > 0) {
          const batchIndex = products[pIndex].batches.findIndex(b => b.batchNumber === item.batchNumber);
          if (batchIndex >= 0) {
            products[pIndex].batches[batchIndex].quantity = Math.max(0, products[pIndex].batches[batchIndex].quantity - item.quantity);
          }
        }
      }
    });
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(products));

    // Update customer outstanding if unpaid or partial
    const customers = this.getCustomers();
    const cIndex = customers.findIndex(c => c.id === invoice.customerId);
    let updatedCustomer: Customer | null = null;
    if (cIndex >= 0) {
      if (invoice.balanceAmount > 0) {
        customers[cIndex].outstanding += invoice.balanceAmount;
      }
      updatedCustomer = customers[cIndex];
      localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
    }

    this.addSyncLog('CREATE_INVOICE', `Created Tax Invoice #${invoice.invoiceNumber} for ${invoice.customerFirmName} - Amount: ₹${invoice.grandTotal.toLocaleString('en-IN')}`);
    this.triggerPcBackup(true);

    return { invoices, products, customer: updatedCustomer };
  }

  public getEstimates(): Estimate[] {
    const data = localStorage.getItem(STORAGE_KEYS.ESTIMATES);
    return data ? JSON.parse(data) : INITIAL_ESTIMATES;
  }

  public saveEstimate(estimate: Estimate): Estimate[] {
    const estimates = this.getEstimates();
    const index = estimates.findIndex(e => e.id === estimate.id);
    if (index >= 0) {
      estimates[index] = estimate;
    } else {
      estimates.unshift(estimate);
    }
    localStorage.setItem(STORAGE_KEYS.ESTIMATES, JSON.stringify(estimates));
    this.addSyncLog('CREATE_INVOICE', `Saved Estimate #${estimate.estimateNumber} for ${estimate.customerFirmName}`);
    this.triggerPcBackup(false);
    return estimates;
  }

  public markEstimateConverted(estimateId: string, convertedInvoiceId: string): Estimate[] {
    const estimates = this.getEstimates().map(e =>
      e.id === estimateId
        ? { ...e, status: 'Converted' as const, convertedInvoiceId }
        : e
    );
    localStorage.setItem(STORAGE_KEYS.ESTIMATES, JSON.stringify(estimates));
    this.triggerPcBackup(true);
    return estimates;
  }

  public deleteEstimate(estimateId: string): Estimate[] {
    const estimates = this.getEstimates().filter(e => e.id !== estimateId);
    localStorage.setItem(STORAGE_KEYS.ESTIMATES, JSON.stringify(estimates));
    this.triggerPcBackup(false);
    return estimates;
  }

  public getPayments(): PaymentRecord[] {
    const data = localStorage.getItem(STORAGE_KEYS.PAYMENTS);
    return data ? JSON.parse(data) : INITIAL_PAYMENTS;
  }

  public savePayment(payment: PaymentRecord): { payments: PaymentRecord[]; customers: Customer[]; invoices: Invoice[] } {
    const payments = this.getPayments();
    payments.unshift(payment);
    localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(payments));

    // Reduce customer outstanding
    const customers = this.getCustomers();
    const cIndex = customers.findIndex(c => c.id === payment.customerId);
    if (cIndex >= 0) {
      customers[cIndex].outstanding = Math.max(0, customers[cIndex].outstanding - payment.amount);
      localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(customers));
    }

    // If payment is against invoice, update invoice balance
    const invoices = this.getInvoices();
    if (payment.invoiceId) {
      const invIndex = invoices.findIndex(i => i.id === payment.invoiceId);
      if (invIndex >= 0) {
        invoices[invIndex].paidAmount += payment.amount;
        invoices[invIndex].balanceAmount = Math.max(0, invoices[invIndex].grandTotal - invoices[invIndex].paidAmount);
        if (invoices[invIndex].balanceAmount === 0) {
          invoices[invIndex].status = 'Paid';
        } else {
          invoices[invIndex].status = 'Partial';
        }
        localStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(invoices));
      }
    }

    this.addSyncLog('RECEIVE_PAYMENT', `Received payment ₹${payment.amount.toLocaleString('en-IN')} via ${payment.paymentMode} from ${payment.customerName}`);
    this.triggerPcBackup(true);

    return { payments, customers, invoices };
  }

  public getCropSchedules(): CropSchedule[] {
    const data = localStorage.getItem(STORAGE_KEYS.CROPS);
    return data ? JSON.parse(data) : INITIAL_CROP_SCHEDULES;
  }

  public saveCropSchedule(crop: CropSchedule): CropSchedule[] {
    const crops = this.getCropSchedules();
    const index = crops.findIndex(c => c.id === crop.id);
    if (index >= 0) {
      crops[index] = crop;
    } else {
      crops.unshift(crop);
    }
    localStorage.setItem(STORAGE_KEYS.CROPS, JSON.stringify(crops));
    this.triggerPcBackup(false);
    return crops;
  }

  public getSalesmen(): Salesman[] {
    const data = localStorage.getItem(STORAGE_KEYS.SALESMEN);
    return data ? JSON.parse(data) : INITIAL_SALESMEN;
  }

  public saveSalesman(salesman: Salesman): Salesman[] {
    const salesmen = this.getSalesmen();
    const index = salesmen.findIndex(s => s.id === salesman.id);
    if (index >= 0) {
      salesmen[index] = salesman;
    } else {
      salesmen.unshift(salesman);
    }
    localStorage.setItem(STORAGE_KEYS.SALESMEN, JSON.stringify(salesmen));
    this.addSyncLog('SALES_ACTIVITY', `Saved salesman profile: ${salesman.name} (${salesman.territory})`);
    this.triggerPcBackup(false);
    return salesmen;
  }

  public getFollowUps(): SalesFollowUp[] {
    const data = localStorage.getItem(STORAGE_KEYS.FOLLOWUPS);
    return data ? JSON.parse(data) : INITIAL_FOLLOWUPS;
  }

  public saveFollowUp(followUp: SalesFollowUp): SalesFollowUp[] {
    const followUps = this.getFollowUps();
    const index = followUps.findIndex(f => f.id === followUp.id);
    if (index >= 0) {
      followUps[index] = followUp;
    } else {
      followUps.unshift(followUp);
    }
    localStorage.setItem(STORAGE_KEYS.FOLLOWUPS, JSON.stringify(followUps));
    this.addSyncLog(
      'SALES_ACTIVITY',
      `Follow-up (${followUp.status}) for ${followUp.customerFirmName} by ${followUp.salesmanName}`
    );
    this.triggerPcBackup(false);
    return followUps;
  }

  public deleteFollowUp(id: string): SalesFollowUp[] {
    const followUps = this.getFollowUps().filter(f => f.id !== id);
    localStorage.setItem(STORAGE_KEYS.FOLLOWUPS, JSON.stringify(followUps));
    this.triggerPcBackup(false);
    return followUps;
  }

  public getSyncLogs(): SyncLog[] {
    const data = localStorage.getItem(STORAGE_KEYS.SYNC_LOGS);
    return data ? JSON.parse(data) : [];
  }

  public addSyncLog(action: SyncLog['action'], details: string, status: SyncLog['status'] = 'SUCCESS'): SyncLog[] {
    const logs = this.getSyncLogs();
    const newLog: SyncLog = {
      id: `SYNC-${Date.now()}`,
      timestamp: new Date().toISOString(),
      action,
      details,
      status
    };
    logs.unshift(newLog);
    // keep latest 50 logs
    const trimmed = logs.slice(0, 50);
    localStorage.setItem(STORAGE_KEYS.SYNC_LOGS, JSON.stringify(trimmed));
    return trimmed;
  }

  public exportBackupJSON(): string {
    const backupData = {
      settings: this.getSettings(),
      users: this.getUsers(),
      customers: this.getCustomers(),
      products: this.getProducts(),
      invoices: this.getInvoices(),
      estimates: this.getEstimates(),
      payments: this.getPayments(),
      crops: this.getCropSchedules(),
      salesmen: this.getSalesmen(),
      followUps: this.getFollowUps(),
      exportDate: new Date().toISOString(),
      version: "1.0"
    };
    return JSON.stringify(backupData, null, 2);
  }

  public importBackupJSON(jsonStr: string, triggerSync = true): boolean {
    try {
      const data = JSON.parse(jsonStr);
      if (data.settings) localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(data.settings));
      if (data.users) localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(data.users));
      if (data.customers) localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(data.customers));
      if (data.products) localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(data.products));
      if (data.invoices) localStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(data.invoices));
      if (data.estimates) localStorage.setItem(STORAGE_KEYS.ESTIMATES, JSON.stringify(data.estimates));
      if (data.payments) localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(data.payments));
      if (data.crops) localStorage.setItem(STORAGE_KEYS.CROPS, JSON.stringify(data.crops));
      if (data.salesmen) localStorage.setItem(STORAGE_KEYS.SALESMEN, JSON.stringify(data.salesmen));
      if (data.followUps) localStorage.setItem(STORAGE_KEYS.FOLLOWUPS, JSON.stringify(data.followUps));
      this.addSyncLog('SYNC_ALL', 'Database restored from JSON backup file');
      if (triggerSync) {
        this.triggerPcBackup(false);
      }
      return true;
    } catch (e) {
      console.error('Failed to parse backup JSON', e);
      return false;
    }
  }

  public resetToDemoData(): void {
    localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(INITIAL_COMPANY_SETTINGS));
    localStorage.setItem(STORAGE_KEYS.USERS, JSON.stringify(INITIAL_USERS));
    localStorage.setItem(STORAGE_KEYS.CURRENT_USER, JSON.stringify(INITIAL_USERS[0]));
    localStorage.setItem(STORAGE_KEYS.CUSTOMERS, JSON.stringify(INITIAL_CUSTOMERS));
    localStorage.setItem(STORAGE_KEYS.PRODUCTS, JSON.stringify(INITIAL_PRODUCTS));
    localStorage.setItem(STORAGE_KEYS.INVOICES, JSON.stringify(INITIAL_INVOICES));
    localStorage.setItem(STORAGE_KEYS.ESTIMATES, JSON.stringify(INITIAL_ESTIMATES));
    localStorage.setItem(STORAGE_KEYS.PAYMENTS, JSON.stringify(INITIAL_PAYMENTS));
    localStorage.setItem(STORAGE_KEYS.CROPS, JSON.stringify(INITIAL_CROP_SCHEDULES));
    localStorage.setItem(STORAGE_KEYS.SALESMEN, JSON.stringify(INITIAL_SALESMEN));
    localStorage.setItem(STORAGE_KEYS.FOLLOWUPS, JSON.stringify(INITIAL_FOLLOWUPS));
    this.addSyncLog('SYNC_ALL', 'Database reset to original factory demo state');
    this.triggerPcBackup(false);
  }
}

export const db = new LocalDatabase();
