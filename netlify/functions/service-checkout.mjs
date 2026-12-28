import paymentBuckets from "../../config/reset-payment-buckets.json" with { type: "json" };

const ALLOWED_STRIPE_CHECKOUT_HOSTS = new Set([
  'buy.stripe.com',
  'checkout.stripe.com',
  'book.stripe.com'
]);

function isAllowedStripeCheckoutUrl(value = '') {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && ALLOWED_STRIPE_CHECKOUT_HOSTS.has(url.hostname.toLowerCase());
  } catch {
    return false;
  }
}

const buckets = {
  studio: paymentBuckets.buckets.studio_services.checkout_url,
  events: paymentBuckets.buckets.event_services.checkout_url
};

export default async (request) => {
  if (!['GET', 'HEAD'].includes(request.method)) {
    return new Response('Method Not Allowed', { status: 405, headers: { allow: 'GET, HEAD', 'cache-control': 'no-store' } });
  }
  const url = new URL(request.url);
  // Netlify rewrites retain the original public pathname in the Request URL.
  // The public route also takes precedence over caller-supplied query values.
  const routeBucket = {
    '/checkout/studio': 'studio',
    '/checkout/events': 'events'
  }[url.pathname];
  const bucket = routeBucket || String(url.searchParams.get('bucket') || '').toLowerCase();
  // Founder-authorized Dec 18 event checkout hold; do not redirect stale event links to Stripe.
  if (bucket === 'events' && paymentBuckets.buckets.event_services.status !== 'active_verified') {
    const body = request.method === 'HEAD' ? null : "<!doctype html><html lang=\"en\"><head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width\"><title>Reset Live Event Inquiry</title></head><body><main><h1>Request your event scope first.</h1><p>Online event deposits are currently paused. Confirm availability, deliverables and terms in writing before any payment. No payment has been initiated.</p><p><a href=\"mailto:contact@rmsglobalpublishing.com?subject=Reset%20Live%20Event%20Production%20Inquiry\">Send an event inquiry</a></p><p><a href=\"/booking#events\">Return to event services</a></p></main></body></html>";
    return new Response(body, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  }
  const checkoutUrl = Object.hasOwn(buckets, bucket) ? buckets[bucket] : '';

  if (!checkoutUrl || !isAllowedStripeCheckoutUrl(checkoutUrl)) {
    const body = request.method === 'HEAD' ? null : `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Reset Services Checkout</title><style>body{background:#08090b;color:#f4efe4;font-family:Arial;display:grid;place-items:center;min-height:100vh;margin:0}main{max-width:680px;padding:40px;text-align:center}h1{font-family:Georgia,serif;font-size:48px;font-weight:400;color:#e4c875}a{color:#c8a24a}</style></head><body><main><h1>Secure checkout is being connected.</h1><p>This Reset service payment lane is not active yet. No payment has been initiated.</p><p><a href="/">Return to Reset Inner Circle</a></p></main></body></html>`;
    return new Response(body, { status: 503, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });
  }

  // Operational attribution only: no IP, cookie, payment details, or user identity.
  // Correlate checkout starts by route and UTC time without adding paid infrastructure.
  const source = request.headers.get('referer') || '';
  let origin = 'direct';
  try {
    const referer = new URL(source);
    if (referer.protocol === 'https:' && referer.hostname === url.hostname) origin = 'same-site';
    else if (referer.protocol === 'https:') origin = 'external';
  } catch { /* missing or invalid Referer */ }
  console.info('reset_checkout_redirect', JSON.stringify({ lane: bucket, origin, at: new Date().toISOString() }));
  return new Response(null, { status: 302, headers: { location: checkoutUrl, 'cache-control': 'no-store', 'referrer-policy': 'no-referrer' } });
};
