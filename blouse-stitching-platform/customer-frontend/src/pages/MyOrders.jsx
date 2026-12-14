import { useContext, useEffect, useState, useCallback } from 'react';
import { AuthContext } from '../context/AuthContext';
import { Navigate, Link, useNavigate } from 'react-router-dom';
import {
  ArrowLeftIcon,
  ShoppingBagIcon,
  AlertCircleIcon,
  SearchIcon
} from '../components/Icons';
import MinimalOrderCard from '../components/MinimalOrderCard';
import api from '../services/api';
import { useStorefrontSync } from '../utils/realtime';

function MyOrders() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeFilter, setActiveFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');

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
          onClick={() => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/'))}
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
            <div style={{ background: 'var(--bg-surface-elevated)', padding: '0.65rem 1.1rem', border: '1px solid var(--border-color)', borderRadius: '10px', textAlign: 'center', minWidth: '90px' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Total</span>
              <strong style={{ display: 'block', fontSize: '1.2rem', color: 'var(--text-main)' }}>{orders.length}</strong>
            </div>
            <div style={{ background: 'var(--bg-surface-elevated)', padding: '0.65rem 1.1rem', border: '1px solid var(--border-color)', borderRadius: '10px', textAlign: 'center', minWidth: '90px' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Active</span>
              <strong style={{ display: 'block', fontSize: '1.2rem', color: 'var(--gold-text)' }}>{activeCount}</strong>
            </div>
            <div style={{ background: 'var(--bg-surface-elevated)', padding: '0.65rem 1.1rem', border: '1px solid var(--border-color)', borderRadius: '10px', textAlign: 'center', minWidth: '90px' }}>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Delivered</span>
              <strong style={{ display: 'block', fontSize: '1.2rem', color: 'var(--success-color)' }}>{deliveredCount}</strong>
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
                padding: '0.45rem 1rem',
                fontSize: '0.8rem',
                borderRadius: '999px'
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
              background: 'var(--cream-surface)',
              border: '1px solid var(--cream-border)',
              color: 'var(--gold-text)',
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
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
          {filteredOrders.map((order) => (
            <MinimalOrderCard
              key={order.id}
              order={order}
              onCancelClick={setConfirmCancelOrder}
              onError={setError}
              onRefresh={fetchOrders}
            />
          ))}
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
          <div className="card" style={{ maxWidth: '460px', width: '100%', padding: '2rem', backgroundColor: 'var(--bg-surface)', color: 'var(--text-main)' }}>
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
          <div className="card" style={{ maxWidth: '460px', width: '100%', padding: '2rem', backgroundColor: 'var(--bg-surface)', color: 'var(--text-main)' }}>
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
