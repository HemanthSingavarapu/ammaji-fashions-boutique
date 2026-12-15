import { useState, useEffect } from 'react';
import api from '../services/api';
import StudioConfigManager from '../components/StudioConfigManager';

function Settings() {
  const [config, setConfig] = useState({
    storeName: 'Ammaji Fashions',
    contactEmail: 'contact@ammajifashions.com',
    supportPhone: '+91 8341085629',
    studioAddress: 'Studio #402, Fashion District, MG Road, Bangalore, Karnataka - 560001',
    standardCourierFee: 150,
    expressStitchingFee: 500,
    gstPercentage: 5,
    autoEmailUpdates: true,
    autoWhatsAppUpdates: true,
    pickupAvailable: true
  });

  const [upiConfig, setUpiConfig] = useState({
    upiVpa: '',
    upiPayeeName: 'Ammaji Fashions',
    lockAmountInQr: false,
    upiConfigured: false,
    source: 'env'
  });
  const [upiSaving, setUpiSaving] = useState(false);
  const [upiNotice, setUpiNotice] = useState('');
  const [upiError, setUpiError] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);

  const [storefrontAddons, setStorefrontAddons] = useState([]);
  const [capacityNotice, setCapacityNotice] = useState({
    enabled: false,
    title: 'Bridal Season Notice',
    message: 'High wedding season demand — current blouse stitching turnaround is 7–8 days.'
  });
  const [storefrontSaving, setStorefrontSaving] = useState(false);
  const [storefrontNotice, setStorefrontNotice] = useState('');
  const [storefrontError, setStorefrontError] = useState('');
  const [studioConfig, setStudioConfig] = useState(null);
  const [studioSaving, setStudioSaving] = useState(false);
  const [studioNotice, setStudioNotice] = useState('');
  const [studioError, setStudioError] = useState('');

  useEffect(() => {
    const saved = localStorage.getItem('boutique_admin_settings');
    if (saved) {
      try {
        setConfig(JSON.parse(saved));
      } catch (e) {
        console.error(e);
      }
    }

    api.get('/admin/upi-settings')
      .then((res) => {
        if (res.data) setUpiConfig(res.data);
      })
      .catch(() => {});

    api.get('/admin/storefront-config')
      .then((res) => {
        if (Array.isArray(res.data?.addons)) {
          setStorefrontAddons(res.data.addons);
        }
        if (res.data?.capacityNotice) {
          setCapacityNotice(res.data.capacityNotice);
        }
        if (res.data?.studioConfig) {
          setStudioConfig(res.data.studioConfig);
        }
      })
      .catch(() => {});
  }, []);

  const handleSaveStorefrontConfig = async (e) => {
    e.preventDefault();
    setStorefrontSaving(true);
    setStorefrontNotice('');
    setStorefrontError('');
    try {
      const cleanedAddons = storefrontAddons
        .filter((a) => (a.name || '').trim())
        .map((a, idx) => ({
          id: (a.id || `addon_${idx + 1}`).trim(),
          name: (a.name || '').trim(),
          price: Math.max(0, Number(a.price || 0)),
          description: (a.description || '').trim(),
          previewStyle: a.previewStyle || 'custom',
          previewNote: (a.previewNote || '').trim(),
          imageUrl: (a.imageUrl || '').trim(),
          active: Boolean(a.active)
        }));
      const res = await api.put('/admin/storefront-config', {
        addons: cleanedAddons,
        capacityNotice
      });
      if (Array.isArray(res.data?.addons)) setStorefrontAddons(res.data.addons);
      if (res.data?.capacityNotice) setCapacityNotice(res.data.capacityNotice);
      if (res.data?.studioConfig) setStudioConfig(res.data.studioConfig);
      setStorefrontNotice('Checkout add-ons and capacity notice updated live for customers!');
      setTimeout(() => setStorefrontNotice(''), 4000);
    } catch (err) {
      setStorefrontError(err.response?.data?.detail || 'Failed to save storefront options.');
    } finally {
      setStorefrontSaving(false);
    }
  };

  const handleSaveStudioConfig = async (e) => {
    e.preventDefault();
    if (!studioConfig) return;
    setStudioSaving(true);
    setStudioNotice('');
    setStudioError('');
    try {
      const res = await api.put('/admin/storefront-config', {
        studioConfig
      });
      if (res.data?.studioConfig) setStudioConfig(res.data.studioConfig);
      setStudioNotice('Custom Studio prices and style requirements updated live for customers!');
      setTimeout(() => setStudioNotice(''), 4000);
    } catch (err) {
      setStudioError(err.response?.data?.detail || 'Failed to save Custom Studio settings.');
    } finally {
      setStudioSaving(false);
    }
  };

  const handleAddonChange = (idx, field, val) => {
    setStorefrontAddons((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: val } : item))
    );
  };

  const handleAddNewAddon = () => {
    setStorefrontAddons((prev) => [
      ...prev,
      {
        id: `addon_${Date.now()}`,
        name: 'New Stitching Add-on',
        price: 150,
        description: '',
        previewStyle: 'custom',
        previewNote: '',
        imageUrl: '',
        active: true
      }
    ]);
  };

  const handleDeleteAddon = (idx) => {
    setStorefrontAddons((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveUpi = async (e) => {
    e.preventDefault();
    setUpiSaving(true);
    setUpiNotice('');
    setUpiError('');
    try {
      const res = await api.put('/admin/upi-settings', {
        upiVpa: upiConfig.upiVpa,
        upiPayeeName: upiConfig.upiPayeeName,
        lockAmountInQr: Boolean(upiConfig.lockAmountInQr)
      });
      setUpiConfig(res.data);
      setUpiNotice(`Live UPI QR updated to "${res.data.upiVpa}" (${res.data.upiPayeeName}). Customers will scan and pay straight into the linked bank account.`);
    } catch (err) {
      setUpiError(err.response?.data?.detail || 'Failed to update UPI ID.');
    } finally {
      setUpiSaving(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    localStorage.setItem('boutique_admin_settings', JSON.stringify(config));
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  return (
    <div className="page-content">
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem'}}>
        <div>
          <h1 className="page-title" style={{margin: 0}}>Ammaji Fashions Settings & Configuration</h1>
          <p style={{color: 'var(--text-muted)', fontSize: '0.9rem', marginTop: '0.25rem'}}>
            Configure studio credentials, delivery charges, tailoring rules, and automated notifications.
          </p>
        </div>
      </div>

      {savedSuccess && (
        <div style={{background: '#DCFCE7', color: '#166534', padding: '1rem 1.5rem', borderRadius: 'var(--radius)', marginBottom: '1.5rem', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '0.5rem', border: '1px solid #86EFAC'}}>
          ✓ Configuration successfully updated and saved!
        </div>
      )}

      {/* Direct UPI QR Configuration (Saved to Backend Database) */}
      <form onSubmit={handleSaveUpi} className="card" style={{marginBottom: '1.5rem'}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem'}}>
          <h3 style={{fontSize: '1.1rem', margin: 0}}>
            Direct UPI QR Receiving Account (₹0 Fee)
          </h3>
          <span style={{
            fontSize: '0.78rem',
            background: upiConfig.upiConfigured ? '#DCFCE7' : '#FEF3C7',
            color: upiConfig.upiConfigured ? '#166534' : '#92400E',
            padding: '0.2rem 0.65rem',
            borderRadius: '999px',
            fontWeight: 600
          }}>
            {upiConfig.upiConfigured ? 'Live UPI Active' : 'Action Needed: Set Real UPI ID'}
          </span>
        </div>

        <p style={{color: 'var(--text-muted)', fontSize: '0.86rem', marginBottom: '1rem'}}>
          Enter the UPI ID linked to your receiving bank account (e.g. from Google Pay, PhonePe, Paytm, or Federal Bank FedMobile). Bank account number and IFSC stay completely private and are never shown to customers — only your scannable UPI QR appears at checkout.
        </p>

        {upiNotice && (
          <div style={{background: '#DCFCE7', color: '#166534', padding: '0.75rem 1rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.86rem', fontWeight: 600, border: '1px solid #86EFAC'}}>
            ✓ {upiNotice}
          </div>
        )}
        {upiError && (
          <div style={{background: '#FEE2E2', color: '#991B1B', padding: '0.75rem 1rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.86rem', fontWeight: 600, border: '1px solid #FECACA'}}>
            {upiError}
          </div>
        )}

        <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '1.1rem', alignItems: 'end'}}>
          <div>
            <label htmlFor="settings-upi-vpa" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>
              Bank-Linked UPI ID (VPA)
            </label>
            <input
              id="settings-upi-vpa"
              type="text"
              placeholder="e.g. yourname@federal, 9876543210@ybl, name@okaxis"
              value={upiConfig.upiVpa}
              onChange={e => setUpiConfig({...upiConfig, upiVpa: e.target.value})}
              style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px', fontFamily: 'monospace'}}
              required
            />
          </div>
          <div>
            <label htmlFor="settings-upi-payee" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>
              Payee Display Name (No &amp; symbol)
            </label>
            <input
              id="settings-upi-payee"
              type="text"
              placeholder="e.g. Ammaji Fashions"
              value={upiConfig.upiPayeeName}
              onChange={e => setUpiConfig({...upiConfig, upiPayeeName: e.target.value})}
              style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px'}}
              required
            />
          </div>
          <div style={{gridColumn: '1 / -1'}}>
            <label htmlFor="settings-upi-lock-amount" style={{display: 'flex', alignItems: 'center', gap: '0.65rem', cursor: 'pointer'}}>
              <input
                id="settings-upi-lock-amount"
                type="checkbox"
                checked={Boolean(upiConfig.lockAmountInQr)}
                onChange={e => setUpiConfig({...upiConfig, lockAmountInQr: e.target.checked})}
                style={{width: '17px', height: '17px'}}
              />
              <div>
                <strong style={{fontSize: '0.86rem'}}>Merchant Business UPI Mode (auto-fill ₹ amount inside QR)</strong>
                <p style={{fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0}}>
                  Keep this unchecked for personal UPI IDs so Google Pay / PhonePe never show "Unable to scan QR". Enable only if your UPI ID is a verified Merchant Business account.
                </p>
              </div>
            </label>
          </div>
          <div>
            <button type="submit" disabled={upiSaving} className="btn btn-primary" style={{padding: '0.65rem 1.4rem'}}>
              {upiSaving ? 'Saving...' : 'Save Live UPI ID'}
            </button>
          </div>
        </div>
      </form>

      {/* Checkout Add-ons & Busy Capacity Notice (Live Storefront Control) */}
      <form onSubmit={handleSaveStorefrontConfig} className="card" style={{marginBottom: '1.5rem'}}>
        <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem'}}>
          <h3 style={{fontSize: '1.1rem', margin: 0}}>
            Checkout Add-ons &amp; Atelier Capacity Notice
          </h3>
          <button type="button" onClick={handleAddNewAddon} className="btn btn-outline" style={{padding: '0.35rem 0.75rem', fontSize: '0.78rem'}}>
            + Add New Add-on
          </button>
        </div>

        {storefrontNotice && (
          <div style={{background: '#DCFCE7', color: '#166534', padding: '0.75rem 1rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.86rem', fontWeight: 600, border: '1px solid #86EFAC'}}>
            ✓ {storefrontNotice}
          </div>
        )}
        {storefrontError && (
          <div style={{background: '#FEE2E2', color: '#991B1B', padding: '0.75rem 1rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.86rem', fontWeight: 600, border: '1px solid #FECACA'}}>
            {storefrontError}
          </div>
        )}

        <div style={{display: 'flex', flexDirection: 'column', gap: '0.85rem', marginBottom: '1.35rem'}}>
          {storefrontAddons.map((addon, idx) => (
            <div
              key={addon.id || idx}
              style={{
                padding: '0.9rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                backgroundColor: 'var(--surface-subtle)'
              }}
            >
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '0.65rem'}}>
                <label style={{display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', fontSize: '0.84rem', fontWeight: 600}}>
                  <input
                    type="checkbox"
                    checked={Boolean(addon.active)}
                    onChange={(e) => handleAddonChange(idx, 'active', e.target.checked)}
                  />
                  <span>Active at Checkout</span>
                </label>
                <button
                  type="button"
                  onClick={() => handleDeleteAddon(idx)}
                  className="btn btn-outline"
                  style={{padding: '0.25rem 0.6rem', fontSize: '0.74rem', color: 'var(--danger)', borderColor: 'var(--danger)'}}
                >
                  Remove
                </button>
              </div>
              <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.65rem'}}>
                <div>
                  <label style={{fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem'}}>Name</label>
                  <input
                    type="text"
                    value={addon.name}
                    onChange={(e) => handleAddonChange(idx, 'name', e.target.value)}
                    style={{width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '4px'}}
                    required
                  />
                </div>
                <div>
                  <label style={{fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem'}}>Price (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={addon.price}
                    onChange={(e) => handleAddonChange(idx, 'price', Number(e.target.value))}
                    style={{width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '4px'}}
                    required
                  />
                </div>
                <div>
                  <label style={{fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem'}}>Preview Illustration</label>
                  <select
                    value={addon.previewStyle || 'custom'}
                    onChange={(e) => handleAddonChange(idx, 'previewStyle', e.target.value)}
                    style={{width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '4px'}}
                  >
                    <option value="tassels">Designer Tassels</option>
                    <option value="padded">Padded Cups</option>
                    <option value="lining">Silk Lining</option>
                    <option value="fall_pico">Saree Fall &amp; Pico</option>
                    <option value="piping">Contrast Piping</option>
                    <option value="custom">Custom Sparkle</option>
                  </select>
                </div>
                <div>
                  <label style={{fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem'}}>Optional Preview Image URL</label>
                  <input
                    type="text"
                    placeholder="https://... (optional)"
                    value={addon.imageUrl || ''}
                    onChange={(e) => handleAddonChange(idx, 'imageUrl', e.target.value)}
                    style={{width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '4px'}}
                  />
                </div>
                <div style={{gridColumn: '1 / -1'}}>
                  <label style={{fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem'}}>Short Description &amp; Preview Note</label>
                  <input
                    type="text"
                    placeholder="Explain what this add-on looks like..."
                    value={addon.description || ''}
                    onChange={(e) => handleAddonChange(idx, 'description', e.target.value)}
                    style={{width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '4px'}}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>

        <div style={{borderTop: '1px solid var(--border)', paddingTop: '1rem', marginBottom: '1rem'}}>
          <label style={{display: 'flex', alignItems: 'center', gap: '0.6rem', cursor: 'pointer', marginBottom: '0.75rem'}}>
            <input
              type="checkbox"
              checked={Boolean(capacityNotice.enabled)}
              onChange={(e) => setCapacityNotice({ ...capacityNotice, enabled: e.target.checked })}
              style={{width: '17px', height: '17px'}}
            />
            <div>
              <strong style={{fontSize: '0.9rem'}}>Show Busy / Wedding Capacity Turnaround Banner on Storefront</strong>
              <p style={{fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0}}>
                Displays a clear notice on Home and Checkout when tailors have high bridal volume.
              </p>
            </div>
          </label>
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.75rem'}}>
            <div>
              <label style={{fontSize: '0.78rem', fontWeight: 500, display: 'block', marginBottom: '0.25rem'}}>Notice Title</label>
              <input
                type="text"
                value={capacityNotice.title || ''}
                onChange={(e) => setCapacityNotice({ ...capacityNotice, title: e.target.value })}
                style={{width: '100%', padding: '0.55rem', border: '1px solid var(--border)', borderRadius: '4px'}}
              />
            </div>
            <div>
              <label style={{fontSize: '0.78rem', fontWeight: 500, display: 'block', marginBottom: '0.25rem'}}>Banner Message</label>
              <input
                type="text"
                value={capacityNotice.message || ''}
                onChange={(e) => setCapacityNotice({ ...capacityNotice, message: e.target.value })}
                style={{width: '100%', padding: '0.55rem', border: '1px solid var(--border)', borderRadius: '4px'}}
              />
            </div>
          </div>
        </div>

        <button type="submit" disabled={storefrontSaving} className="btn btn-primary" style={{padding: '0.65rem 1.4rem'}}>
          {storefrontSaving ? 'Saving...' : 'Save Add-ons & Notice'}
        </button>
      </form>

      {/* Custom Studio Costs & Style Requirements (Live Storefront Control) */}
      <StudioConfigManager
        studioConfig={studioConfig}
        onChange={setStudioConfig}
        onSave={handleSaveStudioConfig}
        saving={studioSaving}
        notice={studioNotice}
        error={studioError}
      />

      <form onSubmit={handleSubmit} style={{display: 'flex', flexDirection: 'column', gap: '1.5rem'}}>
        {/* Studio Profile */}
        <div className="card">
          <h3 style={{fontSize: '1.1rem', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem'}}>
            🏬 Studio Profile & Contact
          </h3>
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1.25rem'}}>
            <div>
              <label htmlFor="settings-store-name" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>Store / Brand Name</label>
              <input 
                id="settings-store-name"
                name="storeName"
                type="text" 
                value={config.storeName} 
                onChange={e => setConfig({...config, storeName: e.target.value})}
                style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px'}}
                required
              />
            </div>
            <div>
              <label htmlFor="settings-contact-email" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>Support Email</label>
              <input 
                id="settings-contact-email"
                name="contactEmail"
                type="email" 
                value={config.contactEmail} 
                onChange={e => setConfig({...config, contactEmail: e.target.value})}
                style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px'}}
                required
              />
            </div>
            <div>
              <label htmlFor="settings-support-phone" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>Customer Helpline / WhatsApp Phone</label>
              <input 
                id="settings-support-phone"
                name="supportPhone"
                type="text" 
                value={config.supportPhone} 
                onChange={e => setConfig({...config, supportPhone: e.target.value})}
                style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px'}}
                required
              />
            </div>
            <div style={{gridColumn: '1 / -1'}}>
              <label htmlFor="settings-studio-address" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>Studio Workshop &amp; Dispatch Address</label>
              <textarea 
                id="settings-studio-address"
                name="studioAddress"
                rows="2"
                value={config.studioAddress} 
                onChange={e => setConfig({...config, studioAddress: e.target.value})}
                style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px'}}
                required
              />
            </div>
          </div>
        </div>

        {/* Pricing & Fees */}
        <div className="card">
          <h3 style={{fontSize: '1.1rem', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem'}}>
            💰 Tailoring & Logistics Pricing
          </h3>
          <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem'}}>
            <div>
              <label htmlFor="settings-courier-fee" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>Standard Delivery Courier Fee (₹)</label>
              <input 
                id="settings-courier-fee"
                name="standardCourierFee"
                type="number" 
                value={config.standardCourierFee} 
                onChange={e => setConfig({...config, standardCourierFee: Number(e.target.value)})}
                style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px'}}
              />
            </div>
            <div>
              <label htmlFor="settings-express-fee" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>Express 48h Stitching Surcharge (₹)</label>
              <input 
                id="settings-express-fee"
                name="expressStitchingFee"
                type="number" 
                value={config.expressStitchingFee} 
                onChange={e => setConfig({...config, expressStitchingFee: Number(e.target.value)})}
                style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px'}}
              />
            </div>
            <div>
              <label htmlFor="settings-gst-rate" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>GST Rate (%)</label>
              <input 
                id="settings-gst-rate"
                name="gstPercentage"
                type="number" 
                value={config.gstPercentage} 
                onChange={e => setConfig({...config, gstPercentage: Number(e.target.value)})}
                style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px'}}
              />
            </div>
          </div>
        </div>

        {/* Automation Toggles */}
        <div className="card">
          <h3 style={{fontSize: '1.1rem', marginBottom: '1.25rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.5rem'}}>
            🔔 Notification & Customer Services
          </h3>
          <div style={{display: 'flex', flexDirection: 'column', gap: '1rem'}}>
            <label htmlFor="settings-auto-whatsapp" style={{display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer'}}>
              <input 
                id="settings-auto-whatsapp"
                name="autoWhatsAppUpdates"
                type="checkbox" 
                checked={config.autoWhatsAppUpdates} 
                onChange={e => setConfig({...config, autoWhatsAppUpdates: e.target.checked})}
                style={{width: '18px', height: '18px'}}
              />
              <div>
                <strong style={{fontSize: '0.9rem'}}>Automatic WhatsApp Progress Triggers</strong>
                <p style={{fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0}}>Generate automated WhatsApp message templates when order status changes to MATERIAL_RECEIVED, SHIPPED, etc.</p>
              </div>
            </label>

            <label htmlFor="settings-auto-email" style={{display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer'}}>
              <input 
                id="settings-auto-email"
                name="autoEmailUpdates"
                type="checkbox" 
                checked={config.autoEmailUpdates} 
                onChange={e => setConfig({...config, autoEmailUpdates: e.target.checked})}
                style={{width: '18px', height: '18px'}}
              />
              <div>
                <strong style={{fontSize: '0.9rem'}}>Transactional Email Notifications</strong>
                <p style={{fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0}}>Send order confirmation receipts and tracking links to customer emails.</p>
              </div>
            </label>

            <label htmlFor="settings-pickup-available" style={{display: 'flex', alignItems: 'center', gap: '0.75rem', cursor: 'pointer'}}>
              <input 
                id="settings-pickup-available"
                name="pickupAvailable"
                type="checkbox" 
                checked={config.pickupAvailable} 
                onChange={e => setConfig({...config, pickupAvailable: e.target.checked})}
                style={{width: '18px', height: '18px'}}
              />
              <div>
                <strong style={{fontSize: '0.9rem'}}>Doorstep Fabric Pickup Service</strong>
                <p style={{fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0}}>Enable option for customers to request valet pickup of raw unstitched fabric from their home.</p>
              </div>
            </label>
          </div>
        </div>

        <div>
          <button type="submit" className="btn btn-primary" style={{padding: '0.75rem 2rem', fontSize: '1rem'}}>
            💾 Save Boutique Settings
          </button>
        </div>
      </form>
    </div>
  );
}

export default Settings;
