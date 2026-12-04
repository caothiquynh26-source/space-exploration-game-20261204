// Starlight Surveyor — the nav computer. One job: steer the ship toward a point
// (the player's clicked target, or the shot autopilot's next survey stop) and say
// when it has arrived. The same steering flies the ship in screenshots and in play.
import { SHIP } from './config.js';
import { angleDelta, clamp } from './ship.js';

export const ARRIVE_DIST = 70;

/**
 * Controls for one step toward `target` ({x, y} in world space), or null when there
 * is no target. Returns { thrust, turn, arrived }.
 */
export function autopilotControls(state, target) {
  const ship = state.ship;
  if (!target) return { thrust: false, turn: 0, arrived: false };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const dist = Math.hypot(dx, dy);
  if (dist < ARRIVE_DIST) {
    // Arrived: kill the drift, hold position.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed < 12) return { thrust: false, turn: 0, arrived: true };
    const brakeAngle = Math.atan2(-ship.vy, -ship.vx);
    const turn = clamp(angleDelta(ship.angle, brakeAngle) * 2.2, -1, 1);
    return { thrust: Math.abs(angleDelta(ship.angle, brakeAngle)) < 0.7, turn, arrived: false };
  }
  // Aim for a speed that falls as the target nears, so the ship arrives gently.
  const wantSpeed = clamp(dist * 0.55, 60, 300);
  const wantVx = (dx / dist) * wantSpeed;
  const wantVy = (dy / dist) * wantSpeed;
  const steerX = wantVx - ship.vx;
  const steerY = wantVy - ship.vy;
  const steerMag = Math.hypot(steerX, steerY);
  if (steerMag < 18) return { thrust: false, turn: 0, arrived: false };
  const steerAngle = Math.atan2(steerY, steerX);
  const delta = angleDelta(ship.angle, steerAngle);
  const turn = clamp(delta * 2.4, -1, 1);
  const thrust = Math.abs(delta) < 0.75;
  return { thrust, turn, arrived: false };
}

/**
 * Blend player input with the nav computer: when a nav target is set and the player
 * is not steering, the autopilot flies; any manual thrust or turn hands control back
 * to the player and clears the target.
 */
export function blendControls(state, manual, autopilotOn) {
  if (autopilotOn && state.navTarget && !state.scan) {
    if (manual.thrust || manual.turn !== 0) {
      state.navTarget = null;
      return manual;
    }
    const auto = autopilotControls(state, state.navTarget);
    if (auto.arrived) state.navTarget = null;
    return { thrust: auto.thrust, turn: auto.turn, scan: manual.scan, nav: true };
  }
  return { ...manual, nav: false };
}

/** The closest unscanned planet to the ship, or null when all are surveyed. */
export function nearestUnsurveyedPlanet(state) {
  let best = null;
  let bestDist = Infinity;
  for (const planet of state.sector.planets) {
    if (planet.surveyed) continue;
    const d = Math.hypot(planet.x - state.ship.x, planet.y - state.ship.y);
    if (d < bestDist) {
      best = planet;
      bestDist = d;
    }
  }
  return best;
}
