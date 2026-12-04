import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';
import { Alert, Platform } from 'react-native';
import { calculateIpccImpact } from './ipccCalculator';
import { ENVIROSURE_LOGO_BASE64 } from './logoBase64';

export interface MobileTreeRecordForPdf {
  id: number;
  user_id?: number;
  owner_name?: string | null;
  owner_email?: string | null;
  tree_name: string;
  scientific_name?: string | null;
  category?: string | null;
  age?: number;
  height?: number;
  diameter?: number;
  canopy_width?: number;
  cover_area?: number;
  health_condition?: string | null;
  latitude?: string | null;
  longitude?: string | null;
  address?: string | null;
  soil_type?: string | null;
  annual_rainfall?: string | null;
  climate_zone?: string | null;
  tree_density?: string | null;
  oxygen?: number;
  carbon?: number;
  health_score?: number;
  images?: string[];
  status?: string;
  createdAt?: string;
}

export async function generateAndShareTreePdf(record: MobileTreeRecordForPdf): Promise<string | null> {
  try {
    const reportId = `ESA-TR-${String(record.id).padStart(5, '0')}`;
    const generatedDate = new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    const ipcc = calculateIpccImpact({
      treeName: record.tree_name,
      scientificName: record.scientific_name || undefined,
      category: record.category || undefined,
      diameter: record.diameter,
      height: record.height,
      age: record.age,
      canopyWidth: record.canopy_width,
      coverArea: record.cover_area,
      healthCondition: record.health_condition || 'Good',
      annualRainfall: record.annual_rainfall || undefined,
    });

    const carbonVal = record.carbon ?? ipcc.annualCarbonSequestration;
    const oxygenVal = record.oxygen ?? ipcc.annualOxygenProduction;
    const scoreVal = record.health_score ?? ipcc.healthScore;
    const biomassVal = ipcc.totalBiomass;

    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${reportId} - ${record.tree_name}</title>
  <style>
    @page {
      size: A4;
      margin: 15mm 12mm 15mm 12mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    body {
      color: #1e293b;
      background: #ffffff;
      font-size: 12px;
      line-height: 1.4;
      position: relative;
    }

    /* Subtle Diagonal Background Watermark */
    .watermark {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-35deg);
      font-size: 48px;
      font-weight: 900;
      color: rgba(22, 101, 52, 0.04);
      white-space: nowrap;
      pointer-events: none;
      z-index: 0;
      text-transform: uppercase;
      letter-spacing: 5px;
      line-height: 1.3;
      text-align: center;
    }

    .container {
      position: relative;
      z-index: 1;
    }

    /* Header Banner */
    .header {
      background: linear-gradient(135deg, #123524 0%, #166534 100%);
      color: #ffffff;
      padding: 20px 24px;
      border-radius: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
      border-bottom: 4px solid #4ade80;
    }
    .header-left h1 {
      font-size: 18px;
      font-weight: 800;
      letter-spacing: 0.5px;
      color: #ffffff;
      margin-bottom: 4px;
    }
    .header-left p {
      font-size: 11px;
      color: #bbf7d0;
      font-weight: 500;
    }
    .header-right {
      text-align: right;
    }
    .ref-badge {
      background: rgba(255, 255, 255, 0.18);
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 10px;
      font-weight: 700;
      display: inline-block;
      margin-bottom: 4px;
      color: #ffffff;
      letter-spacing: 0.5px;
    }
    .date-text {
      font-size: 10px;
      color: #e2e8f0;
    }

    /* Tree Profile Banner */
    .tree-profile {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-left: 6px solid #16a34a;
      border-radius: 10px;
      padding: 16px 20px;
      margin-bottom: 20px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .tree-name-box h2 {
      font-size: 20px;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 2px;
    }
    .tree-name-box p.scientific {
      font-size: 13px;
      font-style: italic;
      color: #475569;
    }
    .tree-badges {
      text-align: right;
    }
    .badge-pill {
      display: inline-block;
      padding: 4px 10px;
      border-radius: 20px;
      font-size: 10.5px;
      font-weight: 700;
      background: #dcfce7;
      color: #15803d;
      margin-bottom: 4px;
    }
    .health-pill {
      font-size: 11px;
      color: #64748b;
      font-weight: 600;
    }

    /* KPI Highlights Grid */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 12px;
      margin-bottom: 22px;
    }
    .kpi-card {
      padding: 12px 14px;
      border-radius: 10px;
      border: 1px solid #e2e8f0;
    }
    .kpi-card.green { background: #f0fdf4; border-color: #bbf7d0; }
    .kpi-card.blue { background: #eff6ff; border-color: #bfdbfe; }
    .kpi-card.purple { background: #faf5ff; border-color: #e9d5ff; }
    .kpi-card.amber { background: #fefce8; border-color: #fef08a; }

    .kpi-title {
      font-size: 9px;
      font-weight: 800;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 6px;
    }
    .kpi-val {
      font-size: 17px;
      font-weight: 800;
      margin-bottom: 2px;
    }
    .kpi-card.green .kpi-val { color: #15803d; }
    .kpi-card.blue .kpi-val { color: #1d4ed8; }
    .kpi-card.purple .kpi-val { color: #7e22ce; }
    .kpi-card.amber .kpi-val { color: #a16207; }

    .kpi-unit {
      font-size: 9.5px;
      color: #64748b;
    }

    /* Section Headings */
    .section-title {
      font-size: 13px;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      gap: 6px;
    }
    .section-title::before {
      content: "";
      display: inline-block;
      width: 4px;
      height: 14px;
      background: #16a34a;
      border-radius: 2px;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 20px;
      font-size: 11px;
    }
    th {
      background: #f1f5f9;
      color: #334155;
      font-weight: 700;
      text-align: left;
      padding: 7px 10px;
      border: 1px solid #e2e8f0;
      font-size: 10px;
      text-transform: uppercase;
    }
    td {
      padding: 7px 10px;
      border: 1px solid #e2e8f0;
      color: #1e293b;
    }
    tr:nth-child(even) td {
      background: #f8fafc;
    }
    td.bold {
      font-weight: 700;
      color: #0f172a;
    }
    td.highlight {
      font-weight: 700;
      color: #15803d;
    }
    td.desc {
      color: #64748b;
      font-size: 10px;
    }

    /* Certification Box */
    .cert-box {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 14px 18px;
      margin-top: 10px;
      margin-bottom: 20px;
    }
    .cert-title {
      font-size: 11px;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .cert-desc {
      font-size: 10px;
      color: #64748b;
      line-height: 1.4;
    }

    /* Footer */
    .footer {
      border-top: 1px solid #e2e8f0;
      padding-top: 10px;
      display: flex;
      justify-content: space-between;
      color: #94a3b8;
      font-size: 9.5px;
    }
  </style>
</head>
<body>
  <div class="watermark">
    ENVIROSURE AUDITS<br />
    VERIFIED ENVIRONMENTAL RECORD
  </div>

  <div class="container">
    <!-- Header -->
    <div class="header">
      <div style="display: flex; align-items: center; gap: 14px;">
        <div style="background: #ffffff; padding: 6px 10px; border-radius: 8px; display: inline-flex; align-items: center;">
          <img src="${ENVIROSURE_LOGO_BASE64}" alt="Envirosure Logo" style="height: 38px; width: auto; max-width: 140px; object-fit: contain; display: block;" />
        </div>
        <div class="header-left">
          <h1>ENVIROSURE AUDITS & RESEARCH HUB</h1>
          <p>OFFICIAL TREE ENVIRONMENTAL & CARBON SEQUESTRATION REPORT</p>
        </div>
      </div>
      <div class="header-right">
        <div class="ref-badge">REF: ${reportId}</div>
        <div class="date-text">Issued: ${generatedDate}</div>
      </div>
    </div>

    <!-- Tree Profile -->
    <div class="tree-profile">
      <div class="tree-name-box">
        <h2>${record.tree_name}</h2>
        ${record.scientific_name ? `<p class="scientific">${record.scientific_name}</p>` : ''}
      </div>
      <div class="tree-badges">
        <div class="badge-pill">${record.category || 'Forest Tree Asset'}</div>
        <div class="health-pill">Condition: <strong>${record.health_condition ? record.health_condition.toUpperCase() : 'EXCELLENT'}</strong></div>
      </div>
    </div>

    <!-- 4 KPI Boxes -->
    <div class="kpi-grid">
      <div class="kpi-card green">
        <div class="kpi-title">CO₂ Sequestration</div>
        <div class="kpi-val">${carbonVal.toLocaleString()} kg</div>
        <div class="kpi-unit">annual absorption</div>
      </div>
      <div class="kpi-card blue">
        <div class="kpi-title">Oxygen Output</div>
        <div class="kpi-val">${oxygenVal.toLocaleString()} kg</div>
        <div class="kpi-unit">annual generation</div>
      </div>
      <div class="kpi-card purple">
        <div class="kpi-title">Dry Biomass</div>
        <div class="kpi-val">${biomassVal.toLocaleString()} kg</div>
        <div class="kpi-unit">AGB + BGB total</div>
      </div>
      <div class="kpi-card amber">
        <div class="kpi-title">Eco Health Score</div>
        <div class="kpi-val">${scoreVal} / 100</div>
        <div class="kpi-unit">composite index</div>
      </div>
    </div>

    <!-- Botanical & Field Dimensions -->
    <div class="section-title">Botanical & Physical Dimensions</div>
    <table>
      <thead>
        <tr>
          <th>Field Metric</th>
          <th>Recorded Value</th>
          <th>Measurement Standard</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="bold">Trunk Diameter at Breast Height (DBH)</td>
          <td class="highlight">${record.diameter ? `${record.diameter} cm` : '—'}</td>
          <td class="desc">Direct caliper measurement taken at 1.3 meters above ground level</td>
        </tr>
        <tr>
          <td class="bold">Tree Height</td>
          <td class="highlight">${record.height ? `${record.height} m` : '—'}</td>
          <td class="desc">Vertical height from base to highest living crown apical shoot</td>
        </tr>
        <tr>
          <td class="bold">Tree Age</td>
          <td class="highlight">${record.age ? `${record.age} years` : '—'}</td>
          <td class="desc">Chronological stand age / allometric growth ring estimation</td>
        </tr>
        <tr>
          <td class="bold">Crown Canopy Width</td>
          <td class="highlight">${record.canopy_width ? `${record.canopy_width} m` : '—'}</td>
          <td class="desc">Average spread diameter of the photosynthetic tree crown</td>
        </tr>
        <tr>
          <td class="bold">Canopy Cover Area</td>
          <td class="highlight">${record.cover_area ? `${record.cover_area} m²` : '—'}</td>
          <td class="desc">Vertical ground projection area providing shading and cooling</td>
        </tr>
        <tr>
          <td class="bold">Health Status</td>
          <td class="highlight">${record.health_condition || 'Good'}</td>
          <td class="desc">Foliage vigor, canopy fullness, and trunk structural integrity</td>
        </tr>
      </tbody>
    </table>

    <!-- Geospatial & Climate Parameters -->
    <div class="section-title">Geospatial & Site Context</div>
    <table>
      <thead>
        <tr>
          <th>Site Parameter</th>
          <th>Field Record</th>
          <th>Impact Description</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="bold">Site Address / Landmark</td>
          <td>${record.address || 'Field Survey Site'}</td>
          <td class="desc">Registered audit location in project boundary</td>
        </tr>
        <tr>
          <td class="bold">GPS Coordinates</td>
          <td class="bold">${record.latitude && record.longitude ? `${record.latitude}, ${record.longitude}` : '—'}</td>
          <td class="desc">WGS-84 satellite geocoded position</td>
        </tr>
        <tr>
          <td class="bold">Soil Type</td>
          <td>${record.soil_type || 'Loamy'}</td>
          <td class="desc">Subterranean rooting medium and root anchorage</td>
        </tr>
        <tr>
          <td class="bold">Annual Rainfall</td>
          <td>${record.annual_rainfall ? `${record.annual_rainfall} mm/yr` : '—'}</td>
          <td class="desc">Mean precipitation factor for allometric growth</td>
        </tr>
        <tr>
          <td class="bold">Climate Zone</td>
          <td>${record.climate_zone || 'Tropical'}</td>
          <td class="desc">Regional bioclimatic classification</td>
        </tr>
      </tbody>
    </table>

    <!-- IPCC AFOLU Standard Breakdown -->
    <div class="section-title">IPCC AFOLU Allometric Sequestration Parameters</div>
    <table>
      <thead>
        <tr>
          <th>Allometric Variable</th>
          <th>Calculated Value</th>
          <th>IPCC Scientific Standard Reference</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="bold">Wood Density (ρ)</td>
          <td class="highlight">${ipcc.woodDensityUsed.toFixed(2)} g/cm³</td>
          <td class="desc">Species-specific wood specific gravity (Global Wood Density Database)</td>
        </tr>
        <tr>
          <td class="bold">Above-Ground Biomass (AGB)</td>
          <td class="highlight">${ipcc.aboveGroundBiomass.toLocaleString()} kg</td>
          <td class="desc">Chave et al. Pan-tropical equation: 0.0673 × (ρ × DBH² × H)^0.976</td>
        </tr>
        <tr>
          <td class="bold">Below-Ground Biomass (BGB)</td>
          <td class="highlight">${ipcc.belowGroundBiomass.toLocaleString()} kg</td>
          <td class="desc">Root biomass computed via Root-to-Shoot ratio R = ${ipcc.rootShootRatioUsed.toFixed(2)}</td>
        </tr>
        <tr>
          <td class="bold">Total Carbon Stock</td>
          <td class="highlight">${ipcc.totalCarbonStock.toLocaleString()} kg C</td>
          <td class="desc">IPCC default Carbon Fraction CF = 0.47 of dry matter biomass</td>
        </tr>
        <tr>
          <td class="bold">Lifetime CO₂ Equivalent</td>
          <td class="highlight">${ipcc.lifetimeCo2Equivalent.toLocaleString()} kg CO₂</td>
          <td class="desc">Molecular conversion ratio (44/12 = 3.667)</td>
        </tr>
        <tr>
          <td class="bold">Annual Carbon Sequestration</td>
          <td class="highlight">${ipcc.annualCarbonSequestration.toLocaleString()} kg CO₂/yr</td>
          <td class="desc">Annual growth rate adjusted for tree age and crown vitality</td>
        </tr>
        <tr>
          <td class="bold">Annual Oxygen Production</td>
          <td class="highlight">${ipcc.annualOxygenProduction.toLocaleString()} kg O₂/yr</td>
          <td class="desc">Photosynthesis yield stoichiometry (32/44 = 0.727 × CO₂ absorbed)</td>
        </tr>
      </tbody>
    </table>

    <!-- Certification & Audit Verification Box -->
    <div class="cert-box">
      <div class="cert-title">Certified Digital Environmental Audit Record</div>
      <div class="cert-desc">
        This document represents an authenticated digital record of the tree specimen inventoried under the Envirosure Registry. All carbon sequestration metrics adhere to the 2006/2019 Refinement to the IPCC Guidelines for National Greenhouse Gas Inventories (Volume 4, AFOLU, Chapter 4 - Forest Land).
      </div>
    </div>

    <!-- Running Footer -->
    <div class="footer">
      <div>Envirosure Audits & Research Hub • Verified Field Certificate</div>
      <div>Ref: ${reportId} • Page 1 of 1</div>
    </div>
  </div>
</body>
</html>
    `;

    const safeFilename = `${reportId}-${record.tree_name.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;

    const { uri, base64 } = await Print.printToFileAsync({
      html: htmlContent,
      base64: true,
    });

    if (Platform.OS === 'web') {
      // In web, trigger browser download
      const link = document.createElement('a');
      link.href = uri;
      link.download = safeFilename;
      link.click();
    } else {
      let finalUri = uri;
      const targetDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
      if (targetDir && base64) {
        try {
          const destUri = `${targetDir}${safeFilename}`;
          await FileSystem.writeAsStringAsync(destUri, base64, {
            encoding: FileSystem.EncodingType.Base64,
          });
          finalUri = destUri;
        } catch (copyErr) {
          console.warn('[pdfGenerator] Fallback to original uri:', copyErr);
        }
      }

      // In native iOS / Android, open native share / save dialog
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        try {
          await Sharing.shareAsync(finalUri, {
            UTI: '.pdf',
            mimeType: 'application/pdf',
            dialogTitle: `Download ${record.tree_name} Audit Report`,
          });
        } catch (shareErr) {
          console.warn('[pdfGenerator] Sharing rejected, falling back to print dialog:', shareErr);
          await Print.printAsync({ html: htmlContent });
        }
      } else {
        await Print.printAsync({ html: htmlContent });
      }
    }

    return uri;
  } catch (error: any) {
    console.error('[pdfGenerator] Failed to generate PDF:', error);
    Alert.alert('Report Generation Error', error?.message || 'Could not generate PDF report.');
    return null;
  }
}

export interface OverallProjectPdfOptions {
  records: MobileTreeRecordForPdf[];
  user?: {
    id?: number;
    name?: string;
    lname?: string;
    email?: string;
    organization?: string;
  } | null;
  projectName?: string;
  auditLocation?: string;
}

export async function generateAndShareOverallProjectPdf(
  options: OverallProjectPdfOptions
): Promise<string | null> {
  const { records, user, projectName = 'Envirosure Urban & Forest Green Registry' } = options;

  try {
    if (!records || records.length === 0) {
      Alert.alert('No Records', 'There are no tree records to generate an overall project report.');
      return null;
    }

    const reportId = `ESA-PRJ-${new Date().getFullYear()}-${String(Date.now()).slice(-5)}`;
    const generatedDate = new Date().toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
    const generatedTime = new Date().toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
    });

    // Auditor / Lead Name
    const auditorName = user
      ? `${user.name || ''} ${user.lname || ''}`.trim() || user.email || 'Certified Field Auditor'
      : records[0]?.owner_name || 'Envirosure Certified Field Auditor';
    const auditorEmail = user?.email || records[0]?.owner_email || 'audits@envirosure.org';

    // Compute metrics for each tree using IPCC Calculator
    const enrichedRecords = records.map((record, index) => {
      const ipcc = calculateIpccImpact({
        treeName: record.tree_name,
        scientificName: record.scientific_name || undefined,
        category: record.category || undefined,
        diameter: record.diameter,
        height: record.height,
        age: record.age,
        canopyWidth: record.canopy_width,
        coverArea: record.cover_area,
        healthCondition: record.health_condition || 'Good',
        annualRainfall: record.annual_rainfall || undefined,
      });

      const carbonVal = Number(record.carbon) > 0 ? Number(record.carbon) : ipcc.annualCarbonSequestration;
      const oxygenVal = Number(record.oxygen) > 0 ? Number(record.oxygen) : ipcc.annualOxygenProduction;
      const scoreVal = Number(record.health_score) > 0 ? Number(record.health_score) : ipcc.healthScore;
      const biomassVal = ipcc.totalBiomass;
      const carbonStockVal = ipcc.totalCarbonStock;
      const lifetimeCo2Val = ipcc.lifetimeCo2Equivalent;

      return {
        ...record,
        tagId: `ESA-T${String(index + 1).padStart(4, '0')}`,
        carbonVal: Math.round(carbonVal * 10) / 10,
        oxygenVal: Math.round(oxygenVal * 10) / 10,
        scoreVal: Math.round(scoreVal),
        biomassVal: Math.round(biomassVal),
        carbonStockVal: Math.round(carbonStockVal),
        lifetimeCo2Val: Math.round(lifetimeCo2Val),
        coverAreaVal: Number(record.cover_area) || 0,
        ageVal: Number(record.age) || 0,
        heightVal: Number(record.height) || 0,
        diameterVal: Number(record.diameter) || 0,
      };
    });

    // Aggregate Project Totals
    const totalTrees = enrichedRecords.length;
    const totalCarbon = enrichedRecords.reduce((sum, r) => sum + r.carbonVal, 0);
    const totalOxygen = enrichedRecords.reduce((sum, r) => sum + r.oxygenVal, 0);
    const totalBiomass = enrichedRecords.reduce((sum, r) => sum + r.biomassVal, 0);
    const totalCarbonStock = enrichedRecords.reduce((sum, r) => sum + r.carbonStockVal, 0);
    const totalLifetimeCo2 = enrichedRecords.reduce((sum, r) => sum + r.lifetimeCo2Val, 0);
    const totalCoverArea = enrichedRecords.reduce((sum, r) => sum + r.coverAreaVal, 0);

    const avgAge = totalTrees > 0 ? (enrichedRecords.reduce((s, r) => s + r.ageVal, 0) / totalTrees).toFixed(1) : '0';
    const avgHeight = totalTrees > 0 ? (enrichedRecords.reduce((s, r) => s + r.heightVal, 0) / totalTrees).toFixed(1) : '0';
    const avgDbh = totalTrees > 0 ? (enrichedRecords.reduce((s, r) => s + r.diameterVal, 0) / totalTrees).toFixed(1) : '0';
    const avgScore = totalTrees > 0 ? Math.round(enrichedRecords.reduce((s, r) => s + r.scoreVal, 0) / totalTrees) : 0;

    // Environmental Equivalence (EPA / IPCC Standards)
    const vehiclesOffset = (totalCarbon / 4600).toFixed(2);
    const peopleOxygen = Math.round(totalOxygen / 260);
    const totalHectares = (totalCoverArea / 10000).toFixed(3);

    // Group by Species for Summary Breakdown
    const speciesMap = new Map<string, {
      count: number;
      scientific: string;
      category: string;
      totalCarbon: number;
      totalOxygen: number;
      scores: number[];
    }>();

    enrichedRecords.forEach((r) => {
      const key = r.tree_name.trim();
      const existing = speciesMap.get(key) || {
        count: 0,
        scientific: r.scientific_name || '—',
        category: r.category || 'General Flora',
        totalCarbon: 0,
        totalOxygen: 0,
        scores: [],
      };
      existing.count += 1;
      if (r.scientific_name && existing.scientific === '—') existing.scientific = r.scientific_name;
      if (r.category && existing.category === 'General Flora') existing.category = r.category;
      existing.totalCarbon += r.carbonVal;
      existing.totalOxygen += r.oxygenVal;
      existing.scores.push(r.scoreVal);
      speciesMap.set(key, existing);
    });

    const speciesBreakdown = Array.from(speciesMap.entries())
      .map(([name, data]) => ({
        name,
        ...data,
        avgScore: Math.round(data.scores.reduce((a, b) => a + b, 0) / data.scores.length),
        carbonTotal: Math.round(data.totalCarbon * 10) / 10,
        oxygenTotal: Math.round(data.totalOxygen * 10) / 10,
        pct: ((data.count / totalTrees) * 100).toFixed(1),
      }))
      .sort((a, b) => b.count - a.count);

    // Health condition distribution
    const healthDist: Record<string, number> = {
      Excellent: 0,
      Good: 0,
      Moderate: 0,
      Fair: 0,
      Poor: 0,
    };
    enrichedRecords.forEach((r) => {
      const cond = (r.health_condition || 'Good').trim();
      const match = Object.keys(healthDist).find((k) => k.toLowerCase() === cond.toLowerCase()) || 'Good';
      healthDist[match] = (healthDist[match] || 0) + 1;
    });

    // Locations / Addresses recorded
    const uniqueLocations = Array.from(
      new Set(enrichedRecords.map((r) => r.address).filter(Boolean))
    );

    const htmlContent = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${reportId} - Overall Project Environmental Audit</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 12mm 12mm 14mm 12mm;
    }
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
    }
    body {
      color: #1e293b;
      background: #ffffff;
      font-size: 11px;
      line-height: 1.4;
      position: relative;
    }

    /* Subtle Diagonal Watermark */
    .watermark {
      position: fixed;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%) rotate(-35deg);
      font-size: 44px;
      font-weight: 900;
      color: rgba(22, 101, 52, 0.035);
      white-space: nowrap;
      pointer-events: none;
      z-index: 0;
      text-transform: uppercase;
      letter-spacing: 4px;
      line-height: 1.3;
      text-align: center;
    }

    .container {
      position: relative;
      z-index: 1;
    }

    /* Executive Header Banner */
    .header {
      background: linear-gradient(135deg, #0f2e1e 0%, #166534 60%, #15803d 100%);
      color: #ffffff;
      padding: 18px 22px;
      border-radius: 12px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
      border-bottom: 4px solid #4ade80;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 14px;
    }
    .logo-badge {
      background: #ffffff;
      padding: 7px 12px;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 2px 6px rgba(0,0,0,0.15);
    }
    .logo-img {
      height: 38px;
      width: auto;
      max-width: 140px;
      object-fit: contain;
      display: block;
    }
    .header-titles h1 {
      font-size: 17px;
      font-weight: 800;
      letter-spacing: 0.5px;
      color: #ffffff;
      margin-bottom: 2px;
    }
    .header-titles p {
      font-size: 10.5px;
      color: #bbf7d0;
      font-weight: 600;
      letter-spacing: 0.3px;
    }
    .header-right {
      text-align: right;
    }
    .ref-badge {
      background: rgba(255, 255, 255, 0.22);
      padding: 4px 10px;
      border-radius: 6px;
      font-size: 10px;
      font-weight: 800;
      display: inline-block;
      margin-bottom: 4px;
      color: #ffffff;
      letter-spacing: 0.5px;
    }
    .meta-text {
      font-size: 9.5px;
      color: #e2e8f0;
      margin-top: 1px;
    }

    /* Project Scope & Metadata Strip */
    .scope-strip {
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-left: 5px solid #16a34a;
      border-radius: 8px;
      padding: 12px 16px;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      flex-wrap: wrap;
      gap: 12px;
    }
    .scope-item-title {
      font-size: 9px;
      font-weight: 700;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      margin-bottom: 2px;
    }
    .scope-item-val {
      font-size: 12px;
      font-weight: 700;
      color: #0f172a;
    }
    .badge-verified {
      display: inline-block;
      background: #dcfce7;
      color: #15803d;
      font-size: 10px;
      font-weight: 800;
      padding: 3px 8px;
      border-radius: 12px;
      border: 1px solid #86efac;
    }

    /* 6-Card KPI Highlights Grid */
    .kpi-grid {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 10px;
      margin-bottom: 16px;
    }
    .kpi-card {
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid #e2e8f0;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .kpi-card.green { background: #f0fdf4; border-color: #bbf7d0; }
    .kpi-card.blue { background: #eff6ff; border-color: #bfdbfe; }
    .kpi-card.amber { background: #fefce8; border-color: #fef08a; }
    .kpi-card.purple { background: #faf5ff; border-color: #e9d5ff; }
    .kpi-card.teal { background: #f0fdfa; border-color: #99f6e4; }
    .kpi-card.slate { background: #f8fafc; border-color: #cbd5e1; }

    .kpi-title {
      font-size: 8.5px;
      font-weight: 800;
      color: #64748b;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin-bottom: 4px;
    }
    .kpi-val {
      font-size: 15px;
      font-weight: 800;
      margin-bottom: 2px;
      line-height: 1.1;
    }
    .kpi-card.green .kpi-val { color: #15803d; }
    .kpi-card.blue .kpi-val { color: #1d4ed8; }
    .kpi-card.amber .kpi-val { color: #b45309; }
    .kpi-card.purple .kpi-val { color: #7e22ce; }
    .kpi-card.teal .kpi-val { color: #0f766e; }
    .kpi-card.slate .kpi-val { color: #334155; }

    .kpi-sub {
      font-size: 9px;
      color: #64748b;
      font-weight: 500;
    }

    /* Environmental Equivalence Callout Box */
    .impact-box {
      background: linear-gradient(135deg, #f0fdf4 0%, #ecfdf5 100%);
      border: 1px solid #86efac;
      border-radius: 8px;
      padding: 12px 16px;
      margin-bottom: 18px;
      display: flex;
      justify-content: space-around;
      align-items: center;
      gap: 16px;
    }
    .impact-item {
      text-align: center;
      flex: 1;
    }
    .impact-icon {
      font-size: 16px;
      margin-bottom: 2px;
      display: inline-block;
    }
    .impact-num {
      font-size: 14px;
      font-weight: 800;
      color: #166534;
      margin-bottom: 2px;
    }
    .impact-desc {
      font-size: 9.5px;
      color: #475569;
      font-weight: 500;
      line-height: 1.3;
    }

    /* Section Headings */
    .section-title {
      font-size: 12px;
      font-weight: 800;
      color: #0f172a;
      margin-top: 14px;
      margin-bottom: 8px;
      display: flex;
      align-items: center;
      gap: 6px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .section-title::before {
      content: "";
      display: inline-block;
      width: 4px;
      height: 13px;
      background: #16a34a;
      border-radius: 2px;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 16px;
      font-size: 10px;
    }
    th {
      background: #f1f5f9;
      color: #334155;
      font-weight: 700;
      text-align: left;
      padding: 6px 8px;
      border: 1px solid #cbd5e1;
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }
    td {
      padding: 5px 8px;
      border: 1px solid #e2e8f0;
      color: #1e293b;
    }
    tr:nth-child(even) td {
      background: #f8fafc;
    }
    td.bold {
      font-weight: 700;
      color: #0f172a;
    }
    td.highlight {
      font-weight: 700;
      color: #15803d;
    }
    td.num {
      text-align: right;
    }
    th.num {
      text-align: right;
    }
    td.desc {
      color: #64748b;
      font-size: 9px;
    }

    /* Health pill in table */
    .pill {
      display: inline-block;
      padding: 2px 6px;
      border-radius: 10px;
      font-size: 8.5px;
      font-weight: 700;
      text-transform: uppercase;
    }
    .pill.excellent { background: #dcfce7; color: #15803d; }
    .pill.good { background: #e0f2fe; color: #0369a1; }
    .pill.moderate { background: #fef3c7; color: #b45309; }
    .pill.fair { background: #ffedd5; color: #c2410c; }
    .pill.poor { background: #fee2e2; color: #b91c1c; }

    /* Certification & Method Box */
    .cert-box {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 12px 16px;
      margin-top: 14px;
      margin-bottom: 16px;
      display: flex;
      justify-content: space-between;
      gap: 20px;
      page-break-inside: avoid;
    }
    .cert-left {
      flex: 2;
    }
    .cert-title {
      font-size: 11px;
      font-weight: 800;
      color: #0f172a;
      margin-bottom: 4px;
    }
    .cert-desc {
      font-size: 9.5px;
      color: #64748b;
      line-height: 1.4;
    }
    .cert-right {
      flex: 1;
      border-left: 1px dashed #cbd5e1;
      padding-left: 16px;
      display: flex;
      flex-direction: column;
      justify-content: center;
    }
    .signature-line {
      border-bottom: 1px solid #475569;
      height: 28px;
      margin-bottom: 4px;
    }
    .signature-lbl {
      font-size: 9px;
      color: #64748b;
      font-weight: 600;
      text-align: center;
    }

    /* Running Footer */
    .footer {
      border-top: 1px solid #e2e8f0;
      padding-top: 8px;
      display: flex;
      justify-content: space-between;
      color: #94a3b8;
      font-size: 9px;
      margin-top: 14px;
    }

    tr {
      page-break-inside: avoid;
    }
  </style>
</head>
<body>
  <div class="watermark">
    ENVIROSURE AUDITS<br />
    OVERALL PROJECT ENVIRONMENTAL AUDIT
  </div>

  <div class="container">
    <!-- Header -->
    <div class="header">
      <div class="header-left">
        <div class="logo-badge">
          <img src="${ENVIROSURE_LOGO_BASE64}" alt="Envirosure Logo" class="logo-img" />
        </div>
        <div class="header-titles">
          <h1>ENVIROSURE AUDITS & RESEARCH HUB</h1>
          <p>OVERALL PROJECT ENVIRONMENTAL AUDIT & SEQUESTRATION REPORT</p>
        </div>
      </div>
      <div class="header-right">
        <div class="ref-badge">REF: ${reportId}</div>
        <div class="meta-text">Issued: ${generatedDate} ${generatedTime}</div>
        <div class="meta-text">Status: <strong>CERTIFIED AUDIT</strong></div>
      </div>
    </div>

    <!-- Project Scope & Metadata Strip -->
    <div class="scope-strip">
      <div>
        <div class="scope-item-title">Project Name</div>
        <div class="scope-item-val">${projectName}</div>
      </div>
      <div>
        <div class="scope-item-title">Lead Auditor / Officer</div>
        <div class="scope-item-val">${auditorName}</div>
      </div>
      <div>
        <div class="scope-item-title">Auditor Email</div>
        <div class="scope-item-val">${auditorEmail}</div>
      </div>
      <div>
        <div class="scope-item-title">Surveyed Stands</div>
        <div class="scope-item-val">${totalTrees} Audited Specimens</div>
      </div>
      <div>
        <div class="scope-item-title">Audit Protocol</div>
        <div class="scope-item-val"><span class="badge-verified">IPCC AFOLU TIER-1/2</span></div>
      </div>
    </div>

    <!-- 6 KPI Highlight Cards -->
    <div class="kpi-grid">
      <div class="kpi-card green">
        <div>
          <div class="kpi-title">Trees Audited</div>
          <div class="kpi-val">${totalTrees}</div>
        </div>
        <div class="kpi-sub">Field specimen tags</div>
      </div>
      <div class="kpi-card green">
        <div>
          <div class="kpi-title">Annual CO₂ Absorption</div>
          <div class="kpi-val">${totalCarbon.toLocaleString()} <span style="font-size: 10px;">kg</span></div>
        </div>
        <div class="kpi-sub">${(totalCarbon / 1000).toFixed(2)} Metric Tonnes/yr</div>
      </div>
      <div class="kpi-card blue">
        <div>
          <div class="kpi-title">Annual O₂ Production</div>
          <div class="kpi-val">${totalOxygen.toLocaleString()} <span style="font-size: 10px;">kg</span></div>
        </div>
        <div class="kpi-sub">${(totalOxygen / 1000).toFixed(2)} Metric Tonnes/yr</div>
      </div>
      <div class="kpi-card purple">
        <div>
          <div class="kpi-title">Dry Biomass (AGB+BGB)</div>
          <div class="kpi-val">${(totalBiomass / 1000).toFixed(1)} <span style="font-size: 10px;">t</span></div>
        </div>
        <div class="kpi-sub">${totalBiomass.toLocaleString()} kg dry matter</div>
      </div>
      <div class="kpi-card teal">
        <div>
          <div class="kpi-title">Canopy Shaded Area</div>
          <div class="kpi-val">${Math.round(totalCoverArea).toLocaleString()} <span style="font-size: 10px;">m²</span></div>
        </div>
        <div class="kpi-sub">${totalHectares} Hectares footprint</div>
      </div>
      <div class="kpi-card amber">
        <div>
          <div class="kpi-title">Stand Health Index</div>
          <div class="kpi-val">${avgScore} <span style="font-size: 10px;">/ 100</span></div>
        </div>
        <div class="kpi-sub">${avgScore >= 80 ? 'Optimal Vigor' : avgScore >= 60 ? 'Good Condition' : 'Moderate'}</div>
      </div>
    </div>

    <!-- Ecological Impact & Offsets Box -->
    <div class="impact-box">
      <div class="impact-item">
        <div class="impact-icon">🚗</div>
        <div class="impact-num">${vehiclesOffset} Vehicles</div>
        <div class="impact-desc">Equivalent passenger vehicles offset each year in annual carbon emissions</div>
      </div>
      <div class="impact-item" style="border-left: 1px solid #bbf7d0; border-right: 1px solid #bbf7d0; padding: 0 14px;">
        <div class="impact-icon">🫁</div>
        <div class="impact-num">${peopleOxygen} Persons</div>
        <div class="impact-desc">Annual biological oxygen demand sustained for adults (~260 kg O₂/yr each)</div>
      </div>
      <div class="impact-item">
        <div class="impact-icon">🌳</div>
        <div class="impact-num">${(totalLifetimeCo2 / 1000).toFixed(1)} Tonnes CO₂e</div>
        <div class="impact-desc">Total cumulative carbon stored across above-ground & subterranean root systems</div>
      </div>
    </div>

    <!-- Stand Structure & Species Diversity Summary -->
    <div class="section-title">Species Diversity & Stand Composition Breakdown</div>
    <table>
      <thead>
        <tr>
          <th>Species Common Name</th>
          <th>Botanical / Scientific</th>
          <th>Category</th>
          <th class="num">Specimens</th>
          <th class="num">Stand Share</th>
          <th class="num">Total CO₂ (kg/yr)</th>
          <th class="num">Total O₂ (kg/yr)</th>
          <th class="num">Avg Health Score</th>
        </tr>
      </thead>
      <tbody>
        ${speciesBreakdown
          .map(
            (sp) => `
        <tr>
          <td class="bold">${sp.name}</td>
          <td style="font-style: italic; color: #475569;">${sp.scientific}</td>
          <td>${sp.category}</td>
          <td class="num bold">${sp.count}</td>
          <td class="num">${sp.pct}%</td>
          <td class="num highlight">${sp.carbonTotal.toLocaleString()} kg</td>
          <td class="num" style="color: #1d4ed8; font-weight: 700;">${sp.oxygenTotal.toLocaleString()} kg</td>
          <td class="num bold">${sp.avgScore} / 100</td>
        </tr>`
          )
          .join('')}
      </tbody>
    </table>

    <!-- Complete Audited Tree Inventory Table from API Data -->
    <div class="section-title">Audited Field Specimen Ledger (Complete API Records)</div>
    <table>
      <thead>
        <tr>
          <th># Tag</th>
          <th>Specimen Name & Species</th>
          <th>Category</th>
          <th class="num">DBH (cm)</th>
          <th class="num">Height (m)</th>
          <th class="num">Age (yr)</th>
          <th class="num">Canopy (m²)</th>
          <th>Health</th>
          <th class="num">CO₂ (kg/yr)</th>
          <th class="num">O₂ (kg/yr)</th>
          <th class="num">Score</th>
          <th>Survey Location / GPS</th>
        </tr>
      </thead>
      <tbody>
        ${enrichedRecords
          .map((item) => {
            const condClass = (item.health_condition || 'good').toLowerCase();
            const locationStr = item.address
              ? item.address
              : item.latitude && item.longitude
              ? `${item.latitude}, ${item.longitude}`
              : 'Field Site';

            return `
        <tr>
          <td class="bold" style="color: #166534;">${item.tagId}</td>
          <td>
            <div class="bold">${item.tree_name}</div>
            ${item.scientific_name ? `<div style="font-size: 8.5px; font-style: italic; color: #64748b;">${item.scientific_name}</div>` : ''}
          </td>
          <td>${item.category || 'Forest Tree'}</td>
          <td class="num">${item.diameterVal > 0 ? item.diameterVal : '—'}</td>
          <td class="num">${item.heightVal > 0 ? item.heightVal : '—'}</td>
          <td class="num">${item.ageVal > 0 ? item.ageVal : '—'}</td>
          <td class="num">${item.coverAreaVal > 0 ? item.coverAreaVal : '—'}</td>
          <td><span class="pill ${condClass}">${item.health_condition || 'Good'}</span></td>
          <td class="num highlight">${item.carbonVal.toLocaleString()}</td>
          <td class="num" style="color: #1d4ed8; font-weight: 700;">${item.oxygenVal.toLocaleString()}</td>
          <td class="num bold">${item.scoreVal}</td>
          <td class="desc" style="max-width: 140px; word-break: break-word;">${locationStr}</td>
        </tr>`;
          })
          .join('')}
      </tbody>
    </table>

    <!-- Certification & IPCC Compliance Statement -->
    <div class="cert-box">
      <div class="cert-left">
        <div class="cert-title">Certified Digital Environmental Audit Record</div>
        <div class="cert-desc">
          This document represents an authenticated digital record of the overall environmental tree inventory compiled under the Envirosure Registry. All allometric calculations adhere strictly to the 2006/2019 Refinement to the IPCC Guidelines for National Greenhouse Gas Inventories (Volume 4: Agriculture, Forestry and Other Land Use, Chapter 4 - Forest Land) utilizing pantropical equations (Chave et al., 2014) and verified wood specific gravities (Global Wood Density Database).
        </div>
      </div>
      <div class="cert-right">
        <div class="signature-line"></div>
        <div class="signature-lbl">${auditorName}</div>
        <div class="signature-lbl" style="font-size: 8px; color: #94a3b8;">Authorized Environmental Auditor</div>
      </div>
    </div>

    <!-- Running Footer -->
    <div class="footer">
      <div>Envirosure Audits & Research Hub • Official Environmental Project Ledger</div>
      <div>Ref: ${reportId} • Generated on ${generatedDate} ${generatedTime}</div>
    </div>
  </div>
</body>
</html>
    `;

    const safeFilename = `${reportId}-Overall-Project-Report.pdf`;

    const { uri, base64 } = await Print.printToFileAsync({
      html: htmlContent,
      base64: true,
    });

    if (Platform.OS === 'web') {
      // Browser download
      const link = document.createElement('a');
      link.href = uri;
      link.download = safeFilename;
      link.click();
    } else {
      let finalUri = uri;
      const targetDir = FileSystem.documentDirectory || FileSystem.cacheDirectory;
      if (targetDir && base64) {
        try {
          const destUri = `${targetDir}${safeFilename}`;
          await FileSystem.writeAsStringAsync(destUri, base64, {
            encoding: FileSystem.EncodingType.Base64,
          });
          finalUri = destUri;
        } catch (copyErr) {
          console.warn('[pdfGenerator] Fallback to original uri:', copyErr);
        }
      }

      // Native iOS / Android share dialog
      const isAvailable = await Sharing.isAvailableAsync();
      if (isAvailable) {
        try {
          await Sharing.shareAsync(finalUri, {
            UTI: '.pdf',
            mimeType: 'application/pdf',
            dialogTitle: `Download Overall Project Environmental Report (${reportId})`,
          });
        } catch (shareErr) {
          console.warn('[pdfGenerator] Sharing rejected, falling back to print dialog:', shareErr);
          await Print.printAsync({ html: htmlContent });
        }
      } else {
        await Print.printAsync({ html: htmlContent });
      }
    }

    return uri;
  } catch (error: any) {
    console.error('[pdfGenerator] Failed to generate overall project PDF:', error);
    Alert.alert('Project Report Error', error?.message || 'Could not generate overall project PDF report.');
    return null;
  }
}

