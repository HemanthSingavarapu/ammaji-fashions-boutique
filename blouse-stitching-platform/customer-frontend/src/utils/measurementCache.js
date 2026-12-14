const MEASUREMENT_FIELDS = [
  'bust',
  'waist',
  'shoulder',
  'blouseLength',
  'sleeveLength',
  'armhole',
  'frontNeck',
  'backNeck',
  'otherMeasurements'
];

export function hasMeasurementValues(m) {
  if (!m || typeof m !== 'object') return false;
  return MEASUREMENT_FIELDS.some(
    (k) => m[k] !== null && m[k] !== undefined && String(m[k]).trim() !== ''
  );
}

export function normalizeMeasurements(m) {
  return {
    bust: m?.bust ?? '',
    waist: m?.waist ?? '',
    shoulder: m?.shoulder ?? '',
    blouseLength: m?.blouseLength ?? '',
    sleeveLength: m?.sleeveLength ?? '',
    armhole: m?.armhole ?? '',
    frontNeck: m?.frontNeck ?? '',
    backNeck: m?.backNeck ?? '',
    otherMeasurements: m?.otherMeasurements ?? ''
  };
}

export function readSavedMeasurementsCache(userId) {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`ammaji_saved_measurements_${userId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return hasMeasurementValues(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

export function writeSavedMeasurementsCache(userId, meas) {
  if (!userId || typeof window === 'undefined') return;
  try {
    if (hasMeasurementValues(meas)) {
      localStorage.setItem(
        `ammaji_saved_measurements_${userId}`,
        JSON.stringify(normalizeMeasurements(meas))
      );
    }
  } catch {}
}
