import { useCallback, useEffect, useMemo, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';

const PAGE_SIZES = [5, 10, 20];

function parsePage(value) {
  if (!value || !/^\d+$/.test(value)) return 1;
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : 1;
}

export default function usePagination(items, { pageSize: defaultPageSize = 5, key = 'page', resetKey } = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const pageSizeKey = key === 'page' ? 'pageSize' : `${key}Size`;
  const resetKeyRef = useRef(resetKey);
  const totalItems = items.length;
  const pageSizeValue = Number(searchParams.get(pageSizeKey));
  const pageSize = PAGE_SIZES.includes(pageSizeValue)
    ? pageSizeValue
    : PAGE_SIZES.includes(defaultPageSize) ? defaultPageSize : 5;
  const pageCount = Math.max(1, Math.ceil(totalItems / pageSize));
  const page = Math.min(parsePage(searchParams.get(key)), pageCount);

  const updateParams = useCallback((update, replace = false) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      update(next);
      return next;
    }, { replace });
  }, [setSearchParams]);

  useEffect(() => {
    if (!Object.is(resetKeyRef.current, resetKey)) {
      resetKeyRef.current = resetKey;
      const currentPageSize = searchParams.get(pageSizeKey);
      const parsedPageSize = Number(currentPageSize);
      const invalidPageSize = currentPageSize !== null && (
        !PAGE_SIZES.includes(parsedPageSize) || parsedPageSize === 5
      );
      if (searchParams.has(key) || invalidPageSize) {
        updateParams((params) => {
          params.delete(key);
          if (invalidPageSize) params.delete(pageSizeKey);
        }, true);
      }
      return;
    }

    const rawPage = searchParams.get(key);
    const requestedPage = parsePage(rawPage);
    const clampedPage = Math.min(requestedPage, pageCount);
    const rawPageSize = searchParams.get(pageSizeKey);
    const parsedPageSize = Number(rawPageSize);
    const resetPageSize = rawPageSize !== null && (
      !PAGE_SIZES.includes(parsedPageSize) || parsedPageSize === 5
    );
    const resetPage = rawPage !== null && (
      clampedPage === 1 || rawPage !== String(clampedPage)
    );

    if (resetPage || resetPageSize) {
      updateParams((params) => {
        if (resetPage) {
          if (clampedPage === 1) params.delete(key);
          else params.set(key, String(clampedPage));
        }
        if (resetPageSize) params.delete(pageSizeKey);
      }, true);
    }
  }, [key, pageCount, pageSizeKey, resetKey, searchParams, updateParams]);

  const setPage = useCallback((nextPage) => {
    const requested = typeof nextPage === 'function' ? nextPage(page) : nextPage;
    const numericPage = Number(requested);
    const targetPage = Number.isFinite(numericPage)
      ? Math.min(pageCount, Math.max(1, Math.trunc(numericPage)))
      : page;
    if (targetPage === page) return;
    updateParams((params) => {
      if (targetPage === 1) params.delete(key);
      else params.set(key, String(targetPage));
    });
  }, [key, page, pageCount, updateParams]);

  const setPageSize = useCallback((nextPageSize) => {
    const targetSize = Number(nextPageSize);
    if (!PAGE_SIZES.includes(targetSize) || targetSize === pageSize) return;
    updateParams((params) => {
      params.delete(key);
      if (targetSize === 5) params.delete(pageSizeKey);
      else params.set(pageSizeKey, String(targetSize));
    });
  }, [key, pageSize, pageSizeKey, updateParams]);

  const next = useCallback(() => setPage(page + 1), [page, setPage]);
  const prev = useCallback(() => setPage(page - 1), [page, setPage]);
  const from = totalItems === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, totalItems);
  const pageItems = useMemo(
    () => items.slice((page - 1) * pageSize, page * pageSize),
    [items, page, pageSize],
  );

  return {
    page,
    pageSize,
    totalItems,
    totalPages: pageCount,
    pageItems,
    setPage,
    next,
    prev,
    setPageSize,
    from,
    to,
  };
}
