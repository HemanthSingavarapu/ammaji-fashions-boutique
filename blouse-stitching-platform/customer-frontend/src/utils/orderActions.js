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
