export const BOUTIQUE_WHATSAPP_NUMBER = '918341085629';

export function buildDesignWhatsAppUrl(design) {
  const name = design?.name || 'Custom Blouse Design';
  const price = Number(design?.price || 0).toLocaleString('en-IN');
  const category = typeof design?.category === 'string'
    ? design.category
    : (design?.category?.name || '');
  const designId = design?.id;

  let designLink = '';
  if (typeof window !== 'undefined' && designId) {
    designLink = `${window.location.origin}/design/${designId}`;
  }

  const lines = [
    `Hi Ammaji Fashions! I have a question about this blouse design:`,
    `Design: ${name}${category ? ` (${category})` : ''}`,
    `Price: Rs. ${price}`,
  ];
  if (designLink) {
    lines.push(`Link: ${designLink}`);
  }
  lines.push(`Please share stitching availability and customization options.`);

  return `https://wa.me/${BOUTIQUE_WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`;
}
