import { useLayoutEffect, type RefObject } from 'react';

/** Never shrink below this: text stays readable; past it the page scrolls instead. */
const MIN_SCALE = 0.68;
/** How much taller the faders may grow to use spare height on tall screens. */
const MAX_FADER_EXTRA = 200;

/**
 * Fits the desktop/tablet chassis to the window like a hardware panel:
 *  - taller than the window: scales the whole panel down (and widens it by the same
 *    factor so it still spans the width) instead of cutting off the keyboard;
 *  - shorter than the window: gives the spare height to the faders (--fader-extra)
 *    instead of leaving an empty band.
 * A transform keeps pointer maths correct (getBoundingClientRect reports the scaled
 * box), and negative margins remove the layout space the transform frees up.
 */
export function useFitToScreen(ref: RefObject<HTMLElement | null>, enabled: boolean, deps: unknown[]) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;

    const reset = () => {
      el.style.transform = '';
      el.style.transformOrigin = '';
      el.style.width = '';
      el.style.maxWidth = '';
      el.style.marginBottom = '';
      el.style.marginLeft = '';
      el.style.marginRight = '';
      el.style.removeProperty('--fader-extra');
      el.style.removeProperty('--fit-scale');
    };

    if (!enabled) {
      reset();
      return;
    }

    let frame = 0;
    let ignoreUntil = 0;
    const fit = () => {
      frame = 0;
      // Our own style writes resize the content too: don't react to those
      ignoreUntil = performance.now() + 100;
      reset();
      const root = el.parentElement;
      const cs = root ? getComputedStyle(root) : null;
      const padY = cs ? parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) : 0;
      const availH = window.innerHeight - padY;
      const naturalH = el.offsetHeight;

      if (naturalH <= availH) {
        el.style.setProperty('--fader-extra', `${Math.min(MAX_FADER_EXTRA, Math.floor(availH - naturalH))}px`);
        return;
      }

      const baseW = el.offsetWidth;
      let scale = Math.max(MIN_SCALE, availH / naturalH);
      el.style.maxWidth = 'none';
      el.style.width = `${baseW / scale}px`;
      // A wider panel may wrap less and get shorter: measure once more
      scale = Math.min(1, Math.max(MIN_SCALE, availH / el.offsetHeight));
      el.style.width = `${baseW / scale}px`;
      el.style.transformOrigin = 'top center';
      el.style.transform = `scale(${scale})`;
      el.style.setProperty('--fit-scale', String(scale));
      el.style.marginBottom = `${-el.offsetHeight * (1 - scale)}px`;
      // The widened box would otherwise make the page scroll sideways
      const extraW = (el.offsetWidth - baseW) / 2;
      el.style.marginLeft = `${-extraW}px`;
      el.style.marginRight = `${-extraW}px`;
    };

    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(fit);
    };

    fit();
    // Content that changes height later (web fonts, lazy panels, keyboard octaves…)
    const content = el.querySelector('.synth-content');
    const observer = typeof ResizeObserver !== 'undefined' && content
      ? new ResizeObserver(() => { if (performance.now() > ignoreUntil) schedule(); })
      : null;
    if (observer && content) observer.observe(content);
    window.addEventListener('resize', schedule);
    window.addEventListener('orientationchange', schedule);
    document.fonts?.ready.then(schedule).catch(() => {});
    return () => {
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('orientationchange', schedule);
      reset();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, ...deps]);
}
