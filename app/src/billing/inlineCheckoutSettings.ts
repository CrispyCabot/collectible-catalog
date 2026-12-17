import type { PaddleCheckoutSettings } from './PaddleCheckoutSettings.js';

export const CHECKOUT_FRAME_CLASS = 'checkout__frame';

/** Themes choose any background, so Paddle's light or dark frame follows how dark the page is. */
function pageTheme(): PaddleCheckoutSettings['theme'] {
  const probe = document.createElement('div');
  probe.style.color = 'var(--c-bg)';
  document.body.append(probe);
  const [r = 0, g = 0, b = 0] = getComputedStyle(probe).color.match(/\d+(\.\d+)?/g)!.map(Number);
  probe.remove();
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 128 ? 'dark' : 'light';
}

/** Set at Initialize, so the checkout Paddle.js opens by itself for `_ptxn` links renders inline too. */
export function inlineCheckoutSettings(): PaddleCheckoutSettings {
  return {
    displayMode: 'inline',
    variant: 'one-page',
    frameTarget: CHECKOUT_FRAME_CLASS,
    frameInitialHeight: '450',
    frameStyle: 'width: 100%; min-width: 312px; background-color: transparent; border: none;',
    theme: pageTheme(),
  };
}
