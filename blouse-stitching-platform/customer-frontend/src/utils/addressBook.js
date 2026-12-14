import { clearSavedDeliveryLocation, readSavedDeliveryLocation, saveDeliveryLocation } from './locationLookup';

export function readSavedAddressesCache(userId) {
  if (!userId || typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(`ammaji_addresses_${userId}`);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function writeSavedAddressesCache(userId, list) {
  if (!userId || typeof window === 'undefined') return;
  try {
    localStorage.setItem(`ammaji_addresses_${userId}`, JSON.stringify(Array.isArray(list) ? list : []));
    window.dispatchEvent(new CustomEvent('ammaji:addresses-updated', { detail: { userId, list } }));
  } catch {}
}

export function clearSelectedAddressId(userId) {
  if (!userId || typeof window === 'undefined') return;
  try {
    localStorage.removeItem(`ammaji_selected_address_id_${userId}`);
  } catch {}
}

export function syncAddressesAfterDelete(userId, deletedId, remainingList) {
  if (!userId || typeof window === 'undefined') return;
  const list = Array.isArray(remainingList) ? remainingList : [];
  const selectedId = readSelectedAddressId(userId);
  const currentLoc = readSavedDeliveryLocation();
  if (list.length === 0) {
    clearSelectedAddressId(userId);
    if (!currentLoc || currentLoc.source !== 'gps' || Number(currentLoc.addressId) === Number(deletedId)) {
      clearSavedDeliveryLocation();
    }
    window.dispatchEvent(new CustomEvent('ammaji:selected-address-changed', { detail: { userId, address: null } }));
    return;
  }
  if (Number(selectedId) === Number(deletedId) || Number(currentLoc?.addressId) === Number(deletedId)) {
    const next = list.find((a) => a.isDefault) || list[0];
    if (next) selectDeliveryAddress(userId, next);
  }
}

export function readSelectedAddressId(userId) {
  if (!userId || typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(`ammaji_selected_address_id_${userId}`);
    return raw ? Number(raw) : null;
  } catch {
    return null;
  }
}

export function pickActiveAddress(list, userId) {
  if (!Array.isArray(list) || list.length === 0) return null;
  const selectedId = readSelectedAddressId(userId);
  if (selectedId) {
    const match = list.find((a) => Number(a.id) === Number(selectedId));
    if (match) return match;
  }
  return list.find((a) => a.isDefault) || list[0];
}

export function selectDeliveryAddress(userId, addr) {
  if (!addr || typeof window === 'undefined') return;
  try {
    if (userId && addr.id) {
      localStorage.setItem(`ammaji_selected_address_id_${userId}`, String(addr.id));
    }
    const firstName = (addr.name || '').trim().split(/\s+/)[0] || 'Deliver';
    const cityOrPin = addr.city || (addr.pincode ? `PIN ${addr.pincode}` : '');
    const navLabel = cityOrPin ? `${firstName} - ${cityOrPin}` : firstName;
    const cleanPlace = [addr.street, addr.city, addr.state].filter(Boolean).join(', ');
    saveDeliveryLocation({
      ok: true,
      addressId: addr.id || null,
      pincode: addr.pincode || '',
      area: addr.street || '',
      district: addr.city || '',
      state: addr.state || '',
      label: navLabel,
      msg: cleanPlace || (addr.pincode ? `PIN ${addr.pincode}` : '')
    });
    window.dispatchEvent(new CustomEvent('ammaji:selected-address-changed', { detail: { userId, address: addr } }));
  } catch {}
}

export function formatAddressLines(addr) {
  if (!addr) return '';
  const body = [addr.houseNo, addr.street, addr.city, addr.state]
    .map((p) => (p || '').trim())
    .filter(Boolean)
    .join(', ');
  const pin = (addr.pincode || '').trim();
  return body ? (pin ? `${body} - ${pin}` : body) : pin;
}

export function formatOrderDeliveryAddress(addr) {
  const line = formatAddressLines(addr);
  const name = (addr?.name || '').trim();
  const mobile = (addr?.mobile || '').trim();
  const header = name ? (mobile ? `${name} (${mobile})` : name) : mobile;
  if (header && line) return `${header} — ${line}`;
  return line || header;
}
