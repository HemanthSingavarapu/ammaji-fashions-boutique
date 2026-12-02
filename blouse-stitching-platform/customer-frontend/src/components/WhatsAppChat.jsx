import { WhatsAppIcon } from './Icons';

function WhatsAppChat() {
  const phoneNumber = "918341085629"; // Ammaji Fashions official contact
  const message = encodeURIComponent("Hi Ammaji Fashions! I need help with my blouse stitching order.");

  return (
    <a 
      id="whatsapp-widget"
      href={`https://wa.me/${phoneNumber}?text=${message}`} 
      target="_blank" 
      rel="noopener noreferrer"
      style={{
        position: 'fixed',
        bottom: '26px',
        right: '26px',
        backgroundColor: '#111111',
        border: '1.5px solid #C59B27',
        color: '#D4AF37',
        width: '54px',
        height: '54px',
        borderRadius: '50%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 6px 20px rgba(0,0,0,0.28)',
        zIndex: 9999,
        textDecoration: 'none',
        transition: 'transform 0.25s ease'
      }}
      onMouseOver={(e) => e.currentTarget.style.transform = 'scale(1.08)'}
      onMouseOut={(e) => e.currentTarget.style.transform = 'scale(1)'}
      title="Chat with Ammaji Atelier Concierge on WhatsApp"
      aria-label="Chat with Ammaji Atelier Concierge on WhatsApp"
    >
      <WhatsAppIcon size={26} color="#D4AF37" />
    </a>
  );
}

export default WhatsAppChat;
