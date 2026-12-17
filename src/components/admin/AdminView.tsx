import React, { useState } from 'react';
import { User, UserRole } from '../../types';
import { ShieldCheck, UserPlus, Key } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface AdminViewProps {
  users: User[];
  onSaveUsers: (users: User[]) => void;
  currentUser: User;
}

export const AdminView: React.FC<AdminViewProps> = ({ users, onSaveUsers }) => {
  const { t, translateRole } = useLanguage();
  const [userList, setUserList] = useState<User[]>([...users]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [newUser, setNewUser] = useState<Partial<User>>({
    name: '',
    email: '',
    role: 'BILLING_STAFF',
    phone: '',
    active: true
  });

  const handleAddUser = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.name || !newUser.email) return;

    const u: User = {
      id: `USR-${Math.floor(100 + Math.random() * 900)}`,
      name: newUser.name!,
      email: newUser.email!,
      role: (newUser.role as UserRole) || 'BILLING_STAFF',
      phone: newUser.phone || '',
      active: true
    };

    const updated = [u, ...userList];
    setUserList(updated);
    onSaveUsers(updated);
    setShowAddModal(false);
  };

  const toggleUserActive = (id: string) => {
    const updated = userList.map(u => u.id === id ? { ...u, active: !u.active } : u);
    setUserList(updated);
    onSaveUsers(updated);
  };

  return (
    <div className="space-y-6">
      
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-2 text-emerald-700 text-xs font-bold uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>{t.admin.moduleTag}</span>
          </div>
          <h2 className="text-xl font-black text-slate-900">
            {t.admin.title}
          </h2>
          <p className="text-xs text-slate-500">
            {t.admin.subtitle}
          </p>
        </div>

        <button
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center space-x-1.5 cursor-pointer self-start md:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          <span>{t.admin.addSystemUser}</span>
        </button>
      </div>

      {/* Role Permissions Matrix Reference */}
      <div className="bg-slate-900 text-white p-5 rounded-2xl shadow-xl space-y-3">
        <h3 className="text-sm font-bold text-emerald-400 flex items-center space-x-2">
          <Key className="w-4 h-4" />
          <span>{t.admin.matrixTitle}</span>
        </h3>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400 uppercase text-[10px]">
                <th className="p-2">{t.admin.thRoleName}</th>
                <th className="p-2">{t.admin.thBilling}</th>
                <th className="p-2">{t.admin.thInventory}</th>
                <th className="p-2">{t.admin.thCustomers}</th>
                <th className="p-2">{t.admin.thGstReports}</th>
                <th className="p-2">{t.admin.thSystemAdmin}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-200">
              <tr>
                <td className="p-2 font-bold text-emerald-300">🔑 {t.login.adminOwner}</td>
                <td className="p-2 text-emerald-400">✓ Full</td>
                <td className="p-2 text-emerald-400">✓ Full</td>
                <td className="p-2 text-emerald-400">✓ Full</td>
                <td className="p-2 text-emerald-400">✓ Full</td>
                <td className="p-2 text-emerald-400">✓ Full</td>
              </tr>
              <tr>
                <td className="p-2 font-bold text-blue-300">📊 {t.login.salesManager}</td>
                <td className="p-2 text-emerald-400">✓ Create / Edit</td>
                <td className="p-2 text-slate-400">View Only</td>
                <td className="p-2 text-emerald-400">✓ Manage</td>
                <td className="p-2 text-emerald-400">✓ Sales Reports</td>
                <td className="p-2 text-red-400">✕ Restricted</td>
              </tr>
              <tr>
                <td className="p-2 font-bold text-amber-300">📦 {t.login.storekeeper}</td>
                <td className="p-2 text-slate-400">View Only</td>
                <td className="p-2 text-emerald-400">✓ Inward / Batches</td>
                <td className="p-2 text-slate-400">View Only</td>
                <td className="p-2 text-slate-400">Stock Report</td>
                <td className="p-2 text-red-400">✕ Restricted</td>
              </tr>
              <tr>
                <td className="p-2 font-bold text-indigo-300">🧾 {t.login.billingStaff}</td>
                <td className="p-2 text-emerald-400">✓ Invoices & Estimates</td>
                <td className="p-2 text-slate-400">View Stock</td>
                <td className="p-2 text-emerald-400">✓ Add & Receive Payments</td>
                <td className="p-2 text-red-400">✕ Restricted</td>
                <td className="p-2 text-red-400">✕ Restricted</td>
              </tr>
              <tr>
                <td className="p-2 font-bold text-purple-300">⚖️ {translateRole('ACCOUNTANT')}</td>
                <td className="p-2 text-slate-400">View Statements</td>
                <td className="p-2 text-slate-400">Stock Valuation</td>
                <td className="p-2 text-emerald-400">✓ Customer Ledgers</td>
                <td className="p-2 text-emerald-400">✓ GSTR-1 Tax Export</td>
                <td className="p-2 text-red-400">✕ Restricted</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* User Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden text-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-900 text-white font-bold uppercase text-[10px]">
                <th className="p-3">{t.admin.thUserId}</th>
                <th className="p-3">{t.admin.thNameEmail}</th>
                <th className="p-3">{t.admin.thAssignedRole}</th>
                <th className="p-3">{t.admin.thPhoneNumber}</th>
                <th className="p-3 text-center">{t.admin.thStatus}</th>
                <th className="p-3 text-center">{t.admin.thAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {userList.map(usr => (
                <tr key={usr.id} className="hover:bg-slate-50">
                  <td className="p-3 font-bold font-mono text-emerald-800">{usr.id}</td>
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{usr.name}</div>
                    <div className="text-[10px] text-slate-400">{usr.email}</div>
                  </td>
                  <td className="p-3">
                    <span className="font-bold px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-200">
                      {translateRole(usr.role)}
                    </span>
                  </td>
                  <td className="p-3 font-semibold">{usr.phone || 'N/A'}</td>
                  <td className="p-3 text-center">
                    {usr.active ? (
                      <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full">{t.admin.active}</span>
                    ) : (
                      <span className="text-red-600 font-bold bg-red-50 px-2 py-0.5 rounded-full">{t.admin.inactive}</span>
                    )}
                  </td>
                  <td className="p-3 text-center">
                    <button
                      onClick={() => toggleUserActive(usr.id)}
                      className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg"
                    >
                      {usr.active ? t.admin.deactivate : t.admin.activate}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add User Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">{t.admin.addModalTitle}</h3>

            <form onSubmit={handleAddUser} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.admin.fullName}</label>
                <input
                  type="text"
                  required
                  value={newUser.name}
                  onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.admin.emailAddress}</label>
                <input
                  type="email"
                  required
                  value={newUser.email}
                  onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.admin.selectRole}</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value as any })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="ADMIN">{translateRole('ADMIN')}</option>
                  <option value="SALES_MANAGER">{translateRole('SALES_MANAGER')}</option>
                  <option value="STOREKEEPER">{translateRole('STOREKEEPER')}</option>
                  <option value="BILLING_STAFF">{translateRole('BILLING_STAFF')}</option>
                  <option value="ACCOUNTANT">{translateRole('ACCOUNTANT')}</option>
                </select>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.admin.phone}</label>
                <input
                  type="tel"
                  value={newUser.phone}
                  onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                  className="w-full p-2 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-slate-600 font-bold"
                >
                  {t.admin.cancel}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow"
                >
                  {t.admin.createUser}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

    </div>
  );
};
