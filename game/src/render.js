// Starlight Surveyor — painting and the HUD. One job: draw the sector on the canvas
// (stars, planets, station, ship, scan effects) and keep the DOM panels — fuel,
// Helium-3, survey data, the discovery log, the minimap — telling the same story.
import { SHIP, STATION, WORLD } from './config.js';
import { bodyInScanRange, surveyPercent } from './sector.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_WON = 'won';
export const SCREEN_LOST = 'lost';

/** Format mission time as MM:SS. */
export function formatTime(seconds) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function createRenderer(canvas, hud) {
  const ctx = canvas.getContext('2d');
  const mini = hud.minimap.getContext('2d');
  let viewW = 1280;
  let viewH = 720;
  let lastLogKey = '';
  let lastScanKey = '';
  let lastCam = { x: 0, y: 0 };

  function resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  /** Camera centre: the ship in play, a slow drift around the station on the title. */
  function cameraFor(state, screen) {
    let cx;
    let cy;
    if (screen === SCREEN_TITLE) {
      const t = state.time * 0.05;
      cx = STATION.x + Math.cos(t) * 260;
      cy = STATION.y + Math.sin(t * 0.7) * 180;
    } else {
      cx = state.ship.x;
      cy = state.ship.y;
    }
    const halfW = viewW / 2;
    const halfH = viewH / 2;
    cx = Math.max(halfW, Math.min(WORLD.width - halfW, cx));
    cy = Math.max(halfH, Math.min(WORLD.height - halfH, cy));
    if (WORLD.width < viewW) cx = WORLD.width / 2;
    if (WORLD.height < viewH) cy = WORLD.height / 2;
    return { x: cx - halfW, y: cy - halfH };
  }

  function drawBackground(cam) {
    const grad = ctx.createLinearGradient(0, 0, 0, viewH);
    grad.addColorStop(0, '#04081a');
    grad.addColorStop(0.55, '#0a1230');
    grad.addColorStop(1, '#120a24');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, viewW, viewH);
  }

  function drawNebulae(cam, backdrop) {
    for (const neb of backdrop.nebulae) {
      const sx = neb.x - cam.x;
      const sy = neb.y - cam.y;
      if (sx < -neb.r || sx > viewW + neb.r || sy < -neb.r || sy > viewH + neb.r) continue;
      const grad = ctx.createRadialGradient(sx, sy, 0, sx, sy, neb.r);
      grad.addColorStop(0, `${neb.color}55`);
      grad.addColorStop(1, `${neb.color}00`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(sx, sy, neb.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawStars(cam, backdrop, time) {
    for (const star of backdrop.stars) {
      const sx = star.x - cam.x;
      const sy = star.y - cam.y;
      if (sx < -4 || sx > viewW + 4 || sy < -4 || sy > viewH + 4) continue;
      const tw = 0.55 + 0.45 * Math.sin(time * 1.7 + star.twinkle);
      ctx.globalAlpha = tw;
      ctx.fillStyle = star.warm ? '#ffe9c0' : '#dfeaff';
      ctx.beginPath();
      ctx.arc(sx, sy, star.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawSectorEdge(cam) {
    ctx.strokeStyle = 'rgba(120,160,255,0.25)';
    ctx.lineWidth = 2;
    ctx.setLineDash([14, 10]);
    ctx.strokeRect(20 - cam.x, 20 - cam.y, WORLD.width - 40, WORLD.height - 40);
    ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(150,180,255,0.7)';
    ctx.font = '12px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('— EDGE OF THE CHARTED SECTOR —', WORLD.width / 2 - cam.x, 52 - cam.y);
  }

  function drawStation(cam, state) {
    const sx = STATION.x - cam.x;
    const sy = STATION.y - cam.y;
    if (sx < -160 || sx > viewW + 160 || sy < -160 || sy > viewH + 160) return;
    // Docking ring.
    ctx.strokeStyle = 'rgba(120,220,255,0.35)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(sx, sy, STATION.dockRange, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Spokes and hub.
    ctx.strokeStyle = '#8fd8ff';
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + state.time * 0.12;
      ctx.beginPath();
      ctx.moveTo(sx + Math.cos(a) * 14, sy + Math.sin(a) * 14);
      ctx.lineTo(sx + Math.cos(a) * STATION.radius, sy + Math.sin(a) * STATION.radius);
      ctx.stroke();
    }
    ctx.fillStyle = '#cfeaff';
    ctx.beginPath();
    ctx.arc(sx, sy, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#8fd8ff';
    ctx.beginPath();
    ctx.arc(sx, sy, STATION.radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#bfe6ff';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('HALCYON STATION', sx, sy - STATION.radius - 14);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(190,230,255,0.75)';
    ctx.fillText('dock here to refuel', sx, sy - STATION.radius + 2);
  }

  function drawPlanet(cam, planet, time) {
    const sx = planet.x - cam.x;
    const sy = planet.y - cam.y;
    if (sx < -planet.radius - 120 || sx > viewW + planet.radius + 120
      || sy < -planet.radius - 120 || sy > viewH + planet.radius + 120) return;
    const r = planet.radius;
    // Atmosphere glow.
    const glow = ctx.createRadialGradient(sx, sy, r * 0.7, sx, sy, r * 1.35);
    glow.addColorStop(0, `${planet.color}00`);
    glow.addColorStop(0.75, `${planet.color}2e`);
    glow.addColorStop(1, `${planet.color}00`);
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(sx, sy, r * 1.35, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    const body = ctx.createRadialGradient(sx - r * 0.35, sy - r * 0.4, r * 0.1, sx, sy, r);
    body.addColorStop(0, planet.accent);
    body.addColorStop(0.45, planet.color);
    body.addColorStop(1, planet.deep);
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.fill();
    // Bands (gas giants and ice worlds).
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx, sy, r, 0, Math.PI * 2);
    ctx.clip();
    for (const band of planet.bands) {
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.fillRect(sx - r, sy + band * r - 3, r * 2, 6);
    }
    for (const crater of planet.craters) {
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      ctx.beginPath();
      ctx.arc(sx + crater.dx, sy + crater.dy, crater.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    // Ring.
    if (planet.ring) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(planet.ringTilt);
      ctx.strokeStyle = 'rgba(230,220,255,0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.7, r * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    // Label and survey mark.
    ctx.textAlign = 'center';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillStyle = planet.surveyed ? '#8ff0a8' : '#ffffff';
    ctx.fillText(planet.name.toUpperCase(), sx, sy - r - 22);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = planet.surveyed ? '#8ff0a8' : 'rgba(220,230,255,0.8)';
    ctx.fillText(planet.surveyed ? `${planet.kind} — SURVEYED` : planet.kind, sx, sy - r - 8);
    if (planet.surveyed) {
      ctx.strokeStyle = '#8ff0a8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, r + 9, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function drawAnomaly(cam, anomaly, time) {
    const sx = anomaly.x - cam.x;
    const sy = anomaly.y - cam.y;
    if (sx < -120 || sx > viewW + 120 || sy < -120 || sy > viewH + 120) return;
    const pulse = 0.6 + 0.4 * Math.sin(time * 2.4);
    ctx.strokeStyle = anomaly.surveyed ? 'rgba(143,240,168,0.8)' : `rgba(255,214,110,${0.5 + 0.4 * pulse})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, anomaly.radius + 6 + pulse * 5, 0, Math.PI * 2);
    ctx.stroke();
    // Diamond marker.
    ctx.fillStyle = anomaly.surveyed ? '#8ff0a8' : '#ffd66e';
    ctx.beginPath();
    ctx.moveTo(sx, sy - 12);
    ctx.lineTo(sx + 9, sy);
    ctx.lineTo(sx, sy + 12);
    ctx.lineTo(sx - 9, sy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1a1206';
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('?', sx, sy + 4);
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillStyle = anomaly.surveyed ? '#8ff0a8' : '#ffe9a8';
    ctx.fillText(anomaly.name.toUpperCase(), sx, sy - anomaly.radius - 20);
    ctx.font = '11px system-ui, sans-serif';
    ctx.fillStyle = anomaly.surveyed ? '#8ff0a8' : 'rgba(255,233,168,0.8)';
    ctx.fillText(anomaly.surveyed ? `${anomaly.kind} — SURVEYED` : `${anomaly.kind} — bonus data`, sx, sy - anomaly.radius - 6);
  }

  function drawNavLine(cam, state) {
    const target = state.navTarget;
    if (!target || state.scan) return;
    const sx = state.ship.x - cam.x;
    const sy = state.ship.y - cam.y;
    const tx = target.x - cam.x;
    const ty = target.y - cam.y;
    ctx.strokeStyle = 'rgba(120,220,255,0.55)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([8, 7]);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(tx, ty);
    ctx.stroke();
    ctx.setLineDash([]);
    const pulse = 6 + 2 * Math.sin(state.time * 4);
    ctx.strokeStyle = '#78dcff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(tx, ty, pulse + 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  function drawShip(cam, state) {
    const ship = state.ship;
    const sx = ship.x - cam.x;
    const sy = ship.y - cam.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle);
    // Engine flame.
    if (ship.thrusting) {
      const flick = 14 + 6 * Math.sin(state.time * 31) + 3 * Math.sin(state.time * 57);
      const flame = ctx.createLinearGradient(-12, 0, -12 - flick, 0);
      flame.addColorStop(0, 'rgba(255,220,120,0.95)');
      flame.addColorStop(0.6, 'rgba(255,140,60,0.7)');
      flame.addColorStop(1, 'rgba(255,80,40,0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-10, -5);
      ctx.lineTo(-12 - flick, 0);
      ctx.lineTo(-10, 5);
      ctx.closePath();
      ctx.fill();
    }
    // Hull: a sleek dart.
    ctx.fillStyle = '#e8eef7';
    ctx.strokeStyle = '#5a7ba6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(20, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Cockpit and stripe.
    ctx.fillStyle = '#37b6ff';
    ctx.beginPath();
    ctx.arc(8, 0, 3.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ff8c3b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, -6);
    ctx.lineTo(-8, -8);
    ctx.moveTo(4, 6);
    ctx.lineTo(-8, 8);
    ctx.stroke();
    ctx.restore();
    // Scan ring while scanning.
    if (state.scan) {
      const target = state.scan.target;
      const tx = target.x - cam.x;
      const ty = target.y - cam.y;
      const scanR = target.radius + SHIP.scanRangeExtra;
      ctx.strokeStyle = 'rgba(120,220,255,0.8)';
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 6]);
      ctx.beginPath();
      ctx.arc(tx, ty, scanR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.strokeStyle = '#78dcff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(tx, ty, target.radius + 12, -Math.PI / 2, -Math.PI / 2 + state.scan.progress * Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#bfeaff';
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`SCANNING ${target.name.toUpperCase()} — ${Math.round(state.scan.progress * 100)}%`, tx, ty - target.radius - 42);
    }
  }

  function drawParticles(cam, state) {
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x - cam.x, p.y - cam.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function drawMinimap(state) {
    const mw = hud.minimap.width;
    const mh = hud.minimap.height;
    const scaleX = mw / WORLD.width;
    const scaleY = mh / WORLD.height;
    mini.fillStyle = 'rgba(6,12,30,0.9)';
    mini.fillRect(0, 0, mw, mh);
    mini.strokeStyle = 'rgba(120,160,255,0.4)';
    mini.strokeRect(0.5, 0.5, mw - 1, mh - 1);
    mini.fillStyle = '#8fd8ff';
    mini.fillRect(STATION.x * scaleX - 3, STATION.y * scaleY - 3, 6, 6);
    for (const planet of state.sector.planets) {
      mini.fillStyle = planet.surveyed ? '#8ff0a8' : planet.color;
      mini.beginPath();
      mini.arc(planet.x * scaleX, planet.y * scaleY, planet.surveyed ? 3 : 4, 0, Math.PI * 2);
      mini.fill();
    }
    for (const anomaly of state.sector.anomalies) {
      mini.fillStyle = anomaly.surveyed ? '#8ff0a8' : '#ffd66e';
      mini.fillRect(anomaly.x * scaleX - 2, anomaly.y * scaleY - 2, 4, 4);
    }
    mini.fillStyle = '#ffffff';
    mini.beginPath();
    mini.arc(state.ship.x * scaleX, state.ship.y * scaleY, 3, 0, Math.PI * 2);
    mini.fill();
    mini.strokeStyle = 'rgba(255,255,255,0.35)';
    mini.strokeRect(0.5, 0.5, mw - 1, mh - 1);
  }

  function updateHud(state, screen, info) {
    const fuelPct = Math.max(0, Math.round((state.fuel / SHIP.fuelMax) * 100));
    hud.fuelBar.style.width = `${fuelPct}%`;
    hud.fuelBar.classList.toggle('low', fuelPct <= 25);
    hud.fuelText.textContent = `${fuelPct}%`;
    hud.he3.textContent = String(state.he3);
    hud.data.textContent = String(state.data);
    hud.survey.textContent = `${surveyPercent(state.sector)}%`;
    hud.surveyBar.style.width = `${surveyPercent(state.sector)}%`;
    hud.clock.textContent = formatTime(state.time);
    hud.best.textContent = String(Math.max(state.bestData, state.data));

    // Discovery log: rebuild only when it changed.
    const logKey = state.log.map((e) => e.time + e.text).join('|');
    if (logKey !== lastLogKey) {
      lastLogKey = logKey;
      hud.logList.innerHTML = '';
      if (state.log.length === 0) {
        const li = document.createElement('li');
        li.className = 'log-empty';
        li.textContent = 'No discoveries yet — fly to a planet and scan it.';
        hud.logList.appendChild(li);
      } else {
        for (const entry of state.log) {
          const li = document.createElement('li');
          const time = document.createElement('span');
          time.className = 'log-time';
          time.textContent = entry.time;
          li.appendChild(time);
          li.appendChild(document.createTextNode(` ${entry.text}`));
          hud.logList.appendChild(li);
        }
      }
    }

    // Scan prompt: which body is in range, and whether a scan is running.
    const inRange = screen === SCREEN_PLAY ? bodyInScanRange(state.sector, state.ship.x, state.ship.y) : null;
    const scanKey = state.scan ? `scan:${state.scan.target.name}` : inRange ? `near:${inRange.name}` : 'none';
    if (scanKey !== lastScanKey) {
      lastScanKey = scanKey;
      if (state.scan) {
        hud.scanPrompt.classList.add('visible');
        hud.scanPrompt.textContent = `Scanning ${state.scan.target.name}… hold still`;
        hud.scanButton.disabled = true;
        hud.scanButton.textContent = 'SCANNING…';
      } else if (inRange) {
        hud.scanPrompt.classList.add('visible');
        hud.scanPrompt.textContent = `In range of ${inRange.name} — press E or click SCAN`;
        hud.scanButton.disabled = false;
        hud.scanButton.textContent = `SCAN ${inRange.name.toUpperCase()}`;
      } else {
        hud.scanPrompt.classList.remove('visible');
        hud.scanPrompt.textContent = '';
        hud.scanButton.disabled = true;
        hud.scanButton.textContent = 'SCAN';
      }
    }

    hud.dockHint.classList.toggle('visible', state.docked && state.fuel < SHIP.fuelMax);
    hud.fuelWarning.classList.toggle('visible', fuelPct <= 25 && !state.docked && screen === SCREEN_PLAY);
    drawMinimap(state);
  }

  function draw(state, screen, info) {
    const cam = cameraFor(state, screen);
    lastCam = cam;
    drawBackground(cam);
    drawNebulae(cam, state.sector.backdrop);
    drawStars(cam, state.sector.backdrop, state.time);
    drawSectorEdge(cam);
    drawStation(cam, state);
    for (const planet of state.sector.planets) drawPlanet(cam, planet, state.time);
    for (const anomaly of state.sector.anomalies) drawAnomaly(cam, anomaly, state.time);
    drawNavLine(cam, state);
    drawShip(cam, state);
    drawParticles(cam, state);
    if (state.flash > 0) {
      ctx.fillStyle = `rgba(160,220,255,${state.flash * 0.25})`;
      ctx.fillRect(0, 0, viewW, viewH);
    }
    updateHud(state, screen, info);
    hud.overlayTitle.classList.toggle('visible', screen === SCREEN_TITLE);
    hud.overlayPaused.classList.toggle('visible', screen === SCREEN_PAUSED);
    hud.overlayWon.classList.toggle('visible', screen === SCREEN_WON);
    hud.overlayLost.classList.toggle('visible', screen === SCREEN_LOST);
    hud.topbar.classList.toggle('dim', screen === SCREEN_TITLE);
    if (screen === SCREEN_WON) {
      hud.wonStats.textContent = `Survey data ${state.data} · Helium-3 ${state.he3} · Time ${formatTime(state.time)}`;
    }
    if (screen === SCREEN_LOST) {
      hud.lostStats.textContent = `Survey data ${state.data} · Survey ${surveyPercent(state.sector)}% · Time ${formatTime(state.time)}`;
    }
  }

  /** Convert a canvas pixel into world coordinates using the last drawn camera. */
  function screenToWorld(sx, sy) {
    return { x: sx + lastCam.x, y: sy + lastCam.y };
  }

  /** Convert world coordinates into a canvas pixel using the last drawn camera. */
  function worldToScreen(wx, wy) {
    return { x: wx - lastCam.x, y: wy - lastCam.y };
  }

  return { draw, resize, screenToWorld, worldToScreen };
}
