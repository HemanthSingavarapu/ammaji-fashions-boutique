import { useContext, useEffect, useState, useCallback } from 'react';
import { AuthContext } from '../context/AuthContext';
import { Navigate, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeftIcon,
  ShoppingBagIcon,
  MapPinIcon,
  ReceiptIcon,
  DownloadIcon,
  WhatsAppIcon,
  RefreshIcon,
  AlertCircleIcon,
  InfoIcon,
  SearchIcon
} from '../components/Icons';
import api from '../services/api';
import { useStorefrontSync } from '../utils/realtime';
import { formatISTDateTime } from '../utils/dateTime';
import { resolveMediaUrl } from '../utils/designImages';
import { getReorderTarget, downloadOrderInvoicePdf } from '../utils/orderActions';

const STATUS_LABELS = {
  ORDER_PLACED: 'Order Placed',
  PAYMENT_CONFIRMED: 'Order Confirmed',
  MATERIAL_AWAITING: 'Waiting for Saree Cloth',
  MATERIAL_RECEIVED: 'Cloth Received at Shop',
  DESIGNING_IN_PROGRESS: 'Cutting & Neck Design',
  STITCHING_IN_PROGRESS: 'Stitching & Embroidery',
  QUALITY_CHECK: 'Final Fit & Quality Check',
  READY_FOR_DELIVERY: 'Packed & Ready',
  SHIPPED: 'Out for Delivery',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled'
};

const MEASUREMENT_FIELDS = [
  { key: 'bust', label: 'Bust' },
  { key: 'waist', label: 'Waist' },
  { key: 'shoulder', label: 'Shoulder' },
  { key: 'blouseLength', label: 'Length' },
  { key: 'sleeveLength', label: 'Sleeve' },
  { key: 'armhole', label: 'Armhole' },
  { key: 'frontNeck', label: 'Front Neck' },
  { key: 'backNeck', label: 'Back Neck' }
];

function MyOrders() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [downloadingId, setDownloadingId] = useState(null);

  const [confirmCancelOrder, setConfirmCancelOrder] = useState(null);
  const [cancellationNotice, setCancellationNotice] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const userId = user?.id;

  const fetchOrders = useCallback(() => {
    if (!userId) return;
    api
      .get('/orders/my-orders')
      .then((res) => {
        setOrders(Array.isArray(res.data) ? res.data : []);
        setError('');
      })
      .catch(() => {
        setError('Unable to load your orders right now. Please try again.');
      })
      .finally(() => setLoading(false));
  }, [userId]);

  useEffect(() => {
    if (userId) {
      setLoading(true);
      fetchOrders();
    }
  }, [userId, fetchOrders]);

  useStorefrontSync(['orders'], fetchOrders);

  if (!user) return <Navigate to="/login" replace />;

  const getStatusLabel = (status) => {
    if (!status) return 'Order Placed';
    return STATUS_LABELS[status] || status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  };

  const getStatusStyle = (status) => {
    if (status === 'CANCELLED') {
      return { bg: '#FEE2E2', color: '#991B1B' };
    }
    if (status === 'DELIVERED') {
      return { bg: '#DCFCE7', color: '#166534' };
    }
    if (status === 'READY_FOR_DELIVERY' || status === 'SHIPPED') {
      return { bg: '#FEF3C7', color: '#92400E' };
    }
    return { bg: '#EFF6FF', color: '#1E40AF' };
  };

  const handleDownloadInvoice = async (order) => {
    setDownloadingId(order.id);
    try {
      await downloadOrderInvoicePdf(api, order);
    } catch (err) {
      setError(`Could not download invoice for #${order.orderNumber}. Please try again.`);
    } finally {
      setDownloadingId(null);
    }
  };

  const handleReorder = (order) => {
    const { path, state } = getReorderTarget(order);
    navigate(path, { state });
  };

  const handleConfirmCancel = async () => {
    if (!confirmCancelOrder) return;
    setCancelling(true);
    try {
      const res = await api.post(`/orders/${confirmCancelOrder.id}/cancel`);
      fetchOrders();
      const updatedOrder = res.data;
      const hadPayment = updatedOrder.paymentStatus === 'SUCCESS';
      const paidAmt =
        updatedOrder.paidAmount != null
          ? updatedOrder.paidAmount
          : updatedOrder.paymentType === 'ADVANCE_20'
          ? Math.round(updatedOrder.amount * 0.2)
          : updatedOrder.amount;

      setConfirmCancelOrder(null);
      setCancellationNotice({
        orderNumber: updatedOrder.orderNumber,
        transactionNumber: updatedOrder.transactionNumber,
        paidAmount: hadPayment ? paidAmt : 0,
        hasRefund: hadPayment
      });
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to cancel order.');
      setConfirmCancelOrder(null);
    } finally {
      setCancelling(false);
    }
  };

  const activeCount = orders.filter((o) => !['DELIVERED', 'CANCELLED'].includes(o.orderStatus)).length;
  const deliveredCount = orders.filter((o) => o.orderStatus === 'DELIVERED').length;

  const filteredOrders = orders.filter((order) => {
    const matchesFilter =
      activeFilter === 'ALL' ||
      (activeFilter === 'ACTIVE' && !['DELIVERED', 'CANCELLED'].includes(order.orderStatus)) ||
      (activeFilter === 'DELIVERED' && order.orderStatus === 'DELIVERED') ||
      (activeFilter === 'CANCELLED' && order.orderStatus === 'CANCELLED');

    if (!matchesFilter) return false;

    const q = searchTerm.trim().toLowerCase();
    if (!q) return true;

    const designTitle = (order.design?.name || order.customDesignName || 'Custom Blouse').toLowerCase();
    return (
      order.orderNumber?.toLowerCase().includes(q) ||
      designTitle.includes(q)
    );
  });

  return (
    <div className="container section" style={{ maxWidth: '1080px' }}>
      {/* Top Back Button & Page Header */}
      <div style={{ marginBottom: '2rem' }}>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="btn btn-outline"
          style={{
            padding: '0.45rem 1rem',
            fontSize: '0.78rem',
            marginBottom: '1.25rem',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '0.4rem'
          }}
        >
          <ArrowLeftIcon size={14} /> Back
        </button>

        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-end',
            flexWrap: 'wrap',
            gap: '1.5rem',
            borderBottom: '1px solid var(--border-color)',
            paddingBottom: '1.5rem'
          }}
        >
          <div>
            <span
              style={{
                fontSize: '0.7rem',
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: '#C59B27',
                fontWeight: 700,
                display: 'block',
                marginBottom: '0.35rem'
              }}
            >
              ORDER HISTORY
            </span>
            <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: '2.25rem', margin: 0 }}>
              My Orders
            </h1>
            <p style={{ color: 'var(--text-muted)', margin: '0.35rem 0 0 0', fontSize: '0.95rem' }}>
              View all active and past blouse stitching orders for {user.name || user.email}.
            </p>
          </div>

          <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap' }}>
            <div style={{ background: 'var(--bg-surface-elevated)', padding: '0.65rem 1.1rem', border: '1px solid var(--border-color)', textAlign: 'center', minWidth: '90px' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Total</span>
              <strong style={{ display: 'block', fontSize: '1.2rem' }}>{orders.length}</strong>
            </div>
            <div style={{ background: 'var(--bg-surface-elevated)', padding: '0.65rem 1.1rem', border: '1px solid var(--border-color)', textAlign: 'center', minWidth: '90px' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Active</span>
              <strong style={{ display: 'block', fontSize: '1.2rem', color: '#1E40AF' }}>{activeCount}</strong>
            </div>
            <div style={{ background: 'var(--bg-surface-elevated)', padding: '0.65rem 1.1rem', border: '1px solid var(--border-color)', textAlign: 'center', minWidth: '90px' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Delivered</span>
              <strong style={{ display: 'block', fontSize: '1.2rem', color: '#166534' }}>{deliveredCount}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Filters & Search Toolbar */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem',
          marginBottom: '1.75rem'
        }}
      >
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          {[
            { id: 'ALL', label: `All (${orders.length})` },
            { id: 'ACTIVE', label: `Active (${activeCount})` },
            { id: 'DELIVERED', label: `Delivered (${deliveredCount})` },
            { id: 'CANCELLED', label: `Cancelled (${orders.filter((o) => o.orderStatus === 'CANCELLED').length})` }
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveFilter(tab.id)}
              className={activeFilter === tab.id ? 'btn btn-primary' : 'btn btn-outline'}
              style={{
                padding: '0.45rem 0.95rem',
                fontSize: '0.8rem'
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div style={{ position: 'relative', minWidth: '250px', flex: '0 1 320px' }}>
          <span
            style={{
              position: 'absolute',
              left: '12px',
              top: '50%',
              transform: 'translateY(-50%)',
              color: 'var(--text-muted)',
              display: 'flex',
              pointerEvents: 'none'
            }}
          >
            <SearchIcon size={15} />
          </span>
          <input
            type="text"
            className="form-control"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search by Order ID or design name..."
            aria-label="Search orders"
            style={{ paddingLeft: '2.2rem', fontSize: '0.88rem' }}
          />
        </div>
      </div>

      {error && (
        <div
          style={{
            backgroundColor: '#FEF2F2',
            border: '1px solid #FECACA',
            color: '#991B1B',
            padding: '0.9rem 1.15rem',
            marginBottom: '1.5rem',
            fontSize: '0.9rem',
            display: 'flex',
            alignItems: 'center',
            gap: '0.5rem'
          }}
        >
          <AlertCircleIcon size={16} />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="card" style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-muted)' }}>
          Loading your orders...
        </div>
      ) : orders.length === 0 ? (
        <div className="card" style={{ padding: '4rem 2rem', textAlign: 'center', border: '1px solid var(--border-color)' }}>
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: '68px',
              height: '68px',
              borderRadius: '50%',
              background: '#FAF6ED',
              color: '#C59B27',
              marginBottom: '1.25rem'
            }}
          >
            <ShoppingBagIcon size={32} />
          </div>
          <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: '1.6rem', marginBottom: '0.5rem' }}>
            No orders placed yet
          </h3>
          <p style={{ color: 'var(--text-muted)', maxWidth: '460px', margin: '0 auto 1.75rem', fontSize: '0.95rem' }}>
            Explore our catalogue designs or create a custom blouse design in the studio to place your first order.
          </p>
          <div style={{ display: 'flex', gap: '1rem', justifyContent: 'center', flexWrap: 'wrap' }}>
            <Link to="/catalogue" className="btn btn-primary">
              Browse Catalogue
            </Link>
            <Link to="/studio" className="btn btn-outline">
              Open Custom Studio
            </Link>
          </div>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="card" style={{ padding: '3rem 2rem', textAlign: 'center', border: '1px solid var(--border-color)' }}>
          <p style={{ color: 'var(--text-muted)', marginBottom: '1rem' }}>
            No orders matched your current filter or search.
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveFilter('ALL');
              setSearchTerm('');
            }}
            className="btn btn-outline"
          >
            Show All Orders
          </button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {filteredOrders.map((order) => {
            const statusStyle = getStatusStyle(order.orderStatus);
            const isCancelled = order.orderStatus === 'CANCELLED';
            const canCancel = order.orderStatus === 'ORDER_PLACED' || order.orderStatus === 'PAYMENT_CONFIRMED';
            const hasSuccessfulPayment = order.paymentStatus === 'SUCCESS';
            const paidAmt =
              order.paidAmount != null
                ? order.paidAmount
                : order.paymentType === 'ADVANCE_20'
                ? Math.round(order.amount * 0.2)
                : order.amount;
            const balanceAmt =
              order.balanceAmount != null
                ? order.balanceAmount
                : Math.max(0, (order.amount || 0) - paidAmt);

            const designTitle = order.design?.name || order.customDesignName || 'Custom Blouse';
            const designImg = resolveMediaUrl(
              order.design?.imageUrl || '/static/images/design-bridal-maggam.jpg'
            );

            const presentMeasurements = order.measurement
              ? MEASUREMENT_FIELDS.filter(
                  (f) => order.measurement[f.key] !== null && order.measurement[f.key] !== undefined && order.measurement[f.key] !== ''
                )
              : [];

            return (
              <div
                key={order.id}
                className="card"
                style={{
                  padding: '1.75rem',
                  border: '1px solid var(--border-color)',
                  backgroundColor: '#FFFFFF'
                }}
              >
                {/* Header Row: Order Number, Date, Status */}
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    paddingBottom: '1rem',
                    marginBottom: '1.15rem',
                    borderBottom: '1px solid #F1F1F1'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '1.15rem', fontWeight: 700, letterSpacing: '0.02em', color: '#111111' }}>
                      #{order.orderNumber}
                    </span>
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 600,
                        padding: '0.25rem 0.7rem',
                        borderRadius: '999px',
                        backgroundColor: statusStyle.bg,
                        color: statusStyle.color
                      }}
                    >
                      {getStatusLabel(order.orderStatus)}
                    </span>
                  </div>

                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    Placed on <strong>{formatISTDateTime(order.createdAt)}</strong>
                  </div>
                </div>

                {/* Body Grid: Thumbnail + Order Details + Measurements */}
                <div
                  style={{
                    display: 'flex',
                    gap: '1.25rem',
                    flexWrap: 'wrap',
                    alignItems: 'flex-start',
                    marginBottom: '1.25rem'
                  }}
                >
                  <img
                    src={designImg}
                    alt={designTitle}
                    style={{
                      width: '88px',
                      height: '104px',
                      objectFit: 'cover',
                      border: '1px solid #EAEAEA',
                      flexShrink: 0,
                      backgroundColor: '#FAFAFA'
                    }}
                  />

                  <div style={{ flex: '1', minWidth: '240px' }}>
                    <h3 style={{ margin: '0 0 0.4rem 0', fontFamily: 'var(--font-serif)', fontSize: '1.3rem' }}>
                      {designTitle}
                    </h3>

                    {order.customDesignDetails && (
                      <p style={{ margin: '0 0 0.5rem 0', fontSize: '0.85rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                        {order.customDesignDetails}
                      </p>
                    )}

                    <div style={{ fontSize: '0.88rem', color: '#333333', lineHeight: 1.6 }}>
                      <div>
                        Total: <strong>₹{order.amount}</strong> &nbsp;•&nbsp; Paid:{' '}
                        <strong>₹{paidAmt}</strong>
                        {balanceAmt > 0 && !isCancelled && (
                          <span>
                            {' '}
                            &nbsp;•&nbsp; Balance on Delivery: <strong>₹{balanceAmt}</strong>
                          </span>
                        )}
                      </div>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                        Plan: <strong>{order.paymentType === 'ADVANCE_20' ? '20% Advance Booking' : 'Full Payment (100%)'}</strong>
                        {' • '}
                        Payment Status:{' '}
                        <strong
                          style={{
                            color:
                              order.paymentStatus === 'SUCCESS'
                                ? '#16A34A'
                                : order.paymentStatus === 'UNDER_REVIEW'
                                ? '#D97706'
                                : 'inherit'
                          }}
                        >
                          {order.paymentStatus === 'SUCCESS' ? 'PAID' : isCancelled ? 'CANCELLED' : order.paymentStatus}
                        </strong>
                        {order.transactionNumber && (
                          <span>
                            {' • '}Txn: <code>{order.transactionNumber}</code>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Saved Measurements / Sample Blouse Summary */}
                    <div
                      style={{
                        marginTop: '0.85rem',
                        padding: '0.65rem 0.9rem',
                        backgroundColor: '#FAFAFA',
                        border: '1px solid #EAEAEA',
                        fontSize: '0.8rem'
                      }}
                    >
                      {order.measurementType === 'SAMPLE_BLOUSE' ? (
                        <div style={{ color: '#92400E', fontWeight: 600 }}>
                          Fitting Method: Sample Blouse Provided by Customer
                          {order.sampleBlouseNotes ? ` (${order.sampleBlouseNotes})` : ''}
                        </div>
                      ) : presentMeasurements.length > 0 ? (
                        <div>
                          <span style={{ fontWeight: 600, color: '#111111', marginRight: '0.5rem' }}>
                            Measurements (in):
                          </span>
                          <span style={{ color: '#4B5563' }}>
                            {presentMeasurements
                              .map((f) => `${f.label}: ${order.measurement[f.key]}"`)
                              .join(' • ')}
                          </span>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>
                          Standard / Custom Fitting
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div
                  style={{
                    display: 'flex',
                    gap: '0.6rem',
                    flexWrap: 'wrap',
                    paddingTop: '1rem',
                    borderTop: '1px solid #F1F1F1'
                  }}
                >
                  <Link
                    to="/track"
                    state={{ orderNumber: order.orderNumber }}
                    className="btn btn-primary"
                    style={{
                      padding: '0.5rem 1rem',
                      fontSize: '0.82rem',
                      textDecoration: 'none',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <MapPinIcon size={14} /> Track Order
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleReorder(order)}
                    className="btn btn-outline"
                    style={{
                      padding: '0.5rem 1rem',
                      fontSize: '0.82rem',
                      borderColor: '#C59B27',
                      color: '#8B6B11',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <RefreshIcon size={14} /> Reorder with Same Measurements
                  </button>

                  <button
                    type="button"
                    onClick={() => handleDownloadInvoice(order)}
                    disabled={downloadingId === order.id}
                    className="btn btn-outline"
                    style={{
                      padding: '0.5rem 1rem',
                      fontSize: '0.82rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <DownloadIcon size={14} />
                    {downloadingId === order.id ? 'Downloading...' : 'Download Invoice'}
                  </button>

                  {(order.paymentStatus === 'SUCCESS' || order.paymentStatus === 'UNDER_REVIEW') && (
                    <Link
                      to="/success"
                      state={{ orderNumber: order.orderNumber }}
                      className="btn btn-outline"
                      style={{
                        padding: '0.5rem 1rem',
                        fontSize: '0.82rem',
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem'
                      }}
                    >
                      <ReceiptIcon size={14} /> View Receipt
                    </Link>
                  )}

                  <a
                    href={`https://wa.me/918341085629?text=Hello%20Ammaji%20Fashions,%20I%20need%20help%20with%20my%20order%20%23${order.orderNumber}`}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline"
                    style={{
                      padding: '0.5rem 1rem',
                      fontSize: '0.82rem',
                      textDecoration: 'none',
                      color: '#16A34A',
                      borderColor: '#16A34A',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '0.35rem'
                    }}
                  >
                    <WhatsAppIcon size={14} /> Help
                  </a>

                  {canCancel && (
                    <button
                      type="button"
                      onClick={() => setConfirmCancelOrder(order)}
                      className="btn btn-outline"
                      style={{
                        padding: '0.5rem 1rem',
                        fontSize: '0.82rem',
                        color: '#DC2626',
                        borderColor: '#DC2626'
                      }}
                    >
                      Cancel Order
                    </button>
                  )}
                </div>

                {/* Cancelled Notice */}
                {isCancelled && (
                  hasSuccessfulPayment ? (
                    <div
                      style={{
                        marginTop: '1rem',
                        padding: '1rem 1.25rem',
                        backgroundColor: '#FFFBEB',
                        border: '1px solid #FDE68A',
                        fontSize: '0.85rem',
                        color: '#78350F'
                      }}
                    >
                      <strong style={{ color: '#92400E' }}>
                        Refund Status: {order.refundStatus === 'REFUND_COMPLETED' ? 'Refund Completed' : 'Refund Processing'}
                      </strong>{' '}
                      — Expected within 2 business days (₹{paidAmt}).
                    </div>
                  ) : (
                    <div
                      style={{
                        marginTop: '1rem',
                        padding: '0.85rem 1rem',
                        backgroundColor: '#F9FAFB',
                        border: '1px solid #E5E7EB',
                        fontSize: '0.85rem',
                        color: '#4B5563',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem'
                      }}
                    >
                      <InfoIcon size={15} color="#6B7280" />
                      <span>Order cancelled. Any deducted payment returns within 3 days.</span>
                    </div>
                  )
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Confirm Cancellation Modal */}
      {confirmCancelOrder && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 3500,
            padding: '1rem'
          }}
        >
          <div className="card" style={{ maxWidth: '460px', width: '100%', padding: '2rem', backgroundColor: '#FFFFFF' }}>
            <h3 style={{ margin: '0 0 0.75rem 0', fontFamily: 'var(--font-serif)', fontSize: '1.5rem' }}>
              Cancel Order #{confirmCancelOrder.orderNumber}?
            </h3>
            <p style={{ fontSize: '0.92rem', color: 'var(--text-muted)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
              Are you sure you want to cancel this order?
              {confirmCancelOrder.paymentStatus === 'SUCCESS'
                ? ' If you already paid, a full refund will be initiated and sent back within 2 business days.'
                : ''}
            </p>
            <div style={{ display: 'flex', gap: '0.75rem', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setConfirmCancelOrder(null)}
                className="btn btn-outline"
                disabled={cancelling}
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                className="btn btn-primary"
                style={{ backgroundColor: '#DC2626', borderColor: '#DC2626' }}
                disabled={cancelling}
              >
                {cancelling ? 'Cancelling...' : 'Yes, Cancel Order'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Cancellation Confirmation Notice */}
      {cancellationNotice && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 3500,
            padding: '1rem'
          }}
        >
          <div className="card" style={{ maxWidth: '460px', width: '100%', padding: '2rem', backgroundColor: '#FFFFFF' }}>
            <h3 style={{ margin: '0 0 0.75rem 0', fontFamily: 'var(--font-serif)', fontSize: '1.5rem' }}>
              Order Cancelled
            </h3>
            <p style={{ fontSize: '0.92rem', color: 'var(--text-muted)', marginBottom: '1.5rem', lineHeight: 1.5 }}>
              Order #{cancellationNotice.orderNumber} has been cancelled.
              {cancellationNotice.hasRefund
                ? ` Refund of ₹${cancellationNotice.paidAmount} has been initiated.`
                : ''}
            </p>
            <button
              type="button"
              onClick={() => setCancellationNotice(null)}
              className="btn btn-primary"
              style={{ width: '100%' }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default MyOrders;
