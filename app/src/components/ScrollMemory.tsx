import { useEffect, useLayoutEffect } from 'react';
import { useLocation, useNavigationType } from 'react-router';

/** Frames to keep trying while a page's content is still loading, about a second. */
const RESTORE_FRAMES = 60;
const positions = new Map<string, number>();

function restore(y: number, framesLeft: number): void {
  window.scrollTo(0, y);
  if (framesLeft > 0 && Math.abs(window.scrollY - y) > 1) requestAnimationFrame(() => restore(y, framesLeft - 1));
}

/** Going back returns to where the page was scrolled; any other navigation starts at the top. */
export function ScrollMemory() {
  const location = useLocation();
  const navigationType = useNavigationType();

  useEffect(() => {
    window.history.scrollRestoration = 'manual';
  }, []);

  useLayoutEffect(() => {
    const saved = positions.get(location.key);
    if (navigationType === 'POP' && saved !== undefined) restore(saved, RESTORE_FRAMES);
    else window.scrollTo(0, 0);
    const remember = () => positions.set(location.key, window.scrollY);
    window.addEventListener('scroll', remember, { passive: true });
    return () => window.removeEventListener('scroll', remember);
  }, [location.key, navigationType]);

  return null;
}
