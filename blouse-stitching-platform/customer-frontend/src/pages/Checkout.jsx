import { useState, useContext, useEffect } from 'react';
import { useParams, useNavigate, useLocation, Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { 
  QrCodeIcon, 
  CreditCardIcon, 
  BankIcon, 
  TruckIcon, 
  PackageIcon, 
  CopyIcon, 
  ClockIcon, 
  InfoIcon,
  CheckCircleIcon,
  AlertCircleIcon,
  ReceiptIcon
} from '../components/Icons';
import api from '../services/api';
import { resolveMediaUrl } from '../utils/designImages';

function Checkout() {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const customData = location.state;
  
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
  
  const [measurement, setMeasurement] = useState(() => {
    const pre = customData?.preloadedMeasurements;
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
  });
  const [measurementType, setMeasurementType] = useState(
    () => customData?.preloadedMeasurementType || 'CUSTOM'
  ); // 'CUSTOM' or 'SAMPLE_BLOUSE'
  const [sampleBlouseNotes, setSampleBlouseNotes] = useState(
    () => customData?.preloadedSampleBlouseNotes || ''
  );
  
  useEffect(() => {
    if (user && !customData?.isReorder) {
      api.get('/users/me/measurements')
        .then(res => {
          if (res.data) {
            setMeasurement(prev => ({
              bust: prev.bust !== '' && prev.bust != null ? prev.bust : (res.data.bust ?? ''),
              waist: prev.waist !== '' && prev.waist != null ? prev.waist : (res.data.waist ?? ''),
              shoulder: prev.shoulder !== '' && prev.shoulder != null ? prev.shoulder : (res.data.shoulder ?? ''),
              blouseLength: prev.blouseLength !== '' && prev.blouseLength != null ? prev.blouseLength : (res.data.blouseLength ?? ''),
              sleeveLength: prev.sleeveLength !== '' && prev.sleeveLength != null ? prev.sleeveLength : (res.data.sleeveLength ?? ''),
              armhole: prev.armhole !== '' && prev.armhole != null ? prev.armhole : (res.data.armhole ?? ''),
              frontNeck: prev.frontNeck !== '' && prev.frontNeck != null ? prev.frontNeck : (res.data.frontNeck ?? ''),
              backNeck: prev.backNeck !== '' && prev.backNeck != null ? prev.backNeck : (res.data.backNeck ?? '')
            }));
          }
        })
        .catch(() => {});
    }
  }, [user, customData?.isReorder]);

  const [houseNo, setHouseNo] = useState('');
  const [address, setAddress] = useState('');
  const [pincode, setPincode] = useState('');
  const [pickupAddress, setPickupAddress] = useState('');
  const [differentPickup, setDifferentPickup] = useState(false);
  
  // Doorstep Pickup Preferences
  const [pickupSlot, setPickupSlot] = useState('Morning (10:00 AM - 01:00 PM)');
  const [pickupDay, setPickupDay] = useState('Tomorrow');

  const [instructions, setInstructions] = useState('');
  
  const [paymentMethod, setPaymentMethod] = useState('UPI_QR');
  const [paymentDetails, setPaymentDetails] = useState({ cardNo: '', cardName: '', expiry: '', cvv: '', upiId: '', utr: '', bank: 'State Bank of India' });
  const [upiData, setUpiData] = useState(null);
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
  
  // Customizations
  const [addons, setAddons] = useState({
    tassels: false,
    padded: false,
    premiumLining: false
  });
  
  const ADDON_PRICES = {
    tassels: 150,
    padded: 250,
    premiumLining: 200
  };
  
  // Courier charges are excluded from online stitching order total (billed at actuals with bill copy shared)
  const COURIER_RETURN_CHARGE = 0;
  const COURIER_BOUTIQUE_CHARGE = 0;

  // Real-time calculations (declared at top level)
  const addonsTotal = (addons.tassels ? ADDON_PRICES.tassels : 0) + 
                      (addons.padded ? ADDON_PRICES.padded : 0) + 
                      (addons.premiumLining ? ADDON_PRICES.premiumLining : 0);

  const designPrice = design ? Number(design.price || 0) : 0;
  const finalPayableAmount = designPrice + addonsTotal;
  const advance20Amount = Math.round(finalPayableAmount * 0.20);
  const amountToPayToday = paymentType === 'ADVANCE_20' ? advance20Amount : finalPayableAmount;
  const remainingAmount = finalPayableAmount - amountToPayToday;

  // 1. ENFORCE AUTHENTICATION
  useEffect(() => {
    if (!user) {
      navigate('/login?reason=checkout_auth');
    } else {
      const savedAddr = user.address || '';
      const commaIdx = savedAddr.indexOf(',');
      if (commaIdx > 0 && !houseNo) {
        setHouseNo(savedAddr.slice(0, commaIdx).trim());
        setAddress(savedAddr.slice(commaIdx + 1).trim());
      } else {
        setAddress(savedAddr);
      }
      setPincode(user.pincode || '');
      setPickupAddress(savedAddr);
    }
  }, [user, navigate]);

  useEffect(() => {
    let timer;
    if (step === 2 && timeLeft > 0) {
      timer = setInterval(() => {
        setTimeLeft(prev => prev - 1);
      }, 1000);
    } else if (step === 2 && timeLeft === 0) {
      setError("Payment session expired. Please review your order and select a payment method.");
      setStep(1);
      setTimeLeft(600);
    }
    return () => clearInterval(timer);
  }, [step, timeLeft, navigate]);

  // Separate effect to strictly scroll to top ONLY when 'step' changes!
  useEffect(() => {
    document.documentElement.scrollTo({ top: 0, left: 0, behavior: "instant" });
    document.body.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [step]);

  useEffect(() => {
    if (step === 2 && amountToPayToday > 0) {
      api.get(`/payments/upi-info?amount=${amountToPayToday}&orderNumber=NEW_ORDER`)
        .then(res => setUpiData(res.data))
        .catch(() => {});
    }
  }, [step, amountToPayToday]);

  const handleAddInstructionTag = (tag) => {
    setInstructions(prev => {
      if (!prev) return tag;
      if (prev.includes(tag)) return prev;
      return `${prev}, ${tag}`;
    });
  };

  const buildOrderPayload = () => {
    const formattedDelivery = `${houseNo.trim()}, ${address.trim()} - PIN: ${pincode.trim()}`;
    let finalAddress = formattedDelivery;
    if (courierOption === 'BOUTIQUE' && differentPickup && pickupAddress) {
      finalAddress = `DELIVERY: ${formattedDelivery} | PICKUP: ${pickupAddress.trim()}`;
    }
    let finalInstructions = instructions;
    const selectedAddons = Object.keys(addons).filter(key => addons[key]);
    if (selectedAddons.length > 0) {
      finalInstructions = `ADD-ONS REQUESTED: ${selectedAddons.join(', ')}\n` + finalInstructions;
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
    }

    const parsedDesignId = (id && id !== 'custom' && !isNaN(Number(id))) ? parseInt(id, 10) : null;

    return {
      designId: parsedDesignId,
      customDesignName: id === 'custom' ? design?.name : null,
      customDesignDetails: id === 'custom' ? design?.description : null,
      deliveryAddress: finalAddress,
      specialInstructions: finalInstructions,
      measurementType: measurementType,
      sampleBlouseNotes: sampleBlouseNotes,
      measurement: cleanedMeasurement,
      courierOption: courierOption,
      amount: finalPayableAmount,
      paymentType: paymentType,
      paidAmount: amountToPayToday,
      balanceAmount: remainingAmount
    };
  };

  const createOrderCall = async () => {
    const payload = buildOrderPayload();
    const res = await api.post('/orders', payload);
    setOrder(res.data);
    return res.data;
  };

  const handleCreateOrder = async () => {
    setError('');
    // Basic validations
    if (!measurement) {
      setError("Please provide your measurements or select a standard size.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    
    if (courierOption === 'BOUTIQUE' && differentPickup && !pickupAddress) {
      setError("Please provide a pickup address for your saree fabric collection.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    
    if (!houseNo.trim()) {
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
    
    try {
      await createOrderCall();
      setStep(2);
    } catch (err) {
      console.error(err);
      setError(err.response?.data?.message || err.response?.data?.detail || "Failed to create order. Please try again.");
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  useEffect(() => {
    if (paymentOutcome?.status !== 'success') return;
    const timer = setTimeout(() => {
      navigate('/success', { state: paymentOutcome.successState, replace: true });
    }, 3000);
    return () => clearTimeout(timer);
  }, [paymentOutcome, navigate]);

  const handlePayment = async (success) => {
    if (!success) {
      setLoading(true);
      const pendingOrderNumber = order?.orderNumber || '';
      try {
        if (order && order.id) {
          // Delete unplaced pending order so it does not clutter profile
          await api.delete(`/orders/${order.id}`);
        }
      } catch (err) {
        try {
          if (order && order.id) {
            await api.post(`/payments/dummy?orderId=${order.id}&success=false`);
          }
        } catch (e) {}
      }
      setLoading(false);
      setError('');
      setPaymentOutcome({
        status: 'cancelled',
        orderNumber: pendingOrderNumber,
        message: 'Your payment was cancelled, so this order was not placed.'
      });
      setStep(3);
      return;
    }
    
    setLoading(true);
    setError('');
    try {
      const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, '');
      const randCode = Math.floor(100000 + Math.random() * 900000);
      let prefix = 'UPI';
      if (paymentMethod === 'Card') prefix = 'CARD';
      else if (paymentMethod === 'NetBanking') prefix = 'NB';
      else if (paymentMethod === 'UPI_QR') prefix = 'UPI-QR';

      const txnNumber = `${prefix}-${dateStr}-${randCode}`;

      let currentOrder = order;
      if (!currentOrder || !currentOrder.id) {
        currentOrder = await createOrderCall();
      }

      let finalTxnNumber = txnNumber;
      try {
        const payRes = await api.post(`/payments/dummy?orderId=${currentOrder.id}&success=true&transactionNumber=${txnNumber}&paymentType=${paymentType}&paidAmount=${amountToPayToday}&balanceAmount=${remainingAmount}`);
        if (payRes.data?.paymentReference) {
          finalTxnNumber = payRes.data.paymentReference;
        }
      } catch (postErr) {
        if (postErr.response?.status === 404 || postErr.response?.status === 400) {
          currentOrder = await createOrderCall();
          const payRes = await api.post(`/payments/dummy?orderId=${currentOrder.id}&success=true&transactionNumber=${txnNumber}&paymentType=${paymentType}&paidAmount=${amountToPayToday}&balanceAmount=${remainingAmount}`);
          if (payRes.data?.paymentReference) {
            finalTxnNumber = payRes.data.paymentReference;
          }
        } else {
          throw postErr;
        }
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
          paymentStatus: 'SUCCESS'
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
    } catch (err) {
      console.error("Payment error:", err);
      const detail = err.response?.data?.detail;
      let msg = "";
      if (typeof detail === 'string') {
        msg = detail;
      } else if (Array.isArray(detail)) {
        msg = detail.map(d => d.msg || (typeof d === 'string' ? d : JSON.stringify(d))).join(", ");
      } else if (err.response?.data?.message) {
        msg = err.response.data.message;
      } else if (typeof err.response?.data === 'string') {
        msg = err.response.data;
      } else {
        msg = err.message || "Something went wrong while processing your payment.";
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
      <h2 className="section-title" style={{marginBottom: '2rem'}}>Complete Your Order</h2>
      
      {customData?.isReorder && (
        <div style={{
          backgroundColor: '#FAF6ED',
          border: '1px solid #E5D4A1',
          color: '#785A12',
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
                  background: measurementType === 'CUSTOM' ? '#FDF4F6' : '#fff',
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
                  background: measurementType === 'SAMPLE_BLOUSE' ? '#FFFBEB' : '#fff',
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
                    <strong style={{fontSize: '1rem', color: measurementType === 'SAMPLE_BLOUSE' ? '#B45309' : 'var(--text-main)'}}>
                      2. Send Sample Blouse for Fit
                    </strong>
                    <span style={{fontSize: '0.7rem', background: '#F59E0B', color: '#fff', padding: '1px 6px', borderRadius: '4px', fontWeight: 700}}>
                      RECOMMENDED
                    </span>
                  </div>
                  <p style={{fontSize: '0.82rem', color: '#78350F', margin: '0.3rem 0 0 0', lineHeight: 1.4}}>
                    Pack your best-fitting blouse with your saree fabric. Our master tailor will clone your exact fit!
                  </p>
                </div>
              </label>
            </div>

            {/* When Sample Blouse is chosen: Show Assurance Card & Optional notes */}
            {measurementType === 'SAMPLE_BLOUSE' ? (
              <div style={{
                background: '#FFFDF5',
                border: '1.5px solid #FCD34D',
                borderRadius: '10px',
                padding: '1.5rem',
                marginBottom: '1.5rem'
              }}>
                <div style={{display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.75rem', color: '#B45309'}}>
                  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect x="2" y="7" width="20" height="14" rx="2" ry="2"></rect>
                    <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"></path>
                  </svg>
                  <strong style={{fontSize: '1rem'}}>Sample Blouse Fit Guarantee:</strong>
                </div>

                <ul style={{fontSize: '0.88rem', color: '#78350F', margin: '0 0 1.25rem 1.25rem', lineHeight: 1.6, padding: 0}}>
                  <li>Pack one well-fitting old blouse together with your saree cloth.</li>
                  <li>Our tailor will match the exact chest, shoulder, sleeve, and waist fit.</li>
                  <li>We will also save your exact sizes to your account for next time!</li>
                  <li><strong>Safe return:</strong> Your old sample blouse will be sent back safely in your delivery parcel.</li>
                </ul>

                <div className="form-group" style={{marginBottom: '0'}}>
                  <label htmlFor="checkout-sample-blouse-notes" className="form-label" style={{color: '#92400E', fontSize: '0.88rem'}}>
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
                    style={{borderColor: '#FCD34D', background: '#FFFFFF'}}
                  />
                </div>
              </div>
            ) : (
              /* When Custom Measurements are chosen: 8 input fields */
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
              <div style={{padding: '1.25rem', background: '#F5F3FF', border: '1px solid #DDD6FE', borderRadius: '8px', marginBottom: '1.5rem'}}>
                <h5 style={{color: '#6D28D9', margin: '0 0 0.75rem 0', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.4rem'}}>
                  <TruckIcon size={18} color="#6D28D9" /> Choose Pickup Date &amp; Time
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
            
            <div style={{marginTop: '1.25rem', display: 'grid', gap: '1rem'}}>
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
                    PINCODE <span style={{color: 'red'}}>*</span>
                  </label>
                  <input
                    id="checkout-pincode"
                    name="pincode"
                    type="text"
                    autoComplete="postal-code"
                    className="form-control"
                    maxLength={6}
                    value={pincode}
                    onChange={e => setPincode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    required
                    placeholder="530016"
                  />
                </div>
              </div>
            </div>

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

            {/* Customizations */}
            <h4 style={{fontFamily: 'var(--font-sans)', fontSize: '1.2rem', color: 'var(--primary-color)', marginTop: '2.5rem', marginBottom: '1rem'}}>Premium Customizations (Optional)</h4>
            <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '1rem', marginBottom: '2rem'}}>
              <label htmlFor="addon-tassels" style={{display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', padding: '1rem', border: '1px solid var(--border-color)', borderRadius: '6px', backgroundColor: addons.tassels ? 'var(--bg-surface-elevated)' : 'transparent'}}>
                <input id="addon-tassels" name="addonTassels" type="checkbox" checked={addons.tassels} onChange={e => setAddons({...addons, tassels: e.target.checked})} />
                <div>
                  <div style={{fontWeight: 'bold'}}>Designer Tassels</div>
                  <div style={{fontSize: '0.85rem', color: 'var(--text-muted)'}}>+ ₹{ADDON_PRICES.tassels}</div>
                </div>
              </label>
              <label htmlFor="addon-padded" style={{display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', padding: '1rem', border: '1px solid var(--border-color)', borderRadius: '6px', backgroundColor: addons.padded ? 'var(--bg-surface-elevated)' : 'transparent'}}>
                <input id="addon-padded" name="addonPadded" type="checkbox" checked={addons.padded} onChange={e => setAddons({...addons, padded: e.target.checked})} />
                <div>
                  <div style={{fontWeight: 'bold'}}>Padded Cups</div>
                  <div style={{fontSize: '0.85rem', color: 'var(--text-muted)'}}>+ ₹{ADDON_PRICES.padded}</div>
                </div>
              </label>
              <label htmlFor="addon-premiumLining" style={{display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', padding: '1rem', border: '1px solid var(--border-color)', borderRadius: '6px', backgroundColor: addons.premiumLining ? 'var(--bg-surface-elevated)' : 'transparent'}}>
                <input id="addon-premiumLining" name="addonPremiumLining" type="checkbox" checked={addons.premiumLining} onChange={e => setAddons({...addons, premiumLining: e.target.checked})} />
                <div>
                  <div style={{fontWeight: 'bold'}}>Premium Silk Lining</div>
                  <div style={{fontSize: '0.85rem', color: 'var(--text-muted)'}}>+ ₹{ADDON_PRICES.premiumLining}</div>
                </div>
              </label>
            </div>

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
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', paddingBottom: '1rem', borderBottom: '1px solid #EAEAEA', flexWrap: 'wrap', gap: '0.75rem'}}>
              <button
                type="button"
                onClick={() => setStep(1)}
                style={{background: 'none', border: 'none', color: '#111111', fontSize: '0.82rem', fontWeight: 600, letterSpacing: '0.08em', textTransform: 'uppercase', cursor: 'pointer', padding: 0}}
              >
                ← Back to Details
              </button>
              <h3 style={{fontFamily: 'var(--font-serif)', fontSize: '1.75rem', margin: 0, fontWeight: 600, color: '#111111'}}>
                Complete Payment
              </h3>
              <div style={{fontSize: '0.82rem', fontWeight: 600, color: '#666666', display: 'flex', alignItems: 'center', gap: '0.35rem'}}>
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
                      border: paymentType === 'ADVANCE_20' ? '1.5px solid #111111' : '1px solid #E5E5E5',
                      backgroundColor: paymentType === 'ADVANCE_20' ? '#FAF8F3' : '#FFFFFF',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{fontSize: '0.7rem', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 700, color: '#C59B27'}}>
                      20% Advance
                    </div>
                    <div style={{fontFamily: 'var(--font-serif)', fontSize: '1.45rem', fontWeight: 700, color: '#111111', marginTop: '0.15rem'}}>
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
                      border: paymentType === 'FULL' ? '1.5px solid #111111' : '1px solid #E5E5E5',
                      backgroundColor: paymentType === 'FULL' ? '#FAF8F3' : '#FFFFFF',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{fontSize: '0.7rem', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 700, color: '#666666'}}>
                      Full Payment
                    </div>
                    <div style={{fontFamily: 'var(--font-serif)', fontSize: '1.45rem', fontWeight: 700, color: '#111111', marginTop: '0.15rem'}}>
                      ₹{finalPayableAmount}
                    </div>
                  </button>
                </div>

                {/* Minimal Method Tab Strip */}
                <div style={{display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', borderBottom: '1px solid #E5E5E5', marginBottom: '1.5rem'}}>
                  {[
                    { id: 'UPI_QR', label: 'UPI QR', icon: <QrCodeIcon size={15} /> },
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
                          borderBottom: active ? '2px solid #111111' : '2px solid transparent',
                          background: 'transparent',
                          color: active ? '#111111' : '#777777',
                          fontWeight: active ? 700 : 500,
                          fontSize: '0.82rem',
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

                {/* Active Method Body */}
                <div style={{backgroundColor: '#FFFFFF', border: '1px solid #E5E5E5', padding: '1.5rem'}}>
                  {paymentMethod === 'UPI_QR' ? (() => {
                    const displayVpa = (upiData?.vpa || 'ammajifashions@upi').trim();
                    const displayPayee = (upiData?.payeeName || 'Ammaji Fashions').trim();
                    const safePayee = displayPayee.replace(/[^a-zA-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
                    const safeNote = `Order-${order?.orderNumber || 'NEW_ORDER'}`;
                    const upiUri = upiData?.upiString || `upi://pay?pa=${displayVpa}&pn=${encodeURIComponent(safePayee)}&am=${amountToPayToday.toFixed(2)}&cu=INR&tn=${encodeURIComponent(safeNote)}`;
                    const qrImageSrc = upiData?.qrCodeDataUrl || `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiUri)}`;

                    return (
                      <div style={{textAlign: 'center'}}>
                        <div style={{display: 'inline-block', padding: '10px', border: '1px solid #EAEAEA', background: '#FFFFFF', marginBottom: '1rem'}}>
                          <img src={qrImageSrc} alt="UPI QR Code" style={{width: '190px', height: '190px', display: 'block'}} />
                        </div>
                        <div style={{fontSize: '0.88rem', color: '#444444', marginBottom: '0.75rem', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.5rem', flexWrap: 'wrap'}}>
                          <span style={{fontFamily: 'monospace', fontWeight: 600, background: '#F7F7F7', padding: '4px 10px', border: '1px solid #E5E5E5'}}>
                            {displayVpa}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(displayVpa, 'UPI ID')}
                            style={{border: '1px solid #111111', background: '#FFFFFF', padding: '4px 10px', fontSize: '0.76rem', fontWeight: 600, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px'}}
                          >
                            {copiedText === 'UPI ID' ? '✓ Copied' : <><CopyIcon size={12} /> Copy UPI</>}
                          </button>
                        </div>
                        <a href={upiUri} className="btn btn-outline" style={{fontSize: '0.78rem', padding: '0.55rem 1.25rem'}}>
                          Open UPI App
                        </a>
                      </div>
                    );
                  })() : paymentMethod === 'Card' ? (
                    <div style={{display: 'grid', gap: '1rem'}}>
                      <div>
                        <label htmlFor="checkout-card-no" className="form-label">Card Number <span style={{color: 'red'}}>*</span></label>
                        <input
                          id="checkout-card-no"
                          name="cardNo"
                          autoComplete="cc-number"
                          type="text"
                          className="form-control"
                          placeholder="1234 5678 9012 3456"
                          maxLength={19}
                          value={paymentDetails.cardNo}
                          onChange={(e) => {
                            const raw = e.target.value.replace(/\D/g, '').slice(0, 16);
                            const formatted = raw.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
                            setPaymentDetails({...paymentDetails, cardNo: formatted});
                          }}
                        />
                      </div>
                      <div>
                        <label htmlFor="checkout-card-name" className="form-label">Cardholder Name</label>
                        <input
                          id="checkout-card-name"
                          name="cardName"
                          autoComplete="cc-name"
                          type="text"
                          className="form-control"
                          placeholder="Name on card"
                          value={paymentDetails.cardName}
                          onChange={(e) => setPaymentDetails({...paymentDetails, cardName: e.target.value})}
                        />
                      </div>
                      <div style={{display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem'}}>
                        <div>
                          <label htmlFor="checkout-card-expiry" className="form-label">Expiry (MM/YY) <span style={{color: 'red'}}>*</span></label>
                          <input
                            id="checkout-card-expiry"
                            name="cardExpiry"
                            autoComplete="cc-exp"
                            type="text"
                            className="form-control"
                            placeholder="MM/YY"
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
                          <label htmlFor="checkout-card-cvv" className="form-label">CVV <span style={{color: 'red'}}>*</span></label>
                          <input
                            id="checkout-card-cvv"
                            name="cardCvv"
                            autoComplete="cc-csc"
                            type="password"
                            className="form-control"
                            placeholder="•••"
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
                      <label htmlFor="checkout-bank" className="form-label">Select Bank</label>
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
                        <option value="Kotak Mahindra Bank">Kotak Mahindra Bank</option>
                        <option value="Federal Bank">Federal Bank</option>
                        <option value="Punjab National Bank">Punjab National Bank</option>
                        <option value="Bank of Baroda">Bank of Baroda</option>
                      </select>
                      <p style={{fontSize: '0.82rem', color: '#666666', marginTop: '0.75rem', marginBottom: 0}}>
                        You will authorize payment safely on your selected bank portal.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Compact Order Summary & Single Primary Pay CTA */}
              <div style={{backgroundColor: '#F7F7F7', border: '1px solid #E5E5E5', padding: '1.5rem'}}>
                <div style={{fontSize: '0.7rem', letterSpacing: '0.16em', textTransform: 'uppercase', color: '#C59B27', fontWeight: 700, marginBottom: '0.3rem'}}>
                  ORDER SUMMARY
                </div>
                <h4 style={{fontFamily: 'var(--font-serif)', fontSize: '1.35rem', margin: '0 0 1rem 0', paddingBottom: '0.85rem', borderBottom: '1px solid #E5E5E5'}}>
                  {design?.name || 'Custom Blouse Stitching'}
                </h4>

                <div style={{display: 'grid', gap: '0.6rem', fontSize: '0.88rem', color: '#555555', marginBottom: '1rem'}}>
                  <div style={{display: 'flex', justifyContent: 'space-between'}}>
                    <span>Stitching Base</span>
                    <span>₹{designPrice}</span>
                  </div>
                  {addonsTotal > 0 && (
                    <div style={{display: 'flex', justifyContent: 'space-between'}}>
                      <span>Add-ons</span>
                      <span>₹{addonsTotal}</span>
                    </div>
                  )}
                  <div style={{display: 'flex', justifyContent: 'space-between'}}>
                    <span>Remaining Balance</span>
                    <span>₹{remainingAmount}</span>
                  </div>
                </div>

                <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', padding: '0.9rem 0', borderTop: '1px solid #DCDCDC', borderBottom: '1px solid #DCDCDC', marginBottom: '1.25rem'}}>
                  <span style={{fontWeight: 700, fontSize: '0.9rem', textTransform: 'uppercase', letterSpacing: '0.06em'}}>
                    Due Today
                  </span>
                  <span style={{fontFamily: 'var(--font-serif)', fontSize: '1.75rem', fontWeight: 700, color: '#111111'}}>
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
                  {loading ? 'Processing...' : `Pay ₹${amountToPayToday} Now`}
                </button>

                <button
                  type="button"
                  onClick={() => handlePayment(false)}
                  style={{width: '100%', background: 'transparent', border: 'none', color: '#777777', fontSize: '0.78rem', textDecoration: 'underline', cursor: 'pointer', padding: '0.35rem'}}
                  disabled={loading}
                >
                  Cancel Order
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

              <h2 style={{fontFamily: 'var(--font-serif)', fontSize: '2.1rem', color: '#065F46', margin: '0 0 0.75rem 0'}}>
                Payment Confirmed &amp; Order Placed!
              </h2>

              <p style={{fontSize: '1.05rem', color: '#1F2937', maxWidth: '520px', margin: '0 auto 1.5rem', lineHeight: 1.6}}>
                {paymentOutcome.isAdvance
                  ? `Thank you! 20% advance booking payment of ₹${paymentOutcome.paidAmount} received. Order #${paymentOutcome.orderNumber} is confirmed.`
                  : `Thank you! Full payment of ₹${paymentOutcome.paidAmount} received. Order #${paymentOutcome.orderNumber} is confirmed.`}
              </p>

              <div style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.55rem 1rem',
                backgroundColor: '#FAF6ED',
                border: '1px solid #E5D4A1',
                color: '#785A12',
                fontSize: '0.85rem',
                fontWeight: 500,
                marginBottom: '1.5rem'
              }}>
                <ClockIcon size={15} color="#785A12" />
                <span>Redirecting you to your invoice in a few seconds...</span>
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => navigate('/success', { state: paymentOutcome.successState, replace: true })}
                  className="btn btn-primary"
                  style={{padding: '0.85rem 2rem', display: 'inline-flex', alignItems: 'center', gap: '0.45rem'}}
                >
                  <ReceiptIcon size={16} /> View Invoice Now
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

              <h2 style={{fontFamily: 'var(--font-serif)', fontSize: '2.05rem', color: '#991B1B', margin: '0 0 0.7rem 0'}}>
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
    </div>
  );
}

export default Checkout;
