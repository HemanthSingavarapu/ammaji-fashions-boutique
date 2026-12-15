import { useState, useEffect, useRef, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import api, { getStoredToken } from '../services/api';
import { resolveMediaUrl } from '../utils/designImages';
import { lookupPincodeDetails } from '../utils/locationLookup';
import { SparklesIcon, WhatsAppIcon, ArrowRightIcon } from './Icons';
import './AtelierChatbot.css';

const CHAT_STORAGE_KEY = 'ammaji_atelier_chat_v3';
const BOUTIQUE_WA_NUMBER = '918341085629';

const DEFAULT_SUGGESTIONS = [
  'Show all designs',
  'Custom Studio prices',
  'Track my order',
  'My wishlist',
  'My measurements',
  'Designs under ₹1,500'
];

const STATUS_PROGRESS = {
  ORDER_PLACED: 12,
  PAYMENT_UNDER_REVIEW: 18,
  PAYMENT_CONFIRMED: 25,
  MATERIAL_AWAITING: 32,
  MATERIAL_RECEIVED: 45,
  DESIGNING_IN_PROGRESS: 58,
  STITCHING_IN_PROGRESS: 72,
  QUALITY_CHECK: 85,
  READY_FOR_DELIVERY: 92,
  SHIPPED: 96,
  DELIVERED: 100,
  CANCELLED: 0
};

function formatStatusLabel(status) {
  return String(status || 'ORDER_PLACED')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (l) => l.toUpperCase());
}

function createWelcomeMessage(user) {
  const firstName = user?.name ? ` ${user.name.split(' ')[0]}` : '';
  return {
    id: 'welcome',
    role: 'assistant',
    text: `Namaste${firstName}! I'm the **Ammaji Atelier Assistant**. Paste any **Order Number** to see full live status & payment details here, or ask for **designs**, **studio add-ons**, and **measurements**.`,
    orders: [],
    designs: [],
    categories: [],
    addons: [],
    measurements: null,
    actions: [
      { label: 'Browse All Designs', to: '/catalogue' },
      { label: 'Custom Studio', to: '/studio' }
    ],
    whatsappText: 'Hi Ammaji Fashions! I need help with a blouse design or stitching order.'
  };
}

function renderFormattedText(text) {
  const parts = String(text || '').split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <span key={idx}>{part}</span>;
  });
}

function normalizeOrderForCard(o) {
  const latestNote = Array.isArray(o.statusHistory) && o.statusHistory.length > 0
    ? o.statusHistory[0].comment
    : null;
  return {
    id: o.id,
    orderNumber: o.orderNumber,
    designName: o.design?.name || o.customDesignName || 'Custom Blouse Design',
    imageUrl: o.design?.imageUrl || null,
    orderStatus: o.orderStatus,
    statusLabel: formatStatusLabel(o.orderStatus),
    progressPct: STATUS_PROGRESS[o.orderStatus] ?? 20,
    amount: Number(o.amount || 0),
    paidAmount: Number(o.paidAmount || 0),
    balanceAmount: Number(o.balanceAmount || 0),
    balancePaymentStatus: o.balancePaymentStatus,
    courierOption: o.courierOption,
    latestComment: latestNote
  };
}

async function runDirectEndpointFallback(trimmed, user) {
  const q = trimmed.toLowerCase();
  const orderMatches = trimmed.toUpperCase().match(/#?([A-Z]{1,6}[-_]?\d{3,}[A-Z0-9-]*|\b\d{6,16}\b)/g) || [];
  const wantsOrder =
    orderMatches.length > 0 ||
    ['order', 'track', 'status', 'delivery', 'balance'].some((k) => q.includes(k));

  if (wantsOrder) {
    if (orderMatches.length > 0) {
      const code = orderMatches[0].replace(/^#/, '');
      try {
        const res = await api.get(`/orders/track/${encodeURIComponent(code)}`, { skipWakeTrack: true });
        if (res.data) {
          return {
            text: `Here is the live status for **#${res.data.orderNumber}**:`,
            orders: [normalizeOrderForCard(res.data)],
            actions: [{ label: 'Open Track Order', to: `/track?orderId=${encodeURIComponent(res.data.orderNumber)}` }]
          };
        }
      } catch {
        return {
          text: `I couldn't find an order matching **#${code}**. Please verify the exact order number.`,
          actions: [{ label: 'Open Track Order', to: '/track' }]
        };
      }
    }

    if (user && getStoredToken()) {
      try {
        const res = await api.get('/orders/my-orders', { skipWakeTrack: true });
        const list = Array.isArray(res.data) ? res.data.slice(0, 3) : [];
        if (list.length > 0) {
          return {
            text: `Here are your latest **${list.length}** order${list.length > 1 ? 's' : ''}:`,
            orders: list.map(normalizeOrderForCard),
            actions: [{ label: 'My Orders', to: '/orders' }]
          };
        }
      } catch {
        // fall through
      }
    }
    return {
      text: 'Enter your **Order Number** (like `BL2026...`) right here, or sign in to view all your active orders.',
      actions: [{ label: 'Open Track Order', to: '/track' }]
    };
  }

  if (q.includes('addon') || q.includes('add-on') || q.includes('studio')) {
    try {
      const res = await api.get('/storefront-config', { skipWakeTrack: true });
      const addons = Array.isArray(res.data?.addons) ? res.data.addons : [];
      if (addons.length > 0) {
        return {
          text: 'Here are our live **Custom Studio** add-ons:',
          addons,
          actions: [{ label: 'Open Custom Studio', to: '/studio' }]
        };
      }
    } catch {
      // ignore
    }
  }

  if (q.includes('measure') || q.includes('size')) {
    if (user && getStoredToken()) {
      try {
        const res = await api.get('/users/me/measurements', { skipWakeTrack: true });
        if (res.data) {
          const map = {
            Bust: res.data.bust,
            Waist: res.data.waist,
            Shoulder: res.data.shoulder,
            'Blouse Length': res.data.blouseLength,
            'Sleeve Length': res.data.sleeveLength,
            Armhole: res.data.armhole,
            'Front Neck': res.data.frontNeck,
            'Back Neck': res.data.backNeck
          };
          const cleaned = Object.fromEntries(Object.entries(map).filter(([, v]) => v != null));
          if (Object.keys(cleaned).length > 0) {
            return {
              text: 'Here are your **saved measurements** (in inches):',
              measurements: cleaned,
              actions: [{ label: 'Edit in Profile', to: '/profile' }]
            };
          }
        }
      } catch {
        // ignore
      }
    }
    return {
      text: 'Save your 8-point measurements in Profile / Measurement Guide, or select **Send Sample Blouse with Pickup** at checkout.',
      actions: [{ label: 'Measurement Guide', to: '/guide' }]
    };
  }

  // Try fetching live designs directly for any design/budget/general query
  try {
    const res = await api.get('/designs', { skipWakeTrack: true });
    let list = Array.isArray(res.data) ? res.data : [];
    const budgetMatch = trimmed.match(/(?:under|below|within|₹|rs\.?)\s*(\d{3,5})/i);
    if (budgetMatch) {
      const cap = Number(budgetMatch[1]);
      const filtered = list.filter((d) => Number(d.price || 0) <= cap);
      if (filtered.length > 0) list = filtered;
    }
    const tokens = q.split(/\s+/).filter((w) => w.length > 2 && !['show', 'designs', 'design', 'blouse', 'under', 'all', 'find'].includes(w));
    if (tokens.length > 0) {
      const matched = list.filter((d) => {
        const hay = `${d.name || ''} ${d.description || ''} ${d.category?.name || ''}`.toLowerCase();
        return tokens.some((t) => hay.includes(t));
      });
      if (matched.length > 0) list = matched;
    }
    if (list.length > 0) {
      return {
        text: `Showing **${Math.min(6, list.length)}** blouse design${list.length > 1 ? 's' : ''} from our collection:`,
        designs: list.slice(0, 6).map((d) => ({
          id: d.id,
          name: d.name,
          description: (d.description || '').slice(0, 110),
          price: Number(d.price || 0),
          imageUrl: d.imageUrl,
          categoryName: d.category?.name || null
        })),
        actions: [{ label: 'Browse Full Catalogue', to: '/catalogue' }]
      };
    }
  } catch {
    // ignore
  }

  return {
    text: 'I can show blouse designs, check any Order Number, display Custom Studio add-ons, or connect you with our tailor on WhatsApp.',
    actions: [
      { label: 'Browse Catalogue', to: '/catalogue' },
      { label: 'Custom Studio', to: '/studio' }
    ]
  };
}

export default function AtelierChatbot() {
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [suggestions, setSuggestions] = useState(DEFAULT_SUGGESTIONS);
  const [messages, setMessages] = useState(() => {
    try {
      const raw = sessionStorage.getItem(CHAT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [createWelcomeMessage(user)];
  });

  const listRef = useRef(null);
  const msgSeqRef = useRef(1);

  useEffect(() => {
    try {
      sessionStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(messages.slice(-20)));
    } catch {
      // ignore storage errors
    }
  }, [messages]);

  useEffect(() => {
    if (isOpen && listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, loading, isOpen]);

  const sendMessage = async (rawText) => {
    const trimmed = String(rawText || input).trim();
    if (!trimmed || loading) return;

    const nextSeq = () => {
      msgSeqRef.current += 1;
      return msgSeqRef.current;
    };

    const userMsg = {
      id: `u_${nextSeq()}`,
      role: 'user',
      text: trimmed
    };

    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setInput('');
    setLoading(true);

    // Client-side 6-digit Indian pincode pickup & delivery checker
    const pinMatch = trimmed.match(/\b([1-9]\d{5})\b/);
    const looksLikeOrder = /\b[A-Z]{1,6}[-_]?\d{3,}/i.test(trimmed);
    if (pinMatch && !looksLikeOrder) {
      const pin = pinMatch[1];
      try {
        const pinRes = await lookupPincodeDetails(pin, { persistNavbar: true });
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${nextSeq()}`,
            role: 'assistant',
            text: pinRes.ok
              ? `Great news! **Doorstep Pickup & Delivery** is available for **PIN ${pin}**:`
              : `We checked **PIN ${pin}**: ${pinRes.msg || 'Please verify your 6-digit pincode.'}`,
            pincodeResult: pinRes.ok ? { pin, ...pinRes } : null,
            orders: [],
            designs: [],
            categories: [],
            addons: [],
            measurements: null,
            estimate: null,
            actions: [
              { label: 'Browse Designs', to: '/catalogue' },
              { label: 'Open Custom Studio', to: '/studio' }
            ],
            whatsappText: `Hi Ammaji Fashions! Can you confirm pickup for PIN ${pin}?`
          }
        ]);
      } finally {
        setLoading(false);
      }
      return;
    }

    try {
      const historyPayload = nextMessages.slice(-6).map((m) => ({
        role: m.role,
        text: m.text
      }));
      const res = await api.post(
        '/chat',
        { message: trimmed, history: historyPayload },
        { skipWakeTrack: true, timeout: 15000 }
      );
      const data = res.data || {};
      const botMsg = {
        id: `a_${nextSeq()}`,
        role: 'assistant',
        text: data.reply || 'Here is what I found:',
        orders: Array.isArray(data.orders) ? data.orders : [],
        designs: Array.isArray(data.designs) ? data.designs : [],
        categories: Array.isArray(data.categories) ? data.categories : [],
        addons: Array.isArray(data.addons) ? data.addons : [],
        measurements: data.measurements || null,
        estimate: data.estimate || null,
        actions: Array.isArray(data.actions) ? data.actions : [],
        whatsappText: data.whatsappText || `Hi Ammaji Fashions! I have a question: ${trimmed}`
      };
      setMessages((prev) => [...prev, botMsg]);
      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setSuggestions(data.suggestions);
      }
    } catch {
      const fallback = await runDirectEndpointFallback(trimmed, user);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${nextSeq()}`,
          role: 'assistant',
          text: fallback.text,
          orders: fallback.orders || [],
          designs: fallback.designs || [],
          categories: fallback.categories || [],
          addons: fallback.addons || [],
          measurements: fallback.measurements || null,
          estimate: fallback.estimate || null,
          actions: fallback.actions || [],
          whatsappText: `Hi Ammaji Fashions! I have a question: ${trimmed}`
        }
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    const fresh = [createWelcomeMessage(user)];
    setMessages(fresh);
    setSuggestions(DEFAULT_SUGGESTIONS);
  };

  const handleNavigate = (path) => {
    setIsOpen(false);
    navigate(path);
  };

  const latestWaText =
    [...messages].reverse().find((m) => m.whatsappText)?.whatsappText ||
    'Hi Ammaji Fashions! I need help with a blouse design or stitching order.';

  return (
    <>
      {isOpen && (
        <section
          className="atelier-chat-window"
          aria-label="Ammaji Atelier Assistant"
          role="dialog"
        >
          <header className="atelier-chat-header">
            <div className="atelier-chat-title-wrap">
              <div className="atelier-chat-avatar" aria-hidden="true">
                <SparklesIcon size={16} color="#E5C158" />
              </div>
              <div style={{minWidth: 0}}>
                <div style={{fontSize: '0.9rem', fontWeight: 700, color: '#FFFFFF', lineHeight: 1.2}}>
                  Atelier Assistant
                </div>
                <div style={{fontSize: '0.7rem', color: 'rgba(245,242,235,0.72)'}}>
                  Live designs, order tracker & guide
                </div>
              </div>
            </div>

            <div className="atelier-chat-header-actions">
              <a
                href={`https://wa.me/${BOUTIQUE_WA_NUMBER}?text=${encodeURIComponent(latestWaText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="atelier-chat-icon-btn"
                title="Talk to Tailor on WhatsApp"
                aria-label="Talk to Tailor on WhatsApp"
              >
                <WhatsAppIcon size={13} color="#22C55E" />
                <span>Tailor</span>
              </a>
              <button
                type="button"
                className="atelier-chat-icon-btn"
                onClick={handleReset}
                title="Reset chat"
              >
                Reset
              </button>
              <button
                type="button"
                className="atelier-chat-icon-btn"
                onClick={() => setIsOpen(false)}
                aria-label="Close assistant"
                style={{padding: '0 0.5rem'}}
              >
                ✕
              </button>
            </div>
          </header>

          <div className="atelier-chat-messages" ref={listRef}>
            {messages.map((msg) => (
              <div key={msg.id} className={`atelier-msg-row ${msg.role}`}>
                <div className="atelier-msg-bubble">{renderFormattedText(msg.text)}</div>

                {/* Pincode Pickup Card */}
                {msg.pincodeResult && (
                  <div className="atelier-chat-pincode-card">
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem'}}>
                      <strong style={{color: 'var(--success-color)'}}>✓ Doorstep Pickup &amp; Drop Available</strong>
                      <span className="atelier-order-badge">{msg.pincodeResult.pin}</span>
                    </div>
                    <div style={{color: 'var(--text-main)', fontWeight: 600}}>
                      {msg.pincodeResult.msg}
                    </div>
                    <div style={{fontSize: '0.72rem', color: 'var(--text-muted)'}}>
                      Saved as your active delivery location in the top bar.
                    </div>
                  </div>
                )}

                {/* Custom Studio Live Price Estimate Card */}
                {msg.estimate && Array.isArray(msg.estimate.items) && (
                  <div className="atelier-chat-estimate-card">
                    <div style={{fontSize: '0.76rem', fontWeight: 700, color: 'var(--gold-text)', textTransform: 'uppercase', letterSpacing: '0.06em'}}>
                      Live Custom Studio Estimate
                    </div>
                    {msg.estimate.items.map((item, idx) => (
                      <div key={idx} className="atelier-estimate-row">
                        <span>{item.label}</span>
                        <strong style={{color: 'var(--text-main)'}}>₹{Number(item.price || 0).toLocaleString('en-IN')}</strong>
                      </div>
                    ))}
                    <div className="atelier-estimate-total">
                      <span>Estimated Total</span>
                      <span>₹{Number(msg.estimate.total || 0).toLocaleString('en-IN')}</span>
                    </div>
                    <div style={{fontSize: '0.72rem', color: 'var(--success-color)', fontWeight: 600}}>
                      Book with 20% advance: ₹{Number(msg.estimate.advance20 || 0).toLocaleString('en-IN')}
                    </div>
                  </div>
                )}

                {/* Live Order Status Cards */}
                {msg.orders && msg.orders.length > 0 && (
                  <div className="atelier-chat-orders">
                    {msg.orders.map((ord) => (
                      <div key={ord.id || ord.orderNumber} className="atelier-chat-order-card">
                        <div className="atelier-order-top">
                          <span className="atelier-order-num">#{ord.orderNumber}</span>
                          <span className="atelier-order-badge">{ord.statusLabel}</span>
                        </div>

                        <div className="atelier-order-progress-track" aria-hidden="true">
                          <div
                            className="atelier-order-progress-fill"
                            style={{width: `${ord.progressPct || 15}%`}}
                          />
                        </div>

                        <div className="atelier-order-mid">
                          {ord.imageUrl && (
                            <img
                              src={resolveMediaUrl(ord.imageUrl)}
                              alt={ord.designName}
                              className="atelier-chat-design-thumb"
                              style={{width: '44px', height: '44px'}}
                            />
                          )}
                          <div style={{minWidth: 0, flex: 1}}>
                            <div style={{fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)'}}>
                              {ord.designName}
                            </div>
                            <div style={{fontSize: '0.73rem', color: 'var(--text-muted)'}}>
                              {ord.courierOption === 'BOUTIQUE' ? 'Doorstep Pickup & Drop' : 'Self Cloth Drop'}
                            </div>
                          </div>
                        </div>

                        <div className="atelier-order-meta">
                          <div>
                            <div style={{color: 'var(--text-muted)'}}>Total</div>
                            <strong style={{color: 'var(--text-main)'}}>₹{ord.amount.toLocaleString('en-IN')}</strong>
                          </div>
                          <div>
                            <div style={{color: 'var(--text-muted)'}}>Paid</div>
                            <strong style={{color: 'var(--success-color)'}}>₹{ord.paidAmount.toLocaleString('en-IN')}</strong>
                          </div>
                          <div>
                            <div style={{color: 'var(--text-muted)'}}>Balance</div>
                            <strong style={{color: ord.balanceAmount > 0 && ord.balancePaymentStatus !== 'VERIFIED' ? 'var(--gold-text)' : 'var(--text-main)'}}>
                              ₹{(ord.balancePaymentStatus === 'VERIFIED' ? 0 : ord.balanceAmount).toLocaleString('en-IN')}
                            </strong>
                          </div>
                        </div>

                        {ord.latestComment && (
                          <div className="atelier-order-note">
                            Note: {ord.latestComment}
                          </div>
                        )}

                        <div className="atelier-order-btns">
                          <button
                            type="button"
                            className="atelier-mini-btn primary"
                            onClick={() => handleNavigate(`/track?orderId=${encodeURIComponent(ord.orderNumber)}`)}
                          >
                            Track Full Timeline →
                          </button>
                          {user && (
                            <button
                              type="button"
                              className="atelier-mini-btn"
                              onClick={() => handleNavigate('/orders')}
                            >
                              My Orders
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Category Quick Filter Pills */}
                {msg.categories && msg.categories.length > 0 && (
                  <div className="atelier-chat-actions">
                    {msg.categories.map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        className="atelier-chat-chip"
                        onClick={() => sendMessage(`Show ${cat} designs`)}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                )}

                {/* Live Design Cards */}
                {msg.designs && msg.designs.length > 0 && (
                  <div className="atelier-chat-designs">
                    {msg.designs.map((design) => (
                      <div key={design.id} className="atelier-chat-design-card">
                        {design.imageUrl && (
                          <img
                            src={resolveMediaUrl(design.imageUrl)}
                            alt={design.name}
                            className="atelier-chat-design-thumb"
                          />
                        )}
                        <div style={{flex: 1, minWidth: 0}}>
                          <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: '0.4rem'}}>
                            <div style={{fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
                              {design.name}
                            </div>
                            <span style={{fontSize: '0.8rem', fontWeight: 700, color: 'var(--gold-text)', flexShrink: 0}}>
                              ₹{Number(design.price || 0).toLocaleString('en-IN')}
                            </span>
                          </div>
                          <div style={{fontSize: '0.72rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
                            {design.categoryName || 'Bespoke Design'}
                            {design.description ? ` • ${design.description}` : ''}
                          </div>
                          <div className="atelier-design-btns">
                            <button
                              type="button"
                              className="atelier-mini-btn"
                              onClick={() => handleNavigate(`/design/${design.id}`)}
                            >
                              View Design
                            </button>
                            <button
                              type="button"
                              className="atelier-mini-btn primary"
                              onClick={() => handleNavigate(`/checkout/${design.id}`)}
                            >
                              Order Now
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Live Custom Studio Add-ons */}
                {msg.addons && msg.addons.length > 0 && (
                  <div className="atelier-chat-addons">
                    {msg.addons.map((addon, idx) => (
                      <div key={addon.id || idx} className="atelier-chat-addon-row">
                        <div style={{minWidth: 0}}>
                          <strong style={{color: 'var(--text-main)'}}>{addon.name}</strong>
                          {addon.description && (
                            <div style={{fontSize: '0.71rem', color: 'var(--text-muted)'}}>{addon.description}</div>
                          )}
                        </div>
                        <strong style={{color: 'var(--gold-text)', flexShrink: 0}}>
                          +₹{Number(addon.price || 0).toLocaleString('en-IN')}
                        </strong>
                      </div>
                    ))}
                  </div>
                )}

                {/* Saved Measurements Grid */}
                {msg.measurements && Object.keys(msg.measurements).length > 0 && (
                  <div className="atelier-chat-meas-grid">
                    {Object.entries(msg.measurements).map(([k, v]) => (
                      <div key={k} style={{display: 'flex', justifyContent: 'space-between', gap: '0.4rem'}}>
                        <span style={{color: 'var(--text-muted)'}}>{k}</span>
                        <strong style={{color: 'var(--text-main)'}}>{v}&quot;</strong>
                      </div>
                    ))}
                  </div>
                )}

                {msg.actions && msg.actions.length > 0 && (
                  <div className="atelier-chat-actions">
                    {msg.actions.map((act, idx) => (
                      <button
                        key={`${act.to}_${idx}`}
                        type="button"
                        className="atelier-chat-action-btn"
                        onClick={() => handleNavigate(act.to)}
                      >
                        {act.label} →
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))}

            {loading && (
              <div className="atelier-msg-row assistant">
                <div className="atelier-msg-bubble">
                  <div className="atelier-typing-dots" aria-label="Assistant is typing">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="atelier-chat-suggestions" aria-label="Suggested questions">
            {suggestions.map((sug) => (
              <button
                key={sug}
                type="button"
                className="atelier-chat-chip"
                onClick={() => sendMessage(sug)}
                disabled={loading}
              >
                {sug}
              </button>
            ))}
          </div>

          <form
            className="atelier-chat-input-bar"
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
          >
            <input
              type="text"
              className="atelier-chat-input"
              placeholder="Order #, pincode, designs, studio price..."
              value={input}
              onChange={(e) => setInput(e.target.value)}
              maxLength={400}
              aria-label="Ask Atelier Assistant"
            />
            <button
              type="submit"
              className="atelier-chat-send-btn"
              disabled={!input.trim() || loading}
              aria-label="Send message"
            >
              <ArrowRightIcon size={16} color="currentColor" />
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="atelier-chat-launcher"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-label={isOpen ? 'Close Atelier Assistant' : 'Open Atelier Assistant'}
        aria-expanded={isOpen}
      >
        <SparklesIcon size={18} color="#E5C158" />
        <span>{isOpen ? 'Close' : 'Ask Atelier'}</span>
      </button>
    </>
  );
}
