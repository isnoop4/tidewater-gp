// Car bodies: each car is a handful of tapered boxes (hull, cabin, wings, wheels, lights) so the four
// cars have four different silhouettes from any camera. Local axes: l forward, h up, s to the right.

const FACES = [
  [0, 1, 2, 3], // underside
  [4, 5, 6, 7], // top
  [0, 1, 5, 4], // left flank
  [3, 2, 6, 7], // right flank
  [1, 2, 6, 5], // front
  [0, 3, 7, 4], // rear
];

function taperedBox(kind, color, rear, front, low, high, halfWidth, shape = {}) {
  const topRear = shape.topRear ?? rear;
  const topFront = shape.topFront ?? front;
  const topHalf = shape.topHalf ?? halfWidth;
  const side = shape.side ?? 0;
  const vertices = [
    [rear, low, side - halfWidth], [front, low, side - halfWidth], [front, low, side + halfWidth], [rear, low, side + halfWidth],
    [topRear, high, side - topHalf], [topFront, high, side - topHalf], [topFront, high, side + topHalf], [topRear, high, side + topHalf],
  ];
  const centre = [(rear + front) / 2, (low + high) / 2, side];
  return { kind, color, vertices, faces: FACES, centre };
}

function wheel(l, s, radius, width) {
  return taperedBox('wheel', '#17171c', l - radius, l + radius, 0, radius * 2, width / 2, {
    topRear: l - radius * 0.62, topFront: l + radius * 0.62, side: s,
  });
}

// A bright hub on the outer face, so a wheel reads as a wheel and not as a black block.
function hub(l, s, radius, width) {
  const outer = s + Math.sign(s) * (width / 2 + 0.012);
  return taperedBox('hub', '#c9ced8', l - radius * 0.46, l + radius * 0.46, radius * 0.54, radius * 1.46, 0.012, { side: outer });
}

function fourWheels(front, rear, track, radius, width) {
  const corners = [[front, -track], [front, track], [rear, -track], [rear, track]];
  return corners.flatMap(([l, s]) => [wheel(l, s, radius, width), hub(l, s, radius, width)]);
}

function lights(kind, color, l, height, spread, size) {
  const depth = kind === 'tail' ? [l - 0.04, l] : [l, l + 0.04];
  return [-spread, spread].map((s) => taperedBox(kind, color, depth[0], depth[1], height, height + size * 0.5, size, { side: s }));
}

function marlinBody(paint, accent) {
  return [
    ...fourWheels(1.45, -1.4, 0.86, 0.33, 0.3),
    taperedBox('body', paint, -2.3, 2.35, 0.2, 0.6, 0.98, { topFront: 1.35, topRear: -2.25, topHalf: 0.92 }),
    taperedBox('trim', accent, -0.2, 1.9, 0.5, 0.63, 0.16, { topFront: 1.38, topHalf: 0.16 }),
    taperedBox('glass', '#18222f', -1.45, 0.75, 0.6, 1.02, 0.8, { topRear: -0.95, topFront: -0.05, topHalf: 0.6 }),
    taperedBox('body', paint, -0.95, -0.05, 1.02, 1.06, 0.6),
    taperedBox('trim', '#1b1b20', -2.2, -2.05, 0.6, 1.0, 0.05, { side: -0.8 }),
    taperedBox('trim', '#1b1b20', -2.2, -2.05, 0.6, 1.0, 0.05, { side: 0.8 }),
    taperedBox('body', accent, -2.42, -1.95, 1.0, 1.06, 1.0),
    ...lights('tail', '#ff3020', -2.3, 0.42, 0.62, 0.2),
    ...lights('head', '#fff3c0', 2.2, 0.3, 0.7, 0.14),
  ];
}

function puffinBody(paint, accent) {
  return [
    ...fourWheels(1.25, -1.2, 0.84, 0.32, 0.28),
    taperedBox('body', paint, -1.9, 1.95, 0.24, 0.82, 0.93, { topFront: 1.7, topHalf: 0.9 }),
    taperedBox('glass', '#18222f', -1.86, 0.85, 0.82, 1.42, 0.86, { topRear: -1.6, topFront: 0.25, topHalf: 0.76 }),
    taperedBox('body', paint, -1.6, 0.25, 1.42, 1.47, 0.76),
    taperedBox('trim', accent, -1.6, 0.25, 1.47, 1.49, 0.2),
    taperedBox('trim', accent, -1.95, -1.55, 1.44, 1.52, 0.8),
    taperedBox('trim', accent, 1.2, 1.94, 0.3, 0.5, 0.94),
    ...lights('tail', '#ff3020', -1.9, 0.6, 0.66, 0.16),
    ...lights('head', '#fff3c0', 1.9, 0.56, 0.62, 0.17),
  ];
}

function needleBody(paint, accent) {
  return [
    ...fourWheels(1.55, -1.5, 0.92, 0.37, 0.4),
    taperedBox('trim', '#1b1b20', 2.25, 2.7, 0.1, 0.18, 0.98),
    taperedBox('body', paint, 0.9, 2.6, 0.18, 0.44, 0.2, { topHalf: 0.14, topFront: 2.4 }),
    taperedBox('body', paint, -1.95, 0.95, 0.16, 0.52, 0.44, { topHalf: 0.34 }),
    taperedBox('body', accent, -1.3, 0.55, 0.16, 0.46, 0.8, { topHalf: 0.72, topFront: 0.3 }),
    taperedBox('body', paint, -1.3, 0.55, 0.3, 0.5, 0.42),
    taperedBox('trim', '#ffe14a', -0.42, -0.08, 0.5, 0.8, 0.17, { topHalf: 0.13 }),
    taperedBox('body', paint, -1.25, -0.48, 0.5, 0.98, 0.2, { topFront: -0.6, topHalf: 0.1 }),
    taperedBox('trim', '#1b1b20', -2.3, -1.9, 0.3, 0.92, 0.04, { side: -0.84 }),
    taperedBox('trim', '#1b1b20', -2.3, -1.9, 0.3, 0.92, 0.04, { side: 0.84 }),
    taperedBox('body', accent, -2.32, -1.88, 0.84, 0.92, 0.84),
    ...lights('tail', '#ff3020', -1.95, 0.3, 0.0, 0.1),
  ];
}

function walrusBody(paint, accent) {
  return [
    ...fourWheels(1.6, -1.55, 0.93, 0.36, 0.34),
    taperedBox('body', paint, -2.45, 2.5, 0.28, 0.8, 1.04, { topFront: 2.42, topRear: -2.35, topHalf: 1.0 }),
    taperedBox('trim', accent, -2.3, 2.38, 0.8, 0.815, 0.14, { side: -0.3 }),
    taperedBox('trim', accent, -2.3, 2.38, 0.8, 0.815, 0.14, { side: 0.3 }),
    taperedBox('trim', '#1b1b20', 0.6, 1.6, 0.8, 0.95, 0.32, { topFront: 1.4, topHalf: 0.26 }),
    taperedBox('glass', '#18222f', -1.6, 0.15, 0.8, 1.24, 0.88, { topRear: -1.15, topFront: -0.3, topHalf: 0.7 }),
    taperedBox('body', paint, -1.15, -0.3, 1.24, 1.28, 0.7),
    taperedBox('body', paint, -2.5, -2.1, 0.8, 0.98, 1.02, { topFront: -2.3 }),
    ...lights('tail', '#ff3020', -2.45, 0.5, 0.62, 0.26),
    ...lights('head', '#fff3c0', 2.5, 0.5, 0.7, 0.18),
  ];
}

const BODY_BUILDERS = { marlin: marlinBody, puffin: puffinBody, needle: needleBody, walrus: walrusBody };
const FOOTPRINTS = {
  marlin: { length: 4.65, width: 1.96 },
  puffin: { length: 3.85, width: 1.86 },
  needle: { length: 5.0, width: 2.2 },
  walrus: { length: 4.95, width: 2.08 },
};

/** The mesh for one car body style in one livery: a list of convex parts plus its ground footprint. */
export function buildCarMesh(carId, paint, accent) {
  const build = BODY_BUILDERS[carId] ?? marlinBody;
  return { parts: build(paint, accent), footprint: FOOTPRINTS[carId] ?? FOOTPRINTS.marlin };
}

/** A plain box mesh for trackside structures (gantry posts, beams, stands), in the same part format. */
export function boxPart(color, rear, front, low, high, halfWidth, side = 0, kind = 'body') {
  return taperedBox(kind, color, rear, front, low, high, halfWidth, { side });
}
