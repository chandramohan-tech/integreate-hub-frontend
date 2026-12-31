import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Select } from './ui.jsx';
import './Pagination.css';

function getVisiblePages(totalPages, page, limit) {
  if (totalPages <= limit) return Array.from({ length: totalPages }, (_, index) => index + 1);
  if (limit === 3) {
    if (page <= 2) return [1, 2, 'end', totalPages];
    if (page >= totalPages - 1) return [1, 'start', totalPages - 1, totalPages];
    return [1, 'start', page, 'end', totalPages];
  }
  if (page <= 3) return [1, 2, 3, 4, 'end', totalPages];
  if (page >= totalPages - 2) return [1, 'start', totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  return [1, 'start', page - 1, page, page + 1, 'end', totalPages];
}

export default function Pagination({ pagination, className = '' }) {
  const {
    page,
    pageSize,
    totalItems,
    totalPages,
    setPage,
    next,
    prev,
    setPageSize,
    from,
    to,
  } = pagination;
  const navRef = useRef(null);
  const previousPageRef = useRef(page);
  const [pageButtonLimit, setPageButtonLimit] = useState(5);

  useEffect(() => {
    const updateLimit = () => setPageButtonLimit(window.innerWidth < 1024 ? 3 : 5);
    updateLimit();
    window.addEventListener('resize', updateLimit);
    return () => window.removeEventListener('resize', updateLimit);
  }, []);

  useEffect(() => {
    if (previousPageRef.current === page) return;
    previousPageRef.current = page;
    const card = navRef.current?.closest('.card');
    if (!card) return;

    const rect = card.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > window.innerHeight) {
      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      card.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    }
    const focusTarget = card.querySelector('caption, h1, h2, h3') || card;
    if (!focusTarget.hasAttribute('tabindex')) focusTarget.setAttribute('tabindex', '-1');
    focusTarget.focus({ preventScroll: true });
  }, [page]);

  if (totalItems === 0 || totalPages <= 1) return null;

  const visiblePages = getVisiblePages(totalPages, page, pageButtonLimit);
  const pages = visiblePages.map((item, index) => {
    if (typeof item !== 'number') {
      return <span key={`${item}-${index}`} className="pagination-ellipsis" aria-hidden="true">…</span>;
    }
    const current = item === page;
    return (
      <button
        key={item}
        type="button"
        className={`pagination-page-button ${current ? 'pagination-page-button--current' : ''}`}
        aria-label={`Go to page ${item}`}
        aria-current={current ? 'page' : undefined}
        onClick={() => setPage(item)}
      >
        {item}
      </button>
    );
  });

  return (
    <nav ref={navRef} className={`pagination ${className}`} aria-label="Pagination" data-no-reveal>
      <span className="pagination-summary tabular-nums">
        Showing {from}-{to} of {totalItems}
      </span>
      <div className="pagination-controls">
        <button
          type="button"
          className="pagination-step-button"
          aria-label="Previous page"
          aria-disabled={page === 1}
          disabled={page === 1}
          onClick={prev}
        >
          <ChevronLeft size={16} aria-hidden="true" />
          <span>Previous</span>
        </button>
        <span className="pagination-mobile-page" aria-hidden="true">Page {page} of {totalPages}</span>
        <div className="pagination-pages">{pages}</div>
        <button
          type="button"
          className="pagination-step-button"
          aria-label="Next page"
          aria-disabled={page === totalPages}
          disabled={page === totalPages}
          onClick={next}
        >
          <span>Next</span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
      <div className="pagination-page-size">
        <span className="pagination-page-size-label">Rows per page</span>
        <Select
          label="Rows per page"
          value={String(pageSize)}
          onChange={(value) => setPageSize(Number(value))}
          options={['5', '10', '20']}
          variant="toolbar"
          className="pagination-page-size-select"
        />
      </div>
      <span className="sr-only" aria-live="polite" aria-atomic="true">
        Page {page} of {totalPages}, showing rows {from} to {to}
      </span>
    </nav>
  );
}
