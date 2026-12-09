/* Tai_Soft Kitaplığım v2.6.1 — scroll-to-top enhancement; no admin privileges needed. */
(() => {
  'use strict';
  function setup() {
    const button = document.getElementById('backToTopBtn');
    if (!button) return;
    let scheduled = false;
    const updateVisibility = () => {
      scheduled = false;
      const y = window.scrollY || document.documentElement.scrollTop || 0;
      // Do not compete with a book/add/login modal in the top layer.
      button.hidden = y < 300 || !!document.querySelector('dialog[open]');
    };
    const onScroll = () => {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(updateVisibility);
    };
    button.addEventListener('click', () => {
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
    });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    // <dialog> close does not bubble; a capturing listener restores the button.
    document.addEventListener('close', onScroll, true);
    // Other dialogs are opened through click; update after the current event.
    document.addEventListener('click', onScroll);
    updateVisibility();
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setup, { once: true });
  } else {
    setup();
  }
})();
