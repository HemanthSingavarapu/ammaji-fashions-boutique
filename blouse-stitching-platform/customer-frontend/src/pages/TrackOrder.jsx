import { useState, useEffect, useCallback } from 'react';
import { useLocation, Link, useNavigate } from 'react-router-dom';
import { 
  ArrowLeftIcon,
  SearchIcon, 
  CopyIcon, 
  RefreshIcon, 
  WhatsAppIcon, 
  AlertCircleIcon, 
  InfoIcon 
} from '../components/Icons';
import api from '../services/api';
import { useToast } from '../context/ToastContext';
import { useStorefrontSync } from '../utils/realtime';
import { formatISTDateTime, formatISTDate } from '../utils/dateTime';
import {
  canPayRemainingBalance,
  getAlterationEligibility,
  getOrderPaidAndBalance
} from '../utils/orderActions';
import { PayBalanceModal, AlterationRequestModal } from '../components/OrderActionModals';

function TrackOrder() {
  const location = useLocation();
  const navigate = useNavigate();
  const searchParams = new URLSearchParams(location.search);
  const initialOrderId = location.state?.orderNumber || searchParams.get('orderId') || searchParams.get('orderNumber') || '';
  const [orderId, setOrderId] = useState(initialOrderId);
  const [trackingData, setTrackingData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showStatusHistory, setShowStatusHistory] = useState(false);
  const [showBalanceModal, setShowBalanceModal] = useState(false);
  const [showAlterationModal, setShowAlterationModal] = useState(false);
  const { showToast } = useToast();

  const fetchTracking = async (idToTrack) => {
    const cleanId = (idToTrack || orderId || '').trim();
    if (!cleanId) return;

    setLoading(true);
    setError('');
    try {
      const res = await api.get(`/orders/track/${cleanId}`);
      setTrackingData(res.data);
    } catch (err) {
      setError('Order not found. Please verify your Order ID (e.g. BL202609060001).');
      setTrackingData(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const target = location.state?.orderNumber || new URLSearchParams(location.search).get('orderId') || new URLSearchParams(location.search).get('orderNumber');
    if (target) {
      setOrderId(target);
      fetchTracking(target);
    }
  }, [location]);

  const silentRefreshTracking = useCallback(() => {
    const cleanId = (trackingData?.orderNumber || orderId || '').trim();
    if (!cleanId) return;
    api.get(`/orders/track/${cleanId}`)
      .then(res => setTrackingData(res.data))
      .catch(() => {});
  }, [trackingData?.orderNumber, orderId]);

  useStorefrontSync(['orders'], silentRefreshTracking);

  const handleTrack = async (e) => {
    if (e && e.preventDefault) e.preventDefault();
    fetchTracking(orderId);
  };

  const handleCopyOrderId = () => {
    if (!trackingData?.orderNumber) return;
    navigator.clipboard?.writeText(trackingData.orderNumber).catch(() => {});
    setCopied(true);
    showToast(`Copied Order ID #${trackingData.orderNumber}`, 'success');
    setTimeout(() => setCopied(false), 2500);
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    return formatISTDateTime(dateString);
  };

  const formatEstimatedDelivery = (createdAt) => {
    if (!createdAt) return '4-6 business days';
    return formatISTDate(createdAt, 5);
  };

  // Full detailed stages in sequence
  let steps = [
    { key: 'PAYMENT_CONFIRMED', label: 'Order Confirmed & Payment Checked', desc: 'Your order details are saved' },
    { key: 'MATERIAL_RECEIVED', label: 'Cloth Received at Shop', desc: 'Saree cloth checked & measured' },
    { key: 'DESIGNING_IN_PROGRESS', label: 'Cutting Cloth & Neck Design', desc: 'Cut carefully to your size' },
    { key: 'STITCHING_IN_PROGRESS', label: 'Stitching & Maggam Hand Work', desc: 'Tailors stitching your blouse' },
    { key: 'QUALITY_CHECK', label: 'Final Fit & Finish Check', desc: 'Side margin, lining & stitching checked' },
    { key: 'READY_FOR_DELIVERY', label: 'Packed & Ready to Send', desc: 'Packed safely for delivery' },
    { key: 'SHIPPED', label: 'On the Way to You', desc: 'Out for courier delivery' },
    { key: 'DELIVERED', label: 'Delivered to Your Home', desc: 'Handed over to customer' }
  ];

  const STATUS_RANKS = {
    'ORDER_PLACED': 0,
    'PAYMENT_CONFIRMED': 0,
    'MATERIAL_AWAITING': 0.5,
    'MATERIAL_RECEIVED': 1,
    'DESIGNING_IN_PROGRESS': 2,
    'STITCHING_IN_PROGRESS': 3,
    'QUALITY_CHECK': 4,
    'READY_FOR_DELIVERY': 5,
    'SHIPPED': 6,
    'OUT_FOR_DELIVERY': 6,
    'DELIVERED': 7
  };

  if (trackingData && trackingData.orderStatus === 'CANCELLED') {
    steps = [
      { key: 'CANCELLED', label: 'Payment Cancelled / Order Void', desc: 'This order was cancelled by user' }
    ];
  }

  const getStepData = (stepKey) => {
    if (!trackingData || !trackingData.statusHistory) return null;
    if (stepKey === 'PAYMENT_CONFIRMED') {
      return (
        trackingData.statusHistory.find(h => h.status === 'PAYMENT_CONFIRMED') ||
        trackingData.statusHistory.find(h => h.status === 'ORDER_PLACED')
      );
    }
    if (stepKey === 'SHIPPED') {
      return (
        trackingData.statusHistory.find(h => h.status === 'OUT_FOR_DELIVERY') ||
        trackingData.statusHistory.find(h => h.status === 'SHIPPED')
      );
    }
    return trackingData.statusHistory.find(h => h.status === stepKey);
  };

  const getStatusDisplay = (statusEnum) => {
    if (!statusEnum) return '';
    return statusEnum.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  return (
    <div className="container section" style={{maxWidth: '850px'}}>
      <div style={{marginBottom: '1rem'}}>
        <button 
          type="button"
          onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))} 
          className="btn btn-outline" 
          style={{padding: '0.45rem 1rem', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer'}}
        >
          <ArrowLeftIcon size={16} /> Back
        </button>
      </div>
      <h2 className="section-title">Track Stitching <span>Progress</span></h2>
      <p style={{textAlign: 'center', color: 'var(--text-muted)', marginTop: '-1.5rem', marginBottom: '2.5rem'}}>
        Enter your order reference code to watch your bespoke blouse journey through our atelier.
      </p>
      
      {/* Search Order Card */}
      <div className="card" style={{padding: '2rem', marginBottom: '2.5rem'}}>
        <form onSubmit={handleTrack} style={{display: 'flex', gap: '1rem', flexWrap: 'wrap'}}>
          <input 
            id="track-order-id"
            name="orderId"
            aria-label="Order Reference ID"
            type="text" 
            className="form-control" 
            placeholder="Enter Order ID (e.g. BL202609060001)" 
            value={orderId}
            onChange={e => setOrderId(e.target.value)}
            required
            style={{flex: 1, minWidth: '240px'}}
          />
          <button type="submit" className="btn btn-primary" style={{padding: '0.8rem 2rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem'}} disabled={loading}>
            {loading ? 'Locating...' : <><SearchIcon size={16} /> Track Order</>}
          </button>
        </form>
        {error && <p style={{color: 'var(--error-color)', marginTop: '1rem', fontWeight: 500}}>{error}</p>}
      </div>

      {trackingData && (
        <div className="card" style={{padding: '2.25rem', margin: '0 auto', position: 'relative'}}>
          
          {/* Header Banner */}
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-color)', paddingBottom: '1.5rem', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem'}}>
            <div>
              <div style={{display: 'flex', alignItems: 'center', gap: '0.75rem'}}>
                <h3 style={{fontSize: '1.8rem', margin: 0, fontFamily: 'var(--font-serif)'}}>
                  Order <span style={{color: 'var(--primary-color)'}}>{trackingData.orderNumber}</span>
                </h3>
                <button 
                  onClick={handleCopyOrderId}
                  style={{background: 'none', border: '1px solid var(--border-color)', borderRadius: '4px', padding: '0.2rem 0.5rem', cursor: 'pointer', fontSize: '0.75rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: '3px'}}
                >
                  {copied ? '✓ Copied' : <><CopyIcon size={12} /> Copy</>}
                </button>
              </div>
              <p style={{color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.4rem', margin: 0, lineHeight: 1.5}}>
                <span>Placed on: <strong style={{color: 'var(--text-main)'}}>{formatDate(trackingData.createdAt)}</strong></span>
                {trackingData.statusHistory && trackingData.statusHistory[0]?.createdAt && (
                  <span style={{marginLeft: '0.85rem'}}>• Last Updated: <strong style={{color: 'var(--text-main)'}}>{formatDate(trackingData.statusHistory[0].createdAt)}</strong></span>
                )}
                {trackingData.transactionNumber && (
                  <span style={{marginLeft: '0.85rem'}}>• Txn: <code style={{color: 'var(--primary-color)'}}>{trackingData.transactionNumber}</code></span>
                )}
              </p>
            </div>

            <div style={{textAlign: 'right'}}>
              <div style={{fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '1px'}}>Current Stage</div>
              <div style={{color: trackingData.orderStatus === 'CANCELLED' ? '#DC2626' : 'var(--primary-color)', fontWeight: 700, fontSize: '1.25rem', marginTop: '0.2rem'}}>
                {getStatusDisplay(trackingData.orderStatus)}
              </div>
            </div>
          </div>

          {/* Quick Info Grid */}
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: '1rem', background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', padding: '1.25rem', borderRadius: '10px', marginBottom: '2.5rem'}}>
            <div>
              <span style={{fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase'}}>Design Style</span>
              <div style={{fontWeight: 600, fontSize: '1rem', marginTop: '0.2rem'}}>
                {trackingData.design?.name || trackingData.customDesignName || 'Custom Bespoke Blouse'}
              </div>
            </div>
            <div>
              <span style={{fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase'}}>Payment Status</span>
              <div style={{fontWeight: 600, fontSize: '1rem', marginTop: '0.2rem'}}>
                ₹{trackingData.paidAmount != null ? trackingData.paidAmount : (trackingData.paymentType === 'ADVANCE_20' ? Math.round(trackingData.amount * 0.20) : trackingData.amount)} ({trackingData.paymentType === 'ADVANCE_20' ? '20% Advance' : 'Full Payment'})
              </div>
            </div>
            <div>
              <span style={{fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase'}}>Estimated Ready Date</span>
              <div style={{fontWeight: 600, fontSize: '1rem', color: 'var(--success-color)', marginTop: '0.2rem'}}>
                {formatEstimatedDelivery(trackingData.createdAt)}
              </div>
            </div>
            <div>
              <span style={{fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase'}}>Fitting Method</span>
              <div style={{fontWeight: 600, fontSize: '0.95rem', marginTop: '0.2rem', color: (trackingData.measurementType === 'SAMPLE_BLOUSE' || trackingData.specialInstructions?.includes('SAMPLE BLOUSE')) ? 'var(--gold-text)' : 'var(--text-main)'}}>
                {(trackingData.measurementType === 'SAMPLE_BLOUSE' || trackingData.specialInstructions?.includes('SAMPLE BLOUSE')) ? '📦 Sample Blouse (Customer Sent)' : '📏 Custom Tape Measurements'}
              </div>
            </div>
            <div>
              <span style={{fontSize: '0.8rem', color: 'var(--text-muted)', textTransform: 'uppercase'}}>Assigned Atelier</span>
              <div style={{fontWeight: 600, fontSize: '1rem', marginTop: '0.2rem'}}>
                Master Tailor Unit #2
              </div>
            </div>
          </div>

          {/* Remaining Balance Payment & Free Alteration Actions */}
          {(() => {
            const { balanceAmt } = getOrderPaidAndBalance(trackingData);
            const showPayBal = canPayRemainingBalance(trackingData);
            const altElig = getAlterationEligibility(trackingData);
            const hasBanner =
              showPayBal ||
              altElig.eligible ||
              trackingData.balancePaymentStatus === 'UNDER_REVIEW' ||
              trackingData.balancePaymentStatus === 'REJECTED' ||
              Boolean(trackingData.alterationStatus);
            if (!hasBanner) return null;
            return (
              <div style={{
                marginBottom: '2rem',
                padding: '1.1rem 1.25rem',
                borderRadius: '10px',
                border: '1px solid var(--border-color)',
                backgroundColor: 'var(--bg-surface-elevated)',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem'
              }}>
                {(showPayBal || altElig.eligible) && (
                  <div style={{display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center'}}>
                    {showPayBal && (
                      <button
                        type="button"
                        onClick={() => setShowBalanceModal(true)}
                        className="btn btn-primary"
                        style={{backgroundColor: '#15803D', borderColor: '#15803D', color: '#FFFFFF', padding: '0.6rem 1.2rem', fontSize: '0.86rem'}}
                      >
                        Pay Remaining Balance (₹{balanceAmt})
                      </button>
                    )}
                    {altElig.eligible && (
                      <button
                        type="button"
                        onClick={() => setShowAlterationModal(true)}
                        className="btn btn-outline"
                        style={{borderColor: '#0284C7', color: '#0369A1', padding: '0.6rem 1.2rem', fontSize: '0.86rem', fontWeight: 600}}
                      >
                        Request Free Alteration ({altElig.daysLeft}d left)
                      </button>
                    )}
                  </div>
                )}

                {trackingData.balancePaymentStatus === 'UNDER_REVIEW' && (
                  <div style={{fontSize: '0.84rem', color: '#92400E', backgroundColor: '#FFFBEB', border: '1px solid #FDE68A', padding: '0.6rem 0.85rem', borderRadius: '6px'}}>
                    Balance UTR <strong style={{fontFamily: 'monospace'}}>{trackingData.balanceTransactionNumber}</strong> submitted — awaiting studio verification.
                  </div>
                )}
                {trackingData.balancePaymentStatus === 'REJECTED' && (
                  <div style={{fontSize: '0.84rem', color: '#991B1B', backgroundColor: '#FEF2F2', border: '1px solid #FECACA', padding: '0.6rem 0.85rem', borderRadius: '6px'}}>
                    Previous balance UTR was rejected. Please submit your correct UTR via <strong>Pay Remaining Balance</strong>.
                  </div>
                )}
                {trackingData.alterationStatus && (
                  <div style={{fontSize: '0.84rem', color: trackingData.alterationStatus === 'COMPLETED' ? '#166534' : '#1E40AF', backgroundColor: trackingData.alterationStatus === 'COMPLETED' ? '#F0FDF4' : '#EFF6FF', border: `1px solid ${trackingData.alterationStatus === 'COMPLETED' ? '#BBF7D0' : '#BFDBFE'}`, padding: '0.6rem 0.85rem', borderRadius: '6px'}}>
                    <strong>Free Alteration Ticket ({trackingData.alterationStatus.replace(/_/g, ' ')}):</strong>{' '}
                    {trackingData.alterationIssue}
                    {trackingData.alterationNote ? ` — ${trackingData.alterationNote}` : ''}
                  </div>
                )}
              </div>
            );
          })()}
          
          {/* Cancellation Notice */}
          {trackingData.orderStatus === 'CANCELLED' && (
            trackingData.paymentStatus === 'SUCCESS' ? (
              <div style={{
                marginBottom: '2rem',
                padding: '1.25rem',
                backgroundColor: '#FFFBEB',
                border: '1px solid #FDE68A',
                borderRadius: '8px'
              }}>
                <div style={{display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '0.5rem'}}>
                  <strong style={{color: '#92400E', fontSize: '0.95rem', display: 'flex', alignItems: 'center', gap: '0.35rem'}}>
                    <RefreshIcon size={16} color="#92400E" /> Refund Status: {trackingData.refundStatus === 'REFUND_COMPLETED' ? 'Refund Completed' : 'Refund Processing (Expected within 2 days)'}
                  </strong>
                  <span style={{fontSize: '0.8rem', background: '#FEF3C7', color: '#B45309', padding: '0.2rem 0.6rem', borderRadius: '12px', fontWeight: 600}}>
                    Refund: ₹{trackingData.paidAmount != null ? trackingData.paidAmount : (trackingData.paymentType === 'ADVANCE_20' ? Math.round(trackingData.amount * 0.20) : trackingData.amount)}
                  </span>
                </div>
                <p style={{color: '#78350F', fontSize: '0.85rem', margin: '0 0 0.75rem 0'}}>
                  We observe that this order was cancelled. Your refund will be credited back to your original payment source within 2 business days.
                </p>
                <a 
                  href={`https://wa.me/918341085629?text=Hello%20Ammaji%20Fashions,%20I%20would%20like%20to%20check%20the%20refund%20status%20for%20cancelled%20order%20%23${trackingData.orderNumber}%20(Txn%20Ref:%20${trackingData.transactionNumber || 'N/A'})`}
                  target="_blank"
                  rel="noreferrer"
                  style={{color: '#15803D', fontWeight: 600, fontSize: '0.85rem', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}
                >
                  <WhatsAppIcon size={14} /> Inquire Refund Status on WhatsApp →
                </a>
              </div>
            ) : (
              <div style={{
                marginBottom: '2rem',
                padding: '1rem 1.25rem',
                backgroundColor: 'var(--bg-surface-elevated)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px'
              }}>
                <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem'}}>
                  <AlertCircleIcon size={16} color="var(--text-muted)" />
                  <strong style={{color: 'var(--text-main)', fontSize: '0.9rem'}}>Payment Cancelled</strong>
                </div>
                <p style={{color: 'var(--text-muted)', fontSize: '0.85rem', margin: 0, display: 'flex', alignItems: 'center', gap: '0.35rem'}}>
                  <InfoIcon size={14} color="var(--text-muted)" /> <span><strong>Note:</strong> Payment was not completed. If any amount was deducted, it will return in 3 days.</span>
                </p>
              </div>
            )
          )}

          {/* Animated Stepper Styles */}
          <style>{`
            @keyframes pulseGlowRing {
              0% {
                box-shadow: 0 0 0 0 rgba(217, 119, 6, 0.85);
              }
              70% {
                box-shadow: 0 0 0 14px rgba(217, 119, 6, 0);
              }
              100% {
                box-shadow: 0 0 0 0 rgba(217, 119, 6, 0);
              }
            }
            @keyframes lineShimmerFlow {
              0% { transform: translateY(-100%); }
              100% { transform: translateY(100%); }
            }
            @keyframes activeTagPulse {
              0%, 100% { opacity: 1; transform: scale(1); }
              50% { opacity: 0.85; transform: scale(0.97); }
            }
          `}</style>

          {/* Timeline */}
          <div style={{position: 'relative', paddingLeft: '3rem', marginLeft: '0.75rem'}}>
            
            {steps.map((step, index) => {
              const historyItem = getStepData(step.key);
              const isLast = index === steps.length - 1;
              const currentStatus = trackingData?.orderStatus || 'ORDER_PLACED';
              const currentRank = STATUS_RANKS[currentStatus] !== undefined ? STATUS_RANKS[currentStatus] : 0;
              const isCancelled = currentStatus === 'CANCELLED' || step.key === 'CANCELLED';

              // Cumulative completion logic:
              // When admin fast-forwards status (e.g. directly to Out for Delivery / Shipped or Delivered),
              // all previous chronological stages are marked as completed with gold checkmarks.
              const isCompleted = isCancelled ? false : (
                currentStatus === 'DELIVERED' ||
                index < currentRank ||
                !!historyItem
              );

              // Active tailoring stage with pulse ring
              const isActive = !isCancelled && currentStatus !== 'DELIVERED' && (
                index === Math.floor(currentRank)
              );

              // Connector line status to the next stage
              const isLineCompleted = !isCancelled && (
                currentStatus === 'DELIVERED' ||
                index < currentRank
              );
              const isLineToActive = !isCancelled && !isLineCompleted && (index === Math.floor(currentRank) - 1);

              return (
                <div key={step.key} style={{position: 'relative', marginBottom: isLast ? '0' : '2.25rem'}}>
                  
                  {/* Vertical Progress Connector Line */}
                  {!isLast && (
                    <div style={{
                      position: 'absolute',
                      left: '-33px',
                      top: '32px',
                      bottom: '-18px',
                      width: '3px',
                      background: isLineCompleted
                        ? 'linear-gradient(180deg, #10B981, #059669)'
                        : isLineToActive
                          ? 'linear-gradient(180deg, #10B981 0%, #D97706 100%)'
                          : 'var(--border-color)',
                      transition: 'background 0.4s ease',
                      overflow: 'hidden',
                      zIndex: 1
                    }}>
                      {isLineCompleted && (
                        <div style={{
                          position: 'absolute',
                          inset: 0,
                          background: 'linear-gradient(180deg, transparent, rgba(255,255,255,0.7), transparent)',
                          animation: 'lineShimmerFlow 2s infinite linear'
                        }} />
                      )}
                    </div>
                  )}

                  {/* Step Bullet */}
                  {isCancelled ? (
                    <div style={{
                      position: 'absolute',
                      left: '-48px',
                      top: '0',
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      background: 'var(--error-color)',
                      border: '2px solid #B91C1C',
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      color: 'white',
                      fontWeight: 'bold',
                      zIndex: 2
                    }}>
                      ✕
                    </div>
                  ) : isCompleted ? (
                    <div style={{
                      position: 'absolute',
                      left: '-48px',
                      top: '0',
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #059669 0%, #047857 100%)',
                      border: '2.5px solid #F59E0B',
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      boxShadow: '0 2px 8px rgba(5, 150, 105, 0.35)',
                      zIndex: 2
                    }}>
                      <span style={{color: '#FEF08A', fontSize: '15px', fontWeight: 900}}>✓</span>
                    </div>
                  ) : isActive ? (
                    <div style={{
                      position: 'absolute',
                      left: '-48px',
                      top: '0',
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, #D97706 0%, #B45309 100%)',
                      border: '2.5px solid #FEF3C7',
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      animation: 'pulseGlowRing 1.8s infinite ease-out',
                      zIndex: 2
                    }}>
                      <span style={{width: '10px', height: '10px', borderRadius: '50%', background: '#FFFFFF', boxShadow: '0 0 6px #FFFFFF'}}></span>
                    </div>
                  ) : (
                    <div style={{
                      position: 'absolute',
                      left: '-46px',
                      top: '2px',
                      width: '28px',
                      height: '28px',
                      borderRadius: '50%',
                      background: 'var(--bg-surface-elevated)',
                      border: '2px solid var(--border-color)',
                      display: 'flex',
                      justifyContent: 'center',
                      alignItems: 'center',
                      zIndex: 2
                    }}>
                      <span style={{width: '6px', height: '6px', borderRadius: '50%', background: '#9CA3AF'}}></span>
                    </div>
                  )}
                  
                  {/* Step Label & Metadata */}
                  <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem'}}>
                    <div style={{display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap'}}>
                      <h4 style={{
                        margin: 0, 
                        fontFamily: 'var(--font-sans)', 
                        fontSize: '1.05rem', 
                        fontWeight: isActive ? 700 : (isCompleted ? 600 : 500),
                        color: isCompleted ? 'var(--text-main)' : (isActive ? 'var(--gold-text)' : 'var(--text-muted)')
                      }}>
                        {step.label}
                      </h4>
                      {isActive && (
                        <span style={{
                          fontSize: '0.72rem',
                          background: '#FEF3C7',
                          color: '#92400E',
                          border: '1px solid #FDE68A',
                          padding: '2px 8px',
                          borderRadius: '12px',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '4px',
                          animation: 'activeTagPulse 2s infinite ease-in-out'
                        }}>
                          <span style={{width: '6px', height: '6px', borderRadius: '50%', background: '#D97706', display: 'inline-block'}}></span>
                          IN PROGRESS
                        </span>
                      )}
                    </div>

                    {(isCompleted || isActive) && (historyItem?.createdAt || step.key === 'PAYMENT_CONFIRMED') && (
                      <span style={{fontSize: '0.8rem', color: historyItem ? 'var(--text-muted)' : '#059669', fontWeight: 500}}>
                        {formatDate(historyItem?.createdAt || trackingData.createdAt)}
                      </span>
                    )}
                  </div>

                  <p style={{fontSize: '0.85rem', color: isCompleted ? 'var(--text-muted)' : (isActive ? 'var(--text-main)' : 'var(--text-muted)'), margin: '0.25rem 0 0 0'}}>
                    {step.desc}
                  </p>
                  
                  {isCompleted && historyItem?.comment && historyItem.comment !== "Payment successful. Order confirmed." && (
                    <div style={{marginTop: '0.6rem', backgroundColor: 'var(--bg-surface-elevated)', padding: '0.75rem 1rem', borderRadius: 'var(--radius-sm)', fontSize: '0.85rem', color: 'var(--text-main)', borderLeft: '3px solid var(--secondary-color)'}}>
                      <strong>Tailor Note:</strong> {historyItem.comment}
                    </div>
                  )}
                </div>
              );
            })}

          </div>

          {trackingData.statusHistory && trackingData.statusHistory.length > 0 && (
            <div style={{marginTop: '2.5rem', paddingTop: '1.25rem', borderTop: '1px solid var(--border-color)'}}>
              <button
                type="button"
                onClick={() => setShowStatusHistory(prev => !prev)}
                aria-expanded={showStatusHistory}
                style={{
                  width: '100%',
                  background: 'var(--bg-surface-elevated)',
                  border: '1px solid var(--border-color)',
                  padding: '0.85rem 1.1rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  cursor: 'pointer',
                  color: 'var(--text-main)'
                }}
              >
                <span style={{fontSize: '0.84rem', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600, color: 'var(--text-main)'}}>
                  Status Updates History (IST) ({trackingData.statusHistory.length})
                </span>
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  style={{
                    transform: showStatusHistory ? 'rotate(180deg)' : 'rotate(0deg)',
                    transition: 'transform 0.2s ease',
                    flexShrink: 0
                  }}
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {showStatusHistory && (
                <div style={{display: 'grid', gap: '0.6rem', marginTop: '0.75rem'}}>
                  {trackingData.statusHistory.map((h, i) => (
                    <div
                      key={h.id || i}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'baseline',
                        flexWrap: 'wrap',
                        gap: '0.5rem',
                        padding: '0.7rem 0.9rem',
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-color)',
                        fontSize: '0.85rem'
                      }}
                    >
                      <div>
                        <strong style={{color: 'var(--text-main)'}}>{getStatusDisplay(h.status)}</strong>
                        {h.comment && <span style={{color: 'var(--text-muted)', marginLeft: '0.5rem'}}>— {h.comment}</span>}
                      </div>
                      <span style={{color: 'var(--text-muted)', fontSize: '0.8rem', whiteSpace: 'nowrap'}}>
                        {formatDate(h.createdAt)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          
          {/* Bottom Actions & Help */}
          <div style={{marginTop: '3rem', paddingTop: '1.5rem', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem'}}>
            <div style={{fontSize: '0.85rem', color: 'var(--text-muted)'}}>
              Have questions regarding alterations or pickup timing?
            </div>
            <div style={{display: 'flex', gap: '0.75rem'}}>
              <a 
                href={`https://wa.me/918341085629?text=Hello%20Ammaji%20Fashions,%20I%20need%20assistance%20with%20tracking%20order%20#${trackingData.orderNumber}`}
                target="_blank"
                rel="noreferrer"
                className="btn btn-outline"
                style={{display: 'flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.85rem', textDecoration: 'none'}}
              >
                <WhatsAppIcon size={14} /> WhatsApp Stylist
              </a>
              <Link to="/catalogue" className="btn btn-primary" style={{fontSize: '0.85rem', textDecoration: 'none'}}>
                Browse More Styles
              </Link>
            </div>
          </div>
        </div>
      )}

      {showBalanceModal && trackingData && (
        <PayBalanceModal
          order={trackingData}
          onClose={() => setShowBalanceModal(false)}
          onSuccess={(updated) => {
            if (updated) setTrackingData(updated);
            showToast('Balance payment UTR submitted for verification!', 'success');
          }}
        />
      )}

      {showAlterationModal && trackingData && (
        <AlterationRequestModal
          order={trackingData}
          daysLeft={getAlterationEligibility(trackingData).daysLeft}
          onClose={() => setShowAlterationModal(false)}
          onSuccess={(updated) => {
            if (updated) setTrackingData(updated);
            showToast('Alteration ticket submitted! Our tailor unit will reach out.', 'success');
          }}
        />
      )}
    </div>
  );
}

export default TrackOrder;
