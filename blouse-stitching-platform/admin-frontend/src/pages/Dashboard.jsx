import { useState, useEffect } from 'react';
import api from '../services/api';
import { useNavigate, Link } from 'react-router-dom';
import { getStatusLabel, getStatusBadgeStyle, formatISTDateTime } from '../utils/orderStatus';

function Dashboard() {
  const [orders, setOrders] = useState([]);
  const [stats, setStats] = useState({ 
    total: 0, 
    newOrders: 0,
    inProgress: 0, 
    completed: 0, 
    revenue: 0,
    aov: 0,
    cancelled: 0,
    reviewNeeded: 0,
    statusBreakdown: {}
  });
  const [loading, setLoading] = useState(true);
  const navigate = useNavigate();

  useEffect(() => {
    if (!sessionStorage.getItem('adminToken') && !localStorage.getItem('adminToken')) {
        navigate('/login');
        return;
    }

    api.get('/admin/orders')
      .then(res => {
        const data = res.data || [];
        
        let newOrders = 0;
        let inProgress = 0;
        let completed = 0;
        let cancelled = 0;
        let revenue = 0;
        let paidCount = 0;
        let reviewNeeded = 0;
        const statusMap = {};
        
        data.forEach(order => {
          const status = order.orderStatus || 'ORDER_PLACED';
          statusMap[status] = (statusMap[status] || 0) + 1;

          if (status === 'DELIVERED') {
            completed += 1;
          } else if (status === 'CANCELLED') {
            cancelled += 1;
          } else {
            inProgress += 1;
            if (['ORDER_PLACED', 'PAYMENT_CONFIRMED', 'MATERIAL_AWAITING'].includes(status)) {
              newOrders += 1;
            }
          }

          if (order.paymentStatus === 'UNDER_REVIEW') {
            reviewNeeded += 1;
          }
          if (order.paymentStatus === 'SUCCESS') {
            revenue += (order.amount || 0);
            paidCount += 1;
          }
        });

        const aov = paidCount > 0 ? Math.round(revenue / paidCount) : 0;

        setStats({
          total: data.length,
          newOrders,
          inProgress,
          completed,
          cancelled,
          revenue,
          aov,
          reviewNeeded,
          statusBreakdown: statusMap
        });
        
        const sorted = [...data].sort((a,b) => b.id - a.id).slice(0, 6);
        setOrders(sorted);
        setLoading(false);
      })
      .catch(err => {
        if(err.response?.status === 401 || err.response?.status === 403) navigate('/login');
        console.error(err);
        setLoading(false);
      });
  }, [navigate]);

  if (loading) return <div className="page-content" style={{textAlign: 'center', padding: '3rem', color: 'var(--text-muted)'}}>Loading dashboard...</div>;

  const completionRate = stats.total > 0 ? Math.round((stats.completed / stats.total) * 100) : 0;

  return (
    <div className="page-content">
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem'}}>
        <div>
          <h1 className="page-title" style={{margin: 0, fontWeight: 700}}>Dashboard</h1>
          <p style={{color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem'}}>
            Quick overview of new orders, tailoring work, and store sales.
          </p>
        </div>
        <div style={{display: 'flex', gap: '0.75rem', flexWrap: 'wrap'}}>
          <Link to="/orders" className="btn btn-outline" style={{textDecoration: 'none'}}>
            Manage Orders
          </Link>
          <Link to="/custom-studio" className="btn btn-outline" style={{textDecoration: 'none'}}>
            Custom Studio
          </Link>
          <Link to="/designs" className="btn btn-primary" style={{textDecoration: 'none'}}>
            + Add Design
          </Link>
        </div>
      </div>

      {/* Attention Needed Banner */}
      {(stats.newOrders > 0 || stats.reviewNeeded > 0) && (
        <div
          style={{
            backgroundColor: '#FFFBEB',
            border: '1px solid #FDE68A',
            borderRadius: 'var(--radius)',
            padding: '0.9rem 1.25rem',
            marginBottom: '1.5rem',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '0.75rem'
          }}
        >
          <div style={{fontSize: '0.9rem', color: '#92400E'}}>
            <strong>Needs Attention:</strong>{' '}
            {stats.newOrders > 0 && <span>{stats.newOrders} new order(s) waiting to start</span>}
            {stats.newOrders > 0 && stats.reviewNeeded > 0 && <span> • </span>}
            {stats.reviewNeeded > 0 && <span>{stats.reviewNeeded} payment(s) waiting for check</span>}
          </div>
          <Link
            to={stats.reviewNeeded > 0 ? '/orders?filter=REVIEW' : '/orders'}
            className="btn btn-primary"
            style={{padding: '0.4rem 0.9rem', fontSize: '0.8rem', textDecoration: 'none'}}
          >
            {stats.reviewNeeded > 0 ? 'Verify Payments →' : 'Open Orders →'}
          </Link>
        </div>
      )}
      
      {/* 4 Clean Summary Cards */}
      <div className="grid-cards">
        <div className="stat-card">
          <div className="stat-title">Total Orders</div>
          <div className="stat-value">{stats.total}</div>
          <div style={{fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.4rem'}}>
            All customer blouse orders
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-title">In Progress</div>
          <div className="stat-value" style={{color: '#1D4ED8'}}>{stats.inProgress}</div>
          <div style={{fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.4rem'}}>
            {stats.newOrders} new • {Math.max(0, stats.inProgress - stats.newOrders)} in stitching
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-title">Delivered</div>
          <div className="stat-value" style={{color: 'var(--success)'}}>{stats.completed}</div>
          <div style={{fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.4rem'}}>
            {completionRate}% completed
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-title">Confirmed Sales</div>
          <div className="stat-value">₹{stats.revenue.toLocaleString('en-IN')}</div>
          <div style={{fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '0.4rem'}}>
            Avg order ₹{stats.aov.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Stage Breakdown Card */}
      <div className="card">
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.15rem'}}>
          <h3 style={{fontSize: '1.05rem', margin: 0}}>Current Work Breakdown</h3>
          <span style={{fontSize: '0.8rem', color: 'var(--text-muted)'}}>Live counts by stage</span>
        </div>

        <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.85rem'}}>
          {[
            { label: 'New / Waiting Cloth', count: stats.newOrders, color: '#A855F7', bg: 'rgba(168, 85, 247, 0.1)' },
            { label: 'Cloth Received', count: stats.statusBreakdown['MATERIAL_RECEIVED'] || 0, color: '#3B82F6', bg: 'rgba(59, 130, 246, 0.1)' },
            { label: 'Cutting & Stitching', count: (stats.statusBreakdown['DESIGNING_IN_PROGRESS'] || 0) + (stats.statusBreakdown['STITCHING_IN_PROGRESS'] || 0), color: '#2563EB', bg: 'rgba(37, 99, 235, 0.1)' },
            { label: 'Ready / Out', count: (stats.statusBreakdown['READY_FOR_DELIVERY'] || 0) + (stats.statusBreakdown['SHIPPED'] || 0), color: '#D97706', bg: 'rgba(217, 119, 6, 0.12)' },
            { label: 'Delivered', count: stats.completed, color: '#16A34A', bg: 'rgba(22, 163, 74, 0.12)' }
          ].map((stage, i) => (
            <div key={i} style={{padding: '0.85rem 1rem', borderRadius: '8px', backgroundColor: stage.bg, border: '1px solid var(--border)'}}>
              <div style={{fontSize: '1.4rem', fontWeight: 700, color: stage.color}}>{stage.count}</div>
              <div style={{fontSize: '0.8rem', color: 'var(--text-main)', fontWeight: 500, marginTop: '0.2rem'}}>{stage.label}</div>
            </div>
          ))}
        </div>
      </div>
      
      {/* Recent Orders Table */}
      <div className="card">
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem'}}>
          <h3 style={{margin: 0, fontSize: '1.05rem'}}>Recent Orders</h3>
          <Link to="/orders" style={{color: 'var(--primary)', textDecoration: 'none', fontSize: '0.88rem', fontWeight: 600}}>
            View All ({stats.total}) →
          </Link>
        </div>
        
        <div style={{overflowX: 'auto'}}>
          {orders.length === 0 ? (
            <p style={{padding: '1.5rem', textAlign: 'center', color: 'var(--text-muted)'}}>No orders yet.</p>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Design</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th style={{textAlign: 'right'}}>Action</th>
                </tr>
              </thead>
              <tbody>
                {orders.map(order => {
                  const st = getStatusBadgeStyle(order.orderStatus);
                  return (
                    <tr key={order.id}>
                      <td>
                        <strong>#{order.orderNumber}</strong>
                        <div style={{fontSize: '0.75rem', color: 'var(--text-muted)'}}>{formatISTDateTime(order.createdAt)}</div>
                      </td>
                      <td>
                        <div style={{fontWeight: 600}}>{order.user?.name || 'Customer'}</div>
                        <div style={{fontSize: '0.78rem', color: 'var(--text-muted)'}}>{order.user?.mobile || order.user?.email || ''}</div>
                      </td>
                      <td>{order.design?.name || order.customDesignName || 'Custom Blouse'}</td>
                      <td><strong>₹{order.amount}</strong></td>
                      <td>
                        <span className="badge" style={{backgroundColor: st.bg, color: st.color}}>
                          {getStatusLabel(order.orderStatus)}
                        </span>
                      </td>
                      <td style={{textAlign: 'right'}}>
                        <Link to="/orders" className="btn btn-outline" style={{padding: '0.35rem 0.75rem', fontSize: '0.8rem', textDecoration: 'none'}}>
                          Update
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

export default Dashboard;
