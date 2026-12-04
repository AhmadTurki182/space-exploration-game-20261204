// The renderer: one 2D canvas, a fixed 1280x720 logical view, a camera that
// follows the ship across the sector. It paints the starfield and nebulae, the
// six chartable sites, the survey ship with its thrust flame, the HUD with its
// resource figures, the discovery log, the minimap, and the title, pause and
// end screens. Nothing here changes the mission; it only shows it.

import { FONT, HOME, PALETTE, SECTOR, SHIP, VIEW } from './config.js';
import { createRandom, randomRange } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function makeStars(random, count, width, height) {
  const stars = [];
  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: random() * width,
      y: random() * height,
      size: randomRange(random, 0.6, 2.2),
      twinkle: random() * Math.PI * 2,
      colour: random() < 0.12 ? '#ffd9a0' : random() < 0.2 ? '#a8c8ff' : '#ffffff',
    });
  }
  return stars;
}

function makeNebula(random) {
  const off = document.createElement('canvas');
  off.width = SECTOR.width;
  off.height = SECTOR.height;
  const ctx = off.getContext('2d');
  const blobs = [
    { x: 500, y: 500, r: 620, colour: PALETTE.nebulaA },
    { x: 2400, y: 600, r: 700, colour: PALETTE.nebulaB },
    { x: 1500, y: 1600, r: 760, colour: PALETTE.nebulaC },
    { x: 2700, y: 1700, r: 520, colour: PALETTE.nebulaA },
    { x: 900, y: 1300, r: 480, colour: PALETTE.nebulaB },
  ];
  for (const blob of blobs) {
    const gradient = ctx.createRadialGradient(blob.x, blob.y, 0, blob.x, blob.y, blob.r);
    gradient.addColorStop(0, blob.colour);
    gradient.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gradient;
    ctx.fillRect(blob.x - blob.r, blob.y - blob.r, blob.r * 2, blob.r * 2);
  }
  return off;
}

export function createRenderer(canvas) {
  canvas.width = VIEW.width;
  canvas.height = VIEW.height;
  const ctx = canvas.getContext('2d');
  const random = createRandom(20261204);
  const farStars = makeStars(random, 420, SECTOR.width, SECTOR.height);
  const nearStars = makeStars(random, 220, SECTOR.width, SECTOR.height);
  const nebula = makeNebula(random);
  let frame = 0;

  function cameraFor(ship) {
    const x = Math.min(SECTOR.width - VIEW.width, Math.max(0, ship.x - VIEW.width / 2));
    const y = Math.min(SECTOR.height - VIEW.height, Math.max(0, ship.y - VIEW.height / 2));
    return { x, y };
  }

  function drawStarfield(camera, time) {
    ctx.fillStyle = PALETTE.space;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.drawImage(nebula, -camera.x, -camera.y);
    for (const layer of [{ stars: farStars, parallax: 0.35 }, { stars: nearStars, parallax: 0.6 }]) {
      for (const star of layer.stars) {
        const sx = star.x * layer.parallax - camera.x * layer.parallax;
        const sy = star.y * layer.parallax - camera.y * layer.parallax;
        const wrappedX = ((sx % VIEW.width) + VIEW.width) % VIEW.width;
        const wrappedY = ((sy % VIEW.height) + VIEW.height) % VIEW.height;
        const alpha = 0.55 + 0.45 * Math.sin(time * 1.4 + star.twinkle);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = star.colour;
        ctx.fillRect(wrappedX, wrappedY, star.size, star.size);
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawHomeStation(camera, showLabel) {
    const sx = HOME.x - camera.x;
    const sy = HOME.y - camera.y;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.strokeStyle = '#5a6b94';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#2c3a5e';
    ctx.beginPath();
    ctx.arc(0, 0, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(0, 0, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#5a6b94';
    ctx.beginPath();
    ctx.moveTo(-34, 0);
    ctx.lineTo(34, 0);
    ctx.moveTo(0, -34);
    ctx.lineTo(0, 34);
    ctx.stroke();
    ctx.restore();
    if (showLabel) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `12px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText(HOME.name, sx, sy + 48);
    }
  }

  function drawSites(state, camera, time, showLabels) {
    for (const site of state.sites) {
      const sx = site.x - camera.x;
      const sy = site.y - camera.y;
      if (sx < -160 || sx > VIEW.width + 160 || sy < -160 || sy > VIEW.height + 160) continue;
      const inRange = !site.surveyed && Math.hypot(site.x - state.ship.x, site.y - state.ship.y) - site.radius < SHIP.scanRange;
      if (inRange) {
        ctx.save();
        ctx.setLineDash([8, 8]);
        ctx.strokeStyle = PALETTE.scan;
        ctx.lineWidth = 1.5;
        ctx.globalAlpha = 0.55 + 0.25 * Math.sin(time * 4);
        ctx.beginPath();
        ctx.arc(sx, sy, site.radius + SHIP.scanRange * 0.45, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      const gradient = ctx.createRadialGradient(sx - site.radius * 0.35, sy - site.radius * 0.35, site.radius * 0.1, sx, sy, site.radius);
      gradient.addColorStop(0, site.ring);
      gradient.addColorStop(0.55, site.colour);
      gradient.addColorStop(1, '#0a0d1a');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(sx, sy, site.radius, 0, Math.PI * 2);
      ctx.fill();
      // Surface bands give each world its own face.
      ctx.save();
      ctx.beginPath();
      ctx.arc(sx, sy, site.radius, 0, Math.PI * 2);
      ctx.clip();
      ctx.globalAlpha = 0.28;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - site.radius, sy - site.radius * 0.3, site.radius * 2, site.radius * 0.16);
      ctx.fillRect(sx - site.radius, sy + site.radius * 0.25, site.radius * 2, site.radius * 0.12);
      ctx.globalAlpha = 0.2;
      ctx.fillStyle = '#000000';
      ctx.fillRect(sx - site.radius, sy + site.radius * 0.55, site.radius * 2, site.radius * 0.2);
      ctx.restore();
      if (site.id === 'aurora') {
        ctx.save();
        ctx.strokeStyle = site.ring;
        ctx.globalAlpha = 0.8;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.ellipse(sx, sy, site.radius * 1.7, site.radius * 0.42, -0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
      if (site.surveyed) {
        ctx.save();
        ctx.strokeStyle = '#57d977';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(sx, sy, site.radius + 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#57d977';
        ctx.font = `bold 15px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('✓ CHARTED', sx, sy - site.radius - 14);
        ctx.restore();
      } else if (site.scanProgress > 0) {
        ctx.save();
        ctx.strokeStyle = PALETTE.scan;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(sx, sy, site.radius + 8, -Math.PI / 2, -Math.PI / 2 + site.scanProgress * Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = PALETTE.scan;
        ctx.font = `bold 14px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.fillText('SCANNING…', sx, sy - site.radius - 14);
        ctx.restore();
      }
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 15px ${FONT}`;
      ctx.textAlign = 'center';
      if (showLabels) {
        ctx.fillText(site.name, sx, sy + site.radius + 22);
        ctx.fillStyle = PALETTE.muted;
        ctx.font = `12px ${FONT}`;
        ctx.fillText(site.surveyed ? `${site.kind} — charted` : `${site.kind} — hold E in range to scan`, sx, sy + site.radius + 40);
      }
    }
  }

  function drawCaches(state, camera, time) {
    for (const cache of state.caches) {
      if (cache.taken) continue;
      const sx = cache.x - camera.x;
      const sy = cache.y - camera.y;
      const pulse = 1 + 0.12 * Math.sin(time * 3);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.strokeStyle = '#57d977';
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = '#1d5c33';
      ctx.fillRect(-9, -12, 18, 24);
      ctx.fillStyle = '#57d977';
      ctx.fillRect(-9, -4, 18, 4);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `bold 10px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.fillText('FUEL', 0, 30);
      ctx.restore();
    }
  }

  function drawAsteroids(state, camera) {
    for (const rock of state.asteroids) {
      const sx = rock.x - camera.x;
      const sy = rock.y - camera.y;
      if (sx < -80 || sx > VIEW.width + 80 || sy < -80 || sy > VIEW.height + 80) continue;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(rock.rotation);
      ctx.fillStyle = '#5b6478';
      ctx.strokeStyle = '#7c879e';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < rock.points.length; i += 1) {
        const p = rock.points[i];
        const px = Math.cos(p.a) * rock.radius * p.r;
        const py = Math.sin(p.a) * rock.radius * p.r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawWaypoint(state, camera) {
    if (!state.waypoint) return;
    const sx = state.waypoint.x - camera.x;
    const sy = state.waypoint.y - camera.y;
    ctx.save();
    ctx.setLineDash([4, 8]);
    ctx.strokeStyle = PALETTE.accent;
    ctx.globalAlpha = 0.7;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(state.ship.x - camera.x, state.ship.y - camera.y);
    ctx.lineTo(sx, sy);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.arc(sx, sy, 8, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(sx, sy, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawShip(state, camera, time) {
    const ship = state.ship;
    const sx = ship.x - camera.x;
    const sy = ship.y - camera.y;
    // A fresh impact blinks the hull, but never hides it outright: the ship
    // must stay visible in every frame, screenshots included.
    const blinkDim = state.invulnerable > 0 && Math.floor(time * 12) % 2 === 0;
    ctx.save();
    if (blinkDim) ctx.globalAlpha = 0.35;
    ctx.translate(sx, sy);
    ctx.rotate(ship.angle + Math.PI / 2);
    if (ship.thrusting) {
      const flicker = 16 + 10 * Math.sin(time * 31 + ship.x * 0.01);
      const flame = ctx.createLinearGradient(0, 12, 0, 12 + flicker + 14);
      flame.addColorStop(0, '#ffe08a');
      flame.addColorStop(0.5, '#ff9a3d');
      flame.addColorStop(1, 'rgba(255, 90, 40, 0)');
      ctx.fillStyle = flame;
      ctx.beginPath();
      ctx.moveTo(-6, 12);
      ctx.lineTo(0, 12 + flicker + 12);
      ctx.lineTo(6, 12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#dfe7f5';
    ctx.strokeStyle = '#8fa2c4';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(11, 12);
    ctx.lineTo(5, 8);
    ctx.lineTo(-5, 8);
    ctx.lineTo(-11, 12);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#6ee7ff';
    ctx.beginPath();
    ctx.arc(0, -6, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawParticles(state, camera) {
    for (const p of state.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x - camera.x, p.y - camera.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function bar(x, y, width, height, fraction, colour, label, valueText) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(x, y, width, height);
    ctx.fillStyle = colour;
    ctx.fillRect(x, y, width * Math.max(0, Math.min(1, fraction)), height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, width, height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 12px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y - 6);
    ctx.textAlign = 'right';
    ctx.fillText(valueText, x + width, y - 6);
  }

  function drawHud(state, clockText) {
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, VIEW.width, 64);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, 64, VIEW.width, 1);
    bar(16, 34, 190, 12, state.fuel / SHIP.fuelMax, PALETTE.fuel, 'FUEL', `${Math.ceil(state.fuel)}`);
    bar(222, 34, 150, 12, state.hull / SHIP.hullMax, PALETTE.hull, 'HULL', `${Math.ceil(state.hull)}`);
    ctx.fillStyle = PALETTE.ore;
    ctx.font = `bold 15px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(`⛏ ORE  ${state.ore}`, 396, 44);
    ctx.fillStyle = PALETTE.credits;
    ctx.fillText(`◈ CREDITS  ${state.credits}`, 520, 44);
    ctx.fillStyle = PALETTE.scan;
    ctx.fillText(`✦ SITES  ${state.surveyedCount}/6`, 700, 44);
    ctx.fillStyle = PALETTE.text;
    ctx.textAlign = 'right';
    ctx.fillText(`◷ ${clockText}`, VIEW.width - 16, 44);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `12px ${FONT}`;
    ctx.fillText('WASD thrust · E scan · click set course · P pause', VIEW.width - 16, 58);
    ctx.restore();
  }

  function drawLog(state) {
    const width = 420;
    const height = 22 + state.log.length * 20;
    const x = 16;
    const y = VIEW.height - height - 16;
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(x, y, width, height);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 13px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('▤ DISCOVERY LOG', x + 12, y + 18);
    ctx.font = `12px ${FONT}`;
    if (state.log.length === 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText('No discoveries yet — fly to a site and scan it.', x + 12, y + 42);
    }
    state.log.forEach((entry, i) => {
      ctx.fillStyle = PALETTE.muted;
      ctx.fillText(entry.stamp, x + 12, y + 42 + i * 20);
      ctx.fillStyle = PALETTE.text;
      const text = entry.text.length > 62 ? `${entry.text.slice(0, 62)}…` : entry.text;
      ctx.fillText(text, x + 72, y + 42 + i * 20);
    });
    ctx.restore();
  }

  function drawMinimap(state) {
    const width = 210;
    const height = 132;
    const x = VIEW.width - width - 16;
    const y = VIEW.height - height - 16;
    const scaleX = width / SECTOR.width;
    const scaleY = height / SECTOR.height;
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.strokeRect(x, y, width, height);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `bold 11px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText('SECTOR MAP', x + 8, y + 15);
    for (const site of state.sites) {
      ctx.fillStyle = site.surveyed ? '#57d977' : site.colour;
      ctx.beginPath();
      ctx.arc(x + site.x * scaleX, y + site.y * scaleY, site.surveyed ? 4 : 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = PALETTE.accent;
    ctx.beginPath();
    ctx.arc(x + HOME.x * scaleX, y + HOME.y * scaleY, 3, 0, Math.PI * 2);
    ctx.fill();
    const shipX = x + state.ship.x * scaleX;
    const shipY = y + state.ship.y * scaleY;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(shipX, shipY, 3.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.strokeRect(x + (state.ship.x - VIEW.width / 2) * scaleX, y + (state.ship.y - VIEW.height / 2) * scaleY, VIEW.width * scaleX, VIEW.height * scaleY);
    ctx.restore();
  }

  function drawTitle(state, best) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 18, 0.74)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 13px ${FONT}`;
    ctx.fillText('A SURVEY MISSION IN THE LUMEN SECTOR', VIEW.width / 2, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillText('STARLIGHT', VIEW.width / 2, 240);
    ctx.font = `bold 64px ${FONT}`;
    ctx.fillStyle = PALETTE.scan;
    ctx.fillText('SURVEY', VIEW.width / 2, 308);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Pilot the survey skiff Kestrel-9. Chart all six sites before your fuel — or your hull — gives out.', VIEW.width / 2, 344);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('WASD / arrows — thrust      E — scan a site in range      Click — set course      P — pause', VIEW.width / 2, 396);
    ctx.fillText('Fuel caches drift in the dark. Asteroids do too. Every discovery pays ore and credits.', VIEW.width / 2, 424);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('▶  Press SPACE or click to launch', VIEW.width / 2, 482);
    if (best > 0) {
      ctx.fillStyle = PALETTE.muted;
      ctx.font = `14px ${FONT}`;
      ctx.fillText(`Best survey: ${best} credits`, VIEW.width / 2, 516);
    }
    ctx.restore();
  }

  function drawPaused() {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 18, 0.66)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 40px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('PAUSED', VIEW.width / 2, VIEW.height / 2 - 8);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Press P or Space to resume', VIEW.width / 2, VIEW.height / 2 + 28);
    ctx.restore();
  }

  function drawOver(state, best) {
    ctx.save();
    ctx.fillStyle = 'rgba(4, 7, 18, 0.8)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.textAlign = 'center';
    if (state.won) {
      ctx.fillStyle = '#57d977';
      ctx.font = `bold 52px ${FONT}`;
      ctx.fillText('SECTOR CHARTED', VIEW.width / 2, 250);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `19px ${FONT}`;
      ctx.fillText('All six sites surveyed. The Lumen sector is on the charts — and it pays.', VIEW.width / 2, 292);
    } else {
      ctx.fillStyle = PALETTE.danger;
      ctx.font = `bold 52px ${FONT}`;
      ctx.fillText('MISSION LOST', VIEW.width / 2, 250);
      ctx.fillStyle = PALETTE.text;
      ctx.font = `19px ${FONT}`;
      ctx.fillText(state.endReason, VIEW.width / 2, 292);
    }
    ctx.fillStyle = PALETTE.credits;
    ctx.font = `bold 24px ${FONT}`;
    ctx.fillText(`Credits earned: ${state.credits}    Ore: ${state.ore}    Sites: ${state.surveyedCount}/6`, VIEW.width / 2, 352);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText(`Best survey: ${best} credits`, VIEW.width / 2, 388);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = `bold 20px ${FONT}`;
    ctx.fillText('▶  Press SPACE or click to fly again', VIEW.width / 2, 448);
    ctx.restore();
  }

  return {
    /** Paint the mission: `screen` is one of the SCREEN_* constants. */
    draw(state, screen, best, clockText) {
      frame += 1;
      const time = frame / 60;
      const camera = cameraFor(state.ship);
      const labels = screen !== SCREEN_TITLE;
      drawStarfield(camera, time);
      drawHomeStation(camera, labels);
      drawCaches(state, camera, time);
      drawSites(state, camera, time, labels);
      drawAsteroids(state, camera);
      drawWaypoint(state, camera);
      drawParticles(state, camera);
      drawShip(state, camera, time);
      if (screen === SCREEN_TITLE) {
        drawHud(state, clockText);
        drawLog(state);
        drawTitle(state, best);
      } else if (screen === SCREEN_PAUSED) {
        drawHud(state, clockText);
        drawLog(state);
        drawMinimap(state);
        drawPaused();
      } else if (screen === SCREEN_OVER) {
        drawHud(state, clockText);
        drawLog(state);
        drawMinimap(state);
        drawOver(state, best);
      } else {
        drawHud(state, clockText);
        drawLog(state);
        drawMinimap(state);
      }
    },
  };
}
