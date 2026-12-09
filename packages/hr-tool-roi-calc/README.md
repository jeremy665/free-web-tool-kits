# hr-tool-roi-calc

Calculate multi-year ROI, exact cash-flow payback months, NPV, per-process admin hours saved, and low/base/high sensitivity tables for HR software using your own operational numbers.

Zero dependencies. No hidden industry averages: every volume, timing, hourly rate, adoption curve, and discount rate comes from the caller.

Browser version: https://aitoolforhr.com

## Install

```bash
npm install hr-tool-roi-calc
```

## Quick example

```js
import { evaluateHrRoi, buildSensitivityTable } from 'hr-tool-roi-calc';

const input = {
  hourlyCost: 60,
  monthlySoftwareCost: 500,
  implementationCost: 3000,
  years: 3,
  discountRate: 0.1,
  adoptionRamp: [0.5, 0.75, 1],
  processes: {
    onboarding: { monthlyVolume: 4, minutesPerTask: 90, minutesAfter: 30 },
    payrollQueries: { monthlyVolume: 30, minutesPerTask: 15, timeSavedPct: 60 },
  },
};

const roi = evaluateHrRoi(input);
const sensitivity = buildSensitivityTable(input, { low: { volumeScale: 0.75 }, high: { volumeScale: 1.2 } });
console.log(roi.paybackMonths, roi.npv, sensitivity.rows);
```

## Exports

| Function / Constant | Description |
| --- | --- |
| `HR_PROCESSES` | Supported process keys: `onboarding`, `payrollQueries`, `leaveAdmin`, `recruitingScreening`, `offboarding`. |
| `evaluateHrRoi(input)` | Validates inputs and computes per-process hours saved, annual/total ROI%, cumulative break-even `paybackMonths`, `npv`, and `yearlyBreakdown`. |
| `buildSensitivityTable(baseInput, scenarios)` | Runs `low`, `base`, and `high` scenarios using caller-provided scale factors (`volumeScale`, `minutesSavedScale`, `adoptionScale`, `hourlyCostScale`, `softwareCostScale`). |
| `validateHrRoiInput(input)` | Returns `{ valid, errors }` with field-level messages without throwing. |
| `calculateNpv(cashFlows, discountRate)` | Discounts an array of periodic cash flows starting at `t = 0`. |
| `expandAdoptionRamp(ramp, totalMonths)` | Expands a monthly fraction array or `{ startRate, steadyRate, rampMonths }` object to `totalMonths`. |
| `normalizeProcessKey(rawKey)` | Maps snake_case, kebab-case, or spaced process names to canonical keys. |
| `calculateHrToolRoi(input)` | Dispatches to `evaluateHrRoi` when `processes` is supplied, or computes a flat annual summary from explicit `{ employees, hoursSavedPerWeek, hrHourlyCost, monthlySoftwareCost }`. |

## Limits

- Does not ship benchmark volumes, salaries, or time-saved defaults. Callers must measure and supply their own numbers.
- Models labor hours saved as direct dollar value; it does not quantify avoided compliance fines, turnover changes, or tax depreciation.
- NPV discounts annual end-of-year net operating cash flows against year 0 implementation cost, while payback is tracked monthly.
- Assumes constant software pricing and hourly rates over the chosen horizon unless varied through separate scenarios.

## License

MIT
