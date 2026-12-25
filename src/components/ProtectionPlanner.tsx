import React, { useEffect, useState } from "react";
import type { CompareResponse, Profile } from "../types";

const money = (cents: number) => `$${(cents / 100).toLocaleString("en-US")}`;

const DEFAULTS: Profile = {
  monthlyIncomeCents: 750000,
  monthlyExpensesCents: 480000,
  savingsCents: 1440000,
  existingMonthlyBenefitCents: 0,
  targetReplacementPercent: 60,
};

const FIELDS: { key: keyof Profile; label: string; dollars: boolean }[] = [
  { key: "monthlyIncomeCents", label: "Monthly income ($)", dollars: true },
  { key: "monthlyExpensesCents", label: "Monthly expenses ($)", dollars: true },
  { key: "savingsCents", label: "Savings you could spend ($)", dollars: true },
  { key: "existingMonthlyBenefitCents", label: "Existing monthly disability benefit ($)", dollars: true },
  { key: "targetReplacementPercent", label: "Target income replacement (%)", dollars: false },
];

export default function ProtectionPlanner() {
  const [profile, setProfile] = useState<Profile>(DEFAULTS);
  const [result, setResult] = useState<CompareResponse | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch("/api/compare", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(profile),
    })
      .then(async (r) => {
        const data = await r.json();
        if (!r.ok) { setErrors(data.errors ?? {}); setResult(null); }
        else { setErrors({}); setResult(data); }
      })
      .catch(() => setErrors({ network: "Could not reach the API. Is the server running?" }));
  }, [profile]);

  const best = result?.comparison.find((c) => c.isBest);

  return (
    <main>
      <h1>Disability Income Protection Planner</h1>
      <p>
        Sample-data demo by Venkata Lakshmi Kothapalli (Full Stack Developer, United States).
        Simplified educational model — not insurance advice.
      </p>

      <form aria-label="Your income protection profile">
        {FIELDS.map(({ key, label, dollars }) => (
          <div key={key}>
            <label htmlFor={key}>{label}</label>
            <input
              id={key}
              type="number"
              min={0}
              value={dollars ? profile[key] / 100 : profile[key]}
              aria-invalid={Boolean(errors[key])}
              aria-describedby={errors[key] ? `${key}-error` : undefined}
              onChange={(e) => {
                const raw = Number(e.target.value);
                setProfile({ ...profile, [key]: dollars ? Math.round(raw * 100) : raw });
              }}
            />
            {errors[key] && <p id={`${key}-error`} role="alert">{errors[key]}</p>}
          </div>
        ))}
      </form>

      {result && (
        <>
          <p aria-live="polite">
            Target benefit {money(result.analysis.targetMonthlyBenefitCents)}/month; current gap{" "}
            {money(result.analysis.gapCents)}/month. Savings cover {result.analysis.runwayMonths} months
            of expenses. Status: {result.analysis.status}.
            {best && <> Best-scoring sample policy: {best.policy.name} ({best.score}/100).</>}
          </p>
          {result.analysis.warnings.map((w) => <p key={w}>⚠ {w}</p>)}

          <table>
            <caption>Sample policies ranked by transparent score (target 40 · wait readiness 25 · benefit period 20 · cost 15)</caption>
            <thead>
              <tr>
                <th scope="col">Rank</th><th scope="col">Policy</th><th scope="col">Monthly benefit</th>
                <th scope="col">Replaces</th><th scope="col">Wait</th><th scope="col">Premium</th>
                <th scope="col">Payout if disabled 24 months</th><th scope="col">Score</th>
              </tr>
            </thead>
            <tbody>
              {result.comparison.map((c) => (
                <tr key={c.policy.id}>
                  <th scope="row">{c.rank}{c.isBest ? " (best)" : ""}</th>
                  <td>{c.policy.name}</td>
                  <td>{money(c.payableMonthlyCents)}</td>
                  <td>{c.effectiveReplacementPercent}% of income</td>
                  <td>{c.policy.eliminationDays} days{c.waitingShortfallCents > 0 ? ` — savings short ${money(c.waitingShortfallCents)}` : " — savings cover it"}</td>
                  <td>{money(c.policy.monthlyPremiumCents)}/mo</td>
                  <td>{money(c.payouts.find((p) => p.disabilityMonths === 24)?.payoutCents ?? 0)}</td>
                  <td>{c.score}/100</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </main>
  );
}
