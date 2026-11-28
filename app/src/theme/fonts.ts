import type { FontId } from '@cc/shared';

const SYSTEM = 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif';

export const FONT_OPTIONS: Record<FontId, { label: string; family: string; load: () => Promise<unknown> }> = {
  system: { label: 'System', family: SYSTEM, load: async () => undefined },
  inter: { label: 'Inter', family: `"Inter Variable", ${SYSTEM}`, load: () => import('@fontsource-variable/inter') },
  nunito: { label: 'Nunito', family: `"Nunito Variable", ${SYSTEM}`, load: () => import('@fontsource-variable/nunito') },
  quicksand: {
    label: 'Quicksand',
    family: `"Quicksand Variable", ${SYSTEM}`,
    load: () => import('@fontsource-variable/quicksand'),
  },
  creepster: { label: 'Creepster', family: `"Creepster", ${SYSTEM}`, load: () => import('@fontsource/creepster') },
  permanentMarker: {
    label: 'Permanent Marker',
    family: `"Permanent Marker", ${SYSTEM}`,
    load: () => import('@fontsource/permanent-marker'),
  },
  bebasNeue: { label: 'Bebas Neue', family: `"Bebas Neue", ${SYSTEM}`, load: () => import('@fontsource/bebas-neue') },
  oswald: { label: 'Oswald', family: `"Oswald Variable", ${SYSTEM}`, load: () => import('@fontsource-variable/oswald') },
  graduate: { label: 'Graduate (varsity)', family: `"Graduate", ${SYSTEM}`, load: () => import('@fontsource/graduate') },
  robotoCondensed: {
    label: 'Roboto Condensed',
    family: `"Roboto Condensed Variable", ${SYSTEM}`,
    load: () => import('@fontsource-variable/roboto-condensed'),
  },
  robotoSlab: {
    label: 'Roboto Slab',
    family: `"Roboto Slab Variable", Georgia, serif`,
    load: () => import('@fontsource-variable/roboto-slab'),
  },
  playfair: {
    label: 'Playfair Display',
    family: `"Playfair Display Variable", Georgia, serif`,
    load: () => import('@fontsource-variable/playfair-display'),
  },
  spaceMono: { label: 'Space Mono', family: `"Space Mono", ui-monospace, monospace`, load: () => import('@fontsource/space-mono') },
};

const loaded = new Set<FontId>();

export function loadFont(id: FontId): void {
  if (loaded.has(id)) return;
  loaded.add(id);
  void FONT_OPTIONS[id].load();
}
