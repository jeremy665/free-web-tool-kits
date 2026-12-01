const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

export function normalizePurchaseOrder({ lines = [], taxRate = 0.1 } = {}) {
  const errors = [];
  const normalized = lines.map((raw, idx) => {
    const sku = String(raw?.sku || '').trim().toUpperCase();
    const qty = Number(raw?.qty ?? 0);
    const unitPrice = Number(raw?.unitPrice ?? 0);
    if (!sku) errors.push(`Line ${idx + 1}: missing SKU`);
    if (!(qty > 0)) errors.push(`Line ${idx + 1}: qty must be > 0`);
    if (!(unitPrice >= 0)) errors.push(`Line ${idx + 1}: unitPrice must be >= 0`);
    const lineTotal = r2(Math.max(0, qty) * Math.max(0, unitPrice));
    return { lineNo: idx + 1, sku, description: String(raw?.description || '').trim(), qty, unitPrice: r2(unitPrice), lineTotal };
  });
  const subtotal = r2(normalized.reduce((s, l) => s + l.lineTotal, 0));
  const tax = r2(subtotal * Math.max(0, Number(taxRate)));
  return { valid: errors.length === 0, errors, lineCount: normalized.length, subtotal, tax, grandTotal: r2(subtotal + tax), lines: normalized };
}
