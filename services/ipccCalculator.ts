/**
 * IPCC (Intergovernmental Panel on Climate Change) AFOLU Guidelines
 * Allometric Biomass & Carbon Sequestration Calculator
 *
 * References:
 * - IPCC 2006 / 2019 Refinement Guidelines for National Greenhouse Gas Inventories:
 *   Volume 4 (AFOLU), Chapter 4 (Forest Land).
 * - Chave et al. (2005, 2014) pantropical allometric equations:
 *   AGB = 0.0673 * (ρ * DBH^2 * H)^0.976 (where ρ = 0.60 g/cm³ standard wood density).
 * - Root-to-shoot ratio R = 0.26 (IPCC default for tropical/subtropical trees).
 * - Carbon Fraction CF = 0.47 (47% of dry biomass).
 * - Molecular conversion factor CO2/C = 44/12 = 3.667.
 * - Photosynthetic O2 production stoichiometry: 1 kg CO2 absorbed yields ~0.727 kg O2 released.
 */

export interface TreeMeasurementInputs {
  treeName?: string;
  scientificName?: string;
  category?: string;
  diameter?: number | string;      // Trunk diameter at breast height (DBH in cm)
  height?: number | string;        // Total tree height in meters
  age?: number | string;           // Tree age in years
  canopyWidth?: number | string;   // Canopy width in meters
  coverArea?: number | string;     // Canopy cover area in sq. meters
  healthCondition?: string;        // 'Excellent' | 'Good' | 'Moderate' | 'Poor' | 'Critical'
  annualRainfall?: number | string;// Annual rainfall in mm/year
}

export interface SpeciesAllometricParams {
  woodDensity: number;       // Wood specific gravity ρ in g/cm³
  rootShootRatio: number;    // Root-to-shoot ratio R (BGB / AGB)
  oxygenFactor: number;      // Photosynthetic oxygen efficiency multiplier
  growthCategory: 'fast' | 'moderate' | 'slow';
}

export interface IpccImpactResult {
  aboveGroundBiomass: number;      // AGB in kg dry matter
  belowGroundBiomass: number;      // BGB in kg dry matter
  totalBiomass: number;            // Total dry biomass in kg
  totalCarbonStock: number;        // Total carbon stored in kg C
  lifetimeCo2Equivalent: number;   // Total lifetime CO2 equivalent in kg CO2
  annualCarbonSequestration: number;// Annual CO2 sequestration in kg CO2 / year
  annualOxygenProduction: number;   // Annual O2 released in kg O2 / year
  healthScore: number;             // Environmental / ecological score (0 - 100)
  woodDensityUsed: number;         // Species-specific wood density used (g/cm³)
  rootShootRatioUsed: number;      // Species-specific root-to-shoot ratio used
  methodology: string;             // Scientific citation & tier
}

/**
 * Botanical & Ecological Parameters Matrix for Common & Indian Tree Species
 * Sources:
 * - Forest Survey of India (FSI) Biomass & Carbon Stock Technical Reports
 * - Global Wood Density Database (Chave et al. 2009, Zanne et al. 2009)
 * - IPCC AFOLU Guidelines Chapter 4 Tables 4.4 & 4.14
 */
const SPECIES_DATABASE: Record<string, SpeciesAllometricParams> = {
  // Common hardwoods & medicinal trees
  neem: { woodDensity: 0.72, rootShootRatio: 0.28, oxygenFactor: 1.15, growthCategory: 'moderate' },
  'azadirachta indica': { woodDensity: 0.72, rootShootRatio: 0.28, oxygenFactor: 1.15, growthCategory: 'moderate' },

  banyan: { woodDensity: 0.48, rootShootRatio: 0.26, oxygenFactor: 1.20, growthCategory: 'moderate' },
  'ficus benghalensis': { woodDensity: 0.48, rootShootRatio: 0.26, oxygenFactor: 1.20, growthCategory: 'moderate' },

  peepal: { woodDensity: 0.46, rootShootRatio: 0.26, oxygenFactor: 1.30, growthCategory: 'moderate' },
  'ficus religiosa': { woodDensity: 0.46, rootShootRatio: 0.26, oxygenFactor: 1.30, growthCategory: 'moderate' },

  mango: { woodDensity: 0.62, rootShootRatio: 0.25, oxygenFactor: 1.05, growthCategory: 'moderate' },
  'mangifera indica': { woodDensity: 0.62, rootShootRatio: 0.25, oxygenFactor: 1.05, growthCategory: 'moderate' },

  teak: { woodDensity: 0.65, rootShootRatio: 0.24, oxygenFactor: 1.00, growthCategory: 'slow' },
  sagwan: { woodDensity: 0.65, rootShootRatio: 0.24, oxygenFactor: 1.00, growthCategory: 'slow' },
  'tectona grandis': { woodDensity: 0.65, rootShootRatio: 0.24, oxygenFactor: 1.00, growthCategory: 'slow' },

  sal: { woodDensity: 0.85, rootShootRatio: 0.24, oxygenFactor: 1.05, growthCategory: 'slow' },
  'shorea robusta': { woodDensity: 0.85, rootShootRatio: 0.24, oxygenFactor: 1.05, growthCategory: 'slow' },

  sheesham: { woodDensity: 0.78, rootShootRatio: 0.26, oxygenFactor: 1.05, growthCategory: 'moderate' },
  'dalbergia sissoo': { woodDensity: 0.78, rootShootRatio: 0.26, oxygenFactor: 1.05, growthCategory: 'moderate' },

  jamun: { woodDensity: 0.70, rootShootRatio: 0.26, oxygenFactor: 1.10, growthCategory: 'moderate' },
  'syzygium cumini': { woodDensity: 0.70, rootShootRatio: 0.26, oxygenFactor: 1.10, growthCategory: 'moderate' },

  arjun: { woodDensity: 0.74, rootShootRatio: 0.26, oxygenFactor: 1.10, growthCategory: 'moderate' },
  'terminalia arjuna': { woodDensity: 0.74, rootShootRatio: 0.26, oxygenFactor: 1.10, growthCategory: 'moderate' },

  gulmohar: { woodDensity: 0.50, rootShootRatio: 0.22, oxygenFactor: 0.95, growthCategory: 'fast' },
  'delonix regia': { woodDensity: 0.50, rootShootRatio: 0.22, oxygenFactor: 0.95, growthCategory: 'fast' },

  amaltas: { woodDensity: 0.68, rootShootRatio: 0.25, oxygenFactor: 1.00, growthCategory: 'moderate' },
  'cassia fistula': { woodDensity: 0.68, rootShootRatio: 0.25, oxygenFactor: 1.00, growthCategory: 'moderate' },

  babul: { woodDensity: 0.79, rootShootRatio: 0.35, oxygenFactor: 0.95, growthCategory: 'moderate' },
  kikar: { woodDensity: 0.79, rootShootRatio: 0.35, oxygenFactor: 0.95, growthCategory: 'moderate' },
  'acacia nilotica': { woodDensity: 0.79, rootShootRatio: 0.35, oxygenFactor: 0.95, growthCategory: 'moderate' },

  amla: { woodDensity: 0.72, rootShootRatio: 0.26, oxygenFactor: 1.05, growthCategory: 'moderate' },
  'phyllanthus emblica': { woodDensity: 0.72, rootShootRatio: 0.26, oxygenFactor: 1.05, growthCategory: 'moderate' },

  kadamba: { woodDensity: 0.48, rootShootRatio: 0.24, oxygenFactor: 1.10, growthCategory: 'fast' },
  'neolamarckia cadamba': { woodDensity: 0.48, rootShootRatio: 0.24, oxygenFactor: 1.10, growthCategory: 'fast' },

  mahua: { woodDensity: 0.82, rootShootRatio: 0.28, oxygenFactor: 1.05, growthCategory: 'slow' },
  'madhuca longifolia': { woodDensity: 0.82, rootShootRatio: 0.28, oxygenFactor: 1.05, growthCategory: 'slow' },

  tamarind: { woodDensity: 0.88, rootShootRatio: 0.28, oxygenFactor: 1.10, growthCategory: 'slow' },
  imli: { woodDensity: 0.88, rootShootRatio: 0.28, oxygenFactor: 1.10, growthCategory: 'slow' },
  'tamarindus indica': { woodDensity: 0.88, rootShootRatio: 0.28, oxygenFactor: 1.10, growthCategory: 'slow' },

  eucalyptus: { woodDensity: 0.68, rootShootRatio: 0.20, oxygenFactor: 1.05, growthCategory: 'fast' },
  bamboo: { woodDensity: 0.55, rootShootRatio: 0.30, oxygenFactor: 1.35, growthCategory: 'fast' },

  moringa: { woodDensity: 0.35, rootShootRatio: 0.22, oxygenFactor: 0.90, growthCategory: 'fast' },
  drumstick: { woodDensity: 0.35, rootShootRatio: 0.22, oxygenFactor: 0.90, growthCategory: 'fast' },

  khejri: { woodDensity: 0.80, rootShootRatio: 0.38, oxygenFactor: 1.00, growthCategory: 'slow' },
  'prosopis cineraria': { woodDensity: 0.80, rootShootRatio: 0.38, oxygenFactor: 1.00, growthCategory: 'slow' },

  sandalwood: { woodDensity: 0.88, rootShootRatio: 0.26, oxygenFactor: 1.00, growthCategory: 'slow' },
  chandan: { woodDensity: 0.88, rootShootRatio: 0.26, oxygenFactor: 1.00, growthCategory: 'slow' },
  'santalum album': { woodDensity: 0.88, rootShootRatio: 0.26, oxygenFactor: 1.00, growthCategory: 'slow' },

  ashoka: { woodDensity: 0.64, rootShootRatio: 0.25, oxygenFactor: 1.05, growthCategory: 'moderate' },
  'saraca asoca': { woodDensity: 0.64, rootShootRatio: 0.25, oxygenFactor: 1.05, growthCategory: 'moderate' },
};

// IPCC Tier 1 Pan-Tropical Default values when species is unspecified
const IPCC_TIER_1_DEFAULT: SpeciesAllometricParams = {
  woodDensity: 0.60,
  rootShootRatio: 0.26,
  oxygenFactor: 1.00,
  growthCategory: 'moderate',
};

// Find species-specific botanical parameters
function getSpeciesParams(name?: string, scientific?: string): { params: SpeciesAllometricParams; isSpeciesSpecific: boolean; matchedName: string } {
  const candidates = [scientific, name].filter(Boolean).map((s) => s!.toLowerCase().trim());
  for (const raw of candidates) {
    if (SPECIES_DATABASE[raw]) {
      return { params: SPECIES_DATABASE[raw], isSpeciesSpecific: true, matchedName: raw };
    }
    // Partial search (e.g. "neem tree" -> matches "neem")
    for (const key of Object.keys(SPECIES_DATABASE)) {
      if (raw.includes(key) || key.includes(raw)) {
        return { params: SPECIES_DATABASE[key], isSpeciesSpecific: true, matchedName: key };
      }
    }
  }
  return { params: IPCC_TIER_1_DEFAULT, isSpeciesSpecific: false, matchedName: 'Pan-tropical Average' };
}

// Health condition multipliers on annual photosynthesis rate
const HEALTH_MULTIPLIERS: Record<string, number> = {
  excellent: 1.10,
  good: 1.00,
  moderate: 0.75,
  poor: 0.45,
  critical: 0.20,
};

export function calculateIpccImpact(inputs: TreeMeasurementInputs): IpccImpactResult {
  let dbh = Number(inputs.diameter) || 0;
  let height = Number(inputs.height) || 0;
  const age = Math.max(0, Number(inputs.age) || 0);
  const canopy = Number(inputs.canopyWidth) || 0;
  const area = Number(inputs.coverArea) || (canopy > 0 ? Math.PI * Math.pow(canopy / 2, 2) : 0);
  const rainfall = Number(inputs.annualRainfall) || 0;

  // Lookup species-specific wood density, root-shoot ratio, and oxygen coefficient
  const { params: speciesParams, isSpeciesSpecific, matchedName } = getSpeciesParams(inputs.treeName, inputs.scientificName);

  // Fallbacks if diameter or height is missing
  if (dbh <= 0) {
    if (area > 0) {
      dbh = Math.sqrt(area / Math.PI) * 10;
    } else if (height > 0) {
      dbh = Math.max(5, Math.pow(height / 0.85, 1.05));
    } else {
      dbh = 15;
    }
  }

  if (height <= 0) {
    height = Math.max(2, 1.3 * Math.pow(dbh, 0.65));
  }

  // 1. Above-Ground Biomass (AGB) in kg dry matter
  // Chave et al. (2014) equation using species-specific wood density (ρ in g/cm³)
  const woodDensity = speciesParams.woodDensity;
  const allometricTerm = woodDensity * Math.pow(dbh, 2) * height;
  const agb = 0.0673 * Math.pow(allometricTerm, 0.976);

  // 2. Below-Ground Biomass (BGB) in kg dry matter
  // Species-specific root-to-shoot ratio R (e.g. 0.35 for arid Acacia, 0.26 for general tropicals)
  const rootShootRatio = speciesParams.rootShootRatio;
  const bgb = agb * rootShootRatio;

  // 3. Total Biomass (kg)
  const totalBiomass = agb + bgb;

  // 4. Carbon Stock (kg C)
  // IPCC default Carbon Fraction CF = 0.47
  const carbonFraction = 0.47;
  const totalCarbonStock = totalBiomass * carbonFraction;

  // 5. Lifetime CO2 Equivalent (kg CO2 eq)
  const lifetimeCo2 = totalCarbonStock * (44 / 12);

  // 6. Annual Carbon Sequestration Rate (kg CO2/year)
  const healthKey = (inputs.healthCondition || 'good').toLowerCase().trim();
  const healthMultiplier = HEALTH_MULTIPLIERS[healthKey] ?? 1.00;

  // Growth curve factor based on species growth category
  const growthFactor = speciesParams.growthCategory === 'fast' ? 1.25 : speciesParams.growthCategory === 'slow' ? 0.85 : 1.00;

  let baseAnnualCo2: number;
  if (age >= 1) {
    baseAnnualCo2 = (lifetimeCo2 / age) * growthFactor;
  } else {
    baseAnnualCo2 = Math.max(6, lifetimeCo2 * 0.12 * growthFactor);
  }

  const annualCarbon = Math.max(3, Math.min(180, baseAnnualCo2 * healthMultiplier));

  // 7. Annual Oxygen Production (kg O2/year)
  // Photosynthesis stoichiometry (32/44 = 0.727) multiplied by species-specific foliage oxygen coefficient
  const annualOxygen = annualCarbon * (32 / 44) * speciesParams.oxygenFactor;

  // 8. Environmental / Ecological Health Score (0 - 100)
  const carbonFactor = Math.min(40, (annualCarbon / 35) * 40);
  const canopyFactor = Math.min(30, (area / 25) * 30 + (canopy / 6) * 10);
  const conditionFactor = healthKey === 'excellent' ? 30 : healthKey === 'good' ? 24 : healthKey === 'moderate' ? 16 : healthKey === 'poor' ? 8 : 4;
  const rainfallBonus = rainfall > 0 ? Math.min(5, rainfall / 400) : 2;

  const rawScore = Math.round(carbonFactor + canopyFactor + conditionFactor + rainfallBonus);
  const healthScore = Math.min(100, Math.max(10, rawScore));

  const tierCitation = isSpeciesSpecific
    ? `IPCC Tier 2 (${matchedName.toUpperCase()}: Wood Density ρ=${woodDensity.toFixed(2)} g/cm³, R=${rootShootRatio.toFixed(2)}, CF=0.47)`
    : `IPCC Tier 1 Pan-tropical (Chave Model: ρ=0.60 g/cm³, R=0.26, CF=0.47)`;

  return {
    aboveGroundBiomass: Math.round(agb * 10) / 10,
    belowGroundBiomass: Math.round(bgb * 10) / 10,
    totalBiomass: Math.round(totalBiomass * 10) / 10,
    totalCarbonStock: Math.round(totalCarbonStock * 10) / 10,
    lifetimeCo2Equivalent: Math.round(lifetimeCo2 * 10) / 10,
    annualCarbonSequestration: Math.round(annualCarbon * 10) / 10,
    annualOxygenProduction: Math.round(annualOxygen * 10) / 10,
    healthScore,
    woodDensityUsed: woodDensity,
    rootShootRatioUsed: rootShootRatio,
    methodology: tierCitation,
  };
}
