// Turns a circuit's corner points into a drivable track: an evenly spaced centre line with its
// direction, curvature, road edges and wall limits, plus the list of corners and the racing line.

const SAMPLE_SPACING = 3; // metres between centre-line samples
const CORNER_CURVATURE = 0.0125; // tighter than an 80 m radius counts as a corner

function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return 0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

function traceCentreLine(points) {
  const dense = [];
  const count = points.length;
  for (let i = 0; i < count; i++) {
    const a = points[(i + count - 1) % count];
    const b = points[i];
    const c = points[(i + 1) % count];
    const d = points[(i + 2) % count];
    for (let step = 0; step < 24; step++) {
      const t = step / 24;
      dense.push([catmullRom(a[0], b[0], c[0], d[0], t), catmullRom(a[1], b[1], c[1], d[1], t)]);
    }
  }
  return dense;
}

function resampleEvenly(dense) {
  const lengths = [0];
  for (let i = 1; i <= dense.length; i++) {
    const a = dense[i - 1];
    const b = dense[i % dense.length];
    lengths.push(lengths[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = lengths[dense.length];
  const count = Math.round(total / SAMPLE_SPACING);
  const spacing = total / count;
  const samples = [];
  let cursor = 0;
  for (let i = 0; i < count; i++) {
    const want = i * spacing;
    while (lengths[cursor + 1] < want) cursor++;
    const a = dense[cursor];
    const b = dense[(cursor + 1) % dense.length];
    const t = (want - lengths[cursor]) / Math.max(1e-6, lengths[cursor + 1] - lengths[cursor]);
    samples.push({ x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t });
  }
  return { samples, spacing, length: total };
}

function measureDirectionAndCurvature(samples, spacing) {
  const count = samples.length;
  for (let i = 0; i < count; i++) {
    const before = samples[(i + count - 1) % count];
    const after = samples[(i + 1) % count];
    const length = Math.hypot(after.x - before.x, after.z - before.z);
    const s = samples[i];
    s.tx = (after.x - before.x) / length;
    s.tz = (after.z - before.z) / length;
    s.nx = s.tz; // the normal points to the driver's right
    s.nz = -s.tx;
    s.heading = Math.atan2(s.tz, s.tx);
    s.distance = i * spacing;
  }
  const raw = samples.map((s, i) => {
    const next = samples[(i + 1) % count];
    let turn = next.heading - s.heading;
    while (turn > Math.PI) turn -= 2 * Math.PI;
    while (turn < -Math.PI) turn += 2 * Math.PI;
    return turn / spacing; // positive curvature is a left-hand bend
  });
  const smooth = (values, reach) =>
    values.map((_, i) => {
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += values[(i + k + count * 4) % count];
      return sum / (2 * reach + 1);
    });
  const curvature = smooth(raw, 2);
  const wide = smooth(raw, 9);
  samples.forEach((s, i) => {
    s.curvature = curvature[i];
    s.wideCurvature = wide[i];
  });
}

function setEdgesAndWalls(samples, halfWidth, runoff) {
  for (const s of samples) {
    const radius = 1 / Math.max(1e-4, Math.abs(s.wideCurvature));
    const inner = Math.max(halfWidth + 1.6, Math.min(halfWidth + runoff, radius * 0.8));
    s.wallLeft = s.wideCurvature > 0 ? inner : halfWidth + runoff;
    s.wallRight = s.wideCurvature < 0 ? inner : halfWidth + runoff;
    // The racing line cuts to the inside of every bend.
    s.line = Math.max(-(halfWidth - 2.6), Math.min(halfWidth - 2.6, s.wideCurvature * 330));
    s.line = -s.line; // left bend (positive curvature) pulls the line to the left (negative offset)
  }
}

function findCorners(samples) {
  const count = samples.length;
  const corners = [];
  const bend = (i) => Math.abs(samples[(i + count) % count].curvature) > CORNER_CURVATURE;
  let start = 0;
  while (bend(start) && start < count) start++; // begin the scan on a straight
  for (let step = 0; step < count; step++) {
    const i = (start + step) % count;
    if (!bend(i) || bend(i - 1)) continue;
    let end = i;
    let apex = i;
    let gap = 0;
    for (let reach = 0; reach < count; reach++) {
      const j = (i + reach) % count;
      if (bend(j)) {
        end = j;
        gap = 0;
        if (Math.abs(samples[j].curvature) > Math.abs(samples[apex].curvature)) apex = j;
      } else if (++gap > 5) break;
    }
    const lengthInSamples = (end - i + count) % count;
    if (lengthInSamples >= 4) {
      corners.push({ number: corners.length + 1, start: i, apex, end, turnsLeft: samples[apex].curvature > 0 });
    }
    step += lengthInSamples;
  }
  for (const corner of corners) {
    for (let j = corner.start; ; j = (j + 1) % count) {
      samples[j].corner = corner.number;
      if (j === corner.end) break;
    }
  }
  return corners;
}

/** Builds the drivable track for one circuit. */
export function buildTrack(circuit) {
  const scaled = circuit.points.map(([x, z]) => [x * circuit.scale, z * circuit.scale]);
  const { samples, spacing, length } = resampleEvenly(traceCentreLine(scaled));
  measureDirectionAndCurvature(samples, spacing);
  setEdgesAndWalls(samples, circuit.halfWidth, circuit.runoff);
  const corners = findCorners(samples);
  const bounds = samples.reduce(
    (box, s) => ({
      minX: Math.min(box.minX, s.x), maxX: Math.max(box.maxX, s.x),
      minZ: Math.min(box.minZ, s.z), maxZ: Math.max(box.maxZ, s.z),
    }),
    { minX: Infinity, maxX: -Infinity, minZ: Infinity, maxZ: -Infinity },
  );
  return {
    circuit,
    samples,
    count: samples.length,
    spacing,
    length,
    halfWidth: circuit.halfWidth,
    corners,
    bounds,
    water: (circuit.water ?? []).map(([x, z]) => [x * circuit.scale, z * circuit.scale]),
  };
}

export function sampleAt(track, index) {
  const count = track.count;
  return track.samples[((Math.floor(index) % count) + count) % count];
}

/** Where a point on the ground sits on the track: nearest sample, metres right of the centre line, metres along. */
export function locateOnTrack(track, x, z, hintIndex, reach = 14) {
  let best = hintIndex;
  let bestDistance = Infinity;
  for (let offset = -reach; offset <= reach; offset++) {
    const s = sampleAt(track, hintIndex + offset);
    const d = (x - s.x) * (x - s.x) + (z - s.z) * (z - s.z);
    if (d < bestDistance) {
      bestDistance = d;
      best = hintIndex + offset;
    }
  }
  const index = ((best % track.count) + track.count) % track.count;
  // A car thrown a long way in one step (a hard shunt) may be outside the window just searched: look over the whole lap.
  if (bestDistance > 40 * 40 && reach < track.count / 2) return locateOnTrack(track, x, z, index, Math.ceil(track.count / 2));
  const s = track.samples[index];
  return {
    index,
    lateral: (x - s.x) * s.nx + (z - s.z) * s.nz,
    along: (x - s.x) * s.tx + (z - s.z) * s.tz,
    sample: s,
  };
}

/** The ground point a distance along the lap and a number of metres to the right of the centre line. */
export function pointOnTrack(track, distance, lateral) {
  const wrapped = ((distance % track.length) + track.length) % track.length;
  const exact = wrapped / track.spacing;
  const a = sampleAt(track, Math.floor(exact));
  const b = sampleAt(track, Math.floor(exact) + 1);
  const t = exact - Math.floor(exact);
  const x = a.x + (b.x - a.x) * t;
  const z = a.z + (b.z - a.z) * t;
  return { x: x + a.nx * lateral, z: z + a.nz * lateral, heading: a.heading, sample: a };
}
