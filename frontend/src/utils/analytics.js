// Thin wrapper around GA4's gtag so ecommerce events fail silently before
// the script loads or if it's blocked, instead of throwing.
export function trackEvent(name, params) {
  if (typeof window.gtag !== 'function') return;
  window.gtag('event', name, params);
}
