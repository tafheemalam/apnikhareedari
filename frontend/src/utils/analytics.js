// Thin wrapper around GA4's gtag (and Meta's fbq) so ecommerce events fail
// silently before either script loads or if one is blocked, instead of
// throwing. Each GA4 event name below has a matching Meta standard event,
// translated from GA4's `items` array shape into Meta's `contents` shape so
// every call site only has to report once.
const META_EVENT_NAMES = {
  view_item: 'ViewContent',
  add_to_cart: 'AddToCart',
  begin_checkout: 'InitiateCheckout',
  purchase: 'Purchase',
};

function toMetaParams(params) {
  const items = params.items || [];
  return {
    content_ids: items.map((item) => item.item_id),
    content_type: 'product',
    content_name: items.length === 1 ? items[0].item_name : undefined,
    contents: items.map((item) => ({ id: item.item_id, quantity: item.quantity, item_price: item.price })),
    value: params.value,
    currency: params.currency,
  };
}

export function trackEvent(name, params) {
  if (typeof window.gtag === 'function') {
    window.gtag('event', name, params);
  }

  const metaEvent = META_EVENT_NAMES[name];
  if (metaEvent && typeof window.fbq === 'function') {
    window.fbq('track', metaEvent, toMetaParams(params));
  }
}
