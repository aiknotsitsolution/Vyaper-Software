export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// "GST@18%" -> 18, "None" -> 0, 12 -> 12
export function parseTaxRate(value) {
  if (typeof value === "number") return Number.isFinite(value) ? value : 0;
  const match = String(value ?? "").match(/(\d+(?:\.\d+)?)\s*%/);
  return match ? Number(match[1]) : 0;
}

// Server-side source of truth for invoice/bill/expense maths.
export function computeDocument(lines, { roundOff = true } = {}) {
  let subTotal = 0;
  let discountTotal = 0;
  let taxTotal = 0;
  let grand = 0;

  const items = lines.map((line) => {
    const qty = Number(line.qty) || 0;
    const price = Number(line.price) || 0;
    const rate = Number(line.taxPct) || 0;
    const gross = round2(qty * price);
    const discountRaw = line.discountPct ? (gross * Number(line.discountPct)) / 100 : Number(line.discountAmt) || 0;
    const discount = Math.min(gross, round2(discountRaw));
    const net = round2(gross - discount);

    let taxable;
    let tax;
    let amount;
    if (line.taxInclusive) {
      taxable = round2(net / (1 + rate / 100));
      tax = round2(net - taxable);
      amount = net;
    } else {
      taxable = net;
      tax = round2((net * rate) / 100);
      amount = round2(net + tax);
    }

    subTotal += taxable;
    discountTotal += discount;
    taxTotal += tax;
    grand += amount;
    return { ...line, qty, price, taxPct: rate, discountAmt: discount, taxableAmount: taxable, taxAmt: tax, amount };
  });

  grand = round2(grand);
  const total = roundOff ? Math.round(grand) : grand;
  return {
    items,
    subTotal: round2(subTotal),
    discountTotal: round2(discountTotal),
    taxTotal: round2(taxTotal),
    roundOffAmount: round2(total - grand),
    total,
  };
}

export function paymentStatus(total, paid) {
  if (paid <= 0) return "unpaid";
  return paid + 0.004 >= total ? "paid" : "partial";
}
