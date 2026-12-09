/**
 * @typedef {'EA'|'CTN'|'BOX'|'PK'|'KG'|'M'|'L'|'ROLL'|'PAIR'|'SET'} CanonicalUom
 */

/**
 * @typedef {Object} PackRule
 * @property {string} fromUom - Source unit of measure (canonical or uppercase).
 * @property {string} toUom - Target unit of measure (canonical or uppercase).
 * @property {number} factor - Multiplier from source UOM to target UOM (e.g. 12 for 1 CTN = 12 EA).
 */

/**
 * @typedef {Object} ParsedOrderLine
 * @property {string} customerPartNo - Normalized customer part number / SKU (empty string if missing).
 * @property {string} description - Clean item description.
 * @property {number} qty - Parsed (and optionally pack-converted) quantity.
 * @property {string} uom - Normalized unit of measure.
 * @property {number|null} unitPrice - Unit price in the line's stated GST basis (null if missing).
 * @property {number|null} lineTotal - Calculated or stated line total (null if price missing).
 * @property {boolean} gstIncluded - Whether unitPrice and lineTotal include GST.
 * @property {string[]} warnings - Non-fatal parsing, UOM, duplicate, or reconciliation warnings.
 * @property {number|null} [statedLineTotal] - Explicit line total read from the input text, if any.
 * @property {number} [originalQty] - Pre-conversion quantity when a pack rule was applied.
 * @property {string} [originalUom] - Pre-conversion UOM when a pack rule was applied.
 * @property {number|null} [originalUnitPrice] - Pre-conversion unit price when a pack rule was applied.
 * @property {number} [packFactor] - Conversion multiplier applied when a pack rule ran.
 * @property {string} [raw] - Original raw input line.
 */

/**
 * @typedef {Object} ParseLineOptions
 * @property {number} [gstRate=0.1] - Tax rate as decimal (0.1 for AU GST, 0.15 for NZ GST).
 * @property {boolean} [defaultGstIncluded=false] - Default GST treatment when line omits ex/inc text.
 * @property {string|PackRule|Array<string|PackRule>|Record<string, string|PackRule>} [packRules] - Pack conversion rules (e.g. '1 CTN = 12 EA' or per-SKU map).
 * @property {boolean} [applyInlinePackConversion=true] - Apply inline pack notation like '(1 CTN = 12 EA)'.
 * @property {number} [reconcileTolerance=0.01] - Maximum allowed diff between qty*unitPrice and stated total.
 */

/**
 * @typedef {Object} DuplicateGroup
 * @property {string} key - Normalized match key (part number or description).
 * @property {'partNo'|'description'} matchedBy - Field used to detect duplication.
 * @property {number[]} lineIndices - Zero-based indices of matching lines.
 * @property {boolean} exactMatch - True when qty, uom, and unitPrice also match.
 * @property {number} totalQty - Combined quantity across the matching lines.
 */

/**
 * @typedef {Object} ReconciliationDiscrepancy
 * @property {'subtotal'|'gst'|'total'} field - Summary field that disagreed.
 * @property {number} expected - Value calculated from parsed lines.
 * @property {number} stated - Value stated on the purchase order.
 * @property {number} difference - Signed difference (stated - expected).
 */

/**
 * @typedef {Object} ReconciliationResult
 * @property {boolean} balanced - True when all provided stated totals match within tolerance.
 * @property {number} gstRate - Applied GST rate.
 * @property {number} calculatedSubtotalExGst - Sum of line totals ex GST.
 * @property {number} calculatedGst - Calculated GST amount.
 * @property {number} calculatedTotalIncGst - Calculated grand total inc GST.
 * @property {number|null} statedSubtotal - Stated subtotal if supplied.
 * @property {number|null} statedGst - Stated GST if supplied.
 * @property {number|null} statedTotal - Stated grand total if supplied.
 * @property {ReconciliationDiscrepancy[]} discrepancies - List of mismatches exceeding tolerance.
 */

/**
 * @typedef {Object} ParsedPurchaseOrder
 * @property {string|null} poNumber - Extracted purchase order number, if found.
 * @property {string|null} poDate - Extracted PO date in ISO YYYY-MM-DD format, if found.
 * @property {string|null} poDateRaw - Raw date string extracted from the PO header.
 * @property {boolean} gstIncluded - Document-level default GST inclusion detected or configured.
 * @property {number} gstRate - Applied GST rate.
 * @property {ParsedOrderLine[]} lines - Normalized order lines.
 * @property {DuplicateGroup[]} duplicates - Duplicate line groups detected.
 * @property {ReconciliationResult} reconciliation - Subtotal/GST/total check results.
 * @property {string[]} warnings - Aggregated document and line warnings.
 * @property {boolean} valid - True when at least one line was parsed and no warnings exist.
 */

/** @type {ReadonlyArray<CanonicalUom>} */
export const CANONICAL_UOMS = Object.freeze([
  'EA',
  'CTN',
  'BOX',
  'PK',
  'KG',
  'M',
  'L',
  'ROLL',
  'PAIR',
  'SET',
]);

/** @type {Record<string, CanonicalUom>} */
const UOM_ALIASES = {
  EA: 'EA',
  EACH: 'EA',
  UNIT: 'EA',
  UNITS: 'EA',
  PC: 'EA',
  PCS: 'EA',
  PCE: 'EA',
  PIECE: 'EA',
  PIECES: 'EA',
  ITEM: 'EA',
  ITEMS: 'EA',
  NO: 'EA',
  NOS: 'EA',
  SINGLE: 'EA',
  CTN: 'CTN',
  CTNS: 'CTN',
  CARTON: 'CTN',
  CARTONS: 'CTN',
  CASE: 'CTN',
  CASES: 'CTN',
  CS: 'CTN',
  BOX: 'BOX',
  BOXES: 'BOX',
  BX: 'BOX',
  BXS: 'BOX',
  PK: 'PK',
  PKS: 'PK',
  PACK: 'PK',
  PACKS: 'PK',
  PKT: 'PK',
  PKTS: 'PK',
  PACKET: 'PK',
  PACKETS: 'PK',
  BAG: 'PK',
  BAGS: 'PK',
  KG: 'KG',
  KGS: 'KG',
  KILO: 'KG',
  KILOS: 'KG',
  KILOGRAM: 'KG',
  KILOGRAMS: 'KG',
  M: 'M',
  MTR: 'M',
  MTRS: 'M',
  METRE: 'M',
  METRES: 'M',
  METER: 'M',
  METERS: 'M',
  LM: 'M',
  L: 'L',
  LT: 'L',
  LTR: 'L',
  LTRS: 'L',
  LITRE: 'L',
  LITRES: 'L',
  LITER: 'L',
  LITERS: 'L',
  ROLL: 'ROLL',
  ROLLS: 'ROLL',
  RL: 'ROLL',
  RLS: 'ROLL',
  PAIR: 'PAIR',
  PAIRS: 'PAIR',
  PR: 'PAIR',
  PRS: 'PAIR',
  SET: 'SET',
  SETS: 'SET',
  KIT: 'SET',
  KITS: 'SET',
};

const MONTH_MAP = {
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
};

const UOM_TOKEN_LIST = Object.keys(UOM_ALIASES)
  .sort((a, b) => b.length - a.length)
  .join('|');

const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const r4 = (n) => Math.round((n + Number.EPSILON) * 10000) / 10000;

/**
 * Parse a money or numeric token (handles $, AUD, A$, NZ$, commas).
 * @param {string|number|null|undefined} raw
 * @returns {number|null}
 */
function parseNumberToken(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  if (raw == null) return null;
  const cleaned = String(raw)
    .trim()
    .replace(/^(?:AUD|NZD|USD|A\$|NZ\$|US\$|\$)\s*/i, '')
    .replace(/,/g, '')
    .replace(/\s*(?:AUD|NZD)$/i, '');
  if (!/^-?\d+(?:\.\d+)?$/.test(cleaned)) return null;
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

/**
 * Normalize a unit of measure into one of the 10 canonical UOM codes.
 * Returns null if the input is empty or not a known alias.
 * @param {string|null|undefined} rawUom
 * @returns {CanonicalUom|null}
 */
export function normalizeUom(rawUom) {
  if (!rawUom) return null;
  const key = String(rawUom).trim().replace(/\.+$/, '').toUpperCase();
  return UOM_ALIASES[key] || null;
}

/**
 * Parse a pack conversion rule string such as "1 CTN = 12 EA" or "24 EA/BOX" or "12/CTN".
 * @param {string|PackRule} input
 * @returns {PackRule|null}
 */
export function parsePackRule(input) {
  if (!input) return null;
  if (typeof input === 'object' && 'fromUom' in input && 'toUom' in input && 'factor' in input) {
    const fromUom = normalizeUom(input.fromUom) || String(input.fromUom).trim().toUpperCase();
    const toUom = normalizeUom(input.toUom) || String(input.toUom).trim().toUpperCase();
    const factor = Number(input.factor);
    if (!fromUom || !toUom || !(factor > 0) || !Number.isFinite(factor)) return null;
    return { fromUom, toUom, factor };
  }

  const text = String(input).trim();
  // Form 1: "1 CTN = 12 EA" or "2 BOX = 24 EA"
  const eqMatch = text.match(/^(\d+(?:\.\d+)?)\s*([A-Za-z.]+)\s*=\s*(\d+(?:\.\d+)?)\s*([A-Za-z.]+)$/);
  if (eqMatch) {
    const leftQty = Number(eqMatch[1]);
    const rightQty = Number(eqMatch[3]);
    const fromUom = normalizeUom(eqMatch[2]) || eqMatch[2].replace(/\.+$/, '').toUpperCase();
    const toUom = normalizeUom(eqMatch[4]) || eqMatch[4].replace(/\.+$/, '').toUpperCase();
    if (leftQty > 0 && rightQty > 0) {
      return { fromUom, toUom, factor: rightQty / leftQty };
    }
  }

  // Form 2: "12 EA / CTN" or "12/CTN"
  const slashMatch = text.match(/^(\d+(?:\.\d+)?)\s*([A-Za-z.]+)?\s*(?:\/|per)\s*([A-Za-z.]+)$/i);
  if (slashMatch) {
    const qty = Number(slashMatch[1]);
    const toUom = slashMatch[2]
      ? normalizeUom(slashMatch[2]) || slashMatch[2].replace(/\.+$/, '').toUpperCase()
      : 'EA';
    const fromUom = normalizeUom(slashMatch[3]) || slashMatch[3].replace(/\.+$/, '').toUpperCase();
    if (qty > 0) {
      return { fromUom, toUom, factor: qty };
    }
  }

  return null;
}

/**
 * Convert a quantity (and optional unit price) using a pack rule or rule list.
 * @param {number} qty
 * @param {string} uom
 * @param {string|PackRule|Array<string|PackRule>|Record<string, string|PackRule>} rules
 * @param {object} [opts]
 * @param {number|null} [opts.unitPrice]
 * @param {string} [opts.customerPartNo]
 * @returns {{ qty: number, uom: string, unitPrice: number|null, converted: boolean, factor: number }}
 */
export function convertPackQty(qty, uom, rules, opts = {}) {
  const normUom = normalizeUom(uom) || String(uom || 'EA').trim().toUpperCase();
  const unitPrice = opts.unitPrice ?? null;
  const partKey = String(opts.customerPartNo || '').trim().toUpperCase();

  /** @type {PackRule[]} */
  const candidateRules = [];
  if (typeof rules === 'string' || (rules && typeof rules === 'object' && 'fromUom' in rules)) {
    const parsed = parsePackRule(/** @type {string|PackRule} */ (rules));
    if (parsed) candidateRules.push(parsed);
  } else if (Array.isArray(rules)) {
    for (const item of rules) {
      const parsed = parsePackRule(item);
      if (parsed) candidateRules.push(parsed);
    }
  } else if (rules && typeof rules === 'object') {
    const map = /** @type {Record<string, string|PackRule>} */ (rules);
    if (partKey && map[partKey]) {
      const parsed = parsePackRule(map[partKey]);
      if (parsed) candidateRules.push(parsed);
    }
    if (map[normUom]) {
      const parsed = parsePackRule(map[normUom]);
      if (parsed) candidateRules.push(parsed);
    }
    for (const [k, v] of Object.entries(map)) {
      if (k.toUpperCase() === partKey || k.toUpperCase() === normUom) {
        const parsed = parsePackRule(v);
        if (parsed) candidateRules.push(parsed);
      }
    }
  }

  const matched = candidateRules.find((r) => r.fromUom === normUom);
  if (!matched) {
    return { qty, uom: normUom, unitPrice, converted: false, factor: 1 };
  }

  const nextQty = r4(qty * matched.factor);
  let nextUnitPrice = unitPrice;
  if (typeof unitPrice === 'number' && Number.isFinite(unitPrice)) {
    const rawPerUnit = unitPrice / matched.factor;
    nextUnitPrice = Math.abs(r2(rawPerUnit) - rawPerUnit) < 1e-9 ? r2(rawPerUnit) : r4(rawPerUnit);
  }

  return {
    qty: nextQty,
    uom: matched.toUom,
    unitPrice: nextUnitPrice,
    converted: true,
    factor: matched.factor,
  };
}

/**
 * Convert a GST-inclusive amount to GST-exclusive.
 * @param {number} amountIncGst
 * @param {number} [gstRate=0.1]
 * @returns {number}
 */
export function toExGst(amountIncGst, gstRate = 0.1) {
  if (!Number.isFinite(amountIncGst)) throw new TypeError('amountIncGst must be a finite number');
  if (!Number.isFinite(gstRate) || gstRate < 0) throw new RangeError('gstRate must be >= 0');
  return r2(amountIncGst / (1 + gstRate));
}

/**
 * Convert a GST-exclusive amount to GST-inclusive.
 * @param {number} amountExGst
 * @param {number} [gstRate=0.1]
 * @returns {number}
 */
export function toIncGst(amountExGst, gstRate = 0.1) {
  if (!Number.isFinite(amountExGst)) throw new TypeError('amountExGst must be a finite number');
  if (!Number.isFinite(gstRate) || gstRate < 0) throw new RangeError('gstRate must be >= 0');
  return r2(amountExGst * (1 + gstRate));
}

/**
 * Split an amount into exGst, gst, and incGst given its starting tax basis.
 * @param {number} amount
 * @param {{ gstIncluded?: boolean, gstRate?: number }} [options]
 * @returns {{ exGst: number, gst: number, incGst: number, gstRate: number }}
 */
export function splitGst(amount, { gstIncluded = false, gstRate = 0.1 } = {}) {
  if (!Number.isFinite(amount)) throw new TypeError('amount must be a finite number');
  if (!Number.isFinite(gstRate) || gstRate < 0) throw new RangeError('gstRate must be >= 0');
  if (gstIncluded) {
    const incGst = r2(amount);
    const exGst = r2(incGst / (1 + gstRate));
    const gst = r2(incGst - exGst);
    return { exGst, gst, incGst, gstRate };
  }
  const exGst = r2(amount);
  const gst = r2(exGst * gstRate);
  const incGst = r2(exGst + gst);
  return { exGst, gst, incGst, gstRate };
}

/**
 * Detect whether a text snippet specifies GST inclusive or exclusive pricing.
 * Returns true (inc), false (ex), or null (not mentioned).
 * @param {string} text
 * @returns {boolean|null}
 */
export function detectGstTreatment(text) {
  const s = String(text || '');
  if (/\b(?:inc(?:l|l\.|lusive|luding)?\s*(?:of\s*)?gst|gst\s*inc(?:l|l\.|lusive|luded)?)\b/i.test(s)) {
    return true;
  }
  if (
    /\b(?:ex(?:c|cl|cl\.|clusive|cluding)?\s*(?:of\s*)?gst|gst\s*ex(?:c|cl|cl\.|clusive|cluded)?|plus\s+gst|before\s+gst)\b/i.test(
      s,
    ) ||
    /\+\s*gst\b/i.test(s)
  ) {
    return false;
  }
  return null;
}

/**
 * Strip GST indicator phrases from a line so they do not pollute descriptions or totals.
 * @param {string} text
 * @returns {string}
 */
function stripGstPhrases(text) {
  return text
    .replace(/\(\s*(?:inc(?:l\.?|lusive)?|ex(?:cl\.?|clusive)?|\+)\s*(?:of\s*)?gst\s*\)/gi, '')
    .replace(/\b(?:inc(?:l\.?|lusive|luding)?|ex(?:c|cl\.?|clusive|cluding)?|plus|before)\s+(?:of\s+)?gst\b/gi, '')
    .replace(/\bgst\s+(?:inc(?:l\.?|lusive|luded)?|ex(?:c|cl\.?|clusive|cluded)?)\b/gi, '')
    .replace(/\+\s*gst\b/gi, '')
    .trim();
}

/**
 * Parse an Australian purchase order date (DD/MM/YYYY, D/M/YY, DD-MM-YYYY, DD.MM.YYYY,
 * written AU dates like "9 Dec 2026", or ISO YYYY-MM-DD) into an ISO YYYY-MM-DD string.
 * Returns null if the input is not a real calendar date.
 * @param {string} input
 * @returns {string|null}
 */
export function parseAustralianDate(input) {
  const s = String(input || '').trim();
  if (!s) return null;

  /**
   * Validate and format calendar components.
   * @param {number} year
   * @param {number} month
   * @param {number} day
   */
  const formatValid = (year, month, day) => {
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null;
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    const d = new Date(Date.UTC(year, month - 1, day));
    if (d.getUTCFullYear() !== year || d.getUTCMonth() !== month - 1 || d.getUTCDate() !== day) {
      return null;
    }
    const mm = String(month).padStart(2, '0');
    const dd = String(day).padStart(2, '0');
    return `${year}-${mm}-${dd}`;
  };

  // ISO YYYY-MM-DD
  const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (iso) {
    return formatValid(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  }

  // Australian numeric: DD/MM/YYYY, D/M/YYYY, DD-MM-YYYY, DD.MM.YYYY, DD/MM/YY
  const dmy = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2}|\d{4})$/);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const rawYear = Number(dmy[3]);
    const year = dmy[3].length === 2 ? 2000 + rawYear : rawYear;
    return formatValid(year, month, day);
  }

  // Written AU: "9 Dec 2026", "09 December 2026", "9th Dec, 2026"
  const writtenAu = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]+),?\s+(\d{4})$/);
  if (writtenAu) {
    const day = Number(writtenAu[1]);
    const month = MONTH_MAP[writtenAu[2].toLowerCase()];
    const year = Number(writtenAu[3]);
    if (month) return formatValid(year, month, day);
  }

  // Written Month-first: "Dec 9, 2026"
  const writtenMd = s.match(/^([A-Za-z]+)\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/);
  if (writtenMd) {
    const month = MONTH_MAP[writtenMd[1].toLowerCase()];
    const day = Number(writtenMd[2]);
    const year = Number(writtenMd[3]);
    if (month) return formatValid(year, month, day);
  }

  return null;
}

/**
 * Determine whether a token looks like a SKU / part number (contains a digit or hyphen/code pattern).
 * @param {string} token
 * @returns {boolean}
 */
function looksLikePartNo(token) {
  if (!token || token.length < 2 || token.length > 32) return false;
  if (/^\$?\d+(?:\.\d+)?$/.test(token)) return false;
  if (normalizeUom(token)) return false;
  if (/^(?:qty|part|sku|item|code|price|unit|total|line|desc|description|gst|inc|ex)$/i.test(token)) {
    return false;
  }
  return /[A-Za-z]/.test(token) && /\d/.test(token) && /^[A-Za-z0-9._/-]+$/.test(token);
}

/**
 * Extract an inline pack rule from text, e.g. "(1 CTN = 12 EA)" or "(12/CTN)".
 * @param {string} text
 * @returns {{ rule: PackRule|null, cleaned: string }}
 */
function extractInlinePackRule(text) {
  const parenEq = text.match(/\(\s*(\d+(?:\.\d+)?\s*[A-Za-z.]+\s*=\s*\d+(?:\.\d+)?\s*[A-Za-z.]+)\s*\)/);
  if (parenEq) {
    const rule = parsePackRule(parenEq[1]);
    if (rule) {
      return { rule, cleaned: text.replace(parenEq[0], '').trim() };
    }
  }
  const parenSlash = text.match(/\(\s*(\d+(?:\.\d+)?\s*(?:[A-Za-z.]+\s*)?\/\s*[A-Za-z.]+)\s*\)/);
  if (parenSlash) {
    const rule = parsePackRule(parenSlash[1]);
    if (rule) {
      return { rule, cleaned: text.replace(parenSlash[0], '').trim() };
    }
  }
  return { rule: null, cleaned: text };
}

/**
 * Parse a single pipe/semicolon labeled line such as:
 * "Qty: 3 | Part: 7781-B | Unit price: 12.50 inc GST"
 * @param {string} text
 * @returns {null | { customerPartNo: string, description: string, qty: number, rawUom: string|null, unitPrice: number|null, statedLineTotal: number|null }}
 */
function tryParseKeyValueLine(text) {
  if (!/[|;]/.test(text) && !/\b(?:qty|part|sku|unit\s*price)\s*:/i.test(text)) return null;
  const segments = text.split(/[|;]/).map((s) => s.trim()).filter(Boolean);
  if (segments.length < 2) return null;

  let customerPartNo = '';
  let description = '';
  let qty = null;
  let rawUom = null;
  let unitPrice = null;
  let statedLineTotal = null;
  let matchedKeys = 0;

  for (const seg of segments) {
    const kv = seg.match(/^([A-Za-z0-9\s./#-]+?)\s*[:=]\s*(.+)$/);
    if (!kv) {
      if (!description && !looksLikePartNo(seg)) description = seg;
      continue;
    }
    const label = kv[1].trim().toLowerCase();
    const val = kv[2].trim();

    if (/^(?:qty|quantity|order\s*qty)$/.test(label)) {
      matchedKeys++;
      const qm = val.match(/^(\d+(?:\.\d+)?)\s*([A-Za-z.]+)?$/);
      if (qm) {
        qty = Number(qm[1]);
        if (qm[2]) rawUom = qm[2];
      }
    } else if (/^(?:part|part\s*no\.?|part\s*#|part\s*number|sku|item\s*code|code|product\s*code|customer\s*part)$/.test(label)) {
      matchedKeys++;
      customerPartNo = val.split(/\s+/)[0].toUpperCase();
      const rest = val.slice(customerPartNo.length).trim();
      if (rest && !description) description = rest;
    } else if (/^(?:desc|description|item|product|name)$/.test(label)) {
      matchedKeys++;
      description = val;
    } else if (/^(?:uom|unit|units|pack)$/.test(label)) {
      matchedKeys++;
      rawUom = val;
    } else if (/^(?:unit\s*price|price|rate|cost|each|unit\s*cost)$/.test(label)) {
      matchedKeys++;
      const pm = val.match(/^(?:AUD|NZD|USD|A\$|NZ\$|\$)?\s*([\d,]+(?:\.\d+)?)(?:\s*(?:\/|per)\s*([A-Za-z.]+))?/i);
      if (pm) {
        unitPrice = parseNumberToken(pm[1]);
        if (pm[2] && !rawUom) rawUom = pm[2];
      }
    } else if (/^(?:total|line\s*total|ext|extended|amount|subtotal)$/.test(label)) {
      matchedKeys++;
      const tm = val.match(/^(?:AUD|NZD|USD|A\$|NZ\$|\$)?\s*([\d,]+(?:\.\d+)?)/i);
      if (tm) statedLineTotal = parseNumberToken(tm[1]);
    }
  }

  if (matchedKeys < 2 || qty == null) return null;
  return { customerPartNo, description, qty, rawUom, unitPrice, statedLineTotal };
}

/**
 * Parse a "qty x SKU description @ price" email-style line, e.g.:
 * "12 x ABC-123 Widget 20mm @ $4.50"
 * @param {string} text
 * @returns {null | { customerPartNo: string, description: string, qty: number, rawUom: string|null, unitPrice: number|null, statedLineTotal: number|null }}
 */
function tryParseQtyXLine(text) {
  const m = text.match(
    /^(?:[-*\u2022]\s*)?(?:\d+\.\s+)?(\d+(?:\.\d+)?)\s*(?:([A-Za-z.]+)\s+)?(?:x|×)\s+(.+)$/i,
  );
  if (!m) return null;

  const qty = Number(m[1]);
  let rawUom = m[2] || null;
  let body = m[3].trim();
  let unitPrice = null;
  let statedLineTotal = null;

  // Optional trailing "= $54.00" or "total $54.00"
  const eqTotal = body.match(/(?:=|total\s*:?)\s*(?:AUD|NZD|A\$|NZ\$|\$)?\s*([\d,]+(?:\.\d+)?)\s*$/i);
  if (eqTotal) {
    statedLineTotal = parseNumberToken(eqTotal[1]);
    body = body.slice(0, eqTotal.index).trim();
  }

  // "@ $4.50" or "@ $4.50/ea" or "@ 4.50 per ctn"
  const atPrice = body.match(
    /\s*@\s*(?:AUD|NZD|A\$|NZ\$|\$)?\s*([\d,]+(?:\.\d+)?)(?:\s*(?:\/|per\s+)?([A-Za-z.]+))?\s*$/i,
  );
  if (atPrice) {
    unitPrice = parseNumberToken(atPrice[1]);
    if (atPrice[2] && !rawUom && normalizeUom(atPrice[2])) {
      rawUom = atPrice[2];
    }
    body = body.slice(0, atPrice.index).trim();
  }

  const tokens = body.split(/\s+/).filter(Boolean);
  let customerPartNo = '';
  if (tokens.length > 0 && looksLikePartNo(tokens[0])) {
    customerPartNo = tokens.shift().toUpperCase();
  } else if (tokens.length > 1 && normalizeUom(tokens[0]) && !rawUom) {
    rawUom = tokens.shift();
    if (tokens.length > 0 && looksLikePartNo(tokens[0])) {
      customerPartNo = tokens.shift().toUpperCase();
    }
  }
  const description = tokens.join(' ').replace(/^[-:]+\s*/, '').trim();

  return { customerPartNo, description, qty, rawUom, unitPrice, statedLineTotal };
}

/**
 * Parse a tabular/columnar PO row separated by tabs or 2+ spaces, e.g.:
 * "ABC-123  Widget  10 CTN  45.00  450.00"
 * @param {string} text
 * @returns {null | { customerPartNo: string, description: string, qty: number, rawUom: string|null, unitPrice: number|null, statedLineTotal: number|null }}
 */
function tryParseTabularLine(text) {
  const cols = text.includes('\t')
    ? text.split(/\t+/).map((c) => c.trim()).filter(Boolean)
    : text.split(/\s{2,}/).map((c) => c.trim()).filter(Boolean);

  if (cols.length < 3) return null;

  // Strip optional leading line number column like "1" or "01" if followed by a part number
  const working = [...cols];
  if (/^\d{1,3}\.?$/.test(working[0]) && working.length >= 4 && looksLikePartNo(working[1])) {
    working.shift();
  }

  // Walk from right to left to extract money/numeric columns and qty+uom
  let statedLineTotal = null;
  let unitPrice = null;
  let qty = null;
  let rawUom = null;

  /** @type {number[]} */
  const trailingNums = [];
  while (working.length > 1 && trailingNums.length < 3) {
    const tail = working[working.length - 1];
    const num = parseNumberToken(tail);
    if (num !== null) {
      trailingNums.unshift(num);
      working.pop();
    } else {
      break;
    }
  }

  // Check if next rightmost column is "10 CTN" or a standalone UOM followed by a qty
  if (working.length >= 2) {
    const last = working[working.length - 1];
    const qtyUomMatch = last.match(/^(\d+(?:\.\d+)?)\s+([A-Za-z.]+)$/);
    if (qtyUomMatch) {
      qty = Number(qtyUomMatch[1]);
      rawUom = qtyUomMatch[2];
      working.pop();
    } else if (normalizeUom(last) && working.length >= 2) {
      const prevNum = parseNumberToken(working[working.length - 2]);
      if (prevNum !== null) {
        rawUom = last;
        qty = prevNum;
        working.pop();
        working.pop();
      }
    }
  }

  if (qty !== null) {
    if (trailingNums.length === 2) {
      unitPrice = trailingNums[0];
      statedLineTotal = trailingNums[1];
    } else if (trailingNums.length === 1) {
      unitPrice = trailingNums[0];
    }
  } else if (trailingNums.length === 3) {
    qty = trailingNums[0];
    unitPrice = trailingNums[1];
    statedLineTotal = trailingNums[2];
  } else if (trailingNums.length === 2) {
    qty = trailingNums[0];
    unitPrice = trailingNums[1];
  } else {
    return null;
  }

  if (qty === null) return null;

  let customerPartNo = '';
  let description = '';
  if (working.length >= 2) {
    if (looksLikePartNo(working[0])) {
      customerPartNo = working.shift().toUpperCase();
    }
    description = working.join(' ').trim();
  } else if (working.length === 1) {
    const parts = working[0].split(/\s+/);
    if (looksLikePartNo(parts[0])) {
      customerPartNo = parts.shift().toUpperCase();
      description = parts.join(' ').trim();
    } else {
      description = working[0];
    }
  }

  return { customerPartNo, description, qty, rawUom, unitPrice, statedLineTotal };
}

/**
 * Fallback parser for single-space lines such as "ABC-123 Widget 20mm 10 CTN $45.00 $450.00"
 * or "ABC-123 - Widget 20mm - 12 EA @ $4.50".
 * @param {string} text
 * @returns {null | { customerPartNo: string, description: string, qty: number, rawUom: string|null, unitPrice: number|null, statedLineTotal: number|null }}
 */
function tryParseInlineFreeTextLine(text) {
  // Handle "... qty UOM @ $price"
  const atPattern = text.match(
    new RegExp(
      `^(.+?)\\s+(?:-\\s*)?(\\d+(?:\\.\\d+)?)\\s*(${UOM_TOKEN_LIST})?\\s*@\\s*(?:AUD|NZD|A\\$|NZ\\$|\\$)?\\s*([\\d,]+(?:\\.\\d+)?)(?:\\s*=\\s*(?:AUD|NZD|A\\$|NZ\\$|\\$)?\\s*([\\d,]+(?:\\.\\d+)?))?$`,
      'i',
    ),
  );
  if (atPattern) {
    const left = atPattern[1].replace(/[-:\s]+$/, '').trim();
    const qty = Number(atPattern[2]);
    const rawUom = atPattern[3] || null;
    const unitPrice = parseNumberToken(atPattern[4]);
    const statedLineTotal = atPattern[5] ? parseNumberToken(atPattern[5]) : null;
    const tokens = left.split(/\s+/);
    let customerPartNo = '';
    if (tokens.length > 0 && looksLikePartNo(tokens[0])) {
      customerPartNo = tokens.shift().toUpperCase();
    }
    const description = tokens.join(' ').replace(/^[-:]+\s*/, '').trim();
    return { customerPartNo, description, qty, rawUom, unitPrice, statedLineTotal };
  }

  // Handle "SKU desc qty UOM price [total]" with single spaces
  const spacePattern = text.match(
    new RegExp(
      `^([A-Za-z0-9._/-]+)\\s+(.+?)\\s+(\\d+(?:\\.\\d+)?)\\s+(${UOM_TOKEN_LIST})\\s+(?:AUD|NZD|A\\$|NZ\\$|\\$)?([\\d,]+(?:\\.\\d+)?)(?:\\s+(?:AUD|NZD|A\\$|NZ\\$|\\$)?([\\d,]+(?:\\.\\d+)?))?$`,
      'i',
    ),
  );
  if (spacePattern && looksLikePartNo(spacePattern[1])) {
    return {
      customerPartNo: spacePattern[1].toUpperCase(),
      description: spacePattern[2].trim(),
      qty: Number(spacePattern[3]),
      rawUom: spacePattern[4],
      unitPrice: parseNumberToken(spacePattern[5]),
      statedLineTotal: spacePattern[6] ? parseNumberToken(spacePattern[6]) : null,
    };
  }

  return null;
}

/**
 * Parse a single free-text purchase order line into a normalized object.
 * Returns null if the line cannot be recognized as an order line.
 * @param {string} rawLine
 * @param {ParseLineOptions} [options]
 * @returns {ParsedOrderLine|null}
 */
export function parseOrderLine(rawLine, options = {}) {
  const {
    defaultGstIncluded = false,
    packRules = null,
    applyInlinePackConversion = true,
    reconcileTolerance = 0.01,
  } = options;

  const trimmed = String(rawLine || '').trim();
  if (!trimmed) return null;

  const detectedGst = detectGstTreatment(trimmed);
  const gstIncluded = detectedGst !== null ? detectedGst : Boolean(defaultGstIncluded);

  const withoutGst = stripGstPhrases(trimmed);
  const { rule: inlinePackRule, cleaned: workingText } = extractInlinePackRule(withoutGst);

  const rawParsed =
    tryParseKeyValueLine(workingText) ||
    tryParseQtyXLine(workingText) ||
    tryParseTabularLine(workingText) ||
    tryParseInlineFreeTextLine(workingText);

  if (!rawParsed) return null;

  /** @type {string[]} */
  const warnings = [];
  const customerPartNo = String(rawParsed.customerPartNo || '').trim().toUpperCase();
  const description = String(rawParsed.description || '').replace(/\s+/g, ' ').trim();
  let qty = rawParsed.qty;
  let unitPrice = rawParsed.unitPrice;
  const statedLineTotal = rawParsed.statedLineTotal;

  if (!customerPartNo) warnings.push('MISSING_PART_NO: no customer part number found');
  if (!(qty > 0)) warnings.push(`INVALID_QTY: quantity ${qty} must be > 0`);
  if (unitPrice === null) {
    warnings.push('MISSING_UNIT_PRICE: no unit price found');
  } else if (unitPrice < 0) {
    warnings.push(`INVALID_UNIT_PRICE: unit price ${unitPrice} must be >= 0`);
  }

  let uom = 'EA';
  if (rawParsed.rawUom) {
    const norm = normalizeUom(rawParsed.rawUom);
    if (norm) {
      uom = norm;
    } else {
      uom = rawParsed.rawUom.replace(/\.+$/, '').toUpperCase();
      warnings.push(`UNKNOWN_UOM: "${rawParsed.rawUom}" is not a standard UOM`);
    }
  }

  let lineTotal =
    unitPrice !== null && qty >= 0 ? r2(qty * unitPrice) : statedLineTotal !== null ? r2(statedLineTotal) : null;

  if (statedLineTotal !== null && lineTotal !== null) {
    const diff = r2(statedLineTotal - lineTotal);
    if (Math.abs(diff) > reconcileTolerance) {
      warnings.push(
        `LINE_TOTAL_MISMATCH: qty(${qty}) * unitPrice(${unitPrice.toFixed(2)}) = ${lineTotal.toFixed(2)}, stated ${statedLineTotal.toFixed(2)} (diff ${diff >= 0 ? '+' : ''}${diff.toFixed(2)})`,
      );
    }
  }

  /** @type {ParsedOrderLine} */
  const result = {
    customerPartNo,
    description,
    qty,
    uom,
    unitPrice: unitPrice !== null ? r2(unitPrice) : null,
    lineTotal,
    gstIncluded,
    warnings,
    raw: trimmed,
  };

  if (statedLineTotal !== null) {
    result.statedLineTotal = r2(statedLineTotal);
  }

  // Apply pack conversion if inline rule or caller packRules match this line's UOM
  const activeRules = [];
  if (applyInlinePackConversion && inlinePackRule) activeRules.push(inlinePackRule);
  if (packRules) {
    if (Array.isArray(packRules)) {
      activeRules.push(...packRules);
    } else if (typeof packRules === 'string' || ('fromUom' in packRules && 'toUom' in packRules)) {
      activeRules.push(packRules);
    } else if (typeof packRules === 'object') {
      const convertedFromMap = convertPackQty(qty, uom, packRules, { unitPrice, customerPartNo });
      if (convertedFromMap.converted) {
        result.originalQty = qty;
        result.originalUom = uom;
        result.originalUnitPrice = unitPrice !== null ? r2(unitPrice) : null;
        result.packFactor = convertedFromMap.factor;
        result.qty = convertedFromMap.qty;
        result.uom = convertedFromMap.uom;
        result.unitPrice = convertedFromMap.unitPrice;
        return result;
      }
    }
  }

  if (activeRules.length > 0) {
    const conv = convertPackQty(qty, uom, activeRules, { unitPrice, customerPartNo });
    if (conv.converted) {
      result.originalQty = qty;
      result.originalUom = uom;
      result.originalUnitPrice = unitPrice !== null ? r2(unitPrice) : null;
      result.packFactor = conv.factor;
      result.qty = conv.qty;
      result.uom = conv.uom;
      result.unitPrice = conv.unitPrice;
    }
  }

  return result;
}

/**
 * Detect duplicate order lines by customerPartNo (or normalized description if part number is absent).
 * @param {ParsedOrderLine[]} lines
 * @returns {DuplicateGroup[]}
 */
export function detectDuplicateLines(lines = []) {
  /** @type {Map<string, { matchedBy: 'partNo'|'description', key: string, indices: number[] }>} */
  const groups = new Map();

  lines.forEach((line, idx) => {
    const part = String(line?.customerPartNo || '').trim().toUpperCase();
    const desc = String(line?.description || '').trim().toLowerCase().replace(/\s+/g, ' ');
    if (!part && !desc) return;
    const matchedBy = part ? 'partNo' : 'description';
    const key = part || desc;
    const mapKey = `${matchedBy}:${key}`;
    if (!groups.has(mapKey)) {
      groups.set(mapKey, { matchedBy, key, indices: [] });
    }
    groups.get(mapKey).indices.push(idx);
  });

  /** @type {DuplicateGroup[]} */
  const duplicates = [];
  for (const g of groups.values()) {
    if (g.indices.length < 2) continue;
    const first = lines[g.indices[0]];
    const exactMatch = g.indices.every((i) => {
      const l = lines[i];
      return l.qty === first.qty && l.uom === first.uom && l.unitPrice === first.unitPrice;
    });
    const totalQty = r4(g.indices.reduce((sum, i) => sum + (Number(lines[i].qty) || 0), 0));
    duplicates.push({
      key: g.key,
      matchedBy: g.matchedBy,
      lineIndices: g.indices,
      exactMatch,
      totalQty,
    });
  }

  return duplicates;
}

/**
 * Reconcile parsed lines against stated PO subtotal, GST, and grand total.
 * @param {ParsedOrderLine[]} lines
 * @param {object} [options]
 * @param {number} [options.gstRate=0.1]
 * @param {number|null} [options.statedSubtotal=null]
 * @param {number|null} [options.statedGst=null]
 * @param {number|null} [options.statedTotal=null]
 * @param {number} [options.tolerance=0.01]
 * @returns {ReconciliationResult}
 */
export function reconcilePurchaseOrder(
  lines = [],
  { gstRate = 0.1, statedSubtotal = null, statedGst = null, statedTotal = null, tolerance = 0.01 } = {},
) {
  let subtotalExGst = 0;
  let totalIncGst = 0;

  for (const line of lines) {
    const rawTotal =
      typeof line?.lineTotal === 'number' && Number.isFinite(line.lineTotal)
        ? line.lineTotal
        : typeof line?.qty === 'number' && typeof line?.unitPrice === 'number'
          ? r2(line.qty * line.unitPrice)
          : 0;
    const split = splitGst(rawTotal, { gstIncluded: Boolean(line?.gstIncluded), gstRate });
    subtotalExGst += split.exGst;
    totalIncGst += split.incGst;
  }

  const calculatedSubtotalExGst = r2(subtotalExGst);
  const calculatedGst = r2(calculatedSubtotalExGst * gstRate);
  const calculatedTotalIncGst = r2(calculatedSubtotalExGst + calculatedGst);
  // If every line was inc-GST, preserve exact inc-GST sum when within 1 cent of derived sum
  const allInc = lines.length > 0 && lines.every((l) => l.gstIncluded);
  const finalInc = allInc ? r2(totalIncGst) : calculatedTotalIncGst;
  const finalGst = allInc ? r2(finalInc - calculatedSubtotalExGst) : calculatedGst;

  /** @type {ReconciliationDiscrepancy[]} */
  const discrepancies = [];

  if (typeof statedSubtotal === 'number' && Number.isFinite(statedSubtotal)) {
    const diff = r2(statedSubtotal - calculatedSubtotalExGst);
    if (Math.abs(diff) > tolerance) {
      discrepancies.push({
        field: 'subtotal',
        expected: calculatedSubtotalExGst,
        stated: r2(statedSubtotal),
        difference: diff,
      });
    }
  }

  if (typeof statedGst === 'number' && Number.isFinite(statedGst)) {
    const diff = r2(statedGst - finalGst);
    if (Math.abs(diff) > tolerance) {
      discrepancies.push({
        field: 'gst',
        expected: finalGst,
        stated: r2(statedGst),
        difference: diff,
      });
    }
  }

  if (typeof statedTotal === 'number' && Number.isFinite(statedTotal)) {
    const diff = r2(statedTotal - finalInc);
    if (Math.abs(diff) > tolerance) {
      discrepancies.push({
        field: 'total',
        expected: finalInc,
        stated: r2(statedTotal),
        difference: diff,
      });
    }
  }

  return {
    balanced: discrepancies.length === 0,
    gstRate,
    calculatedSubtotalExGst,
    calculatedGst: finalGst,
    calculatedTotalIncGst: finalInc,
    statedSubtotal: typeof statedSubtotal === 'number' ? r2(statedSubtotal) : null,
    statedGst: typeof statedGst === 'number' ? r2(statedGst) : null,
    statedTotal: typeof statedTotal === 'number' ? r2(statedTotal) : null,
    discrepancies,
  };
}

/**
 * Parse a multi-line purchase order email or PDF text dump.
 * Extracts PO header metadata (PO number, AU date, document GST basis), parses lines,
 * flags duplicates, and reconciles stated subtotal/GST/total lines.
 * @param {string} text
 * @param {ParseLineOptions} [options]
 * @returns {ParsedPurchaseOrder}
 */
export function parsePurchaseOrder(text, options = {}) {
  const gstRate = options.gstRate ?? 0.1;
  const tolerance = options.reconcileTolerance ?? 0.01;
  const rawLines = String(text || '').split(/\r?\n/);

  let poNumber = null;
  let poDate = null;
  let poDateRaw = null;
  let docGstIncluded = options.defaultGstIncluded ?? null;
  let statedSubtotal = null;
  let statedGst = null;
  let statedTotal = null;

  /** @type {string[]} */
  const candidateOrderLines = [];

  for (const raw of rawLines) {
    const line = raw.trim();
    if (!line) continue;
    if (/^[-=_*#]{3,}$/.test(line)) continue;

    // PO number header
    if (!poNumber) {
      const poMatch = line.match(/^(?:purchase\s*order|p\.?o\.?)\s*(?:no\.?|number|#)?\s*[:#]\s*([A-Za-z0-9/_-]+)/i);
      if (poMatch) {
        poNumber = poMatch[1].trim();
        continue;
      }
    }

    // PO date header
    if (!poDate) {
      const dateMatch = line.match(/^(?:po\s*date|order\s*date|date)\s*[:]\s*(.+)$/i);
      if (dateMatch) {
        const candidateDate = dateMatch[1].trim();
        const parsed = parseAustralianDate(candidateDate);
        if (parsed) {
          poDate = parsed;
          poDateRaw = candidateDate;
          continue;
        }
      }
    }

    // Document-level GST statement (non-line)
    if (
      docGstIncluded === null &&
      /^(?:all\s+prices|prices|pricing|gst\s*treatment|note)/i.test(line)
    ) {
      const detected = detectGstTreatment(line);
      if (detected !== null) {
        docGstIncluded = detected;
        continue;
      }
    }

    // Stated subtotal / GST / grand total summary lines
    const subMatch = line.match(/^(?:sub\s*-?\s*total|net\s*total|total\s*ex(?:cl\.?)?\s*gst)\s*(?:\([^)]*\))?\s*[:]\s*(?:AUD|NZD|A\$|NZ\$|\$)?\s*([\d,]+(?:\.\d+)?)/i);
    if (subMatch) {
      statedSubtotal = parseNumberToken(subMatch[1]);
      continue;
    }

    const gstLineMatch = line.match(/^gst\s*(?:\(\s*\d+(?:\.\d+)?%\s*\)|\d+(?:\.\d+)?%)?\s*[:]\s*(?:AUD|NZD|A\$|NZ\$|\$)?\s*([\d,]+(?:\.\d+)?)/i);
    if (gstLineMatch) {
      statedGst = parseNumberToken(gstLineMatch[1]);
      continue;
    }

    const totMatch = line.match(/^(?:grand\s*total|order\s*total|total\s*(?:inc(?:l\.?)?\s*gst|due|payable)?)\s*(?:\([^)]*\))?\s*[:]\s*(?:AUD|NZD|A\$|NZ\$|\$)?\s*([\d,]+(?:\.\d+)?)/i);
    if (totMatch) {
      statedTotal = parseNumberToken(totMatch[1]);
      continue;
    }

    // Skip table header rows
    if (/^(?:line\s+)?(?:part|sku|item|code)\b.*\b(?:qty|quantity)\b.*\b(?:price|rate|total)\b/i.test(line)) {
      continue;
    }

    candidateOrderLines.push(line);
  }

  const effectiveDefaultGst = docGstIncluded === null ? false : Boolean(docGstIncluded);
  /** @type {ParsedOrderLine[]} */
  const lines = [];
  for (const candidate of candidateOrderLines) {
    const parsed = parseOrderLine(candidate, {
      ...options,
      gstRate,
      defaultGstIncluded: effectiveDefaultGst,
      reconcileTolerance: tolerance,
    });
    if (parsed) lines.push(parsed);
  }

  const duplicates = detectDuplicateLines(lines);
  for (const dup of duplicates) {
    const msg = `DUPLICATE_LINE: ${dup.matchedBy} "${dup.key}" appears on lines ${dup.lineIndices.map((i) => i + 1).join(', ')}${dup.exactMatch ? ' (exact duplicate)' : ''}`;
    for (const idx of dup.lineIndices) {
      lines[idx].warnings.push(msg);
    }
  }

  const reconciliation = reconcilePurchaseOrder(lines, {
    gstRate,
    statedSubtotal,
    statedGst,
    statedTotal,
    tolerance,
  });

  /** @type {string[]} */
  const warnings = [];
  lines.forEach((line, idx) => {
    for (const w of line.warnings) {
      warnings.push(`Line ${idx + 1}: ${w}`);
    }
  });
  for (const d of reconciliation.discrepancies) {
    warnings.push(
      `PO_${d.field.toUpperCase()}_MISMATCH: calculated ${d.expected.toFixed(2)}, stated ${d.stated.toFixed(2)} (diff ${d.difference >= 0 ? '+' : ''}${d.difference.toFixed(2)})`,
    );
  }

  return {
    poNumber,
    poDate,
    poDateRaw,
    gstIncluded: effectiveDefaultGst,
    gstRate,
    lines,
    duplicates,
    reconciliation,
    warnings,
    valid: lines.length > 0 && warnings.length === 0,
  };
}

/**
 * Escape a single CSV cell per RFC 4180.
 * @param {unknown} value
 * @returns {string}
 */
function csvCell(value) {
  if (value === null || value === undefined) return '';
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Export normalized purchase order lines to an RFC 4180 CSV string.
 * @param {ParsedOrderLine[]} lines
 * @param {{ includeHeader?: boolean, delimiter?: string }} [options]
 * @returns {string}
 */
export function toCsv(lines = [], { includeHeader = true, delimiter = ',' } = {}) {
  const headers = [
    'lineNo',
    'customerPartNo',
    'description',
    'qty',
    'uom',
    'unitPrice',
    'lineTotal',
    'gstIncluded',
    'warnings',
  ];
  const rows = [];
  if (includeHeader) rows.push(headers.join(delimiter));
  lines.forEach((l, idx) => {
    const vals = [
      idx + 1,
      l.customerPartNo ?? '',
      l.description ?? '',
      l.qty ?? '',
      l.uom ?? '',
      l.unitPrice != null ? Number(l.unitPrice).toFixed(2) : '',
      l.lineTotal != null ? Number(l.lineTotal).toFixed(2) : '',
      l.gstIncluded ? 'true' : 'false',
      Array.isArray(l.warnings) ? l.warnings.join('; ') : '',
    ];
    rows.push(vals.map(csvCell).join(delimiter));
  });
  return rows.join('\n');
}

/**
 * Normalize structured PO line objects and reconcile subtotal/tax/grandTotal.
 * Preserved for backwards compatibility with v1.0 callers.
 * @param {{ lines?: Array<{ sku?: string, customerPartNo?: string, description?: string, qty?: number, uom?: string, unitPrice?: number }>, taxRate?: number }} [input]
 */
export function normalizePurchaseOrder({ lines = [], taxRate = 0.1 } = {}) {
  const errors = [];
  const normalized = lines.map((raw, idx) => {
    const sku = String(raw?.sku || raw?.customerPartNo || '').trim().toUpperCase();
    const qty = Number(raw?.qty ?? 0);
    const unitPrice = Number(raw?.unitPrice ?? 0);
    const uom = normalizeUom(raw?.uom) || 'EA';
    if (!sku) errors.push(`Line ${idx + 1}: missing SKU`);
    if (!(qty > 0)) errors.push(`Line ${idx + 1}: qty must be > 0`);
    if (!(unitPrice >= 0)) errors.push(`Line ${idx + 1}: unitPrice must be >= 0`);
    const lineTotal = r2(Math.max(0, qty) * Math.max(0, unitPrice));
    return {
      lineNo: idx + 1,
      sku,
      description: String(raw?.description || '').trim(),
      qty,
      uom,
      unitPrice: r2(unitPrice),
      lineTotal,
    };
  });
  const subtotal = r2(normalized.reduce((s, l) => s + l.lineTotal, 0));
  const tax = r2(subtotal * Math.max(0, Number(taxRate)));
  return {
    valid: errors.length === 0,
    errors,
    lineCount: normalized.length,
    subtotal,
    tax,
    grandTotal: r2(subtotal + tax),
    lines: normalized,
  };
}
