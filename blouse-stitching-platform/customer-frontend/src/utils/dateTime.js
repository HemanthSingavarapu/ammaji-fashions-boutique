/**
 * Parses backend ISO timestamps cleanly as UTC even when serialized without a trailing 'Z'.
 */
export function parseUtcTimestamp(dateInput) {
  if (!dateInput) return null;
  if (dateInput instanceof Date) return dateInput;

  const raw = String(dateInput).trim();
  if (!raw) return null;

  const normalized =
    raw.endsWith('Z') || /[+-]\d{2}:?\d{2}$/.test(raw)
      ? raw
      : `${raw.replace(' ', 'T')}Z`;

  const parsed = new Date(normalized);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Formats a timestamp strictly in Indian Standard Time (Asia/Kolkata) with date and time.
 */
export function formatISTDateTime(dateInput) {
  const date = parseUtcTimestamp(dateInput) || new Date();
  return `${date.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  })} IST`;
}

/**
 * Formats a date strictly in Indian Standard Time (Asia/Kolkata), with optional day offset.
 */
export function formatISTDate(dateInput, addDays = 0) {
  const base = parseUtcTimestamp(dateInput) || new Date();
  const shifted = new Date(base.getTime() + addDays * 24 * 60 * 60 * 1000);
  return shifted.toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
}
