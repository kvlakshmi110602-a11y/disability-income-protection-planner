// Node built-in test runner: npm test (zero install needed).
const test = require("node:test");
const assert = require("node:assert/strict");
const { POLICIES, DEFAULT_PROFILE, validateProfile, analyze, evaluatePolicy, comparePolicies, createStore } = require("../lib/protection");

const byId = (id) => POLICIES.find((p) => p.id === id);

test("default profile: target, gap and runway are hand-checked", () => {
  const a = analyze(DEFAULT_PROFILE); // $7,500 income, 60% target, $4,800 expenses, $14,400 savings
  assert.equal(a.targetMonthlyBenefitCents, 450000);
  assert.equal(a.gapCents, 450000);
  assert.equal(a.annualGapCents, 5400000);
  assert.equal(a.runwayMonths, 3);
  assert.equal(a.status, "exposed");
});

test("existing cover reduces the gap and changes status", () => {
  const a = analyze({ ...DEFAULT_PROFILE, existingMonthlyBenefitCents: 200000 });
  assert.equal(a.gapCents, 250000);
  assert.equal(a.replacementNowPercent, 26.7);
  assert.equal(a.status, "partial");
  const covered = analyze({ ...DEFAULT_PROFILE, existingMonthlyBenefitCents: 450000 });
  assert.equal(covered.gapCents, 0);
  assert.equal(covered.status, "covered");
});

test("balanced plan pays 60% of income and meets the target", () => {
  const r = evaluatePolicy(byId("balanced"), DEFAULT_PROFILE);
  assert.equal(r.payableMonthlyCents, 450000);
  assert.equal(r.effectiveReplacementPercent, 60);
  assert.equal(r.meetsTarget, true);
  assert.equal(r.shortfallVsExpensesCents, 30000); // $4,800 expenses - $4,500 benefit
});

test("monthly cap binds for high incomes", () => {
  const rich = { ...DEFAULT_PROFILE, monthlyIncomeCents: 2000000 }; // $20,000/mo
  const r = evaluatePolicy(byId("essential"), rich); // 50% = $10,000 but cap is $4,000
  assert.equal(r.grossBenefitCents, 400000);
  assert.equal(r.payableMonthlyCents, 400000);
});

test("80% total cap trims the new benefit when cover already exists", () => {
  const p = { ...DEFAULT_PROFILE, existingMonthlyBenefitCents: 400000 }; // $4,000 existing
  const r = evaluatePolicy(byId("comprehensive"), p); // gross $4,875, headroom 80% of $7,500 - $4,000 = $2,000
  assert.equal(r.grossBenefitCents, 487500);
  assert.equal(r.payableMonthlyCents, 200000);
  assert.ok(r.warnings.some((w) => w.includes("80%")));
});

test("elimination wait: savings must bridge expenses until benefits start", () => {
  const group = evaluatePolicy(byId("employer-group"), DEFAULT_PROFILE); // 180 days = 6 months x $4,800
  assert.equal(group.waitingCostCents, 2880000);
  assert.equal(group.waitingShortfallCents, 1440000);
  const balanced = evaluatePolicy(byId("balanced"), DEFAULT_PROFILE); // 60 days = 2 x $4,800
  assert.equal(balanced.waitingCostCents, 960000);
  assert.equal(balanced.waitingShortfallCents, 0);
  assert.equal(balanced.savingsAfterWaitCents, 480000);
});

test("payouts respect elimination period and benefit-period limit", () => {
  const balanced = evaluatePolicy(byId("balanced"), DEFAULT_PROFILE);
  const at24 = balanced.payouts.find((x) => x.disabilityMonths === 24);
  assert.equal(at24.payableMonths, 22); // 24 - 2 month wait
  assert.equal(at24.payoutCents, 9900000); // 22 x $4,500
  const essential = evaluatePolicy(byId("essential"), DEFAULT_PROFILE);
  const at60 = essential.payouts.find((x) => x.disabilityMonths === 60);
  assert.equal(at60.payableMonths, 21); // capped at 2 benefit years (24) - 3 month wait
  assert.equal(at60.payoutCents, 7875000); // 21 x $3,750
  const at3 = balanced.payouts.find((x) => x.disabilityMonths === 3);
  assert.equal(at3.payableMonths, 1);
});

test("short disability inside the wait pays nothing", () => {
  const group = evaluatePolicy(byId("employer-group"), DEFAULT_PROFILE);
  assert.equal(group.payouts.find((x) => x.disabilityMonths === 3).payoutCents, 0);
  assert.equal(group.payouts.find((x) => x.disabilityMonths === 6).payoutCents, 0);
});

test("cost per $100 of monthly benefit", () => {
  const balanced = evaluatePolicy(byId("balanced"), DEFAULT_PROFILE); // $72 premium / 45 hundreds
  assert.equal(balanced.costPer100BenefitCents, 160); // $1.60
  assert.equal(balanced.annualPremiumCents, 86400);
  const group = evaluatePolicy(byId("employer-group"), DEFAULT_PROFILE);
  assert.equal(group.costPer100BenefitCents, 0);
});

test("transparent score: balanced wins the default profile", () => {
  const ranked = comparePolicies(DEFAULT_PROFILE);
  assert.equal(ranked[0].policy.id, "balanced");
  assert.equal(ranked[0].score, 92.8); // 40 target + 25 wait + 20 period + 7.8 cost
  assert.deepEqual(ranked.map((r) => r.policy.id), ["balanced", "comprehensive", "essential", "employer-group"]);
  for (const r of ranked) {
    const sum = r.scoreBreakdown.targetPoints + r.scoreBreakdown.waitPoints +
      r.scoreBreakdown.periodPoints + r.scoreBreakdown.costPoints;
    assert.equal(Math.round(sum * 10) / 10, r.score);
  }
});

test("free employer plan is not automatically best because of the long wait", () => {
  const ranked = comparePolicies(DEFAULT_PROFILE);
  const group = ranked.find((r) => r.policy.id === "employer-group");
  assert.equal(group.scoreBreakdown.costPoints, 15);
  assert.equal(group.scoreBreakdown.waitPoints, 12.5); // savings cover half the wait
  assert.equal(group.isBest, false);
});

test("warnings flag low runway and expenses above target", () => {
  const a = analyze({ ...DEFAULT_PROFILE, savingsCents: 480000, monthlyExpensesCents: 600000 });
  assert.ok(a.warnings.some((w) => w.includes("month(s) of expenses")));
  assert.ok(a.warnings.some((w) => w.includes("higher than the target benefit")));
});

test("validation rejects bad money, target and over-cover", () => {
  assert.ok(validateProfile({ ...DEFAULT_PROFILE, monthlyIncomeCents: -1 }).monthlyIncomeCents);
  assert.ok(validateProfile({ ...DEFAULT_PROFILE, savingsCents: 10.5 }).savingsCents);
  assert.ok(validateProfile({ ...DEFAULT_PROFILE, targetReplacementPercent: 90 }).targetReplacementPercent);
  assert.ok(validateProfile({ ...DEFAULT_PROFILE, existingMonthlyBenefitCents: 800000 }).existingMonthlyBenefitCents);
  assert.deepEqual(validateProfile(DEFAULT_PROFILE), {});
});

test("scenario store: seeded, validated add, delete, 404-style miss", () => {
  const store = createStore();
  assert.equal(store.listScenarios().length, 2);
  const bad = store.addScenario({ name: "x", profile: { ...DEFAULT_PROFILE, monthlyIncomeCents: 0 } });
  assert.ok(bad.errors.monthlyIncomeCents);
  const ok = store.addScenario({ name: "Mine", profile: DEFAULT_PROFILE });
  assert.equal(ok.scenario.analysis.gapCents, 450000);
  assert.equal(store.deleteScenario(ok.scenario.id), true);
  assert.equal(store.deleteScenario("nope"), false);
});
