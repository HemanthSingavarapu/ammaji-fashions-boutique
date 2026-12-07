import { useState, useEffect } from 'react';
import api from '../services/api';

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
    bankName: 'Federal Bank',
    bankAccountNo: '77770113307348',
    bankIfsc: 'FDRL0007777',
    bankBranch: 'Mumbai Main Branch',
    source: 'env'
  });
  const [upiSaving, setUpiSaving] = useState(false);
  const [upiNotice, setUpiNotice] = useState('');
  const [upiError, setUpiError] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);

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
  }, []);

  const handleSaveUpi = async (e) => {
    e.preventDefault();
    setUpiSaving(true);
    setUpiNotice('');
    setUpiError('');
    try {
      const res = await api.put('/admin/upi-settings', {
        upiVpa: upiConfig.upiVpa,
        upiPayeeName: upiConfig.upiPayeeName,
        bankName: upiConfig.bankName,
        bankAccountNo: upiConfig.bankAccountNo,
        bankIfsc: upiConfig.bankIfsc,
        bankBranch: upiConfig.bankBranch
      });
      setUpiConfig(res.data);
      setUpiNotice(`Live UPI QR (${res.data.upiVpa}) and bank details (${res.data.bankName} • ${res.data.bankAccountNo}) saved.`);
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
          <span style={{fontSize: '0.78rem', background: '#DCFCE7', color: '#166534', padding: '0.2rem 0.65rem', borderRadius: '999px', fontWeight: 600}}>
            Active in Checkout
          </span>
        </div>

        <p style={{color: 'var(--text-muted)', fontSize: '0.86rem', marginBottom: '1rem'}}>
          Set your Google Pay, PhonePe, or Paytm UPI ID below. Customers scan this QR at checkout and money goes straight to your linked bank account with zero gateway charges.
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
              Merchant / Personal UPI ID (VPA)
            </label>
            <input
              id="settings-upi-vpa"
              type="text"
              placeholder="e.g. 9876543210@ybl or name@okaxis"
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
          <div>
            <label htmlFor="settings-bank-name" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>
              Bank Name
            </label>
            <input
              id="settings-bank-name"
              type="text"
              value={upiConfig.bankName || ''}
              onChange={e => setUpiConfig({...upiConfig, bankName: e.target.value})}
              style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px'}}
            />
          </div>
          <div>
            <label htmlFor="settings-bank-acc" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>
              Bank Account Number
            </label>
            <input
              id="settings-bank-acc"
              type="text"
              value={upiConfig.bankAccountNo || ''}
              onChange={e => setUpiConfig({...upiConfig, bankAccountNo: e.target.value})}
              style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px', fontFamily: 'monospace'}}
            />
          </div>
          <div>
            <label htmlFor="settings-bank-ifsc" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>
              IFSC Code
            </label>
            <input
              id="settings-bank-ifsc"
              type="text"
              value={upiConfig.bankIfsc || ''}
              onChange={e => setUpiConfig({...upiConfig, bankIfsc: e.target.value.toUpperCase()})}
              style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px', fontFamily: 'monospace'}}
            />
          </div>
          <div>
            <label htmlFor="settings-bank-branch" style={{display: 'block', marginBottom: '0.4rem', fontWeight: 500, fontSize: '0.85rem'}}>
              Branch
            </label>
            <input
              id="settings-bank-branch"
              type="text"
              value={upiConfig.bankBranch || ''}
              onChange={e => setUpiConfig({...upiConfig, bankBranch: e.target.value})}
              style={{width: '100%', padding: '0.65rem', border: '1px solid var(--border)', borderRadius: '4px'}}
            />
          </div>
          <div>
            <button type="submit" disabled={upiSaving} className="btn btn-primary" style={{padding: '0.65rem 1.4rem'}}>
              {upiSaving ? 'Saving...' : 'Save Payment Account'}
            </button>
          </div>
        </div>
      </form>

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
