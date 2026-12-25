// Disability Income Protection Planner — shared core.
// Sample/fake data only. Simplified educational model, not insurance advice.
// Money is integer cents everywhere; percentages are whole numbers.

const POLICIES = [
  { id: "essential", name: "Sample Essential Plan", replacementPercent: 50, monthlyCapCents: 400000, eliminationDays: 90, benefitYears: 2, monthlyPremiumCents: 3800, note: "Lower premium, shorter benefit period." },
  { id: "balanced", name: "Sample Balanced Plan", replacementPercent: 60, monthlyCapCents: 600000, eliminationDays: 60, benefitYears: 5, monthlyPremiumCents: 7200, note: "Mid-range premium and waiting period." },
  { id: "comprehensive", name: "Sample Comprehensive Plan", replacementPercent: 65, monthlyCapCents: 800000, eliminationDays: 30, benefitYears: 10, monthlyPremiumCents: 11800, note: "Shortest wait, longest benefit period, highest premium." },
  { id: "employer-group", name: "Sample Employer Group Plan", replacementPercent: 60, monthlyCapCents: 500000, eliminationDays: 180, benefitYears: 2, monthlyPremiumCents: 0, note: "Employer-paid in this sample, but a long 180-day wait." },
];

const DURATIONS_MONTHS = [3, 6, 12, 24, 60];
// Simplified over-insurance guard: total benefits are capped at 80% of income.
const MAX_TOTAL_REPLACEMENT_PERCENT = 80;

const DEFAULT_PROFILE = {
  monthlyIncomeCents: 750000,      // $7,500
  monthlyExpensesCents: 480000,    // $4,800
  savingsCents: 1440000,           // $14,400 (3 months of expenses)
  existingMonthlyBenefitCents: 0,  // no cover yet
  targetReplacementPercent: 60,
};

function isInt(v) { return Number.isInteger(v); }

function validateProfile(p) {
  const errors = {};
  if (!p || typeof p !== "object") return { profile: "Profile object is required" };
  const money = (field, label, { min = 0, max = 100000000 } = {}) => {
    if (!isInt(p[field])) errors[field] = `${label} must be a whole number of cents`;
    else if (p[field] < min || p[field] > max) errors[field] = `${label} is out of the supported range`;
  };
  money("monthlyIncomeCents", "Monthly income", { min: 10000 });
  money("monthlyExpensesCents", "Monthly expenses", { min: 10000 });
  money("savingsCents", "Savings");
  money("existingMonthlyBenefitCents", "Existing monthly benefit");
  if (!isInt(p.targetReplacementPercent) || p.targetReplacementPercent < 10 || p.targetReplacementPercent > MAX_TOTAL_REPLACEMENT_PERCENT)
    errors.targetReplacementPercent = `Target replacement must be a whole percent from 10 to ${MAX_TOTAL_REPLACEMENT_PERCENT}`;
  if (!errors.monthlyIncomeCents && !errors.existingMonthlyBenefitCents &&
      p.existingMonthlyBenefitCents > p.monthlyIncomeCents)
    errors.existingMonthlyBenefitCents = "Existing benefit cannot exceed monthly income in this sample model";
  return errors;
}

function analyze(p) {
  const targetMonthlyBenefitCents = Math.round(p.monthlyIncomeCents * p.targetReplacementPercent / 100);
  const gapCents = Math.max(0, targetMonthlyBenefitCents - p.existingMonthlyBenefitCents);
  const replacementNowPercent = Math.round(p.existingMonthlyBenefitCents / p.monthlyIncomeCents * 1000) / 10;
  const expenseCoveragePercent = Math.round(p.existingMonthlyBenefitCents / p.monthlyExpensesCents * 1000) / 10;
  const runwayMonths = Math.round(p.savingsCents / p.monthlyExpensesCents * 10) / 10;
  const status = p.existingMonthlyBenefitCents >= targetMonthlyBenefitCents ? "covered"
    : p.existingMonthlyBenefitCents >= p.monthlyExpensesCents ? "expenses-covered"
    : p.existingMonthlyBenefitCents > 0 ? "partial" : "exposed";
  const warnings = [];
  if (status === "exposed") warnings.push("No existing disability benefit: income stops, expenses do not.");
  if (runwayMonths < 3) warnings.push(`Savings cover only ${runwayMonths} month(s) of expenses — a long elimination (waiting) period would be hard to bridge.`);
  if (p.monthlyExpensesCents > targetMonthlyBenefitCents)
    warnings.push("Monthly expenses are higher than the target benefit — even hitting the target leaves a monthly shortfall.");
  if (p.targetReplacementPercent > 70)
    warnings.push("Targets above 70% of income are uncommon in real policies; this sample caps total benefits at 80%.");
  return {
    targetMonthlyBenefitCents, gapCents, annualGapCents: gapCents * 12,
    replacementNowPercent, expenseCoveragePercent, runwayMonths, status, warnings,
  };
}

function evaluatePolicy(policy, p) {
  const analysis = analyze(p);
  const grossBenefitCents = Math.min(policy.monthlyCapCents,
    Math.round(p.monthlyIncomeCents * policy.replacementPercent / 100));
  // Over-insurance cap: existing + new cannot exceed 80% of income.
  const headroomCents = Math.max(0,
    Math.round(p.monthlyIncomeCents * MAX_TOTAL_REPLACEMENT_PERCENT / 100) - p.existingMonthlyBenefitCents);
  const payableMonthlyCents = Math.min(grossBenefitCents, headroomCents);
  const totalMonthlyCents = p.existingMonthlyBenefitCents + payableMonthlyCents;
  const effectiveReplacementPercent = Math.round(totalMonthlyCents / p.monthlyIncomeCents * 1000) / 10;
  const meetsTarget = totalMonthlyCents >= analysis.targetMonthlyBenefitCents;
  const shortfallVsExpensesCents = Math.max(0, p.monthlyExpensesCents - totalMonthlyCents);

  const eliminationMonths = policy.eliminationDays / 30;
  const waitingCostCents = Math.round(p.monthlyExpensesCents * eliminationMonths);
  const waitingShortfallCents = Math.max(0, waitingCostCents - p.savingsCents);
  const savingsAfterWaitCents = p.savingsCents - waitingCostCents;

  const payouts = DURATIONS_MONTHS.map((months) => {
    const payableMonths = Math.max(0, Math.min(months, policy.benefitYears * 12) - eliminationMonths);
    return { disabilityMonths: months, payableMonths, payoutCents: Math.round(payableMonths * payableMonthlyCents) };
  });

  const costPer100BenefitCents = payableMonthlyCents > 0
    ? Math.round(policy.monthlyPremiumCents / (payableMonthlyCents / 10000)) : null; // per $100 (10,000 cents) of benefit

  // Transparent score out of 100 — every component is reported, never hidden.
  const targetPoints = Math.round(40 * Math.min(1, totalMonthlyCents / analysis.targetMonthlyBenefitCents) * 10) / 10;
  const waitPoints = Math.round(25 * (waitingCostCents === 0 ? 1 : Math.min(1, p.savingsCents / waitingCostCents)) * 10) / 10;
  const periodPoints = Math.round(20 * Math.min(1, policy.benefitYears / 5) * 10) / 10;
  const costPoints = Math.round(15 * Math.max(0, 1 - policy.monthlyPremiumCents / 15000) * 10) / 10;
  const score = Math.round((targetPoints + waitPoints + periodPoints + costPoints) * 10) / 10;

  const warnings = [];
  if (payableMonthlyCents < grossBenefitCents)
    warnings.push("Benefit trimmed by the sample 80%-of-income total cap (existing cover already uses part of it).");
  if (waitingShortfallCents > 0)
    warnings.push(`Savings do not cover the ${policy.eliminationDays}-day wait: short by $${(waitingShortfallCents / 100).toLocaleString("en-US")} of expenses.`);
  if (!meetsTarget) warnings.push("Total benefit stays below your target replacement.");
  if (shortfallVsExpensesCents > 0)
    warnings.push(`Total benefit is $${(shortfallVsExpensesCents / 100).toLocaleString("en-US")}/month below expenses.`);

  return {
    policy, grossBenefitCents, payableMonthlyCents, totalMonthlyCents,
    effectiveReplacementPercent, meetsTarget, shortfallVsExpensesCents,
    eliminationMonths, waitingCostCents, waitingShortfallCents, savingsAfterWaitCents,
    payouts, annualPremiumCents: policy.monthlyPremiumCents * 12, costPer100BenefitCents,
    scoreBreakdown: { targetPoints, waitPoints, periodPoints, costPoints }, score, warnings,
  };
}

function comparePolicies(p) {
  const results = POLICIES.map((policy) => evaluatePolicy(policy, p))
    .sort((a, b) => b.score - a.score || a.policy.monthlyPremiumCents - b.policy.monthlyPremiumCents);
  results.forEach((r, i) => { r.rank = i + 1; r.isBest = i === 0; });
  return results;
}

function createStore() {
  let nextId = 3;
  const scenarios = [
    { id: "scenario-1", name: "Sample: no cover yet", profile: { ...DEFAULT_PROFILE } },
    { id: "scenario-2", name: "Sample: some employer cover", profile: { ...DEFAULT_PROFILE, existingMonthlyBenefitCents: 200000, savingsCents: 2880000 } },
  ];
  return {
    policies: () => POLICIES,
    listScenarios: () => scenarios.map((s) => ({ ...s, analysis: analyze(s.profile) })),
    addScenario(input) {
      if (!input || typeof input.name !== "string" || !input.name.trim())
        return { errors: { name: "Scenario name is required" } };
      const errors = validateProfile(input.profile);
      if (Object.keys(errors).length) return { errors };
      const scenario = { id: `scenario-${nextId++}`, name: input.name.trim().slice(0, 80), profile: input.profile };
      scenarios.push(scenario);
      return { scenario: { ...scenario, analysis: analyze(scenario.profile) } };
    },
    deleteScenario(id) {
      const i = scenarios.findIndex((s) => s.id === id);
      if (i === -1) return false;
      scenarios.splice(i, 1);
      return true;
    },
  };
}

module.exports = { POLICIES, DURATIONS_MONTHS, MAX_TOTAL_REPLACEMENT_PERCENT, DEFAULT_PROFILE, validateProfile, analyze, evaluatePolicy, comparePolicies, createStore };
