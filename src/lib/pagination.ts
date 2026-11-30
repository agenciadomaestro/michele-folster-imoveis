export const MOBILE_PAGE_BLOCK_SIZE = 7;
export const DESKTOP_PAGE_BLOCK_SIZE = 15;

export interface PaginationWindow {
  visiblePages: number[];
  startPage: number;
  endPage: number;
  hasPrev: boolean;
  hasNext: boolean;
}

export function getPaginationWindow(
  currentPage: number,
  totalPages: number,
  isMobile: boolean,
): PaginationWindow {
  if (totalPages <= 1) {
    return {
      visiblePages: totalPages === 1 ? [1] : [],
      startPage: 1,
      endPage: Math.max(1, totalPages),
      hasPrev: false,
      hasNext: false,
    };
  }

  const blockSize = isMobile ? MOBILE_PAGE_BLOCK_SIZE : DESKTOP_PAGE_BLOCK_SIZE;
  const safePage = Math.max(1, Math.min(currentPage, totalPages));
  const blockIndex = Math.floor((safePage - 1) / blockSize);
  const startPage = blockIndex * blockSize + 1;
  const endPage = Math.min(totalPages, startPage + blockSize - 1);

  const visiblePages: number[] = [];
  for (let p = startPage; p <= endPage; p++) {
    visiblePages.push(p);
  }

  return {
    visiblePages,
    startPage,
    endPage,
    hasPrev: safePage > 1,
    hasNext: safePage < totalPages,
  };
}
