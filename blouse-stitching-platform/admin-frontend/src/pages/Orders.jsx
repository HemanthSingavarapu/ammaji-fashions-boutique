import { useState, useEffect } from 'react';
import api from '../services/api';
import { useNavigate, useLocation } from 'react-router-dom';
import {
  ORDER_STAGES,
  getStatusLabel,
  getStatusBadgeStyle,
  getNextStage,
  formatISTDateTime
} from '../utils/orderStatus';

const NEW_STATUSES = ['ORDER_PLACED', 'PAYMENT_UNDER_REVIEW', 'PAYMENT_CONFIRMED', 'MATERIAL_AWAITING'];
const STITCHING_STATUSES = ['MATERIAL_RECEIVED', 'DESIGNING_IN_PROGRESS', 'STITCHING_IN_PROGRESS', 'QUALITY_CHECK'];
const READY_STATUSES = ['READY_FOR_DELIVERY', 'SHIPPED'];

const getLockedStatusReason = (status) => {
  if (status === 'CANCELLED') {
    return 'Order was cancelled by the customer and its status cannot be modified.';
  }
  if (status === 'DELIVERED') {
    return 'Order has already been delivered and its status is locked.';
  }
  return null;
};

function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState(null);
  const [statusNotice, setStatusNotice] = useState('');
  
  // Filters & Search
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Status Update Modal
  const [showModal, setShowModal] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [newStatus, setNewStatus] = useState('MATERIAL_RECEIVED');
  const [comment, setComment] = useState('');

  // Order Details Modal
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [detailOrder, setDetailOrder] = useState(null);

  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const f = new URLSearchParams(location.search).get('filter');
    if (f) {
      setStatusFilter(f.toUpperCase());
    }
  }, [location.search]);

  const fetchOrders = () => {
    setLoading(true);
    api.get('/admin/orders')
      .then(res => {
        setOrders((res.data || []).sort((a,b) => b.id - a.id));
        setLoading(false);
      })
      .catch(err => {
        setLoading(false);
        if(err.response?.status === 401) navigate('/login');
      });
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const showToast = (msg) => {
    setStatusNotice(msg);
    setTimeout(() => setStatusNotice(''), 3500);
  };

  const handleQuickStatusChange = async (order, nextStatusVal, customComment) => {
    if (!order || nextStatusVal === order.orderStatus) return;
    const lockedReason = getLockedStatusReason(order.orderStatus);
    if (lockedReason) {
      alert(lockedReason);
      return;
    }
    setUpdatingId(order.id);
    const stageObj = ORDER_STAGES.find(s => s.value === nextStatusVal);
    const defaultMsg = customComment || (stageObj ? `${stageObj.label}: ${stageObj.desc}.` : 'Status updated by admin');
    try {
      await api.put(`/admin/orders/${order.id}/status?status=${nextStatusVal}&comment=${encodeURIComponent(defaultMsg)}`);
      setOrders(prev => prev.map(o => o.id === order.id ? { ...o, orderStatus: nextStatusVal } : o));
      showToast(`Order #${order.orderNumber} updated to "${getStatusLabel(nextStatusVal)}"`);
      fetchOrders();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed to update status');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleUpdateClick = (order) => {
    setSelectedOrder(order);
    setNewStatus(order.orderStatus);
    setComment('');
    setShowModal(true);
  };

  const handleDetailClick = (order) => {
    setDetailOrder(order);
    setShowDetailModal(true);
  };

  const submitUpdate = () => {
    if(!selectedOrder) return;
    const lockedReason = getLockedStatusReason(selectedOrder.orderStatus);
    if (lockedReason) {
      alert(lockedReason);
      return;
    }
    const stageObj = ORDER_STAGES.find(s => s.value === newStatus);
    const finalComment = comment.trim() || (stageObj ? `${stageObj.label}: ${stageObj.desc}.` : 'Status updated by admin');

    api.put(`/admin/orders/${selectedOrder.id}/status?status=${newStatus}&comment=${encodeURIComponent(finalComment)}`)
      .then(() => {
        setShowModal(false);
        showToast(`Order #${selectedOrder.orderNumber} updated to "${getStatusLabel(newStatus)}"`);
        fetchOrders();
      })
      .catch(err => alert(err.response?.data?.detail || 'Failed to update status'));
  };

  const getWhatsAppUpdateUrl = () => {
    if (!selectedOrder) return '#';
    const rawPhone = selectedOrder.user?.mobile || '';
    const digits = rawPhone.replace(/\D/g, '');
    const phone = digits.length === 10 ? '91' + digits : digits;
    const custName = selectedOrder.user?.name || 'Customer';
    const statusText = getStatusLabel(newStatus);
    const note = comment ? `\nNote: ${comment}` : '';
    const trackingBase = (window.location.origin.includes('localhost') || window.location.origin.includes('127.0.0.1')) ? 'http://127.0.0.1:5180' : 'https://ammaji-fashions-boutique.vercel.app';
    const msg = `Hello ${custName}!\n\nYour blouse order *#${selectedOrder.orderNumber}* has been updated:\nStatus: *${statusText}*${note}\n\nTrack order: ${trackingBase}/track?orderId=${selectedOrder.orderNumber}\n\n- Ammaji Fashions`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
  };

  const handleApprovePayment = async (orderId) => {
    if (!window.confirm("Confirm payment received in bank/UPI account?")) return;
    try {
      await api.put(`/admin/orders/${orderId}/verify-payment`);
      showToast('Payment approved and confirmed.');
      fetchOrders();
      if (showDetailModal) setShowDetailModal(false);
    } catch (err) {
      alert("Failed to verify payment: " + (err.response?.data?.detail || err.message));
    }
  };

  const handleRejectPayment = async (orderId) => {
    const reason = window.prompt("Enter rejection reason:", "UTR reference not found in bank statement");
    if (!reason) return;
    try {
      await api.put(`/admin/orders/${orderId}/reject-payment?reason=${encodeURIComponent(reason)}`);
      showToast('Payment marked as rejected.');
      fetchOrders();
      if (showDetailModal) setShowDetailModal(false);
    } catch (err) {
      alert("Failed to reject payment: " + (err.response?.data?.detail || err.message));
    }
  };

  const exportToCSV = () => {
    if (orders.length === 0) {
      alert("No orders to export.");
      return;
    }
    const headers = ["Order Number", "Customer Name", "Customer Email", "Customer Phone", "Design", "Amount (INR)", "Payment Status", "Order Status", "Date (IST)"];
    const rows = orders.map(o => [
      `"${o.orderNumber || ''}"`,
      `"${o.user?.name || 'Customer'}"`,
      `"${o.user?.email || ''}"`,
      `"${o.user?.mobile || ''}"`,
      `"${o.design?.name || o.customDesignName || 'Custom Blouse'}"`,
      o.amount || 0,
      `"${o.paymentStatus || 'PENDING'}"`,
      `"${getStatusLabel(o.orderStatus)}"`,
      `"${formatISTDateTime(o.createdAt)}"`
    ]);

    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `orders_export_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const reviewCount = orders.filter(o => o.paymentStatus === 'UNDER_REVIEW').length;
  const newCount = orders.filter(o => NEW_STATUSES.includes(o.orderStatus)).length;
  const stitchingCount = orders.filter(o => STITCHING_STATUSES.includes(o.orderStatus)).length;
  const readyCount = orders.filter(o => READY_STATUSES.includes(o.orderStatus)).length;
  const deliveredCount = orders.filter(o => o.orderStatus === 'DELIVERED').length;
  const cancelledCount = orders.filter(o => o.orderStatus === 'CANCELLED').length;

  const filteredOrders = orders.filter(order => {
    const q = searchTerm.trim().toLowerCase();
    const matchesSearch = !q ||
      (order.orderNumber && order.orderNumber.toLowerCase().includes(q)) ||
      (order.transactionNumber && order.transactionNumber.toLowerCase().includes(q)) ||
      (order.user?.name && order.user.name.toLowerCase().includes(q)) ||
      (order.user?.mobile && order.user.mobile.includes(q)) ||
      ((order.design?.name || order.customDesignName || '').toLowerCase().includes(q));
    
    if (!matchesSearch) return false;
    if (statusFilter === 'ALL') return true;
    if (statusFilter === 'REVIEW') return order.paymentStatus === 'UNDER_REVIEW';
    if (statusFilter === 'NEW') return NEW_STATUSES.includes(order.orderStatus);
    if (statusFilter === 'STITCHING') return STITCHING_STATUSES.includes(order.orderStatus);
    if (statusFilter === 'READY') return READY_STATUSES.includes(order.orderStatus);
    return order.orderStatus === statusFilter;
  });

  return (
    <div className="page-content">
      {/* Top Header */}
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem'}}>
        <div>
          <h1 className="page-title" style={{margin: 0, fontWeight: 700}}>Orders</h1>
          <p style={{color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem'}}>
            Identify customer orders easily and update stages in one click.
          </p>
        </div>
        <div style={{display: 'flex', gap: '0.75rem'}}>
          <button className="btn btn-outline" onClick={fetchOrders} title="Refresh orders">
            Refresh
          </button>
          <button className="btn btn-primary" onClick={exportToCSV}>
            Export CSV
          </button>
        </div>
      </div>

      {statusNotice && (
        <div style={{
          backgroundColor: '#F0FDF4',
          border: '1px solid #BBF7D0',
          color: '#166534',
          padding: '0.75rem 1.15rem',
          borderRadius: '8px',
          marginBottom: '1.15rem',
          fontSize: '0.88rem',
          fontWeight: 600
        }}>
          ✓ {statusNotice}
        </div>
      )}

      {/* Search and Status Tabs */}
      <div className="card" style={{padding: '1rem 1.25rem', marginBottom: '1.25rem'}}>
        <div style={{display: 'flex', gap: '1rem', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between'}}>
          <div style={{position: 'relative', flex: '1', minWidth: '250px'}}>
            <input 
              id="admin-order-search"
              name="orderSearch"
              aria-label="Search orders by order number, customer name, design, or phone"
              type="text" 
              placeholder="Search Order #, UTR, Customer, Phone, or Design..."
              value={searchTerm}
              onChange={e => setSearchTerm(e.target.value)}
              style={{
                width: '100%', 
                padding: '0.6rem 2rem 0.6rem 0.9rem', 
                border: '1px solid var(--border)', 
                borderRadius: '8px',
                fontSize: '0.88rem'
              }}
            />
            {searchTerm && (
              <button 
                onClick={() => setSearchTerm('')} 
                style={{position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#999'}}
              >
                ✕
              </button>
            )}
          </div>

          <div style={{display: 'flex', gap: '0.45rem', flexWrap: 'wrap'}}>
            {[
              { key: 'ALL', label: `All (${orders.length})` },
              ...(reviewCount > 0 ? [{ key: 'REVIEW', label: `Verify UTR (${reviewCount})`, urgent: true }] : []),
              { key: 'NEW', label: `New (${newCount})` },
              { key: 'STITCHING', label: `In Stitching (${stitchingCount})` },
              { key: 'READY', label: `Ready / Out (${readyCount})` },
              { key: 'DELIVERED', label: `Delivered (${deliveredCount})` },
              { key: 'CANCELLED', label: `Cancelled (${cancelledCount})` }
            ].map(tab => (
              <button 
                key={tab.key}
                onClick={() => setStatusFilter(tab.key)}
                style={{
                  padding: '0.4rem 0.85rem',
                  fontSize: '0.8rem',
                  borderRadius: '999px',
                  border: statusFilter === tab.key
                    ? `1px solid ${tab.urgent ? '#B45309' : 'var(--primary)'}`
                    : `1px solid ${tab.urgent ? '#F59E0B' : 'var(--border)'}`,
                  background: statusFilter === tab.key
                    ? (tab.urgent ? '#B45309' : 'var(--primary)')
                    : (tab.urgent ? '#FEF3C7' : '#fff'),
                  color: statusFilter === tab.key
                    ? '#fff'
                    : (tab.urgent ? '#92400E' : 'var(--text-main)'),
                  cursor: 'pointer',
                  fontWeight: tab.urgent ? 700 : 500
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>
      
      {/* Orders Table */}
      <div className="card" style={{padding: 0, overflow: 'hidden'}}>
        {loading ? (
          <p style={{padding: '2.5rem', textAlign: 'center', color: 'var(--text-muted)'}}>Loading orders...</p>
        ) : filteredOrders.length === 0 ? (
          <div style={{textAlign: 'center', padding: '3rem 1rem'}}>
            <p style={{fontWeight: 600, marginBottom: '0.5rem'}}>No orders found</p>
            <p style={{color: 'var(--text-muted)', fontSize: '0.88rem', marginBottom: '1rem'}}>Try switching status filters or clearing your search.</p>
            {(searchTerm || statusFilter !== 'ALL') && (
              <button className="btn btn-outline" onClick={() => { setSearchTerm(''); setStatusFilter('ALL'); }}>
                Show All Orders
              </button>
            )}
          </div>
        ) : (
          <div style={{overflowX: 'auto'}}>
            <table className="table">
              <thead>
                <tr>
                  <th>Order &amp; Placed Time</th>
                  <th>Customer</th>
                  <th>Design &amp; Fit</th>
                  <th>Payment</th>
                  <th>Current Stage (Quick Update)</th>
                  <th style={{textAlign: 'right'}}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredOrders.map(order => {
                  const st = getStatusBadgeStyle(order.orderStatus);
                  const nextStage = getNextStage(order.orderStatus);
                  const isBusy = updatingId === order.id;

                  return (
                    <tr key={order.id}>
                      <td>
                        <button
                          type="button"
                          onClick={() => handleDetailClick(order)}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            color: '#111827',
                            fontWeight: 700,
                            fontSize: '0.92rem',
                            cursor: 'pointer',
                            textDecoration: 'underline'
                          }}
                          title="View full order details"
                        >
                          #{order.orderNumber}
                        </button>
                        <div style={{fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '2px'}}>
                          {formatISTDateTime(order.createdAt)}
                        </div>
                      </td>

                      <td>
                        <div style={{fontWeight: 600}}>{order.user?.name || 'Customer'}</div>
                        <div style={{fontSize: '0.78rem', color: 'var(--text-muted)'}}>
                          {order.user?.mobile || order.user?.email || 'No contact'}
                        </div>
                      </td>

                      <td>
                        <div style={{fontWeight: 500}}>{order.design?.name || order.customDesignName || 'Custom Blouse'}</div>
                        <div style={{display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginTop: '0.25rem'}}>
                          {order.courierOption === 'BOUTIQUE' && (
                            <span style={{fontSize: '0.7rem', background: '#F3E8FF', color: '#6B21A8', padding: '0.12rem 0.45rem', borderRadius: '4px', fontWeight: 600}}>
                              Home Pickup
                            </span>
                          )}
                          {(order.measurementType === 'SAMPLE_BLOUSE' || order.specialInstructions?.includes('SAMPLE BLOUSE')) && (
                            <span style={{fontSize: '0.7rem', background: '#FEF3C7', color: '#92400E', padding: '0.12rem 0.45rem', borderRadius: '4px', fontWeight: 600}}>
                              Sample Blouse
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        <div style={{fontWeight: 700}}>₹{order.amount}</div>
                        {order.paymentStatus === 'SUCCESS' ? (
                          <span className="badge badge-success" style={{marginTop: '3px'}}>Paid</span>
                        ) : order.paymentStatus === 'UNDER_REVIEW' ? (
                          <div style={{marginTop: '3px'}}>
                            <span className="badge" style={{background: '#FEF3C7', color: '#92400E'}}>Review Needed</span>
                            {order.transactionNumber && (
                              <div style={{fontSize: '0.7rem', fontFamily: 'monospace', color: '#92400E', marginTop: '2px'}}>
                                UTR: {order.transactionNumber}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="badge badge-warning" style={{marginTop: '3px'}}>
                            {order.paymentStatus || 'Pending'}
                          </span>
                        )}
                      </td>

                      <td>
                        <div style={{display: 'flex', flexDirection: 'column', gap: '0.4rem', alignItems: 'flex-start'}}>
                          {getLockedStatusReason(order.orderStatus) ? (
                            <>
                              <span
                                style={{
                                  padding: '0.35rem 0.65rem',
                                  borderRadius: '6px',
                                  border: `1px solid ${st.border}`,
                                  backgroundColor: st.bg,
                                  color: st.color,
                                  fontWeight: 700,
                                  fontSize: '0.8rem',
                                  display: 'inline-block'
                                }}
                              >
                                {order.orderStatus === 'CANCELLED' ? 'Cancelled (Locked)' : 'Delivered (Locked)'}
                              </span>
                              <span style={{fontSize: '0.72rem', color: st.color}}>
                                {order.orderStatus === 'CANCELLED'
                                  ? 'Cancelled by customer — cannot modify'
                                  : 'Order delivered — status locked'}
                              </span>
                            </>
                          ) : (
                            <>
                              <select
                                aria-label={`Change stage for ${order.orderNumber}`}
                                value={order.orderStatus}
                                disabled={isBusy}
                                onChange={(e) => handleQuickStatusChange(order, e.target.value)}
                                style={{
                                  padding: '0.35rem 0.6rem',
                                  borderRadius: '6px',
                                  border: `1px solid ${st.border}`,
                                  backgroundColor: st.bg,
                                  color: st.color,
                                  fontWeight: 600,
                                  fontSize: '0.8rem',
                                  cursor: 'pointer'
                                }}
                              >
                                {ORDER_STAGES.map(stage => (
                                  <option key={stage.value} value={stage.value} style={{background: '#fff', color: '#111'}}>
                                    {stage.label}
                                  </option>
                                ))}
                              </select>

                              {nextStage && (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleQuickStatusChange(order, nextStage.value)}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    padding: 0,
                                    fontSize: '0.74rem',
                                    color: '#2563EB',
                                    fontWeight: 600,
                                    cursor: 'pointer'
                                  }}
                                >
                                  {isBusy ? 'Saving...' : `Next → ${nextStage.label}`}
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>

                      <td style={{textAlign: 'right'}}>
                        <div style={{display: 'inline-flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'flex-end'}}>
                          {!getLockedStatusReason(order.orderStatus) && order.paymentStatus === 'UNDER_REVIEW' && (
                            <>
                              <button 
                                className="btn btn-primary" 
                                onClick={() => handleApprovePayment(order.id)}
                                style={{padding: '0.35rem 0.6rem', fontSize: '0.75rem', backgroundColor: '#16A34A', borderColor: '#16A34A'}}
                              >
                                Approve
                              </button>
                              <button 
                                className="btn btn-outline" 
                                onClick={() => handleRejectPayment(order.id)}
                                style={{padding: '0.35rem 0.55rem', fontSize: '0.75rem', borderColor: '#DC2626', color: '#DC2626'}}
                              >
                                Reject
                              </button>
                            </>
                          )}
                          <button 
                            className="btn btn-outline" 
                            onClick={() => handleDetailClick(order)}
                            style={{padding: '0.35rem 0.65rem', fontSize: '0.78rem'}}
                          >
                            Details
                          </button>
                          {!getLockedStatusReason(order.orderStatus) && (
                            <button 
                              className="btn btn-primary" 
                              onClick={() => handleUpdateClick(order)}
                              style={{padding: '0.35rem 0.7rem', fontSize: '0.78rem'}}
                            >
                              Note / WA
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* UPDATE STATUS & NOTE MODAL */}
      {showModal && (
        <div style={{position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem'}}>
          <div className="card" style={{width: '500px', maxWidth: '100%', margin: 0, maxHeight: '90vh', overflowY: 'auto'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem'}}>
              <h3 style={{margin: 0}}>Update Order #{selectedOrder?.orderNumber}</h3>
              <button onClick={() => setShowModal(false)} style={{background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer'}}>✕</button>
            </div>

            <div style={{marginTop: '1.15rem', marginBottom: '1rem'}}>
              {getLockedStatusReason(selectedOrder?.orderStatus) && (
                <div style={{
                  background: selectedOrder?.orderStatus === 'DELIVERED' ? '#DCFCE7' : '#FEE2E2',
                  border: `1px solid ${selectedOrder?.orderStatus === 'DELIVERED' ? '#BBF7D0' : '#FECACA'}`,
                  color: selectedOrder?.orderStatus === 'DELIVERED' ? '#166534' : '#991B1B',
                  padding: '0.65rem 0.85rem',
                  borderRadius: '6px',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  marginBottom: '0.85rem'
                }}>
                  {getLockedStatusReason(selectedOrder?.orderStatus)}
                </div>
              )}
              <label htmlFor="admin-order-stage" style={{display: 'block', marginBottom: '0.45rem', fontWeight: 600, fontSize: '0.88rem'}}>Order Stage</label>
              <select 
                id="admin-order-stage"
                name="orderStatus"
                value={newStatus} 
                disabled={Boolean(getLockedStatusReason(selectedOrder?.orderStatus))}
                onChange={e=>setNewStatus(e.target.value)} 
                style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '6px', fontSize: '0.92rem'}}
              >
                {ORDER_STAGES.map(s => (
                  <option key={s.value} value={s.value}>{s.label} — {s.desc}</option>
                ))}
              </select>
            </div>

            <div style={{marginBottom: '1rem'}}>
              <div style={{fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '0.4rem'}}>Quick notes:</div>
              <div style={{display: 'flex', gap: '0.4rem', flexWrap: 'wrap'}}>
                {[
                  "Cloth received & checked.",
                  "Cutting started for your measurements.",
                  "Stitching & embroidery in progress.",
                  "Final check done & packed.",
                  "Out for delivery today."
                ].map((txt, idx) => (
                  <button 
                    key={idx} 
                    type="button" 
                    onClick={() => setComment(txt)}
                    style={{fontSize: '0.75rem', padding: '0.25rem 0.55rem', background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '6px', cursor: 'pointer'}}
                  >
                    {txt}
                  </button>
                ))}
              </div>
            </div>

            <div style={{marginBottom: '1.25rem'}}>
              <label htmlFor="admin-order-comment" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 600, fontSize: '0.88rem'}}>Note for Customer</label>
              <textarea 
                id="admin-order-comment"
                name="orderComment"
                value={comment} 
                onChange={e=>setComment(e.target.value)} 
                style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '6px', fontSize: '0.9rem'}} 
                rows="3" 
                placeholder="Write a note (optional)..."
              ></textarea>
            </div>

            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap'}}>
              {selectedOrder?.user?.mobile ? (
                <a 
                  href={getWhatsAppUpdateUrl()} 
                  target="_blank" 
                  rel="noreferrer"
                  className="btn btn-outline" 
                  style={{color: '#16A34A', borderColor: '#16A34A', padding: '0.45rem 0.85rem', fontSize: '0.82rem', textDecoration: 'none'}}
                >
                  Send WhatsApp Update
                </a>
              ) : <div />}
              <div style={{display: 'flex', gap: '0.6rem'}}>
                <button className="btn btn-outline" onClick={() => setShowModal(false)}>Close</button>
                {!getLockedStatusReason(selectedOrder?.orderStatus) && (
                  <button className="btn btn-primary" onClick={submitUpdate}>Save Update</button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ORDER DETAILS MODAL */}
      {showDetailModal && detailOrder && (
        <div style={{position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000}}>
          <div className="card" style={{width: '600px', maxWidth: '90%', margin: '0', maxHeight: '90vh', overflowY: 'auto'}}>
            <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--border)', paddingBottom: '0.75rem'}}>
              <h3 style={{margin: 0}}>Order Details #{detailOrder.orderNumber}</h3>
              <button onClick={() => setShowDetailModal(false)} style={{background: 'none', border: 'none', fontSize: '1.2rem', cursor: 'pointer'}}>✕</button>
            </div>

            <div style={{padding: '1.5rem 0', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.25rem'}}>
              <div>
                <div style={{fontSize: '0.8rem', color: 'var(--text-muted)'}}>CUSTOMER</div>
                <div style={{fontWeight: 600, marginTop: '0.2rem'}}>{detailOrder.user?.name || 'Customer'}</div>
                <div style={{fontSize: '0.85rem'}}>{detailOrder.user?.email}</div>
                <div style={{fontSize: '0.85rem'}}>{detailOrder.user?.mobile}</div>
              </div>
              <div>
                <div style={{fontSize: '0.8rem', color: 'var(--text-muted)'}}>BILLING & STATUS</div>
                <div style={{fontWeight: 600, marginTop: '0.2rem'}}>Total: ₹{detailOrder.amount} (Excl. Courier)</div>
                <div style={{fontSize: '0.85rem'}}>Plan: <strong>{detailOrder.paymentType === 'ADVANCE_20' ? '20% Advance' : 'Full Payment'}</strong></div>
                <div style={{fontSize: '0.85rem'}}>Paid: <strong>₹{detailOrder.paidAmount != null ? detailOrder.paidAmount : (detailOrder.paymentType === 'ADVANCE_20' ? Math.round(detailOrder.amount * 0.20) : detailOrder.amount)}</strong> | Balance: <strong>₹{detailOrder.balanceAmount != null ? detailOrder.balanceAmount : 0}</strong></div>
                <div style={{fontSize: '0.85rem'}}>Txn Ref: <code style={{color: 'var(--primary)'}}>{detailOrder.transactionNumber || 'N/A'}</code></div>
                <div style={{fontSize: '0.85rem'}}>Status: <strong>{getStatusLabel(detailOrder.orderStatus)}</strong></div>
                {detailOrder.refundStatus && (
                  <div style={{fontSize: '0.85rem', color: '#B45309', fontWeight: 600}}>Refund: {detailOrder.refundStatus}</div>
                )}
              </div>

              {!getLockedStatusReason(detailOrder.orderStatus) && detailOrder.paymentStatus === 'UNDER_REVIEW' && (
                <div style={{gridColumn: '1 / -1', background: '#FEFCE8', border: '1px solid #FEF08A', borderRadius: '6px', padding: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.75rem'}}>
                  <div>
                    <div style={{fontWeight: 700, color: '#854D0E', fontSize: '0.95rem'}}>
                      ⏳ Payment Verification Required
                    </div>
                    <div style={{fontSize: '0.85rem', color: '#A16207', marginTop: '0.2rem'}}>
                      Customer submitted 12-digit UPI UTR: <strong style={{fontFamily: 'monospace', fontSize: '1.05rem', color: '#1E3A8A'}}>{detailOrder.transactionNumber}</strong>
                    </div>
                    <div style={{fontSize: '0.8rem', color: '#713F12', marginTop: '0.1rem'}}>
                      Expected in linked bank / UPI account: <strong>₹{detailOrder.paidAmount}</strong>
                    </div>
                  </div>
                  <div style={{display: 'flex', gap: '0.5rem'}}>
                    <button 
                      onClick={() => handleApprovePayment(detailOrder.id)} 
                      className="btn btn-primary" 
                      style={{backgroundColor: '#16A34A', borderColor: '#16A34A', padding: '0.5rem 1rem', fontSize: '0.85rem'}}
                    >
                      ✓ Approve Payment
                    </button>
                    <button 
                      onClick={() => handleRejectPayment(detailOrder.id)} 
                      className="btn btn-outline" 
                      style={{borderColor: '#DC2626', color: '#DC2626', padding: '0.5rem 1rem', fontSize: '0.85rem'}}
                    >
                      ✗ Reject
                    </button>
                  </div>
                </div>
              )}

              <div style={{gridColumn: '1 / -1', borderTop: '1px solid var(--border)', paddingTop: '1rem'}}>
                <div style={{fontSize: '0.8rem', color: 'var(--text-muted)'}}>DESIGN / PRODUCT</div>
                <div style={{fontWeight: 600, marginTop: '0.2rem'}}>{detailOrder.design?.name || detailOrder.customDesignName || 'Custom Style'}</div>
                {detailOrder.customDesignDetails && <p style={{fontSize: '0.85rem', color: '#555', marginTop: '0.25rem'}}>{detailOrder.customDesignDetails}</p>}
              </div>

              <div style={{gridColumn: '1 / -1'}}>
                <div style={{fontSize: '0.8rem', color: 'var(--text-muted)'}}>FITTING & MEASUREMENTS</div>
                {(detailOrder.measurementType === 'SAMPLE_BLOUSE' || detailOrder.specialInstructions?.includes('SAMPLE BLOUSE')) ? (
                  <div style={{background: '#FFFBEB', padding: '0.85rem 1rem', borderRadius: '6px', fontSize: '0.9rem', color: '#B45309', border: '1px solid #FDE68A', marginTop: '0.35rem'}}>
                    <strong>📦 Sample Blouse Provided by Customer</strong>
                    {detailOrder.sampleBlouseNotes && (
                      <div style={{marginTop: '0.35rem', color: '#78350F', fontSize: '0.85rem'}}>
                        <strong>Customer Adjustment Notes:</strong> {detailOrder.sampleBlouseNotes}
                      </div>
                    )}
                    <div style={{marginTop: '0.25rem', fontSize: '0.8rem', color: '#92400E', fontStyle: 'italic'}}>
                      Master cutter should replicate fit from sample blouse and record dimensions.
                    </div>
                  </div>
                ) : detailOrder.measurement && typeof detailOrder.measurement === 'object' ? (
                  <div style={{background: '#F8FAFC', padding: '0.85rem 1rem', borderRadius: '6px', fontSize: '0.85rem', marginTop: '0.35rem', border: '1px solid #E2E8F0', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: '0.5rem'}}>
                    {[
                      ['Bust', detailOrder.measurement.bust],
                      ['Waist', detailOrder.measurement.waist],
                      ['Shoulder', detailOrder.measurement.shoulder],
                      ['Length', detailOrder.measurement.blouseLength],
                      ['Sleeve', detailOrder.measurement.sleeveLength],
                      ['Armhole', detailOrder.measurement.armhole],
                      ['Front Neck', detailOrder.measurement.frontNeck],
                      ['Back Neck', detailOrder.measurement.backNeck]
                    ].filter(([, val]) => val !== null && val !== undefined && val !== '').map(([label, val]) => (
                      <div key={label}>
                        <span style={{color: 'var(--text-muted)'}}>{label}: </span>
                        <strong>{val}&quot;</strong>
                      </div>
                    ))}
                    {detailOrder.measurement.otherMeasurements && (
                      <div style={{gridColumn: '1 / -1', marginTop: '0.25rem', color: '#475569'}}>
                        <strong>Notes:</strong> {detailOrder.measurement.otherMeasurements}
                      </div>
                    )}
                  </div>
                ) : (
                  <div style={{background: '#F8FAFC', padding: '0.75rem', borderRadius: '6px', fontSize: '0.85rem', marginTop: '0.35rem', border: '1px solid #E2E8F0'}}>
                    {detailOrder.measurement || 'Standard Size'}
                  </div>
                )}
              </div>

              <div style={{gridColumn: '1 / -1'}}>
                <div style={{fontSize: '0.8rem', color: 'var(--text-muted)'}}>DELIVERY &amp; PICKUP ADDRESS</div>
                {(detailOrder.recipientName || detailOrder.recipientMobile) && (
                  <div style={{fontSize: '0.86rem', fontWeight: 600, marginTop: '0.35rem', color: 'var(--text-main)'}}>
                    Recipient: {detailOrder.recipientName || detailOrder.user?.name || 'Customer'}
                    {detailOrder.recipientMobile ? ` • ${detailOrder.recipientMobile}` : ''}
                  </div>
                )}
                <div style={{background: '#F9FAFB', padding: '0.75rem', borderRadius: '4px', fontSize: '0.85rem', marginTop: '0.35rem', border: '1px solid #E5E7EB'}}>
                  {detailOrder.deliveryAddress || 'Address on file'}
                </div>
              </div>

              {detailOrder.specialInstructions && (
                <div style={{gridColumn: '1 / -1'}}>
                  <div style={{fontSize: '0.8rem', color: 'var(--text-muted)'}}>SPECIAL CUSTOMIZATION NOTES</div>
                  <div style={{background: '#FFFBEB', padding: '0.75rem', borderRadius: '4px', fontSize: '0.85rem', color: '#92400E', marginTop: '0.35rem', border: '1px solid #FDE68A'}}>
                    {detailOrder.specialInstructions}
                  </div>
                </div>
              )}
            </div>

            <div style={{display: 'flex', justifyContent: 'flex-end', gap: '0.65rem', borderTop: '1px solid var(--border)', paddingTop: '1rem', flexWrap: 'wrap'}}>
              <a 
                href={`${api.defaults.baseURL || '/api'}/orders/${detailOrder.id}/job-card`}
                target="_blank" 
                rel="noreferrer"
                className="btn btn-outline"
                style={{textDecoration: 'none'}}
              >
                Job Card (PDF)
              </a>
              <a 
                href={`${api.defaults.baseURL || '/api'}/orders/${detailOrder.id}/invoice`}
                target="_blank" 
                rel="noreferrer"
                className="btn btn-outline"
                style={{textDecoration: 'none'}}
              >
                Invoice (PDF)
              </a>
              {!getLockedStatusReason(detailOrder.orderStatus) && (
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => {
                    setShowDetailModal(false);
                    handleUpdateClick(detailOrder);
                  }}
                >
                  Update Stage / Note
                </button>
              )}
              <button className="btn btn-primary" onClick={() => setShowDetailModal(false)}>Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default Orders;
