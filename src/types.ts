/**
 * Micro Crop Science - Application Type Definitions
 */

export type UserRole = 'ADMIN' | 'SALES_MANAGER' | 'STOREKEEPER' | 'BILLING_STAFF' | 'ACCOUNTANT';

export interface User {
  id: string;
  loginId: string;
  name: string;
  email: string;
  role: UserRole;
  authType: 'EMAIL' | 'LOGIN_ID';
  hasPassword?: boolean;
  avatar?: string;
  phone?: string;
  active: boolean;
}

export interface Customer {
  id: string; // CustomerID e.g. CUST0001
  name: string;
  firmName: string;
  gstin: string;
  mobile: string;
  email?: string;
  address: string;
  district: string;
  state: string;
  pincode: string;
  creditLimit: number;
  outstanding: number;
  createdDate: string;
  assignedSalesmanId?: string;
  assignedSalesmanName?: string;
}

export type ProductCategory = 
  | 'Insecticides' 
  | 'Fungicides' 
  | 'Herbicides' 
  | 'Bio-Stimulants' 
  | 'Micronutrients' 
  | 'Chemical Fertilizers' 
  | 'Seeds';

export interface ProductBatch {
  batchNumber: string;
  mfgDate: string;
  expiryDate: string;
  quantity: number;
}

export interface Product {
  id: string; // ProductID e.g. PROD0001
  productName: string;
  category: ProductCategory;
  packing: string; // e.g. "500 ml", "1 L", "50 kg Bag", "250 g"
  hsn: string;
  gstRate: number; // e.g. 5, 12, 18, 28
  purchasePrice: number;
  salePrice: number;
  mrp: number;
  stock: number;
  minStockAlert: number;
  batches: ProductBatch[];
  imageUrl?: string;
  targetCrops?: string[]; // e.g. ['Wheat', 'Paddy', 'Cotton']
  pesticideCategory?: string; // e.g. 'Systemic Insecticide'
  activeIngredient?: string;
}

export interface InvoiceItem {
  id: string;
  productId: string;
  productName: string;
  packing: string;
  hsn: string;
  batchNumber: string;
  expiryDate?: string;
  quantity: number;
  rate: number;
  mrp?: number;
  discountType?: 'percent' | 'amount';
  discountValue?: number;
  discountAmount?: number;
  taxableAmount?: number;
  gstRate: number;
  cgstAmount?: number;
  sgstAmount?: number;
  igstAmount?: number;
  gstAmount: number;
  total: number;
}

export type PaymentMode = 'Cash' | 'UPI' | 'Bank Transfer' | 'Cheque' | 'Credit';
export type InvoiceStatus = 'Paid' | 'Partial' | 'Unpaid' | 'Cancelled';

export interface Invoice {
  id: string; // InvoiceID
  invoiceNumber: string; // e.g. MCS/2026-27/0001
  customerId: string;
  customerName: string;
  customerFirmName: string;
  customerGstin: string;
  customerAddress: string;
  customerDistrict: string;
  customerState: string;
  date: string;
  dueDate: string;
  items: InvoiceItem[];
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  discount: number;
  grandTotal: number;
  paidAmount: number;
  balanceAmount: number;
  paymentMode: PaymentMode;
  status: InvoiceStatus;
  notes?: string;
  salesmanId?: string;
  salesmanName?: string;
  createdById: string;
  createdByName: string;
  isSyncedLocally?: boolean;
}

export interface Estimate {
  id: string;
  estimateNumber: string; // e.g. EST0001
  customerId: string;
  customerName: string;
  customerFirmName: string;
  customerGstin: string;
  customerAddress: string;
  customerState: string;
  date: string;
  validUntil: string;
  items: InvoiceItem[];
  subtotal: number;
  cgst: number;
  sgst: number;
  igst: number;
  discount: number;
  grandTotal: number;
  status: 'Draft' | 'Sent' | 'Converted' | 'Expired';
  convertedInvoiceId?: string;
  salesmanId?: string;
  salesmanName?: string;
}

export interface PaymentRecord {
  id: string;
  receiptNo: string; // e.g. RCT0001
  customerId: string;
  customerName: string;
  date: string;
  amount: number;
  paymentMode: PaymentMode;
  referenceNo?: string; // Transaction ID / Cheque No
  invoiceId?: string;
  notes?: string;
}

export interface CropSchedule {
  id: string;
  cropName: string; // e.g. Wheat, Paddy, Cotton, Sugarcane, Chilli, Mustard
  variety: string;
  sowingDate: string;
  expectedHarvestDate: string;
  areaAcres: number;
  district: string;
  stage: 'Sowing' | 'Vegetative' | 'Flowering' | 'Fruiting / Grain Fill' | 'Harvesting';
  estimatedYieldTons: number;
  recommendedProducts: string[]; // Product Names / IDs
  pestThreatLevel: 'Low' | 'Moderate' | 'High';
  activePestWarning?: string;
}

export interface Salesman {
  id: string; // e.g. SLM-001
  name: string;
  phone: string;
  email?: string;
  territory: string;
  monthlyTarget: number;
  commissionRate: number; // percentage e.g. 2.5
  joiningDate: string;
  active: boolean;
}

export type FollowUpPurpose =
  | 'Payment Collection'
  | 'Order Booking'
  | 'Product Demo'
  | 'Crop Inspection'
  | 'Renewal';

export type FollowUpPriority = 'High' | 'Medium' | 'Low';
export type FollowUpStatus = 'Pending' | 'Completed' | 'Rescheduled' | 'Missed';

export interface SalesFollowUp {
  id: string;
  salesmanId: string;
  salesmanName: string;
  customerId: string;
  customerName: string;
  customerFirmName: string;
  followUpDate: string;
  followUpTime?: string;
  purpose: FollowUpPurpose;
  priority: FollowUpPriority;
  status: FollowUpStatus;
  notes: string;
  outcome?: string;
  expectedOrderValue?: number;
  invoiceId?: string;
  createdDate: string;
  completedDate?: string;
}

export interface CompanySettings {
  companyName: string;
  tagline: string;
  logoUrl?: string;
  gstin: string;
  email: string;
  phone: string;
  address: string;
  district: string;
  state: string;
  pincode: string;
  bankName: string;
  accountNumber: string;
  ifscCode: string;
  branch: string;
  upiId: string;
  termsAndConditions: string[];
  invoicePrefix: string;
  autoSync: boolean;
}

export interface SyncLog {
  id: string;
  timestamp: string;
  action: 'CREATE_INVOICE' | 'UPDATE_STOCK' | 'ADD_CUSTOMER' | 'RECEIVE_PAYMENT' | 'SALES_ACTIVITY' | 'SYNC_ALL';
  details: string;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
}
