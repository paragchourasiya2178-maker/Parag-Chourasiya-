import React from 'react';
import { UserRole } from '../../types';
import { ShieldAlert } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface RoleGuardProps {
  currentRole: UserRole;
  allowedRoles: UserRole[];
  children: React.ReactNode;
  fallback?: React.ReactNode;
}

export const RoleGuard: React.FC<RoleGuardProps> = ({
  currentRole,
  allowedRoles,
  children,
  fallback
}) => {
  const { t, translateRole } = useLanguage();
  const isAllowed = allowedRoles.includes(currentRole) || currentRole === 'ADMIN';

  if (!isAllowed) {
    if (fallback) return <>{fallback}</>;
    return (
      <div className="p-8 text-center bg-slate-50 border border-slate-200 rounded-xl my-6 max-w-xl mx-auto shadow-sm">
        <div className="inline-flex p-3 bg-amber-100 text-amber-700 rounded-full mb-3">
          <ShieldAlert className="w-8 h-8" />
        </div>
        <h3 className="text-lg font-bold text-slate-900 mb-1">{t.roleGuard.title}</h3>
        <p className="text-sm text-slate-600 mb-4">
          {t.roleGuard.bodyPrefix}<span className="font-semibold text-emerald-700">{translateRole(currentRole)}</span>{t.roleGuard.bodySuffix}
        </p>
        <p className="text-xs text-slate-400">
          {t.roleGuard.hint}
        </p>
      </div>
    );
  }

  return <>{children}</>;
};
