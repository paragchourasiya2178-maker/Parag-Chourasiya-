import React, { useState, useEffect } from 'react';
import { User, UserRole } from '../../types';
import { createServerStaffUser, updateServerUser } from '../../services/api';
import { ShieldCheck, UserPlus, Key, Lock, AlertTriangle, CheckCircle2, Loader2 } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface AdminViewProps {
  users: User[];
  onSaveUsers: (users: User[]) => void;
  currentUser: User;
}

export const AdminView: React.FC<AdminViewProps> = ({ users, onSaveUsers }) => {
  const { t, translateRole } = useLanguage();
  const oa = t.onlineAuth;
  const [userList, setUserList] = useState<User[]>(users);
  const [showAddModal, setShowAddModal] = useState(false);
  const [resetTarget, setResetTarget] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [editLoginId, setEditLoginId] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [newUser, setNewUser] = useState<{
    name: string;
    loginId: string;
    password: string;
    email: string;
    role: UserRole;
    phone: string;
  }>({
    name: '',
    loginId: '',
    password: '',
    email: '',
    role: 'BILLING_STAFF',
    phone: '',
  });

  useEffect(() => {
    setUserList(users);
  }, [users]);

  const showToast = (type: 'success' | 'error', text: string) => {
    setFeedback({ type, text });
    window.setTimeout(() => {
      setFeedback((prev) => (prev?.text === text ? null : prev));
    }, 5000);
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUser.name.trim() || !newUser.loginId.trim() || !newUser.password) return;
    setSaving(true);
    try {
      const res = await createServerStaffUser({
        name: newUser.name.trim(),
        loginId: newUser.loginId.trim().toUpperCase(),
        password: newUser.password,
        role: newUser.role,
        phone: newUser.phone.trim(),
        email: newUser.email.trim(),
      });
      setUserList(res.users);
      onSaveUsers(res.users);
      setShowAddModal(false);
      setNewUser({
        name: '',
        loginId: '',
        password: '',
        email: '',
        role: 'BILLING_STAFF',
        phone: '',
      });
      showToast('success', `${oa.userCreatedSuccess} (${res.user.loginId})`);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const toggleUserActive = async (usr: User) => {
    if (usr.role === 'ADMIN') return;
    setSaving(true);
    try {
      const res = await updateServerUser(usr.id, { active: !usr.active });
      setUserList(res.users);
      onSaveUsers(res.users);
      showToast('success', `${usr.name} (${usr.loginId}) updated.`);
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget || !newPassword) return;
    setSaving(true);
    try {
      const res = await updateServerUser(resetTarget.id, {
        loginId: editLoginId.trim().toUpperCase(),
        password: newPassword,
      });
      setUserList(res.users);
      onSaveUsers(res.users);
      showToast('success', `${oa.passwordUpdatedSuccess} (${res.user.loginId})`);
      setResetTarget(null);
      setNewPassword('');
      setEditLoginId('');
    } catch (err) {
      showToast('error', (err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const missingPasswordStaff = userList.filter(
    (u) => u.role !== 'ADMIN' && u.active && !u.hasPassword
  );

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <div className="flex items-center space-x-2 text-emerald-700 text-xs font-bold uppercase tracking-wider mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>{t.admin.moduleTag}</span>
          </div>
          <h2 className="text-xl font-black text-slate-900">{t.admin.title}</h2>
          <p className="text-xs text-slate-500">{oa.adminUserSubtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddModal(true)}
          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition-all flex items-center space-x-1.5 cursor-pointer self-start md:self-auto"
        >
          <UserPlus className="w-4 h-4" />
          <span>{t.admin.addSystemUser}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center space-x-2 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {missingPasswordStaff.length > 0 && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start space-x-3 text-xs text-amber-900">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-extrabold">{oa.staffPasswordAlertTitle}</div>
            <p className="text-amber-800 mt-0.5">{oa.staffPasswordAlertDesc}</p>
          </div>
        </div>
      )}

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
                <td className="p-2 text-emerald-400">✓ Email Auth</td>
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
                <th className="p-3">{oa.thLoginId}</th>
                <th className="p-3">{t.admin.thNameEmail}</th>
                <th className="p-3">{t.admin.thAssignedRole}</th>
                <th className="p-3">{oa.thAuthType}</th>
                <th className="p-3 text-center">{t.admin.thStatus}</th>
                <th className="p-3 text-center">{t.admin.thAction}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 font-medium">
              {userList.map((usr) => (
                <tr key={usr.id} className="hover:bg-slate-50">
                  <td className="p-3">
                    <span className="font-black font-mono text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      {usr.role === 'ADMIN' ? 'EMAIL' : usr.loginId}
                    </span>
                  </td>
                  <td className="p-3">
                    <div className="font-bold text-slate-900">{usr.name}</div>
                    <div className="text-[10px] text-slate-500">
                      {usr.email || usr.phone || usr.id}
                    </div>
                  </td>
                  <td className="p-3">
                    <span className="font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-200">
                      {translateRole(usr.role)}
                    </span>
                  </td>
                  <td className="p-3">
                    {usr.role === 'ADMIN' ? (
                      <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[10px]">
                        {oa.emailOnlyBadge}
                      </span>
                    ) : usr.hasPassword ? (
                      <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 font-bold text-[10px]">
                        {oa.passwordSetBadge}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 font-bold text-[10px]">
                        {oa.passwordMissingBadge}
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-center">
                    {usr.active ? (
                      <span className="text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded-full">
                        {t.admin.active}
                      </span>
                    ) : (
                      <span className="text-red-600 font-bold bg-red-50 px-2 py-0.5 rounded-full">
                        {t.admin.inactive}
                      </span>
                    )}
                  </td>
                  <td className="p-3 text-center">
                    {usr.role === 'ADMIN' ? (
                      <span className="text-[11px] text-slate-400 font-semibold">
                        {oa.primaryAdminLocked}
                      </span>
                    ) : (
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => {
                            setResetTarget(usr);
                            setEditLoginId(usr.loginId);
                            setNewPassword('');
                          }}
                          className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-blue-800 border border-blue-200 font-bold rounded-lg inline-flex items-center space-x-1 cursor-pointer"
                        >
                          <Lock className="w-3 h-3" />
                          <span>{usr.hasPassword ? oa.resetPasswordBtn : oa.setPasswordBtn}</span>
                        </button>
                        <button
                          type="button"
                          disabled={saving}
                          onClick={() => void toggleUserActive(usr)}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold rounded-lg cursor-pointer"
                        >
                          {usr.active ? t.admin.deactivate : t.admin.activate}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Staff User Modal (Login ID + Password) */}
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
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{oa.loginIdLabel}</label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={32}
                    pattern="[A-Za-z0-9_-]+"
                    placeholder="SLM105"
                    value={newUser.loginId}
                    onChange={(e) =>
                      setNewUser({ ...newUser, loginId: e.target.value.toUpperCase() })
                    }
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold uppercase"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{oa.passwordMinLabel}</label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={newUser.password}
                    onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{t.admin.selectRole}</label>
                <select
                  value={newUser.role}
                  onChange={(e) => setNewUser({ ...newUser, role: e.target.value as UserRole })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-bold"
                >
                  <option value="SALES_MANAGER">{translateRole('SALES_MANAGER')}</option>
                  <option value="STOREKEEPER">{translateRole('STOREKEEPER')}</option>
                  <option value="BILLING_STAFF">{translateRole('BILLING_STAFF')}</option>
                  <option value="ACCOUNTANT">{translateRole('ACCOUNTANT')}</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.admin.phone}</label>
                  <input
                    type="tel"
                    value={newUser.phone}
                    onChange={(e) => setNewUser({ ...newUser, phone: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
                <div>
                  <label className="block font-bold text-slate-700 mb-1">{t.admin.emailAddress}</label>
                  <input
                    type="email"
                    value={newUser.email}
                    onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                  />
                </div>
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 text-slate-600 font-bold cursor-pointer"
                >
                  {t.admin.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-xl shadow flex items-center space-x-1.5 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{t.admin.createUser}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Set / Reset Staff Login ID & Password Modal */}
      {resetTarget && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 shadow-2xl space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              {oa.resetModalTitle}: {resetTarget.name}
            </h3>

            <form onSubmit={handleSavePasswordReset} className="space-y-3 text-xs">
              <div>
                <label className="block font-bold text-slate-700 mb-1">{oa.loginIdLabel}</label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={32}
                  pattern="[A-Za-z0-9_-]+"
                  value={editLoginId}
                  onChange={(e) => setEditLoginId(e.target.value.toUpperCase())}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-mono font-bold uppercase"
                />
              </div>

              <div>
                <label className="block font-bold text-slate-700 mb-1">{oa.newPasswordLabel}</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Min 6 characters"
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl"
                />
              </div>

              <div className="flex justify-end space-x-2 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => setResetTarget(null)}
                  className="px-4 py-2 text-slate-600 font-bold cursor-pointer"
                >
                  {t.admin.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl shadow flex items-center space-x-1.5 cursor-pointer"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  <span>{oa.saveCredentialsBtn}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
