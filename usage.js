'use strict';

(() => {
  // This runs once per document, independently of in-app page navigation.
  const tracker = document.getElementById('usage-tracker');
  if (!tracker || tracker.dataset.started) return;
  tracker.dataset.started = 'true';

  const status = document.getElementById('usage-status');
  const badge = document.getElementById('usage-badge');
  const link = document.getElementById('usage-link');
  const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
  const host = location.hostname.toLowerCase();
  if (!['https:', 'http:'].includes(location.protocol) || localHosts.has(host) || host.endsWith('.localhost')) {
    status.textContent = 'Visits start on the published site';
    return;
  }

  // Ignore query/hash navigation and normalize the static index document.
  const directory = location.pathname.replace(/\/index\.html$/i, '/').replace(/\/+$/, '');
  const identifier = host + directory;
  const encoded = identifier.split('/').map(part => encodeURIComponent(part)).join('/');
  link.href = 'https://hits.sh/' + encoded + '/';

  const timeout = setTimeout(() => {
    status.hidden = false;
    status.textContent = 'Visits unavailable';
  }, 12000);
  badge.addEventListener('load', () => {
    clearTimeout(timeout);
    status.hidden = true;
    link.hidden = false;
  }, {once: true});
  badge.addEventListener('error', () => {
    clearTimeout(timeout);
    status.hidden = false;
    status.textContent = 'Visits unavailable';
    link.hidden = true;
  }, {once: true});

  // A new URL per document avoids reusing a cached badge on refresh.
  const nonce = window.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
  const query = new URLSearchParams({
    view: 'total',
    label: 'app visits',
    color: '087e72',
    labelColor: '18263a',
    nonce
  });
  badge.src = 'https://hits.sh/' + encoded + '.svg?' + query.toString();
})();
