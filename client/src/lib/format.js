/** Display formatting. Every rupee, date and unit in the UI passes through here. */

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
});

const inrPrecise = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** ₹1,24,500 — Indian digit grouping, no paise unless asked for. */
export const money = (value, { precise = false } = {}) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return precise ? inrPrecise.format(n) : inr.format(n);
};

/** Compact form for stat tiles: ₹1.2L, ₹4.6Cr. */
export function moneyCompact(value) {
  const n = Number(value) || 0;
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(n >= 1e8 ? 0 : 1)}Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(n >= 1e6 ? 0 : 1)}L`;
  if (n >= 1e3) return `₹${(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K`;
  return money(n);
}

export const number = (value) =>
  new Intl.NumberFormat('en-IN').format(Number(value) || 0);

/** Short unit label: "m" for metre, "kg", "pc". */
export const unitShort = (unit) =>
  ({ meter: 'm', yard: 'yd', kg: 'kg', piece: 'pc', roll: 'roll' })[unit] ?? unit ?? 'm';

/** "₹212/m" */
export const pricePerUnit = (price, unit) => `${money(price)}/${unitShort(unit)}`;

/** "1,200 m" */
export const quantity = (qty, unit) => `${number(qty)} ${unitShort(unit)}`;

const dateFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
});

export const formatDate = (value) => (value ? dateFmt.format(new Date(value)) : '—');
export const formatDateTime = (value) => (value ? dateTimeFmt.format(new Date(value)) : '—');

/** "3 days ago", "in 5 days" — for order timelines and delivery estimates. */
export function relativeDate(value) {
  if (!value) return '—';
  const then = new Date(value).getTime();
  const diffDays = Math.round((then - Date.now()) / 86_400_000);

  if (diffDays === 0) return 'Today';
  if (diffDays === -1) return 'Yesterday';
  if (diffDays === 1) return 'Tomorrow';
  /** "1 month ago", not "1 months ago". */
  const ago = (count, unit) => `${count} ${unit}${count === 1 ? '' : 's'} ago`;
  const ahead = (count, unit) => `in ${count} ${unit}${count === 1 ? '' : 's'}`;

  if (diffDays < 0) {
    const d = Math.abs(diffDays);
    if (d < 30) return ago(d, 'day');
    if (d < 365) return ago(Math.round(d / 30), 'month');
    return ago(Math.round(d / 365), 'year');
  }
  if (diffDays < 30) return ahead(diffDays, 'day');
  return ahead(Math.round(diffDays / 30), 'month');
}

/** Title-cases a slug: "ready_for_dispatch" → "Ready For Dispatch". */
export const titleCase = (value = '') =>
  String(value)
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());

/** Initials for the monogram avatars used in place of uploaded logos. */
export function initials(name = '') {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

/**
 * Deterministic hue from a string, so a given business always gets the same
 * monogram colour without storing one.
 */
export function hueFrom(value = '') {
  let hash = 0;
  for (let i = 0; i < value.length; i += 1) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash) % 360;
}

export const percent = (value, total) =>
  !total ? '0%' : `${Math.round((value / total) * 100)}%`;

/** Truncates on a word boundary rather than mid-word. */
export function truncate(text = '', max = 120) {
  const s = String(text);
  if (s.length <= max) return s;
  return `${s.slice(0, s.lastIndexOf(' ', max) || max).trimEnd()}…`;
}

export const pluralise = (count, singular, plural) =>
  `${number(count)} ${Math.abs(Number(count)) === 1 ? singular : plural ?? `${singular}s`}`;
