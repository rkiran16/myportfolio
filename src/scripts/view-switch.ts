export function initViewSwitch(onViewChange?: () => void): void {
  const views = Array.from(document.querySelectorAll<HTMLElement>('[data-view]'));
  const navLinks = Array.from(document.querySelectorAll<HTMLAnchorElement>('[data-view-link]'));
  const main = document.getElementById('main');

  function applyView(moveFocus: boolean): void {
    if (window.location.hash === '#main') return;
    const activeId = window.location.hash === '#resume' ? 'resume' : 'overview';

    for (const view of views) {
      view.hidden = view.id !== activeId;
    }

    for (const link of navLinks) {
      if (link.hash === `#${activeId}`) {
        link.setAttribute('aria-current', 'page');
      } else {
        link.removeAttribute('aria-current');
      }
    }

    window.scrollTo(0, 0);
    if (moveFocus && main) {
      main.focus({ preventScroll: true });
    }
    onViewChange?.();
  }

  window.addEventListener('hashchange', () => applyView(true));
  applyView(false);
}
