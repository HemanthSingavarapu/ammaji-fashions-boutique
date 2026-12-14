import { useState, useEffect, useRef } from 'react';
import api from '../services/api';
import { readFileAsDataUrl, resolveBackendAssetUrl } from '../utils/imageUpload';
import ImageCropModal from '../components/ImageCropModal';

function Carousel() {
  const [slides, setSlides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [cropSource, setCropSource] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState({
    eyebrow: 'AMMAJI ATELIER • VISAKHAPATNAM',
    title: '',
    subtitle: '',
    ctaText: 'EXPLORE DESIGNS',
    ctaLink: '/catalogue',
    imageUrl: '',
    displayOrder: 0,
    active: true
  });

  const fetchSlides = () => {
    setLoading(true);
    api.get('/admin/carousel')
      .then((res) => {
        setSlides(Array.isArray(res.data) ? res.data : []);
        setLoading(false);
      })
      .catch(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    fetchSlides();
  }, []);

  const handleImageFile = async (file) => {
    setErrorMsg('');
    try {
      const rawDataUrl = await readFileAsDataUrl(file);
      setCropSource(rawDataUrl);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      setErrorMsg(err.message || 'Please upload a valid image file.');
    }
  };

  const applyCroppedBanner = (finalDataUrl) => {
    setFormData((prev) => ({ ...prev, imageUrl: finalDataUrl }));
    setCropSource('');
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true);
    } else if (e.type === 'dragleave') {
      setDragActive(false);
    }
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleImageFile(e.dataTransfer.files[0]);
    }
  };

  const resetForm = () => {
    setFormData({
      eyebrow: 'AMMAJI ATELIER • VISAKHAPATNAM',
      title: '',
      subtitle: '',
      ctaText: 'EXPLORE DESIGNS',
      ctaLink: '/catalogue',
      imageUrl: '',
      displayOrder: slides.length,
      active: true
    });
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');

    if (!formData.imageUrl.trim()) {
      setErrorMsg('Please upload a banner image or provide an image URL.');
      return;
    }

    setSaving(true);
    const payload = {
      ...formData,
      displayOrder: Number(formData.displayOrder) || 0
    };

    const req = editingId
      ? api.put(`/admin/carousel/${editingId}`, payload)
      : api.post('/admin/carousel', payload);

    req
      .then(() => {
        setStatusMsg(editingId ? 'Carousel slide updated in backend.' : 'Carousel slide uploaded to backend.');
        setEditingId(null);
        resetForm();
        fetchSlides();
      })
      .catch((err) => {
        setErrorMsg(err.response?.data?.detail || 'Failed to save carousel slide.');
      })
      .finally(() => setSaving(false));
  };

  const handleEdit = (slide) => {
    setErrorMsg('');
    setStatusMsg('');
    setEditingId(slide.id);
    setFormData({
      eyebrow: slide.eyebrow || '',
      title: slide.title || '',
      subtitle: slide.subtitle || '',
      ctaText: slide.ctaText || 'EXPLORE DESIGNS',
      ctaLink: slide.ctaLink || '/catalogue',
      imageUrl: slide.imageUrl || '',
      displayOrder: slide.displayOrder ?? 0,
      active: slide.active !== false
    });
  };

  const handleDelete = (id) => {
    if (window.confirm('Remove this slide from the Hero Carousel?')) {
      api.delete(`/admin/carousel/${id}`).then(() => fetchSlides());
    }
  };

  const handleToggleActive = (slide) => {
    api.put(`/admin/carousel/${slide.id}`, { active: !slide.active }).then(() => fetchSlides());
  };

  return (
    <div className="page-content">
      <h2 className="page-title">Hero Carousel Manager</h2>
      <p style={{ color: 'var(--text-muted)', marginTop: '-0.75rem', marginBottom: '1.5rem', fontSize: '0.9rem' }}>
        Only active slides uploaded here will appear on the Customer Storefront Hero Carousel.
      </p>

      <div style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 360px', minWidth: '320px' }}>
          <form onSubmit={handleSubmit} className="card">
            <h3 style={{ marginBottom: '1.25rem' }}>{editingId ? 'Edit Carousel Slide' : 'Add Carousel Slide'}</h3>

            {errorMsg && (
              <div style={{ marginBottom: '1rem', padding: '0.75rem', backgroundColor: '#FEF2F2', color: '#B91C1C', border: '1px solid #FECACA', borderRadius: '4px', fontSize: '0.88rem' }}>
                {errorMsg}
              </div>
            )}
            {statusMsg && (
              <div style={{ marginBottom: '1rem', padding: '0.75rem', backgroundColor: '#ECFDF5', color: '#065F46', border: '1px solid #A7F3D0', borderRadius: '4px', fontSize: '0.88rem' }}>
                {statusMsg}
              </div>
            )}

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label htmlFor="carousel-image-file" style={{ display: 'block', marginBottom: '0.5rem', fontWeight: 500 }}>
                Carousel Banner Image <span style={{ color: 'red' }}>*</span>
              </label>

              <div
                onDragEnter={handleDrag}
                onDragLeave={handleDrag}
                onDragOver={handleDrag}
                onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                style={{
                  border: `2px dashed ${dragActive ? 'var(--primary)' : 'var(--border)'}`,
                  backgroundColor: dragActive ? '#f0f4ff' : '#fafafa',
                  borderRadius: '6px',
                  padding: '1.25rem',
                  textAlign: 'center',
                  cursor: 'pointer',
                  marginBottom: '0.5rem'
                }}
              >
                <input
                  id="carousel-image-file"
                  name="carouselFile"
                  type="file"
                  accept="image/*"
                  ref={fileInputRef}
                  style={{ display: 'none' }}
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) handleImageFile(e.target.files[0]);
                  }}
                />
                {formData.imageUrl ? (
                  <div>
                    <img
                      src={resolveBackendAssetUrl(formData.imageUrl)}
                      alt="Carousel Preview"
                      style={{ maxHeight: '140px', maxWidth: '100%', objectFit: 'cover', borderRadius: '4px', marginBottom: '0.5rem' }}
                    />
                    <div style={{ fontSize: '0.85rem', color: 'var(--primary)', fontWeight: 600 }}>
                      Banner ready. Click or drop a new image to replace.
                    </div>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCropSource(resolveBackendAssetUrl(formData.imageUrl));
                      }}
                      style={{ marginTop: '0.5rem', padding: '0.35rem 0.8rem', fontSize: '0.78rem' }}
                    >
                      ✂️ Crop Banner Image
                    </button>
                  </div>
                ) : (
                  <div>
                    <div style={{ fontSize: '1.8rem', marginBottom: '0.4rem', opacity: 0.65 }}>🖼️</div>
                    <div style={{ fontWeight: 500 }}>Drag &amp; Drop wide banner photo here</div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginTop: '0.2rem' }}>
                      or click to browse (saved directly in backend)
                    </div>
                  </div>
                )}
              </div>

              <label htmlFor="carousel-image-url" style={{ display: 'block', marginTop: '0.5rem', marginBottom: '0.35rem', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Or Image URL
              </label>
              <input
                id="carousel-image-url"
                name="imageUrl"
                type="text"
                placeholder="https://... or uploaded image data"
                value={formData.imageUrl}
                onChange={(e) => setFormData({ ...formData, imageUrl: e.target.value })}
                style={{ width: '100%', padding: '0.7rem', border: '1px solid var(--border)', borderRadius: '4px' }}
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label htmlFor="carousel-title" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 500 }}>
                Headline Title <span style={{ color: 'red' }}>*</span>
              </label>
              <input
                id="carousel-title"
                name="title"
                type="text"
                required
                placeholder="e.g. THE ROYAL BRIDAL COLLECTION"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--border)', borderRadius: '4px' }}
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label htmlFor="carousel-eyebrow" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 500 }}>
                Eyebrow Tag
              </label>
              <input
                id="carousel-eyebrow"
                name="eyebrow"
                type="text"
                placeholder="e.g. AMMAJI ATELIER • VISAKHAPATNAM"
                value={formData.eyebrow}
                onChange={(e) => setFormData({ ...formData, eyebrow: e.target.value })}
                style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--border)', borderRadius: '4px' }}
              />
            </div>

            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label htmlFor="carousel-subtitle" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 500 }}>
                Subtitle Copy
              </label>
              <textarea
                id="carousel-subtitle"
                name="subtitle"
                rows="2"
                placeholder="Short description below the headline"
                value={formData.subtitle}
                onChange={(e) => setFormData({ ...formData, subtitle: e.target.value })}
                style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--border)', borderRadius: '4px' }}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '1rem' }}>
              <div>
                <label htmlFor="carousel-cta-text" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 500 }}>
                  Button Text
                </label>
                <input
                  id="carousel-cta-text"
                  name="ctaText"
                  type="text"
                  value={formData.ctaText}
                  onChange={(e) => setFormData({ ...formData, ctaText: e.target.value })}
                  style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--border)', borderRadius: '4px' }}
                />
              </div>

              <div>
                <label htmlFor="carousel-cta-link" style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 500 }}>
                  Button Link Route
                </label>
                <select
                  id="carousel-cta-link"
                  name="ctaLink"
                  value={formData.ctaLink}
                  onChange={(e) => setFormData({ ...formData, ctaLink: e.target.value })}
                  style={{ width: '100%', padding: '0.75rem', border: '1px solid var(--border)', borderRadius: '4px' }}
                >
                  <option value="/catalogue">All Designs (/catalogue)</option>
                  <option value="/catalogue?category=Bridal">Bridal Collection</option>
                  <option value="/studio">Custom Blouse Studio (/studio)</option>
                  <option value="/guide">Measure Guide (/guide)</option>
                  <option value="/track">Track Order (/track)</option>
                </select>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem' }}>
              <div style={{ width: '120px' }}>
                <label htmlFor="carousel-order" style={{ display: 'block', marginBottom: '0.35rem', fontWeight: 500 }}>
                  Display Order
                </label>
                <input
                  id="carousel-order"
                  name="displayOrder"
                  type="number"
                  value={formData.displayOrder}
                  onChange={(e) => setFormData({ ...formData, displayOrder: e.target.value })}
                  style={{ width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px' }}
                />
              </div>

              <label htmlFor="carousel-active" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 500, cursor: 'pointer', marginTop: '1rem' }}>
                <input
                  id="carousel-active"
                  name="active"
                  type="checkbox"
                  checked={formData.active}
                  onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                  style={{ width: '18px', height: '18px' }}
                />
                Show on Storefront
              </label>
            </div>

            <button type="submit" disabled={saving} className="btn btn-primary" style={{ width: '100%', padding: '0.75rem' }}>
              {saving ? 'Saving...' : editingId ? 'Update Slide' : 'Upload Carousel Slide'}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={() => { setEditingId(null); resetForm(); }}
                className="btn btn-outline"
                style={{ width: '100%', marginTop: '0.5rem', padding: '0.75rem' }}
              >
                Cancel
              </button>
            )}
          </form>
        </div>

        <div style={{ flex: '2 1 460px', minWidth: '320px' }}>
          <div className="card">
            <h3 style={{ marginBottom: '1rem' }}>Uploaded Carousel Slides ({slides.length})</h3>
            {loading ? <p>Loading slides from backend...</p> : (
              <div style={{ overflowX: 'auto' }}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Banner</th>
                      <th>Headline</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {slides.map((slide) => (
                      <tr key={slide.id}>
                        <td>#{slide.displayOrder}</td>
                        <td>
                          <img
                            src={resolveBackendAssetUrl(slide.imageUrl)}
                            alt={slide.title}
                            style={{ width: '96px', height: '54px', objectFit: 'cover', borderRadius: '4px', border: '1px solid var(--border)' }}
                          />
                        </td>
                        <td>
                          <div style={{ fontWeight: 600 }}>{slide.title}</div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                            {slide.ctaText} → {slide.ctaLink}
                          </div>
                        </td>
                        <td>
                          <button
                            type="button"
                            onClick={() => handleToggleActive(slide)}
                            className={`badge ${slide.active ? 'badge-success' : 'badge-warning'}`}
                            style={{ border: 'none', cursor: 'pointer' }}
                          >
                            {slide.active ? 'Active' : 'Hidden'}
                          </button>
                        </td>
                        <td style={{ textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <button
                            type="button"
                            className="btn btn-outline"
                            onClick={() => handleEdit(slide)}
                            style={{ marginRight: '0.5rem', padding: '0.25rem 0.5rem', fontSize: '0.85rem' }}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="btn btn-outline"
                            onClick={() => handleDelete(slide.id)}
                            style={{ color: 'var(--danger)', borderColor: 'var(--danger)', padding: '0.25rem 0.5rem', fontSize: '0.85rem' }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))}
                    {slides.length === 0 && (
                      <tr>
                        <td colSpan="5" style={{ textAlign: 'center', padding: '2rem', color: 'var(--text-muted)' }}>
                          No carousel slides uploaded yet. Upload your first hero banner on the left.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>
      <ImageCropModal
        isOpen={Boolean(cropSource)}
        imageSrc={cropSource}
        initialAspect="16:9"
        maxWidth={1600}
        title="Crop Carousel Banner"
        onConfirm={applyCroppedBanner}
        onUseFull={applyCroppedBanner}
        onCancel={() => setCropSource('')}
      />
    </div>
  );
}

export default Carousel;
