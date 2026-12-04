// Starlight Surveyor — the ship and the world step. One job: hold the game state
// and advance it one fixed step (physics, fuel, docking, win and loss).
import { SCAN_SECONDS, SHIP, STATION, WORLD } from './config.js';
import { createSector, surveyPercent } from './sector.js';

export const EVENT_NONE = 0;
export const EVENT_SCAN_DONE = 1;
export const EVENT_WON = 2;
export const EVENT_LOST = 4;
export const EVENT_REFUEL = 8;

/** A fresh game state for a sector. */
export function createWorld(seed) {
  const sector = createSector(seed);
  return {
    sector,
    seed,
    time: 0,
    ship: {
      x: STATION.x + 90, y: STATION.y + 40,
      vx: 0, vy: 0, angle: -Math.PI / 2,
      thrusting: false,
    },
    fuel: SHIP.fuelMax,
    he3: 0,
    data: 0,
    log: [],
    scan: null,
    navTarget: null,
    docked: false,
    stranded: 0,
    won: false,
    lost: false,
    particles: [],
    flash: 0,
    bestData: 0,
  };
}

/** Reset a world in place, keeping its seed. */
export function resetWorld(state) {
  const fresh = createWorld(state.seed);
  fresh.bestData = state.bestData;
  Object.keys(state).forEach((key) => { state[key] = fresh[key]; });
}

/** Clamp a value into a range. */
export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/** Shortest signed turn from one angle to another. */
export function angleDelta(from, to) {
  let d = to - from;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Add a discovery-log entry, newest first, capped at eight. */
export function addLog(state, text) {
  const mins = Math.floor(state.time / 60);
  const secs = Math.floor(state.time % 60);
  const stamp = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  state.log.unshift({ time: stamp, text });
  if (state.log.length > 8) state.log.length = 8;
}

/** Spawn a burst of spark particles at a point (seeded by the world's clock). */
function burst(state, x, y, color, count) {
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2 + state.time * 0.13;
    const speed = 40 + ((i * 37) % 90);
    state.particles.push({
      x, y,
      vx: Math.cos(a) * speed, vy: Math.sin(a) * speed,
      life: 0.9, maxLife: 0.9, color,
      r: 2 + ((i * 13) % 3),
    });
  }
}

/** Finish a scan: mark the body surveyed, pay out its data and Helium-3, log it. */
function completeScan(state) {
  const scan = state.scan;
  if (!scan) return EVENT_NONE;
  const body = scan.target;
  body.surveyed = true;
  state.data += body.dataValue;
  state.he3 += body.he3Value || 0;
  const reward = body.he3Value
    ? `DATA +${body.dataValue} · He-3 +${body.he3Value}`
    : `DATA +${body.dataValue}`;
  addLog(state, `${body.name} surveyed — ${body.discovery} (${reward})`);
  burst(state, body.x, body.y, '#9fe8ff', 26);
  state.flash = 0.5;
  state.scan = null;
  if (surveyPercent(state.sector) >= 100 && !state.won) {
    state.won = true;
    addLog(state, `SECTOR SURVEY COMPLETE — all six worlds charted.`);
    return EVENT_SCAN_DONE | EVENT_WON;
  }
  return EVENT_SCAN_DONE;
}

/**
 * Advance the world one fixed step. `controls` is { thrust, turn (-1..1), scan, nav }.
 * Returns an event bitmask.
 */
export function stepWorld(state, dt, controls) {
  if (state.won || state.lost) return EVENT_NONE;
  state.time += dt;
  const ship = state.ship;
  let events = EVENT_NONE;

  // --- steering and thrust ---
  ship.angle += controls.turn * SHIP.turnRate * dt;
  const hasFuel = state.fuel > 0;
  ship.thrusting = false;
  if (controls.thrust && hasFuel && !state.scan) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrustAccel * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrustAccel * dt;
    state.fuel = Math.max(0, state.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
  }
  // Gentle drag keeps drift readable and stops endless coasting.
  const dragFactor = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragFactor;
  ship.vy *= dragFactor;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x = clamp(ship.x + ship.vx * dt, 40, WORLD.width - 40);
  ship.y = clamp(ship.y + ship.vy * dt, 40, WORLD.height - 40);
  if (ship.x <= 40 || ship.x >= WORLD.width - 40) ship.vx *= -0.4;
  if (ship.y <= 40 || ship.y >= WORLD.height - 40) ship.vy *= -0.4;

  // --- docking at Halcyon Station refuels ---
  const stationDist = Math.hypot(ship.x - STATION.x, ship.y - STATION.y);
  const wasDocked = state.docked;
  state.docked = stationDist < STATION.dockRange;
  if (state.docked && state.fuel < SHIP.fuelMax) {
    state.fuel = Math.min(SHIP.fuelMax, state.fuel + STATION.refuelRate * dt);
    if (!wasDocked) events |= EVENT_REFUEL;
  }

  // --- scanning ---
  if (controls.scan && state.scan) {
    state.scan.progress += dt / SCAN_SECONDS;
    // Hold station while the dish works.
    ship.vx *= Math.max(0, 1 - 2.4 * dt);
    ship.vy *= Math.max(0, 1 - 2.4 * dt);
    if (state.scan.progress >= 1) events |= completeScan(state);
  } else if (state.scan && !controls.scan) {
    // Walking away cancels the scan.
    state.scan = null;
  }

  // --- stranded: out of fuel and barely moving ---
  if (!hasFuel && speed < 6 && !state.docked) {
    state.stranded += dt;
    if (state.stranded > 3) {
      state.lost = true;
      addLog(state, 'Signal lost — the Starlight drifts dark, out of fuel.');
      return events | EVENT_LOST;
    }
  } else {
    state.stranded = 0;
  }

  // --- particles and flash decay ---
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
  if (state.flash > 0) state.flash = Math.max(0, state.flash - dt);

  return events;
}

/** Start scanning a body (called when the player presses E or clicks it in range). */
export function startScan(state, body) {
  if (state.scan || body.surveyed || state.won || state.lost) return false;
  const d = Math.hypot(body.x - state.ship.x, body.y - state.ship.y) - body.radius;
  if (d >= SHIP.scanRangeExtra) return false;
  state.scan = { target: body, progress: 0 };
  state.navTarget = null;
  return true;
}

/** Cancel the scan in progress, if any. */
export function cancelScan(state) {
  state.scan = null;
}
