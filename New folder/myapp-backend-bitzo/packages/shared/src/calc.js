export const round2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;

// lines: [{ qty, price, taxRate }] -> lines with `amount`, plus subtotal / tax / total
export function computeTotals(lines = []) {
  let subtotal = 0;
  let tax = 0;
  const out = lines.map((line) => {
    const base = round2((line.qty || 0) * (line.price || 0));
    const lineTax = round2(base * ((line.taxRate || 0) / 100));
    subtotal += base;
    tax += lineTax;
    return { ...line, amount: round2(base + lineTax) };
  });
  return { lines: out, subtotal: round2(subtotal), tax: round2(tax), total: round2(subtotal + tax) };
}
