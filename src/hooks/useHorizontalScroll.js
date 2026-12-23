import { useEffect, useRef } from 'react';

/**
 * Custom hook for natural horizontal scroll behavior
 * - Drag-to-scroll on empty space
 * The wheel and touch are left to the browser, so the page still scrolls
 * down over the board and Shift + wheel or a swipe moves it sideways.
 */
export function useHorizontalScroll() {
  const scrollRef = useRef(null);

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;

    // Drag to scroll variables
    let isDown = false;
    let startX;
    let scrollLeft;
    let offsetLeftVal = 0;

    // Mouse down - start dragging
    const handleMouseDown = (e) => {
      // Only trigger on empty space, not on cards
      if (e.target.closest('[data-rfd-draggable-id], button, a, input')) return;

      isDown = true;
      offsetLeftVal = element.offsetLeft;
      startX = e.pageX - offsetLeftVal;
      scrollLeft = element.scrollLeft;
      element.style.cursor = 'grabbing';
      element.style.scrollBehavior = 'auto';
    };

    // Mouse leave - stop dragging
    const handleMouseLeave = () => {
      isDown = false;
      element.style.cursor = '';
    };

    // Mouse up - stop dragging
    const handleMouseUp = () => {
      isDown = false;
      element.style.cursor = '';
    };

    // Mouse move - drag scroll
    const handleMouseMove = (e) => {
      if (!isDown) return;
      e.preventDefault();
      const x = e.pageX - offsetLeftVal;
      const walk = (x - startX) * 2; // Scroll speed multiplier
      element.scrollLeft = scrollLeft - walk;
    };

    // Add event listeners
    element.addEventListener('mousedown', handleMouseDown);
    element.addEventListener('mouseleave', handleMouseLeave);
    element.addEventListener('mouseup', handleMouseUp);
    element.addEventListener('mousemove', handleMouseMove);

    // Set initial cursor
    element.style.overflowX = 'auto';
    element.style.overflowY = 'hidden';
    element.style.scrollBehavior = 'auto';
    element.style.scrollbarWidth = 'thin'; // Firefox

    // Cleanup
    return () => {
      element.removeEventListener('mousedown', handleMouseDown);
      element.removeEventListener('mouseleave', handleMouseLeave);
      element.removeEventListener('mouseup', handleMouseUp);
      element.removeEventListener('mousemove', handleMouseMove);
    };
  }, []);

  return scrollRef;
}

/**
 * Hook for keyboard shortcuts in pipeline
 * - Arrow keys to navigate cards
 * - Arrow left/right to move between stages
 */
export function usePipelineKeyboard(shortcuts = {}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      // Only trigger when not in input fields
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;

      const { onMoveLeft, onMoveRight, onEscape } = shortcuts;

      switch (e.key) {
        case 'ArrowLeft':
          if (e.shiftKey && onMoveLeft) {
            e.preventDefault();
            onMoveLeft();
          }
          break;
        case 'ArrowRight':
          if (e.shiftKey && onMoveRight) {
            e.preventDefault();
            onMoveRight();
          }
          break;
        case 'Escape':
          if (onEscape) {
            onEscape();
          }
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [shortcuts]);
}
