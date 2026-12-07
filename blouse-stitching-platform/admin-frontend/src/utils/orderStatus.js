export const ORDER_STAGES = [
  { value: 'ORDER_PLACED', label: 'Order Placed', desc: 'New order placed' },
  { value: 'PAYMENT_UNDER_REVIEW', label: 'Payment Check', desc: 'UTR submitted, waiting verification' },
  { value: 'PAYMENT_CONFIRMED', label: 'Order Confirmed', desc: 'Payment verified' },
  { value: 'MATERIAL_AWAITING', label: 'Awaiting Cloth', desc: 'Waiting for customer saree cloth' },
  { value: 'MATERIAL_RECEIVED', label: 'Cloth Received', desc: 'Cloth received at shop' },
  { value: 'DESIGNING_IN_PROGRESS', label: 'Cutting & Design', desc: 'Cloth cutting and neck design' },
  { value: 'STITCHING_IN_PROGRESS', label: 'Stitching', desc: 'Stitching and embroidery work' },
  { value: 'QUALITY_CHECK', label: 'Quality Check', desc: 'Final fit and margin check' },
  { value: 'READY_FOR_DELIVERY', label: 'Ready', desc: 'Packed and ready to send' },
  { value: 'SHIPPED', label: 'Out for Delivery', desc: 'Dispatched to customer' },
  { value: 'DELIVERED', label: 'Delivered', desc: 'Delivered to customer' },
  { value: 'CANCELLED', label: 'Cancelled', desc: 'Order cancelled' }
];

export const PIPELINE_SEQUENCE = [
  'ORDER_PLACED',
  'PAYMENT_UNDER_REVIEW',
  'PAYMENT_CONFIRMED',
  'MATERIAL_AWAITING',
  'MATERIAL_RECEIVED',
  'DESIGNING_IN_PROGRESS',
  'STITCHING_IN_PROGRESS',
  'QUALITY_CHECK',
  'READY_FOR_DELIVERY',
  'SHIPPED',
  'DELIVERED'
];

export const getStatusLabel = (status) => {
  const found = ORDER_STAGES.find((s) => s.value === status);
  if (found) return found.label;
  return (status || 'Pending').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
};

export const getStatusBadgeStyle = (status) => {
  if (status === 'CANCELLED') return { bg: '#FEE2E2', color: '#991B1B', border: '#FECACA' };
  if (status === 'DELIVERED') return { bg: '#DCFCE7', color: '#166534', border: '#BBF7D0' };
  if (status === 'PAYMENT_UNDER_REVIEW' || status === 'READY_FOR_DELIVERY' || status === 'SHIPPED') {
    return { bg: '#FEF3C7', color: '#92400E', border: '#FDE68A' };
  }
  if (status === 'ORDER_PLACED' || status === 'PAYMENT_CONFIRMED' || status === 'MATERIAL_AWAITING') {
    return { bg: '#FAF5FF', color: '#6B21A8', border: '#E9D5FF' };
  }
  return { bg: '#EFF6FF', color: '#1E40AF', border: '#BFDBFE' };
};

export const getNextStage = (currentStatus) => {
  if (!currentStatus || currentStatus === 'DELIVERED' || currentStatus === 'CANCELLED') {
    return null;
  }
  const idx = PIPELINE_SEQUENCE.indexOf(currentStatus);
  if (idx === -1) return ORDER_STAGES.find((s) => s.value === 'MATERIAL_RECEIVED');
  if (idx + 1 >= PIPELINE_SEQUENCE.length) return null;
  const nextVal = PIPELINE_SEQUENCE[idx + 1];
  return ORDER_STAGES.find((s) => s.value === nextVal) || null;
};

export const formatISTDateTime = (dateString) => {
  if (!dateString) return '—';
  let normalized = String(dateString).trim();
  if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(normalized) && !/(Z|[+-]\d{2}:\d{2})$/i.test(normalized)) {
    normalized = normalized.replace(' ', 'T') + 'Z';
  }
  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) return String(dateString);
  return (
    parsed.toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    }) + ' IST'
  );
};
