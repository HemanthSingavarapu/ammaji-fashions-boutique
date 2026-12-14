export const getReorderTarget = (order) => {
  const preloadedMeasurements = order.measurement
    ? {
        bust: order.measurement.bust ?? '',
        waist: order.measurement.waist ?? '',
        shoulder: order.measurement.shoulder ?? '',
        blouseLength: order.measurement.blouseLength ?? '',
        sleeveLength: order.measurement.sleeveLength ?? '',
        armhole: order.measurement.armhole ?? '',
        frontNeck: order.measurement.frontNeck ?? '',
        backNeck: order.measurement.backNeck ?? ''
      }
    : null;

  const baseState = {
    isReorder: true,
    reorderFromOrderNumber: order.orderNumber,
    preloadedMeasurements,
    preloadedMeasurementType: order.measurementType || 'CUSTOM',
    preloadedSampleBlouseNotes: order.sampleBlouseNotes || ''
  };

  if (order.designId) {
    return {
      path: `/checkout/${order.designId}`,
      state: {
        ...baseState,
        preloadedDesign: order.design || undefined
      }
    };
  }

  return {
    path: '/checkout/custom',
    state: {
      ...baseState,
      customDesignName: order.customDesignName || 'Custom Blouse',
      customDesignDetails: order.customDesignDetails || '',
      price: Number(order.amount || 1499)
    }
  };
};

export const downloadOrderInvoicePdf = async (api, order) => {
  const res = await api.get(`/orders/${order.id}/invoice`, {
    responseType: 'blob'
  });
  const blob = new Blob([res.data], { type: 'application/pdf' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Invoice_${order.orderNumber}.pdf`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
};

export const getOrderPaidAndBalance = (order) => {
  if (!order) return { paidAmt: 0, balanceAmt: 0 };
  const paidAmt =
    order.paidAmount != null
      ? Number(order.paidAmount)
      : order.paymentType === 'ADVANCE_20'
      ? Math.round(Number(order.amount || 0) * 0.2)
      : Number(order.amount || 0);
  const balanceAmt =
    order.balanceAmount != null
      ? Number(order.balanceAmount)
      : Math.max(0, Number(order.amount || 0) - paidAmt);
  return { paidAmt, balanceAmt };
};

export const canPayRemainingBalance = (order) => {
  if (!order || order.orderStatus === 'CANCELLED') return false;
  const { balanceAmt } = getOrderPaidAndBalance(order);
  if (balanceAmt <= 0 || order.balancePaymentStatus === 'PAID' || order.balancePaymentStatus === 'UNDER_REVIEW') {
    return false;
  }
  return ['READY_FOR_DELIVERY', 'SHIPPED', 'DELIVERED'].includes(order.orderStatus);
};

export const getAlterationEligibility = (order) => {
  if (!order || order.orderStatus !== 'DELIVERED') {
    return { eligible: false, daysLeft: 0, status: order?.alterationStatus || null };
  }
  if (order.alterationStatus) {
    return { eligible: false, daysLeft: 0, status: order.alterationStatus };
  }
  let deliveredAtStr = order.updatedAt || order.createdAt;
  if (Array.isArray(order.statusHistory)) {
    const deliveredHist = order.statusHistory.find((h) => h.status === 'DELIVERED' && h.createdAt);
    if (deliveredHist?.createdAt) {
      deliveredAtStr = deliveredHist.createdAt;
    }
  }
  const ts = deliveredAtStr ? new Date(deliveredAtStr).getTime() : NaN;
  if (Number.isNaN(ts)) {
    return { eligible: true, daysLeft: 7, status: null };
  }
  const daysElapsed = (Date.now() - ts) / (1000 * 60 * 60 * 24);
  const daysLeft = Math.max(0, Math.ceil(7 - daysElapsed));
  return {
    eligible: daysElapsed <= 7,
    daysLeft,
    status: null
  };
};
