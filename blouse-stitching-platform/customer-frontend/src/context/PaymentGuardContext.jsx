import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircleIcon } from '../components/Icons';

const PaymentGuardContext = createContext({
  isPaymentActive: false,
  registerPaymentGuard: () => {},
  clearPaymentGuard: () => {},
  confirmBeforeLeaving: (action) => action?.()
});

export function usePaymentGuard() {
  return useContext(PaymentGuardContext);
}

export function PaymentGuardProvider({ children }) {
  const navigate = useNavigate();
  const [isPaymentActive, setIsPaymentActive] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const isActiveRef = useRef(false);
  const cancelHandlerRef = useRef(null);
  const pendingActionRef = useRef(null);
  const pushedHistoryRef = useRef(false);

  const registerPaymentGuard = useCallback((onCancelFn) => {
    cancelHandlerRef.current = onCancelFn || null;
    if (!isActiveRef.current) {
      isActiveRef.current = true;
      setIsPaymentActive(true);
      if (!pushedHistoryRef.current && !window.history.state?.__paymentGuard) {
        window.history.pushState({ __paymentGuard: true }, '', window.location.href);
        pushedHistoryRef.current = true;
      } else if (window.history.state?.__paymentGuard) {
        pushedHistoryRef.current = true;
      }
    }
  }, []);

  const clearPaymentGuard = useCallback(() => {
    isActiveRef.current = false;
    cancelHandlerRef.current = null;
    pendingActionRef.current = null;
    pushedHistoryRef.current = false;
    setIsPaymentActive(false);
    setModalOpen(false);
    setCancelling(false);
  }, []);

  const promptCancelPayment = useCallback((nextAction) => {
    pendingActionRef.current = nextAction || null;
    setModalOpen(true);
  }, []);

  const confirmBeforeLeaving = useCallback(
    (action) => {
      if (!isActiveRef.current) {
        action?.();
        return true;
      }
      promptCancelPayment(action);
      return false;
    },
    [promptCancelPayment]
  );

  // Intercept any anchor link clicks across Navbar, Footer, Mobile Drawer, or page while on Payment Step 2
  useEffect(() => {
    if (!isPaymentActive) return;

    const handleDocumentClick = (e) => {
      if (!isActiveRef.current) return;
      const target = e.target;
      if (!target || typeof target.closest !== 'function') return;

      // Never block clicks inside the payment confirmation modal itself
      if (target.closest('[data-payment-modal="true"]')) return;
      // Allow mobile hamburger drawer toggle so user can open/close menu cleanly
      if (target.closest('.mobile-menu-icon')) return;

      const anchor = target.closest('a[href]');
      if (!anchor) return;

      const hrefAttr = anchor.getAttribute('href') || '';
      if (!hrefAttr || hrefAttr.startsWith('#')) return;

      e.preventDefault();
      e.stopPropagation();
      if (typeof e.stopImmediatePropagation === 'function') {
        e.stopImmediatePropagation();
      }

      const isExternal =
        anchor.target === '_blank' ||
        /^https?:\/\//i.test(hrefAttr) && !anchor.href.startsWith(window.location.origin);

      if (isExternal) {
        promptCancelPayment(() => {
          window.open(anchor.href, '_blank', 'noopener,noreferrer');
          navigate('/orders');
        });
      } else {
        try {
          const url = new URL(anchor.href, window.location.origin);
          const nextPath = `${url.pathname}${url.search}${url.hash}`;
          promptCancelPayment(() => navigate(nextPath));
        } catch {
          promptCancelPayment(() => navigate('/'));
        }
      }
    };

    const handlePopState = () => {
      if (!isActiveRef.current) return;
      // Keep user on the payment screen while prompting
      window.history.pushState({ __paymentGuard: true }, '', window.location.href);
      promptCancelPayment(() => {
        window.history.go(-2);
      });
    };

    const handleBeforeUnload = (e) => {
      if (!isActiveRef.current) return;
      e.preventDefault();
      e.returnValue = '';
    };

    window.addEventListener('click', handleDocumentClick, true);
    window.addEventListener('popstate', handlePopState);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.removeEventListener('click', handleDocumentClick, true);
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isPaymentActive, navigate, promptCancelPayment]);

  const handleStay = () => {
    pendingActionRef.current = null;
    setModalOpen(false);
  };

  const handleConfirmCancel = async () => {
    setCancelling(true);
    const fn = cancelHandlerRef.current;
    const nextAction = pendingActionRef.current;

    // Unlock guard first so the subsequent navigation isn't re-blocked
    isActiveRef.current = false;
    pushedHistoryRef.current = false;
    setIsPaymentActive(false);

    try {
      if (typeof fn === 'function') {
        await fn();
      }
    } catch (err) {
      // Proceed cleanly even if cleanup call hits network hiccup
    }

    setModalOpen(false);
    setCancelling(false);
    pendingActionRef.current = null;
    cancelHandlerRef.current = null;

    if (typeof nextAction === 'function') {
      nextAction();
    }
  };

  return (
    <PaymentGuardContext.Provider
      value={{
        isPaymentActive,
        registerPaymentGuard,
        clearPaymentGuard,
        confirmBeforeLeaving
      }}
    >
      {children}

      {modalOpen && (
        <div
          data-payment-modal="true"
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-leave-title"
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(17, 24, 39, 0.65)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 5000,
            padding: '1rem'
          }}
          onClick={handleStay}
        >
          <div
            data-payment-modal="true"
            style={{
              width: '440px',
              maxWidth: '100%',
              backgroundColor: 'var(--bg-surface)',
              color: 'var(--text-main)',
              padding: '2rem',
              border: '1px solid var(--border-color)',
              boxShadow: '0 24px 48px rgba(0, 0, 0, 0.3)',
              textAlign: 'center'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                backgroundColor: '#FEE2E2',
                color: '#DC2626',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                marginBottom: '1rem'
              }}
            >
              <AlertCircleIcon size={28} color="#DC2626" />
            </div>

            <h3
              id="payment-leave-title"
              style={{
                fontSize: '1.25rem',
                fontWeight: 700,
                color: 'var(--text-main)',
                margin: '0 0 0.65rem 0'
              }}
            >
              No Action Performed on This Payment
            </h3>

            <p
              style={{
                fontSize: '0.94rem',
                color: 'var(--text-muted)',
                lineHeight: 1.55,
                margin: '0 0 1.5rem 0'
              }}
            >
              Are you sure you want to cancel the payment? If you leave now, your payment will be cancelled and <strong>no order will be placed</strong>.
            </p>

            <div
              style={{
                display: 'flex',
                gap: '0.75rem',
                justifyContent: 'center',
                flexWrap: 'wrap'
              }}
            >
              <button
                type="button"
                onClick={handleStay}
                disabled={cancelling}
                className="btn btn-outline"
                style={{ flex: '1 1 160px', padding: '0.75rem 1rem' }}
              >
                Stay on Payment
              </button>

              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={cancelling}
                className="btn btn-primary"
                style={{
                  flex: '1 1 160px',
                  padding: '0.75rem 1rem',
                  backgroundColor: '#DC2626',
                  borderColor: '#DC2626'
                }}
              >
                {cancelling ? 'Cancelling...' : 'Yes, Cancel Payment'}
              </button>
            </div>
          </div>
        </div>
      )}
    </PaymentGuardContext.Provider>
  );
}
