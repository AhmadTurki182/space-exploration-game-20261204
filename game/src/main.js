// Boot and the one loop: input is read every frame, the sector advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play, paused
// and mission over.
//
// ?seed=N fixes the sector layout. ?shot=start|play|end (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.

import { BEST_KEY, SECTOR, STEP, VIEW } from './config.js';
import { createRandom } from './random.js';
import { createSector, EVENT_DISCOVERY, EVENT_FUEL, EVENT_HIT, EVENT_OVER, EVENT_TICK } from './sector.js';
import { ACTION_CONFIRM, ACTION_PAUSE, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const sector = createSector(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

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
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, sector);
  let painted = 0;
  function paint() {
    renderer.draw(sector.state, scene.screen, scene.best, sector.clock());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each discovery.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    sector.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Playing. Chart all six sites before fuel or hull runs out.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    audio.setThrust(0);
    audio.missionEnd(sector.state.won);
    if (sector.state.credits > best) {
      best = sector.state.credits;
      saveBest(best);
    }
    announce(sector.state.won
      ? `Sector charted. ${sector.state.credits} credits. Best ${best}.`
      : `Mission lost. ${sector.state.endReason} ${sector.state.credits} credits. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(0);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
  }

  function step() {
    if (screen === SCREEN_TITLE) {
      sector.step(STEP, { thrust: { x: 0, y: 0 }, scanning: false, waypoint: null });
      return;
    }
    const waypoint = input.takeWaypoint();
    const drive = {
      thrust: input.thrust(),
      scanning: input.scanning(),
      waypoint: waypoint ? screenToSector(waypoint) : null,
    };
    const events = sector.step(STEP, drive);
    audio.setThrust(sector.state.ship.thrusting ? 1 : 0);
    if (events & EVENT_DISCOVERY) {
      audio.discovery();
      const latest = sector.state.log[0];
      if (latest) announce(latest.text);
    } else if (events & EVENT_HIT) {
      audio.thud();
      announce(`Hull strike. ${Math.ceil(sector.state.hull)} hull left.`);
    } else if (events & EVENT_FUEL) {
      audio.pickup();
      announce('Fuel cache scooped.');
    } else if (events & EVENT_TICK) {
      audio.scanTick();
    }
    if (events & EVENT_OVER) endGame();
  }

  /** A click in screen pixels becomes a sector point through the camera. */
  function screenToSector(point) {
    const ship = sector.state.ship;
    const cameraX = Math.min(SECTOR.width - VIEW.width, Math.max(0, ship.x - VIEW.width / 2));
    const cameraY = Math.min(SECTOR.height - VIEW.height, Math.max(0, ship.y - VIEW.height / 2));
    const scaleX = canvas.clientWidth / VIEW.width;
    const scaleY = canvas.clientHeight / VIEW.height;
    return {
      x: cameraX + point.x / scaleX,
      y: cameraY + point.y / scaleY,
    };
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(sector.state, screen, best, sector.clock());
  }

  // Leaving the tab pauses a running game rather than letting the ship drift unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.setThrust(0);
      announce('Paused.');
    }
  });

  announce('Starlight Survey. Press Space or click to launch.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
