import { useState, useEffect, useRef } from 'react';
import api from '../services/api';
import { readFileAsDataUrl, resolveBackendAssetUrl } from '../utils/imageUpload';
import ImageCropModal from '../components/ImageCropModal';

const SUGGESTED_DESIGN_KEYWORDS = [
  'Kanchi Silk Saree Blouses',
  'Bridal Blouse Back Neck Designs',
  'South Indian Pattu Saree Blouses',
  'silk saree',
  'wedding saree',
  'indian bridal',
  'embroidery fashion',
  'Traditional Maggam Work Blouses',
  'Aari Work Blouse Designs',
  'Zardosi Work Blouses',
  'Designer Sleeveless Blouses',
  'Hand Embroidery Blouse Designs'
];

function Designs() {
  const [designs, setDesigns] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [dragActive, setDragActive] = useState(false);
  const [cropSource, setCropSource] = useState('');
  const fileInputRef = useRef(null);

  // Pixabay Stock Photo Search State
  const [showStockFinder, setShowStockFinder] = useState(false);
  const [pixabayConfigured, setPixabayConfigured] = useState(false);
  const [pixabayKeyInput, setPixabayKeyInput] = useState('');
  const [savingKey, setSavingKey] = useState(false);
  const [stockQuery, setStockQuery] = useState(SUGGESTED_DESIGN_KEYWORDS[0]);
  const [stockResults, setStockResults] = useState([]);
  const [searchingStock, setSearchingStock] = useState(false);
  const [importingId, setImportingId] = useState(null);
  const [stockError, setStockError] = useState('');
  const [stockNotice, setStockNotice] = useState('');
  
  const [formData, setFormData] = useState({ 
    name: '', price: '', description: '', imageUrl: '', category: '', active: true, featured: false 
  });

  const fetchData = () => {
    setLoading(true);
    Promise.all([
      api.get('/designs'),
      api.get('/categories')
    ]).then(([resDesigns, resCats]) => {
      setDesigns(resDesigns.data);
      setCategories(resCats.data);
      setLoading(false);
    });
  };

  useEffect(() => {
    fetchData();
    api.get('/admin/stock-api-key')
      .then((res) => setPixabayConfigured(Boolean(res.data?.configured)))
      .catch(() => {});
  }, []);

  const handleSavePixabayKey = async (e) => {
    e.preventDefault();
    setSavingKey(true);
    setStockError('');
    setStockNotice('');
    try {
      await api.put('/admin/stock-api-key', { apiKey: pixabayKeyInput });
      setPixabayConfigured(true);
      setPixabayKeyInput('');
      setStockNotice('Pixabay API key saved! Click any keyword below to search photos.');
    } catch (err) {
      setStockError(err.response?.data?.detail || 'Failed to save Pixabay API key.');
    } finally {
      setSavingKey(false);
    }
  };

  const handleStockSearch = async (queryOverride) => {
    const q = (queryOverride ?? stockQuery).trim();
    if (!q) return;
    setStockQuery(q);
    setSearchingStock(true);
    setStockError('');
    setStockNotice('');
    try {
      const res = await api.get(`/admin/stock-search?query=${encodeURIComponent(q)}&per_page=12`);
      const photos = res.data?.photos || [];
      setStockResults(photos);
      if (photos.length === 0) {
        setStockError(`No Pixabay results found for "${q}". Try shorter keywords like "Indian Saree Blouse" or upload your own photo.`);
      }
    } catch (err) {
      setStockResults([]);
      setStockError(err.response?.data?.detail || 'Failed to search Pixabay.');
    } finally {
      setSearchingStock(false);
    }
  };

  const handleUseStockPhoto = async (photo) => {
    setImportingId(photo.id);
    let fetchedDataUrl = '';
    try {
      const resp = await fetch(photo.url);
      if (resp.ok) {
        const blob = await resp.blob();
        const file = new File([blob], `pixabay-${photo.id}.jpg`, { type: blob.type || 'image/jpeg' });
        fetchedDataUrl = await readFileAsDataUrl(file);
      }
    } catch {
      // Fall back to direct URL if browser CORS blocks fetch
    } finally {
      setImportingId(null);
    }

    setFormData((prev) => ({
      ...prev,
      imageUrl: fetchedDataUrl ? prev.imageUrl : photo.url,
      name: prev.name || stockQuery,
      description: prev.description || (photo.alt ? `${photo.alt} (via Pixabay)` : `Inspired by ${stockQuery}`)
    }));

    if (fetchedDataUrl) {
      setCropSource(fetchedDataUrl);
      setStockNotice('Crop the selected part of the Pixabay photo or click "Use Full Image" to add it to the form.');
    } else {
      setStockNotice('Selected photo added to the Add New Design form on the left. Choose Category & Price, then click Add Design.');
    }
  };

  const handleImageFile = async (file) => {
    try {
      const rawDataUrl = await readFileAsDataUrl(file);
      setCropSource(rawDataUrl);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch (err) {
      alert(err.message || "Please upload a valid image file.");
    }
  };

  const applyCroppedDesignImage = (finalDataUrl) => {
    setFormData((prev) => ({ ...prev, imageUrl: finalDataUrl }));
    setCropSource('');
  };

  const handleDrag = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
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

  const handleSubmit = (e) => {
    e.preventDefault();
    const payload = {
      ...formData,
      category: { id: formData.category },
      // If URL is omitted, default to backend static bridal showcase
      imageUrl: formData.imageUrl || '/static/images/design-bridal-maggam.jpg'
    };
    
    if (editingId) {
      api.put(`/admin/designs/${editingId}`, payload).then(() => {
        fetchData();
        setEditingId(null);
        resetForm();
      });
    } else {
      api.post('/admin/designs', payload).then(() => {
        fetchData();
        resetForm();
      });
    }
  };

  const resetForm = () => {
    setFormData({ name: '', price: '', description: '', imageUrl: '', category: '', active: true, featured: false });
    if(fileInputRef.current) fileInputRef.current.value = "";
  };

  const handleDelete = (id) => {
    if (window.confirm("Delete this design?")) {
      api.delete(`/admin/designs/${id}`).then(() => fetchData());
    }
  };

  const handleEdit = (des) => {
    setEditingId(des.id);
    setFormData({ 
      name: des.name, price: des.price, description: des.description, 
      imageUrl: des.imageUrl, category: des.category?.id || '', 
      active: des.active !== false, featured: des.featured === true 
    });
  };

  return (
    <div className="page-content">
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '0.75rem'}}>
        <h2 className="page-title" style={{margin: 0}}>Designs Management</h2>
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => setShowStockFinder((prev) => !prev)}
        >
          {showStockFinder ? 'Hide Pixabay Photo Finder' : 'Search Design Photos (Pixabay API)'}
        </button>
      </div>

      {showStockFinder && (
        <div className="card" style={{marginBottom: '1.5rem'}}>
          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.85rem', flexWrap: 'wrap', gap: '0.5rem'}}>
            <div>
              <h3 style={{margin: 0, fontSize: '1.08rem'}}>Search Blouse Photos via Free Pixabay API</h3>
              <p style={{margin: '0.2rem 0 0 0', fontSize: '0.82rem', color: 'var(--text-muted)'}}>
                Log in at <strong>pixabay.com/api/docs/</strong> and your free API key appears immediately on the page — no approval delay.
              </p>
            </div>
            <span className={`badge ${pixabayConfigured ? 'badge-success' : 'badge-warning'}`}>
              {pixabayConfigured ? 'Pixabay API Connected' : 'API Key Needed'}
            </span>
          </div>

          <form onSubmit={handleSavePixabayKey} style={{display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem'}}>
            <input
              type="password"
              value={pixabayKeyInput}
              onChange={(e) => setPixabayKeyInput(e.target.value)}
              placeholder={pixabayConfigured ? 'Update Pixabay API key (optional)...' : 'Paste free Pixabay API key here...'}
              style={{flex: '1 1 260px', padding: '0.6rem 0.85rem', border: '1px solid var(--border)', borderRadius: '4px'}}
            />
            <button type="submit" disabled={savingKey || !pixabayKeyInput.trim()} className="btn btn-primary" style={{padding: '0.6rem 1.1rem'}}>
              {savingKey ? 'Saving...' : 'Save Key'}
            </button>
          </form>

          <div style={{fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-muted)', marginBottom: '0.45rem'}}>
            Quick Boutique Keywords:
          </div>
          <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '1rem'}}>
            {SUGGESTED_DESIGN_KEYWORDS.map((kw) => (
              <button
                key={kw}
                type="button"
                onClick={() => handleStockSearch(kw)}
                style={{
                  padding: '0.35rem 0.75rem',
                  fontSize: '0.78rem',
                  borderRadius: '999px',
                  border: stockQuery === kw ? '1px solid var(--primary)' : '1px solid var(--border)',
                  background: stockQuery === kw ? 'var(--primary)' : '#FFFFFF',
                  color: stockQuery === kw ? '#FFFFFF' : 'var(--text-main)',
                  cursor: 'pointer'
                }}
              >
                {kw}
              </button>
            ))}
          </div>

          <div style={{display: 'flex', gap: '0.6rem', flexWrap: 'wrap', marginBottom: '1rem'}}>
            <input
              type="text"
              value={stockQuery}
              onChange={(e) => setStockQuery(e.target.value)}
              placeholder="Search any keyword..."
              style={{flex: '1 1 260px', padding: '0.65rem 0.85rem', border: '1px solid var(--border)', borderRadius: '4px'}}
            />
            <button
              type="button"
              disabled={searchingStock}
              onClick={() => handleStockSearch()}
              className="btn btn-primary"
              style={{padding: '0.65rem 1.25rem'}}
            >
              {searchingStock ? 'Searching...' : 'Search Pixabay'}
            </button>
          </div>

          {stockNotice && (
            <div style={{background: '#DCFCE7', color: '#166534', padding: '0.7rem 0.9rem', borderRadius: '6px', marginBottom: '0.85rem', fontSize: '0.84rem', fontWeight: 600}}>
              ✓ {stockNotice}
            </div>
          )}
          {stockError && (
            <div style={{background: '#FEE2E2', color: '#991B1B', padding: '0.7rem 0.9rem', borderRadius: '6px', marginBottom: '0.85rem', fontSize: '0.84rem', fontWeight: 600}}>
              {stockError}
            </div>
          )}

          {stockResults.length > 0 && (
            <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(165px, 1fr))', gap: '0.85rem'}}>
              {stockResults.map((photo) => (
                <div key={photo.id} style={{border: '1px solid var(--border)', borderRadius: '6px', overflow: 'hidden', background: 'var(--surface-subtle)', display: 'flex', flexDirection: 'column'}}>
                  <img src={photo.thumbnail} alt={photo.alt} style={{width: '100%', height: '140px', objectFit: 'cover'}} />
                  <div style={{padding: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.4rem', flex: 1, justifyContent: 'space-between'}}>
                    <div style={{fontSize: '0.72rem', color: 'var(--text-muted)'}}>By {photo.photographer}</div>
                    <button
                      type="button"
                      className="btn btn-outline"
                      disabled={importingId === photo.id}
                      onClick={() => handleUseStockPhoto(photo)}
                      style={{padding: '0.35rem 0.5rem', fontSize: '0.76rem', width: '100%'}}
                    >
                      {importingId === photo.id ? 'Importing...' : 'Use This Photo'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <div style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start' }}>
        <div style={{ flex: 1 }}>
          <form onSubmit={handleSubmit} className="card">
            <h3 style={{marginBottom: '1.5rem'}}>{editingId ? 'Edit Design' : 'Add New Design'}</h3>
            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label htmlFor="design-name" style={{display: 'block', marginBottom: '0.5rem', fontWeight: 500}}>Name <span style={{color:'red'}}>*</span></label>
              <input id="design-name" name="name" type="text" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} required style={{ width: '100%', padding: '0.8rem', border: '1px solid var(--border)', borderRadius: '4px' }} />
            </div>
            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label htmlFor="design-category" style={{display: 'block', marginBottom: '0.5rem', fontWeight: 500}}>Category <span style={{color:'red'}}>*</span></label>
              <select id="design-category" name="category" value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} required style={{ width: '100%', padding: '0.8rem', border: '1px solid var(--border)', borderRadius: '4px' }}>
                <option value="">Select Category</option>
                {categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </div>
            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label htmlFor="design-price" style={{display: 'block', marginBottom: '0.5rem', fontWeight: 500}}>Price (₹) <span style={{color:'red'}}>*</span></label>
              <input id="design-price" name="price" type="number" value={formData.price} onChange={e => setFormData({...formData, price: e.target.value})} required style={{ width: '100%', padding: '0.8rem', border: '1px solid var(--border)', borderRadius: '4px' }} />
            </div>
            
            <div className="form-group" style={{ marginBottom: '1rem' }}>
              <label htmlFor="design-photo-file" style={{display: 'block', marginBottom: '0.5rem', fontWeight: 500}}>Photo (Optional)</label>
              
              <div 
                onDragEnter={handleDrag} onDragLeave={handleDrag} onDragOver={handleDrag} onDrop={handleDrop}
                onClick={() => fileInputRef.current?.click()}
                style={{
                  border: `2px dashed ${dragActive ? 'var(--primary)' : 'var(--border)'}`,
                  backgroundColor: dragActive ? '#f0f4ff' : '#fafafa',
                  borderRadius: '6px',
                  padding: '1.5rem',
                  textAlign: 'center',
                  cursor: 'pointer',
                  marginBottom: '0.5rem',
                  transition: 'all 0.2s ease',
                  position: 'relative',
                  overflow: 'hidden'
                }}
              >
                <input 
                  id="design-photo-file"
                  name="photoFile"
                  type="file" 
                  accept="image/*" 
                  ref={fileInputRef}
                  style={{display: 'none'}} 
                  onChange={(e) => {
                    if(e.target.files && e.target.files[0]) handleImageFile(e.target.files[0]);
                  }} 
                />
                
                {formData.imageUrl ? (
                  <div>
                    <img src={resolveBackendAssetUrl(formData.imageUrl)} alt="Preview" style={{maxHeight: '140px', borderRadius: '4px', marginBottom: '0.5rem'}} />
                    <div style={{fontSize: '0.85rem', color: 'var(--primary)', fontWeight: 'bold'}}>Image Selected! Click box to replace.</div>
                    <button
                      type="button"
                      className="btn btn-outline"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCropSource(resolveBackendAssetUrl(formData.imageUrl));
                      }}
                      style={{ marginTop: '0.5rem', padding: '0.35rem 0.8rem', fontSize: '0.78rem' }}
                    >
                      ✂️ Crop Selected Image
                    </button>
                  </div>
                ) : (
                  <div>
                    <div style={{fontSize: '2rem', marginBottom: '0.5rem', opacity: 0.6}}>📸</div>
                    <div style={{fontWeight: '500', color: 'var(--text-main)'}}>Drag & Drop an image here</div>
                    <div style={{fontSize: '0.85rem', color: 'var(--text-muted)', marginTop: '0.2rem'}}>or click to browse files</div>
                  </div>
                )}
              </div>
              
              <div style={{display: 'flex', alignItems: 'center', gap: '0.5rem', margin: '0.5rem 0'}}>
                <hr style={{flex: 1, borderTop: '1px solid var(--border)'}} />
                <span style={{fontSize: '0.8rem', color: 'var(--text-muted)', fontWeight: 'bold'}}>OR USE URL</span>
                <hr style={{flex: 1, borderTop: '1px solid var(--border)'}} />
              </div>
              
              <input 
                id="design-image-url"
                name="imageUrl"
                aria-label="Design Image URL"
                type="text" 
                placeholder="https://example.com/image.jpg"
                value={formData.imageUrl} 
                onChange={e => setFormData({...formData, imageUrl: e.target.value})} 
                style={{ width: '100%', padding: '0.8rem', border: '1px solid var(--border)', borderRadius: '4px' }} 
              />
            </div>
            
            <div className="form-group" style={{ marginBottom: '1.5rem' }}>
              <label htmlFor="design-description" style={{display: 'block', marginBottom: '0.5rem', fontWeight: 500}}>Description</label>
              <textarea id="design-description" name="description" value={formData.description} onChange={e => setFormData({...formData, description: e.target.value})} style={{ width: '100%', padding: '0.8rem', border: '1px solid var(--border)', borderRadius: '4px' }} rows="3" />
            </div>
            <div className="form-group" style={{ marginBottom: '1.5rem', display: 'flex', gap: '2rem' }}>
              <label htmlFor="design-active" style={{display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 500, cursor: 'pointer'}}>
                <input id="design-active" name="active" type="checkbox" checked={formData.active} onChange={e => setFormData({...formData, active: e.target.checked})} style={{width: '18px', height: '18px'}} /> Active
              </label>
              <label htmlFor="design-featured" style={{display: 'flex', alignItems: 'center', gap: '0.5rem', fontWeight: 500, cursor: 'pointer'}}>
                <input id="design-featured" name="featured" type="checkbox" checked={formData.featured} onChange={e => setFormData({...formData, featured: e.target.checked})} style={{width: '18px', height: '18px'}} /> Featured
              </label>
            </div>
            <button type="submit" className="btn btn-primary" style={{ width: '100%', padding: '0.75rem' }}>
              {editingId ? 'Update Design' : 'Add Design'}
            </button>
            {editingId && (
              <button type="button" onClick={() => {setEditingId(null); resetForm();}} className="btn btn-outline" style={{ width: '100%', marginTop: '0.5rem', padding: '0.75rem' }}>Cancel</button>
            )}
          </form>
        </div>
        
        <div style={{ flex: 2 }}>
          <div className="card">
            <h3 style={{marginBottom: '1rem'}}>All Designs</h3>
            {loading ? <p>Loading...</p> : (
              <div style={{overflowX: 'auto'}}>
                <table className="table">
                  <thead>
                    <tr>
                      <th>Image</th>
                      <th>Name</th>
                      <th>Price</th>
                      <th>Status</th>
                      <th style={{textAlign: 'right'}}>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {designs.map(des => (
                      <tr key={des.id}>
                        <td>
                          <img src={resolveBackendAssetUrl(des.imageUrl)} alt={des.name} style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '4px', border: '1px solid var(--border)' }} />
                        </td>
                        <td>
                          <div style={{fontWeight: 600}}>{des.name}</div>
                          <div style={{fontSize: '0.8rem', color: 'var(--text-muted)'}}>{des.category?.name}</div>
                        </td>
                        <td style={{fontWeight: 500}}>₹{des.price}</td>
                        <td>
                          <div style={{display: 'flex', gap: '0.3rem', flexWrap: 'wrap'}}>
                            {des.active ? <span className="badge badge-success">Active</span> : <span className="badge badge-warning">Inactive</span>}
                            {des.featured && <span className="badge badge-primary">Featured</span>}
                          </div>
                        </td>
                        <td style={{textAlign: 'right'}}>
                          <button className="btn btn-outline" onClick={() => handleEdit(des)} style={{ marginRight: '0.5rem', padding: '0.25rem 0.5rem', fontSize: '0.85rem' }}>Edit</button>
                          <button className="btn btn-outline" onClick={() => handleDelete(des.id)} style={{ color: 'var(--danger)', borderColor: 'var(--danger)', padding: '0.25rem 0.5rem', fontSize: '0.85rem' }}>Delete</button>
                        </td>
                      </tr>
                    ))}
                    {designs.length === 0 && (
                      <tr><td colSpan="5" style={{textAlign: 'center', padding: '2rem'}}>No designs found.</td></tr>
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
        initialAspect="2:3"
        maxWidth={960}
        title="Crop Design Image"
        onConfirm={applyCroppedDesignImage}
        onUseFull={applyCroppedDesignImage}
        onCancel={() => setCropSource('')}
      />
    </div>
  );
}

export default Designs;
