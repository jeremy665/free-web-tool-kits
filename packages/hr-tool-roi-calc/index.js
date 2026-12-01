export function calculateHrToolRoi({ employees = 50, hoursSavedPerWeek = 8, hrHourlyCost = 45, monthlySoftwareCost = 299 } = {}) {
  const emp = Math.max(1, Number(employees));
  const hrs = Math.max(0, Number(hoursSavedPerWeek));
  const rate = Math.max(0, Number(hrHourlyCost));
  const costMo = Math.max(0, Number(monthlySoftwareCost));
  const annualHoursSaved = Math.round(hrs * 52);
  const annualLaborValue = Math.round(annualHoursSaved * rate);
  const annualSoftwareCost = Math.round(costMo * 12);
  const netAnnualSavings = annualLaborValue - annualSoftwareCost;
  const roiPct = annualSoftwareCost > 0 ? Math.round((netAnnualSavings / annualSoftwareCost) * 100) : null;
  const paybackMonths = annualLaborValue > 0 ? Number(((annualSoftwareCost / (annualLaborValue / 12))).toFixed(1)) : null;
  return { employees: emp, annualHoursSaved, annualLaborValue, annualSoftwareCost, netAnnualSavings, roiPct, paybackMonths };
}
