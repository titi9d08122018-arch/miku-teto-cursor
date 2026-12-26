/**
 * CatCursor-inspired Fluid Cursor Pet Controller (PetController)
 *  - Capped standard running speed (never teleports or rockets when mouse flicks far away!)
 *  - Smooth acceleration & velvet arrival deceleration (zero velocity snaps)
 *  - C2-continuous quintic 3D skeleton pose cross-fading between EVERY animation transition
 *  - Secondary spring inertia (head/body/hair follow-through on speedups, turns, and stops)
 *  - Critically damped angular spring for yaw + direction deadzone + 180° flip lock
 *  - Velocity-based gait hysteresis (walkOn / walkOff / runOn / runOff) + stride-coupled footsteps
 *  - Smooth cursor gaze tracking + dual shake detector + cozy idle/sit/daydream/sleep progression
 */

(function (global) {
  'use strict';

  const TAU = Math.PI * 2;
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const wrapAngle = (a) => {
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  };

  const TUNE = {
    reach: 46,           // Comfortable distance from cursor pointer (px at scale=1)
    maxRunSpeed: 430,    // Standard comfortable max running speed (px/s) — never rockets/teleports!
    dragSpeed: 540,      // Smooth max follow speed while dragging
    arriveGain: 5.8,     // Proportional arrival gain: gentle slow creep when close, capped run when far!
    accelTau: 0.085,     // Smooth velocity ramp-up time constant (s)
    brakeTau: 0.075,     // Velvet smooth deceleration when entering reach (s)
    back: 140,           // Gentle step-back speed when cursor pushes deep inside character
    backLag: 0.09,
    lead: [0.035, 0.085],
    turn: 14.5,          // Smooth critically-damped yaw spring stiffness (less twitchy, ultra fluid)
    turnMax: 11.5,       // Max angular speed (rad/s)
    walkOn: 15,          // Hysteresis: enter walk smoothly even on gentle slow cursor moves
    walkOff: 6.5,        // Hysteresis: exit walk only after < 6.5 px/s for stopDelay
    stopDelay: 0.14,     // Prevents any walk/idle stutter
    runOn: 235,          // Enter run above 235 px/s
    runOff: 165,         // Exit run below 165 px/s
    walkStride: 96,      // Pixels per full walk cycle (slow move = slow fluid steps!)
    runStride: 165,      // Pixels per full run cycle
    minWalkRate: 0.55,
    maxWalkRate: 2.9,
    maxRunRate: 3.8,
    faceAfter: 0.60,     // Gently turn toward camera after 0.6s still
    sitAfter: 2.0,       // Sit down after 2.0s still
    fidgetAfter: 6.0,    // Daydream after 6.0s still
    sleepAfter: 10.5,    // Sleep + theme music after 10.5s still
    wakePx: 7.0,         // Ignore tiny <7px sensor vibration while resting
    runWakePx: 30,
    scrollQuiet: 0.24,
    shakeCooldown: 1.4,
  };

  class ShakeDetector {
    constructor() {
      this.reset();
    }
    reset() {
      this.strokes = [];
      this.last = null;
      this.cur = null;
    }
    add(x, y, tMs) {
      if (!this.last) {
        this.last = { x, y, t: tMs };
        this.cur = { px: x, py: y, pt: tMs, ex: x, ey: y, et: tMs, path: 0, pathE: 0 };
        return false;
      }
      const step = Math.hypot(x - this.last.x, y - this.last.y);
      if (step < 2.5) {
        if (Math.hypot(this.cur.ex - this.cur.px, this.cur.ey - this.cur.py) < 4) this.cur.pt = tMs;
        return false;
      }
      this.last = { x, y, t: tMs };
      this.cur.path += step;
      const dx = this.cur.ex - this.cur.px;
      const dy = this.cur.ey - this.cur.py;
      const len = Math.hypot(dx, dy);
      if (len < 4) {
        this.cur.ex = x; this.cur.ey = y; this.cur.et = tMs; this.cur.pathE = this.cur.path;
        return false;
      }
      const proj = ((x - this.cur.ex) * dx + (y - this.cur.ey) * dy) / len;
      if (proj >= 0) {
        this.cur.ex = x; this.cur.ey = y; this.cur.et = tMs; this.cur.pathE = this.cur.path;
        return false;
      }
      if (-proj < Math.max(5, 0.1 * len)) return false;

      this.strokes.push({
        len,
        dur: Math.max(0.004, (this.cur.et - this.cur.pt) / 1000),
        ux: dx / len,
        uy: dy / len,
        t0: this.cur.pt,
        t: this.cur.et,
      });
      if (this.strokes.length > 18) this.strokes.shift();
      this.cur = {
        px: this.cur.ex, py: this.cur.ey, pt: this.cur.et,
        ex: x, ey: y, et: tMs,
        path: Math.hypot(x - this.cur.ex, y - this.cur.ey),
        pathE: Math.hypot(x - this.cur.ex, y - this.cur.ey),
      };
      return true;
    }
    read(nowMs) {
      const chain = [];
      for (let i = this.strokes.length - 1; i >= 0; i--) {
        const s = this.strokes[i];
        const prev = chain[chain.length - 1];
        if (s.len < 10 || s.dur > 0.55) break;
        if (prev && (s.ux * prev.ux + s.uy * prev.uy > -0.68 || prev.t0 - s.t > 90)) break;
        chain.push(s);
      }
      if (!chain.length || nowMs - chain[0].t > 400) return null;

      if (chain.length >= 4) {
        const top = chain.slice(0, 4);
        const totalLen = top.reduce((a, b) => a + b.len, 0);
        const totalDur = top.reduce((a, b) => a + b.dur, 0);
        if (totalDur <= 1.0 && totalLen / 4 >= 52 && totalLen / totalDur >= 950) {
          return 'hard';
        }
      }
      if (chain.length >= 3) {
        const top = chain.slice(0, 3);
        const totalLen = top.reduce((a, b) => a + b.len, 0);
        const totalDur = top.reduce((a, b) => a + b.dur, 0);
        const avgSpd = totalLen / totalDur;
        if (totalDur >= 0.35 && totalDur <= 2.2 && avgSpd >= 55 && avgSpd < 700 && totalLen / 3 <= 160) {
          return 'soft';
        }
      }
      return null;
    }
  }

  function createPetController(opts) {
    const o = Object.assign({ x: 320, y: 240, scale: 1, onVoice: null }, opts);

    const state = {
      x: o.x + TUNE.reach * o.scale,
      y: o.y + TUNE.reach * 0.5 * o.scale,
      vx: 0,
      vy: 0,

      // Secondary spring inertia trackers (like CatController MA)
      lagVx: 0,
      lagVy: 0,
      inertia: { leanPitch: 0, leanRoll: 0, hairTrailZ: 0, hairSplay: 0 },

      cx: o.x,
      cy: o.y,
      hist: [],
      seen: false,

      yaw: 0,
      targetYaw: 0,
      yawVel: 0,
      turnDir: 0,

      look: { headYaw: 0, headRoll: 0, eyeX: 0, eyeY: 0 },

      smoothSpeed: 0,
      stopHold: 0,
      runHold: 0,
      gait: 'idle',
      gaitPhase: 0,

      action: 'idle',
      actionTime: 0,
      actionLock: 0,

      // 3D skeleton pose cross-fade state (zero jarring transition snaps!)
      lastClipId: 'idle',
      lastU: 0,
      blendFromClip: null,
      blendFromU: 0,
      blendElapsed: 1,
      blendDur: 0.18,

      stillTime: 0,
      stillX: o.x,
      stillY: o.y,
      fidgetSpoke: false,

      leftHeld: false,
      isDragging: false,
      dragStartX: 0,
      dragStartY: 0,
      scrollUntil: 0,
      scrollRate: 0,
      lastScrollVoiceAt: 0,
      shake: new ShakeDetector(),
      shakeCooldownUntil: 0,

      scale: o.scale,
      nowMs: performance.now(),
    };

    function voice(kind, voiceOpts) {
      if (typeof o.onVoice === 'function') o.onVoice(kind, voiceOpts);
    }

    function startBlend(fromClip, fromU, toClip) {
      if (!fromClip || fromClip === toClip) return;
      state.blendFromClip = fromClip;
      state.blendFromU = fromU;
      state.blendElapsed = 0;
      const slow = (toClip === 'sit' || toClip === 'sleep' || toClip === 'fidget' || fromClip === 'sit' || fromClip === 'sleep');
      state.blendDur = slow ? 0.30 : (toClip === 'leftClick' || toClip === 'rightClick' ? 0.10 : 0.18);
    }

    function cursorVelocity() {
      const h = state.hist;
      if (h.length < 2) return { x: 0, y: 0 };
      const nowT = Math.max(state.nowMs, h[h.length - 1].t);
      const cutoff = nowT - 55;
      let i = h.length - 1;
      while (i > 0 && h[i].t > cutoff) i--;
      const a = h[i];
      const b = h[h.length - 1];
      const dt = Math.max(0.016, (b.t - a.t) / 1000);
      return { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt };
    }

    function setScale(s) {
      if (s > 0) state.scale = s;
    }

    function pointerMove(x, y, tMs) {
      const now = tMs != null ? tMs : performance.now();
      state.nowMs = now;
      state.cx = x;
      state.cy = y;
      state.seen = true;
      state.hist.push({ x, y, t: now });
      if (state.hist.length > 120) state.hist.splice(0, 60);

      if (state.shake.add(x, y, now) && now > state.shakeCooldownUntil) {
        const kind = state.shake.read(now);
        if (kind === 'hard' && state.action !== 'dizzy' && !state.isDragging) {
          triggerAction('dizzy', { sound: 'dizzy', forceVoice: true });
          state.shakeCooldownUntil = now + TUNE.shakeCooldown * 1000;
          state.shake.reset();
        } else if (kind === 'soft' && state.action === 'idle' && state.gait === 'idle' && !state.isDragging) {
          triggerAction('dance', { sound: 'dance', duration: 2.1 });
          state.shakeCooldownUntil = now + TUNE.shakeCooldown * 1000;
          state.shake.reset();
        }
      }

      if (state.leftHeld && !state.isDragging) {
        if (Math.hypot(x - state.dragStartX, y - state.dragStartY) > 16) {
          state.isDragging = true;
          state.action = 'drag';
          state.actionTime = 0;
          state.actionLock = 0;
          state.stillTime = 0;
          voice('drag', { cooldownMs: 700 });
        }
      }
    }

    function mouseEvent(ev) {
      if (!ev || !ev.type) return;
      const now = performance.now();
      state.nowMs = now;

      if (ev.type === 'leftDown') {
        state.leftHeld = true;
        state.isDragging = false;
        state.dragStartX = state.cx;
        state.dragStartY = state.cy;
        triggerAction('leftClick', { sound: 'leftClick', cooldownMs: 220 });
      } else if (ev.type === 'leftUp') {
        state.leftHeld = false;
        if (state.isDragging) {
          state.isDragging = false;
          state.action = 'idle';
          state.actionLock = 0;
        }
      } else if (ev.type === 'rightDown') {
        triggerAction('rightClick', { sound: 'rightClick', cooldownMs: 240 });
      } else if (ev.type === 'middleDown') {
        triggerAction('bothHands', { sound: 'bothHands', cooldownMs: 320 });
      } else if (ev.type === 'scroll') {
        const dy = Number(ev.dy || 0);
        state.scrollUntil = now + TUNE.scrollQuiet * 1000;
        state.scrollRate = clamp(state.scrollRate + Math.abs(dy) * 1.4, 1.0, 3.0);
        state.stillTime = 0;
        state.stillX = state.cx;
        state.stillY = state.cy;
        if (state.action !== 'dizzy' && !state.isDragging) {
          const speak = now - state.lastScrollVoiceAt > 1800;
          if (speak) state.lastScrollVoiceAt = now;
          if (state.action !== 'scroll') {
            state.action = 'scroll';
            state.actionTime = 0;
            if (speak) voice('scroll', { cooldownMs: 300 });
          }
        }
      }
    }

    function triggerAction(clipId, opts2) {
      const cfg = opts2 || {};
      const E = global.MikuTetoEngine;
      const clip = (E && E.CLIPS.find((c) => c.id === clipId)) || { duration: 0.6, loop: false };
      state.action = clipId;
      state.actionTime = 0;
      if (clipId === 'sleep') {
        state.actionLock = 0;
        state.stillTime = TUNE.sleepAfter + 1;
      } else if (clipId === 'sit') {
        state.actionLock = 0;
        state.stillTime = TUNE.sitAfter + 0.5;
      } else {
        state.actionLock = cfg.duration != null ? cfg.duration : (clip.loop ? 2.4 : clip.duration);
        state.stillTime = 0;
      }
      state.stillX = state.cx;
      state.stillY = state.cy;
      state.fidgetSpoke = false;
      if (cfg.sound && clipId !== 'sleep' && clipId !== 'sit') {
        voice(cfg.sound, { force: !!cfg.forceVoice, cooldownMs: cfg.cooldownMs });
      }
    }

    function update(dtRaw) {
      const dt = clamp(dtRaw || 0.016, 0.001, 0.05);
      const now = performance.now();
      state.nowMs = now;

      const reach = TUNE.reach * state.scale;
      const curVel = cursorVelocity();
      const curSpeed = Math.hypot(curVel.x, curVel.y);
      const movedFromStill = Math.hypot(state.cx - state.stillX, state.cy - state.stillY);

      const isResting = state.action === 'sit' || state.action === 'fidget' || state.action === 'sleep';
      const wakeThresh = isResting ? TUNE.wakePx : 3.5;
      const didMove = movedFromStill > wakeThresh;

      // 1. Wake up cleanly from sit / fidget / sleep when cursor moves past noise floor
      if (isResting && didMove) {
        const wasSleep = state.action === 'sleep';
        const fastMove = movedFromStill > TUNE.runWakePx || curSpeed > 260;
        state.stillTime = 0;
        state.stillX = state.cx;
        state.stillY = state.cy;
        state.fidgetSpoke = false;
        if (wasSleep && !fastMove) {
          triggerAction('wake', { sound: 'wake', duration: 0.55, cooldownMs: 500 });
        } else {
          if (wasSleep) voice('wake', { cooldownMs: 500 });
          state.action = 'idle';
          state.actionLock = 0;
        }
      } else if (didMove && state.action !== 'wake') {
        state.stillTime = 0;
        state.stillX = state.cx;
        state.stillY = state.cy;
      } else if (!state.isDragging && state.action !== 'scroll') {
        state.stillTime += dt;
      }

      // 2. Scroll momentum decay
      if (state.action === 'scroll') {
        state.scrollRate = Math.max(0, state.scrollRate - dt * 4.5);
        if (now > state.scrollUntil && state.scrollRate < 0.35) {
          state.action = 'idle';
          state.actionLock = 0;
          state.stillX = state.cx;
          state.stillY = state.cy;
        }
      }

      // 3. Timed one-shot actions
      if (state.actionLock > 0 && state.action !== 'drag' && state.action !== 'scroll') {
        state.actionLock -= dt;
        if (state.actionLock <= 0) {
          state.actionLock = 0;
          state.action = 'idle';
        }
      }

      // 4. FLUID CAPPED-SPEED VELOCITY STEERING (never teleports or blasts when mouse flicks far!)
      const canFollow = !isResting && state.action !== 'dizzy' && state.action !== 'wake';

      if (state.isDragging) {
        const tx = state.cx + reach * 0.55;
        const ty = state.cy + reach * 0.45;
        const dx = tx - state.x;
        const dy = ty - state.y;
        const dist = Math.hypot(dx, dy);
        const maxSp = TUNE.dragSpeed * state.scale;
        const desSp = Math.min(maxSp, dist * 9.5);
        const desVx = dist > 1 ? (dx / dist) * desSp : 0;
        const desVy = dist > 1 ? (dy / dist) * desSp : 0;
        const alpha = 1 - Math.exp(-dt / 0.055);
        state.vx += (desVx - state.vx) * alpha;
        state.vy += (desVy - state.vy) * alpha;
        state.x += state.vx * dt;
        state.y += state.vy * dt;
        if (Math.hypot(state.vx, state.vy) > 18) {
          state.targetYaw = Math.atan2(state.vx, state.vy);
        }
      } else if (canFollow) {
        const subSteps = Math.max(1, Math.ceil(dt / 0.008));
        const sdt = dt / subSteps;
        const maxSp = TUNE.maxRunSpeed * state.scale;

        for (let s = 0; s < subSteps; s++) {
          const dx = state.cx - state.x;
          const dy = state.cy - state.y;
          const dist = Math.hypot(dx, dy) || 1e-6;

          let desVx = 0;
          let desVy = 0;
          let tau = TUNE.brakeTau;

          if (dist > reach) {
            // Smooth capped pursuit: slow creep when close, steady cute run (~430 px/s) when far!
            const excess = dist - reach;
            const desSp = Math.min(maxSp, excess * TUNE.arriveGain);
            desVx = (dx / dist) * desSp;
            desVy = (dy / dist) * desSp;
            tau = TUNE.accelTau;
          } else if (dist < reach * 0.42 && curSpeed < 180) {
            // Gentle step-back only if cursor pushes right into her center
            const backSp = Math.min(TUNE.back * state.scale, (reach * 0.42 - dist) * 5.0);
            const nx = dist > 1 ? dx / dist : Math.sin(state.yaw);
            const ny = dist > 1 ? dy / dist : Math.cos(state.yaw);
            desVx = -nx * backSp;
            desVy = -ny * backSp;
            tau = TUNE.backLag;
          }

          const alpha = 1 - Math.exp(-sdt / tau);
          state.vx += (desVx - state.vx) * alpha;
          state.vy += (desVy - state.vy) * alpha;
          state.x += state.vx * sdt;
          state.y += state.vy * sdt;

          // Smooth targetYaw with direction deadzone (faces travel direction while moving, faces front when still!)
          const velMag = Math.hypot(state.vx, state.vy);
          const dirDeadzone = reach * lerp(0.58, 0.28, smoothstep(120, 380, curSpeed));
          if (state.stillTime > TUNE.faceAfter && state.gait === 'idle' && state.action === 'idle') {
            state.targetYaw = 0;
          } else if (velMag > 22) {
            state.targetYaw = Math.atan2(state.vx, state.vy);
          } else if (dist > dirDeadzone && curSpeed > 55) {
            state.targetYaw = Math.atan2(dx, dy);
          }

          // Critically damped angular spring + 180° flip commitment (silky turning, zero jitter!)
          let diff = wrapAngle(state.targetYaw - state.yaw);
          if (Math.abs(diff) > 2.55 && !state.turnDir) {
            state.turnDir = Math.sin(state.yaw) > 0 ? -1 : 1;
          }
          if (Math.abs(diff) > 2.35 && state.turnDir && Math.sign(diff) !== state.turnDir) {
            diff += TAU * state.turnDir;
          } else if (Math.abs(diff) <= 0.6) {
            state.turnDir = 0;
          }
          const k = TUNE.turn;
          const acc = k * k * diff - 2 * k * state.yawVel;
          state.yawVel = clamp(state.yawVel + acc * sdt, -TUNE.turnMax, TUNE.turnMax);
          state.yaw = wrapAngle(state.yaw + state.yawVel * sdt);
        }
      } else {
        // Resting / dizzy / wake: smoothly brake to 0 and gently face front
        const brake = Math.exp(-dt / 0.06);
        state.vx *= brake;
        state.vy *= brake;
        state.yawVel *= brake;
        if (isResting) {
          const diff = wrapAngle(0 - state.yaw);
          state.yaw = wrapAngle(state.yaw + diff * (1 - Math.exp(-dt / 0.24)));
        }
      }

      // Compute smoothed ground speed & secondary spring inertia (head/hair follow-through!)
      const instSpeed = Math.hypot(state.vx, state.vy);
      state.smoothSpeed += (instSpeed - state.smoothSpeed) * (1 - Math.exp(-dt / 0.06));

      const lagAlpha = 1 - Math.exp(-dt / 0.14);
      state.lagVx += (state.vx - state.lagVx) * lagAlpha;
      state.lagVy += (state.vy - state.lagVy) * lagAlpha;
      const accelX = state.vx - state.lagVx;
      const accelY = state.vy - state.lagVy;
      const sinY = Math.sin(state.yaw);
      const cosY = Math.cos(state.yaw);
      const fwdAccel = accelX * sinY + accelY * cosY;
      const sideAccel = accelX * cosY - accelY * sinY;
      state.inertia.leanPitch = clamp(fwdAccel * 0.00055, -0.18, 0.20);
      state.inertia.leanRoll = clamp(-sideAccel * 0.00045 - state.yawVel * 0.018, -0.16, 0.16);
      state.inertia.hairTrailZ = clamp(-state.smoothSpeed * 0.00085, -0.40, 0.12);
      state.inertia.hairSplay = clamp(Math.abs(state.yawVel) * 0.018 + state.smoothSpeed * 0.0003, 0, 0.20);

      // 5. Velocity-based Gait Hysteresis (zero walk/idle flicker!)
      if (state.action === 'idle') {
        const sp = state.smoothSpeed;
        state.stopHold = sp < TUNE.walkOff ? state.stopHold + dt : 0;

        if (state.gait === 'run') {
          if (sp < TUNE.runOff) {
            state.gait = sp < TUNE.walkOn ? 'idle' : 'walk';
          }
        } else if (sp > TUNE.runOn) {
          state.runHold += dt;
          if (state.runHold > 0.08) state.gait = 'run';
        } else if (state.gait === 'walk') {
          state.runHold = 0;
          if (state.stopHold > TUNE.stopDelay) state.gait = 'idle';
        } else {
          state.runHold = 0;
          if (sp > TUNE.walkOn) state.gait = 'walk';
        }
        if (sp <= TUNE.runOn) state.runHold = 0;

        if (state.gait === 'idle') {
          if (state.stillTime > TUNE.sleepAfter) {
            state.action = 'sleep';
            state.actionTime = 0;
          } else if (state.stillTime > TUNE.fidgetAfter) {
            state.action = 'fidget';
            state.actionTime = 0;
            if (!state.fidgetSpoke) {
              state.fidgetSpoke = true;
              voice('fidget', { cooldownMs: 1400 });
            }
          } else if (state.stillTime > TUNE.sitAfter) {
            state.action = 'sit';
            state.actionTime = 0;
          }
        }
      } else if (state.action === 'sit' && state.stillTime > TUNE.fidgetAfter) {
        state.action = 'fidget';
        state.actionTime = 0;
        if (!state.fidgetSpoke) {
          state.fidgetSpoke = true;
          voice('fidget', { cooldownMs: 1400 });
        }
      } else if (state.action === 'fidget' && state.stillTime > TUNE.sleepAfter) {
        state.action = 'sleep';
        state.actionTime = 0;
      } else {
        state.gait = 'idle';
      }

      // 6. Smooth cursor gaze tracking
      const lookW = (state.action === 'idle' || state.action === 'sit') ? 1 : 0;
      const gdx = state.cx - state.x;
      const gdy = state.cy - state.y;
      const gDist = Math.hypot(gdx, gdy);
      let targetHeadYaw = 0, targetEyeX = 0, targetEyeY = 0;
      if (lookW > 0 && gDist > 6) {
        const rel = wrapAngle(Math.atan2(gdx, gdy) - state.yaw);
        targetHeadYaw = clamp(rel, -0.58, 0.58) * (Math.abs(rel) > 2.5 ? 0.30 : 0.65) * lookW;
        targetEyeX = clamp(gdx / (reach * 1.4), -1, 1) * lookW;
        targetEyeY = clamp((gdy - 24 * state.scale) / (reach * 1.8), -0.8, 0.8) * lookW;
      }
      const lf = 1 - Math.exp(-dt / 0.08);
      state.look.headYaw += (targetHeadYaw - state.look.headYaw) * lf;
      state.look.headRoll = -state.look.headYaw * 0.12;
      state.look.eyeX += (targetEyeX - state.look.eyeX) * lf;
      state.look.eyeY += (targetEyeY - state.look.eyeY) * lf;

      // 7. Determine active clip & trigger smooth 3D skeleton cross-fade whenever clip changes!
      const E = global.MikuTetoEngine;
      const clipId = state.action === 'idle' ? state.gait : state.action;
      if (clipId !== state.lastClipId) {
        startBlend(state.lastClipId, state.lastU, clipId);
        state.lastClipId = clipId;
      }
      if (state.blendFromClip) {
        state.blendElapsed += dt;
        if (state.blendElapsed >= state.blendDur) {
          state.blendFromClip = null;
        }
      }

      const clip = (E && E.CLIPS.find((c) => c.id === clipId)) || { duration: 1.0, loop: true };
      let u = 0;
      if (clipId === 'walk' || clipId === 'run') {
        const stride = (clipId === 'run' ? TUNE.runStride : TUNE.walkStride) * state.scale;
        const maxRate = clipId === 'run' ? TUNE.maxRunRate : TUNE.maxWalkRate;
        const rate = clamp(state.smoothSpeed / stride, TUNE.minWalkRate, maxRate);
        state.gaitPhase = (state.gaitPhase + rate * dt) % 1;
        u = state.gaitPhase;
      } else if (clipId === 'scroll') {
        state.actionTime += dt * Math.max(1.1, state.scrollRate);
        u = (state.actionTime / clip.duration) % 1;
      } else {
        state.actionTime += dt;
        u = clip.loop
          ? (state.actionTime / clip.duration) % 1
          : clamp(state.actionTime / clip.duration, 0, 0.999);
      }
      state.lastU = u;

      const blend = state.blendFromClip
        ? { fromClipId: state.blendFromClip, fromU: state.blendFromU, alpha: clamp(state.blendElapsed / state.blendDur, 0, 1) }
        : null;

      return {
        x: state.x,
        y: state.y,
        yaw: state.yaw,
        clipId,
        u,
        look: state.look,
        blend,
        inertia: state.inertia,
      };
    }

    return {
      pointerMove,
      mouseEvent,
      triggerAction,
      setScale,
      update,
      state,
    };
  }

  global.PetController = { create: createPetController, TUNE };
})(typeof window !== 'undefined' ? window : globalThis);
