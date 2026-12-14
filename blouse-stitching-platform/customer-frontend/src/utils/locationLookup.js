const DELIVERY_LOC_STORAGE_KEY = 'ammaji_delivery_location_v1';

export function readSavedDeliveryLocation() {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(DELIVERY_LOC_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.ok) {
      const cleanPlace = [parsed.area, parsed.district, parsed.state].filter(Boolean).join(', ');
      if (cleanPlace) {
        parsed.msg = cleanPlace;
      }
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveDeliveryLocation(loc) {
  if (typeof window === 'undefined' || !loc) return;
  try {
    localStorage.setItem(DELIVERY_LOC_STORAGE_KEY, JSON.stringify(loc));
    window.dispatchEvent(new CustomEvent('ammaji:location-updated', { detail: loc }));
  } catch {}
}

export function clearSavedDeliveryLocation() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(DELIVERY_LOC_STORAGE_KEY);
    window.dispatchEvent(new CustomEvent('ammaji:location-updated', { detail: null }));
  } catch {}
}

const pincodeCache = new Map();

function cleanPostalField(raw) {
  const val = String(raw || '')
    .replace(/\s*\((Urban|Rural)\)\s*$/i, '')
    .trim();
  if (!val || /^(na|n\/a|none|null|-|not available|not known)$/i.test(val)) {
    return '';
  }
  return val;
}

export function combineCityAndDistrict(city, district) {
  const cleanCity = String(city || '').trim();
  const cleanDistrict = String(district || '').trim();
  if (!cleanCity) return cleanDistrict;
  if (!cleanDistrict) return cleanCity;
  const lowerCity = cleanCity.toLowerCase();
  const lowerDist = cleanDistrict.toLowerCase();
  if (lowerCity === lowerDist || lowerCity.includes(lowerDist)) {
    return cleanCity;
  }
  return `${cleanCity}, ${cleanDistrict}`;
}

export function splitCityAndDistrict(combinedCity) {
  const raw = String(combinedCity || '').trim();
  if (!raw) return { city: '', district: '' };
  const idx = raw.lastIndexOf(',');
  if (idx > 0) {
    const cityPart = raw.slice(0, idx).trim();
    const distPart = raw.slice(idx + 1).trim();
    if (cityPart && distPart) {
      return { city: cityPart, district: distPart };
    }
  }
  return { city: raw, district: '' };
}

function buildDeliveryMessage(pin, area, district, state, city = '') {
  const parts = [];
  const seen = new Set();
  [area, city, district, state].forEach((part) => {
    const clean = String(part || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      parts.push(clean);
    }
  });
  if (parts.length > 0) return parts.join(', ');
  return pin ? `PIN ${pin}` : '';
}

function buildNavbarLabel(pin, area, district) {
  if (area && district && area.toLowerCase() !== district.toLowerCase()) {
    return `${area}, ${district}`;
  }
  if (district && pin) return `${district} (${pin})`;
  if (area && pin) return `${area} (${pin})`;
  return pin ? `PIN ${pin}` : 'Add delivery location';
}

export async function lookupPincodeDetails(rawPin, options = {}) {
  const { persistNavbar = true } = options;
  const pin = String(rawPin || '').replace(/\D/g, '').slice(0, 6);
  if (pin.length !== 6) {
    return { ok: false, msg: 'Please enter a valid 6-digit Indian PIN code.' };
  }

  if (pincodeCache.has(pin)) {
    const cached = pincodeCache.get(pin);
    if (cached.ok && persistNavbar) {
      saveDeliveryLocation(cached);
    }
    return cached;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);

  try {
    const res = await fetch(`https://api.postalpincode.in/pincode/${pin}`, {
      signal: controller.signal
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const entry = Array.isArray(data) ? data[0] : null;
      if (entry?.Status === 'Success' && Array.isArray(entry.PostOffice) && entry.PostOffice.length > 0) {
        const primary = entry.PostOffice[0];
        const area = cleanPostalField(primary.Name);
        const block = cleanPostalField(primary.Block);
        const taluk = cleanPostalField(primary.Taluk);
        const district = cleanPostalField(primary.District);
        const state = cleanPostalField(primary.State);
        const city = block || taluk || area || district;
        const loc = {
          ok: true,
          pincode: pin,
          area,
          city,
          district,
          state,
          label: buildNavbarLabel(pin, area || city, district),
          msg: buildDeliveryMessage(pin, area, district, state, city)
        };
        pincodeCache.set(pin, loc);
        if (persistNavbar) saveDeliveryLocation(loc);
        return loc;
      }
      if (entry?.Status === 'Error') {
        const notFound = {
          ok: false,
          msg: `PIN code ${pin} was not found in India Post records. Please check the digits and try again.`
        };
        pincodeCache.set(pin, notFound);
        return notFound;
      }
    }
  } catch {
    clearTimeout(timer);
    // Network timeout or offline: fall back gracefully below
  }

  const isVizag = pin.startsWith('530');
  const fallbackLoc = {
    ok: true,
    pincode: pin,
    area: '',
    city: isVizag ? 'Visakhapatnam' : '',
    district: isVizag ? 'Visakhapatnam' : '',
    state: isVizag ? 'Andhra Pradesh' : '',
    label: isVizag ? `Visakhapatnam (${pin})` : `PIN ${pin}`,
    msg: buildDeliveryMessage(pin, '', isVizag ? 'Visakhapatnam' : '', isVizag ? 'Andhra Pradesh' : '')
  };
  if (persistNavbar) saveDeliveryLocation(fallbackLoc);
  return fallbackLoc;
}

function getBrowserPosition() {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('Location detection is not supported in this browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve(pos),
      (err) => {
        if (err.code === 1) {
          reject(new Error('Location permission denied. Please allow location access or enter your PIN code manually.'));
        } else if (err.code === 2) {
          reject(new Error('Location unavailable right now. Please enter your 6-digit PIN code manually.'));
        } else {
          reject(new Error('Location request timed out. Please enter your 6-digit PIN code manually.'));
        }
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 }
    );
  });
}

async function reverseGeocodeFree(lat, lon) {
  // 1. Primary: OpenStreetMap Nominatim (free, no key)
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 6000);
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lon)}&addressdetails=1`,
      {
        signal: controller.signal,
        headers: { Accept: 'application/json' }
      }
    );
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const addr = data?.address || {};
      const pinMatch = String(addr.postcode || '').match(/\d{6}/);
      const area = addr.suburb || addr.neighbourhood || addr.locality || addr.village || '';
      const road = addr.road || addr.residential || addr.pedestrian || '';
      const street = [road, area].filter((v, idx, arr) => v && arr.indexOf(v) === idx).join(', ');
      const city = addr.city || addr.town || addr.village || '';
      const district = addr.state_district || addr.city || addr.town || addr.county || '';
      const state = addr.state || '';
      if (pinMatch || district || area || street) {
        return {
          pincode: pinMatch ? pinMatch[0] : '',
          houseNo: addr.house_number || '',
          street,
          area,
          city,
          district,
          state
        };
      }
    }
  } catch {
    // Fallback below
  }

  // 2. Fallback: BigDataCloud client reverse geocoder (free, no key)
  const res2 = await fetch(
    `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${encodeURIComponent(lat)}&longitude=${encodeURIComponent(lon)}&localityLanguage=en`
  );
  if (!res2.ok) {
    throw new Error('Could not resolve address from your GPS coordinates.');
  }
  const data2 = await res2.json();
  const pinMatch2 = String(data2?.postcode || '').match(/\d{6}/);
  const locality = data2?.locality || '';
  const city2 = data2?.city || '';
  return {
    pincode: pinMatch2 ? pinMatch2[0] : '',
    houseNo: '',
    street: locality,
    area: locality,
    city: city2 || locality,
    district: city2 || data2?.principalSubdivision || '',
    state: data2?.principalSubdivision || ''
  };
}

export async function detectCurrentLocation(options = {}) {
  const { persistNavbar = true } = options;
  const pos = await getBrowserPosition();
  const { latitude, longitude } = pos.coords;
  const geo = await reverseGeocodeFree(latitude, longitude);

  if (geo.pincode) {
    const pinDetails = await lookupPincodeDetails(geo.pincode, { persistNavbar: false });
    if (pinDetails.ok) {
      // Prefer street/suburb if richer than post office name
      const finalArea = geo.area || pinDetails.area;
      const finalStreet = geo.street || finalArea || '';
      const finalCity = pinDetails.city || geo.city || finalArea;
      const finalDistrict = pinDetails.district || geo.district;
      const finalState = pinDetails.state || geo.state;
      const loc = {
        ...pinDetails,
        source: 'gps',
        houseNo: geo.houseNo || '',
        street: finalStreet,
        area: finalArea,
        city: finalCity,
        district: finalDistrict,
        state: finalState,
        label: buildNavbarLabel(geo.pincode, finalArea || finalCity, finalDistrict),
        msg: buildDeliveryMessage(geo.pincode, finalArea, finalDistrict, finalState, finalCity)
      };
      if (persistNavbar) saveDeliveryLocation(loc);
      return loc;
    }
  }

  const labelParts = [geo.area || geo.city, geo.district].filter(Boolean);
  const label = labelParts.length > 0 ? labelParts.join(', ') : (geo.state || 'Location detected');
  const partialLoc = {
    ok: true,
    source: 'gps',
    pincode: geo.pincode || '',
    houseNo: geo.houseNo || '',
    street: geo.street || geo.area || '',
    area: geo.area || '',
    city: geo.city || geo.area || geo.district || '',
    district: geo.district || '',
    state: geo.state || '',
    label,
    msg: [geo.area, geo.city, geo.district, geo.state].filter(Boolean).join(', ') || label
  };
  if (persistNavbar) saveDeliveryLocation(partialLoc);
  return partialLoc;
}
