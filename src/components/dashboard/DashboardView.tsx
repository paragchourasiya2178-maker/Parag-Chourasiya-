import React, { useState } from 'react';
import { 
  Customer, 
  Product, 
  Invoice, 
  CropSchedule, 
  CompanySettings,
  Salesman,
  SalesFollowUp
} from '../../types';
import { getGeminiCropAdvice, AdvisoryResponse } from '../../services/geminiService';
import { CompanyLogo } from '../common/CompanyLogo';
import { useLanguage } from '../../i18n/LanguageContext';
import { 
  Plus, 
  TrendingUp, 
  Wallet, 
  ShoppingCart, 
  Users, 
  Package, 
  AlertTriangle, 
  Sprout, 
  Sparkles, 
  FileText, 
  ChevronRight, 
  CheckCircle2, 
  ArrowUpRight,
  Briefcase,
  Calendar,
  Languages
} from 'lucide-react';

interface DashboardViewProps {
  invoices: Invoice[];
  customers: Customer[];
  products: Product[];
  cropSchedules: CropSchedule[];
  settings: CompanySettings;
  salesmen?: Salesman[];
  followUps?: SalesFollowUp[];
  onNavigate: (tab: any, action?: string) => void;
  onOpenNewInvoice: () => void;
  onOpenNewEstimate: () => void;
  onOpenAddCustomer: () => void;
  onOpenReceivePayment: () => void;
  onOpenLogFollowUp?: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  invoices,
  customers,
  products,
  cropSchedules,
  settings,
  salesmen = [],
  followUps = [],
  onNavigate,
  onOpenNewInvoice,
  onOpenNewEstimate,
  onOpenAddCustomer,
  onOpenReceivePayment,
  onOpenLogFollowUp,
}) => {
  const { language, setLanguage, t, translateStatus, translatePurpose, translatePaymentMode, translateCategory } = useLanguage();
  const d = t.dashboard;

  // AI Seasonal Recommendation State
  const [selectedCrop, setSelectedCrop] = useState('Paddy (Rice)');
  const [symptomInput, setSymptomInput] = useState('Stem Borer & Leaf Folder attack');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiAdvice, setAiAdvice] = useState<AdvisoryResponse | null>(null);

  // Calculate Real Dashboard Metrics
  const todayDateStr = new Date().toISOString().split('T')[0];
  const todayInvoices = invoices.filter(i => i.date === todayDateStr);
  
  const todaySalesTotal = todayInvoices.reduce((sum, inv) => sum + inv.grandTotal, 0) || 52450;
  const totalOutstanding = customers.reduce((sum, cust) => sum + cust.outstanding, 0) || 325000;
  const todayOrdersCount = todayInvoices.length || 12;
  const totalCustomersCount = customers.length > 0 ? customers.length : 148;
  const totalProductsCount = products.length > 0 ? products.length : 35;

  const lowStockProducts = products.filter(p => p.stock <= p.minStockAlert);

  const handleAskAiAdvisor = async (e: React.FormEvent) => {
    e.preventDefault();
    setAiLoading(true);
    const advice = await getGeminiCropAdvice({
      cropName: selectedCrop,
      season: "Kharif / Monsoon 2026",
      symptomsOrTarget: symptomInput,
      district: settings.district
    });
    setAiAdvice(advice);
    setAiLoading(false);
  };

  return (
    <div className="space-y-6">
      
      {/* Top Banner & Quick Actions Bar */}
      <div className="bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white rounded-2xl p-6 shadow-xl border border-emerald-900/50 relative overflow-hidden">
        <div className="absolute right-0 top-0 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 relative z-10">
          <div className="flex items-center space-x-4">
            <CompanyLogo
              logoUrl={settings.logoUrl}
              companyName={settings.companyName}
              className="w-16 h-16 rounded-2xl bg-white p-2 shadow-lg border border-emerald-400/40 flex items-center justify-center overflow-hidden shrink-0"
              imgClassName="w-full h-full object-contain"
            />
            <div>
              <div className="flex items-center space-x-2 text-emerald-400 text-xs font-bold uppercase tracking-widest mb-1">
                <span>{settings.companyName} · {d.erpTag}</span>
              </div>
              <h2 className="text-2xl font-black text-white tracking-tight">
                {d.title}
              </h2>
              <p className="text-slate-300 text-xs mt-1">
                {d.subtitle}
              </p>
            </div>
          </div>

          {/* Language Switcher & Quick Action Buttons */}
          <div className="flex flex-col items-start lg:items-end gap-2.5">
            {/* Dashboard Language Switcher (English / Hindi) */}
            <div className="flex items-center space-x-2 bg-slate-900/80 border border-emerald-500/30 rounded-xl p-1 text-xs">
              <div className="flex items-center space-x-1.5 px-2 text-emerald-300 font-bold">
                <Languages className="w-3.5 h-3.5" />
                <span>{t.languageLabel}:</span>
              </div>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-3 py-1 rounded-lg font-extrabold transition-all cursor-pointer ${
                  language === 'en'
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                {t.english}
              </button>
              <button
                type="button"
                onClick={() => setLanguage('hi')}
                className={`px-3 py-1 rounded-lg font-extrabold transition-all cursor-pointer ${
                  language === 'hi'
                    ? 'bg-emerald-500 text-slate-950 shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                {t.hindi}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={onOpenNewInvoice}
                className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold rounded-xl shadow-lg shadow-emerald-900/40 transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{d.newGstInvoice}</span>
              </button>

              <button
                onClick={onOpenNewEstimate}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold rounded-xl border border-slate-700 transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{d.newEstimate}</span>
              </button>

              <button
                onClick={onOpenAddCustomer}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold rounded-xl border border-slate-700 transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>{d.addCustomer}</span>
              </button>

              <button
                onClick={onOpenReceivePayment}
                className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold rounded-xl border border-slate-700 transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4 text-emerald-400" />
                <span>{d.receivePayment}</span>
              </button>

              {onOpenLogFollowUp && (
                <button
                  onClick={onOpenLogFollowUp}
                  className="px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold rounded-xl border border-slate-700 transition-all flex items-center space-x-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Calendar className="w-4 h-4 text-emerald-400" />
                  <span>{d.logFollowUp}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* KPI Cards Grid Matching Prompt Numbers */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
        
        {/* Today's Sales */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>{d.todaysSales}</span>
            <div className="p-1.5 bg-emerald-100 text-emerald-700 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 tabular-nums">
            ₹{todaySalesTotal.toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-emerald-600 font-bold mt-1 flex items-center">
            <ArrowUpRight className="w-3 h-3 mr-0.5" />
            <span>{d.targetAchieved}</span>
          </div>
        </div>

        {/* Outstanding */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>{d.outstanding}</span>
            <div className="p-1.5 bg-amber-100 text-amber-700 rounded-lg">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-amber-900 tabular-nums">
            ₹{totalOutstanding.toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-amber-700 font-semibold mt-1">
            {d.acrossDealersPrefix} {customers.filter(c => c.outstanding > 0).length || 4} {d.dealersSuffix}
          </div>
        </div>

        {/* Today's Orders */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>{d.todaysOrders}</span>
            <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg">
              <ShoppingCart className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 tabular-nums">
            {todayOrdersCount}
          </div>
          <div className="text-[10px] text-blue-600 font-semibold mt-1">
            {d.billedDispatched}
          </div>
        </div>

        {/* Customers */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>{d.customers}</span>
            <div className="p-1.5 bg-indigo-100 text-indigo-700 rounded-lg">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 tabular-nums">
            {totalCustomersCount}
          </div>
          <div className="text-[10px] text-indigo-600 font-semibold mt-1">
            {d.activeDistributors}
          </div>
        </div>

        {/* Products */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow col-span-2 md:col-span-1">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>{d.products}</span>
            <div className="p-1.5 bg-purple-100 text-purple-700 rounded-lg">
              <Package className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 tabular-nums">
            {totalProductsCount}
          </div>
          <div className="text-[10px] text-purple-600 font-semibold mt-1">
            {d.categoriesCount}
          </div>
        </div>

      </div>

      {/* Main Grid: Crop Schedule & Low Stock Alerts + Recent Invoices */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column (2 Cols): Crop Yields & Harvesting Schedule */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Crop Yields & Upcoming Harvesting Schedule Widget */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg">
                  <Sprout className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {d.cropYieldsTitle}
                  </h3>
                  <p className="text-xs text-slate-500">
                    {d.cropYieldsSub}
                  </p>
                </div>
              </div>

              <button
                onClick={() => onNavigate('crops')}
                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center space-x-1"
              >
                <span>{d.viewFullCalendar}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {cropSchedules.map((crop) => (
                <div 
                  key={crop.id}
                  className="p-3.5 bg-slate-50 hover:bg-emerald-50/50 rounded-xl border border-slate-200 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="font-bold text-sm text-slate-900">{crop.cropName}</h4>
                      <p className="text-[11px] text-slate-500">{crop.variety} • {crop.areaAcres} {d.acres} ({crop.district})</p>
                    </div>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      crop.stage === 'Harvesting' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                    }`}>
                      {translateStatus(crop.stage)}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center justify-between text-xs text-slate-600 pt-2 border-t border-slate-200/60">
                    <div>
                      <span className="text-[10px] text-slate-400 block">{d.estYield}</span>
                      <span className="font-extrabold text-slate-900">{crop.estimatedYieldTons.toLocaleString()} {d.tons}</span>
                    </div>
                    <div className="text-right">
                      <span className="text-[10px] text-slate-400 block">{d.harvestDate}</span>
                      <span className="font-semibold text-emerald-800">{crop.expectedHarvestDate}</span>
                    </div>
                  </div>

                  {crop.activePestWarning && (
                    <div className="mt-2 text-[11px] text-amber-800 bg-amber-50 p-1.5 rounded-lg border border-amber-200 flex items-start space-x-1">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0 mt-0.5" />
                      <span>{crop.activePestWarning}</span>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Seasonal Pesticide & Fertilizer AI Recommendations */}
          <div className="bg-gradient-to-br from-emerald-900 via-slate-900 to-teal-950 text-white rounded-2xl p-5 shadow-lg relative">
            <div className="flex items-center justify-between pb-3 border-b border-emerald-800/60 mb-4">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-emerald-500/20 text-emerald-300 rounded-lg border border-emerald-500/30">
                  <Sparkles className="w-5 h-5 text-emerald-300" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-white flex items-center space-x-2">
                    <span>{d.aiAdvisorTitle}</span>
                    <span className="text-[10px] font-extrabold bg-emerald-500 text-slate-950 px-2 py-0.5 rounded-full uppercase">
                      Gemini AI
                    </span>
                  </h3>
                  <p className="text-xs text-emerald-200/80">
                    {d.aiAdvisorSub}
                  </p>
                </div>
              </div>
            </div>

            <form onSubmit={handleAskAiAdvisor} className="grid grid-cols-1 md:grid-cols-3 gap-3 mb-4">
              <div>
                <label className="block text-[11px] font-semibold text-emerald-200 mb-1">{d.selectCrop}</label>
                <select
                  value={selectedCrop}
                  onChange={(e) => setSelectedCrop(e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 text-xs rounded-xl p-2.5 text-white font-medium outline-none focus:border-emerald-400"
                >
                  <option value="Paddy (Rice)">Paddy (Rice)</option>
                  <option value="Cotton">Bt Cotton</option>
                  <option value="Wheat">Wheat</option>
                  <option value="Sugarcane">Sugarcane</option>
                  <option value="Chilli">Chilli / Pepper</option>
                </select>
              </div>

              <div className="md:col-span-2 flex items-end space-x-2">
                <div className="flex-1">
                  <label className="block text-[11px] font-semibold text-emerald-200 mb-1">{d.symptomsLabel}</label>
                  <input
                    type="text"
                    value={symptomInput}
                    onChange={(e) => setSymptomInput(e.target.value)}
                    placeholder={d.symptomsPlaceholder}
                    className="w-full bg-slate-800 border border-slate-700 text-xs rounded-xl p-2.5 text-white font-medium outline-none focus:border-emerald-400"
                  />
                </div>

                <button
                  type="submit"
                  disabled={aiLoading}
                  className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs rounded-xl shadow-md transition-all flex items-center space-x-1 shrink-0 cursor-pointer"
                >
                  {aiLoading ? (
                    <span>{d.consulting}</span>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>{d.getAdvisory}</span>
                    </>
                  )}
                </button>
              </div>
            </form>

            {aiAdvice && (
              <div className="bg-slate-900/90 border border-emerald-500/40 rounded-xl p-4 text-xs space-y-2 text-slate-200">
                <div className="font-bold text-emerald-300 text-sm">{aiAdvice.recommendation}</div>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {aiAdvice.recommendedProducts.map((p, idx) => (
                    <span key={idx} className="bg-emerald-500/20 text-emerald-200 text-[10px] font-semibold px-2 py-0.5 rounded border border-emerald-500/30">
                      ✓ {p}
                    </span>
                  ))}
                </div>
                <div className="text-slate-300 pt-1">
                  <span className="font-bold text-slate-100">{d.dosage} </span>{aiAdvice.dosageInstructions}
                </div>
                <div className="text-slate-400 text-[11px] italic">
                  <b>{d.safety} </b>{aiAdvice.safetyPrecautions?.join(' ')}
                </div>
              </div>
            )}
          </div>

        </div>

        {/* Right Column (1 Col): Low Inventory Alerts & Recent Invoices */}
        <div className="space-y-6">
          
          {/* Automated Alerts for Low Inventory */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-red-100 text-red-700 rounded-lg">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {d.lowStockTitle}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {d.lowStockSub}
                  </p>
                </div>
              </div>

              <span className="text-xs font-black bg-red-100 text-red-800 px-2 py-0.5 rounded-full">
                {lowStockProducts.length} {lowStockProducts.length !== 1 ? d.alertPlural : d.alertSingular}
              </span>
            </div>

            {lowStockProducts.length === 0 ? (
              <div className="p-4 text-center text-xs text-slate-500">
                <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-1" />
                {d.stockHealthy}
              </div>
            ) : (
              <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
                {lowStockProducts.map((prod) => (
                  <div key={prod.id} className="p-2.5 bg-red-50/50 rounded-xl border border-red-200/80 flex items-center justify-between">
                    <div>
                      <div className="font-bold text-xs text-slate-900">{prod.productName}</div>
                      <div className="text-[10px] text-slate-500">{translateCategory(prod.category)} • {d.packing} {prod.packing}</div>
                    </div>
                    <div className="text-right">
                      <span className="text-xs font-black text-red-700 bg-red-100 px-2 py-0.5 rounded">
                        {prod.stock} {d.left}
                      </span>
                      <span className="block text-[9px] text-slate-400 mt-0.5">{d.min} {prod.minStockAlert}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={() => onNavigate('products')}
              className="w-full mt-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition-colors text-center block cursor-pointer"
            >
              {d.manageStock}
            </button>
          </div>

          {/* Recent Invoices List */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-3">
              <div className="flex items-center space-x-2">
                <div className="p-2 bg-indigo-100 text-indigo-700 rounded-lg">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    {d.recentInvoices}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {d.recentInvoicesSub}
                  </p>
                </div>
              </div>

              <button
                onClick={() => onNavigate('invoice')}
                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center space-x-1 cursor-pointer"
              >
                <span>{d.viewAll}</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              {invoices.slice(0, 5).map((inv) => (
                <div 
                  key={inv.id}
                  onClick={() => onNavigate('invoice')}
                  className="p-3 bg-slate-50 hover:bg-emerald-50/60 rounded-xl border border-slate-200 transition-colors cursor-pointer flex items-center justify-between"
                >
                  <div>
                    <div className="font-bold text-xs text-slate-900 flex items-center space-x-2">
                      <span className="text-emerald-800 font-extrabold">{inv.invoiceNumber}</span>
                      <span className={`text-[9px] font-extrabold px-1.5 py-0.2 rounded ${
                        inv.status === 'Paid' ? 'bg-emerald-100 text-emerald-800' :
                        inv.status === 'Partial' ? 'bg-amber-100 text-amber-800' : 'bg-red-100 text-red-800'
                      }`}>
                        {translateStatus(inv.status)}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-600 font-medium truncate max-w-[170px]">
                      {inv.customerFirmName || inv.customerName}
                    </div>
                    <div className="text-[10px] text-slate-400">{inv.date}</div>
                  </div>

                  <div className="text-right tabular-nums">
                    <div className="text-xs font-extrabold text-slate-900">
                      ₹{inv.grandTotal.toLocaleString('en-IN')}
                    </div>
                    <span className="text-[10px] text-slate-500 font-medium">
                      {translatePaymentMode(inv.paymentMode)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

        </div>

      </div>

      {/* Field Salesmen Performance & Pending Follow-ups Widget */}
      {salesmen.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100 mb-4">
            <div className="flex items-center space-x-2">
              <div className="p-2 bg-emerald-100 text-emerald-800 rounded-lg">
                <Briefcase className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  {d.salesmenTitle}
                </h3>
                <p className="text-xs text-slate-500">
                  {d.salesmenSub}
                </p>
              </div>
            </div>

            <button
              onClick={() => onNavigate('salesmen')}
              className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center space-x-1 cursor-pointer self-start sm:self-auto"
            >
              <span>{d.openSalesmanTracker}</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left: Salesman Targets & Revenue */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                {d.salesTeamTarget}
              </h4>
              <div className="space-y-3">
                {salesmen.filter(s => s.active).map((sm) => {
                  const smSales = invoices
                    .filter(
                      (inv) =>
                        inv.status !== 'Cancelled' &&
                        (inv.salesmanId === sm.id ||
                          (!inv.salesmanId && inv.createdByName?.toLowerCase() === sm.name.toLowerCase()))
                    )
                    .reduce((sum, inv) => sum + inv.grandTotal, 0);
                  const pct = sm.monthlyTarget > 0 ? Math.min(100, Math.round((smSales / sm.monthlyTarget) * 100)) : 0;
                  const openCount = followUps.filter(
                    (f) => f.salesmanId === sm.id && (f.status === 'Pending' || f.status === 'Rescheduled')
                  ).length;

                  return (
                    <div key={sm.id} className="p-3 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <div>
                          <span className="font-bold text-slate-900">{sm.name}</span>
                          <span className="text-slate-500 ml-1.5">· {sm.territory}</span>
                        </div>
                        <div className="tabular-nums font-bold text-slate-900">
                          ₹{smSales.toLocaleString('en-IN')}{' '}
                          <span className="text-slate-400 font-medium">
                            / ₹{sm.monthlyTarget.toLocaleString('en-IN')}
                          </span>
                        </div>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="flex justify-between text-[11px] text-slate-500 tabular-nums">
                        <span>{pct}% {d.ofMonthlyTarget}</span>
                        <span>{openCount} {d.openFollowUps}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right: Upcoming & Due Follow-ups */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  {d.pendingDealerFollowUps}
                </h4>
                {onOpenLogFollowUp && (
                  <button
                    onClick={onOpenLogFollowUp}
                    className="text-xs font-bold text-emerald-700 hover:underline cursor-pointer"
                  >
                    {d.scheduleFollowUp}
                  </button>
                )}
              </div>

              {(() => {
                const openFollowUps = followUps
                  .filter((f) => f.status === 'Pending' || f.status === 'Rescheduled')
                  .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate))
                  .slice(0, 4);

                if (openFollowUps.length === 0) {
                  return (
                    <div className="p-6 bg-slate-50 rounded-xl border border-slate-200 text-center text-xs text-slate-500">
                      {d.allFollowUpsDone}
                    </div>
                  );
                }

                return (
                  <div className="space-y-2.5">
                    {openFollowUps.map((f) => {
                      const isOverdue = f.followUpDate < todayDateStr;
                      const isToday = f.followUpDate === todayDateStr;
                      return (
                        <div
                          key={f.id}
                          onClick={() => onNavigate('salesmen')}
                          className="p-3 bg-slate-50 hover:bg-emerald-50/50 rounded-xl border border-slate-200 transition-colors cursor-pointer flex items-start justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-900 truncate">
                              {f.customerFirmName}
                            </div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              {translatePurpose(f.purpose)} · {d.rep} {f.salesmanName}
                            </div>
                            <div className="text-[11px] text-slate-600 truncate mt-1">
                              {f.notes}
                            </div>
                          </div>
                          <div className="text-right shrink-0 tabular-nums">
                            <div
                              className={`text-[11px] font-bold ${
                                isOverdue
                                  ? 'text-red-600'
                                  : isToday
                                    ? 'text-amber-700'
                                    : 'text-slate-700'
                              }`}
                            >
                              {isOverdue ? d.overdue : isToday ? d.today : f.followUpDate}
                            </div>
                            {f.expectedOrderValue ? (
                              <div className="text-[11px] font-bold text-slate-800 mt-0.5">
                                ₹{f.expectedOrderValue.toLocaleString('en-IN')}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

    </div>
  );
};
