import { useLayoutEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SELECTOR = 'h1,h2,h3,p,label,th,tr,li,.stat-value,.chip,.badge,.glass-card,[data-anim]';

export function useScrollReveal(containerRef) {
  const { pathname } = useLocation();

  useLayoutEffect(() => {
    if (pathname === '/login') return undefined;

    const container = containerRef?.current;
    if (!container) return undefined;

    if (
      typeof window === 'undefined' ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      typeof IntersectionObserver === 'undefined'
    ) {
      document.body.classList.remove('js-reveal');
      return undefined;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('reveal-in');
            observer.unobserve(entry.target);
          }
        }
      },
      { root: null, threshold: 0.1, rootMargin: '0px 0px -5% 0px' }
    );

    const tag = () => {
      const nodes = container.querySelectorAll(SELECTOR);
      nodes.forEach((el, idx) => {
        if (el.closest('[data-no-reveal]') || el.dataset.anim === 'none') return;
        if (el.classList.contains('reveal-item')) return;
        el.classList.add('reveal-item');
        el.style.setProperty('--i', String(idx % 8));
        observer.observe(el);
      });
    };

    tag();
    document.body.classList.add('js-reveal');

    let debounceTimer;
    const mut = new MutationObserver(() => {
      clearTimeout(debounceTimer);
      debounceTimer = setTimeout(tag, 150);
    });
    mut.observe(container, { childList: true, subtree: true });

    const safetyTimer = setTimeout(() => {
      container.querySelectorAll('.reveal-item:not(.reveal-in)').forEach((el) => {
        el.classList.add('reveal-in');
        observer.unobserve(el);
      });
    }, 1500);

    return () => {
      clearTimeout(debounceTimer);
      clearTimeout(safetyTimer);
      mut.disconnect();
      observer.disconnect();
    };
  }, [containerRef, pathname]);
}
