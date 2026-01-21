
export interface QuarterlyData {
  name: string; // "Q1", "Q2", etc.
  sold: number;
  target: number;
}

export interface ProjectData {
  id: string;
  city: string;
  projectName: string;
  projectSubName?: string; // e.g., "Masaaken Al-Rawda"
  logoUrl?: string; // URL for the project logo image
  
  // KPI Cards
  totalUnits: number;
  sold2025: number;
  soldPreviousYears: number; // For the "Total" view pages
  reserved: number;
  available: number;
  
  // Financials
  salesValue2025: number; // In Millions
  salesValuePrevious: number; // In Millions
  
  // Charts
  quarterlyData: QuarterlyData[];
  
  // Calculated percentages
  soldPercentage: number;
  
  // Logic to determine if we show reservations or sales (Page 5 vs others)
  type: 'sales' | 'reservations'; 
  
  // Optional: For projects that are aggregates of multiple compounds
  subProjects?: ProjectData[];
}

export type DashboardViewMode = 'summary' | 'total_historical';

export interface QuarterlyOverride {
  sold?: number;
  target?: number;
}

export interface ProjectOverride {
  city?: string;
  projectName?: string;
  projectSubName?: string;
  logoUrl?: string;
  quarterly?: {
    0?: QuarterlyOverride; // Q1
    1?: QuarterlyOverride; // Q2
    2?: QuarterlyOverride; // Q3
    3?: QuarterlyOverride; // Q4
  };
}

export interface DashboardLabels {
  totalUnits: string;
  soldUnits: string;
  reservedUnits: string;
  availableUnits: string;
  soldPrevious: string;
  salesValue: string;
  chartTitle: string;
  chartSold: string;
  chartTarget: string;
  donutLabel: string;
  
  // New labels for full coverage
  viewModeSummary: string;
  viewModeTotal: string;
  inventoryStatusTitle: string;
  totalSoldLabel: string;
  currency: string;
  footerText: string;
  projectLogoPlaceholder: string;
}
