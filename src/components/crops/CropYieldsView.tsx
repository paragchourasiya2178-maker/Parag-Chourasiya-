import React from 'react';
import { CropSchedule, Product } from '../../types';
import { Sprout, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';

interface CropYieldsViewProps {
  cropSchedules: CropSchedule[];
  products: Product[];
}

export const CropYieldsView: React.FC<CropYieldsViewProps> = ({ cropSchedules }) => {
  const { t, translateStatus } = useLanguage();

  return (
    <div className="space-y-6">
      
      {/* Header Bar */}
      <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white p-6 rounded-2xl shadow-lg border border-emerald-800">
        <div className="flex items-center space-x-2 text-emerald-300 text-xs font-bold uppercase tracking-widest mb-1">
          <Sprout className="w-4 h-4" />
          <span>{t.crops.moduleTag}</span>
        </div>
        <h2 className="text-2xl font-black text-white">
          {t.crops.title}
        </h2>
        <p className="text-xs text-emerald-100/80 mt-1 max-w-2xl">
          {t.crops.subtitle}
        </p>
      </div>

      {/* Crop Cards List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {cropSchedules.map((crop) => (
          <div key={crop.id} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-[10px] font-bold text-emerald-800 uppercase tracking-wider block">
                  {crop.district} {t.crops.districtSuffix}
                </span>
                <h3 className="text-lg font-black text-slate-900">{crop.cropName}</h3>
                <p className="text-xs text-slate-500 font-medium">{t.crops.variety} {crop.variety}</p>
              </div>

              <span className={`text-xs font-extrabold px-3 py-1 rounded-full ${
                crop.stage === 'Harvesting' ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
              }`}>
                {translateStatus(crop.stage)}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200 text-xs text-center">
              <div>
                <span className="text-[10px] text-slate-400 block font-semibold">{t.crops.sownArea}</span>
                <span className="font-extrabold text-slate-900 tabular-nums">{crop.areaAcres.toLocaleString()} {t.crops.acres}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block font-semibold">{t.crops.estTotalYield}</span>
                <span className="font-black text-emerald-800 tabular-nums">{crop.estimatedYieldTons.toLocaleString()} {t.crops.tons}</span>
              </div>
              <div>
                <span className="text-[10px] text-slate-400 block font-semibold">{t.crops.harvestDate}</span>
                <span className="font-extrabold text-slate-900 tabular-nums">{crop.expectedHarvestDate}</span>
              </div>
            </div>

            {crop.activePestWarning && (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900 flex items-start space-x-2">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  <span className="font-bold block">{t.crops.activePestWarning} ({translateStatus(crop.pestThreatLevel)} {t.crops.threatSuffix})</span>
                  <span>{crop.activePestWarning}</span>
                </div>
              </div>
            )}

            <div>
              <span className="text-xs font-bold text-slate-700 block mb-1.5">
                {t.crops.recommendedProducts}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {crop.recommendedProducts.map((p, i) => (
                  <span key={i} className="text-[11px] font-bold bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-lg border border-emerald-200 flex items-center space-x-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                    <span>{p}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>

    </div>
  );
};
