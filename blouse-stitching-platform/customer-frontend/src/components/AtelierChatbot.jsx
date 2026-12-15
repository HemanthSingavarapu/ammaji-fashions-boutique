import { useState, useEffect, useRef, useContext } from 'react';
import { useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import api from '../services/api';
import { resolveMediaUrl } from '../utils/designImages';
import { SparklesIcon, WhatsAppIcon, ArrowRightIcon } from './Icons';
import './AtelierChatbot.css';

const CHAT_STORAGE_KEY = 'ammaji_atelier_chat_v1';
const BOUTIQUE_WA_NUMBER = '918341085629';

const DEFAULT_SUGGESTIONS = [
  'Show designs under ₹1,500',
  'Saree blouse pairing tips',
  'How much cloth needed?',
  'Track my order',
  '7-day free alterations'
];

function createWelcomeMessage(user) {
  const firstName = user?.name ? ` ${user.name.split(' ')[0]}` : '';
  return {
    id: 'welcome',
    role: 'assistant',
    text: `Namaste${firstName}! I'm the **Ammaji Atelier Assistant**. Ask me to find blouse designs by budget or saree type, check cloth lengths, guide measurements, or track your order.`,
    designs: [],
    actions: [
      { label: 'Browse Designs', to: '/catalogue' },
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

function buildLocalFallbackReply(text) {
  const q = text.toLowerCase();
  if (q.includes('cloth') || q.includes('meter')) {
    return {
      text: 'For **short sleeves or sleeveless**, **0.75–0.85m** is enough. For **elbow sleeves or bridal Maggam**, keep **1.0–1.25m** ready.',
      actions: [{ label: 'Measurement Guide', to: '/guide' }]
    };
  }
  if (q.includes('track') || q.includes('order')) {
    return {
      text: 'You can track your stitching progress anytime using your Order Number on the Track Order page.',
      actions: [{ label: 'Track Order', to: '/track' }]
    };
  }
  if (q.includes('alter')) {
    return {
      text: 'Every stitched blouse includes **7-day free alterations**. Open My Orders after delivery to request an adjustment.',
      actions: [{ label: 'My Orders', to: '/orders' }]
    };
  }
  return {
    text: 'I can help you browse blouse designs, open Custom Studio, check measurements, or connect directly with our tailor on WhatsApp.',
    actions: [
      { label: 'Browse Designs', to: '/catalogue' },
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
        text: data.reply || 'How can I help with your blouse today?',
        designs: Array.isArray(data.designs) ? data.designs : [],
        actions: Array.isArray(data.actions) ? data.actions : [],
        whatsappText: data.whatsappText || `Hi Ammaji Fashions! I have a question: ${trimmed}`
      };
      setMessages((prev) => [...prev, botMsg]);
      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setSuggestions(data.suggestions);
      }
    } catch {
      const fallback = buildLocalFallbackReply(trimmed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${nextSeq()}`,
          role: 'assistant',
          text: fallback.text,
          designs: [],
          actions: fallback.actions,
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
                  Designs, cloth guide & order status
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

                {msg.designs && msg.designs.length > 0 && (
                  <div className="atelier-chat-designs">
                    {msg.designs.map((design) => (
                      <button
                        key={design.id}
                        type="button"
                        className="atelier-chat-design-card"
                        onClick={() => handleNavigate(`/design/${design.id}`)}
                      >
                        {design.imageUrl && (
                          <img
                            src={resolveMediaUrl(design.imageUrl)}
                            alt={design.name}
                            className="atelier-chat-design-thumb"
                          />
                        )}
                        <div style={{flex: 1, minWidth: 0}}>
                          <div style={{fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-main)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis'}}>
                            {design.name}
                          </div>
                          <div style={{fontSize: '0.73rem', color: 'var(--text-muted)'}}>
                            {design.categoryName || 'Bespoke Design'}
                          </div>
                        </div>
                        <div style={{fontSize: '0.82rem', fontWeight: 700, color: 'var(--gold-text)', flexShrink: 0}}>
                          ₹{Number(design.price || 0).toLocaleString('en-IN')}
                        </div>
                      </button>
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
              placeholder="Ask about designs, cloth, orders..."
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
