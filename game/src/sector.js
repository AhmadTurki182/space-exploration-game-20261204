// The sector itself: the survey ship, its six chartable sites, drifting asteroids,
// fuel caches, the discovery log and the mission clock. One fixed-step update
// advances physics, scanning, collisions and the win/lose conditions; the
// renderer only paints what is here.

import { ASTEROIDS, FUEL_CACHES, HOME, SECTOR, SHIP, SITES } from './config.js';
import { randomRange } from './random.js';

export const EVENT_DISCOVERY = 1;
export const EVENT_HIT = 2;
export const EVENT_FUEL = 4;
export const EVENT_TICK = 16;
export const EVENT_OVER = 8;

function makeAsteroid(random) {
  const angle = random() * Math.PI * 2;
  return {
    x: randomRange(random, 120, SECTOR.width - 120),
    y: randomRange(random, 120, SECTOR.height - 120),
    radius: randomRange(random, 14, 34),
    vx: Math.cos(angle) * randomRange(random, 8, 26),
    vy: Math.sin(angle) * randomRange(random, 8, 26),
    spin: randomRange(random, -0.6, 0.6),
    rotation: random() * Math.PI * 2,
    points: Array.from({ length: 9 }, (_, i) => {
      const a = (i / 9) * Math.PI * 2;
      return { a, r: randomRange(random, 0.72, 1.12) };
    }),
  };
}

function makeParticle(x, y, vx, vy, life, colour, size) {
  return { x, y, vx, vy, life, maxLife: life, colour, size };
}

/** A fresh mission state. The ship starts docked at Waystation Lumen. */
export function createSector(random) {
  const state = {
    ship: { x: HOME.x, y: HOME.y, vx: 0, vy: 0, angle: -Math.PI / 2, thrusting: false },
    sites: SITES.map((site) => ({ ...site, surveyed: false, scanProgress: 0 })),
    asteroids: Array.from({ length: ASTEROIDS }, () => makeAsteroid(random)),
    caches: FUEL_CACHES.map((cache) => ({ ...cache, taken: false })),
    particles: [],
    log: [],
    fuel: SHIP.fuelMax,
    hull: SHIP.hullMax,
    ore: 0,
    credits: 0,
    surveyedCount: 0,
    time: 0,
    invulnerable: 0,
    over: false,
    won: false,
    endReason: '',
    waypoint: null,
  };

  function addLog(text) {
    const minutes = Math.floor(state.time / 60);
    const seconds = Math.floor(state.time % 60);
    const stamp = `T+${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    state.log.unshift({ stamp, text });
    if (state.log.length > 7) state.log.length = 7;
  }

  function burst(x, y, colour, count, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random() * Math.PI * 2;
      const v = randomRange(random, speed * 0.3, speed);
      state.particles.push(makeParticle(x, y, Math.cos(angle) * v, Math.sin(angle) * v, randomRange(random, 0.5, 1.1), colour, randomRange(random, 2, 4)));
    }
  }

  function endMission(won, reason) {
    if (state.over) return;
    state.over = true;
    state.won = won;
    state.endReason = reason;
    addLog(won ? 'SECTOR CHARTED — all six sites surveyed.' : reason);
  }

  function survey(site) {
    site.surveyed = true;
    site.scanProgress = 0;
    state.ore += site.ore;
    state.credits += site.credits;
    state.surveyedCount += 1;
    burst(site.x, site.y, site.ring, 42, 130);
    addLog(`${site.name} surveyed — ${site.blurb} (+${site.ore} ore, +${site.credits} cr)`);
    if (state.surveyedCount === state.sites.length) {
      state.credits += Math.max(0, 600 - Math.floor(state.time) * 2);
      endMission(true, 'Sector charted.');
    }
  }

  return {
    state,

    reset() {
      const fresh = createSector(random);
      Object.keys(state).forEach((key) => { state[key] = fresh.state[key]; });
    },

    /** The nearest unsurveyed site inside scan range of the ship, or null. */
    siteInRange() {
      let best = null;
      let bestDistance = Infinity;
      for (const site of state.sites) {
        if (site.surveyed) continue;
        const d = Math.hypot(site.x - state.ship.x, site.y - state.ship.y) - site.radius;
        if (d < SHIP.scanRange && d < bestDistance) {
          best = site;
          bestDistance = d;
        }
      }
      return best;
    },

    /**
     * Advance the mission one fixed step. `drive` is { thrust: {x, y}, scanning,
     * waypoint } — the waypoint is a sector point the ship steers itself toward
     * when the pilot is not thrusting. Returns EVENT_* flags.
     */
    step(dt, drive) {
      if (state.over) return 0;
      let events = 0;
      const ship = state.ship;
      state.time += dt;
      if (state.invulnerable > 0) state.invulnerable -= dt;

      // Steering: manual thrust wins; otherwise the ship eases toward its waypoint.
      let thrust = drive.thrust;
      if (thrust.x === 0 && thrust.y === 0 && drive.waypoint) {
        const dx = drive.waypoint.x - ship.x;
        const dy = drive.waypoint.y - ship.y;
        const distance = Math.hypot(dx, dy);
        if (distance > 24) {
          const speed = Math.hypot(ship.vx, ship.vy);
          const toward = { x: dx / distance, y: dy / distance };
          const closing = ship.vx * toward.x + ship.vy * toward.y;
          thrust = distance < 140 && closing > 60 ? { x: -toward.x, y: -toward.y } : toward;
          if (speed > SHIP.maxSpeed * 0.9 && closing > 0) thrust = { x: 0, y: 0 };
        } else {
          state.waypoint = null;
        }
      }
      if (drive.waypoint) state.waypoint = drive.waypoint;

      const thrusting = (thrust.x !== 0 || thrust.y !== 0) && state.fuel > 0;
      ship.thrusting = thrusting;
      if (thrusting) {
        ship.vx += thrust.x * SHIP.accel * dt;
        ship.vy += thrust.y * SHIP.accel * dt;
        state.fuel = Math.max(0, state.fuel - SHIP.fuelDrain * dt);
        const speed = Math.hypot(ship.vx, ship.vy);
        if (speed > 12) ship.angle = Math.atan2(ship.vy, ship.vx);
        const backX = ship.x - Math.cos(ship.angle) * SHIP.radius;
        const backY = ship.y - Math.sin(ship.angle) * SHIP.radius;
        state.particles.push(makeParticle(
          backX, backY,
          -Math.cos(ship.angle) * 90 + randomRange(random, -18, 18),
          -Math.sin(ship.angle) * 90 + randomRange(random, -18, 18),
          randomRange(random, 0.25, 0.5), '#ffb347', randomRange(random, 2, 3.5),
        ));
      }
      const drag = Math.max(0, 1 - SHIP.drag * dt);
      ship.vx *= drag;
      ship.vy *= drag;
      const speed = Math.hypot(ship.vx, ship.vy);
      if (speed > SHIP.maxSpeed) {
        ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
        ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
      }
      ship.x = Math.min(SECTOR.width - 20, Math.max(20, ship.x + ship.vx * dt));
      ship.y = Math.min(SECTOR.height - 20, Math.max(20, ship.y + ship.vy * dt));

      // Scanning: hold the scanner inside a site's ring to chart it.
      const target = this.siteInRange();
      if (target && drive.scanning) {
        target.scanProgress += dt / SHIP.scanSeconds;
        if (Math.floor(state.time * 6) !== Math.floor((state.time - dt) * 6)) events |= EVENT_TICK;
        if (target.scanProgress >= 1) {
          survey(target);
          events |= EVENT_DISCOVERY;
        }
      } else {
        for (const site of state.sites) site.scanProgress = Math.max(0, site.scanProgress - dt * 0.5);
      }

      // Fuel caches: drifting tanks the ship can scoop up.
      for (const cache of state.caches) {
        if (cache.taken) continue;
        if (Math.hypot(cache.x - ship.x, cache.y - ship.y) < 34) {
          cache.taken = true;
          state.fuel = Math.min(SHIP.fuelMax, state.fuel + cache.amount);
          burst(cache.x, cache.y, '#57d977', 24, 90);
          addLog(`Fuel cache scooped (+${cache.amount} fuel).`);
          events |= EVENT_FUEL;
        }
      }

      // Asteroids drift, wrap at the sector edge, and hurt on impact.
      for (const rock of state.asteroids) {
        rock.x += rock.vx * dt;
        rock.y += rock.vy * dt;
        rock.rotation += rock.spin * dt;
        if (rock.x < -60) rock.x = SECTOR.width + 60;
        if (rock.x > SECTOR.width + 60) rock.x = -60;
        if (rock.y < -60) rock.y = SECTOR.height + 60;
        if (rock.y > SECTOR.height + 60) rock.y = -60;
        const d = Math.hypot(rock.x - ship.x, rock.y - ship.y);
        if (d < rock.radius + SHIP.radius && state.invulnerable <= 0) {
          state.hull = Math.max(0, state.hull - 12);
          state.invulnerable = 1.2;
          const push = Math.max(60, Math.hypot(ship.vx, ship.vy) + 90);
          const away = Math.atan2(ship.y - rock.y, ship.x - rock.x);
          ship.vx = Math.cos(away) * push;
          ship.vy = Math.sin(away) * push;
          burst(ship.x, ship.y, '#ff8a5c', 26, 150);
          addLog('Hull strike — asteroid impact, -12 hull.');
          events |= EVENT_HIT;
          if (state.hull <= 0) {
            endMission(false, 'Hull breached — the survey ends in the dark.');
            events |= EVENT_OVER;
          }
        }
      }

      // Adrift: no fuel left means no thrust, and the mission is over.
      if (state.fuel <= 0 && !state.over) {
        endMission(false, 'Fuel exhausted — adrift among the stars.');
        events |= EVENT_OVER;
      }

      // Particles fade.
      for (let i = state.particles.length - 1; i >= 0; i -= 1) {
        const p = state.particles[i];
        p.life -= dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        if (p.life <= 0) state.particles.splice(i, 1);
      }
      if (state.particles.length > 400) state.particles.splice(0, state.particles.length - 400);

      return events;
    },

    /** A snapshot of the mission clock as MM:SS. */
    clock() {
      const minutes = Math.floor(state.time / 60);
      const seconds = Math.floor(state.time % 60);
      return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
    },

    /** The final score: credits earned, plus a time bonus on a win. */
    score() {
      return state.credits;
    },
  };
}
