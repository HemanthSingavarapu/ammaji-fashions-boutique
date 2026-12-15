import { useState } from 'react';

const FRONT_PREVIEW_CHOICES = [
  'Sweetheart Neck',
  'Royal Boat Neck',
  'Classic Deep Round',
  'Deep V Plunge',
  'Queen Anne Cut',
  'High Mandarin Collar'
];

const BACK_PREVIEW_CHOICES = [
  'Deep Back with Dori & Tassels',
  'Backless with Multi-Strings',
  'Lotus / Drop Cutout',
  'Potli Button Row',
  'Keyhole Window with Button',
  'Classic Modest U'
];

const SLEEVE_PREVIEW_CHOICES = [
  'Elbow Length with Border',
  'Classic Short Sleeves (5")',
  'Sleeveless / Wide Straps',
  'Puff / Princess Balloon Sleeves',
  'Full Length Sheer Sleeves'
];

const TABS = [
  { id: 'frontNeckOptions', label: 'Front Neck Styles', addLabel: '+ Add Front Neck', previewChoices: FRONT_PREVIEW_CHOICES },
  { id: 'backDesignOptions', label: 'Back Design Styles', addLabel: '+ Add Back Design', previewChoices: BACK_PREVIEW_CHOICES },
  { id: 'sleeveOptions', label: 'Sleeve Styles', addLabel: '+ Add Sleeve Style', previewChoices: SLEEVE_PREVIEW_CHOICES },
  { id: 'fabricOptions', label: 'Cloth / Fabrics', addLabel: '+ Add Cloth Type', previewChoices: null },
  { id: 'extraRequirements', label: 'Extra Style Requirements', addLabel: '+ Add Style Requirement', previewChoices: null }
];

export default function StudioConfigManager({
  studioConfig,
  onChange,
  onSave,
  saving,
  notice,
  error
}) {
  const [activeTab, setActiveTab] = useState('frontNeckOptions');

  if (!studioConfig) return null;

  const currentTabMeta = TABS.find((t) => t.id === activeTab) || TABS[0];
  const currentList = Array.isArray(studioConfig[activeTab]) ? studioConfig[activeTab] : [];

  const updateField = (field, value) => {
    onChange({ ...studioConfig, [field]: value });
  };

  const updateListItem = (idx, field, value) => {
    const nextList = currentList.map((item, i) => {
      if (i !== idx) return item;
      const updated = { ...item, [field]: value };
      if (field === 'label' && activeTab !== 'fabricOptions' && activeTab !== 'extraRequirements' && !item.name) {
        updated.name = value;
      }
      return updated;
    });
    updateField(activeTab, nextList);
  };

  const handleAddItem = () => {
    const uid = `${activeTab}_${Date.now()}`;
    let newItem;
    if (activeTab === 'fabricOptions') {
      newItem = {
        id: `Custom Fabric ${currentList.length + 1}`,
        label: 'New Blouse Cloth Type',
        note: 'Describe fabric suitability',
        color: '#8B2635',
        price: 0,
        active: true
      };
    } else if (activeTab === 'extraRequirements') {
      newItem = {
        id: uid,
        label: 'New Style Requirement',
        price: 200,
        desc: 'Describe custom embroidery, lace, or tailoring finish',
        active: true
      };
    } else {
      const defaultPreview = currentTabMeta.previewChoices?.[0] || '';
      newItem = {
        id: uid,
        name: `Custom Style ${currentList.length + 1}`,
        label: 'New Custom Style',
        price: 150,
        desc: 'Describe cut & styling look',
        previewStyle: defaultPreview,
        active: true
      };
    }
    updateField(activeTab, [...currentList, newItem]);
  };

  const handleRemoveItem = (idx) => {
    updateField(
      activeTab,
      currentList.filter((_, i) => i !== idx)
    );
  };

  return (
    <form onSubmit={onSave} className="card" style={{marginBottom: '1.5rem'}}>
      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', borderBottom: '1px solid var(--border)', paddingBottom: '0.6rem', flexWrap: 'wrap', gap: '0.5rem'}}>
        <div>
          <h3 style={{fontSize: '1.1rem', margin: 0}}>
            Custom Studio Pricing &amp; Style Requirements
          </h3>
          <p style={{color: 'var(--text-muted)', fontSize: '0.82rem', margin: '0.2rem 0 0 0'}}>
            Update base stitching fees, neck/back/sleeve prices, fabric surcharges, and add extra style requirements live for customers.
          </p>
        </div>
      </div>

      {notice && (
        <div style={{background: '#DCFCE7', color: '#166534', padding: '0.75rem 1rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.86rem', fontWeight: 600, border: '1px solid #86EFAC'}}>
          ✓ {notice}
        </div>
      )}
      {error && (
        <div style={{background: '#FEE2E2', color: '#991B1B', padding: '0.75rem 1rem', borderRadius: '6px', marginBottom: '1rem', fontSize: '0.86rem', fontWeight: 600, border: '1px solid #FECACA'}}>
          {error}
        </div>
      )}

      {/* Core Base Prices */}
      <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.85rem', marginBottom: '1.25rem', padding: '0.9rem', borderRadius: '8px', backgroundColor: 'var(--surface-subtle)', border: '1px solid var(--border)'}}>
        <div>
          <label style={{fontSize: '0.76rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem', fontWeight: 600}}>
            Base Stitching &amp; Lining (₹)
          </label>
          <input
            type="number"
            min={0}
            value={studioConfig.basePrice ?? 1200}
            onChange={(e) => updateField('basePrice', Math.max(0, Number(e.target.value)))}
            style={{width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '4px'}}
            required
          />
        </div>
        <div>
          <label style={{fontSize: '0.76rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem', fontWeight: 600}}>
            Padded Cups Price (₹)
          </label>
          <input
            type="number"
            min={0}
            value={studioConfig.paddingPrice ?? 250}
            onChange={(e) => updateField('paddingPrice', Math.max(0, Number(e.target.value)))}
            style={{width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '4px'}}
            required
          />
        </div>
        <div>
          <label style={{fontSize: '0.76rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.25rem', fontWeight: 600}}>
            Gold Border Piping Price (₹)
          </label>
          <input
            type="number"
            min={0}
            value={studioConfig.pipingPrice ?? 150}
            onChange={(e) => updateField('pipingPrice', Math.max(0, Number(e.target.value)))}
            style={{width: '100%', padding: '0.5rem', border: '1px solid var(--border)', borderRadius: '4px'}}
            required
          />
        </div>
      </div>

      {/* Category Tabs */}
      <div style={{display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginBottom: '1rem'}}>
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          const count = Array.isArray(studioConfig[tab.id]) ? studioConfig[tab.id].length : 0;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={active ? 'btn btn-primary' : 'btn btn-outline'}
              style={{padding: '0.42rem 0.85rem', fontSize: '0.8rem'}}
            >
              {tab.label} ({count})
            </button>
          );
        })}
      </div>

      <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem', flexWrap: 'wrap', gap: '0.5rem'}}>
        <strong style={{fontSize: '0.9rem'}}>{currentTabMeta.label}</strong>
        <button
          type="button"
          onClick={handleAddItem}
          className="btn btn-outline"
          style={{padding: '0.35rem 0.8rem', fontSize: '0.78rem'}}
        >
          {currentTabMeta.addLabel}
        </button>
      </div>

      <div style={{display: 'flex', flexDirection: 'column', gap: '0.75rem', marginBottom: '1.15rem'}}>
        {currentList.length === 0 ? (
          <div style={{padding: '1rem', borderRadius: '8px', border: '1px dashed var(--border)', color: 'var(--text-muted)', fontSize: '0.84rem', textAlign: 'center'}}>
            No items configured in {currentTabMeta.label}. Click &ldquo;{currentTabMeta.addLabel}&rdquo; to add one.
          </div>
        ) : (
          currentList.map((item, idx) => (
            <div
              key={item.id || idx}
              style={{
                padding: '0.85rem',
                borderRadius: '8px',
                border: '1px solid var(--border)',
                backgroundColor: 'var(--surface-subtle)'
              }}
            >
              <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.75rem', marginBottom: '0.6rem', flexWrap: 'wrap'}}>
                <label style={{display: 'flex', alignItems: 'center', gap: '0.45rem', cursor: 'pointer', fontSize: '0.82rem', fontWeight: 600}}>
                  <input
                    type="checkbox"
                    checked={Boolean(item.active)}
                    onChange={(e) => updateListItem(idx, 'active', e.target.checked)}
                  />
                  <span>Visible in Custom Studio</span>
                </label>
                <button
                  type="button"
                  onClick={() => handleRemoveItem(idx)}
                  className="btn btn-outline"
                  style={{padding: '0.22rem 0.6rem', fontSize: '0.74rem', color: 'var(--danger)', borderColor: 'var(--danger)'}}
                >
                  Remove
                </button>
              </div>

              <div style={{display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: '0.65rem'}}>
                <div>
                  <label style={{fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem'}}>
                    Style / Option Name
                  </label>
                  <input
                    type="text"
                    value={item.label || ''}
                    onChange={(e) => updateListItem(idx, 'label', e.target.value)}
                    style={{width: '100%', padding: '0.48rem', border: '1px solid var(--border)', borderRadius: '4px'}}
                    required
                  />
                </div>

                <div>
                  <label style={{fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem'}}>
                    Extra Cost (₹)
                  </label>
                  <input
                    type="number"
                    min={0}
                    value={item.price ?? 0}
                    onChange={(e) => updateListItem(idx, 'price', Math.max(0, Number(e.target.value)))}
                    style={{width: '100%', padding: '0.48rem', border: '1px solid var(--border)', borderRadius: '4px'}}
                    required
                  />
                </div>

                {currentTabMeta.previewChoices && (
                  <div>
                    <label style={{fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem'}}>
                      Live Sketch Silhouette
                    </label>
                    <select
                      value={item.previewStyle || item.name || currentTabMeta.previewChoices[0]}
                      onChange={(e) => updateListItem(idx, 'previewStyle', e.target.value)}
                      style={{width: '100%', padding: '0.48rem', border: '1px solid var(--border)', borderRadius: '4px'}}
                    >
                      {currentTabMeta.previewChoices.map((choice) => (
                        <option key={choice} value={choice}>{choice}</option>
                      ))}
                    </select>
                  </div>
                )}

                {activeTab === 'fabricOptions' && (
                  <div>
                    <label style={{fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem'}}>
                      Swatch Color
                    </label>
                    <input
                      type="color"
                      value={item.color || '#8B2635'}
                      onChange={(e) => updateListItem(idx, 'color', e.target.value)}
                      style={{width: '100%', height: '36px', padding: '2px', border: '1px solid var(--border)', borderRadius: '4px'}}
                    />
                  </div>
                )}

                <div style={{gridColumn: '1 / -1'}}>
                  <label style={{fontSize: '0.74rem', color: 'var(--text-muted)', display: 'block', marginBottom: '0.2rem'}}>
                    {activeTab === 'fabricOptions' ? 'Fabric Note' : 'Short Description'}
                  </label>
                  <input
                    type="text"
                    value={activeTab === 'fabricOptions' ? (item.note || '') : (item.desc || '')}
                    onChange={(e) =>
                      updateListItem(idx, activeTab === 'fabricOptions' ? 'note' : 'desc', e.target.value)
                    }
                    style={{width: '100%', padding: '0.48rem', border: '1px solid var(--border)', borderRadius: '4px'}}
                  />
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      <button type="submit" disabled={saving} className="btn btn-primary" style={{padding: '0.65rem 1.4rem'}}>
        {saving ? 'Saving...' : 'Save Custom Studio Pricing & Styles'}
      </button>
    </form>
  );
}
