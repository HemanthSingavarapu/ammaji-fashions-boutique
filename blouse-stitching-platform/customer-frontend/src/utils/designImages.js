import api from '../services/api';

const SWATCH_BY_KEY = [
  { key: ['maggam', 'bridal', 'crimson'], name: 'Bridal Crimson', hex: '#9B2335' },
  { key: ['temple', 'zari', 'emerald'], name: 'Royal Emerald', hex: '#0F5132' },
  { key: ['contemporary', 'minimalist', 'sweetheart', 'rose'], name: 'Pastel Rose', hex: '#C98992' },
  { key: ['velvet', 'queen', 'collar', 'midnight'], name: 'Midnight Velvet', hex: '#1F2937' }
];

/**
 * Resolves any image URL returned by the backend (/static/..., /uploads/..., https://..., data:image/...)
 * against the configured backend origin without substituting hardcoded placeholder photos.
 */
export function resolveMediaUrl(url) {
  if (!url) return '';
  if (url.startsWith('data:') || url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  const baseUrl = api.defaults.baseURL || '';
  const origin = baseUrl.replace(/\/api\/?$/, '');
  return url.startsWith('/') ? `${origin}${url}` : `${origin}/${url}`;
}

/**
 * Matches color swatch label and dot to the design name/image metadata.
 */
export function resolveDesignSwatch(design, fallbackIndex = 0) {
  const nameLower = `${design?.name || ''} ${design?.imageUrl || ''}`.toLowerCase();
  const matched = SWATCH_BY_KEY.find((entry) =>
    entry.key.some((kw) => nameLower.includes(kw))
  );
  return matched || SWATCH_BY_KEY[fallbackIndex % SWATCH_BY_KEY.length];
}
