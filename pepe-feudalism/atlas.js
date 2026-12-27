// Atlas rectangles are measured against the shipped WebP dimensions, in pixels.
export function loadArt(file) {
  if (typeof Image === 'undefined') return {};
  const image = new Image();
  image.src = 'assets/' + file;
  return image;
}

// Preserve proportions when a sprite moves between the world and a small card.
export function drawSprite(g, image, frame, x, y, width, height, pivotY = .5) {
  if (!frame || !image.complete || !image.naturalWidth) return;
  const [sx, sy, sw, sh] = frame;
  const scale = Math.min(width / sw, height / sh);
  const w = sw * scale, h = sh * scale;
  g.drawImage(image, sx, sy, sw, sh, x - w / 2, y - h * pivotY, w, h);
}
