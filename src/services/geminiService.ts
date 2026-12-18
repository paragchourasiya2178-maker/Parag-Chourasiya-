/**
 * Gemini AI Agricultural & Pesticide Advisory Service
 */

import { getApiSessionToken } from './api';

export interface AdvisoryRequest {
  cropName: string;
  season: string;
  symptomsOrTarget: string;
  district?: string;
}

export interface AdvisoryResponse {
  recommendation: string;
  recommendedProducts: string[];
  dosageInstructions: string;
  safetyPrecautions: string[];
  preventiveTips: string;
}

export async function getGeminiCropAdvice(req: AdvisoryRequest): Promise<AdvisoryResponse> {
  try {
    const token = getApiSessionToken();
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const res = await fetch('/api/gemini-crop-advisor', {
      method: 'POST',
      headers,
      body: JSON.stringify(req)
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.recommendation) {
        return data;
      }
    }
  } catch (err) {
    console.warn('Gemini API call via server failed or offline, using expert rules fallback:', err);
  }

  // Fallback intelligent agricultural advisory rules if server/key unavailable
  return getFallbackAdvice(req);
}

function getFallbackAdvice(req: AdvisoryRequest): AdvisoryResponse {
  const crop = req.cropName.toLowerCase();
  const query = req.symptomsOrTarget.toLowerCase();

  if (crop.includes('paddy') || crop.includes('rice')) {
    if (query.includes('borer') || query.includes('pest') || query.includes('worm')) {
      return {
        recommendation: "Target Stem Borer / Leaf Folder in Paddy during vegetative stage.",
        recommendedProducts: ["CropGuard Chlorpyrifos 50% + Cypermethrin 5% EC", "Micro Crop Humic Gold Power"],
        dosageInstructions: "Spray Chlorpyrifos @ 2.5 ml per Litre of water (500 ml/Acre). Mix with Humic Gold @ 2 ml/L for crop vigor.",
        safetyPrecautions: ["Wear gloves and protective mask.", "Spray in morning or late afternoon.", "Avoid spraying during peak bloom."],
        preventiveTips: "Maintain 2-3 cm water level in paddy fields. Avoid excessive Nitrogen fertilizer application."
      };
    }
    return {
      recommendation: "Nutrient Deficiencies & Root Growth Booster for Paddy.",
      recommendedProducts: ["NitroPlus Bio NPK Consortium", "MicroChelate Zinc Sulphate 33% Monohydrate"],
      dosageInstructions: "Soil drench or drip application of NitroPlus @ 1 L/Acre. Basal application of Zinc Sulphate @ 10 kg/Acre.",
      safetyPrecautions: ["Do not mix bio-fertilizers with chemical fungicides."],
      preventiveTips: "Ensure balanced NPK ratio (4:2:1) for optimum tillering and grain weight."
    };
  } else if (crop.includes('cotton')) {
    return {
      recommendation: "Pink Bollworm & Whitefly Management for Cotton.",
      recommendedProducts: ["CropGuard Chlorpyrifos 50% + Cypermethrin 5% EC", "TriGuard Hexaconazole 5% EC"],
      dosageInstructions: "Spray 500 ml/Acre using hollow cone nozzle with 150-200 Litres water per Acre.",
      safetyPrecautions: ["Keep children and livestock away from sprayed fields for 48 hours."],
      preventiveTips: "Install Pheromone traps @ 5 traps/Acre for early bollworm monitoring."
    };
  } else if (crop.includes('wheat')) {
    return {
      recommendation: "Yellow Rust & Micronutrient Deficiency in Wheat.",
      recommendedProducts: ["TriGuard Hexaconazole 5% EC", "MicroChelate Zinc Sulphate 33% Monohydrate"],
      dosageInstructions: "Spray Hexaconazole @ 2 ml/L water on appearance of yellow spots on lower leaves.",
      safetyPrecautions: ["Observe 21-day safety interval before harvest."],
      preventiveTips: "Ensure field drainage and avoid waterlogging during early crown root initiation."
    };
  }

  return {
    recommendation: `General Agronomic Treatment for ${req.cropName}`,
    recommendedProducts: ["Micro Crop Humic Gold Power", "NitroPlus Bio NPK Consortium"],
    dosageInstructions: "Apply Humic Gold @ 500 ml / Acre along with regular irrigation water.",
    safetyPrecautions: ["Store chemicals in original sealed containers away from food and fodder."],
    preventiveTips: "Regular field scouting every 3-4 days helps catch pest attacks before threshold levels."
  };
}
