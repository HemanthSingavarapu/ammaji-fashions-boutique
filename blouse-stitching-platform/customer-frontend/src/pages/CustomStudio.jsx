import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import BlousePreview from '../components/BlousePreview';
import { BOUTIQUE_WHATSAPP_NUMBER } from '../utils/whatsapp';
import {
  ArrowLeftIcon,
  HeartIcon,
  CrownIcon,
  SewingIcon,
  ZapIcon,
  DiamondIcon,
  DressIcon,
  RibbonIcon,
  SparklesIcon,
  KeyIcon,
  MoonIcon,
  RulerIcon,
  ScissorsIcon,
  WhatsAppIcon
} from '../components/Icons';

const STUDIO_STEPS = [
  { id: 1, title: 'Front Neck' },
  { id: 2, title: 'Back Design' },
  { id: 3, title: 'Sleeves' },
  { id: 4, title: 'Cloth & Extras' }
];

const FRONT_NECK_OPTIONS = [
  { name: 'Sweetheart Neck', label: 'Sweetheart Neck', price: 150, desc: 'Heart-shaped front cut — popular for party & bridal blouses', icon: <HeartIcon size={18} /> },
  { name: 'Royal Boat Neck', label: 'Boat Neck', price: 120, desc: 'Wide high neck — neat modern look for silk sarees', icon: <CrownIcon size={18} /> },
  { name: 'Classic Deep Round', label: 'Simple Round Neck', price: 0, desc: 'Comfortable regular round neck for everyday wear', icon: <SewingIcon size={18} /> },
  { name: 'Deep V Plunge', label: 'V-Neck', price: 100, desc: 'Clean V-shaped cut that looks sleek and flattering', icon: <ZapIcon size={18} /> },
  { name: 'Queen Anne Cut', label: 'Queen Anne Neck', price: 220, desc: 'Wide collar-shoulder front cut with a graceful look', icon: <DiamondIcon size={18} /> },
  { name: 'High Mandarin Collar', label: 'Collar Neck', price: 250, desc: 'Closed high collar with neat front hook opening', icon: <DressIcon size={18} /> }
];

const BACK_DESIGN_OPTIONS = [
  { name: 'Deep Back with Dori & Tassels', label: 'Deep U-Back with Dori', price: 200, desc: 'Deep U back tied with matching dori strings & tassels', icon: <RibbonIcon size={18} /> },
  { name: 'Backless with Multi-Strings', label: 'Multi-String Tie Back', price: 350, desc: 'Stylish criss-cross tie strings with firm side support', icon: <SparklesIcon size={18} /> },
  { name: 'Lotus / Drop Cutout', label: 'Drop / Leaf Cutout', price: 300, desc: 'Teardrop or temple-shaped cutout at the center back', icon: <DiamondIcon size={18} /> },
  { name: 'Potli Button Row', label: 'Back Potli Buttons', price: 250, desc: 'Handmade matching cloth buttons running down the back', icon: <SewingIcon size={18} /> },
  { name: 'Keyhole Window with Button', label: 'Keyhole Back', price: 180, desc: 'Small neat keyhole opening with a top button closure', icon: <KeyIcon size={18} /> },
  { name: 'Classic Modest U', label: 'Simple Round U-Back', price: 0, desc: 'Standard comfortable 7–8 inch back depth', icon: <MoonIcon size={18} /> }
];

const SLEEVE_OPTIONS = [
  { name: 'Elbow Length with Border', label: 'Elbow Length (10–11")', price: 200, desc: 'Covers till the elbow — shows off saree borders nicely', icon: <RulerIcon size={18} /> },
  { name: 'Classic Short Sleeves (5")', label: 'Short Sleeves (5")', price: 80, desc: 'Traditional short sleeve with clean hem stitching', icon: <ScissorsIcon size={18} /> },
  { name: 'Sleeveless / Wide Straps', label: 'Sleeveless', price: 0, desc: 'Clean sleeveless finish with neat inside piping', icon: <DressIcon size={18} /> },
  { name: 'Puff / Princess Balloon Sleeves', label: 'Puff Sleeves', price: 320, desc: 'Soft pleated puff sleeves with comfortable cuff', icon: <SparklesIcon size={18} /> },
  { name: 'Full Length Sheer Sleeves', label: 'Full Sleeves', price: 400, desc: 'Long sleeves down to the wrist for festive sarees', icon: <RulerIcon size={18} /> }
];

const FABRIC_OPTIONS = [
  { id: 'Kanjeevaram / Banarasi Silk', label: 'Kanjeevaram / Pattu Silk', note: 'Wedding & heavy silk sarees', color: '#8B2635' },
  { id: 'Raw Silk / Chanderi', label: 'Raw Silk / Chanderi', note: 'Crisp festive silk cloth', color: '#9D174D' },
  { id: 'Pure Organza / Tissue Silk', label: 'Organza / Tissue / Net', note: 'Light & sheer party fabric', color: '#3730A3' },
  { id: 'Velvet with Zari Borders', label: 'Velvet', note: 'Soft thick fabric for receptions', color: '#1F2937' },
  { id: 'Handloom Cotton / Linen', label: 'Cotton / Linen', note: 'Breathable everyday comfort', color: '#065F46' }
];

const getDisplayLabel = (list, key) => {
  const found = list.find((item) => item.name === key);
  return found ? found.label : key;
};

const getSelectedPrice = (list, key) => {
  const found = list.find((item) => item.name === key);
  return found ? found.price : 0;
};

function OptionGrid({ options, selectedName, onSelect }) {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: '0.85rem' }}>
      {options.map((opt) => {
        const isSelected = selectedName === opt.name;
        return (
          <button
            key={opt.name}
            type="button"
            onClick={() => onSelect(opt.name)}
            style={{
              textAlign: 'left',
              border: isSelected ? '2px solid var(--gold-text)' : '1px solid var(--border-color)',
              borderRadius: '10px',
              padding: '0.95rem',
              cursor: 'pointer',
              background: isSelected ? 'var(--cream-surface)' : 'var(--bg-surface)',
              transition: 'border-color 0.15s ease, background-color 0.15s ease, transform 0.15s ease',
              display: 'flex',
              alignItems: 'flex-start',
              gap: '0.75rem'
            }}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: '34px',
                height: '34px',
                borderRadius: '8px',
                background: isSelected ? 'var(--btn-bg)' : 'var(--bg-surface-elevated)',
                color: isSelected ? 'var(--btn-text)' : 'var(--text-muted)',
                flexShrink: 0
              }}
            >
              {opt.icon}
            </span>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.4rem' }}>
                <strong style={{ fontSize: '0.94rem', color: 'var(--text-main)' }}>{opt.label}</strong>
                <span style={{ fontSize: '0.78rem', fontWeight: 600, color: opt.price > 0 ? 'var(--gold-text)' : 'var(--success-color)', whiteSpace: 'nowrap' }}>
                  {opt.price > 0 ? `+₹${opt.price}` : 'Included'}
                </span>
              </div>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: '0.25rem 0 0 0', lineHeight: 1.4 }}>
                {opt.desc}
              </p>
            </div>
          </button>
        );
      })}
    </div>
  );
}

function CustomStudio() {
  const navigate = useNavigate();

  const [activeStep, setActiveStep] = useState(1);
  const [frontNeck, setFrontNeck] = useState('Sweetheart Neck');
  const [backDesign, setBackDesign] = useState('Deep Back with Dori & Tassels');
  const [sleeveStyle, setSleeveStyle] = useState('Elbow Length with Border');
  const [fabricType, setFabricType] = useState('Kanjeevaram / Banarasi Silk');
  const [padding, setPadding] = useState(true);
  const [piping, setPiping] = useState('Gold Zari Contrast Piping');
  const [previewView, setPreviewView] = useState('front');
  const [previewColor, setPreviewColor] = useState('Bridal Crimson');

  const basePrice = 1200;
  const frontPrice = getSelectedPrice(FRONT_NECK_OPTIONS, frontNeck);
  const backPrice = getSelectedPrice(BACK_DESIGN_OPTIONS, backDesign);
  const sleevePrice = getSelectedPrice(SLEEVE_OPTIONS, sleeveStyle);
  const paddingPrice = padding ? 250 : 0;
  const pipingPrice = piping === 'Gold Zari Contrast Piping' ? 150 : 0;

  const totalCalculated = basePrice + frontPrice + backPrice + sleevePrice + paddingPrice + pipingPrice;
  const advance20 = Math.round(totalCalculated * 0.2);

  const frontLabel = getDisplayLabel(FRONT_NECK_OPTIONS, frontNeck);
  const backLabel = getDisplayLabel(BACK_DESIGN_OPTIONS, backDesign);
  const sleeveLabel = getDisplayLabel(SLEEVE_OPTIONS, sleeveStyle);

  const handleSelectStep = (stepId) => {
    setActiveStep(stepId);
    if (stepId === 1) setPreviewView('front');
    if (stepId === 2) setPreviewView('back');
  };

  const handleProceedToOrder = () => {
    const customSummary = `${frontLabel} front, ${backLabel} back, ${sleeveLabel}. Fabric: ${fabricType} (Color: ${previewColor}). Lining: Double Cotton Lining${padding ? ', Padded Cups' : ''}${piping === 'Gold Zari Contrast Piping' ? ', Gold Piping' : ''}.`;

    navigate('/checkout/custom', {
      state: {
        customDesignName: `Custom Blouse: ${frontLabel} & ${backLabel}`,
        price: totalCalculated,
        customDesignDetails: customSummary
      }
    });
  };

  const whatsappHelpUrl = `https://wa.me/${BOUTIQUE_WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `Hi Ammaji Fashions! I am designing a custom blouse:\nFront: ${frontLabel}\nBack: ${backLabel}\nSleeves: ${sleeveLabel}\nCloth: ${fabricType}\nEstimated Price: Rs. ${totalCalculated}\n\nPlease help me finalize this design.`
  )}`;

  const handleBack = () => {
    if (window.history.state?.idx > 0) {
      navigate(-1);
    } else {
      navigate('/');
    }
  };

  return (
    <div className="section container" style={{ maxWidth: '1120px' }}>
      <div style={{ marginBottom: '1.25rem' }}>
        <button
          type="button"
          onClick={handleBack}
          className="btn btn-outline"
          style={{ padding: '0.45rem 1rem', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', cursor: 'pointer' }}
        >
          <ArrowLeftIcon size={16} /> Back
        </button>
      </div>

      {/* Simple, Clear Heading & Plain Explanation */}
      <div style={{ marginBottom: '2rem', paddingBottom: '1.5rem', borderBottom: '1px solid var(--border-color)' }}>
        <h1 style={{ fontSize: 'clamp(1.75rem, 3vw, 2.35rem)', fontWeight: 700, color: 'var(--text-main)', margin: '0 0 0.5rem 0' }}>
          Design Your Custom Blouse
        </h1>
        <p style={{ color: 'var(--text-muted)', maxWidth: '720px', margin: '0 0 1.15rem 0', fontSize: '0.98rem', lineHeight: 1.55 }}>
          Have unstitched blouse cloth from your saree? Use this tool to pick your <strong>Front Neck</strong>, <strong>Back Design</strong>, <strong>Sleeves</strong>, and <strong>Cloth Type</strong> — see the live blouse drawing and exact stitching price right away.
        </p>

        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', fontSize: '0.82rem', color: 'var(--text-main)' }}>
          <span style={{ background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', padding: '0.38rem 0.75rem', borderRadius: '6px' }}>
            <strong>1.</strong> Pick your cuts &amp; cloth
          </span>
          <span style={{ background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', padding: '0.38rem 0.75rem', borderRadius: '6px' }}>
            <strong>2.</strong> Check live preview &amp; price
          </span>
          <span style={{ background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', padding: '0.38rem 0.75rem', borderRadius: '6px' }}>
            <strong>3.</strong> Enter size &amp; pay 20% advance to book
          </span>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 300px), 1fr))', gap: '2rem', alignItems: 'start' }}>
        {/* Left Column: Simple Step-by-Step Builder */}
        <div>
          {/* 4 Step Selector Tabs */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(115px, 1fr))', gap: '0.5rem', marginBottom: '1.25rem' }}>
            {STUDIO_STEPS.map((s) => {
              const isCurrent = activeStep === s.id;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => handleSelectStep(s.id)}
                  style={{
                    padding: '0.65rem 0.55rem',
                    borderRadius: '8px',
                    border: isCurrent ? '2px solid var(--btn-bg)' : '1px solid var(--border-color)',
                    background: isCurrent ? 'var(--btn-bg)' : 'var(--bg-surface)',
                    color: isCurrent ? 'var(--btn-text)' : 'var(--text-main)',
                    fontWeight: isCurrent ? 700 : 500,
                    fontSize: '0.8rem',
                    cursor: 'pointer',
                    textAlign: 'center',
                    transition: 'all 0.15s ease'
                  }}
                >
                  {s.id}. {s.title}
                </button>
              );
            })}
          </div>

          {/* Active Step Card */}
          <div className="card" style={{ padding: '1.5rem' }}>
            {activeStep === 1 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.65rem', borderBottom: '1px solid var(--border-color)' }}>
                  <div>
                    <h3 style={{ fontSize: '1.15rem', margin: 0, fontWeight: 700, color: 'var(--text-main)' }}>Step 1: Choose Front Neck</h3>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0.2rem 0 0 0' }}>
                      Pick how you want the front neck of your blouse cut.
                    </p>
                  </div>
                  <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--gold-text)' }}>
                    {frontPrice > 0 ? `+₹${frontPrice}` : 'Included'}
                  </span>
                </div>

                <OptionGrid
                  options={FRONT_NECK_OPTIONS}
                  selectedName={frontNeck}
                  onSelect={(name) => {
                    setFrontNeck(name);
                    setPreviewView('front');
                  }}
                />
              </div>
            )}

            {activeStep === 2 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.65rem', borderBottom: '1px solid var(--border-color)' }}>
                  <div>
                    <h3 style={{ fontSize: '1.15rem', margin: 0, fontWeight: 700, color: 'var(--text-main)' }}>Step 2: Choose Back Design</h3>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0.2rem 0 0 0' }}>
                      Pick your back neck shape, tie dori, or button style.
                    </p>
                  </div>
                  <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--gold-text)' }}>
                    {backPrice > 0 ? `+₹${backPrice}` : 'Included'}
                  </span>
                </div>

                <OptionGrid
                  options={BACK_DESIGN_OPTIONS}
                  selectedName={backDesign}
                  onSelect={(name) => {
                    setBackDesign(name);
                    setPreviewView('back');
                  }}
                />
              </div>
            )}

            {activeStep === 3 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', paddingBottom: '0.65rem', borderBottom: '1px solid var(--border-color)' }}>
                  <div>
                    <h3 style={{ fontSize: '1.15rem', margin: 0, fontWeight: 700, color: 'var(--text-main)' }}>Step 3: Choose Sleeve Length</h3>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0.2rem 0 0 0' }}>
                      Select sleeve length based on your saree border and comfort.
                    </p>
                  </div>
                  <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--gold-text)' }}>
                    {sleevePrice > 0 ? `+₹${sleevePrice}` : 'Included'}
                  </span>
                </div>

                <OptionGrid
                  options={SLEEVE_OPTIONS}
                  selectedName={sleeveStyle}
                  onSelect={(name) => setSleeveStyle(name)}
                />
              </div>
            )}

            {activeStep === 4 && (
              <div>
                <div style={{ marginBottom: '1rem', paddingBottom: '0.65rem', borderBottom: '1px solid var(--border-color)' }}>
                  <h3 style={{ fontSize: '1.15rem', margin: 0, fontWeight: 700, color: 'var(--text-main)' }}>Step 4: Your Saree Cloth &amp; Add-ons</h3>
                  <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '0.2rem 0 0 0' }}>
                    Tell us what type of blouse cloth you are sending and pick optional finishing add-ons.
                  </p>
                </div>

                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.6rem' }}>
                  Blouse Cloth Type (No Extra Charge)
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '0.7rem', marginBottom: '1.5rem' }}>
                  {FABRIC_OPTIONS.map((f) => {
                    const isSelected = fabricType === f.id;
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setFabricType(f.id)}
                        style={{
                          textAlign: 'left',
                          padding: '0.8rem 0.9rem',
                          borderRadius: '10px',
                          border: isSelected ? '2px solid var(--gold-text)' : '1px solid var(--border-color)',
                          background: isSelected ? 'var(--cream-surface)' : 'var(--bg-surface)',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.7rem'
                        }}
                      >
                        <span
                          style={{
                            width: '22px',
                            height: '22px',
                            borderRadius: '50%',
                            backgroundColor: f.color,
                            border: '2px solid #FFFFFF',
                            boxShadow: '0 0 0 1px #D1D5DB',
                            flexShrink: 0
                          }}
                        />
                        <div>
                          <div style={{ fontWeight: 700, fontSize: '0.88rem', color: 'var(--text-main)' }}>{f.label}</div>
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>{f.note}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div style={{ fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-main)', marginBottom: '0.6rem' }}>
                  Optional Add-ons
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '0.85rem' }}>
                  <label
                    htmlFor="studio-padding"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.9rem',
                      border: padding ? '1.5px solid var(--gold-text)' : '1px solid var(--border-color)',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      background: padding ? 'var(--cream-surface)' : 'var(--bg-surface)'
                    }}
                  >
                    <input
                      id="studio-padding"
                      name="padding"
                      type="checkbox"
                      checked={padding}
                      onChange={(e) => setPadding(e.target.checked)}
                      style={{ width: '18px', height: '18px' }}
                    />
                    <div>
                      <strong style={{ fontSize: '0.88rem', color: 'var(--text-main)' }}>Padded Cups (+₹250)</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Soft built-in cups for neat fit</div>
                    </div>
                  </label>

                  <label
                    htmlFor="studio-piping"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.75rem',
                      padding: '0.9rem',
                      border: piping === 'Gold Zari Contrast Piping' ? '1.5px solid var(--gold-text)' : '1px solid var(--border-color)',
                      borderRadius: '10px',
                      cursor: 'pointer',
                      background: piping === 'Gold Zari Contrast Piping' ? 'var(--cream-surface)' : 'var(--bg-surface)'
                    }}
                  >
                    <input
                      id="studio-piping"
                      name="piping"
                      type="checkbox"
                      checked={piping === 'Gold Zari Contrast Piping'}
                      onChange={(e) => setPiping(e.target.checked ? 'Gold Zari Contrast Piping' : 'Self Fabric Piping')}
                      style={{ width: '18px', height: '18px' }}
                    />
                    <div>
                      <strong style={{ fontSize: '0.88rem', color: 'var(--text-main)' }}>Gold Border Piping (+₹150)</strong>
                      <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Thin gold edge around neck &amp; sleeves</div>
                    </div>
                  </label>
                </div>
              </div>
            )}

            {/* Step Navigation Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '1.5rem', paddingTop: '1rem', borderTop: '1px solid var(--border-color)', gap: '0.75rem' }}>
              <button
                type="button"
                disabled={activeStep === 1}
                onClick={() => handleSelectStep(activeStep - 1)}
                className="btn btn-outline"
                style={{ padding: '0.55rem 1.15rem', fontSize: '0.84rem', opacity: activeStep === 1 ? 0.45 : 1 }}
              >
                ← Previous
              </button>

              {activeStep < 4 ? (
                <button
                  type="button"
                  onClick={() => handleSelectStep(activeStep + 1)}
                  className="btn btn-primary"
                  style={{ padding: '0.6rem 1.35rem', fontSize: '0.86rem' }}
                >
                  Next: {STUDIO_STEPS[activeStep].title} →
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleProceedToOrder}
                  className="btn btn-primary"
                  style={{ padding: '0.6rem 1.35rem', fontSize: '0.86rem' }}
                >
                  Continue to Checkout →
                </button>
              )}
            </div>
          </div>

          {/* Quick Selection Strip */}
          <div style={{ marginTop: '1rem', padding: '0.85rem 1rem', background: 'var(--bg-surface-elevated)', border: '1px solid var(--border-color)', borderRadius: '10px', fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', flexWrap: 'wrap', gap: '0.75rem', justifyContent: 'space-between' }}>
            <span><strong style={{color: 'var(--text-main)'}}>Front:</strong> {frontLabel}</span>
            <span><strong style={{color: 'var(--text-main)'}}>Back:</strong> {backLabel}</span>
            <span><strong style={{color: 'var(--text-main)'}}>Sleeves:</strong> {sleeveLabel}</span>
          </div>
        </div>

        {/* Right Column: Live Drawing + Clear Price Summary */}
        <div style={{ position: 'sticky', top: '90px' }}>
          <BlousePreview
            frontNeck={frontNeck}
            backDesign={backDesign}
            sleeveStyle={sleeveStyle}
            fabricType={fabricType}
            padding={padding}
            piping={piping}
            activeView={previewView}
            onViewChange={setPreviewView}
            selectedColor={previewColor}
            onColorChange={setPreviewColor}
          />

          <div className="card" style={{ padding: '1.5rem', background: 'var(--bg-surface)', border: '1px solid var(--border-color)' }}>
            <h3 style={{ fontSize: '1.15rem', fontWeight: 700, margin: '0 0 1rem 0', paddingBottom: '0.75rem', borderBottom: '1px solid var(--border-color)', color: 'var(--text-main)' }}>
              Your Custom Blouse Summary
            </h3>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', fontSize: '0.88rem', borderBottom: '1px solid var(--border-color)', paddingBottom: '1rem', marginBottom: '1rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Base Stitching &amp; Cotton Lining</span>
                <strong>₹{basePrice}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Front ({frontLabel})</span>
                <strong>{frontPrice > 0 ? `+₹${frontPrice}` : 'Included'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Back ({backLabel})</span>
                <strong>{backPrice > 0 ? `+₹${backPrice}` : 'Included'}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ color: 'var(--text-muted)' }}>Sleeves ({sleeveLabel})</span>
                <strong>{sleevePrice > 0 ? `+₹${sleevePrice}` : 'Included'}</strong>
              </div>
              {padding && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Padded Cups</span>
                  <strong>+₹{paddingPrice}</strong>
                </div>
              )}
              {piping === 'Gold Zari Contrast Piping' && (
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Gold Piping</span>
                  <strong>+₹{pipingPrice}</strong>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: '0.4rem' }}>
              <span style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--text-main)' }}>Total Stitching Price</span>
              <span style={{ fontSize: '1.65rem', fontWeight: 800, color: 'var(--text-main)' }}>₹{totalCalculated}</span>
            </div>

            <div style={{ fontSize: '0.82rem', color: '#065F46', background: '#ECFDF5', border: '1px solid #A7F3D0', padding: '0.55rem 0.75rem', borderRadius: '6px', marginBottom: '1rem', fontWeight: 600 }}>
              Book today with 20% advance (₹{advance20}) • Pay rest after stitching
            </div>

            <button
              type="button"
              onClick={handleProceedToOrder}
              className="btn btn-primary"
              style={{ width: '100%', padding: '0.9rem 1.25rem', fontSize: '0.95rem', marginBottom: '0.65rem' }}
            >
              Order Custom Blouse (₹{totalCalculated}) →
            </button>

            <a
              href={whatsappHelpUrl}
              target="_blank"
              rel="noreferrer"
              className="btn btn-outline"
              style={{
                width: '100%',
                padding: '0.65rem 1rem',
                fontSize: '0.84rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                textDecoration: 'none',
                color: '#15803D',
                borderColor: '#BBF7D0',
                backgroundColor: '#F0FDF4'
              }}
            >
              <WhatsAppIcon size={15} color="#15803D" /> Have Questions? Ask on WhatsApp
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CustomStudio;
