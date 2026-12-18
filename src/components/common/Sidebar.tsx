import React from 'react';
import { UserRole } from '../../types';
import { useLanguage } from '../../i18n/LanguageContext';
import { 
  LayoutDashboard, 
  FileText, 
  Calculator, 
  Users, 
  Package, 
  Sprout, 
  BarChart3, 
  Settings, 
  ShieldCheck,
  Briefcase,
  Cloud
} from 'lucide-react';

export type ActiveTab = 
  | 'dashboard' 
  | 'invoice' 
  | 'estimate' 
  | 'customer' 
  | 'salesmen'
  | 'products' 
  | 'crops' 
  | 'reports' 
  | 'workspace'
  | 'settings' 
  | 'admin';

interface SidebarProps {
  activeTab: ActiveTab;
  onSelectTab: (tab: ActiveTab) => void;
  isOpen: boolean;
  userRole: UserRole;
  lowStockCount: number;
  unpaidInvoiceCount: number;
  pendingFollowUpsCount?: number;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  isOpen,
  userRole,
  lowStockCount,
  unpaidInvoiceCount,
  pendingFollowUpsCount = 0
}) => {
  const { t } = useLanguage();
  if (!isOpen) return null;

  const navItems = [
    {
      id: 'dashboard' as ActiveTab,
      label: t.sidebar.dashboard,
      icon: LayoutDashboard,
      roles: ['ADMIN', 'SALES_MANAGER', 'STOREKEEPER', 'BILLING_STAFF', 'ACCOUNTANT'],
    },
    {
      id: 'invoice' as ActiveTab,
      label: t.sidebar.invoice,
      icon: FileText,
      badge: unpaidInvoiceCount > 0 ? `${unpaidInvoiceCount} ${t.sidebar.unpaidSuffix}` : undefined,
      badgeColor: 'bg-amber-100 text-amber-800 border-amber-300',
      roles: ['ADMIN', 'SALES_MANAGER', 'STOREKEEPER', 'BILLING_STAFF', 'ACCOUNTANT'],
    },
    {
      id: 'estimate' as ActiveTab,
      label: t.sidebar.estimate,
      icon: Calculator,
      roles: ['ADMIN', 'SALES_MANAGER', 'BILLING_STAFF'],
    },
    {
      id: 'customer' as ActiveTab,
      label: t.sidebar.customer,
      icon: Users,
      roles: ['ADMIN', 'SALES_MANAGER', 'BILLING_STAFF', 'ACCOUNTANT'],
    },
    {
      id: 'salesmen' as ActiveTab,
      label: t.sidebar.salesmen,
      icon: Briefcase,
      badge: pendingFollowUpsCount > 0 ? `${pendingFollowUpsCount} ${t.sidebar.dueSuffix}` : undefined,
      badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300',
      roles: ['ADMIN', 'SALES_MANAGER', 'BILLING_STAFF', 'ACCOUNTANT'],
    },
    {
      id: 'products' as ActiveTab,
      label: t.sidebar.products,
      icon: Package,
      badge: lowStockCount > 0 ? `${lowStockCount} ${t.sidebar.lowSuffix}` : undefined,
      badgeColor: 'bg-red-100 text-red-800 border-red-300',
      roles: ['ADMIN', 'STOREKEEPER', 'SALES_MANAGER', 'BILLING_STAFF'],
    },
    {
      id: 'crops' as ActiveTab,
      label: t.sidebar.crops,
      icon: Sprout,
      roles: ['ADMIN', 'SALES_MANAGER', 'STOREKEEPER'],
    },
    {
      id: 'reports' as ActiveTab,
      label: t.sidebar.reports,
      icon: BarChart3,
      roles: ['ADMIN', 'SALES_MANAGER', 'ACCOUNTANT'],
    },
    {
      id: 'workspace' as ActiveTab,
      label: t.sidebar.workspace,
      icon: Cloud,
      roles: ['ADMIN', 'SALES_MANAGER', 'STOREKEEPER', 'BILLING_STAFF', 'ACCOUNTANT'],
    },
    {
      id: 'settings' as ActiveTab,
      label: t.sidebar.settings,
      icon: Settings,
      roles: ['ADMIN', 'SALES_MANAGER', 'ACCOUNTANT', 'STOREKEEPER', 'BILLING_STAFF'],
    },
    {
      id: 'admin' as ActiveTab,
      label: t.sidebar.admin,
      icon: ShieldCheck,
      roles: ['ADMIN'],
    },
  ];

  return (
    <aside className="w-64 bg-slate-900 border-r border-slate-800 flex flex-col justify-between shrink-0 min-h-[calc(100vh-53px)] text-slate-300">
      <div className="p-3 space-y-1">
        <div className="px-3 py-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
          {t.sidebar.mainMenu}
        </div>

        {navItems.map((item) => {
          const isAllowed = item.roles.includes(userRole);
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          if (!isAllowed) return null;

          return (
            <button
              key={item.id}
              onClick={() => onSelectTab(item.id)}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                isActive
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-900/30'
                  : 'hover:bg-slate-800 text-slate-300 hover:text-white'
              }`}
            >
              <div className="flex items-center space-x-2.5">
                <Icon className={`w-4 h-4 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span>{item.label}</span>
              </div>

              {item.badge && (
                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded border ${item.badgeColor}`}>
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Footer Info Box */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/50 m-2 rounded-xl text-[11px] text-slate-400 space-y-1.5">
        <div className="flex items-center justify-between text-slate-300 font-semibold">
          <span>MICRO CROP SCIENCE</span>
          <span className="text-emerald-400">{t.erpSubtitle}</span>
        </div>
        <p className="text-[10px] text-slate-400 leading-tight">
          {t.offlineSyncReady}
        </p>
      </div>
    </aside>
  );
};
