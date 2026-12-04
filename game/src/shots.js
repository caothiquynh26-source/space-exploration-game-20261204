// Starlight Surveyor — the screenshot scenes behind ?shot=title|survey|discover|complete.
// Each one plays the real rules forward from a fresh world for a fixed number of
// steps, steered by the same nav computer the player uses, so the frame is what a
// short game really looks like and the same seed always gives the same frame.
import { STEP } from './config.js';
import { EVENT_SCAN_DONE, EVENT_WON, resetWorld, startScan, stepWorld } from './ship.js';
import { autopilotControls, nearestUnsurveyedPlanet } from './pilot.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON } from './render.js';

const IDLE_SECONDS = 5;
const SCAN_HOLD_SECONDS = 1.2;
const COMPLETE_LIMIT_SECONDS = 420;
const REFUEL_BELOW = 35;
const REFUEL_UNTIL = 95;

/** Fly the ship to a point with the nav computer, up to a time budget. */
function flyTo(state, target, maxSeconds) {
  const steps = Math.floor(maxSeconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const auto = autopilotControls(state, target);
    stepWorld(state, STEP, { thrust: auto.thrust, turn: auto.turn, scan: false });
    if (auto.arrived) return true;
    if (state.won || state.lost) return false;
  }
  return false;
}

/** Hold the scan dish on a body until its scan completes. */
function scanBody(state, body) {
  if (!startScan(state, body)) return false;
  const steps = Math.floor(10 / STEP);
  for (let i = 0; i < steps; i += 1) {
    const events = stepWorld(state, STEP, { thrust: false, turn: 0, scan: true });
    if (events & EVENT_SCAN_DONE) return true;
    if (state.won || state.lost) return false;
  }
  return false;
}

/** Hold a scan part-way, so the frame shows the scan ring and its progress. */
function scanPartway(state, body, seconds) {
  if (!startScan(state, body)) return false;
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(state, STEP, { thrust: false, turn: 0, scan: true });
    if (!state.scan) return false;
  }
  return true;
}

/** Let the world idle (title backdrop) for a few seconds. */
function idle(state, seconds) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    stepWorld(state, STEP, { thrust: false, turn: 0, scan: false });
  }
}

/**
 * Set `state` to the named scene (title, survey, discover or complete; any other
 * name is title) and return the screen to draw over it and the best data to show.
 */
export function stageShot(name, state) {
  resetWorld(state);
  if (name === 'survey') {
    const first = nearestUnsurveyedPlanet(state);
    if (first) {
      flyTo(state, first, 60);
      scanBody(state, first);
    }
    const second = nearestUnsurveyedPlanet(state);
    if (second) {
      flyTo(state, second, 60);
      scanPartway(state, second, SCAN_HOLD_SECONDS);
    }
    return { screen: SCREEN_PLAY, best: state.data };
  }
  if (name === 'discover') {
    const first = nearestUnsurveyedPlanet(state);
    if (first) {
      flyTo(state, first, 60);
      scanBody(state, first);
    }
    const giant = state.sector.planets.find((p) => p.kind === 'Gas giant');
    if (giant && !giant.surveyed) {
      flyTo(state, giant, 90);
      scanBody(state, giant);
    }
    idle(state, 0.5);
    return { screen: SCREEN_PLAY, best: state.data };
  }
  if (name === 'complete') {
    // Play the whole mission with the nav computer: survey each world in turn,
    // detouring to Halcyon Station to refuel whenever the tanks run low.
    while (state.time < COMPLETE_LIMIT_SECONDS && !state.won && !state.lost) {
      if (state.fuel < REFUEL_BELOW && !state.docked) {
        flyTo(state, state.sector.station, 60);
        // Wait docked until the tanks are full again.
        const refuelSteps = Math.floor(10 / STEP);
        for (let j = 0; j < refuelSteps; j += 1) {
          stepWorld(state, STEP, { thrust: false, turn: 0, scan: false });
          if (state.fuel >= REFUEL_UNTIL || state.won || state.lost) break;
        }
        continue;
      }
      const next = nearestUnsurveyedPlanet(state);
      if (!next) break;
      const arrived = flyTo(state, next, 90);
      if (arrived) scanBody(state, next);
    }
    return { screen: state.won ? SCREEN_WON : SCREEN_PLAY, best: state.data };
  }
  idle(state, IDLE_SECONDS);
  return { screen: SCREEN_TITLE, best: 0 };
}
