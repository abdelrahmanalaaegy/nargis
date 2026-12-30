'use strict';

(() => {
  const allowedHost = 'fix-nargis-business-onboardi.nargis-business.pages.dev';
  if (location.protocol !== 'https:' || location.hostname !== allowedHost) return;

  window.nargisBusinessPreviewDemo = true;
  document.documentElement.dataset.nargisPreviewDemo = 'true';

  // A second CSP policy blocks any direct Supabase/XHR/WebSocket connection in this exact demo.
  const isolationPolicy = document.createElement('meta');
  isolationPolicy.httpEquiv = 'Content-Security-Policy';
  isolationPolicy.content = "connect-src 'self';";
  document.head.prepend(isolationPolicy);

  const nativeFetch = window.fetch.bind(window);
  window.fetch = (input, init = {}) => {
    let url;
    try {
      url = new URL(typeof input === 'string' ? input : input instanceof Request ? input.url : String(input), location.href);
    } catch {
      return nativeFetch(input, init);
    }

    if (url.hostname !== 'supabase.co' && !url.hostname.endsWith('.supabase.co')) return nativeFetch(input, init);

    const method = String(init.method || (typeof input !== 'string' && input.method) || 'GET').toUpperCase();
    if (method === 'GET' || method === 'HEAD') {
      return Promise.resolve(new Response('[]', { status: 200, headers: { 'content-type': 'application/json' } }));
    }

    return Promise.resolve(new Response(JSON.stringify({
      code: 'NARGIS_PREVIEW_READ_ONLY',
      message: 'هذه معاينة تجريبية للقراءة فقط.'
    }), { status: 403, headers: { 'content-type': 'application/json' } }));
  };
})();
