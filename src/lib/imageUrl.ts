// Display variants of the microsaas/app images. The originals (large PNG/JPG, or files hosted on
// GitHub) stay in the data for social-preview/OG use; pages show the small WebP copies that are
// shipped in /assets/microsaas/<slug>/ (icon.webp 128px, feature.webp 800px).
const GH_ICON = 'raw.githubusercontent.com/jr270504/jrpc29092025/refs/heads/main/app_icon.png';
const GH_FEATURE = 'raw.githubusercontent.com/jr270504/jrpc29092025/refs/heads/main/stamp_pedia_graphic_main.png';

export function displayImage(url: string | undefined): string | undefined {
  if (!url) return url;
  if (url.includes(GH_ICON)) return '/assets/microsaas/stamppedia/icon.webp';
  if (url.includes(GH_FEATURE)) return '/assets/microsaas/stamppedia/feature.webp';
  const m = url.match(/^(\/assets\/microsaas\/[^/]+\/(?:icon|feature))\.(?:png|jpe?g)$/);
  return m ? `${m[1]}.webp` : url;
}
