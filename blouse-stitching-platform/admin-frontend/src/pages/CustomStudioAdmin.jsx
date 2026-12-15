import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import StudioConfigManager from '../components/StudioConfigManager';

function CustomStudioAdmin() {
  const navigate = useNavigate();
  const [studioConfig, setStudioConfig] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!sessionStorage.getItem('adminToken') && !localStorage.getItem('adminToken')) {
      navigate('/login');
      return;
    }

    api.get('/admin/storefront-config')
      .then((res) => {
        if (res.data?.studioConfig) {
          setStudioConfig(res.data.studioConfig);
        }
      })
      .catch((err) => {
        if (err.response?.status === 401 || err.response?.status === 403) {
          navigate('/login');
          return;
        }
        setError(err.response?.data?.detail || 'Failed to load Custom Studio settings.');
      })
      .finally(() => setLoading(false));
  }, [navigate]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!studioConfig) return;
    setSaving(true);
    setNotice('');
    setError('');
    try {
      const res = await api.put('/admin/storefront-config', { studioConfig });
      if (res.data?.studioConfig) {
        setStudioConfig(res.data.studioConfig);
      }
      setNotice('Custom Studio prices, styles, and extra requirements updated live on the storefront!');
      setTimeout(() => setNotice(''), 4500);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save Custom Studio settings.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="page-content" style={{textAlign: 'center', padding: '3rem', color: 'var(--text-muted)'}}>
        Loading Custom Studio configuration...
      </div>
    );
  }

  return (
    <div className="page-content">
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem'}}>
        <div>
          <h1 className="page-title" style={{margin: 0}}>Custom Studio Controls</h1>
          <p style={{color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem'}}>
            Modify base stitching fees, front/back/sleeve style prices, cloth options, and add extra style requirements live.
          </p>
        </div>
      </div>

      <StudioConfigManager
        studioConfig={studioConfig}
        onChange={setStudioConfig}
        onSave={handleSave}
        saving={saving}
        notice={notice}
        error={error}
      />
    </div>
  );
}

export default CustomStudioAdmin;
