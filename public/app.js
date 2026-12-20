(() => {
  // Native share sheet where supported (iOS, Android, Safari).
  document.querySelectorAll('[data-share]').forEach((b) => {
    if (!navigator.share) return;
    b.hidden = false;
    b.addEventListener('click', () => {
      navigator.share({ title: b.dataset.title, url: b.dataset.url }).catch(() => {});
    });
  });

  // Copy link.
  document.querySelectorAll('[data-copy]').forEach((b) => {
    const label = b.querySelector('.copy-label') || b;
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.copy);
        label.textContent = 'Link copied';
      } catch {
        window.prompt('Copy this link', b.dataset.copy);
      }
      setTimeout(() => { label.textContent = 'Copy link'; }, 1800);
    });
  });

  // Billing meter counts up once, like a usage counter ticking.
  const c = document.querySelector('.counter[data-count]');
  if (c && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const end = Number(c.dataset.count) || 0;
    const t0 = performance.now();
    const dur = 1400;
    const fmt = (n) => '$' + Math.round(n).toLocaleString('en-US') + (c.dataset.suffix || '');
    const tick = (t) => {
      const p = Math.min(1, (t - t0) / dur);
      c.textContent = fmt(end * (1 - Math.pow(1 - p, 3)));
      if (p < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
})();
