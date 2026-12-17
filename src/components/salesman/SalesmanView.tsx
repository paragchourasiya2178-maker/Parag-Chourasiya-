import React, { useMemo, useState } from 'react';
import {
  Salesman,
  SalesFollowUp,
  Customer,
  Invoice,
  UserRole,
  FollowUpPurpose,
  FollowUpPriority,
} from '../../types';
import { useLanguage } from '../../i18n/LanguageContext';
import {
  Briefcase,
  Plus,
  Calendar,
  Phone,
  MessageSquare,
  CheckCircle2,
  Search,
  Edit2,
  Trash2,
  X,
  TrendingUp,
  Users,
  Clock,
  AlertCircle,
  FileText,
} from 'lucide-react';

interface SalesmanViewProps {
  salesmen: Salesman[];
  followUps: SalesFollowUp[];
  customers: Customer[];
  invoices: Invoice[];
  userRole: UserRole;
  onSaveSalesman: (salesman: Salesman) => void;
  onSaveFollowUp: (followUp: SalesFollowUp) => void;
  onDeleteFollowUp: (id: string) => void;
  onNavigateToInvoice: () => void;
  initialAddFollowUpOpen?: boolean;
}

type SalesmanTab = 'followups' | 'performance' | 'team';
type FollowUpFilter = 'ALL' | 'PENDING' | 'TODAY' | 'OVERDUE' | 'COMPLETED';

const PURPOSES: FollowUpPurpose[] = [
  'Payment Collection',
  'Order Booking',
  'Product Demo',
  'Crop Inspection',
  'Renewal',
];

const PRIORITIES: FollowUpPriority[] = ['High', 'Medium', 'Low'];

export const SalesmanView: React.FC<SalesmanViewProps> = ({
  salesmen,
  followUps,
  customers,
  invoices,
  userRole,
  onSaveSalesman,
  onSaveFollowUp,
  onDeleteFollowUp,
  onNavigateToInvoice,
  initialAddFollowUpOpen = false,
}) => {
  const { t, translateStatus, translatePurpose } = useLanguage();
  const st = t.salesman;

  const todayStr = new Date().toISOString().split('T')[0];

  const [activeSubTab, setActiveSubTab] = useState<SalesmanTab>('followups');
  const [followUpFilter, setFollowUpFilter] = useState<FollowUpFilter>('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSalesmanFilter, setSelectedSalesmanFilter] = useState<string>('ALL');
  const [selectedPurposeFilter, setSelectedPurposeFilter] = useState<string>('ALL');

  // Modals
  const [showFollowUpModal, setShowFollowUpModal] = useState<boolean>(initialAddFollowUpOpen);
  const [editingFollowUp, setEditingFollowUp] = useState<Partial<SalesFollowUp>>({
    customerId: customers[0]?.id || '',
    salesmanId: customers[0]?.assignedSalesmanId || salesmen.find((s) => s.active)?.id || salesmen[0]?.id || '',
    followUpDate: todayStr,
    followUpTime: '11:00',
    purpose: 'Order Booking',
    priority: 'Medium',
    status: 'Pending',
    notes: '',
    expectedOrderValue: 0,
    invoiceId: '',
  });

  const [completingFollowUp, setCompletingFollowUp] = useState<SalesFollowUp | null>(null);
  const [outcomeText, setOutcomeText] = useState('');
  const [scheduleNext, setScheduleNext] = useState(false);
  const [nextFollowUpDate, setNextFollowUpDate] = useState(
    new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0]
  );
  const [nextFollowUpNotes, setNextFollowUpNotes] = useState('');

  const [showSalesmanModal, setShowSalesmanModal] = useState(false);
  const [editingSalesman, setEditingSalesman] = useState<Partial<Salesman>>({
    name: '',
    phone: '',
    email: '',
    territory: '',
    monthlyTarget: 300000,
    commissionRate: 2.5,
    joiningDate: todayStr,
    active: true,
  });

  const [reportSalesman, setReportSalesman] = useState<Salesman | null>(null);

  const canManageTeam = userRole === 'ADMIN' || userRole === 'SALES_MANAGER';

  // Compute salesman metrics
  const salesmanMetrics = useMemo(() => {
    return salesmen.map((sm) => {
      const smInvoices = invoices.filter(
        (inv) =>
          inv.status !== 'Cancelled' &&
          (inv.salesmanId === sm.id ||
            (!inv.salesmanId && inv.createdByName?.toLowerCase() === sm.name.toLowerCase()))
      );
      const totalSales = smInvoices.reduce((s, inv) => s + inv.grandTotal, 0);
      const collected = smInvoices.reduce((s, inv) => s + inv.paidAmount, 0);
      const pendingDue = smInvoices.reduce((s, inv) => s + inv.balanceAmount, 0);
      const estCommission = Math.round((totalSales * sm.commissionRate) / 100);
      const targetPct = sm.monthlyTarget > 0 ? Math.min(100, Math.round((totalSales / sm.monthlyTarget) * 100)) : 0;

      const assignedDealers = customers.filter((c) => c.assignedSalesmanId === sm.id);
      const smFollowUps = followUps.filter((f) => f.salesmanId === sm.id);
      const openFollowUps = smFollowUps.filter((f) => f.status === 'Pending' || f.status === 'Rescheduled');
      const overdueFollowUps = openFollowUps.filter((f) => f.followUpDate < todayStr);

      return {
        salesman: sm,
        invoices: smInvoices,
        assignedDealers,
        followUps: smFollowUps,
        totalSales,
        collected,
        pendingDue,
        estCommission,
        targetPct,
        openCount: openFollowUps.length,
        overdueCount: overdueFollowUps.length,
      };
    });
  }, [salesmen, invoices, customers, followUps, todayStr]);

  // Overall KPI stats
  const totalTeamRevenue = salesmanMetrics.reduce((s, m) => s + m.totalSales, 0);
  const totalTeamInvoices = salesmanMetrics.reduce((s, m) => s + m.invoices.length, 0);
  const activeSalesmenCount = salesmen.filter((s) => s.active).length;
  const openFollowUpsList = followUps.filter((f) => f.status === 'Pending' || f.status === 'Rescheduled');
  const overdueCount = openFollowUpsList.filter((f) => f.followUpDate < todayStr).length;
  const expectedPipeline = openFollowUpsList.reduce((s, f) => s + (f.expectedOrderValue || 0), 0);

  // Filtered follow-ups
  const filteredFollowUps = useMemo(() => {
    return followUps
      .filter((f) => {
        const isOpen = f.status === 'Pending' || f.status === 'Rescheduled';
        if (followUpFilter === 'PENDING' && !isOpen) return false;
        if (followUpFilter === 'TODAY' && (!isOpen || f.followUpDate !== todayStr)) return false;
        if (followUpFilter === 'OVERDUE' && (!isOpen || f.followUpDate >= todayStr)) return false;
        if (followUpFilter === 'COMPLETED' && f.status !== 'Completed') return false;

        if (selectedSalesmanFilter !== 'ALL' && f.salesmanId !== selectedSalesmanFilter) return false;
        if (selectedPurposeFilter !== 'ALL' && f.purpose !== selectedPurposeFilter) return false;

        if (searchTerm.trim()) {
          const q = searchTerm.toLowerCase();
          return (
            f.customerFirmName.toLowerCase().includes(q) ||
            f.customerName.toLowerCase().includes(q) ||
            f.salesmanName.toLowerCase().includes(q) ||
            f.notes.toLowerCase().includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => a.followUpDate.localeCompare(b.followUpDate));
  }, [followUps, followUpFilter, selectedSalesmanFilter, selectedPurposeFilter, searchTerm, todayStr]);

  const openNewFollowUpModal = (presetSalesmanId?: string) => {
    const defaultCust = customers[0];
    setEditingFollowUp({
      customerId: defaultCust?.id || '',
      salesmanId:
        presetSalesmanId ||
        defaultCust?.assignedSalesmanId ||
        salesmen.find((s) => s.active)?.id ||
        salesmen[0]?.id ||
        '',
      followUpDate: todayStr,
      followUpTime: '11:00',
      purpose: 'Order Booking',
      priority: 'Medium',
      status: 'Pending',
      notes: '',
      expectedOrderValue: 0,
      invoiceId: '',
    });
    setShowFollowUpModal(true);
  };

  const handleSaveFollowUpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cust = customers.find((c) => c.id === editingFollowUp.customerId);
    const sm = salesmen.find((s) => s.id === editingFollowUp.salesmanId);
    if (!cust || !sm || !editingFollowUp.followUpDate) {
      alert(st.alertSelectDealerSalesman);
      return;
    }

    const record: SalesFollowUp = {
      id: editingFollowUp.id || `FUP-${Date.now()}`,
      salesmanId: sm.id,
      salesmanName: sm.name,
      customerId: cust.id,
      customerName: cust.name,
      customerFirmName: cust.firmName,
      followUpDate: editingFollowUp.followUpDate,
      followUpTime: editingFollowUp.followUpTime || undefined,
      purpose: (editingFollowUp.purpose as FollowUpPurpose) || 'Order Booking',
      priority: (editingFollowUp.priority as FollowUpPriority) || 'Medium',
      status: editingFollowUp.status || 'Pending',
      notes: editingFollowUp.notes || '',
      outcome: editingFollowUp.outcome,
      expectedOrderValue: Number(editingFollowUp.expectedOrderValue) || 0,
      invoiceId: editingFollowUp.invoiceId || undefined,
      createdDate: editingFollowUp.createdDate || todayStr,
      completedDate: editingFollowUp.completedDate,
    };

    onSaveFollowUp(record);
    setShowFollowUpModal(false);
  };

  const handleCompleteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!completingFollowUp) return;
    if (!outcomeText.trim()) {
      alert(st.alertEnterOutcome);
      return;
    }

    onSaveFollowUp({
      ...completingFollowUp,
      status: 'Completed',
      outcome: outcomeText.trim(),
      completedDate: todayStr,
    });

    if (scheduleNext && nextFollowUpDate) {
      onSaveFollowUp({
        id: `FUP-${Date.now() + 1}`,
        salesmanId: completingFollowUp.salesmanId,
        salesmanName: completingFollowUp.salesmanName,
        customerId: completingFollowUp.customerId,
        customerName: completingFollowUp.customerName,
        customerFirmName: completingFollowUp.customerFirmName,
        followUpDate: nextFollowUpDate,
        followUpTime: completingFollowUp.followUpTime || '11:00',
        purpose: completingFollowUp.purpose,
        priority: completingFollowUp.priority,
        status: 'Pending',
        notes: nextFollowUpNotes.trim() || completingFollowUp.notes,
        expectedOrderValue: completingFollowUp.expectedOrderValue,
        invoiceId: completingFollowUp.invoiceId,
        createdDate: todayStr,
      });
    }

    setCompletingFollowUp(null);
    setOutcomeText('');
    setScheduleNext(false);
    setNextFollowUpNotes('');
  };

  const handleSaveSalesmanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSalesman.name?.trim() || !editingSalesman.phone?.trim() || !editingSalesman.territory?.trim()) {
      alert(st.alertSalesmanFields);
      return;
    }

    const record: Salesman = {
      id: editingSalesman.id || `SLM-${Math.floor(100 + Math.random() * 900)}`,
      name: editingSalesman.name.trim(),
      phone: editingSalesman.phone.trim(),
      email: editingSalesman.email?.trim() || undefined,
      territory: editingSalesman.territory.trim(),
      monthlyTarget: Number(editingSalesman.monthlyTarget) || 0,
      commissionRate: Number(editingSalesman.commissionRate) || 0,
      joiningDate: editingSalesman.joiningDate || todayStr,
      active: editingSalesman.active !== undefined ? editingSalesman.active : true,
    };

    onSaveSalesman(record);
    setShowSalesmanModal(false);
  };

  const pendingCustomerInvoices = invoices.filter(
    (inv) => inv.customerId === editingFollowUp.customerId && inv.status !== 'Paid' && inv.status !== 'Cancelled'
  );

  const selectedReportMetrics = reportSalesman
    ? salesmanMetrics.find((m) => m.salesman.id === reportSalesman.id) || null
    : null;

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-2 text-emerald-700 text-xs font-bold uppercase tracking-wider mb-1">
            <Briefcase className="w-4 h-4" />
            <span>{st.moduleTag}</span>
          </div>
          <h2 className="text-xl font-black text-slate-900">{st.title}</h2>
          <p className="text-xs text-slate-500">{st.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          {canManageTeam && (
            <button
              type="button"
              onClick={() => {
                setEditingSalesman({
                  name: '',
                  phone: '',
                  email: '',
                  territory: '',
                  monthlyTarget: 300000,
                  commissionRate: 2.5,
                  joiningDate: todayStr,
                  active: true,
                });
                setShowSalesmanModal(true);
              }}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl transition-all flex items-center space-x-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>{st.addSalesman}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => openNewFollowUpModal()}
            className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md shadow-emerald-600/30 transition-all flex items-center space-x-1.5 cursor-pointer"
          >
            <Calendar className="w-4 h-4" />
            <span>{st.scheduleFollowUp}</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>{st.teamRevenue}</span>
            <div className="p-1.5 bg-emerald-100 text-emerald-700 rounded-lg">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 tabular-nums">
            ₹{totalTeamRevenue.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {totalTeamInvoices} {st.invoicesCount}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>{st.activeSalesmen}</span>
            <div className="p-1.5 bg-indigo-100 text-indigo-700 rounded-lg">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 tabular-nums">{activeSalesmenCount}</div>
          <div className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {salesmen.length} {st.totalReps}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>{st.openFollowUps}</span>
            <div className="p-1.5 bg-amber-100 text-amber-700 rounded-lg">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 tabular-nums">{openFollowUpsList.length}</div>
          <div className={`text-[11px] mt-1 font-semibold tabular-nums ${overdueCount > 0 ? 'text-red-600' : 'text-slate-500'}`}>
            {overdueCount} {st.overdueCount}
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between text-slate-500 text-xs font-semibold mb-1">
            <span>{st.expectedPipeline}</span>
            <div className="p-1.5 bg-blue-100 text-blue-700 rounded-lg">
              <Briefcase className="w-4 h-4" />
            </div>
          </div>
          <div className="text-xl font-black text-slate-900 tabular-nums">
            ₹{expectedPipeline.toLocaleString('en-IN')}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">{st.fromScheduled}</div>
        </div>
      </div>

      {/* Sub Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3 text-xs font-bold">
        <button
          type="button"
          onClick={() => setActiveSubTab('followups')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer ${
            activeSubTab === 'followups'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          {st.tabFollowUps} ({openFollowUpsList.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('performance')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer ${
            activeSubTab === 'performance'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          {st.tabPerformance}
        </button>
        <button
          type="button"
          onClick={() => setActiveSubTab('team')}
          className={`px-4 py-2 rounded-xl transition-all cursor-pointer ${
            activeSubTab === 'team'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          {st.tabTeam} ({salesmen.length})
        </button>
      </div>

      {/* TAB 1: FOLLOW-UPS & SCHEDULE */}
      {activeSubTab === 'followups' && (
        <div className="space-y-4">
          {/* Filters */}
          <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 text-xs font-bold">
              {(
                [
                  { id: 'ALL', label: st.filterAll },
                  { id: 'PENDING', label: st.filterPending },
                  { id: 'TODAY', label: st.filterToday },
                  { id: 'OVERDUE', label: st.filterOverdue },
                  { id: 'COMPLETED', label: st.filterCompleted },
                ] as { id: FollowUpFilter; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFollowUpFilter(tab.id)}
                  className={`px-3 py-1.5 rounded-lg transition-colors cursor-pointer ${
                    followUpFilter === tab.id
                      ? 'bg-slate-900 text-white'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div className="relative flex-1 sm:w-56">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder={st.searchFollowUps}
                  className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500 font-medium"
                />
              </div>

              <select
                value={selectedSalesmanFilter}
                onChange={(e) => setSelectedSalesmanFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-700 outline-none"
              >
                <option value="ALL">{st.allSalesmen}</option>
                {salesmen.map((sm) => (
                  <option key={sm.id} value={sm.id}>
                    {sm.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedPurposeFilter}
                onChange={(e) => setSelectedPurposeFilter(e.target.value)}
                className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-700 outline-none"
              >
                <option value="ALL">{st.allPurposes}</option>
                {PURPOSES.map((p) => (
                  <option key={p} value={p}>
                    {translatePurpose(p)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Follow-up Cards List */}
          {filteredFollowUps.length === 0 ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center text-xs text-slate-500">
              {st.noFollowUpsMatch}
            </div>
          ) : (
            <div className="space-y-3">
              {filteredFollowUps.map((f) => {
                const cust = customers.find((c) => c.id === f.customerId);
                const isOpen = f.status === 'Pending' || f.status === 'Rescheduled';
                const isOverdue = isOpen && f.followUpDate < todayStr;
                const isToday = isOpen && f.followUpDate === todayStr;

                return (
                  <div
                    key={f.id}
                    className={`bg-white rounded-2xl border p-4 shadow-sm flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
                      isOverdue ? 'border-red-200 bg-red-50/20' : 'border-slate-200'
                    }`}
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className="font-black text-slate-900 text-sm">{f.customerFirmName}</span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600 font-semibold">{f.customerName}</span>
                        <span className="text-slate-400">·</span>
                        <span
                          className={`font-bold ${
                            f.priority === 'High'
                              ? 'text-red-600'
                              : f.priority === 'Medium'
                                ? 'text-amber-700'
                                : 'text-slate-500'
                          }`}
                        >
                          {translateStatus(f.priority)}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="font-semibold text-emerald-800">
                          {translatePurpose(f.purpose)}
                        </span>
                      </div>

                      <div className="text-xs text-slate-700">{f.notes}</div>

                      {f.outcome && (
                        <div className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-1.5 rounded-lg">
                          <span className="font-bold">{st.outcome} </span>
                          {f.outcome}
                        </div>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 pt-0.5 tabular-nums">
                        <span className="font-semibold text-slate-700">{f.salesmanName}</span>
                        <span>·</span>
                        <span
                          className={`font-bold ${
                            isOverdue
                              ? 'text-red-600'
                              : isToday
                                ? 'text-amber-700'
                                : 'text-slate-600'
                          }`}
                        >
                          {f.followUpDate}
                          {f.followUpTime ? ` ${f.followUpTime}` : ''}
                          {isOverdue ? ` (${t.dashboard.overdue})` : isToday ? ` (${t.dashboard.today})` : ''}
                        </span>
                        <span>·</span>
                        <span
                          className={`font-bold ${
                            f.status === 'Completed' ? 'text-emerald-700' : 'text-slate-700'
                          }`}
                        >
                          {translateStatus(f.status)}
                        </span>
                        {f.expectedOrderValue ? (
                          <>
                            <span>·</span>
                            <span className="font-bold text-slate-800">
                              {st.expected} ₹{f.expectedOrderValue.toLocaleString('en-IN')}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    {/* Row Actions */}
                    <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs font-bold">
                      {cust?.mobile && (
                        <>
                          <a
                            href={`tel:${cust.mobile}`}
                            className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg inline-flex items-center space-x-1"
                          >
                            <Phone className="w-3.5 h-3.5 text-emerald-700" />
                            <span>{st.call}</span>
                          </a>

                          <a
                            href={`https://api.whatsapp.com/send?phone=91${cust.mobile.replace(/\D/g, '').slice(-10)}&text=${encodeURIComponent(
                              `Namaste ${cust.name} (${cust.firmName}), following up from Micro Crop Science regarding ${f.purpose}.`
                            )}`}
                            target="_blank"
                            rel="noreferrer"
                            className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg inline-flex items-center space-x-1"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-emerald-600" />
                            <span>{st.whatsapp}</span>
                          </a>
                        </>
                      )}

                      {isOpen && (
                        <button
                          type="button"
                          onClick={() => {
                            setCompletingFollowUp(f);
                            setOutcomeText('');
                            setScheduleNext(false);
                          }}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg inline-flex items-center space-x-1 cursor-pointer"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>{st.markDone}</span>
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setEditingFollowUp({ ...f });
                          setShowFollowUpModal(true);
                        }}
                        className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                        title={st.edit}
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          if (confirm(st.confirmDeleteFollowUp)) {
                            onDeleteFollowUp(f.id);
                          }
                        }}
                        className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                        title={st.delete}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: SALES PERFORMANCE */}
      {activeSubTab === 'performance' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 text-white text-[11px] font-bold uppercase tracking-wider">
                  <th className="p-3">{st.thSalesman}</th>
                  <th className="p-3 text-center">{st.thDealers}</th>
                  <th className="p-3 text-center">{st.thInvoices}</th>
                  <th className="p-3 text-right">{st.thTotalSales}</th>
                  <th className="p-3 text-right">{st.thCollected}</th>
                  <th className="p-3 text-right">{st.thPendingDue}</th>
                  <th className="p-3">{st.thTargetProgress}</th>
                  <th className="p-3 text-right">{st.thCommission}</th>
                  <th className="p-3 text-center">{st.thFollowUps}</th>
                  <th className="p-3 text-center">{st.thActions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs font-medium text-slate-700 tabular-nums">
                {salesmanMetrics.map((m) => (
                  <tr key={m.salesman.id} className="hover:bg-slate-50 transition-colors">
                    <td className="p-3">
                      <div className="font-bold text-slate-900">{m.salesman.name}</div>
                      <div className="text-[11px] text-slate-500">{m.salesman.territory}</div>
                    </td>
                    <td className="p-3 text-center font-bold">{m.assignedDealers.length}</td>
                    <td className="p-3 text-center font-bold">{m.invoices.length}</td>
                    <td className="p-3 text-right font-black text-slate-900">
                      ₹{m.totalSales.toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 text-right font-bold text-emerald-700">
                      ₹{m.collected.toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 text-right font-bold text-amber-800">
                      ₹{m.pendingDue.toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 min-w-[150px]">
                      <div className="flex justify-between text-[10px] font-bold mb-1">
                        <span>{m.targetPct}%</span>
                        <span className="text-slate-400">
                          ₹{m.salesman.monthlyTarget.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-600 rounded-full"
                          style={{ width: `${m.targetPct}%` }}
                        />
                      </div>
                    </td>
                    <td className="p-3 text-right font-bold text-indigo-800">
                      ₹{m.estCommission.toLocaleString('en-IN')}
                    </td>
                    <td className="p-3 text-center">
                      <div className="font-bold text-slate-800">
                        {m.openCount} {st.open}
                      </div>
                      {m.overdueCount > 0 && (
                        <div className="text-[10px] font-bold text-red-600">
                          {m.overdueCount} {st.overdueCount}
                        </div>
                      )}
                    </td>
                    <td className="p-3 text-center">
                      <button
                        type="button"
                        onClick={() => setReportSalesman(m.salesman)}
                        className="px-2.5 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg inline-flex items-center space-x-1 cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5 text-emerald-700" />
                        <span>{st.viewReport}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SALES TEAM DIRECTORY */}
      {activeSubTab === 'team' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {salesmen.map((sm) => (
            <div
              key={sm.id}
              className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between gap-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-base font-black text-slate-900">{sm.name}</h3>
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        sm.active
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {sm.active ? st.active : st.inactive}
                    </span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {sm.id} · {sm.territory}
                  </div>
                  <div className="text-xs text-slate-600 mt-1.5">
                    {sm.phone}
                    {sm.email ? ` · ${sm.email}` : ''}
                  </div>
                </div>

                {canManageTeam && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingSalesman({ ...sm });
                      setShowSalesmanModal(true);
                    }}
                    className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                )}
              </div>

              <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs tabular-nums">
                <div>
                  <span className="text-[10px] text-slate-400 block">{st.monthlyTarget}</span>
                  <span className="font-extrabold text-slate-900">
                    ₹{sm.monthlyTarget.toLocaleString('en-IN')}
                  </span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">{st.commissionRate}</span>
                  <span className="font-extrabold text-emerald-800">{sm.commissionRate}%</span>
                </div>
                <div>
                  <span className="text-[10px] text-slate-400 block">{st.joined}</span>
                  <span className="font-bold text-slate-700">{sm.joiningDate}</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs font-bold">
                <button
                  type="button"
                  onClick={() => openNewFollowUpModal(sm.id)}
                  className="text-emerald-700 hover:underline cursor-pointer"
                >
                  + {st.scheduleFollowUp}
                </button>

                {canManageTeam && (
                  <button
                    type="button"
                    onClick={() => onSaveSalesman({ ...sm, active: !sm.active })}
                    className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg cursor-pointer"
                  >
                    {sm.active ? st.deactivate : st.activate}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL: SCHEDULE / EDIT FOLLOW-UP */}
      {showFollowUpModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                {editingFollowUp.id ? st.editFollowUp : st.scheduleDealerFollowUp}
              </h3>
              <button
                type="button"
                onClick={() => setShowFollowUpModal(false)}
                className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveFollowUpSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{st.dealerCustomer}</label>
                <select
                  value={editingFollowUp.customerId || ''}
                  onChange={(e) => {
                    const nextCust = customers.find((c) => c.id === e.target.value);
                    setEditingFollowUp({
                      ...editingFollowUp,
                      customerId: e.target.value,
                      salesmanId: nextCust?.assignedSalesmanId || editingFollowUp.salesmanId,
                    });
                  }}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                >
                  {customers.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.firmName} ({c.name})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{st.assignedSalesman}</label>
                <select
                  value={editingFollowUp.salesmanId || ''}
                  onChange={(e) => setEditingFollowUp({ ...editingFollowUp, salesmanId: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold text-slate-800"
                >
                  {salesmen.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.territory})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{st.followUpDate}</label>
                  <input
                    type="date"
                    required
                    value={editingFollowUp.followUpDate || todayStr}
                    onChange={(e) => setEditingFollowUp({ ...editingFollowUp, followUpDate: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{st.timeOptional}</label>
                  <input
                    type="time"
                    value={editingFollowUp.followUpTime || ''}
                    onChange={(e) => setEditingFollowUp({ ...editingFollowUp, followUpTime: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{st.purpose}</label>
                  <select
                    value={editingFollowUp.purpose || 'Order Booking'}
                    onChange={(e) =>
                      setEditingFollowUp({ ...editingFollowUp, purpose: e.target.value as FollowUpPurpose })
                    }
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  >
                    {PURPOSES.map((p) => (
                      <option key={p} value={p}>
                        {translatePurpose(p)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{st.priority}</label>
                  <select
                    value={editingFollowUp.priority || 'Medium'}
                    onChange={(e) =>
                      setEditingFollowUp({ ...editingFollowUp, priority: e.target.value as FollowUpPriority })
                    }
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {translateStatus(p)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{st.expectedOrderValue}</label>
                  <input
                    type="number"
                    value={editingFollowUp.expectedOrderValue || 0}
                    onChange={(e) =>
                      setEditingFollowUp({ ...editingFollowUp, expectedOrderValue: Number(e.target.value) })
                    }
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{st.linkedInvoice}</label>
                  <select
                    value={editingFollowUp.invoiceId || ''}
                    onChange={(e) => setEditingFollowUp({ ...editingFollowUp, invoiceId: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  >
                    <option value="">{st.noneGeneral}</option>
                    {pendingCustomerInvoices.map((inv) => (
                      <option key={inv.id} value={inv.id}>
                        {inv.invoiceNumber} (₹{inv.balanceAmount.toLocaleString('en-IN')})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{st.notesAgenda}</label>
                <textarea
                  required
                  rows={3}
                  value={editingFollowUp.notes || ''}
                  onChange={(e) => setEditingFollowUp({ ...editingFollowUp, notes: e.target.value })}
                  placeholder={st.notesPlaceholder}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowFollowUpModal(false)}
                  className="px-4 py-2 text-slate-600 font-bold cursor-pointer"
                >
                  {st.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md cursor-pointer"
                >
                  {st.saveFollowUp}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: COMPLETE FOLLOW-UP */}
      {completingFollowUp && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">{st.completeFollowUp}</h3>
              <button
                type="button"
                onClick={() => setCompletingFollowUp(null)}
                className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-3 bg-slate-50 rounded-xl border border-slate-200 text-xs space-y-1">
              <div>
                <span className="text-slate-500">{st.dealer} </span>
                <span className="font-bold text-slate-900">{completingFollowUp.customerFirmName}</span>
              </div>
              <div>
                <span className="text-slate-500">{st.salesmanLabel} </span>
                <span className="font-bold text-slate-900">{completingFollowUp.salesmanName}</span>
              </div>
            </div>

            <form onSubmit={handleCompleteSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{st.outcomeNotes}</label>
                <textarea
                  required
                  rows={3}
                  value={outcomeText}
                  onChange={(e) => setOutcomeText(e.target.value)}
                  placeholder={st.outcomePlaceholder}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-emerald-500"
                />
              </div>

              <label className="flex items-center space-x-2 font-semibold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={scheduleNext}
                  onChange={(e) => setScheduleNext(e.target.checked)}
                  className="rounded border-slate-300 text-emerald-600"
                />
                <span>{st.scheduleNextFollowUp}</span>
              </label>

              {scheduleNext && (
                <div className="space-y-2 p-3 bg-emerald-50/70 rounded-xl border border-emerald-200">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{st.nextFollowUpDate}</label>
                    <input
                      type="date"
                      value={nextFollowUpDate}
                      onChange={(e) => setNextFollowUpDate(e.target.value)}
                      className="w-full p-2 bg-white border border-slate-200 rounded-xl font-bold"
                    />
                  </div>
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">{st.nextNotes}</label>
                    <input
                      type="text"
                      value={nextFollowUpNotes}
                      onChange={(e) => setNextFollowUpNotes(e.target.value)}
                      placeholder={st.nextNotesPlaceholder}
                      className="w-full p-2 bg-white border border-slate-200 rounded-xl"
                    />
                  </div>
                </div>
              )}

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCompletingFollowUp(null)}
                  className="px-4 py-2 text-slate-600 font-bold cursor-pointer"
                >
                  {st.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md cursor-pointer"
                >
                  {st.markCompleted}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD / EDIT SALESMAN */}
      {showSalesmanModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-base font-black text-slate-900">
                {editingSalesman.id ? st.editSalesman : st.addFieldSalesman}
              </h3>
              <button
                type="button"
                onClick={() => setShowSalesmanModal(false)}
                className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSalesmanSubmit} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{st.fullName}</label>
                <input
                  type="text"
                  required
                  value={editingSalesman.name || ''}
                  onChange={(e) => setEditingSalesman({ ...editingSalesman, name: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{st.phoneNumber}</label>
                  <input
                    type="tel"
                    required
                    value={editingSalesman.phone || ''}
                    onChange={(e) => setEditingSalesman({ ...editingSalesman, phone: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{st.emailOptional}</label>
                  <input
                    type="email"
                    value={editingSalesman.email || ''}
                    onChange={(e) => setEditingSalesman({ ...editingSalesman, email: e.target.value })}
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{st.territory}</label>
                <input
                  type="text"
                  required
                  value={editingSalesman.territory || ''}
                  onChange={(e) => setEditingSalesman({ ...editingSalesman, territory: e.target.value })}
                  placeholder={st.territoryPlaceholder}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{st.monthlyTargetInr}</label>
                  <input
                    type="number"
                    value={editingSalesman.monthlyTarget || 0}
                    onChange={(e) =>
                      setEditingSalesman({ ...editingSalesman, monthlyTarget: Number(e.target.value) })
                    }
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{st.commissionPct}</label>
                  <input
                    type="number"
                    step="0.1"
                    value={editingSalesman.commissionRate || 0}
                    onChange={(e) =>
                      setEditingSalesman({ ...editingSalesman, commissionRate: Number(e.target.value) })
                    }
                    className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowSalesmanModal(false)}
                  className="px-4 py-2 text-slate-600 font-bold cursor-pointer"
                >
                  {st.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow-md cursor-pointer"
                >
                  {st.saveSalesman}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: SALESMAN 360 DRILL-DOWN REPORT */}
      {reportSalesman && selectedReportMetrics && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 shrink-0">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                  {st.salesReport360}
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  {reportSalesman.name} · {reportSalesman.territory}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setReportSalesman(null)}
                className="p-1 text-slate-400 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs tabular-nums shrink-0">
              <div className="p-3 bg-slate-50 rounded-xl border border-slate-200">
                <span className="text-slate-400 block">{st.totalSales}</span>
                <span className="font-black text-slate-900 text-sm">
                  ₹{selectedReportMetrics.totalSales.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-3 bg-emerald-50 rounded-xl border border-emerald-200">
                <span className="text-emerald-700 block">{st.collected}</span>
                <span className="font-black text-emerald-900 text-sm">
                  ₹{selectedReportMetrics.collected.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-200">
                <span className="text-amber-700 block">{st.pendingDue}</span>
                <span className="font-black text-amber-900 text-sm">
                  ₹{selectedReportMetrics.pendingDue.toLocaleString('en-IN')}
                </span>
              </div>
              <div className="p-3 bg-indigo-50 rounded-xl border border-indigo-200">
                <span className="text-indigo-700 block">{st.estCommission}</span>
                <span className="font-black text-indigo-900 text-sm">
                  ₹{selectedReportMetrics.estCommission.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            <div className="overflow-y-auto space-y-4 pr-1 text-xs flex-1">
              <div>
                <h4 className="font-bold text-slate-800 mb-2">
                  {st.assignedDealers} ({selectedReportMetrics.assignedDealers.length})
                </h4>
                {selectedReportMetrics.assignedDealers.length === 0 ? (
                  <p className="text-slate-400">{st.noAssignedDealers}</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {selectedReportMetrics.assignedDealers.map((d) => (
                      <div key={d.id} className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                        <div className="font-bold text-slate-900">{d.firmName}</div>
                        <div className="text-slate-500">
                          {d.name} · {d.district}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-bold text-slate-800 mb-2">
                  {st.recentInvoices} ({selectedReportMetrics.invoices.length})
                </h4>
                {selectedReportMetrics.invoices.length === 0 ? (
                  <p className="text-slate-400">{st.noInvoicesRecorded}</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedReportMetrics.invoices.map((inv) => (
                      <div
                        key={inv.id}
                        className="p-2.5 bg-slate-50 rounded-xl border border-slate-200 flex justify-between items-center tabular-nums"
                      >
                        <div>
                          <span className="font-bold text-emerald-800 font-mono">{inv.invoiceNumber}</span>
                          <span className="text-slate-500 ml-2">{inv.customerFirmName}</span>
                        </div>
                        <div className="font-black text-slate-900">
                          ₹{inv.grandTotal.toLocaleString('en-IN')} · {translateStatus(inv.status)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h4 className="font-bold text-slate-800 mb-2">
                  {st.scheduledFollowUps} ({selectedReportMetrics.followUps.length})
                </h4>
                {selectedReportMetrics.followUps.length === 0 ? (
                  <p className="text-slate-400">{st.noFollowUpsRecorded}</p>
                ) : (
                  <div className="space-y-1.5">
                    {selectedReportMetrics.followUps.map((f) => (
                      <div key={f.id} className="p-2.5 bg-slate-50 rounded-xl border border-slate-200">
                        <div className="flex justify-between font-bold text-slate-900">
                          <span>
                            {f.customerFirmName} · {translatePurpose(f.purpose)}
                          </span>
                          <span>
                            {f.followUpDate} ({translateStatus(f.status)})
                          </span>
                        </div>
                        <div className="text-slate-600 mt-0.5">{f.notes}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-between items-center pt-3 border-t border-slate-100 shrink-0 text-xs">
              <button
                type="button"
                onClick={() => {
                  setReportSalesman(null);
                  onNavigateToInvoice();
                }}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl cursor-pointer"
              >
                + {st.newInvoice}
              </button>
              <button
                type="button"
                onClick={() => setReportSalesman(null)}
                className="px-4 py-2 bg-slate-900 text-white font-bold rounded-xl cursor-pointer"
              >
                {st.closeReport}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
