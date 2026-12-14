import { useState, useContext, useEffect, useLayoutEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { usePaymentGuard } from '../context/PaymentGuardContext';
import { 
  QrCodeIcon, 
  CreditCardIcon, 
  BankIcon, 
  TruckIcon, 
  PackageIcon, 
  ClockIcon, 
  InfoIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  ReceiptIcon,
  ArrowLeftIcon,
  MapPinIcon
} from '../components/Icons';
import api from '../services/api';
import { resolveMediaUrl } from '../utils/designImages';
import {
  hasMeasurementValues,
  normalizeMeasurements,
  readSavedMeasurementsCache,
  writeSavedMeasurementsCache
} from '../utils/measurementCache';
import {
  combineCityAndDistrict,
  detectCurrentLocation,
  readSavedDeliveryLocation,
  lookupPincodeDetails,
  splitCityAndDistrict
} from '../utils/locationLookup';
import {
  readSavedAddressesCache,
  writeSavedAddressesCache,
  readSelectedAddressId,
  clearSelectedAddressId,
  pickActiveAddress,
  selectDeliveryAddress,
  formatAddressLines,
  formatOrderDeliveryAddress
} from '../utils/addressBook';
import AddressForm from '../components/AddressForm';
import { AddonPreviewIllustration } from '../components/AddonPreviewGraphic';
import { useStorefrontSync } from '../utils/realtime';

const DEFAULT_FALLBACK_ADDONS = [
  { id: 'tassels', name: 'Designer Tassels', price: 150, description: 'Handcrafted gold-bead & silk thread latkans tied to your back dori.', previewStyle: 'tassels', previewNote: 'Hand-beaded bridal silk latkans matching your saree border.', imageUrl: '', active: true },
  { id: 'padded', name: 'Padded Cups', price: 250, description: 'Soft breathable contoured inner cups stitched seamlessly into the lining.', previewStyle: 'padded', previewNote: 'Smooth structured support without visible bra straps.', imageUrl: '', active: true },
  { id: 'premiumLining', name: 'Premium Silk Lining', price: 200, description: 'Upgraded mulmul / silk-blend inner lining for rich drape & comfort.', previewStyle: 'lining', previewNote: 'Pre-washed skin-friendly inner fabric preventing irritation.', imageUrl: '', active: true },
  { id: 'sareeFallPico', name: 'Saree Fall & Pico', price: 150, description: 'Matching cotton fall neatly stitched + clean pico edging on both saree ends.', previewStyle: 'fall_pico', previewNote: 'Invisible hand-hemming matched to your saree shade.', imageUrl: '', active: true },
  { id: 'contrastPiping', name: 'Contrast Piping', price: 100, description: 'Crisp contrasting zari or silk piping around neckline, sleeves, and waist.', previewStyle: 'piping', previewNote: 'Clean cord piping framing the neck and sleeve edges.', imageUrl: '', active: true }
];

const COMPLETED_CHECKOUT_STORAGE_KEY = 'ammaji_completed_checkout_keys';

function getCompletedCheckoutKeys() {
  try {
    const raw = sessionStorage.getItem(COMPLETED_CHECKOUT_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function isCheckoutKeyRetired(key) {
  if (!key) return false;
  return getCompletedCheckoutKeys().includes(key);
}

function markCheckoutKeysRetired(...keys) {
  try {
    const existing = getCompletedCheckoutKeys();
    const merged = [...existing];
    keys.forEach((k) => {
      if (k && !merged.includes(k)) merged.push(k);
    });
    sessionStorage.setItem(COMPLETED_CHECKOUT_STORAGE_KEY, JSON.stringify(merged.slice(-30)));
  } catch {}
}

function Checkout() {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const { registerPaymentGuard, clearPaymentGuard } = usePaymentGuard();
  const navigate = useNavigate();
  const location = useLocation();
  const customData = location.state;
  const initialCheckoutKeyRef = useRef(location.key || `direct-${Date.now()}`);
  const completedInThisMountRef = useRef(false);
  const retiredOnEntry =
    !completedInThisMountRef.current &&
    (isCheckoutKeyRetired(location.key) || isCheckoutKeyRetired(initialCheckoutKeyRef.current));

  useLayoutEffect(() => {
    if (retiredOnEntry) {
      navigate('/', { replace: true });
    }
  }, [retiredOnEntry, navigate]);
  
  const [step, setStep] = useState(1);
  const [design, setDesign] = useState(() => customData?.preloadedDesign || null);
  const [loading, setLoading] = useState(false);
  const [order, setOrder] = useState(null);
  const [paymentOutcome, setPaymentOutcome] = useState(null);
  const [error, setError] = useState('');
  const [customDraftMissing, setCustomDraftMissing] = useState(false);
  
  useEffect(() => {
    if (id === 'custom') {
      let data = customData;
      if (!data) {
        try {
          const cached = sessionStorage.getItem('custom_studio_draft');
          if (cached) data = JSON.parse(cached);
        } catch (e) {}
      } else {
        try {
          sessionStorage.setItem('custom_studio_draft', JSON.stringify(customData));
        } catch (e) {}
      }

      if (data && data.customDesignName) {
        setDesign({
          id: 'custom',
          name: data.customDesignName,
          price: data.price,
          description: data.customDesignDetails,
          imageUrl: resolveMediaUrl('/static/images/design-bridal-maggam.jpg')
        });
        setCustomDraftMissing(false);
      } else {
        setCustomDraftMissing(true);
      }
      return;
    }
    if (id && id !== 'custom') {
      if (customData?.preloadedDesign && String(customData.preloadedDesign.id) === String(id)) {
        setDesign(customData.preloadedDesign);
      }
      api.get(`/designs/${id}`)
        .then(res => setDesign(res.data))
        .catch(() => {
          if (!customData?.preloadedDesign) {
            setDesign({ id, price: 3500, name: "Bridal Heavy Blouse" });
          }
        });
    }
  }, [id, customData]);
  
  const initialProfileMeas = hasMeasurementValues(customData?.preloadedMeasurements)
    ? customData.preloadedMeasurements
    : readSavedMeasurementsCache(user?.id);

  const [measurement, setMeasurement] = useState(() => {
    if (customData?.isReorder && hasMeasurementValues(customData?.preloadedMeasurements)) {
      const pre = customData.preloadedMeasurements;
      return {
        bust: pre?.bust ?? '',
        waist: pre?.waist ?? '',
        shoulder: pre?.shoulder ?? '',
        blouseLength: pre?.blouseLength ?? '',
        sleeveLength: pre?.sleeveLength ?? '',
        armhole: pre?.armhole ?? '',
        frontNeck: pre?.frontNeck ?? '',
        backNeck: pre?.backNeck ?? ''
      };
    }
    return {
      bust: initialProfileMeas?.bust ?? '',
      waist: initialProfileMeas?.waist ?? '',
      shoulder: initialProfileMeas?.shoulder ?? '',
      blouseLength: initialProfileMeas?.blouseLength ?? '',
      sleeveLength: initialProfileMeas?.sleeveLength ?? '',
      armhole: initialProfileMeas?.armhole ?? '',
      frontNeck: initialProfileMeas?.frontNeck ?? '',
      backNeck: initialProfileMeas?.backNeck ?? ''
    };
  });
  const [measurementType, setMeasurementType] = useState(
    () => customData?.preloadedMeasurementType || 'CUSTOM'
  ); // 'CUSTOM' or 'SAMPLE_BLOUSE'
  const [sampleBlouseNotes, setSampleBlouseNotes] = useState(
    () => customData?.preloadedSampleBlouseNotes || ''
  );
  const [savedProfileMeasurements, setSavedProfileMeasurements] = useState(() =>
    hasMeasurementValues(initialProfileMeas) ? initialProfileMeas : null
  );
  const [loadingProfileMeas, setLoadingProfileMeas] = useState(false);
  const [appliedFromProfile, setAppliedFromProfile] = useState(() =>
    Boolean(!customData?.isReorder && hasMeasurementValues(initialProfileMeas))
  );
  const [isModifyingMeasurements, setIsModifyingMeasurements] = useState(false);
  const [savingProfileMeas, setSavingProfileMeas] = useState(false);
  const [profileMeasNotice, setProfileMeasNotice] = useState('');

  const applyProfileMeasurements = useCallback((sourceMeas, overwriteAll = false) => {
    if (!sourceMeas) return;
    setMeasurement(prev => ({
      bust: overwriteAll || prev.bust === '' || prev.bust == null ? (sourceMeas.bust ?? '') : prev.bust,
      waist: overwriteAll || prev.waist === '' || prev.waist == null ? (sourceMeas.waist ?? '') : prev.waist,
      shoulder: overwriteAll || prev.shoulder === '' || prev.shoulder == null ? (sourceMeas.shoulder ?? '') : prev.shoulder,
      blouseLength: overwriteAll || prev.blouseLength === '' || prev.blouseLength == null ? (sourceMeas.blouseLength ?? '') : prev.blouseLength,
      sleeveLength: overwriteAll || prev.sleeveLength === '' || prev.sleeveLength == null ? (sourceMeas.sleeveLength ?? '') : prev.sleeveLength,
      armhole: overwriteAll || prev.armhole === '' || prev.armhole == null ? (sourceMeas.armhole ?? '') : prev.armhole,
      frontNeck: overwriteAll || prev.frontNeck === '' || prev.frontNeck == null ? (sourceMeas.frontNeck ?? '') : prev.frontNeck,
      backNeck: overwriteAll || prev.backNeck === '' || prev.backNeck == null ? (sourceMeas.backNeck ?? '') : prev.backNeck
    }));
    if (sourceMeas.otherMeasurements) {
      setInstructions(prev => (prev && !overwriteAll ? prev : sourceMeas.otherMeasurements));
    }
    setMeasurementType('CUSTOM');
    setAppliedFromProfile(true);
  }, []);

  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    const cached = readSavedMeasurementsCache(userId);
    if (cached) {
      setSavedProfileMeasurements(cached);
      if (!customData?.isReorder) {
        applyProfileMeasurements(cached, false);
      }
    }
    setLoadingProfileMeas(true);
    api.get('/users/me/measurements')
      .then(res => {
        if (res.data && hasMeasurementValues(res.data)) {
          const normalized = normalizeMeasurements(res.data);
          setSavedProfileMeasurements(normalized);
          writeSavedMeasurementsCache(userId, normalized);
          if (!customData?.isReorder) {
            applyProfileMeasurements(normalized, false);
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoadingProfileMeas(false));
  }, [userId, customData?.isReorder, applyProfileMeasurements]);

  const [recipientName, setRecipientName] = useState('');
  const [recipientMobile, setRecipientMobile] = useState('');
  const [houseNo, setHouseNo] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [district, setDistrict] = useState('');
  const [stateName, setStateName] = useState('');
  const [pincode, setPincode] = useState('');
  const [lookingUpCheckoutPin, setLookingUpCheckoutPin] = useState(false);
  const [checkoutPinStatus, setCheckoutPinStatus] = useState(null);
  const checkoutPinSeqRef = useRef(0);
  const [pickupAddress, setPickupAddress] = useState('');
  const [differentPickup, setDifferentPickup] = useState(false);

  const [savedAddresses, setSavedAddresses] = useState(() => readSavedAddressesCache(user?.id));
  const [selectedCheckoutAddress, setSelectedCheckoutAddress] = useState(() =>
    pickActiveAddress(readSavedAddressesCache(user?.id), user?.id)
  );
  const [showAddressPicker, setShowAddressPicker] = useState(false);
  const [addressEditorMode, setAddressEditorMode] = useState(null); // null | 'add' | addrObj
  const [savingCheckoutAddress, setSavingCheckoutAddress] = useState(false);
  const [detectingCheckoutGps, setDetectingCheckoutGps] = useState(false);
  const [gpsCheckoutActive, setGpsCheckoutActive] = useState(false);
  
  // Doorstep Pickup Preferences
  const [pickupSlot, setPickupSlot] = useState('Morning (10:00 AM - 01:00 PM)');
  const [pickupDay, setPickupDay] = useState('Tomorrow');

  const [instructions, setInstructions] = useState('');
  
  const [paymentMethod, setPaymentMethod] = useState('UPI');
  const [paymentDetails, setPaymentDetails] = useState({ upiId: 'demo@upi', cardNo: '', cardName: '', expiry: '', cvv: '', bank: 'State Bank of India' });
  const [paymentType, setPaymentType] = useState('ADVANCE_20'); // 'ADVANCE_20' or 'FULL'
  const [timeLeft, setTimeLeft] = useState(600); // 10 minutes in seconds
  const [courierOption, setCourierOption] = useState('SELF'); // 'SELF' or 'BOUTIQUE'
  const [copiedText, setCopiedText] = useState('');

  const handleCopy = (text, label) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedText(label);
      setTimeout(() => setCopiedText(''), 2500);
    } catch (e) {
      console.warn("Clipboard copy error:", e);
    }
  };
  
  // Admin-controlled Customizations & Capacity Notice
  const [availableAddons, setAvailableAddons] = useState(DEFAULT_FALLBACK_ADDONS);
  const [capacityNotice, setCapacityNotice] = useState({ enabled: false, title: '', message: '' });
  const [addons, setAddons] = useState({});
  const [previewAddon, setPreviewAddon] = useState(null);

  const fetchStorefrontConfig = useCallback(() => {
    api.get('/storefront-config')
      .then((res) => {
        if (Array.isArray(res.data?.addons)) {
          setAvailableAddons(res.data.addons.filter((a) => a.active !== false));
        }
        if (res.data?.capacityNotice) {
          setCapacityNotice(res.data.capacityNotice);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchStorefrontConfig();
  }, [fetchStorefrontConfig]);

  useStorefrontSync(['settings'], fetchStorefrontConfig);

  // Courier charges are excluded from online stitching order total (billed at actuals with bill copy shared)
  const COURIER_RETURN_CHARGE = 0;
  const COURIER_BOUTIQUE_CHARGE = 0;

  // Real-time calculations (declared at top level)
  const selectedAddonItems = availableAddons.filter((item) => Boolean(addons[item.id]));
  const selectedAddonIds = selectedAddonItems.map((item) => item.id);
  const addonsTotal = selectedAddonItems.reduce((sum, item) => sum + Number(item.price || 0), 0);

  const designPrice = design ? Number(design.price || 0) : 0;
  const finalPayableAmount = designPrice + addonsTotal;
  const advance20Amount = Math.round(finalPayableAmount * 0.20);
  const amountToPayToday = paymentType === 'ADVANCE_20' ? advance20Amount : finalPayableAmount;
  const remainingAmount = finalPayableAmount - amountToPayToday;

  const fetchCheckoutPincode = useCallback(async (cleanPin) => {
    const seq = ++checkoutPinSeqRef.current;
    setLookingUpCheckoutPin(true);
    setCheckoutPinStatus(null);
    try {
      const pinRes = await lookupPincodeDetails(cleanPin, { persistNavbar: false });
      if (seq !== checkoutPinSeqRef.current) return;
      if (pinRes.ok) {
        setCity(pinRes.city || pinRes.area || pinRes.district || '');
        setDistrict(pinRes.district || '');
        setStateName(pinRes.state || '');
        setCheckoutPinStatus({ ok: true, msg: pinRes.msg });
      } else {
        setCity('');
        setDistrict('');
        setStateName('');
        setCheckoutPinStatus({ ok: false, msg: pinRes.msg });
      }
    } finally {
      if (seq === checkoutPinSeqRef.current) {
        setLookingUpCheckoutPin(false);
      }
    }
  }, []);

  const handleCheckoutPinChange = (val) => {
    const clean = val.replace(/\D/g, '').slice(0, 6);
    setPincode(clean);
    if (clean.length === 6) {
      fetchCheckoutPincode(clean);
    } else {
      checkoutPinSeqRef.current += 1;
      setLookingUpCheckoutPin(false);
      setCheckoutPinStatus(null);
    }
  };

  const applyGpsLocationAsCheckoutAddress = useCallback((gpsLoc) => {
    if (!gpsLoc) return;
    const gpsCityCombined = combineCityAndDistrict(
      gpsLoc.city || gpsLoc.area || gpsLoc.district,
      gpsLoc.district
    );
    const gpsAddr = {
      id: null,
      isCurrentLocation: true,
      name: (recipientName || user?.name || 'Customer').trim(),
      mobile: (recipientMobile || user?.mobile || '').trim(),
      houseNo: (gpsLoc.houseNo || '').trim(),
      street: (gpsLoc.street || gpsLoc.area || gpsLoc.city || 'Current GPS Location').trim(),
      city: gpsCityCombined,
      state: (gpsLoc.state || '').trim(),
      pincode: (gpsLoc.pincode || '').trim()
    };
    setGpsCheckoutActive(true);
    setSelectedCheckoutAddress(gpsAddr);
    setRecipientName(gpsAddr.name);
    setRecipientMobile(gpsAddr.mobile);
    setHouseNo(gpsAddr.houseNo);
    setAddress(gpsAddr.street);
    const parsed = splitCityAndDistrict(gpsCityCombined);
    setCity(parsed.city);
    setDistrict(parsed.district);
    setStateName(gpsAddr.state);
    setPincode(gpsAddr.pincode);
    setPickupAddress([gpsAddr.street, gpsCityCombined].filter(Boolean).join(', '));
    setShowAddressPicker(false);
    setAddressEditorMode(null);
  }, [recipientName, recipientMobile, user?.name, user?.mobile]);

  const handleUseCurrentLocationInCheckout = async () => {
    setError('');
    setDetectingCheckoutGps(true);
    try {
      const res = await detectCurrentLocation();
      if (user?.id) {
        clearSelectedAddressId(user.id);
      }
      applyGpsLocationAsCheckoutAddress(res);
    } catch (err) {
      setError(err.message || 'Unable to detect your current location.');
    } finally {
      setDetectingCheckoutGps(false);
    }
  };

  const applyAddressToFields = useCallback((addr) => {
    if (!addr) return;
    const parsedCity = splitCityAndDistrict(addr.city);
    setGpsCheckoutActive(Boolean(addr.isCurrentLocation));
    setSelectedCheckoutAddress(addr);
    setRecipientName(addr.name || user?.name || '');
    setRecipientMobile(addr.mobile || user?.mobile || '');
    setHouseNo(addr.houseNo || '');
    setAddress(addr.street || '');
    setCity(parsedCity.city);
    setDistrict(parsedCity.district);
    setStateName(addr.state || '');
    setPincode(addr.pincode || '');
    const combined = [addr.houseNo, addr.street, addr.city].filter(Boolean).join(', ');
    if (combined) setPickupAddress(combined);
  }, [user?.name, user?.mobile]);

  // 1. ENFORCE AUTHENTICATION & LOAD SAVED ADDRESSES
  useEffect(() => {
    if (!user) {
      navigate('/login?reason=checkout_auth');
    } else {
      setRecipientName(prev => prev || user.name || '');
      setRecipientMobile(prev => prev || user.mobile || '');

      const savedNavLoc = readSavedDeliveryLocation();
      const explicitlySelectedId = readSelectedAddressId(user.id);
      const cachedAddrs = readSavedAddressesCache(user.id);
      if (savedNavLoc?.source === 'gps' && !explicitlySelectedId) {
        setSavedAddresses(cachedAddrs);
        applyGpsLocationAsCheckoutAddress(savedNavLoc);
      } else if (cachedAddrs.length > 0) {
        setSavedAddresses(cachedAddrs);
        const chosen = pickActiveAddress(cachedAddrs, user.id);
        if (chosen) applyAddressToFields(chosen);
      } else {
        const savedAddr = user.address || '';
        const commaIdx = savedAddr.indexOf(',');
        if (commaIdx > 0 && !houseNo) {
          setHouseNo(savedAddr.slice(0, commaIdx).trim());
          setAddress(savedAddr.slice(commaIdx + 1).trim());
        } else {
          setAddress(savedAddr);
        }
        const parsedFallback = splitCityAndDistrict(user.city);
        const fallbackPin = String(user.pincode || savedNavLoc?.pincode || '').replace(/\D/g, '').slice(0, 6);
        setCity(parsedFallback.city);
        setDistrict(parsedFallback.district);
        setStateName(user.state || '');
        setPincode(fallbackPin);
        setPickupAddress(savedAddr);
        if (fallbackPin.length === 6 && (!parsedFallback.city || !parsedFallback.district || !user.state)) {
          fetchCheckoutPincode(fallbackPin);
        }
      }

      api.get('/users/me/addresses')
        .then(res => {
          if (Array.isArray(res.data)) {
            setSavedAddresses(res.data);
            writeSavedAddressesCache(user.id, res.data);
            const currentNav = readSavedDeliveryLocation();
            if (currentNav?.source === 'gps' && !readSelectedAddressId(user.id)) {
              return;
            }
            if (res.data.length > 0) {
              const chosen = pickActiveAddress(res.data, user.id);
              if (chosen) applyAddressToFields(chosen);
            }
          }
        })
        .catch(() => {});
    }
  }, [user?.id, navigate, applyAddressToFields]);

  useEffect(() => {
    const onSelectedChange = (e) => {
      if (e?.detail?.address) {
        applyAddressToFields(e.detail.address);
      }
    };
    window.addEventListener('ammaji:selected-address-changed', onSelectedChange);
    return () => window.removeEventListener('ammaji:selected-address-changed', onSelectedChange);
  }, [applyAddressToFields]);

  useEffect(() => {
    let timer;
    if (step === 2 && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (step === 2 && timeLeft === 0) {
      setError('');
      setPaymentOutcome({
        status: 'timeout',
        orderNumber: '',
        message: 'Your 10-minute payment session expired before completion, so no order was placed.'
      });
      setStep(3);
    }
    return () => clearInterval(timer);
  }, [step, timeLeft]);

  // Separate effect to strictly scroll to top ONLY when 'step' changes!
  useEffect(() => {
    document.documentElement.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.body.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [step]);

  // Register navigation/button guard while user is on Payment Step 2
  useEffect(() => {
    if (step === 2 && !paymentOutcome) {
      registerPaymentGuard(async () => {
        try {
          if (order && order.id) {
            await api.delete(`/orders/${order.id}`);
          }
        } catch (err) {
          // Order wasn't placed yet
        }
        setOrder(null);
        setLoading(false);
        setError('');
        setPaymentOutcome({
          status: 'cancelled',
          orderNumber: '',
          message: 'Your payment was cancelled, so this order was not placed.'
        });
        setStep(3);
      });
    } else {
      clearPaymentGuard();
    }
  }, [step, paymentOutcome, order, registerPaymentGuard, clearPaymentGuard]);

  useEffect(() => {
    return () => clearPaymentGuard();
  }, [clearPaymentGuard]);

  const handleSaveModifiedProfileMeasurements = async () => {
    setSavingProfileMeas(true);
    setProfileMeasNotice('');
    try {
      const payload = {
        bust: measurement.bust === '' ? null : Number(measurement.bust),
        waist: measurement.waist === '' ? null : Number(measurement.waist),
        shoulder: measurement.shoulder === '' ? null : Number(measurement.shoulder),
        blouseLength: measurement.blouseLength === '' ? null : Number(measurement.blouseLength),
        sleeveLength: measurement.sleeveLength === '' ? null : Number(measurement.sleeveLength),
        armhole: measurement.armhole === '' ? null : Number(measurement.armhole),
        frontNeck: measurement.frontNeck === '' ? null : Number(measurement.frontNeck),
        backNeck: measurement.backNeck === '' ? null : Number(measurement.backNeck),
        otherMeasurements: savedProfileMeasurements?.otherMeasurements || null
      };
      const res = await api.post('/users/me/measurements', payload);
      const savedObj = res.data && hasMeasurementValues(res.data) ? normalizeMeasurements(res.data) : normalizeMeasurements(payload);
      setSavedProfileMeasurements(savedObj);
      writeSavedMeasurementsCache(user?.id, savedObj);
      setAppliedFromProfile(true);
      setIsModifyingMeasurements(false);
      setProfileMeasNotice('✓ Saved changes to your profile measurements.');
      setTimeout(() => setProfileMeasNotice(''), 3500);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save measurements to your profile.');
    } finally {
      setSavingProfileMeas(false);
    }
  };

  const handleAddInstructionTag = (tag) => {
    setInstructions(prev => {
      if (!prev) return tag;
      if (prev.includes(tag)) return prev;
      return `${prev}, ${tag}`;
    });
  };

  const handleSaveCheckoutAddress = async (formPayload) => {
    setSavingCheckoutAddress(true);
    try {
      let saved;
      if (addressEditorMode && typeof addressEditorMode === 'object' && addressEditorMode.id) {
        const res = await api.put(`/users/me/addresses/${addressEditorMode.id}`, formPayload);
        saved = res.data;
      } else {
        const res = await api.post('/users/me/addresses', formPayload);
        saved = res.data;
      }
      const listRes = await api.get('/users/me/addresses');
      if (Array.isArray(listRes.data)) {
        setSavedAddresses(listRes.data);
        writeSavedAddressesCache(user?.id, listRes.data);
      }
      if (saved) {
        applyAddressToFields(saved);
        selectDeliveryAddress(user?.id, saved);
      }
      setAddressEditorMode(null);
      setShowAddressPicker(false);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save delivery address.');
    } finally {
      setSavingCheckoutAddress(false);
    }
  };

  const handleSelectCheckoutAddress = (addr) => {
    applyAddressToFields(addr);
    selectDeliveryAddress(user?.id, addr);
    setAddressEditorMode(null);
    setShowAddressPicker(false);
  };

  const buildOrderPayload = () => {
    const activeAddrObj = selectedCheckoutAddress
      ? selectedCheckoutAddress
      : {
          name: recipientName.trim() || user?.name || 'Customer',
          mobile: recipientMobile.trim() || user?.mobile || '',
          houseNo: houseNo.trim(),
          street: address.trim(),
          city: combineCityAndDistrict(city, district),
          state: stateName.trim(),
          pincode: pincode.trim()
        };

    const formattedDelivery = formatOrderDeliveryAddress(activeAddrObj);
    let finalAddress = formattedDelivery;
    if (courierOption === 'BOUTIQUE' && differentPickup && pickupAddress) {
      finalAddress = `DELIVERY: ${formattedDelivery} | PICKUP: ${pickupAddress.trim()}`;
    }
    let finalInstructions = instructions;
    if (selectedAddonItems.length > 0) {
      const addonSummary = selectedAddonItems.map((a) => `${a.name} (+₹${Number(a.price || 0)})`).join(', ');
      finalInstructions = `ADD-ONS REQUESTED: ${addonSummary}\n` + finalInstructions;
    }
    if (courierOption === 'BOUTIQUE') {
      finalInstructions = `PICKUP SLOT: ${pickupDay} - ${pickupSlot}\n` + finalInstructions;
    }
    if (measurementType === 'SAMPLE_BLOUSE') {
      finalInstructions = `[FITTING METHOD: SAMPLE BLOUSE ATTACHED]${sampleBlouseNotes ? ' Fit Notes: ' + sampleBlouseNotes : ''}\n` + finalInstructions;
    }

    const cleanedMeasurement = {};
    if (measurement) {
      ['bust', 'waist', 'shoulder', 'blouseLength', 'sleeveLength', 'armhole', 'frontNeck', 'backNeck'].forEach(k => {
        const val = measurement[k];
        if (val !== '' && val !== null && val !== undefined && !isNaN(Number(val))) {
          cleanedMeasurement[k] = Number(val);
        } else {
          cleanedMeasurement[k] = null;
        }
      });
      if (savedProfileMeasurements?.otherMeasurements) {
        cleanedMeasurement.otherMeasurements = savedProfileMeasurements.otherMeasurements;
      }
    }

    const parsedDesignId = (id && id !== 'custom' && !isNaN(Number(id))) ? parseInt(id, 10) : null;

    return {
      designId: parsedDesignId,
      customDesignName: id === 'custom' ? design?.name : null,
      customDesignDetails: id === 'custom' ? design?.description : null,
      recipientName: (selectedCheckoutAddress?.name || recipientName || user?.name || '').trim() || null,
      recipientMobile: (selectedCheckoutAddress?.mobile || recipientMobile || user?.mobile || '').trim() || null,
      deliveryAddress: finalAddress,
      specialInstructions: finalInstructions,
      measurementType: measurementType,
      sampleBlouseNotes: sampleBlouseNotes,
      measurement: cleanedMeasurement,
      courierOption: courierOption,
      amount: finalPayableAmount,
      paymentType: paymentType,
      paidAmount: amountToPayToday,
      balanceAmount: remainingAmount,
      selectedAddonIds
    };
  };

  const createOrderCall = async () => {
    const payload = buildOrderPayload();
    if (measurementType === 'CUSTOM' && hasMeasurementValues(payload.measurement)) {
      writeSavedMeasurementsCache(user?.id, payload.measurement);
    }
    // If customer had no saved addresses yet, persist this first address to their profile
    if (user?.id && savedAddresses.length === 0 && !selectedCheckoutAddress && houseNo.trim() && address.trim() && /^\d{6}$/.test(pincode.trim())) {
      try {
        const addrRes = await api.post('/users/me/addresses', {
          label: '',
          name: (recipientName || user?.name || 'Customer').trim(),
          mobile: (recipientMobile || user?.mobile || '').trim(),
          houseNo: houseNo.trim(),
          street: address.trim(),
          city: combineCityAndDistrict(city, district),
          state: stateName.trim(),
          pincode: pincode.trim(),
          isDefault: true
        });
        if (addrRes.data) {
          setSavedAddresses([addrRes.data]);
          writeSavedAddressesCache(user.id, [addrRes.data]);
          selectDeliveryAddress(user.id, addrRes.data);
        }
      } catch {}
    }
    const res = await api.post('/orders', payload);
    setOrder(res.data);
    return res.data;
  };

  const handleCreateOrder = async () => {
    setError('');
    // Basic validations
    if (measurementType === 'CUSTOM') {
      const hasAnyValue = Object.values(measurement || {}).some(
        (v) => v !== '' && v !== null && v !== undefined && !isNaN(Number(v))
      );
      if (!hasAnyValue) {
        setIsModifyingMeasurements(true);
        setError("Please enter your measurements or choose Sample Blouse for Fit.");
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }
    
    if (courierOption === 'BOUTIQUE' && differentPickup && !pickupAddress) {
      setError("Please provide a pickup address for your saree fabric collection.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    if (!selectedCheckoutAddress) {
      if (!recipientName.trim()) {
        setError("Please enter Recipient Name for delivery.");
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (recipientMobile.replace(/\D/g, '').length < 10) {
        setError("Please enter a valid 10-digit Phone Number for delivery.");
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (!gpsCheckoutActive && !houseNo.trim()) {
        setError("Please enter House Number, Flat, or Building.");
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (!address.trim()) {
        setError("Please enter Address (Locality, Street, Landmark).");
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      if (!/^[0-9]{6}$/.test(pincode.trim())) {
        setError("Please enter a valid 6-digit Pincode.");
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
    }

    // Do not create order in DB yet — order is only placed when user clicks Pay Now.
    setPaymentOutcome(null);
    setTimeLeft(600);
    setStep(2);
  };

  const goToInvoicePage = useCallback((outcome) => {
    if (!outcome) return;
    markCheckoutKeysRetired(initialCheckoutKeyRef.current, location.key);
    if (id === 'custom') {
      try {
        sessionStorage.removeItem('custom_studio_draft');
      } catch (e) {}
    }
    const hasGuardEntry = Boolean(window.history.state?.__paymentGuard);
    const targetUrl = outcome.orderNumber
      ? `/success?orderId=${encodeURIComponent(outcome.orderNumber)}`
      : '/success';
    navigate(targetUrl, {
      state: { ...outcome.successState, fromCheckout: true },
      replace: hasGuardEntry
    });
  }, [id, location.key, navigate]);

  useEffect(() => {
    if (paymentOutcome?.status !== 'success') return;
    const onPopStateDuringSuccess = () => {
      navigate('/', { replace: true });
    };
    window.addEventListener('popstate', onPopStateDuringSuccess);
    const timer = setTimeout(() => {
      goToInvoicePage(paymentOutcome);
    }, 3000);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('popstate', onPopStateDuringSuccess);
    };
  }, [paymentOutcome, goToInvoicePage, navigate]);

  const completeSuccessfulPayment = (currentOrder, finalTxnNumber) => {
    completedInThisMountRef.current = true;
    markCheckoutKeysRetired(initialCheckoutKeyRef.current, location.key);
    if (id === 'custom') {
      try {
        sessionStorage.removeItem('custom_studio_draft');
      } catch (e) {}
    }
    const isAdvance = paymentType === 'ADVANCE_20';
    const successState = {
      orderNumber: currentOrder.orderNumber,
      transactionNumber: finalTxnNumber,
      paidAmount: amountToPayToday,
      paymentType: paymentType,
      balanceAmount: remainingAmount,
      isUnderReview: false,
      preloadedOrder: {
        ...currentOrder,
        transactionNumber: finalTxnNumber,
        paidAmount: amountToPayToday,
        balanceAmount: remainingAmount,
        paymentType: paymentType,
        paymentStatus: 'SUCCESS',
        orderStatus: 'PAYMENT_CONFIRMED'
      }
    };

    setPaymentOutcome({
      status: 'success',
      orderNumber: currentOrder.orderNumber,
      transactionNumber: finalTxnNumber,
      paidAmount: amountToPayToday,
      isAdvance,
      successState
    });
    setLoading(false);
    setStep(3);
  };

  const cancelUnplacedOrder = async (targetOrder) => {
    try {
      if (targetOrder && targetOrder.id) {
        await api.delete(`/orders/${targetOrder.id}`);
      }
    } catch (err) {
      // Nothing placed if delete fails on uncreated order
    }
    setOrder(null);
    setLoading(false);
    setError('');
    setPaymentOutcome({
      status: 'cancelled',
      orderNumber: '',
      message: 'Payment was cancelled, so your order was not placed.'
    });
    setStep(3);
  };

  const handlePayment = async (success) => {
    if (!success) {
      setLoading(true);
      await cancelUnplacedOrder(order);
      return;
    }

    setLoading(true);
    setError('');
    try {
      let currentOrder = order;
      if (!currentOrder || !currentOrder.id) {
        currentOrder = await createOrderCall();
      }

      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const randCode = Math.floor(100000 + Math.random() * 900000);
      let prefix = 'UPI';
      if (paymentMethod === 'Card') prefix = 'CARD';
      else if (paymentMethod === 'NetBanking') prefix = 'NB';

      const txnNumber = `${prefix}-${dateStr}-${randCode}`;
      const payRes = await api.post(
        `/payments/dummy?orderId=${currentOrder.id}&success=true&transactionNumber=${txnNumber}&paymentType=${paymentType}&paidAmount=${amountToPayToday}&balanceAmount=${remainingAmount}`
      );
      const finalTxnNumber = payRes.data?.paymentReference || txnNumber;
      completeSuccessfulPayment(currentOrder, finalTxnNumber);
    } catch (err) {
      console.error("Dummy payment error:", err);
      const detail = err.response?.data?.detail;
      let msg = "";
      if (typeof detail === 'string') {
        msg = detail;
      } else if (Array.isArray(detail)) {
        msg = detail.map(d => d.msg || (typeof d === 'string' ? d : JSON.stringify(d))).join(", ");
      } else if (err.response?.data?.message) {
        msg = err.response.data.message;
      } else {
        msg = err.message || "Payment failed. Please try again.";
      }
      setPaymentOutcome({
        status: 'failed',
        orderNumber: order?.orderNumber || '',
        message: msg
      });
      setLoading(false);
      setStep(3);
    }
  };

  if (retiredOnEntry) {
    return null;
  }

  if (customDraftMissing) {
    return (
      <div className="container section" style={{ textAlign: 'center', padding: '5rem 1rem' }}>
        <div className="card" style={{ maxWidth: '520px', margin: '0 auto', padding: '2.5rem' }}>
          <h3 style={{ marginBottom: '1rem', color: 'var(--text-main)', fontSize: '1.4rem' }}>Custom Studio Session Not Found</h3>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1.5rem', lineHeight: 1.6, fontSize: '0.95rem' }}>
            The customized blouse configuration could not be restored after page refresh. Please open the Custom Studio to configure your blouse.
          </p>
          <Link to="/studio" className="btn btn-primary" style={{ padding: '0.85rem 1.75rem', textDecoration: 'none', display: 'inline-block' }}>
            Open Custom Studio →
          </Link>
        </div>
      </div>
    );
  }

  if (!user || !design) {
    return (
      <div className="container section" style={{ textAlign: 'center', padding: '5rem 1rem' }}>
        <p style={{ color: 'var(--text-muted)', fontSize: '1.1rem' }}>Loading checkout details...</p>
      </div>
    );
  }

  return (
    <div className="container section" style={{maxWidth: '850px'}}>
      {step === 1 && (
        <div style={{marginBottom: '1rem'}}>
          <button
            type="button"
            onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/catalogue'))}
            className="btn btn-outline"
            style={{padding: '0.4rem 0.9rem', fontSize: '0.82rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}
          >
            <ArrowLeftIcon size={15} /> Back
          </button>
        </div>
      )}
      <h2 className="section-title" style={{marginBottom: '2rem'}}>Complete Your Order</h2>
      
      {customData?.isReorder && (
        <div style={{
          backgroundColor: 'var(--cream-surface)',
          border: '1px solid var(--cream-border)',
          color: 'var(--gold-text)',
          padding: '0.9rem 1.15rem',
          borderRadius: '6px',
          marginBottom: '1.5rem',
          fontSize: '0.92rem',
          fontWeight: 500
        }}>
          Reordering from <strong>#{customData.reorderFromOrderNumber}</strong> — Your previous fitting and measurements are pre-filled below.
        </div>
      )}

      {error && <div style={{color: 'white', backgroundColor: 'var(--error-color)', padding: '1rem', borderRadius: '6px', marginBottom: '2rem'}}>{error}</div>}

      <div className="card" style={{padding: '3rem'}}>
        
        {step === 1 && (
          <div>
            {capacityNotice?.enabled && capacityNotice?.message && (
              <div style={{
                marginBottom: '1.5rem',
                padding: '0.9rem 1.15rem',
                borderRadius: '8px',
                backgroundColor: 'rgba(217, 119, 6, 0.12)',
                border: '1px solid rgba(217, 119, 6, 0.4)',
                color: 'var(--text-main)',
                display: 'flex',
                alignItems: 'flex-start',
                gap: '0.65rem',
                fontSize: '0.88rem'
              }}>
                <ClockIcon size={18} color="#D97706" />
                <div>
                  {capacityNotice.title && <strong style={{color: '#D97706', display: 'block', marginBottom: '0.15rem'}}>{capacityNotice.title}</strong>}
                  <span>{capacityNotice.message}</span>
                </div>
              </div>
            )}
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '2.5rem', paddingBottom: '1.5rem', borderBottom: '1px solid var(--border-color)', gap: '2rem', flexWrap: 'wrap'}}>
              <div style={{flex: '1', minWidth: '300px'}}>
                <h3 style={{fontSize: '1.5rem', marginBottom: '0.5rem'}}>{design.name}</h3>
                <p style={{color: 'var(--text-muted)'}}>Stitching Charges: ₹{design.price}</p>
                <p style={{color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.35rem', fontStyle: 'italic'}}>
                  (Excluding courier charges)
                </p>
              </div>
              <div style={{textAlign: 'right'}}>
                <p style={{fontSize: '1.6rem', fontWeight: 'bold', color: 'var(--text-main)', margin: 0}}>
                  Total: ₹{finalPayableAmount}
                </p>
                <span style={{fontSize: '0.8rem', color: 'var(--text-muted)', display: 'block'}}>
                  (Excluding courier charges)
                </span>
              </div>
            </div>

            {/* Measurements Section */}
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
              <h4 style={{fontFamily: 'var(--font-sans)', fontSize: '1.25rem', color: 'var(--primary-color)', margin: 0}}>
                Measurements & Fit Selection
              </h4>
              <Link to="/guide" style={{color: 'var(--primary-color)', fontSize: '0.9rem', textDecoration: 'underline'}}>
                Need help measuring?
              </Link>
            </div>

            {/* Feature 2: Measurement Option Switcher */}
            <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem', marginBottom: '1.5rem'}}>
              
              {/* Option A: Enter Body Measurements */}
              <label 
                htmlFor="measurement-type-custom"
                onClick={() => setMeasurementType('CUSTOM')}
                style={{
                  border: measurementType === 'CUSTOM' ? '2px solid var(--primary-color)' : '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '1.25rem',
                  cursor: 'pointer',
                  background: measurementType === 'CUSTOM' ? 'var(--cream-surface)' : 'var(--bg-surface)',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.85rem'
                }}
              >
                <input 
                  id="measurement-type-custom"
                  type="radio" 
                  name="measurementType" 
                  value="CUSTOM"
                  checked={measurementType === 'CUSTOM'} 
                  onChange={() => setMeasurementType('CUSTOM')}
                  style={{marginTop: '3px', accentColor: 'var(--primary-color)'}} 
                />
                <div>
                  <strong style={{fontSize: '1rem', color: measurementType === 'CUSTOM' ? 'var(--primary-color)' : 'var(--text-main)'}}>
                    1. Enter Body Measurements
                  </strong>
                  <p style={{fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0.3rem 0 0 0', lineHeight: 1.4}}>
                    Provide your bust, waist, shoulder, and sleeve specs in inches using a measuring tape.
                  </p>
                </div>
              </label>

              {/* Option B: Send Sample Blouse */}
              <label 
                htmlFor="measurement-type-sample"
                onClick={() => setMeasurementType('SAMPLE_BLOUSE')}
                style={{
                  border: measurementType === 'SAMPLE_BLOUSE' ? '2px solid #D97706' : '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '1.25rem',
                  cursor: 'pointer',
                  background: measurementType === 'SAMPLE_BLOUSE' ? 'var(--cream-surface)' : 'var(--bg-surface)',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: '0.85rem'
                }}
              >
                <input 
                  id="measurement-type-sample"
                  type="radio" 
                  name="measurementType" 
                  value="SAMPLE_BLOUSE"
                  checked={measurementType === 'SAMPLE_BLOUSE'} 
                  onChange={() => setMeasurementType('SAMPLE_BLOUSE')}
                  style={{marginTop: '3px', accentColor: '#D97706'}} 
                />
                <div>
                  <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem'}}>
                    <strong style={{fontSize: '1rem', color: measurementType === 'SAMPLE_BLOUSE' ? 'var(--gold-text)' : 'var(--text-main)'}}>
                      2. Send Sample Blouse for Fit
                    </strong>
                    <span style={{fontSize: '0.7rem', background: '#F59E0B', color: '#fff', padding: '1px 6px', borderRadius: '4px', fontWeight: 700}}>
                      RECOMMENDED
                    </span>
                  </div>
                  <p style={{fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0.3rem 0 0 0', lineHeight: 1.4}}>
                    Pack your best-fitting blouse with your saree fabric. Our master tailor will clone your exact fit!
                  </p>
                </div>
              </label>
            </div>

            {/* When Sample Blouse is chosen: Show Assurance Card & Optional notes */}
            {measurementType === 'SAMPLE_BLOUSE' ? (
              <div style={{
                backgroundColor: 'var(--cream-surface)',
                border: '1.5px solid #D4AF37',
                borderRadius: '10px',
                padding: '1.5rem',
                marginBottom: '1.5rem'
              }}>
                <div style={{display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.75rem', color: 'var(--gold-text)'}}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                  </svg>
                  <strong style={{fontSize: '1rem'}}>Sample Blouse Fit Guarantee:</strong>
                </div>

                <ul style={{fontSize: '0.88rem', color: 'var(--text-muted)', margin: '0 0 1.25rem 1.25rem', lineHeight: 1.6, padding: 0}}>
                  <li>Pack one well-fitting old blouse together with your saree cloth.</li>
                  <li>Our tailor will match the exact chest, shoulder, sleeve, and waist fit.</li>
                  <li>We will also save your exact sizes to your account for next time!</li>
                  <li><strong style={{color: 'var(--text-main)'}}>Safe return:</strong> Your old sample blouse will be sent back safely in your delivery parcel.</li>
                </ul>

                <div className="form-group" style={{marginBottom: '0'}}>
                  <label htmlFor="checkout-sample-blouse-notes" className="form-label" style={{color: 'var(--gold-text)', fontSize: '0.88rem'}}>
                    Any tweaks or adjustments from your sample blouse? (Optional)
                  </label>
                  <input 
                    id="checkout-sample-blouse-notes"
                    name="sampleBlouseNotes"
                    type="text" 
                    className="form-control" 
                    placeholder="e.g., Keep chest fit exact as sample, but make sleeves 1 inch longer"
                    value={sampleBlouseNotes}
                    onChange={e => setSampleBlouseNotes(e.target.value)}
                    style={{borderColor: '#D4AF37', backgroundColor: 'var(--bg-surface)', color: 'var(--text-main)'}}
                  />
                </div>
              </div>
            ) : (
              /* When Custom Measurements are chosen: Saved Profile Measurements + 8 input fields */
              <div>
                {savedProfileMeasurements ? (
                  <div style={{
                    backgroundColor: 'var(--cream-surface)',
                    border: '1px solid var(--cream-border)',
                    borderRadius: '8px',
                    padding: '1rem 1.15rem',
                    marginBottom: '1.35rem'
                  }}>
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '0.7rem'}}>
                      <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap'}}>
                        <strong style={{fontSize: '0.92rem', color: 'var(--text-main)'}}>
                          Saved Measurements from Your Profile
                        </strong>
                        {appliedFromProfile && (
                          <span style={{
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            padding: '0.15rem 0.5rem',
                            borderRadius: '999px',
                            backgroundColor: '#DCFCE7',
                            color: '#166534'
                          }}>
                            ✓ Auto-filled below
                          </span>
                        )}
                      </div>
                      <div style={{display: 'flex', gap: '0.45rem', flexWrap: 'wrap'}}>
                        <button
                          type="button"
                          onClick={() => setIsModifyingMeasurements((prev) => !prev)}
                          className="btn btn-primary"
                          style={{padding: '0.35rem 0.85rem', fontSize: '0.76rem'}}
                        >
                          {isModifyingMeasurements ? 'Hide Editor' : '✏️ Modify Measurements'}
                        </button>
                        {isModifyingMeasurements && (
                          <button
                            type="button"
                            onClick={() => applyProfileMeasurements(savedProfileMeasurements, true)}
                            className="btn btn-outline"
                            style={{padding: '0.35rem 0.75rem', fontSize: '0.75rem'}}
                          >
                            Reset to Saved
                          </button>
                        )}
                      </div>
                    </div>

                    {profileMeasNotice && (
                      <div style={{
                        backgroundColor: '#DCFCE7',
                        border: '1px solid #BBF7D0',
                        color: '#166534',
                        padding: '0.5rem 0.75rem',
                        borderRadius: '6px',
                        fontSize: '0.8rem',
                        fontWeight: 600,
                        marginBottom: '0.75rem'
                      }}>
                        {profileMeasNotice}
                      </div>
                    )}

                    <div style={{
                      display: 'grid',
                      gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))',
                      gap: '0.5rem',
                      fontSize: '0.82rem'
                    }}>
                      {[
                        ['Bust', measurement.bust !== '' && measurement.bust != null ? measurement.bust : savedProfileMeasurements.bust],
                        ['Waist', measurement.waist !== '' && measurement.waist != null ? measurement.waist : savedProfileMeasurements.waist],
                        ['Shoulder', measurement.shoulder !== '' && measurement.shoulder != null ? measurement.shoulder : savedProfileMeasurements.shoulder],
                        ['Blouse Len', measurement.blouseLength !== '' && measurement.blouseLength != null ? measurement.blouseLength : savedProfileMeasurements.blouseLength],
                        ['Sleeve Len', measurement.sleeveLength !== '' && measurement.sleeveLength != null ? measurement.sleeveLength : savedProfileMeasurements.sleeveLength],
                        ['Armhole', measurement.armhole !== '' && measurement.armhole != null ? measurement.armhole : savedProfileMeasurements.armhole],
                        ['Front Neck', measurement.frontNeck !== '' && measurement.frontNeck != null ? measurement.frontNeck : savedProfileMeasurements.frontNeck],
                        ['Back Neck', measurement.backNeck !== '' && measurement.backNeck != null ? measurement.backNeck : savedProfileMeasurements.backNeck],
                      ]
                        .filter(([, val]) => val !== null && val !== undefined && val !== '')
                        .map(([label, val]) => (
                          <div
                            key={label}
                            style={{
                              backgroundColor: 'var(--bg-surface)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '6px',
                              padding: '0.38rem 0.6rem',
                              color: 'var(--text-main)'
                            }}
                          >
                            <span style={{color: 'var(--text-muted)', fontSize: '0.74rem'}}>{label}: </span>
                            <strong>{val}&quot;</strong>
                          </div>
                        ))}
                    </div>

                    {savedProfileMeasurements.otherMeasurements && (
                      <div style={{marginTop: '0.6rem', fontSize: '0.8rem', color: 'var(--text-muted)'}}>
                        <strong style={{color: 'var(--text-main)'}}>Saved Fit Notes:</strong> {savedProfileMeasurements.otherMeasurements}
                      </div>
                    )}
                  </div>
                ) : !loadingProfileMeas && (
                  <div style={{
                    backgroundColor: 'var(--bg-surface-elevated)',
                    border: '1px solid var(--border-color)',
                    borderRadius: '8px',
                    padding: '0.75rem 1rem',
                    marginBottom: '1.25rem',
                    fontSize: '0.82rem',
                    color: 'var(--text-muted)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.5rem'
                  }}>
                    <span>No saved measurements in your profile yet. Values you enter below will also be saved for future orders.</span>
                    <Link to="/profile" style={{color: 'var(--gold-text)', fontWeight: 600, textDecoration: 'underline'}}>
                      Edit in Profile →
                    </Link>
                  </div>
                )}

                {(!savedProfileMeasurements || isModifyingMeasurements) && (
                  <div>
                    <div className="grid-3" style={{gridTemplateColumns: '1fr 1fr', gap: '1.5rem'}}>
                      {Object.keys(measurement).map(key => (
                        <div className="form-group" key={key} style={{marginBottom: '0'}}>
                          <label htmlFor={`checkout-meas-${key}`} className="form-label" style={{textTransform: 'capitalize'}}>{key.replace(/([A-Z])/g, ' $1').trim()}</label>
                          <input 
                            id={`checkout-meas-${key}`}
                            name={key}
                            type="number" 
                            step="0.5" 
                            className="form-control" 
                            value={measurement[key]} 
                            onChange={e => setMeasurement({...measurement, [key]: e.target.value})} 
                            required={measurementType === 'CUSTOM'} 
                          />
                        </div>
                      ))}
                    </div>

                    {savedProfileMeasurements && (
                      <div style={{display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1.15rem'}}>
                        <button
                          type="button"
                          onClick={handleSaveModifiedProfileMeasurements}
                          disabled={savingProfileMeas}
                          className="btn btn-outline"
                          style={{padding: '0.55rem 1.15rem', fontSize: '0.82rem'}}
                        >
                          {savingProfileMeas ? 'Saving to Profile...' : '💾 Save Updated Measurements to Profile'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsModifyingMeasurements(false)}
                          className="btn btn-outline"
                          style={{padding: '0.55rem 1rem', fontSize: '0.82rem'}}
                        >
                          Done
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Courier Options */}
            <h4 style={{fontFamily: 'var(--font-sans)', fontSize: '1.2rem', color: 'var(--primary-color)', marginTop: '3rem', marginBottom: '1.5rem'}}>Courier Options</h4>
            <div style={{display: 'flex', gap: '1rem', marginBottom: '1rem', flexWrap: 'wrap'}}>
              <label htmlFor="checkout-courier-self" style={{border: '2px solid', borderColor: courierOption === 'SELF' ? 'var(--primary-color)' : 'var(--border-color)', padding: '1.5rem', borderRadius: '8px', cursor: 'pointer', flex: '1', minWidth: '250px', backgroundColor: courierOption === 'SELF' ? 'var(--bg-surface-elevated)' : 'transparent'}}>
                <input id="checkout-courier-self" type="radio" name="courierOption" value="SELF" checked={courierOption === 'SELF'} onChange={(e) => setCourierOption(e.target.value)} style={{marginBottom: '1rem'}} />
                <h5 style={{fontSize: '1.1rem', marginBottom: '0.5rem'}}>Self Courier</h5>
                <p style={{fontSize: '0.9rem', color: 'var(--text-muted)'}}>You courier your fabric to our workshop. We will stitch and return the finished blouse.</p>
              </label>
              
              <label htmlFor="checkout-courier-boutique" style={{border: '2px solid', borderColor: courierOption === 'BOUTIQUE' ? 'var(--primary-color)' : 'var(--border-color)', padding: '1.5rem', borderRadius: '8px', cursor: 'pointer', flex: '1', minWidth: '250px', backgroundColor: courierOption === 'BOUTIQUE' ? 'var(--bg-surface-elevated)' : 'transparent'}}>
                <input id="checkout-courier-boutique" type="radio" name="courierOption" value="BOUTIQUE" checked={courierOption === 'BOUTIQUE'} onChange={(e) => setCourierOption(e.target.value)} style={{marginBottom: '1rem'}} />
                <h5 style={{fontSize: '1.1rem', marginBottom: '0.5rem'}}>Pickup &amp; Drop</h5>
                <p style={{fontSize: '0.9rem', color: 'var(--text-muted)'}}>We will arrange pickup from your home to collect your cloth and deliver the stitched blouse.</p>
              </label>
            </div>

            {/* Note about courier billing */}
            <div style={{background: 'var(--bg-surface-elevated)', padding: '0.85rem 1.25rem', borderRadius: '6px', border: '1px solid var(--border-color)', marginBottom: '1.5rem', fontSize: '0.88rem', color: 'var(--text-muted)'}}>
              <span style={{display: 'inline-flex', alignItems: 'center', gap: '0.35rem', verticalAlign: 'middle', marginRight: '4px'}}><InfoIcon size={16} color="var(--primary-color)" /> <strong>Note:</strong></span> Courier charges are not included in the stitching total. We will share the courier bill with you separately.
            </div>

            {/* Home Pickup Time Slot Picker */}
            {courierOption === 'BOUTIQUE' && (
              <div style={{padding: '1.25rem', backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', borderRadius: '8px', marginBottom: '1.5rem'}}>
                <h5 style={{color: 'var(--gold-text)', margin: '0 0 0.75rem 0', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem'}}>
                  <TruckIcon size={18} color="var(--gold-text)" /> Choose Pickup Date &amp; Time
                </h5>
                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem'}}>
                  <div>
                    <label htmlFor="checkout-pickup-day" style={{display: 'block', fontSize: '0.85rem', marginBottom: '0.35rem', fontWeight: 500}}>Pickup Day</label>
                    <select 
                      id="checkout-pickup-day"
                      name="pickupDay"
                      value={pickupDay} 
                      onChange={e => setPickupDay(e.target.value)}
                      style={{width: '100%', padding: '0.6rem', border: '1px solid var(--border-color)', borderRadius: '4px'}}
                    >
                      <option value="Tomorrow">Tomorrow (Standard)</option>
                      <option value="Day After Tomorrow">Day After Tomorrow</option>
                      <option value="In 3 Days">In 3 Days</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="checkout-pickup-slot" style={{display: 'block', fontSize: '0.85rem', marginBottom: '0.35rem', fontWeight: 500}}>Preferred Time Slot</label>
                    <select 
                      id="checkout-pickup-slot"
                      name="pickupSlot"
                      value={pickupSlot} 
                      onChange={e => setPickupSlot(e.target.value)}
                      style={{width: '100%', padding: '0.6rem', border: '1px solid var(--border-color)', borderRadius: '4px'}}
                    >
                      <option value="Morning (10:00 AM - 01:00 PM)">Morning (10:00 AM - 01:00 PM)</option>
                      <option value="Afternoon (02:00 PM - 05:00 PM)">Afternoon (02:00 PM - 05:00 PM)</option>
                      <option value="Evening (05:00 PM - 08:00 PM)">Evening (05:00 PM - 08:00 PM)</option>
                    </select>
                  </div>
                </div>
              </div>
            )}
            
            {/* Delivery Address (Selected Card, Current GPS Location, or Add Address) */}
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginTop: '2.25rem', marginBottom: '1rem'}}>
              <h4 style={{fontFamily: 'var(--font-sans)', fontSize: '1.2rem', color: 'var(--primary-color)', margin: 0}}>
                Delivery Address
              </h4>
              <div style={{display: 'flex', gap: '0.5rem', flexWrap: 'wrap'}}>
                <button
                  type="button"
                  onClick={handleUseCurrentLocationInCheckout}
                  disabled={detectingCheckoutGps}
                  className="btn btn-outline"
                  style={{padding: '0.4rem 0.85rem', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}
                >
                  <MapPinIcon size={14} />
                  <span>{detectingCheckoutGps ? 'Detecting GPS...' : 'Use Current Address'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAddressPicker(true);
                    setAddressEditorMode('add');
                  }}
                  className="btn btn-outline"
                  style={{padding: '0.4rem 0.85rem', fontSize: '0.78rem'}}
                >
                  + Add Address to Deliver
                </button>
              </div>
            </div>

            {selectedCheckoutAddress && !showAddressPicker ? (
              <div style={{
                border: '1.5px solid var(--cream-border)',
                backgroundColor: 'var(--cream-surface)',
                borderRadius: '10px',
                padding: '1.15rem 1.25rem',
                marginBottom: '1.25rem'
              }}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem', flexWrap: 'wrap'}}>
                  <div>
                    <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.35rem'}}>
                      <span style={{fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 600}}>
                        {selectedCheckoutAddress.isCurrentLocation ? 'Delivering to Current Address:' : 'Deliver to:'}
                      </span>
                      <strong style={{fontSize: '1rem', color: 'var(--text-main)'}}>{selectedCheckoutAddress.name}</strong>
                      {selectedCheckoutAddress.mobile && (
                        <span style={{fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-main)'}}>
                          • {selectedCheckoutAddress.mobile}
                        </span>
                      )}
                    </div>
                    <div style={{fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.5}}>
                      {formatAddressLines(selectedCheckoutAddress)}
                    </div>
                    {selectedCheckoutAddress.isCurrentLocation && (
                      <div style={{marginTop: '0.65rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center'}}>
                        <input
                          type="text"
                          className="form-control"
                          placeholder="Optional: Add House / Flat No. for this GPS address"
                          value={houseNo}
                          onChange={(e) => {
                            const val = e.target.value;
                            setHouseNo(val);
                            setSelectedCheckoutAddress((prev) => prev ? { ...prev, houseNo: val } : prev);
                          }}
                          style={{maxWidth: '320px', fontSize: '0.82rem', padding: '0.4rem 0.65rem'}}
                        />
                      </div>
                    )}
                  </div>
                  <div style={{display: 'flex', gap: '0.5rem', flexWrap: 'wrap'}}>
                    {savedAddresses.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setAddressEditorMode(null);
                          setShowAddressPicker(true);
                        }}
                        className="btn btn-outline"
                        style={{padding: '0.45rem 1rem', fontSize: '0.82rem', flexShrink: 0}}
                      >
                        Change
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ) : showAddressPicker && (savedAddresses.length > 0 || addressEditorMode) ? (
              <div style={{
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-surface-elevated)',
                borderRadius: '10px',
                padding: '1.25rem',
                marginBottom: '1.25rem'
              }}>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.5rem'}}>
                  <strong style={{fontSize: '0.95rem', color: 'var(--text-main)'}}>
                    {addressEditorMode ? 'Add / Edit Delivery Address' : 'Select Delivery Address'}
                  </strong>
                  {selectedCheckoutAddress && !addressEditorMode && (
                    <button
                      type="button"
                      onClick={() => setShowAddressPicker(false)}
                      className="btn btn-outline"
                      style={{padding: '0.3rem 0.75rem', fontSize: '0.76rem'}}
                    >
                      Keep Current
                    </button>
                  )}
                </div>

                {addressEditorMode ? (
                  <AddressForm
                    initialValues={
                      typeof addressEditorMode === 'object'
                        ? addressEditorMode
                        : { name: user?.name || '', mobile: user?.mobile || '', isDefault: savedAddresses.length === 0 }
                    }
                    submitLabel="Save & Deliver Here"
                    saving={savingCheckoutAddress}
                    onSubmit={handleSaveCheckoutAddress}
                    onCancel={() => {
                      setAddressEditorMode(null);
                      if (savedAddresses.length === 0) {
                        setShowAddressPicker(false);
                      }
                    }}
                  />
                ) : (
                  <div style={{display: 'flex', flexDirection: 'column', gap: '0.75rem'}}>
                    {savedAddresses.map((addr) => {
                      const active = selectedCheckoutAddress && Number(selectedCheckoutAddress.id) === Number(addr.id);
                      return (
                        <div
                          key={addr.id}
                          style={{
                            border: active ? '1.5px solid var(--primary-color)' : '1px solid var(--border-color)',
                            backgroundColor: 'var(--bg-surface)',
                            borderRadius: '8px',
                            padding: '0.95rem 1.1rem'
                          }}
                        >
                          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.75rem', flexWrap: 'wrap'}}>
                            <div style={{flex: 1}}>
                              <div style={{display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginBottom: '0.25rem'}}>
                                <strong style={{color: 'var(--text-main)'}}>{addr.name}</strong>
                                <span style={{fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-main)'}}>{addr.mobile}</span>
                              </div>
                              <div style={{fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.45}}>
                                {formatAddressLines(addr)}
                              </div>
                            </div>
                            <div style={{display: 'flex', gap: '0.45rem', flexWrap: 'wrap'}}>
                              <button
                                type="button"
                                onClick={() => setAddressEditorMode(addr)}
                                className="btn btn-outline"
                                style={{padding: '0.35rem 0.7rem', fontSize: '0.76rem'}}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSelectCheckoutAddress(addr)}
                                className="btn btn-primary"
                                style={{padding: '0.35rem 0.85rem', fontSize: '0.76rem'}}
                              >
                                Deliver Here
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}

                    <button
                      type="button"
                      onClick={() => setAddressEditorMode('add')}
                      className="btn btn-outline"
                      style={{width: '100%', padding: '0.6rem 1rem', fontSize: '0.84rem', marginTop: '0.2rem'}}
                    >
                      + Add a New Address to Deliver Order
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div style={{marginTop: '0.5rem', display: 'grid', gap: '1rem'}}>
                <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem'}}>
                  <div>
                    <label htmlFor="checkout-recipient-name" className="form-label">
                      RECIPIENT NAME <span style={{color: 'red'}}>*</span>
                    </label>
                    <input
                      id="checkout-recipient-name"
                      name="recipientName"
                      type="text"
                      className="form-control"
                      value={recipientName}
                      onChange={e => setRecipientName(e.target.value)}
                      required
                      placeholder="Full name"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-recipient-mobile" className="form-label">
                      CONTACT PHONE NUMBER <span style={{color: 'red'}}>*</span>
                    </label>
                    <input
                      id="checkout-recipient-mobile"
                      name="recipientMobile"
                      type="tel"
                      maxLength={10}
                      className="form-control"
                      value={recipientMobile}
                      onChange={e => setRecipientMobile(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      required
                      placeholder="10-digit mobile number"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="checkout-house-no" className="form-label">
                    HOUSE NUMBER, FLAT, BUILDING <span style={{color: 'red'}}>*</span>
                  </label>
                  <input
                    id="checkout-house-no"
                    name="houseNo"
                    type="text"
                    autoComplete="address-line1"
                    className="form-control"
                    value={houseNo}
                    onChange={e => setHouseNo(e.target.value)}
                    required
                    placeholder="e.g. Flat 204, Sri Sai Residency, D.No 45-12-8"
                  />
                </div>

                <div style={{display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '1rem'}} className="responsive-form-grid">
                  <div>
                    <label htmlFor="checkout-delivery-address" className="form-label">
                      ADDRESS (LOCALITY, STREET, LANDMARK) <span style={{color: 'red'}}>*</span>
                    </label>
                    <textarea
                      id="checkout-delivery-address"
                      name="address"
                      autoComplete="address-line2"
                      className="form-control"
                      rows="2"
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                      required
                      placeholder="e.g. Main Road, Akkayyapalem, Visakhapatnam"
                    />
                  </div>

                  <div>
                    <label htmlFor="checkout-pincode" className="form-label">
                      PINCODE <span style={{color: 'red'}}>*</span> {lookingUpCheckoutPin ? '(Fetching...)' : ''}
                    </label>
                    <input
                      id="checkout-pincode"
                      name="pincode"
                      type="text"
                      autoComplete="postal-code"
                      className="form-control"
                      maxLength={6}
                      value={pincode}
                      onChange={(e) => handleCheckoutPinChange(e.target.value)}
                      required
                      placeholder="530016"
                    />
                  </div>
                </div>

                {checkoutPinStatus && (
                  <div
                    style={{
                      padding: '0.45rem 0.75rem',
                      borderRadius: '6px',
                      fontSize: '0.8rem',
                      fontWeight: 600,
                      backgroundColor: checkoutPinStatus.ok ? 'rgba(22, 163, 74, 0.1)' : 'rgba(220, 38, 38, 0.1)',
                      border: `1px solid ${checkoutPinStatus.ok ? 'rgba(22, 163, 74, 0.35)' : 'rgba(220, 38, 38, 0.35)'}`,
                      color: checkoutPinStatus.ok ? '#15803D' : '#DC2626'
                    }}
                  >
                    {checkoutPinStatus.ok ? `✓ ${checkoutPinStatus.msg}` : checkoutPinStatus.msg}
                  </div>
                )}

                <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '1rem'}}>
                  <div>
                    <label htmlFor="checkout-city" className="form-label">CITY / TOWN</label>
                    <input
                      id="checkout-city"
                      name="city"
                      type="text"
                      className="form-control"
                      value={city}
                      onChange={e => setCity(e.target.value)}
                      placeholder="Auto-filled from PIN"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-district" className="form-label">DISTRICT</label>
                    <input
                      id="checkout-district"
                      name="district"
                      type="text"
                      className="form-control"
                      value={district}
                      onChange={e => setDistrict(e.target.value)}
                      placeholder="Auto-filled from PIN"
                    />
                  </div>
                  <div>
                    <label htmlFor="checkout-state" className="form-label">STATE</label>
                    <input
                      id="checkout-state"
                      name="state"
                      type="text"
                      className="form-control"
                      value={stateName}
                      onChange={e => setStateName(e.target.value)}
                      placeholder="Auto-filled from PIN"
                    />
                  </div>
                </div>
              </div>
            )}

            {courierOption === 'BOUTIQUE' && (
              <div style={{marginBottom: '1.5rem'}}>
                <label htmlFor="checkout-different-pickup" style={{display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', marginBottom: '1rem'}}>
                  <input id="checkout-different-pickup" name="differentPickup" type="checkbox" checked={differentPickup} onChange={e => setDifferentPickup(e.target.checked)} />
                  <span>Use a different address for pickup</span>
                </label>
                
                {differentPickup && (
                  <div className="form-group" style={{paddingLeft: '1.5rem', borderLeft: '3px solid var(--primary-color)'}}>
                    <label htmlFor="checkout-pickup-address" className="form-label">Pickup Address</label>
                    <textarea id="checkout-pickup-address" name="pickupAddress" autoComplete="street-address" className="form-control" rows="2" value={pickupAddress} onChange={e => setPickupAddress(e.target.value)} required placeholder="Enter the address where we should pick up the unstitched fabric..."></textarea>
                  </div>
                )}
              </div>
            )}

            {/* Admin-Configured Customizations & Previews */}
            {availableAddons.length > 0 && (
              <>
                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', flexWrap: 'wrap', gap: '0.5rem', marginTop: '2.5rem', marginBottom: '1rem'}}>
                  <h4 style={{fontFamily: 'var(--font-sans)', fontSize: '1.2rem', color: 'var(--primary-color)', margin: 0}}>
                    Premium Customizations (Optional)
                  </h4>
                  <span style={{fontSize: '0.78rem', color: 'var(--text-muted)'}}>
                    Tap Preview on any option to see finish details
                  </span>
                </div>
                <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem', marginBottom: '2rem'}}>
                  {availableAddons.map((addon) => {
                    const checked = Boolean(addons[addon.id]);
                    return (
                      <div
                        key={addon.id}
                        style={{
                          padding: '1rem',
                          border: checked ? '1.5px solid var(--primary-color)' : '1px solid var(--border-color)',
                          borderRadius: '8px',
                          backgroundColor: checked ? 'var(--cream-surface)' : 'var(--bg-surface)',
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'space-between',
                          gap: '0.7rem'
                        }}
                      >
                        <label
                          htmlFor={`addon-${addon.id}`}
                          style={{display: 'flex', alignItems: 'flex-start', gap: '0.55rem', cursor: 'pointer'}}
                        >
                          <input
                            id={`addon-${addon.id}`}
                            name={`addon_${addon.id}`}
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => setAddons((prev) => ({ ...prev, [addon.id]: e.target.checked }))}
                            style={{marginTop: '3px'}}
                          />
                          <div style={{flex: 1}}>
                            <div style={{fontWeight: 700, color: 'var(--text-main)'}}>{addon.name}</div>
                            <div style={{fontSize: '0.85rem', color: 'var(--gold-text)', fontWeight: 600}}>
                              + ₹{Number(addon.price || 0)}
                            </div>
                            {addon.description && (
                              <p style={{fontSize: '0.76rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0', lineHeight: 1.4}}>
                                {addon.description}
                              </p>
                            )}
                          </div>
                        </label>
                        <button
                          type="button"
                          onClick={() => setPreviewAddon(addon)}
                          className="btn btn-outline"
                          style={{padding: '0.32rem 0.65rem', fontSize: '0.74rem', alignSelf: 'flex-start'}}
                        >
                          See Preview →
                        </button>
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {/* Special Instructions & Quick Chips */}
            <div className="form-group">
              <label htmlFor="checkout-instructions" className="form-label">Special Tailoring Instructions</label>
              
              {/* Quick Suggestion Chips */}
              <div style={{display: 'flex', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.6rem'}}>
                {[
                  "Leave 2-inch side margin",
                  "Attach contrast latkans",
                  "Keep deep sweetheart back",
                  "Double pre-washed lining",
                  "Front opening hooks"
                ].map((chip, idx) => (
                  <button 
                    key={idx} 
                    type="button" 
                    onClick={() => handleAddInstructionTag(chip)}
                    style={{fontSize: '0.75rem', padding: '0.2rem 0.5rem', background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', borderRadius: '15px', cursor: 'pointer'}}
                  >
                    + {chip}
                  </button>
                ))}
              </div>

              <textarea id="checkout-instructions" name="instructions" className="form-control" rows="3" placeholder="e.g. Keep back neck slightly deeper..." value={instructions} onChange={e => setInstructions(e.target.value)}></textarea>
            </div>
            
            <button onClick={handleCreateOrder} className="btn btn-primary" style={{marginTop: '1.5rem', padding: '1rem 3rem', width: '100%', fontSize: '1.1rem'}}>
              Proceed to Payment (₹{finalPayableAmount})
            </button>
          </div>
        )}

        {step === 2 && (
          <div style={{maxWidth: '920px', margin: '0 auto'}}>
            {/* Minimal Top Navigation Bar */}
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', paddingBottom: '1rem', borderBottom: '1px solid var(--border-color)', flexWrap: 'wrap', gap: '0.75rem'}}>
              <button
                type="button"
                onClick={() => setStep(1)}
                style={{background: 'none', border: 'none', color: 'var(--primary-color)', fontSize: '0.82rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', cursor: 'pointer', padding: 0}}
              >
                ← Back to Details
              </button>
              <h3 style={{fontFamily: 'var(--font-serif)', fontSize: '1.75rem', margin: 0, fontWeight: 600, color: 'var(--text-main)'}}>
                Complete Payment
              </h3>
              <div style={{fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.35rem'}}>
                <ClockIcon size={14} color="#C59B27" />
                <span>{Math.floor(timeLeft / 60)}:{(timeLeft % 60).toString().padStart(2, '0')}</span>
              </div>
            </div>

            <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))', gap: '2rem', alignItems: 'start'}}>
              {/* Left Column: Clean Method & Input Box */}
              <div>
                {/* Minimal Payment Amount Toggle */}
                <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1.5rem'}}>
                  <button
                    type="button"
                    onClick={() => setPaymentType('ADVANCE_20')}
                    style={{
                      padding: '0.9rem 1rem',
                      textAlign: 'left',
                      cursor: 'pointer',
                      border: paymentType === 'ADVANCE_20' ? '1.5px solid var(--primary-color)' : '1px solid var(--border-color)',
                      backgroundColor: paymentType === 'ADVANCE_20' ? 'var(--cream-surface)' : 'var(--bg-surface)',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{fontSize: '0.7rem', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 700, color: 'var(--gold-text)'}}>
                      20% Advance
                    </div>
                    <div style={{fontFamily: 'var(--font-serif)', fontSize: '1.45rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '0.15rem'}}>
                      ₹{advance20Amount}
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentType('FULL')}
                    style={{
                      padding: '0.9rem 1rem',
                      textAlign: 'left',
                      cursor: 'pointer',
                      border: paymentType === 'FULL' ? '1.5px solid var(--primary-color)' : '1px solid var(--border-color)',
                      backgroundColor: paymentType === 'FULL' ? 'var(--cream-surface)' : 'var(--bg-surface)',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{fontSize: '0.7rem', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 700, color: 'var(--text-muted)'}}>
                      Full Payment
                    </div>
                    <div style={{fontFamily: 'var(--font-serif)', fontSize: '1.45rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '0.15rem'}}>
                      ₹{finalPayableAmount}
                    </div>
                  </button>
                </div>

                {/* Method Tab Strip */}
                <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', borderBottom: '1px solid var(--border-color)', marginBottom: '1.25rem'}}>
                  {[
                    { id: 'UPI', label: 'UPI', icon: <QrCodeIcon size={15} /> },
                    { id: 'Card', label: 'Card', icon: <CreditCardIcon size={15} /> },
                    { id: 'NetBanking', label: 'Net Banking', icon: <BankIcon size={15} /> }
                  ].map(item => {
                    const active = paymentMethod === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setPaymentMethod(item.id)}
                        style={{
                          padding: '0.8rem 0.5rem',
                          border: 'none',
                          borderBottom: active ? '2px solid var(--primary-color)' : '2px solid transparent',
                          background: 'transparent',
                          color: active ? 'var(--primary-color)' : 'var(--text-muted)',
                          fontWeight: active ? 700 : 500,
                          fontSize: '0.84rem',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '0.4rem',
                          cursor: 'pointer'
                        }}
                      >
                        {item.icon}
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Dummy Payment Body */}
                <div style={{backgroundColor: 'var(--bg-surface)', border: '1px solid var(--border-color)', padding: '1.5rem'}}>
                  <div style={{background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', padding: '0.75rem 1rem', fontSize: '0.82rem', color: 'var(--text-main)', marginBottom: '1.15rem'}}>
                    <strong>Demo Checkout Mode:</strong> No real money will be charged. Click <strong>Pay ₹{amountToPayToday} Now</strong> to place your order, or <strong>Cancel</strong> to cancel without placing the order.
                  </div>

                  {paymentMethod === 'UPI' ? (
                    <div>
                      <label htmlFor="checkout-upi-id" className="form-label">UPI ID (Demo)</label>
                      <input
                        id="checkout-upi-id"
                        name="upiId"
                        type="text"
                        className="form-control"
                        placeholder="yourname@upi"
                        value={paymentDetails.upiId}
                        onChange={(e) => setPaymentDetails({...paymentDetails, upiId: e.target.value})}
                      />
                      <p style={{fontSize: '0.78rem', color: '#6B7280', marginTop: '0.5rem', marginBottom: 0}}>
                        Works with Google Pay, PhonePe, Paytm, and BHIM in demo mode.
                      </p>
                    </div>
                  ) : paymentMethod === 'Card' ? (
                    <div style={{display: 'grid', gap: '0.9rem'}}>
                      <div>
                        <label htmlFor="checkout-card-no" className="form-label">Card Number (Demo)</label>
                        <input
                          id="checkout-card-no"
                          name="cardNo"
                          type="text"
                          className="form-control"
                          placeholder="4242 4242 4242 4242"
                          maxLength={19}
                          value={paymentDetails.cardNo}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/\D/g, '').slice(0, 16);
                            const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
                            setPaymentDetails({...paymentDetails, cardNo: formatted});
                          }}
                        />
                      </div>
                      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem'}}>
                        <div>
                          <label htmlFor="checkout-card-expiry" className="form-label">Expiry</label>
                          <input
                            id="checkout-card-expiry"
                            name="cardExpiry"
                            type="text"
                            className="form-control"
                            placeholder="12/28"
                            maxLength={5}
                            value={paymentDetails.expiry}
                            onChange={(e) => {
                              let val = e.target.value.replace(/\D/g, '').slice(0, 4);
                              if (val.length >= 3) val = val.slice(0, 2) + '/' + val.slice(2);
                              setPaymentDetails({...paymentDetails, expiry: val});
                            }}
                          />
                        </div>
                        <div>
                          <label htmlFor="checkout-card-cvv" className="form-label">CVV</label>
                          <input
                            id="checkout-card-cvv"
                            name="cardCvv"
                            type="password"
                            className="form-control"
                            placeholder="123"
                            maxLength={3}
                            value={paymentDetails.cvv}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '').slice(0, 3);
                              setPaymentDetails({...paymentDetails, cvv: val});
                            }}
                          />
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="checkout-bank" className="form-label">Select Bank (Demo)</label>
                      <select
                        id="checkout-bank"
                        name="bank"
                        className="form-control"
                        value={paymentDetails.bank}
                        onChange={(e) => setPaymentDetails({...paymentDetails, bank: e.target.value})}
                      >
                        <option value="State Bank of India">State Bank of India (SBI)</option>
                        <option value="HDFC Bank">HDFC Bank</option>
                        <option value="ICICI Bank">ICICI Bank</option>
                        <option value="Axis Bank">Axis Bank</option>
                        <option value="Federal Bank">Federal Bank</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Compact Order Summary & Pay Now / Cancel */}
              <div style={{backgroundColor: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', padding: '1.5rem'}}>
                <div style={{fontSize: '0.7rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--gold-text)', fontWeight: 700, marginBottom: '0.3rem'}}>
                  ORDER SUMMARY
                </div>
                <h4 style={{fontSize: '1.25rem', fontWeight: 700, margin: '0 0 1rem 0', paddingBottom: '0.85rem', borderBottom: '1px solid var(--border-color)', color: 'var(--text-main)'}}>
                  {design?.name || 'Custom Blouse Stitching'}
                </h4>

                <div style={{display: 'grid', gap: '0.6rem', fontSize: '0.88rem', color: 'var(--text-muted)', marginBottom: '1rem'}}>
                  <div style={{display: 'flex', justifyContent: 'space-between'}}>
                    <span>Stitching Base</span>
                    <span style={{color: 'var(--text-main)'}}>₹{designPrice}</span>
                  </div>
                  {addonsTotal > 0 && (
                    <div style={{display: 'flex', justifyContent: 'space-between'}}>
                      <span>Add-ons</span>
                      <span style={{color: 'var(--text-main)'}}>₹{addonsTotal}</span>
                    </div>
                  )}
                  <div style={{display: 'flex', justifyContent: 'space-between'}}>
                    <span>Remaining Balance</span>
                    <span style={{color: 'var(--text-main)'}}>₹{remainingAmount}</span>
                  </div>
                </div>

                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '0.9rem 0', borderTop: '1px solid var(--border-color)', borderBottom: '1px solid var(--border-color)', marginBottom: '1.25rem'}}>
                  <span style={{fontWeight: 700, fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-main)'}}>
                    Due Today
                  </span>
                  <span style={{fontSize: '1.65rem', fontWeight: 700, color: 'var(--primary-color)'}}>
                    ₹{amountToPayToday}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => handlePayment(true)}
                  className="btn btn-primary"
                  style={{width: '100%', padding: '0.95rem 1.5rem', marginBottom: '0.75rem'}}
                  disabled={loading}
                >
                  {loading ? 'Processing Payment...' : `Pay ₹${amountToPayToday} Now`}
                </button>

                <button
                  type="button"
                  onClick={() => handlePayment(false)}
                  className="btn btn-outline"
                  style={{width: '100%', padding: '0.75rem 1.5rem'}}
                  disabled={loading}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {step === 3 && paymentOutcome && (
          paymentOutcome.status === 'success' ? (
            <div style={{textAlign: 'center', padding: '2.5rem 1rem'}}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '76px',
                height: '76px',
                borderRadius: '50%',
                backgroundColor: '#DCFCE7',
                color: '#065F46',
                marginBottom: '1.35rem'
              }}>
                <CheckCircleIcon size={40} color="#065F46" />
              </div>

              <h2 style={{fontSize: '1.9rem', fontWeight: 700, color: 'var(--success-color)', margin: '0 0 0.75rem 0'}}>
                Payment Confirmed &amp; Order Placed!
              </h2>

              <p style={{fontSize: '1.02rem', color: 'var(--text-main)', maxWidth: '520px', margin: '0 auto 1.5rem', lineHeight: 1.6}}>
                {paymentOutcome.isAdvance
                  ? `Thank you! 20% advance booking payment of ₹${paymentOutcome.paidAmount} received. Order #${paymentOutcome.orderNumber} is confirmed.`
                  : `Thank you! Full payment of ₹${paymentOutcome.paidAmount} received. Order #${paymentOutcome.orderNumber} is confirmed.`}
              </p>

              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.55rem 1rem',
                backgroundColor: 'var(--cream-surface)',
                border: '1px solid var(--cream-border)',
                color: 'var(--gold-text)',
                fontSize: '0.85rem',
                fontWeight: 500,
                marginBottom: '1.5rem'
              }}>
                <ClockIcon size={15} color="var(--gold-text)" />
                <span>Redirecting you to your invoice in a few seconds...</span>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => goToInvoicePage(paymentOutcome)}
                  className="btn btn-primary"
                  style={{padding: '0.85rem 2rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem'}}
                >
                  <ReceiptIcon size={16} /> View Invoice Now
                </button>
              </div>
            </div>
          ) : paymentOutcome.status === 'timeout' ? (
            <div style={{textAlign: 'center', padding: '2.5rem 1rem'}}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '76px',
                height: '76px',
                borderRadius: '50%',
                backgroundColor: '#FEF3C7',
                color: '#92400E',
                marginBottom: '1.35rem'
              }}>
                <ClockIcon size={38} color="#B45309" />
              </div>

              <h2 style={{fontSize: '1.9rem', fontWeight: 700, color: '#F59E0B', margin: '0 0 0.7rem 0'}}>
                Payment Timed Out / Order Not Placed
              </h2>

              <p style={{fontSize: '1rem', color: 'var(--text-muted)', maxWidth: '500px', margin: '0 auto 1.75rem', lineHeight: 1.6}}>
                {paymentOutcome.message}
              </p>

              <div style={{display: 'flex', justifyContent: 'center', gap: '0.85rem', flexWrap: 'wrap'}}>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setPaymentOutcome(null);
                    setTimeLeft(600);
                    setStep(2);
                  }}
                  className="btn btn-primary"
                  style={{padding: '0.9rem 2rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem'}}
                >
                  <ClockIcon size={16} /> Retry Payment
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      if (order && order.id) {
                        await api.delete(`/orders/${order.id}`);
                      }
                    } catch (e) {}
                    setOrder(null);
                    navigate('/');
                  }}
                  className="btn btn-outline"
                  style={{padding: '0.9rem 1.85rem'}}
                >
                  Return to Home
                </button>
              </div>
            </div>
          ) : (
            <div style={{textAlign: 'center', padding: '2.5rem 1rem'}}>
              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '76px',
                height: '76px',
                borderRadius: '50%',
                backgroundColor: '#FEE2E2',
                color: '#991B1B',
                marginBottom: '1.35rem'
              }}>
                <AlertCircleIcon size={40} color="#DC2626" />
              </div>

              <h2 style={{fontSize: '1.9rem', fontWeight: 700, color: '#991B1B', margin: '0 0 0.7rem 0'}}>
                {paymentOutcome.status === 'cancelled'
                  ? 'Oh no! Order Cancelled'
                  : 'Oh no! Payment Failed'}
              </h2>

              <p style={{fontSize: '1rem', color: '#4B5563', maxWidth: '500px', margin: '0 auto 1.25rem', lineHeight: 1.6}}>
                {paymentOutcome.message}
              </p>

              {paymentOutcome.orderNumber && (
                <div style={{fontSize: '0.85rem', color: '#6B7280', marginBottom: '1.75rem'}}>
                  Order Reference: <strong>#{paymentOutcome.orderNumber}</strong>
                </div>
              )}

              <button
                type="button"
                onClick={() => navigate('/orders')}
                className="btn btn-primary"
                style={{padding: '0.9rem 2.2rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem'}}
              >
                <ReceiptIcon size={16} /> My Orders
              </button>
            </div>
          )
        )}

      </div>

      {previewAddon && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setPreviewAddon(null)}
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 4000,
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              width: '420px',
              maxWidth: '100%',
              backgroundColor: 'var(--bg-surface)',
              border: '1px solid var(--border-color)',
              borderRadius: '10px',
              padding: '1.5rem',
              color: 'var(--text-main)',
              boxShadow: '0 20px 44px rgba(0,0,0,0.3)'
            }}
          >
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
              <div>
                <h4 style={{margin: 0, fontFamily: 'var(--font-serif)', fontSize: '1.3rem'}}>{previewAddon.name}</h4>
                <span style={{fontSize: '0.85rem', color: 'var(--gold-text)', fontWeight: 700}}>+ ₹{Number(previewAddon.price || 0)}</span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewAddon(null)}
                style={{background: 'none', border: 'none', fontSize: '1.15rem', cursor: 'pointer', color: 'var(--text-muted)'}}
                aria-label="Close preview"
              >
                ✕
              </button>
            </div>

            <AddonPreviewIllustration
              previewStyle={previewAddon.previewStyle}
              imageUrl={previewAddon.imageUrl}
              name={previewAddon.name}
            />

            {(previewAddon.previewNote || previewAddon.description) && (
              <p style={{fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.5, marginTop: '0.9rem', marginBottom: '1.1rem'}}>
                {previewAddon.previewNote || previewAddon.description}
              </p>
            )}

            <div style={{display: 'flex', gap: '0.65rem'}}>
              <button
                type="button"
                onClick={() => {
                  setAddons((prev) => ({ ...prev, [previewAddon.id]: !prev[previewAddon.id] }));
                  setPreviewAddon(null);
                }}
                className="btn btn-primary"
                style={{flex: 1, padding: '0.65rem 1rem'}}
              >
                {addons[previewAddon.id] ? 'Remove from Order' : `Add (+ ₹${Number(previewAddon.price || 0)})`}
              </button>
              <button
                type="button"
                onClick={() => setPreviewAddon(null)}
                className="btn btn-outline"
                style={{padding: '0.65rem 1rem'}}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Checkout;
