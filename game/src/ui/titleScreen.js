// The title card shown over a race that drives itself: the game's name, what it is, and how to drive.

const FONT = '"Liberation Sans", Arial, sans-serif';

function label(ctx, value, x, y, size, color = '#ffffff', align = 'left', style = 'bold') {
  ctx.font = `${style} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(value, x, y);
}

function chequerStrip(ctx, x, y, wide, cell) {
  for (let row = 0; row < 2; row++) {
    for (let column = 0; column * cell < wide; column++) {
      ctx.fillStyle = (row + column) % 2 ? '#ffffff' : '#12141a';
      ctx.fillRect(x + column * cell, y + row * cell, cell, cell);
    }
  }
}

export function paintTitle(ctx, clock, width, height) {
  const shade = ctx.createLinearGradient(0, 0, width * 0.7, 0);
  shade.addColorStop(0, 'rgba(8,10,18,0.9)');
  shade.addColorStop(0.62, 'rgba(8,10,18,0.55)');
  shade.addColorStop(1, 'rgba(8,10,18,0)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, width, height);

  chequerStrip(ctx, 64, 150, 420, 14);
  label(ctx, 'TIDEWATER', 58, 270, 104, '#ffffff', 'left', 'italic bold');
  label(ctx, 'GRAND PRIX', 62, 348, 76, '#ffcf1a', 'left', 'italic bold');
  label(ctx, 'Six cars. Three coasts. Brake early or meet the wall.', 66, 396, 24, '#dfe4ee', 'left', 'normal');

  const rows = [
    ['W / UP', 'throttle'], ['S / DOWN', 'brake (hold to reverse)'], ['A D / LEFT RIGHT', 'steer'],
    ['SPACE', 'handbrake: kick the tail out and drift'], ['R', 'put the car back on the road'],
    ['P / ESC', 'pause / back to the garage'],
  ];
  rows.forEach(([key, what], i) => {
    label(ctx, key, 66, 452 + i * 29, 18, '#ffcf1a');
    label(ctx, what, 250, 452 + i * 29, 18, '#ffffff', 'left', 'normal');
  });
  ctx.globalAlpha = 0.6 + 0.4 * Math.sin(clock * 5);
  label(ctx, 'PRESS ENTER', 66, 670, 44, '#ffffff', 'left', 'italic bold');
  ctx.globalAlpha = 1;
  label(ctx, 'Clean apex or a long drift earns an exit boost. Tuck in behind a rival for a slipstream.', 66, 716, 16, '#9aa3b5', 'left', 'normal');
}
