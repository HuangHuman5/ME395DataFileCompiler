'use strict';

(() => {
  const tracker = document.getElementById('export-counter');
  if (!tracker || tracker.dataset.started) return;
  tracker.dataset.started = 'true';

  const status = document.getElementById('export-counter-status');
  const link = document.getElementById('export-counter-link');
  const localHosts = new Set(['localhost', '127.0.0.1', '[::1]']);
  const host = location.hostname.toLowerCase();
  if (!['https:', 'http:'].includes(location.protocol) || localHosts.has(host) || host.endsWith('.localhost')) {
    status.textContent = 'Export tracking starts on the published site';
    return;
  }

  const directory = location.pathname.replace(/\/index\.html$/i, '/').replace(/\/+$/, '');
  const identifier = host + directory + '/file-exports';
  const encoded = identifier.split('/').map(part => encodeURIComponent(part)).join('/');
  link.href = 'https://hits.sh/' + encoded + '/';
  link.hidden = false;

  // Reading the statistics link does not increase the total.
  // Each badge load increases it once, so request badges only after exports.
  let updates = Promise.resolve();
  let latest = 0;
  let failedUpdate = false;

  function recordExport(sequence) {
    return new Promise(resolve => {
      const image = new Image();
      image.alt = 'Shared files exported total';
      image.height = 20;
      image.referrerPolicy = 'no-referrer';
      status.hidden = false;
      status.textContent = 'Updating export total…';
      let finished = false;

      function finish(success) {
        if (finished) return;
        finished = true;
        clearTimeout(timeout);
        if (!success) failedUpdate = true;
        if (sequence === latest) {
          status.hidden = success && !failedUpdate;
          status.textContent = failedUpdate
            ? 'Some export counts could not be confirmed'
            : 'Export count unavailable';
          if (success) link.replaceChildren(image);
        }
        resolve();
      }

      image.onload = () => finish(true);
      image.onerror = () => finish(false);
      const timeout = setTimeout(() => finish(false), 12000);
      const nonce = window.crypto?.randomUUID?.() ?? Date.now().toString(36) + Math.random().toString(36).slice(2);
      const query = new URLSearchParams({
        view: 'total',
        label: 'files exported',
        color: '087e72',
        labelColor: '18263a',
        nonce
      });
      image.src = 'https://hits.sh/' + encoded + '.svg?' + query.toString();
    });
  }

  window.addEventListener('lab-file-exported', () => {
    const sequence = ++latest;
    updates = updates.then(() => recordExport(sequence)).catch(() => {
      failedUpdate = true;
      status.hidden = false;
      status.textContent = 'Export count unavailable';
    });
  });
})();
