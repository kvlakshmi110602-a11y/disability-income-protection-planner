export interface Profile {
  monthlyIncomeCents: number;
  monthlyExpensesCents: number;
  savingsCents: number;
  existingMonthlyBenefitCents: number;
  targetReplacementPercent: number;
}

export interface Analysis {
  targetMonthlyBenefitCents: number;
  gapCents: number;
  annualGapCents: number;
  replacementNowPercent: number;
  expenseCoveragePercent: number;
  runwayMonths: number;
  status: "covered" | "expenses-covered" | "partial" | "exposed";
  warnings: string[];
}

export interface PolicyResult {
  rank: number;
  isBest: boolean;
  policy: {
    id: string; name: string; replacementPercent: number; monthlyCapCents: number;
    eliminationDays: number; benefitYears: number; monthlyPremiumCents: number; note: string;
  };
  payableMonthlyCents: number;
  totalMonthlyCents: number;
  effectiveReplacementPercent: number;
  meetsTarget: boolean;
  waitingCostCents: number;
  waitingShortfallCents: number;
  payouts: { disabilityMonths: number; payableMonths: number; payoutCents: number }[];
  costPer100BenefitCents: number | null;
  score: number;
  scoreBreakdown: { targetPoints: number; waitPoints: number; periodPoints: number; costPoints: number };
  warnings: string[];
}

export interface CompareResponse { analysis: Analysis; comparison: PolicyResult[] }
