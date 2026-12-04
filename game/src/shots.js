// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh sector for a fixed time, steered by a simple
// autopilot (fly to the nearest uncharted site, brake into its scan ring, hold
// still and scan), so the frame is what a short game really looks like and the
// same seed always gives the same frame.

import { SHIP, STEP } from './config.js';
import { EVENT_OVER } from './sector.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 33;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;
/** How far from a site's centre the autopilot parks to scan (inside the ring). */
const PARK_GAP = 70;
/** The autopilot's cruise speed, below the ship's maximum, so it brakes in time. */
const CRUISE = 230;

/**
 * The autopilot's drive for this step: a PD steer toward the nearest uncharted
 * site's scan ring, braking to a stop inside it, then the scanner held down.
 * While flying it steers around any asteroid close ahead, so the run does not
 * end in a hail of hull strikes.
 */
function autopilot(sector) {
  const state = sector.state;
  const ship = state.ship;
  let target = null;
  let bestDistance = Infinity;
  for (const site of state.sites) {
    if (site.surveyed) continue;
    const d = Math.hypot(site.x - ship.x, site.y - ship.y);
    if (d < bestDistance) {
      bestDistance = d;
      target = site;
    }
  }
  if (!target) return { thrust: { x: 0, y: 0 }, scanning: false, waypoint: null };
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distance = Math.hypot(dx, dy);
  const edge = distance - target.radius;
  if (edge < SHIP.scanRange - 20) {
    // Inside the ring: kill velocity, then scan.
    const speed = Math.hypot(ship.vx, ship.vy);
    if (speed > 24) {
      return { thrust: { x: -ship.vx / speed, y: -ship.vy / speed }, scanning: false, waypoint: null };
    }
    return { thrust: { x: 0, y: 0 }, scanning: true, waypoint: null };
  }
  // Aim for a parking point on the near side of the ring.
  const parkDistance = Math.max(60, edge - PARK_GAP);
  const px = ship.x + (dx / distance) * parkDistance;
  const py = ship.y + (dy / distance) * parkDistance;
  const desiredX = Math.max(-CRUISE, Math.min(CRUISE, (px - ship.x) * 0.9));
  const desiredY = Math.max(-CRUISE, Math.min(CRUISE, (py - ship.y) * 0.9));
  let ax = desiredX - ship.vx;
  let ay = desiredY - ship.vy;
  // Steer around asteroids close ahead: push away from each one, harder the closer it is.
  for (const rock of state.asteroids) {
    const rx = ship.x - rock.x;
    const ry = ship.y - rock.y;
    const rd = Math.hypot(rx, ry);
    const clearance = 150;
    if (rd > 0 && rd < clearance + rock.radius) {
      const weight = ((clearance + rock.radius - rd) / clearance) * 420;
      ax += (rx / rd) * weight;
      ay += (ry / rd) * weight;
    }
  }
  const a = Math.hypot(ax, ay);
  if (a < 26) return { thrust: { x: 0, y: 0 }, scanning: false, waypoint: null };
  return { thrust: { x: ax / a, y: ay / a }, scanning: false, waypoint: null };
}

/**
 * Set `sector` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it and the best score to show. The play
 * scene stops mid-scan of a later site, so the cover shows the ship parked at
 * a planet with the scanner running and discoveries already in the log.
 */
export function stageShot(name, sector) {
  sector.reset();
  if (name !== 'play' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / SAMPLE; index += 1) {
      sector.step(SAMPLE, { thrust: { x: 0, y: 0 }, scanning: false, waypoint: null });
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let index = 0; index < PLAY_SECONDS / SAMPLE; index += 1) {
      if (sector.step(SAMPLE, autopilot(sector)) & EVENT_OVER) break;
      const state = sector.state;
      if (state.surveyedCount >= 2) {
        const midScan = state.sites.find((site) => !site.surveyed && site.scanProgress > 0.45);
        if (midScan) break;
      }
    }
    const over = sector.state.over;
    return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: sector.state.credits };
  }
  for (let index = 0; index < END_LIMIT_SECONDS / SAMPLE; index += 1) {
    if (sector.step(SAMPLE, autopilot(sector)) & EVENT_OVER) break;
  }
  const over = sector.state.over;
  return { screen: over ? SCREEN_OVER : SCREEN_PLAY, best: sector.state.credits };
}
