import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MapPinIcon, RefreshIcon, DownloadIcon } from './Icons';
import api from '../services/api';
import { formatISTDateTime } from '../utils/dateTime';
import { resolveMediaUrl } from '../utils/designImages';
import {
  getReorderTarget,
  downloadOrderInvoicePdf,
  getOrderPaidAndBalance,
  canPayRemainingBalance,
  getAlterationEligibility
} from '../utils/orderActions';
import { PayBalanceModal, AlterationRequestModal } from './OrderActionModals';

const STATUS_LABELS = {
  ORDER_PLACED: 'Order Placed',
  PAYMENT_UNDER_REVIEW: 'Payment Under Review',
  PAYMENT_CONFIRMED: 'Order Confirmed',
  MATERIAL_AWAITING: 'Awaiting Cloth',
  MATERIAL_RECEIVED: 'Cloth Received',
  DESIGNING_IN_PROGRESS: 'Designing',
  STITCHING_IN_PROGRESS: 'Stitching',
  QUALITY_CHECK: 'Quality Check',
  READY_FOR_DELIVERY: 'Ready',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled'
};

const getStatusStyle = (status) => {
  if (status === 'CANCELLED') return { bg: '#FEE2E2', color: '#991B1B' };
  if (status === 'DELIVERED') return { bg: '#DCFCE7', color: '#166534' };
  if (status === 'PAYMENT_UNDER_REVIEW' || status === 'READY_FOR_DELIVERY' || status === 'SHIPPED') return { bg: '#FEF3C7', color: '#92400E' };
  return { bg: '#EFF6FF', color: '#1E40AF' };
};

function MinimalOrderCard({ order, onCancelClick, onError, onRefresh, compact = false }) {
  const navigate = useNavigate();
  const [downloading, setDownloading] = useState(false);
  const [retryUtr, setRetryUtr] = useState('');
  const [submittingUtr, setSubmittingUtr] = useState(false);
  const [utrFeedback, setUtrFeedback] = useState('');
  const [showBalanceModal, setShowBalanceModal] = useState(false);
  const [showAlterationModal, setShowAlterationModal] = useState(false);

  const isCancelled = order.orderStatus === 'CANCELLED';
  const canCancel = ['ORDER_PLACED', 'PAYMENT_UNDER_REVIEW', 'PAYMENT_CONFIRMED'].includes(order.orderStatus);
  const statusStyle = getStatusStyle(order.orderStatus);
  const statusLabel =
    STATUS_LABELS[order.orderStatus] ||
    (order.orderStatus || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

  const { paidAmt, balanceAmt } = getOrderPaidAndBalance(order);
  const showPayBalance = canPayRemainingBalance(order);
  const altElig = getAlterationEligibility(order);

  const designTitle = order.design?.name || order.customDesignName || 'Custom Blouse';
  const designImg = resolveMediaUrl(
    order.design?.imageUrl || '/static/images/design-bridal-maggam.jpg'
  );

  const handleInvoice = async () => {
    setDownloading(true);
    try {
      await downloadOrderInvoicePdf(api, order);
    } catch (err) {
      onError?.(`Unable to download invoice for #${order.orderNumber}.`);
    } finally {
      setDownloading(false);
    }
  };

  const handleReorder = () => {
    const { path, state } = getReorderTarget(order);
    navigate(path, { state });
  };

  return (
    <div
      style={{
        padding: compact ? '1.15rem 1.25rem' : '1.35rem 1.5rem',
        backgroundColor: 'var(--bg-surface)',
        border: '1px solid var(--border-color)',
        borderRadius: '10px',
        boxShadow: 'var(--shadow-sm)'
      }}
    >
      {/* Row 1: Order # + Status + IST Date */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.5rem',
          paddingBottom: '0.75rem',
          marginBottom: '0.85rem',
          borderBottom: '1px solid var(--border-color)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <strong style={{ fontSize: '1rem', color: 'var(--text-main)', letterSpacing: '0.02em' }}>
            #{order.orderNumber}
          </strong>
          <span
            style={{
              fontSize: '0.72rem',
              fontWeight: 600,
              padding: '0.18rem 0.6rem',
              borderRadius: '999px',
              backgroundColor: statusStyle.bg,
              color: statusStyle.color
            }}
          >
            {statusLabel}
          </span>
        </div>

        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          {formatISTDateTime(order.createdAt)}
        </span>
      </div>

      {/* Row 2: Thumbnail + Title + Price Summary */}
      <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginBottom: '1rem' }}>
        <img
          src={designImg}
          alt={designTitle}
          style={{
            width: compact ? '56px' : '64px',
            height: compact ? '66px' : '76px',
            objectFit: 'cover',
            border: '1px solid var(--border-color)',
            borderRadius: '6px',
            flexShrink: 0,
            backgroundColor: 'var(--bg-surface-elevated)'
          }}
        />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: compact ? '1.1rem' : '1.2rem',
              color: 'var(--text-main)',
              marginBottom: '0.25rem',
              fontWeight: 500
            }}
          >
            {designTitle}
          </div>
          <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
            Total <strong>₹{order.amount}</strong>
            {' • '}
            Paid <strong>₹{paidAmt}</strong>
            {balanceAmt > 0 && !isCancelled && (
              <span>
                {' • '}Balance <strong>₹{balanceAmt}</strong>
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Minimal Action Buttons */}
      <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <Link
          to="/track"
          state={{ orderNumber: order.orderNumber }}
          className="btn btn-primary"
          style={{
            padding: '0.42rem 0.9rem',
            fontSize: '0.78rem',
            textDecoration: 'none',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem'
          }}
        >
          <MapPinIcon size={13} /> Track Order
        </Link>

        <button
          type="button"
          onClick={handleInvoice}
          disabled={downloading}
          className="btn btn-outline"
          style={{
            padding: '0.42rem 0.85rem',
            fontSize: '0.78rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem'
          }}
        >
          <DownloadIcon size={13} /> {downloading ? 'Downloading...' : 'Invoice'}
        </button>

        <button
          type="button"
          onClick={handleReorder}
          className="btn btn-outline"
          style={{
            padding: '0.42rem 0.85rem',
            fontSize: '0.78rem',
            borderColor: '#C59B27',
            color: '#8B6B11',
            fontWeight: 600,
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.3rem'
          }}
        >
          <RefreshIcon size={13} /> Reorder
        </button>

        {showPayBalance && (
          <button
            type="button"
            onClick={() => setShowBalanceModal(true)}
            className="btn btn-primary"
            style={{
              padding: '0.42rem 0.9rem',
              fontSize: '0.78rem',
              backgroundColor: '#15803D',
              borderColor: '#15803D',
              color: '#FFFFFF',
              fontWeight: 600
            }}
          >
            Pay Balance (₹{balanceAmt})
          </button>
        )}

        {altElig.eligible && (
          <button
            type="button"
            onClick={() => setShowAlterationModal(true)}
            className="btn btn-outline"
            style={{
              padding: '0.42rem 0.85rem',
              fontSize: '0.78rem',
              borderColor: '#0284C7',
              color: '#0369A1',
              fontWeight: 600
            }}
          >
            Request Alteration
          </button>
        )}

        {canCancel && onCancelClick && (
          <button
            type="button"
            onClick={() => onCancelClick(order)}
            className="btn btn-outline"
            style={{
              padding: '0.42rem 0.85rem',
              fontSize: '0.78rem',
              color: '#DC2626',
              borderColor: '#FECACA',
              marginLeft: 'auto'
            }}
          >
            Cancel
          </button>
        )}
      </div>

      {/* Direct UPI UTR review / retry status note */}
      {!isCancelled && order.paymentStatus === 'UNDER_REVIEW' && (
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.55rem 0.8rem',
            backgroundColor: '#FFFBEB',
            border: '1px solid #FDE68A',
            fontSize: '0.78rem',
            color: '#92400E'
          }}
        >
          UTR Reference <strong style={{ fontFamily: 'monospace' }}>{order.transactionNumber}</strong> submitted — awaiting owner verification.
        </div>
      )}

      {!isCancelled && order.paymentStatus === 'REJECTED' && (
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.75rem 0.85rem',
            backgroundColor: order.paymentStatus === 'REJECTED' ? '#FEF2F2' : 'var(--bg-surface-elevated)',
            border: `1px solid ${order.paymentStatus === 'REJECTED' ? '#FECACA' : 'var(--border-color)'}`,
            fontSize: '0.78rem',
            color: order.paymentStatus === 'REJECTED' ? '#991B1B' : 'var(--text-main)'
          }}
        >
          <div style={{ fontWeight: 600, marginBottom: '0.4rem' }}>
            {order.paymentStatus === 'REJECTED'
              ? 'UTR verification did not match. Please enter the correct 12-digit UPI UTR:'
              : 'Enter 12-digit UPI Reference / UTR to submit payment proof:'}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            <input
              type="text"
              placeholder="12-digit UTR number"
              maxLength={22}
              value={retryUtr}
              onChange={(e) => setRetryUtr(e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase())}
              className="form-control"
              style={{ flex: '1 1 180px', padding: '0.35rem 0.65rem', fontSize: '0.8rem', fontFamily: 'monospace' }}
            />
            <button
              type="button"
              disabled={submittingUtr || retryUtr.length < 10}
              onClick={async () => {
                setSubmittingUtr(true);
                setUtrFeedback('');
                try {
                  await api.post('/payments/submit-utr', {
                    orderId: order.id,
                    utrNumber: retryUtr,
                    paymentType: order.paymentType || 'ADVANCE_20'
                  });
                  setRetryUtr('');
                  setUtrFeedback('UTR submitted for review!');
                  onRefresh?.();
                } catch (err) {
                  setUtrFeedback(err.response?.data?.detail || 'Could not submit UTR.');
                } finally {
                  setSubmittingUtr(false);
                }
              }}
              className="btn btn-primary"
              style={{ padding: '0.35rem 0.9rem', fontSize: '0.78rem' }}
            >
              {submittingUtr ? 'Saving...' : 'Submit UTR'}
            </button>
          </div>
          {utrFeedback && (
            <div style={{ marginTop: '0.35rem', fontWeight: 600 }}>{utrFeedback}</div>
          )}
        </div>
      )}

      {/* Balance UTR / Alteration Ticket Notices */}
      {!isCancelled && order.balancePaymentStatus === 'UNDER_REVIEW' && (
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.55rem 0.8rem',
            backgroundColor: '#FFFBEB',
            border: '1px solid #FDE68A',
            fontSize: '0.78rem',
            color: '#92400E',
            borderRadius: '6px'
          }}
        >
          Balance payment UTR <strong style={{ fontFamily: 'monospace' }}>{order.balanceTransactionNumber}</strong> submitted — awaiting verification.
        </div>
      )}

      {!isCancelled && order.balancePaymentStatus === 'REJECTED' && (
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.55rem 0.8rem',
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            fontSize: '0.78rem',
            color: '#991B1B',
            borderRadius: '6px'
          }}
        >
          Previous balance UTR was rejected. Please click <strong>Pay Balance</strong> to re-submit a valid UTR.
        </div>
      )}

      {order.alterationStatus && (
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.55rem 0.8rem',
            backgroundColor: order.alterationStatus === 'COMPLETED' ? '#F0FDF4' : '#EFF6FF',
            border: `1px solid ${order.alterationStatus === 'COMPLETED' ? '#BBF7D0' : '#BFDBFE'}`,
            fontSize: '0.78rem',
            color: order.alterationStatus === 'COMPLETED' ? '#166534' : '#1E40AF',
            borderRadius: '6px'
          }}
        >
          <strong>Free Alteration ({order.alterationStatus.replace(/_/g, ' ')}):</strong>{' '}
          {order.alterationIssue}
          {order.alterationNote ? ` — ${order.alterationNote}` : ''}
        </div>
      )}

      {/* Compact Refund / Cancellation Note (only when cancelled) */}
      {isCancelled && order.paymentStatus === 'SUCCESS' && (
        <div
          style={{
            marginTop: '0.75rem',
            padding: '0.55rem 0.8rem',
            backgroundColor: '#FFFBEB',
            border: '1px solid #FDE68A',
            fontSize: '0.78rem',
            color: '#92400E'
          }}
        >
          Refund of <strong>₹{paidAmt}</strong>:{' '}
          {order.refundStatus === 'REFUND_COMPLETED' ? 'Completed' : 'Processing (within 2 business days)'}.
        </div>
      )}

      {showBalanceModal && (
        <PayBalanceModal
          order={order}
          onClose={() => setShowBalanceModal(false)}
          onSuccess={() => onRefresh?.()}
        />
      )}

      {showAlterationModal && (
        <AlterationRequestModal
          order={order}
          daysLeft={altElig.daysLeft}
          onClose={() => setShowAlterationModal(false)}
          onSuccess={() => onRefresh?.()}
        />
      )}
    </div>
  );
}

export default MinimalOrderCard;
