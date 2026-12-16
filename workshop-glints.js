const workshopReflectionSprites = [
  [145, 132, 250, 753],
  [648, 132, 250, 753],
  [1144, 132, 250, 753],
];

// x is the light's reflection center. waterY is the first visible water pixel
// below its bank or bridge. This pass belongs beneath all opaque scenery.
function drawWorkshopLanternGlints(ctx, atlas, {
  x, waterY, width, length, strength, variant, elapsed, reducedMotion, flip = false,
}) {
  if (strength <= 0 || !atlas.complete || atlas.naturalWidth === 0) return;

  const [sourceX, sourceY, sourceWidth, sourceHeight] = workshopReflectionSprites[variant];
  const move = reducedMotion ? 0 : elapsed;
  const bands = 10;
  const bandHeight = length / bands;
  const sourceBand = sourceHeight / bands;

  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  ctx.translate(x, waterY);
  if (flip) ctx.scale(-1, 1);

  for (let band = 0; band < bands; band++) {
    const depth = band / (bands - 1);
    const phase = variant * 1.8 + depth * 8;
    const sway = reducedMotion ? 0 : Math.sin(move * 2.4 + phase) * (0.25 + depth * 0.95);
    const pulse = reducedMotion ? 1 : 0.91 + Math.sin(move * 3.2 + phase) * 0.09;
    const taper = 1 - 0.58 * depth;
    ctx.globalAlpha = Math.min(1, strength * taper * pulse);
    ctx.drawImage(
      atlas, sourceX, sourceY + band * sourceBand, sourceWidth, sourceBand,
      -width / 2 + sway, band * bandHeight, width, bandHeight
    );
  }
  ctx.restore();
}
