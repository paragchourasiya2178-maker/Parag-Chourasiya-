import React, { useState } from 'react';
import { Sprout } from 'lucide-react';
import { DEFAULT_COMPANY_LOGO } from '../../data/initialData';

interface CompanyLogoProps {
  logoUrl?: string;
  companyName?: string;
  className?: string;
  imgClassName?: string;
  iconClassName?: string;
}

export const CompanyLogo: React.FC<CompanyLogoProps> = ({
  logoUrl,
  companyName = 'MICRO CROP SCIENCE',
  className = 'w-10 h-10 rounded-xl bg-white p-1 flex items-center justify-center overflow-hidden shrink-0',
  imgClassName = 'w-full h-full object-contain',
  iconClassName = 'w-5 h-5 text-emerald-600'
}) => {
  const [hasError, setHasError] = useState(false);
  const src = logoUrl && logoUrl.trim() ? logoUrl : DEFAULT_COMPANY_LOGO;

  return (
    <div className={className}>
      {!hasError && src ? (
        <img
          src={src}
          alt={`${companyName} Logo`}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className={imgClassName}
        />
      ) : (
        <Sprout className={iconClassName} />
      )}
    </div>
  );
};
