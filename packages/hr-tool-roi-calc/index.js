/**
 * @typedef {'onboarding'|'payrollQueries'|'leaveAdmin'|'recruitingScreening'|'offboarding'} HrProcessKey
 */

/**
 * @typedef {Object} HrProcessInput
 * @property {number} [monthlyVolume] - Tasks handled per month (provide monthlyVolume or annualVolume).
 * @property {number} [annualVolume] - Tasks handled per year (used if monthlyVolume is omitted).
 * @property {number} [minutesPerTask] - Current minutes spent per task before the tool.
 * @property {number} [minutesAfter] - Expected minutes spent per task after the tool (<= minutesPerTask).
 * @property {number} [timeSavedPct] - Percentage reduction in task time (0 to 100), alternative to minutesAfter.
 * @property {number} [minutesSavedPerTask] - Direct minutes saved per task, alternative to minutesPerTask + minutesAfter/timeSavedPct.
 * @property {number} [hourlyCost] - Optional process-specific loaded hourly rate; falls back to top-level hourlyCost.
 */

/**
 * @typedef {Object} LinearAdoptionRamp
 * @property {number} startRate - Month 1 adoption fraction (0 to 1).
 * @property {number} steadyRate - Target steady-state adoption fraction (0 to 1).
 * @property {number} rampMonths - Number of months to reach steadyRate (integer >= 1).
 */

/**
 * @typedef {Object} HrRoiInput
 * @property {Partial<Record<HrProcessKey | string, HrProcessInput>>} processes - Per-process volume and time inputs supplied by the caller.
 * @property {number} [hourlyCost] - Default loaded hourly labor cost for processes that omit their own hourlyCost.
 * @property {number} monthlySoftwareCost - Recurring monthly software subscription fee (>= 0).
 * @property {number} [implementationCost=0] - One-time upfront setup, migration, and training fee (>= 0).
 * @property {number} [annualMaintenanceCost=0] - Optional extra recurring yearly admin/support fee (>= 0).
 * @property {number[] | LinearAdoptionRamp} adoptionRamp - Monthly adoption curve (values 0..1) supplied by the caller.
 * @property {number} years - Evaluation horizon in whole years (integer >= 1).
 * @property {number} discountRate - Annual discount rate as decimal (e.g. 0.08 for 8%, must be > -1).
 */

/**
 * @typedef {Object} ProcessSavingsSummary
 * @property {HrProcessKey} process - Canonical process key.
 * @property {number} monthlyVolume - Normalized monthly task volume.
 * @property {number} minutesSavedPerTask - Minutes saved per task.
 * @property {number} hourlyCost - Loaded hourly cost applied to this process.
 * @property {number} steadyMonthlyHoursSaved - Monthly hours saved at steady-state adoption.
 * @property {number} year1HoursSaved - Hours saved in year 1 after adoption ramp.
 * @property {number} totalHoursSaved - Total hours saved across the full horizon.
 * @property {number} year1LaborValue - Labor value saved in year 1.
 * @property {number} totalLaborValue - Total labor value saved across the full horizon.
 */

/**
 * @typedef {Object} YearlyCashFlowRow
 * @property {number} year - 1-based year index.
 * @property {number} avgAdoptionRate - Mean adoption rate across the 12 months of this year.
 * @property {number} hoursSaved - Total hours saved in this year.
 * @property {number} laborValue - Gross labor value saved in this year.
 * @property {number} softwareCost - Software + maintenance cost paid in this year.
 * @property {number} netCashFlow - Operating net cash flow (laborValue - softwareCost) for this year.
 * @property {number} discountedCashFlow - Present value of this year's netCashFlow.
 * @property {number} cumulativeNet - Cumulative net cash flow including year 0 implementation cost.
 */

/**
 * @typedef {Object} HrRoiResult
 * @property {number} years - Evaluation horizon in years.
 * @property {number} discountRate - Annual discount rate used for NPV.
 * @property {Record<string, ProcessSavingsSummary>} hoursSavedByProcess - Breakdown by HR process.
 * @property {number} steadyAnnualHoursSaved - Full-adoption annualized hours saved.
 * @property {number} year1HoursSaved - Actual year 1 hours saved after ramp.
 * @property {number} totalHoursSaved - Cumulative hours saved over N years.
 * @property {number} year1LaborValue - Year 1 labor savings.
 * @property {number} totalLaborValue - Total labor savings over N years.
 * @property {number} implementationCost - Upfront year 0 cost.
 * @property {number} annualSoftwareCost - Recurring yearly software + maintenance cost.
 * @property {number} totalCost - Implementation cost plus N years of software/maintenance cost.
 * @property {number} netYear1Savings - Year 1 labor value minus year 1 total cost (including upfront).
 * @property {number} totalNetSavings - Total labor value minus total cost over N years.
 * @property {number|null} year1RoiPct - Year 1 return on investment percentage (null if year 1 cost is 0).
 * @property {number|null} totalRoiPct - Full-horizon ROI percentage (null if total cost is 0).
 * @property {number|null} paybackMonths - Months to reach cumulative cash-flow break-even (null if never breaks even).
 * @property {number} npv - Net present value over N years at discountRate.
 * @property {YearlyCashFlowRow[]} yearlyBreakdown - Year-by-year cash flows and discounted values.
 */

/**
 * @typedef {Object} SensitivityScenarioSpec
 * @property {number} [volumeScale=1] - Multiplier applied to every process volume.
 * @property {number} [minutesSavedScale=1] - Multiplier applied to minutes saved per task.
 * @property {number} [adoptionScale=1] - Multiplier applied to monthly adoption rates (clamped to 0..1).
 * @property {number} [hourlyCostScale=1] - Multiplier applied to hourly labor cost.
 * @property {number} [softwareCostScale=1] - Multiplier applied to recurring software cost.
 * @property {number} [implementationCostScale=1] - Multiplier applied to upfront implementation cost.
 * @property {number} [discountRate] - Optional scenario-specific discount rate override.
 */

/** @type {ReadonlyArray<HrProcessKey>} */
export const HR_PROCESSES = Object.freeze([
  'onboarding',
  'payrollQueries',
  'leaveAdmin',
  'recruitingScreening',
  'offboarding',
]);

/** @type {Record<string, HrProcessKey>} */
const PROCESS_ALIASES = {
  onboarding: 'onboarding',
  payrollqueries: 'payrollQueries',
  payroll_queries: 'payrollQueries',
  'payroll-queries': 'payrollQueries',
  'payroll queries': 'payrollQueries',
  leaveadmin: 'leaveAdmin',
  leave_admin: 'leaveAdmin',
  'leave-admin': 'leaveAdmin',
  'leave admin': 'leaveAdmin',
  recruitingscreening: 'recruitingScreening',
  recruiting_screening: 'recruitingScreening',
  'recruiting-screening': 'recruitingScreening',
  'recruiting screening': 'recruitingScreening',
  offboarding: 'offboarding',
};

const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const r4 = (n) => Math.round((n + Number.EPSILON) * 10000) / 10000;

/**
 * Resolve a process key alias to its canonical name, or null if unsupported.
 * @param {string} rawKey
 * @returns {HrProcessKey|null}
 */
export function normalizeProcessKey(rawKey) {
  const cleaned = String(rawKey || '').trim().toLowerCase();
  return PROCESS_ALIASES[cleaned] || null;
}

/**
 * Expand a caller-supplied adoption ramp (array or linear ramp object) into a monthly array of length totalMonths.
 * @param {number[] | LinearAdoptionRamp} adoptionRamp
 * @param {number} totalMonths
 * @returns {number[]}
 */
export function expandAdoptionRamp(adoptionRamp, totalMonths) {
  if (!Number.isInteger(totalMonths) || totalMonths < 1) {
    throw new RangeError('totalMonths must be an integer >= 1');
  }

  if (Array.isArray(adoptionRamp)) {
    if (adoptionRamp.length === 0) {
      throw new RangeError('adoptionRamp array must contain at least one monthly rate between 0 and 1');
    }
    const out = [];
    for (let m = 0; m < totalMonths; m++) {
      const v = Number(adoptionRamp[Math.min(m, adoptionRamp.length - 1)]);
      if (!Number.isFinite(v) || v < 0 || v > 1) {
        throw new RangeError(`adoptionRamp[${Math.min(m, adoptionRamp.length - 1)}] must be between 0 and 1`);
      }
      out.push(v);
    }
    return out;
  }

  if (adoptionRamp && typeof adoptionRamp === 'object') {
    const startRate = Number(adoptionRamp.startRate);
    const steadyRate = Number(adoptionRamp.steadyRate);
    const rampMonths = Number(adoptionRamp.rampMonths);
    if (!Number.isFinite(startRate) || startRate < 0 || startRate > 1) {
      throw new RangeError('adoptionRamp.startRate must be between 0 and 1');
    }
    if (!Number.isFinite(steadyRate) || steadyRate < 0 || steadyRate > 1) {
      throw new RangeError('adoptionRamp.steadyRate must be between 0 and 1');
    }
    if (!Number.isInteger(rampMonths) || rampMonths < 1) {
      throw new RangeError('adoptionRamp.rampMonths must be an integer >= 1');
    }

    const out = [];
    for (let m = 0; m < totalMonths; m++) {
      if (rampMonths === 1 || m >= rampMonths - 1) {
        out.push(steadyRate);
      } else {
        const t = m / (rampMonths - 1);
        out.push(r4(startRate + (steadyRate - startRate) * t));
      }
    }
    return out;
  }

  throw new TypeError('adoptionRamp must be an array of monthly fractions (0..1) or { startRate, steadyRate, rampMonths }');
}

/**
 * Compute Net Present Value for an array of periodic cash flows starting at t = 0.
 * @param {number[]} cashFlows - Cash flows where index 0 is t=0 (e.g. upfront investment) and index t is period t.
 * @param {number} discountRate - Periodic discount rate as decimal (must be > -1).
 * @returns {number}
 */
export function calculateNpv(cashFlows, discountRate) {
  if (!Array.isArray(cashFlows) || cashFlows.length === 0) {
    throw new TypeError('cashFlows must be a non-empty array of finite numbers');
  }
  if (typeof discountRate !== 'number' || !Number.isFinite(discountRate) || discountRate <= -1) {
    throw new RangeError('discountRate must be a finite number greater than -1');
  }

  let total = 0;
  for (let t = 0; t < cashFlows.length; t++) {
    const cf = cashFlows[t];
    if (typeof cf !== 'number' || !Number.isFinite(cf)) {
      throw new TypeError(`cashFlows[${t}] must be a finite number`);
    }
    total += cf / Math.pow(1 + discountRate, t);
  }
  return r2(total);
}

/**
 * Extract minutes saved per task from a caller's process input without assuming any defaults.
 * @param {HrProcessInput} p
 * @param {string} label
 * @param {string[]} errors
 * @returns {number}
 */
function resolveMinutesSaved(p, label, errors) {
  if (p.minutesSavedPerTask !== undefined) {
    if (typeof p.minutesSavedPerTask !== 'number' || !Number.isFinite(p.minutesSavedPerTask) || p.minutesSavedPerTask < 0) {
      errors.push(`${label}.minutesSavedPerTask must be a finite number >= 0`);
      return 0;
    }
    if (p.minutesPerTask !== undefined && p.minutesSavedPerTask > p.minutesPerTask) {
      errors.push(`${label}.minutesSavedPerTask cannot exceed minutesPerTask`);
      return 0;
    }
    return p.minutesSavedPerTask;
  }

  if (typeof p.minutesPerTask !== 'number' || !Number.isFinite(p.minutesPerTask) || p.minutesPerTask < 0) {
    errors.push(`${label}.minutesPerTask must be provided as a finite number >= 0 (or provide minutesSavedPerTask)`);
    return 0;
  }

  if (p.minutesAfter !== undefined) {
    if (typeof p.minutesAfter !== 'number' || !Number.isFinite(p.minutesAfter) || p.minutesAfter < 0) {
      errors.push(`${label}.minutesAfter must be a finite number >= 0`);
      return 0;
    }
    if (p.minutesAfter > p.minutesPerTask) {
      errors.push(`${label}.minutesAfter (${p.minutesAfter}) cannot exceed minutesPerTask (${p.minutesPerTask})`);
      return 0;
    }
    return p.minutesPerTask - p.minutesAfter;
  }

  if (p.timeSavedPct !== undefined) {
    if (typeof p.timeSavedPct !== 'number' || !Number.isFinite(p.timeSavedPct) || p.timeSavedPct < 0 || p.timeSavedPct > 100) {
      errors.push(`${label}.timeSavedPct must be a finite number between 0 and 100`);
      return 0;
    }
    return p.minutesPerTask * (p.timeSavedPct / 100);
  }

  errors.push(`${label} must specify minutesAfter, timeSavedPct, or minutesSavedPerTask`);
  return 0;
}

/**
 * Validate an HrRoiInput object without throwing. Returns structured errors for every missing or invalid field.
 * @param {HrRoiInput} input
 * @returns {{ valid: boolean, errors: string[] }}
 */
export function validateHrRoiInput(input) {
  /** @type {string[]} */
  const errors = [];
  if (!input || typeof input !== 'object') {
    return { valid: false, errors: ['input must be an object'] };
  }

  if (typeof input.monthlySoftwareCost !== 'number' || !Number.isFinite(input.monthlySoftwareCost) || input.monthlySoftwareCost < 0) {
    errors.push('monthlySoftwareCost must be a finite number >= 0');
  }

  if (input.implementationCost !== undefined) {
    if (typeof input.implementationCost !== 'number' || !Number.isFinite(input.implementationCost) || input.implementationCost < 0) {
      errors.push('implementationCost must be a finite number >= 0');
    }
  }

  if (input.annualMaintenanceCost !== undefined) {
    if (typeof input.annualMaintenanceCost !== 'number' || !Number.isFinite(input.annualMaintenanceCost) || input.annualMaintenanceCost < 0) {
      errors.push('annualMaintenanceCost must be a finite number >= 0');
    }
  }

  if (typeof input.years !== 'number' || !Number.isInteger(input.years) || input.years < 1) {
    errors.push('years must be an integer >= 1');
  }

  if (typeof input.discountRate !== 'number' || !Number.isFinite(input.discountRate) || input.discountRate <= -1) {
    errors.push('discountRate must be a finite number > -1');
  }

  if (input.hourlyCost !== undefined) {
    if (typeof input.hourlyCost !== 'number' || !Number.isFinite(input.hourlyCost) || input.hourlyCost < 0) {
      errors.push('hourlyCost must be a finite number >= 0');
    }
  }

  // Validate adoptionRamp
  if (input.adoptionRamp === undefined || input.adoptionRamp === null) {
    errors.push('adoptionRamp is required (array of monthly fractions 0..1 or { startRate, steadyRate, rampMonths })');
  } else {
    try {
      expandAdoptionRamp(input.adoptionRamp, 12);
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  }

  // Validate processes
  if (!input.processes || typeof input.processes !== 'object' || Array.isArray(input.processes)) {
    errors.push('processes must be an object keyed by HR process name');
  } else {
    const entries = Object.entries(input.processes);
    if (entries.length === 0) {
      errors.push(`processes must include at least one process (${HR_PROCESSES.join(', ')})`);
    }
    const seenCanonical = new Set();
    for (const [rawKey, proc] of entries) {
      const canonical = normalizeProcessKey(rawKey);
      if (!canonical) {
        errors.push(`unknown process "${rawKey}"; expected one of: ${HR_PROCESSES.join(', ')}`);
        continue;
      }
      if (seenCanonical.has(canonical)) {
        errors.push(`duplicate process entry for "${canonical}"`);
        continue;
      }
      seenCanonical.add(canonical);

      const label = `processes.${rawKey}`;
      if (!proc || typeof proc !== 'object') {
        errors.push(`${label} must be an object`);
        continue;
      }

      const hasMonthly = proc.monthlyVolume !== undefined;
      const hasAnnual = proc.annualVolume !== undefined;
      if (!hasMonthly && !hasAnnual) {
        errors.push(`${label} must provide monthlyVolume or annualVolume`);
      }
      if (hasMonthly && (typeof proc.monthlyVolume !== 'number' || !Number.isFinite(proc.monthlyVolume) || proc.monthlyVolume < 0)) {
        errors.push(`${label}.monthlyVolume must be a finite number >= 0`);
      }
      if (hasAnnual && (typeof proc.annualVolume !== 'number' || !Number.isFinite(proc.annualVolume) || proc.annualVolume < 0)) {
        errors.push(`${label}.annualVolume must be a finite number >= 0`);
      }

      resolveMinutesSaved(proc, label, errors);

      const effectiveHourly = proc.hourlyCost !== undefined ? proc.hourlyCost : input.hourlyCost;
      if (typeof effectiveHourly !== 'number' || !Number.isFinite(effectiveHourly) || effectiveHourly < 0) {
        errors.push(`${label}.hourlyCost (or top-level hourlyCost) must be a finite number >= 0`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Evaluate full multi-year HR tool ROI, payback period, NPV, and per-process hours saved.
 * Every input parameter comes from the caller; no built-in industry averages are used.
 * @param {HrRoiInput} input
 * @returns {HrRoiResult}
 */
export function evaluateHrRoi(input) {
  const validation = validateHrRoiInput(input);
  if (!validation.valid) {
    throw new RangeError(`Invalid HR ROI input: ${validation.errors.join('; ')}`);
  }

  const years = input.years;
  const totalMonths = years * 12;
  const discountRate = input.discountRate;
  const implementationCost = input.implementationCost ?? 0;
  const annualMaintenanceCost = input.annualMaintenanceCost ?? 0;
  const monthlyRecurringCost = input.monthlySoftwareCost + annualMaintenanceCost / 12;
  const monthlyAdoption = expandAdoptionRamp(input.adoptionRamp, totalMonths);

  /** @type {Array<{ key: HrProcessKey, monthlyVolume: number, minutesSavedPerTask: number, hourlyCost: number, steadyMonthlyHours: number }>} */
  const normalizedProcesses = [];
  for (const [rawKey, proc] of Object.entries(input.processes)) {
    const key = /** @type {HrProcessKey} */ (normalizeProcessKey(rawKey));
    const monthlyVolume = proc.monthlyVolume !== undefined ? proc.monthlyVolume : proc.annualVolume / 12;
    const dummyErrors = [];
    const minutesSavedPerTask = resolveMinutesSaved(proc, `processes.${rawKey}`, dummyErrors);
    const hourlyCost = proc.hourlyCost !== undefined ? proc.hourlyCost : input.hourlyCost;
    const steadyMonthlyHours = (monthlyVolume * minutesSavedPerTask) / 60;
    normalizedProcesses.push({ key, monthlyVolume, minutesSavedPerTask, hourlyCost, steadyMonthlyHours });
  }

  const finalAdoption = monthlyAdoption[monthlyAdoption.length - 1];

  /** @type {Record<string, ProcessSavingsSummary>} */
  const hoursSavedByProcess = {};
  for (const p of normalizedProcesses) {
    let year1Hours = 0;
    let totalHours = 0;
    for (let m = 0; m < totalMonths; m++) {
      const h = p.steadyMonthlyHours * monthlyAdoption[m];
      totalHours += h;
      if (m < 12) year1Hours += h;
    }
    hoursSavedByProcess[p.key] = {
      process: p.key,
      monthlyVolume: r4(p.monthlyVolume),
      minutesSavedPerTask: r4(p.minutesSavedPerTask),
      hourlyCost: r2(p.hourlyCost),
      steadyMonthlyHoursSaved: r2(p.steadyMonthlyHours * finalAdoption),
      year1HoursSaved: r2(year1Hours),
      totalHoursSaved: r2(totalHours),
      year1LaborValue: r2(year1Hours * p.hourlyCost),
      totalLaborValue: r2(totalHours * p.hourlyCost),
    };
  }

  // Month-by-month cash flow for exact payback calculation
  let cumulative = -implementationCost;
  /** @type {number|null} */
  let paybackMonths = implementationCost === 0 ? 0 : null;
  let dippedNegative = implementationCost > 0;

  /** @type {number[]} */
  const monthlyNetFlows = [];
  /** @type {number[]} */
  const monthlyHoursFlows = [];
  /** @type {number[]} */
  const monthlyBenefitFlows = [];

  for (let m = 0; m < totalMonths; m++) {
    let mHours = 0;
    let mBenefit = 0;
    for (const p of normalizedProcesses) {
      const h = p.steadyMonthlyHours * monthlyAdoption[m];
      mHours += h;
      mBenefit += h * p.hourlyCost;
    }
    const mNet = mBenefit - monthlyRecurringCost;
    monthlyHoursFlows.push(mHours);
    monthlyBenefitFlows.push(mBenefit);
    monthlyNetFlows.push(mNet);

    const prevCum = cumulative;
    cumulative += mNet;

    if (m === 0 && !dippedNegative && cumulative < 0) {
      dippedNegative = true;
      paybackMonths = null;
    } else if (dippedNegative && paybackMonths === null && cumulative >= 0 && mNet > 0) {
      const fraction = -prevCum / mNet;
      paybackMonths = r2(m + fraction);
    }
  }

  // If still negative at end of horizon, extrapolate at steady-state monthly net if positive
  if (paybackMonths === null && cumulative < 0) {
    const steadyMonthlyNet = monthlyNetFlows[monthlyNetFlows.length - 1];
    if (steadyMonthlyNet > 0) {
      paybackMonths = r2(totalMonths + -cumulative / steadyMonthlyNet);
    }
  }

  /** @type {YearlyCashFlowRow[]} */
  const yearlyBreakdown = [];
  /** @type {number[]} */
  const npvCashFlows = [-implementationCost];
  let runningCum = -implementationCost;

  for (let y = 0; y < years; y++) {
    const start = y * 12;
    const end = start + 12;
    let yHours = 0;
    let yLabor = 0;
    let yAdoptionSum = 0;
    for (let m = start; m < end; m++) {
      yHours += monthlyHoursFlows[m];
      yLabor += monthlyBenefitFlows[m];
      yAdoptionSum += monthlyAdoption[m];
    }
    const yCost = input.monthlySoftwareCost * 12 + annualMaintenanceCost;
    const yNet = yLabor - yCost;
    const yDisc = yNet / Math.pow(1 + discountRate, y + 1);
    runningCum += yNet;
    npvCashFlows.push(yNet);

    yearlyBreakdown.push({
      year: y + 1,
      avgAdoptionRate: r4(yAdoptionSum / 12),
      hoursSaved: r2(yHours),
      laborValue: r2(yLabor),
      softwareCost: r2(yCost),
      netCashFlow: r2(yNet),
      discountedCashFlow: r2(yDisc),
      cumulativeNet: r2(runningCum),
    });
  }

  const steadyAnnualHoursSaved = r2(
    normalizedProcesses.reduce((sum, p) => sum + p.steadyMonthlyHours * finalAdoption * 12, 0),
  );
  const year1HoursSaved = yearlyBreakdown[0].hoursSaved;
  const totalHoursSaved = r2(yearlyBreakdown.reduce((s, r) => s + r.hoursSaved, 0));
  const year1LaborValue = yearlyBreakdown[0].laborValue;
  const totalLaborValue = r2(yearlyBreakdown.reduce((s, r) => s + r.laborValue, 0));
  const annualSoftwareCost = r2(input.monthlySoftwareCost * 12 + annualMaintenanceCost);
  const year1TotalCost = r2(implementationCost + annualSoftwareCost);
  const totalCost = r2(implementationCost + annualSoftwareCost * years);
  const netYear1Savings = r2(year1LaborValue - year1TotalCost);
  const totalNetSavings = r2(totalLaborValue - totalCost);
  const year1RoiPct = year1TotalCost > 0 ? r2((netYear1Savings / year1TotalCost) * 100) : null;
  const totalRoiPct = totalCost > 0 ? r2((totalNetSavings / totalCost) * 100) : null;
  const npv = calculateNpv(npvCashFlows, discountRate);

  return {
    years,
    discountRate,
    hoursSavedByProcess,
    steadyAnnualHoursSaved,
    year1HoursSaved,
    totalHoursSaved,
    year1LaborValue,
    totalLaborValue,
    implementationCost: r2(implementationCost),
    annualSoftwareCost,
    totalCost,
    netYear1Savings,
    totalNetSavings,
    year1RoiPct,
    totalRoiPct,
    paybackMonths,
    npv,
    yearlyBreakdown,
  };
}

/**
 * Apply caller-supplied scenario multipliers to a base HrRoiInput.
 * @param {HrRoiInput} baseInput
 * @param {SensitivityScenarioSpec} spec
 * @returns {HrRoiInput}
 */
function scaleInputForScenario(baseInput, spec) {
  const volumeScale = spec.volumeScale ?? 1;
  const minutesSavedScale = spec.minutesSavedScale ?? 1;
  const adoptionScale = spec.adoptionScale ?? 1;
  const hourlyCostScale = spec.hourlyCostScale ?? 1;
  const softwareCostScale = spec.softwareCostScale ?? 1;
  const implementationCostScale = spec.implementationCostScale ?? 1;

  for (const [name, val] of Object.entries({
    volumeScale,
    minutesSavedScale,
    adoptionScale,
    hourlyCostScale,
    softwareCostScale,
    implementationCostScale,
  })) {
    if (typeof val !== 'number' || !Number.isFinite(val) || val < 0) {
      throw new RangeError(`scenario ${name} must be a finite number >= 0`);
    }
  }

  /** @type {Record<string, HrProcessInput>} */
  const scaledProcesses = {};
  for (const [key, proc] of Object.entries(baseInput.processes)) {
    const dummyErrors = [];
    const baseSaved = resolveMinutesSaved(proc, `processes.${key}`, dummyErrors);
    const scaledSaved =
      proc.minutesPerTask !== undefined
        ? Math.min(proc.minutesPerTask, baseSaved * minutesSavedScale)
        : baseSaved * minutesSavedScale;

    scaledProcesses[key] = {
      ...(proc.monthlyVolume !== undefined ? { monthlyVolume: proc.monthlyVolume * volumeScale } : {}),
      ...(proc.annualVolume !== undefined ? { annualVolume: proc.annualVolume * volumeScale } : {}),
      minutesSavedPerTask: scaledSaved,
      ...(proc.hourlyCost !== undefined ? { hourlyCost: proc.hourlyCost * hourlyCostScale } : {}),
    };
  }

  const baseMonthlyAdoption = expandAdoptionRamp(baseInput.adoptionRamp, baseInput.years * 12);
  const scaledRamp = baseMonthlyAdoption.map((v) => Math.min(1, Math.max(0, r4(v * adoptionScale))));

  return {
    ...baseInput,
    processes: scaledProcesses,
    ...(baseInput.hourlyCost !== undefined ? { hourlyCost: baseInput.hourlyCost * hourlyCostScale } : {}),
    monthlySoftwareCost: baseInput.monthlySoftwareCost * softwareCostScale,
    implementationCost: (baseInput.implementationCost ?? 0) * implementationCostScale,
    adoptionRamp: scaledRamp,
    discountRate: spec.discountRate ?? baseInput.discountRate,
  };
}

/**
 * Build a low / base / high sensitivity table from caller-defined scenario multipliers.
 * @param {HrRoiInput} baseInput
 * @param {{ low: SensitivityScenarioSpec, base?: SensitivityScenarioSpec, high: SensitivityScenarioSpec }} scenarios
 * @returns {{ rows: Array<{ scenario: 'low'|'base'|'high', totalHoursSaved: number, totalLaborValue: number, totalCost: number, totalNetSavings: number, totalRoiPct: number|null, paybackMonths: number|null, npv: number }>, details: Record<'low'|'base'|'high', HrRoiResult> }}
 */
export function buildSensitivityTable(baseInput, scenarios) {
  if (!scenarios || typeof scenarios !== 'object' || !scenarios.low || !scenarios.high) {
    throw new TypeError(
      'scenarios must be provided by the caller with at least { low: {...}, high: {...} } multipliers',
    );
  }

  const baseSpec = scenarios.base ?? {};
  /** @type {Array<'low'|'base'|'high'>} */
  const order = ['low', 'base', 'high'];
  /** @type {Record<string, HrRoiResult>} */
  const details = {};
  const rows = [];

  for (const name of order) {
    const spec = name === 'base' ? baseSpec : scenarios[name];
    const scaled = scaleInputForScenario(baseInput, spec);
    const result = evaluateHrRoi(scaled);
    details[name] = result;
    rows.push({
      scenario: name,
      totalHoursSaved: result.totalHoursSaved,
      totalLaborValue: result.totalLaborValue,
      totalCost: result.totalCost,
      totalNetSavings: result.totalNetSavings,
      totalRoiPct: result.totalRoiPct,
      paybackMonths: result.paybackMonths,
      npv: result.npv,
    });
  }

  return {
    rows,
    details: /** @type {Record<'low'|'base'|'high', HrRoiResult>} */ (details),
  };
}

/**
 * Calculate HR tool ROI. Accepts either the full process-based HrRoiInput (with `processes`),
 * or explicit flat weekly-hours inputs `{ employees, hoursSavedPerWeek, hrHourlyCost, monthlySoftwareCost }`.
 * No numbers are defaulted or assumed; every numeric parameter must be provided by the caller.
 * @param {HrRoiInput | { employees: number, hoursSavedPerWeek: number, hrHourlyCost: number, monthlySoftwareCost: number }} input
 */
export function calculateHrToolRoi(input) {
  if (!input || typeof input !== 'object') {
    throw new TypeError('input object is required');
  }
  if ('processes' in input) {
    return evaluateHrRoi(input);
  }

  const required = ['employees', 'hoursSavedPerWeek', 'hrHourlyCost', 'monthlySoftwareCost'];
  const missing = required.filter((k) => typeof input[k] !== 'number' || !Number.isFinite(input[k]));
  if (missing.length > 0) {
    throw new RangeError(`Missing or non-numeric required fields: ${missing.join(', ')}`);
  }
  if (input.employees < 1) throw new RangeError('employees must be >= 1');
  if (input.hoursSavedPerWeek < 0) throw new RangeError('hoursSavedPerWeek must be >= 0');
  if (input.hrHourlyCost < 0) throw new RangeError('hrHourlyCost must be >= 0');
  if (input.monthlySoftwareCost < 0) throw new RangeError('monthlySoftwareCost must be >= 0');

  const annualHoursSaved = r2(input.hoursSavedPerWeek * 52);
  const annualLaborValue = r2(annualHoursSaved * input.hrHourlyCost);
  const annualSoftwareCost = r2(input.monthlySoftwareCost * 12);
  const netAnnualSavings = r2(annualLaborValue - annualSoftwareCost);
  const roiPct = annualSoftwareCost > 0 ? r2((netAnnualSavings / annualSoftwareCost) * 100) : null;
  const paybackMonths = annualLaborValue > 0 ? r2(annualSoftwareCost / (annualLaborValue / 12)) : null;

  return {
    employees: input.employees,
    annualHoursSaved,
    annualLaborValue,
    annualSoftwareCost,
    netAnnualSavings,
    roiPct,
    paybackMonths,
  };
}
