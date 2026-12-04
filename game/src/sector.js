// Starlight Surveyor — the sector itself. One job: lay out the planets, anomaly
// sites and background stars for a seed, and say what is in scan range.
import { ANOMALY_DEFS, PLANET_DEFS, SHIP, STATION, WORLD } from './config.js';
import { createRandom, rangeFloat, rangeInt } from './random.js';

/** A planet's orbit ring angle, for drawing its ring. */
function ringAngle(rng) {
  return rangeFloat(rng, -0.5, 0.5);
}

/** Lay the six planets on a loose ring around the station, far enough apart to read. */
function placePlanets(rng) {
  const planets = [];
  const cx = WORLD.width / 2;
  const cy = WORLD.height / 2;
  for (let i = 0; i < PLANET_DEFS.length; i += 1) {
    const def = PLANET_DEFS[i];
    const angle = (i / PLANET_DEFS.length) * Math.PI * 2 + rangeFloat(rng, -0.22, 0.22);
    const dist = rangeFloat(rng, 780, 1180);
    const x = cx + Math.cos(angle) * dist;
    const y = cy + Math.sin(angle) * dist * 0.82;
    const radius = def.kind === 'Gas giant' ? rangeInt(rng, 74, 88) : rangeInt(rng, 44, 62);
    const craters = [];
    const craterCount = def.kind === 'Gas giant' ? 0 : rangeInt(rng, 5, 9);
    for (let c = 0; c < craterCount; c += 1) {
      craters.push({
        dx: rangeFloat(rng, -0.55, 0.55) * radius,
        dy: rangeFloat(rng, -0.55, 0.55) * radius,
        r: rangeFloat(rng, 0.08, 0.2) * radius,
      });
    }
    const bands = [];
    if (def.kind === 'Gas giant' || def.kind === 'Ice world') {
      const bandCount = rangeInt(rng, 4, 6);
      for (let b = 0; b < bandCount; b += 1) bands.push(rangeFloat(rng, -0.85, 0.85));
    }
    planets.push({
      ...def,
      x, y, radius,
      ring: def.kind === 'Gas giant' || def.kind === 'Ice world',
      ringTilt: ringAngle(rng),
      craters, bands,
      surveyed: false,
      angle,
    });
  }
  return planets;
}

/** Scatter the three anomaly sites in the gaps between planets. */
function placeAnomalies(rng, planets) {
  const anomalies = [];
  for (let i = 0; i < ANOMALY_DEFS.length; i += 1) {
    const def = ANOMALY_DEFS[i];
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 40; tries += 1) {
      x = rangeFloat(rng, 220, WORLD.width - 220);
      y = rangeFloat(rng, 220, WORLD.height - 220);
      const clearOfStation = Math.hypot(x - STATION.x, y - STATION.y) > 420;
      const clearOfPlanets = planets.every((p) => Math.hypot(x - p.x, y - p.y) > p.radius + 320);
      const clearOfOthers = anomalies.every((a) => Math.hypot(x - a.x, y - a.y) > 380);
      if (clearOfStation && clearOfPlanets && clearOfOthers) break;
    }
    anomalies.push({ ...def, x, y, radius: 26, surveyed: false });
  }
  return anomalies;
}

/** The background: stars, dust and nebula blobs, all placed by the seed. */
function makeBackdrop(rng) {
  const stars = [];
  for (let i = 0; i < 520; i += 1) {
    stars.push({
      x: rangeFloat(rng, 0, WORLD.width),
      y: rangeFloat(rng, 0, WORLD.height),
      r: rangeFloat(rng, 0.6, 2.1),
      twinkle: rangeFloat(rng, 0, Math.PI * 2),
      warm: rng() < 0.22,
    });
  }
  const nebulae = [];
  const nebulaColors = ['#3a2a6e', '#123a5e', '#5e2a4a', '#1d4a3a'];
  for (let i = 0; i < 7; i += 1) {
    nebulae.push({
      x: rangeFloat(rng, 200, WORLD.width - 200),
      y: rangeFloat(rng, 200, WORLD.height - 200),
      r: rangeFloat(rng, 260, 520),
      color: nebulaColors[i % nebulaColors.length],
    });
  }
  return { stars, nebulae };
}

/** Build a fresh sector for a seed. */
export function createSector(seed) {
  const rng = createRandom(seed);
  const planets = placePlanets(rng);
  const anomalies = placeAnomalies(rng, planets);
  const backdrop = makeBackdrop(rng);
  return { seed, planets, anomalies, backdrop, station: { ...STATION } };
}

/** The nearest unscanned body within scan range of a point, or null. */
export function bodyInScanRange(sector, x, y) {
  const bodies = [...sector.planets, ...sector.anomalies];
  let best = null;
  let bestDist = Infinity;
  for (const body of bodies) {
    if (body.surveyed) continue;
    const d = Math.hypot(body.x - x, body.y - y) - body.radius;
    if (d < SHIP.scanRangeExtra && d < bestDist) {
      best = body;
      bestDist = d;
    }
  }
  return best;
}

/** The nearest body (surveyed or not) to a point, for clicking. */
export function bodyNearPoint(sector, x, y, maxDist) {
  const bodies = [...sector.planets, ...sector.anomalies];
  let best = null;
  let bestDist = Infinity;
  for (const body of bodies) {
    const d = Math.hypot(body.x - x, body.y - y);
    if (d < Math.max(maxDist, body.radius + 30) && d < bestDist) {
      best = body;
      bestDist = d;
    }
  }
  return best;
}

/** How many of the six planets are surveyed. */
export function surveyedPlanetCount(sector) {
  return sector.planets.filter((p) => p.surveyed).length;
}

/** Survey percent over the six planets (anomalies are bonus, not required). */
export function surveyPercent(sector) {
  return Math.round((surveyedPlanetCount(sector) / sector.planets.length) * 100);
}
