import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HR_PROCESSES,
  normalizeProcessKey,
  expandAdoptionRamp,
  calculateNpv,
  validateHrRoiInput,
  evaluateHrRoi,
  buildSensitivityTable,
  calculateHrToolRoi,
} from './index.js';

const sampleBaseInput = {
  hourlyCost: 60,
  monthlySoftwareCost: 500,
  implementationCost: 3000,
  years: 3,
  discountRate: 0.1,
  adoptionRamp: [0.5, 0.75, 1],
  processes: {
    onboarding: { monthlyVolume: 4, minutesPerTask: 90, minutesAfter: 30 },
    payrollQueries: { monthlyVolume: 30, minutesPerTask: 15, timeSavedPct: 60 },
    leaveAdmin: { monthlyVolume: 40, minutesPerTask: 10, minutesAfter: 2.5 },
    recruitingScreening: { monthlyVolume: 20, minutesPerTask: 20, timeSavedPct: 50 },
    offboarding: { annualVolume: 24, minutesSavedPerTask: 45, hourlyCost: 80 },
  },
};

test('exposes all five standard HR process keys and normalizes aliases', () => {
  assert.deepEqual([...HR_PROCESSES], [
    'onboarding',
    'payrollQueries',
    'leaveAdmin',
    'recruitingScreening',
    'offboarding',
  ]);
  assert.equal(normalizeProcessKey('payroll_queries'), 'payrollQueries');
  assert.equal(normalizeProcessKey('leave admin'), 'leaveAdmin');
  assert.equal(normalizeProcessKey('recruiting-screening'), 'recruitingScreening');
  assert.equal(normalizeProcessKey('unknown_task'), null);
});

test('expands array and linear adoption ramps accurately', () => {
  const arr = expandAdoptionRamp([0.25, 0.5, 1], 5);
  assert.deepEqual(arr, [0.25, 0.5, 1, 1, 1]);

  const lin = expandAdoptionRamp({ startRate: 0.2, steadyRate: 1, rampMonths: 5 }, 6);
  assert.deepEqual(lin, [0.2, 0.4, 0.6, 0.8, 1, 1]);
});

test('computes NPV accurately over N years', () => {
  // -1000 + 600/1.1 + 600/1.21 = -1000 + 545.4545 + 495.8678 = 41.32
  assert.equal(calculateNpv([-1000, 600, 600], 0.1), 41.32);
  assert.equal(calculateNpv([-500, 500], 0), 0);
});

test('computes per-process hours saved, ROI, payback months, and NPV for all five processes', () => {
  const res = evaluateHrRoi(sampleBaseInput);

  // Steady monthly hours per process:
  // onboarding: 4 * 60 / 60 = 4h
  // payrollQueries: 30 * 9 / 60 = 4.5h
  // leaveAdmin: 40 * 7.5 / 60 = 5h
  // recruitingScreening: 20 * 10 / 60 = 3.3333h
  // offboarding: 2 * 45 / 60 = 1.5h
  assert.equal(res.hoursSavedByProcess.onboarding.steadyMonthlyHoursSaved, 4);
  assert.equal(res.hoursSavedByProcess.payrollQueries.steadyMonthlyHoursSaved, 4.5);
  assert.equal(res.hoursSavedByProcess.leaveAdmin.steadyMonthlyHoursSaved, 5);
  assert.equal(res.hoursSavedByProcess.recruitingScreening.steadyMonthlyHoursSaved, 3.33);
  assert.equal(res.hoursSavedByProcess.offboarding.steadyMonthlyHoursSaved, 1.5);

  // Year 1 sum of adoption rates: 0.5 + 0.75 + 10 * 1 = 11.25
  // onboarding year1Hours = 4 * 11.25 = 45h
  assert.equal(res.hoursSavedByProcess.onboarding.year1HoursSaved, 45);
  assert.equal(res.hoursSavedByProcess.offboarding.hourlyCost, 80);
  assert.equal(res.annualSoftwareCost, 6000);
  assert.equal(res.totalCost, 21000);
  assert.equal(res.yearlyBreakdown.length, 3);
  assert.ok(res.totalRoiPct > 0);
  assert.ok(res.npv > 0);
  assert.ok(res.paybackMonths !== null && res.paybackMonths > 0 && res.paybackMonths < 12);
});

test('calculates fractional payback month and returns null when net flow stays negative', () => {
  const exact = evaluateHrRoi({
    hourlyCost: 100,
    monthlySoftwareCost: 500,
    implementationCost: 2500,
    years: 2,
    discountRate: 0.05,
    adoptionRamp: [1],
    processes: {
      // 15 hours/mo * $100 = $1500/mo gross -> $1000/mo net -> $2500 pays back in 2.5 months
      onboarding: { monthlyVolume: 15, minutesSavedPerTask: 60 },
    },
  });
  assert.equal(exact.paybackMonths, 2.5);

  const neverPaysBack = evaluateHrRoi({
    hourlyCost: 50,
    monthlySoftwareCost: 2000,
    implementationCost: 1000,
    years: 2,
    discountRate: 0.08,
    adoptionRamp: [1],
    processes: {
      leaveAdmin: { monthlyVolume: 10, minutesSavedPerTask: 30 }, // 5h * $50 = $250 < $2000
    },
  });
  assert.equal(neverPaysBack.paybackMonths, null);
  assert.ok(neverPaysBack.npv < 0);
});

test('builds low/base/high sensitivity table from caller scenarios without built-in averages', () => {
  const table = buildSensitivityTable(sampleBaseInput, {
    low: { volumeScale: 0.7, adoptionScale: 0.8 },
    base: {},
    high: { volumeScale: 1.2, minutesSavedScale: 1.1 },
  });
  assert.equal(table.rows.length, 3);
  assert.equal(table.rows[0].scenario, 'low');
  assert.equal(table.rows[1].scenario, 'base');
  assert.equal(table.rows[2].scenario, 'high');
  assert.ok(table.rows[0].npv < table.rows[1].npv);
  assert.ok(table.rows[1].npv < table.rows[2].npv);
});

test('rejects missing numbers, out-of-range values, and unknown processes with clear errors', () => {
  const emptyCheck = validateHrRoiInput({});
  assert.equal(emptyCheck.valid, false);
  assert.ok(emptyCheck.errors.some((e) => e.includes('monthlySoftwareCost')));
  assert.ok(emptyCheck.errors.some((e) => e.includes('years')));
  assert.ok(emptyCheck.errors.some((e) => e.includes('discountRate')));
  assert.ok(emptyCheck.errors.some((e) => e.includes('adoptionRamp')));

  const badProc = validateHrRoiInput({
    ...sampleBaseInput,
    processes: {
      onboarding: { monthlyVolume: 5, minutesPerTask: 20, minutesAfter: 30 },
      madeUpTask: { monthlyVolume: 1, minutesSavedPerTask: 5 },
    },
  });
  assert.equal(badProc.valid, false);
  assert.ok(badProc.errors.some((e) => e.includes('cannot exceed minutesPerTask')));
  assert.ok(badProc.errors.some((e) => e.includes('unknown process')));

  assert.throws(() => evaluateHrRoi({}), RangeError);
  assert.throws(() => buildSensitivityTable(sampleBaseInput), TypeError);
});

test('supports explicit flat weekly inputs via calculateHrToolRoi and rejects omitted values', () => {
  const flat = calculateHrToolRoi({
    employees: 40,
    hoursSavedPerWeek: 10,
    hrHourlyCost: 50,
    monthlySoftwareCost: 300,
  });
  assert.equal(flat.annualHoursSaved, 520);
  assert.equal(flat.annualLaborValue, 26000);
  assert.equal(flat.netAnnualSavings, 22400);

  assert.throws(() => calculateHrToolRoi({}), RangeError);
});
