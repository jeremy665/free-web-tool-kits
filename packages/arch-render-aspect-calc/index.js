const PRESETS = {
  '16:9_4k': { width: 3840, height: 2160 },
  '4:3_board': { width: 3200, height: 2400 },
  '3:2_print': { width: 4500, height: 3000 },
  '9:16_reel': { width: 2160, height: 3840 },
};

export function calculateRenderSpec({ preset, width, height, dpi = 300, focalLengthMm = 24 } = {}) {
  const base = preset && PRESETS[preset] ? PRESETS[preset] : { width: Number(width || 3840), height: Number(height || 2160) };
  if (!(base.width > 0 && base.height > 0 && dpi > 0 && focalLengthMm > 0)) throw new Error('Dimensions, DPI, and focalLengthMm must be positive');
  const gcd = (a, b) => (b === 0 ? a : gcd(b, a % b));
  const g = gcd(Math.round(base.width), Math.round(base.height));
  const megapixels = Number(((base.width * base.height) / 1e6).toFixed(2));
  const horizontalFovDeg = Number(((2 * Math.atan(36 / (2 * focalLengthMm)) * 180) / Math.PI).toFixed(1));
  return {
    widthPx: base.width,
    heightPx: base.height,
    aspectRatio: `${Math.round(base.width / g)}:${Math.round(base.height / g)}`,
    megapixels,
    printInches: { width: Number((base.width / dpi).toFixed(2)), height: Number((base.height / dpi).toFixed(2)), dpi },
    horizontalFovDeg,
  };
}
