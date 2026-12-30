const clamp = (n: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, n));

export function initScrollMotion(): () => void {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const heroLines = Array.from(document.querySelectorAll<HTMLElement>('[data-hero]'));
  const driftTitles = Array.from(document.querySelectorAll<HTMLElement>('[data-drift]'));
  const shots = Array.from(document.querySelectorAll<HTMLElement>('.shot'));

  function update(): void {
    const vh = window.innerHeight;
    const off = reducedMotion.matches;

    for (const el of heroLines) {
      const dir = Number(el.dataset.hero || 0);
      const x = off ? 0 : clamp(window.scrollY / vh, 0, 1) * dir * -9;
      el.style.transform = x ? `translateX(${x}vw)` : '';
    }

    for (const el of driftTitles) {
      if (off) {
        el.style.transform = '';
        continue;
      }
      const container = el.closest('li, article');
      if (!container) continue;
      const rect = container.getBoundingClientRect();
      const progress = clamp((rect.top - vh * 0.45) / (vh * 0.55), 0, 1);
      const amount = Number(el.dataset.drift || 22);
      el.style.transform = `translateX(${progress * amount}vw)`;
    }

    for (const shot of shots) {
      const img = shot.querySelector<HTMLElement>('img');
      if (!img) continue;
      if (off) {
        img.style.transform = '';
        continue;
      }
      const rect = shot.getBoundingClientRect();
      const progress = clamp((rect.top + rect.height) / (vh + rect.height), 0, 1);
      img.style.transform = `translateY(${-10.7 * (1 - progress)}%)`;
    }
  }

  let queued = false;
  const schedule = (): void => {
    if (queued) return;
    queued = true;
    window.requestAnimationFrame(() => {
      queued = false;
      update();
    });
  };

  window.addEventListener('scroll', schedule, { passive: true });
  window.addEventListener('resize', schedule);
  reducedMotion.addEventListener('change', update);
  update();

  return update;
}
