import { describe, expect, it } from "vitest";
import {
  getPaginationWindow,
  MOBILE_PAGE_BLOCK_SIZE,
  DESKTOP_PAGE_BLOCK_SIZE,
} from "@/lib/pagination";

describe("responsive fixed-block pagination", () => {
  describe("mobile view (isMobile = true, max 7 pages per block)", () => {
    it("uses block size 7", () => {
      expect(MOBILE_PAGE_BLOCK_SIZE).toBe(7);
    });

    it("displays block 1 (pages 1 to 7) when navigating within pages 1 to 7", () => {
      for (let p = 1; p <= 7; p++) {
        const window = getPaginationWindow(p, 50, true);
        expect(window.visiblePages).toEqual([1, 2, 3, 4, 5, 6, 7]);
        expect(window.startPage).toBe(1);
        expect(window.endPage).toBe(7);
      }
    });

    it("advances to block 2 (pages 8 to 14) when moving to page 8", () => {
      const window = getPaginationWindow(8, 50, true);
      expect(window.visiblePages).toEqual([8, 9, 10, 11, 12, 13, 14]);
      expect(window.startPage).toBe(8);
      expect(window.endPage).toBe(14);
    });

    it("returns to block 1 (pages 1 to 7) when stepping back from page 8 to page 7", () => {
      const window = getPaginationWindow(7, 50, true);
      expect(window.visiblePages).toEqual([1, 2, 3, 4, 5, 6, 7]);
      expect(window.startPage).toBe(1);
      expect(window.endPage).toBe(7);
    });

    it("caps the visible pages when total pages is less than block size", () => {
      const window = getPaginationWindow(2, 4, true);
      expect(window.visiblePages).toEqual([1, 2, 3, 4]);
      expect(window.startPage).toBe(1);
      expect(window.endPage).toBe(4);
    });

    it("handles the final incomplete block gracefully without exceeding total pages", () => {
      const window = getPaginationWindow(9, 10, true);
      expect(window.visiblePages).toEqual([8, 9, 10]);
      expect(window.startPage).toBe(8);
      expect(window.endPage).toBe(10);
    });
  });

  describe("desktop view (isMobile = false, max 15 pages per block)", () => {
    it("uses block size 15", () => {
      expect(DESKTOP_PAGE_BLOCK_SIZE).toBe(15);
    });

    it("displays block 1 (pages 1 to 15) when navigating within pages 1 to 15", () => {
      const expectedPages = Array.from({ length: 15 }, (_, i) => i + 1);
      for (const p of [1, 7, 15]) {
        const window = getPaginationWindow(p, 60, false);
        expect(window.visiblePages).toEqual(expectedPages);
        expect(window.startPage).toBe(1);
        expect(window.endPage).toBe(15);
      }
    });

    it("advances to block 2 (pages 16 to 30) when moving to page 16", () => {
      const expectedPages = Array.from({ length: 15 }, (_, i) => i + 16);
      const window = getPaginationWindow(16, 60, false);
      expect(window.visiblePages).toEqual(expectedPages);
      expect(window.startPage).toBe(16);
      expect(window.endPage).toBe(30);
    });

    it("returns to block 1 (pages 1 to 15) when stepping back from page 16 to page 15", () => {
      const window = getPaginationWindow(15, 60, false);
      expect(window.visiblePages).toEqual(Array.from({ length: 15 }, (_, i) => i + 1));
      expect(window.startPage).toBe(1);
      expect(window.endPage).toBe(15);
    });

    it("handles the final incomplete desktop block correctly", () => {
      const window = getPaginationWindow(18, 22, false);
      expect(window.visiblePages).toEqual([16, 17, 18, 19, 20, 21, 22]);
      expect(window.startPage).toBe(16);
      expect(window.endPage).toBe(22);
    });
  });

  describe("boundary cases", () => {
    it("handles single page correctly", () => {
      const window = getPaginationWindow(1, 1, false);
      expect(window.visiblePages).toEqual([1]);
      expect(window.hasPrev).toBe(false);
      expect(window.hasNext).toBe(false);
    });

    it("handles zero total pages correctly", () => {
      const window = getPaginationWindow(1, 0, false);
      expect(window.visiblePages).toEqual([]);
      expect(window.hasPrev).toBe(false);
      expect(window.hasNext).toBe(false);
    });

    it("clamps out-of-range currentPage to 1 and totalPages", () => {
      const windowBelow = getPaginationWindow(-5, 20, true);
      expect(windowBelow.visiblePages).toEqual([1, 2, 3, 4, 5, 6, 7]);

      const windowAbove = getPaginationWindow(999, 20, true);
      // For 20 pages with block size 7: block 0 (1-7), block 1 (8-14), block 2 (15-20)
      expect(windowAbove.visiblePages).toEqual([15, 16, 17, 18, 19, 20]);
    });
  });
});
