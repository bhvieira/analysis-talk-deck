// Results exported by scripts/export_data.py, and the number formats every
// slide uses. Slides never type a number: they read it from here.
import res from '../data/aggregates.json';
import manifest from '../data/source-manifest.json';

export { res, manifest };

export const MINUS = '−';

// Fixed decimals with a true minus sign; never prints "−0.0".
export function num(value, digits = 1) {
  const text = Math.abs(value).toFixed(digits);
  return (value < 0 && Number(text) !== 0 ? MINUS : '') + text;
}

export function signed(value, digits = 1) {
  const text = num(value, digits);
  return value > 0 && Number(Math.abs(value).toFixed(digits)) !== 0 ? `+${text}` : text;
}

export const pct = (share, digits = 1) => `${num(share * 100, digits)}%`;

// An amount with its currency symbol after the sign: "€0.35", "−$1.20",
// "CHF 12.50"; with sign: true, "+£3.00". Pass the symbol the data use.
export function money(value, symbol, digits = 2, { sign = false } = {}) {
  const text = num(Math.abs(value), digits);
  const zero = Number(text) === 0;
  const mark = value < 0 && !zero ? MINUS : sign && value > 0 && !zero ? '+' : '';
  return `${mark}${symbol}${text}`;
}

// "0.86 [0.84, 0.89]"; options scale the values, add a sign or a unit, or put
// a currency symbol on the estimate: "+€0.35 [0.13, 0.58]".
export function ci(v, digits = 2, { scale = 1, sign = false, unit = '', symbol = '' } = {}) {
  const f = (x) => (symbol ? money(x * scale, symbol, digits, { sign }) : sign ? signed(x * scale, digits) : num(x * scale, digits));
  const bound = (x) => num(x * scale, digits);
  return `${f(v.est)}${unit} [${bound(v.lo)}, ${bound(v.hi)}]`;
}

// A range over several values: "1.4–2.6" or, when they go both ways,
// "−0.2 to +0.3".
export function span(values, digits = 1) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  return lo < 0 && hi > 0 ? `${signed(lo, digits)} to ${signed(hi, digits)}` : `${num(lo, digits)}–${num(hi, digits)}`;
}

export const thousands = (n) => n.toLocaleString('en-GB');

const SUP = { '-': '⁻', 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };

// "1.1 × 10⁻⁵", for plain-text notes.
export function sci(value, digits = 1) {
  const [mant, exp] = value.toExponential(digits).split('e');
  return `${mant} × 10${String(Number(exp)).replace(/./g, (c) => SUP[c])}`;
}

export const andList = (items) => (items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`);

// Ticks for an axis drawn on a normal-score (probit) scale, labelled with the
// probabilities they stand for: keep the spacing, show the numbers people
// read. probit() is Acklam's rational approximation (relative error < 1e-9).
export function probit(p) {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - lo) return -probit(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

// Source files behind each source key, with short hashes for the notes.
export function sources(keys) {
  return manifest.files
    .filter((f) => f.keys.some((k) => keys.includes(k)))
    .map((f) => ({ path: f.path, sha: f.sha256.slice(0, 12) }));
}
