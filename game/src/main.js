// Starlight Surveyor — boot and the one loop. Input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there. The game
// moves between five screens: title, play, paused, survey complete and stranded.
//
// ?seed=N fixes the sector. ?shot=title|survey|discover|complete (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import {
  EVENT_LOST, EVENT_REFUEL, EVENT_SCAN_DONE, EVENT_WON,
  addLog, angleDelta, cancelScan, clamp, createWorld, resetWorld, startScan, stepWorld,
} from './ship.js';
import { bodyInScanRange, bodyNearPoint, surveyPercent } from './sector.js';
import { blendControls } from './pilot.js';
import {
  ACTION_CONFIRM, ACTION_MUTE, ACTION_PAUSE, ACTION_RESTART, ACTION_SCAN, createInput,
} from './input.js';
import {
  SCREEN_LOST, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WON, createRenderer, formatTime,
} from './render.js';
import {
  ensureAudio, isMuted, playClick, playDiscovery, playLost, playScanStart, playScanTick, playWin, toggleMute,
} from './audio.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const state = createWorld(seed);
const hud = {
  topbar: document.getElementById('topbar'),
  fuelBar: document.getElementById('fuel-bar'),
  fuelText: document.getElementById('fuel-text'),
  he3: document.getElementById('he3'),
  data: document.getElementById('data'),
  survey: document.getElementById('survey'),
  surveyBar: document.getElementById('survey-bar'),
  clock: document.getElementById('clock'),
  best: document.getElementById('best'),
  logList: document.getElementById('log-list'),
  scanPrompt: document.getElementById('scan-prompt'),
  scanButton: document.getElementById('scan-button'),
  dockHint: document.getElementById('dock-hint'),
  fuelWarning: document.getElementById('fuel-warning'),
  minimap: document.getElementById('minimap'),
  overlayTitle: document.getElementById('overlay-title'),
  overlayPaused: document.getElementById('overlay-paused'),
  overlayWon: document.getElementById('overlay-won'),
  overlayLost: document.getElementById('overlay-lost'),
  wonStats: document.getElementById('won-stats'),
  lostStats: document.getElementById('lost-stats'),
};
const renderer = createRenderer(canvas, hud);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off: the best score then lasts this visit only.
  }
}

/** What the playtest driver reads: the live state and screen. */
window.__starlight = {
  state,
  screen: () => screen,
  worldToScreen: (x, y) => renderer.worldToScreen(x, y),
  screenToWorld: (x, y) => renderer.screenToWorld(x, y),
  shotState: () => ({
    screen,
    data: state.data,
    he3: state.he3,
    fuel: Math.round(state.fuel),
    surveyed: state.sector.planets.filter((p) => p.surveyed).length,
    anomalies: state.sector.anomalies.filter((a) => a.surveyed).length,
    logEntries: state.log.length,
    time: Math.round(state.time * 10) / 10,
    won: state.won,
    lost: state.lost,
  }),
};

let screen = SCREEN_TITLE;

function runShot(name) {
  const scene = stageShot(name, state);
  screen = scene.screen;
  state.bestData = scene.best;
  let painted = 0;
  function paint() {
    renderer.draw(state, screen, {});
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  state.bestData = readBest();
  let accumulator = 0;
  let last = performance.now();
  let lastTick = 0;

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    resetWorld(state);
    state.bestData = readBest();
    accumulator = 0;
    screen = SCREEN_PLAY;
    addLog(state, 'Survey mission started — chart all six worlds of the Halcyon Sector.');
    announce('Playing. Survey all six worlds. Watch your fuel.');
  }

  function endGame(won) {
    screen = won ? SCREEN_WON : SCREEN_LOST;
    if (state.data > state.bestData) {
      state.bestData = state.data;
      saveBest(state.bestData);
    }
    announce(won
      ? `Sector survey complete. ${state.data} survey data in ${formatTime(state.time)}.`
      : `Stranded. ${state.data} survey data, ${surveyPercent(state.sector)} percent surveyed.`);
  }

  /** Manual keys, with Down-arrow as a retro burn (thrust against the velocity). */
  function manualControls() {
    const raw = input.controls();
    if (raw.brake && !raw.thrust) {
      const ship = state.ship;
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > 15) {
        const brakeAngle = Math.atan2(-ship.vy, -ship.vx);
        const delta = angleDelta(ship.angle, brakeAngle);
        return {
          thrust: Math.abs(delta) < 0.7, turn: clamp(delta * 2.4, -1, 1), scan: raw.scan,
        };
      }
    }
    return { thrust: raw.thrust, turn: raw.turn, scan: raw.scan };
  }

  /** Try to start a scan of whatever is in range; returns whether one started. */
  function tryScan() {
    if (state.scan) return true;
    const body = bodyInScanRange(state.sector, state.ship.x, state.ship.y);
    if (body && startScan(state, body)) {
      playScanStart();
      announce(`Scanning ${body.name}. Hold still.`);
      return true;
    }
    return false;
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    if (screen === SCREEN_TITLE) {
      ensureAudio();
      playClick();
      startGame();
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    ensureAudio();
    const world = renderer.screenToWorld(click.x, click.y);
    const body = bodyNearPoint(state.sector, world.x, world.y, 60);
    if (body && !body.surveyed) {
      const inRange = bodyInScanRange(state.sector, state.ship.x, state.ship.y) === body;
      if (inRange) {
        if (tryScan()) return;
      } else {
        state.navTarget = { x: body.x, y: body.y, label: body.name };
        playClick();
        announce(`Course plotted to ${body.name}.`);
        return;
      }
    }
    if (body && body.surveyed) {
      state.navTarget = null;
      announce(`${body.name} is already surveyed.`);
      return;
    }
    state.navTarget = { x: world.x, y: world.y, label: 'Waypoint' };
    playClick();
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM) {
      ensureAudio();
      if (screen === SCREEN_TITLE || screen === SCREEN_WON || screen === SCREEN_LOST) startGame();
      else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_RESTART && (screen === SCREEN_WON || screen === SCREEN_LOST)) startGame();
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    }
    if (actions & ACTION_SCAN && screen === SCREEN_PLAY) tryScan();
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      stepWorld(state, STEP, { thrust: false, turn: 0, scan: false });
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    const manual = manualControls();
    const controls = blendControls(state, manual, true);
    // A scan only runs while the player holds it (E) or it was started by a click.
    const scanning = state.scan ? true : manual.scan;
    const events = stepWorld(state, STEP, {
      thrust: controls.thrust, turn: controls.turn, scan: scanning,
    });
    if (state.scan && state.time - lastTick > 0.3) {
      lastTick = state.time;
      playScanTick(state.scan.progress);
    }
    if (events & EVENT_SCAN_DONE) {
      playDiscovery();
      announce(`${state.log[0] ? state.log[0].text : 'Discovery logged.'}`);
    }
    if (events & EVENT_REFUEL) {
      addLog(state, 'Docked at Halcyon Station — tanks refilled.');
      announce('Docked. Refuelling.');
    }
    if (events & EVENT_WON) {
      playWin();
      endGame(true);
    } else if (events & EVENT_LOST) {
      playLost();
      endGame(false);
    }
    // Holding E near a fresh body starts its scan.
    if (!state.scan && manual.scan) tryScan();
    // Thrusting away mid-scan cancels it.
    if (state.scan && controls.thrust) cancelScan(state);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    handleClick();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, screen, {});
  }

  document.getElementById('start-button').addEventListener('click', () => {
    ensureAudio();
    playClick();
    startGame();
  });
  document.getElementById('restart-won-button').addEventListener('click', () => {
    ensureAudio();
    playClick();
    startGame();
  });
  document.getElementById('restart-lost-button').addEventListener('click', () => {
    ensureAudio();
    playClick();
    startGame();
  });
  hud.scanButton.addEventListener('click', () => {
    ensureAudio();
    if (screen === SCREEN_PLAY) tryScan();
  });
  document.getElementById('mute-button').addEventListener('click', () => {
    ensureAudio();
    const muted = toggleMute();
    document.getElementById('mute-button').textContent = muted ? 'SOUND: OFF' : 'SOUND: ON';
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Starlight Surveyor. Press Enter or click Start to fly.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
