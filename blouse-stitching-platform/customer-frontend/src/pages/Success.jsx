import { useEffect, useState } from 'react';
import { useLocation, Link, useNavigate, useSearchParams } from 'react-router-dom';
import { 
  CheckCircleIcon, 
  HourglassIcon, 
  DownloadIcon, 
  PrinterIcon, 
  MapPinIcon, 
  WhatsAppIcon, 
  InfoIcon, 
  ArrowLeftIcon 
} from '../components/Icons';
import api from '../services/api';
import { formatISTDateTime } from '../utils/dateTime';

function Success() {
  const location = useLocation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const resolvedOrderNumber = searchParams.get('orderId') || location.state?.orderNumber;
  const preloadedOrder = location.state?.preloadedOrder || null;
  const [order, setOrder] = useState(preloadedOrder);
  const [loading, setLoading] = useState(!preloadedOrder);

  useEffect(() => {
    if (!resolvedOrderNumber) {
      navigate('/', { replace: true });
      return;
    }
    
    api.get(`/orders/track/${resolvedOrderNumber}`)
      .then(res => {
        setOrder(res.data);
        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setLoading(false);
      });
  }, [resolvedOrderNumber, navigate]);

  if (loading) {
    return (
      <div className="container section" style={{textAlign: 'center', padding: '5rem'}}>
        <p style={{fontSize: '1.1rem', color: 'var(--text-muted)'}}>Loading invoice...</p>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="container section" style={{textAlign: 'center', padding: '4rem'}}>
        <h3>Order not found.</h3>
        <Link to="/" className="btn btn-primary" style={{marginTop: '1rem'}}>Back to Home</Link>
      </div>
    );
  }

  const transactionNumber = order?.transactionNumber || location.state?.transactionNumber || 'TXN-PENDING';
  const paymentType = order?.paymentType || location.state?.paymentType || 'ADVANCE_20';
  const isAdvance = paymentType === 'ADVANCE_20';

  const paidAmount = order?.paidAmount != null 
    ? order.paidAmount 
    : (location.state?.paidAmount != null 
        ? location.state.paidAmount 
        : (isAdvance ? Math.round(order?.amount * 0.20) : order?.amount));

  const balanceDue = order?.balanceAmount != null 
    ? order.balanceAmount 
    : (location.state?.balanceAmount != null 
        ? location.state.balanceAmount 
        : Math.max(0, (order?.amount || 0) - paidAmount));

  const orderDate = formatISTDateTime(order.createdAt || new Date());

  const isUnderReview = order?.paymentStatus === 'UNDER_REVIEW' || location.state?.isUnderReview;

  return (
    <div className="section container" style={{maxWidth: '750px', paddingBottom: '4rem'}}>
      
      {/* Top Banner */}
      <div style={{
        background: isUnderReview ? '#FEFCE8' : '#ECFDF5', 
        border: `1px solid ${isUnderReview ? '#FEF08A' : '#A7F3D0'}`, 
        borderRadius: '12px', 
        padding: '1.25rem 1.75rem', 
        marginBottom: '1.75rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '1rem'
      }}>
        <div style={{display: 'flex', alignItems: 'center', gap: '0.85rem'}}>
          <div style={{
            background: isUnderReview ? '#FEF3C7' : '#DCFCE7', 
            color: isUnderReview ? '#854D0E' : '#065F46', 
            borderRadius: '50%', 
            width: '40px', 
            height: '40px', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            flexShrink: 0
          }}>
            {isUnderReview ? <HourglassIcon size={20} color="#854D0E" /> : <CheckCircleIcon size={20} color="#065F46" />}
          </div>
          <div>
            <h3 style={{margin: 0, color: isUnderReview ? '#854D0E' : '#065F46', fontSize: '1.25rem', fontWeight: 800}}>
              {isUnderReview ? 'Order Placed & Payment Under Review' : 'Payment Confirmed & Order Placed!'}
            </h3>
            <p style={{margin: '0.15rem 0 0 0', color: isUnderReview ? '#A16207' : '#047857', fontSize: '0.9rem'}}>
              {isUnderReview 
                ? `Thank you! 12-digit UPI Reference #${transactionNumber} submitted. Our boutique team will cross-check the transfer in our bank statement and confirm your stitching slot.`
                : (isAdvance 
                    ? `Thank you! 20% advance booking payment of ₹${paidAmount} received. Order #${order.orderNumber} is confirmed.`
                    : `Thank you! Full payment of ₹${paidAmount} received. Order #${order.orderNumber} is confirmed.`)}
            </p>
          </div>
        </div>

        <div style={{display: 'flex', gap: '0.6rem', flexWrap: 'wrap'}}>
          <a 
            href={`${api.defaults.baseURL || '/api'}/orders/${order.id}/invoice`} 
            target="_blank" 
            rel="noreferrer" 
            className="btn success-outline-btn"
          >
            <DownloadIcon size={14} /> PDF Invoice
          </a>
          <button 
            type="button"
            onClick={() => window.print()} 
            className="btn success-outline-btn"
          >
            <PrinterIcon size={14} /> Print
          </button>
          <Link 
            to="/track" 
            className="btn success-primary-btn" 
            state={{ orderNumber: order.orderNumber }}
          >
            Track Order <MapPinIcon size={14} />
          </Link>
        </div>
      </div>

      {/* Clean & Simple Printable Invoice Card */}
      <div 
        id="printable-invoice" 
        style={{
          background: 'var(--bg-surface)',
          color: 'var(--text-main)',
          borderRadius: '12px',
          border: '1px solid var(--border-color)',
          padding: '2.5rem',
          boxShadow: 'var(--shadow-sm)'
        }}
      >
        {/* Invoice Header */}
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '1px solid var(--border-color)', paddingBottom: '1.25rem', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem'}}>
          <div>
            <h2 style={{margin: 0, fontSize: '1.5rem', color: 'var(--primary-color)', fontFamily: 'var(--font-serif)', letterSpacing: '0.5px'}}>
              Ammaji Fashions
            </h2>
            <p style={{margin: '0.2rem 0 0 0', color: 'var(--text-muted)', fontSize: '0.85rem'}}>
              Bespoke Blouse Atelier • Official Invoice
            </p>
          </div>
          <div style={{textAlign: 'right'}}>
            <div style={{fontSize: '0.82rem', color: 'var(--text-muted)'}}>Order ID</div>
            <div style={{fontSize: '1.1rem', fontWeight: 700, color: 'var(--text-main)'}}>#{order.orderNumber}</div>
            <div style={{fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.15rem'}}>{orderDate}</div>
          </div>
        </div>

        {/* Transaction Summary Pill */}
        <div style={{
          background: 'var(--bg-surface-elevated)', 
          padding: '0.8rem 1.2rem', 
          borderRadius: '8px', 
          display: 'flex', 
          justifyContent: 'space-between', 
          alignItems: 'center',
          flexWrap: 'wrap', 
          gap: '0.8rem',
          marginBottom: '1.75rem',
          fontSize: '0.88rem'
        }}>
          <div>
            <span style={{color: 'var(--text-muted)'}}>Transaction ID: </span>
            <strong style={{color: 'var(--primary-color)', fontFamily: 'monospace', fontSize: '0.95rem'}}>{transactionNumber}</strong>
          </div>
          <div>
            <span style={{color: 'var(--text-muted)'}}>Status: </span>
            <span style={{
              background: isUnderReview ? '#FEF3C7' : '#DCFCE7', 
              color: isUnderReview ? '#92400E' : '#166534', 
              padding: '0.2rem 0.6rem', 
              borderRadius: '4px', 
              fontWeight: 700, 
              fontSize: '0.8rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem'
            }}>
              {isUnderReview ? <><HourglassIcon size={12} color="#92400E" /> PAYMENT UNDER REVIEW</> : `PAID (${isAdvance ? '20% Advance' : 'Full Payment'})`}
            </span>
          </div>
        </div>

        {/* Customer & Delivery Grid */}
        <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.5rem', marginBottom: '2rem', fontSize: '0.9rem'}}>
          <div>
            <div style={{color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.35rem', fontWeight: 600}}>
              Billed To
            </div>
            <div style={{fontWeight: 700, color: 'var(--text-main)'}}>{order.user?.name || 'Valued Customer'}</div>
            {order.user?.mobile && <div style={{color: 'var(--text-main)', marginTop: '0.15rem'}}>{order.user.mobile}</div>}
            {order.user?.email && <div style={{color: 'var(--text-main)'}}>{order.user.email}</div>}
          </div>

          <div>
            <div style={{color: 'var(--text-muted)', fontSize: '0.8rem', textTransform: 'uppercase', letterSpacing: '0.5px', marginBottom: '0.35rem', fontWeight: 600}}>
              Delivery Address
            </div>
            <div style={{color: 'var(--text-main)', lineHeight: '1.45'}}>
              {order.deliveryAddress || 'Address on file'}
            </div>
          </div>
        </div>

        {/* Minimal Itemized Table */}
        <table style={{width: '100%', borderCollapse: 'collapse', marginBottom: '1.5rem', fontSize: '0.92rem'}}>
          <thead>
            <tr style={{borderBottom: '1px solid var(--border-color)', color: 'var(--text-muted)', fontSize: '0.82rem', textTransform: 'uppercase'}}>
              <th style={{textAlign: 'left', paddingBottom: '0.75rem', fontWeight: 600}}>Description</th>
              <th style={{textAlign: 'right', paddingBottom: '0.75rem', fontWeight: 600}}>Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr style={{borderBottom: '1px solid var(--border-color)'}}>
              <td style={{padding: '0.85rem 0'}}>
                <strong style={{color: 'var(--text-main)'}}>
                  {order.design?.name || order.customDesignName || 'Custom Bespoke Blouse'}
                </strong>
                <div style={{fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.15rem'}}>
                  Stitching & Atelier Crafting
                </div>
              </td>
              <td style={{textAlign: 'right', padding: '0.85rem 0', fontWeight: 600, color: 'var(--text-main)'}}>
                ₹{order.design?.price || order.amount}
              </td>
            </tr>

            {/* Courier Row */}
            <tr style={{borderBottom: '1px solid var(--border-color)'}}>
              <td style={{padding: '0.85rem 0', color: 'var(--text-main)'}}>
                <div>
                  {order.courierOption === 'BOUTIQUE' ? 'Home Pickup & Delivery' : 'Self Courier (Return Delivery)'}
                </div>
                <div style={{fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.15rem'}}>
                  Courier charges billed at actuals
                </div>
              </td>
              <td style={{textAlign: 'right', padding: '0.85rem 0', color: 'var(--text-muted)', fontStyle: 'italic', fontSize: '0.85rem'}}>
                Excluded (Bill copy shared)
              </td>
            </tr>

            {/* Add-ons if present */}
            {order.design?.price && (order.amount - order.design.price) > 0 && (
              <tr style={{borderBottom: '1px solid var(--border-color)'}}>
                <td style={{padding: '0.85rem 0', color: 'var(--text-main)'}}>
                  <div>Selected Custom Add-ons</div>
                  <div style={{fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.15rem'}}>
                    Tassels / Padding / Silk Lining
                  </div>
                </td>
                <td style={{textAlign: 'right', padding: '0.85rem 0', fontWeight: 600, color: 'var(--text-main)'}}>
                  ₹{order.amount - order.design.price}
                </td>
              </tr>
            )}
          </tbody>
        </table>

        {/* Clean Summary */}
        <div style={{borderTop: '1px solid var(--border-color)', paddingTop: '1rem', marginBottom: '1.5rem'}}>
          <div style={{maxWidth: '280px', marginLeft: 'auto', fontSize: '0.92rem'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', color: 'var(--text-muted)'}}>
              <span>Total Stitching:</span>
              <strong style={{color: 'var(--text-main)'}}>₹{order.amount}</strong>
            </div>
            
            <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '0.4rem', color: 'var(--success-color)', fontWeight: 600}}>
              <span>Paid Today ({isAdvance ? '20% Adv' : 'Full'}):</span>
              <span>- ₹{paidAmount}</span>
            </div>

            <div style={{
              display: 'flex', 
              justifyContent: 'space-between', 
              paddingTop: '0.6rem', 
              marginTop: '0.4rem', 
              borderTop: '2px solid var(--border-color)', 
              fontSize: '1.15rem', 
              fontWeight: 800,
              color: 'var(--primary-color)'
            }}>
              <span>Balance Due:</span>
              <span>₹{balanceDue}</span>
            </div>
            
            {balanceDue > 0 && (
              <div style={{fontSize: '0.78rem', color: 'var(--text-muted)', textAlign: 'right', marginTop: '0.2rem'}}>
                Payable before dispatch
              </div>
            )}
          </div>
        </div>

        {/* Sample Blouse Dispatch Reminder */}
        {(order.measurementType === 'SAMPLE_BLOUSE' || order.specialInstructions?.includes('SAMPLE BLOUSE')) && (
          <div style={{
            background: '#FFFBEB',
            border: '1.5px solid #FCD34D',
            borderRadius: '8px',
            padding: '1rem 1.25rem',
            marginBottom: '1.5rem',
            color: '#92400E'
          }}>
            <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 700, marginBottom: '0.35rem', color: '#B45309'}}>
              <span>📦 Sample Blouse Packing Reminder</span>
            </div>
            <p style={{margin: 0, fontSize: '0.85rem', lineHeight: 1.5, color: '#78350F'}}>
              You selected <strong>Sample Blouse Fit</strong>. Please remember to pack your best-fitting sample blouse alongside your saree fabric! Our master tailor will copy the exact fit and safely return your sample blouse inside your delivery parcel.
            </p>
          </div>
        )}

        {/* Simple Note & Contact */}
        <div style={{
          background: 'var(--bg-surface-elevated)', 
          border: '1px solid var(--border-color)',
          borderRadius: '8px', 
          padding: '1rem 1.25rem', 
          fontSize: '0.85rem', 
          color: 'var(--text-muted)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem'
        }}>
          <div style={{display: 'flex', alignItems: 'center', gap: '0.4rem'}}>
            <InfoIcon size={16} color="var(--primary-color)" /> <span><strong>Note:</strong> Courier bill copy will be shared for your reference upon dispatch.</span>
          </div>
          <a 
            href={`https://wa.me/918341085629?text=Hello%20Ammaji%20Fashions,%20inquiry%20for%20order%20%23${order.orderNumber}%20(Txn%20Ref:%20${transactionNumber})`} 
            target="_blank" 
            rel="noreferrer" 
            style={{color: 'var(--success-color)', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}
          >
            <WhatsAppIcon size={14} color="var(--success-color)" /> WhatsApp Support
          </a>
        </div>

      </div>

      {/* Bottom Back Navigation */}
      <div style={{display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap', marginTop: '2rem'}}>
        <Link to="/" style={{color: 'var(--primary-color)', fontSize: '0.95rem', fontWeight: 600, textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.35rem'}}>
          <ArrowLeftIcon size={14} /> Back to Home
        </Link>
        <Link to="/orders" style={{color: 'var(--text-muted)', fontSize: '0.92rem', textDecoration: 'none'}}>
          View My Orders →
        </Link>
      </div>

    </div>
  );
}

export default Success;
