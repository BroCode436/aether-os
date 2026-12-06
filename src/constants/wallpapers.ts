export interface WallpaperDefinition {
  id: string;
  name: string;
  subtitle: string;
  themeHint: 'dark' | 'light';
  background: string;
  overlaySvg?: string;
}

export const WALLPAPERS: WallpaperDefinition[] = [
  {
    id: 'obsidian-aurora',
    name: 'Obsidian Aurora',
    subtitle: 'Deep midnight slate with subtle indigo luminescence',
    themeHint: 'dark',
    background:
      'radial-gradient(120% 90% at 15% 15%, rgba(56, 107, 255, 0.32) 0%, transparent 55%), radial-gradient(90% 80% at 85% 20%, rgba(124, 58, 237, 0.28) 0%, transparent 55%), radial-gradient(80% 70% at 60% 85%, rgba(6, 182, 212, 0.2) 0%, transparent 60%), linear-gradient(145deg, #07090f 0%, #0d1322 48%, #090c14 100%)',
  },
  {
    id: 'nordic-dusk',
    name: 'Nordic Dusk',
    subtitle: 'Layered mountain ridges beneath a twilight horizon',
    themeHint: 'dark',
    background:
      'radial-gradient(100% 70% at 75% 18%, rgba(244, 63, 94, 0.22) 0%, transparent 55%), radial-gradient(90% 70% at 25% 25%, rgba(79, 140, 255, 0.25) 0%, transparent 55%), linear-gradient(180deg, #0b1020 0%, #151b30 50%, #0d111a 100%)',
    overlaySvg: `<svg viewBox="0 0 1440 900" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg"><path d="M0 640 C260 560 440 680 720 600 C980 525 1200 630 1440 570 L1440 900 L0 900 Z" fill="rgba(10,14,26,0.55)"/><path d="M0 730 C320 670 540 760 880 690 C1120 640 1300 710 1440 685 L1440 900 L0 900 Z" fill="rgba(7,10,18,0.78)"/></svg>`,
  },
  {
    id: 'emerald-canopy',
    name: 'Emerald Mist',
    subtitle: 'Atmospheric teal and deep forest gradients',
    themeHint: 'dark',
    background:
      'radial-gradient(100% 80% at 20% 25%, rgba(16, 185, 129, 0.28) 0%, transparent 58%), radial-gradient(90% 90% at 80% 75%, rgba(6, 182, 212, 0.22) 0%, transparent 58%), linear-gradient(155deg, #061010 0%, #0b1c1c 50%, #071115 100%)',
  },
  {
    id: 'solar-ember',
    name: 'Solar Ember',
    subtitle: 'Warm obsidian copper and deep plum horizon',
    themeHint: 'dark',
    background:
      'radial-gradient(95% 85% at 78% 22%, rgba(245, 158, 11, 0.26) 0%, transparent 55%), radial-gradient(85% 85% at 22% 80%, rgba(244, 63, 94, 0.22) 0%, transparent 58%), linear-gradient(150deg, #10090c 0%, #1a1116 52%, #0c0a10 100%)',
  },
  {
    id: 'graphite-studio',
    name: 'Graphite Studio',
    subtitle: 'Minimal architectural monochrome mesh',
    themeHint: 'dark',
    background:
      'radial-gradient(90% 90% at 50% 0%, rgba(148, 163, 184, 0.16) 0%, transparent 60%), radial-gradient(70% 70% at 15% 85%, rgba(100, 116, 139, 0.14) 0%, transparent 60%), linear-gradient(160deg, #090a0d 0%, #12151c 55%, #08090c 100%)',
  },
  {
    id: 'arctic-glass',
    name: 'Arctic Silk',
    subtitle: 'Soft daylight pearl and glacier blue',
    themeHint: 'light',
    background:
      'radial-gradient(100% 90% at 18% 15%, rgba(79, 140, 255, 0.28) 0%, transparent 55%), radial-gradient(90% 80% at 85% 25%, rgba(6, 182, 212, 0.24) 0%, transparent 55%), radial-gradient(80% 70% at 50% 90%, rgba(139, 92, 246, 0.18) 0%, transparent 60%), linear-gradient(145deg, #e7edf6 0%, #dbe4f2 52%, #eef2f8 100%)',
  },
  {
    id: 'sandstone-dawn',
    name: 'Sandstone Dawn',
    subtitle: 'Warm minimalist studio limestone',
    themeHint: 'light',
    background:
      'radial-gradient(95% 85% at 80% 20%, rgba(245, 158, 11, 0.22) 0%, transparent 55%), radial-gradient(90% 80% at 20% 80%, rgba(244, 63, 94, 0.14) 0%, transparent 55%), linear-gradient(155deg, #f3efe8 0%, #eae3d8 55%, #f5f1ea 100%)',
  },
  {
    id: 'custom',
    name: 'Custom Image',
    subtitle: 'Your uploaded wallpaper image',
    themeHint: 'dark',
    background: 'linear-gradient(145deg, #0b0f19 0%, #141b2d 100%)',
  },
];
