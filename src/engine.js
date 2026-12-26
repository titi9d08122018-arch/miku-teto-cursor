/**
 * Pipsqueak Miku & Pipsqueak Teto — 3D-Projected Skeletal Rig & Sticker Renderer
 * - Both Hatsune Miku and Kasane Teto use matching high-res painted Pipsqueak Live2D atlases
 *   (src/assets/pipsqueak-miku.png & src/assets/pipsqueak-teto.png).
 * - True 2.5D/3D opaque head rotation (clipped face wrap + perspective foreshortening, zero ghost fade).
 * - Ribbons always depth-locked cleanly onto hair roots so they never vanish when turning.
 * - Randomized authentic Miku & Teto voice pools + cozy fading iconic theme music while sleeping.
 */

(function (global) {
  'use strict';

  const PIPSQUEAK_PARTS = {
    twintail: { x: 4, y: 4, w: 173, h: 394 },
    hairBack: { x: 181, y: 4, w: 310, h: 285 },
    hairSideArch: { x: 495, y: 4, w: 280, h: 247 },
    headLine: { x: 4, y: 402, w: 254, h: 232 },
    headFill: { x: 262, y: 402, w: 248, h: 226 },
    bangs: { x: 514, y: 402, w: 322, h: 218 },
    hairTuft: { x: 840, y: 402, w: 102, h: 166 },
    bow: { x: 4, y: 638, w: 275, h: 137 }, // Teto atlas stores painted ahoge here!
    legR: { x: 283, y: 638, w: 62, h: 102 },
    legL: { x: 349, y: 638, w: 62, h: 101 },
    leek: { x: 415, y: 638, w: 57, h: 100 }, // Teto atlas stores painted baguette here!
    ribbonR: { x: 476, y: 638, w: 65, h: 92 },
    ribbonL: { x: 545, y: 638, w: 97, h: 83 },
    armL: { x: 646, y: 638, w: 92, h: 83 },
    armR: { x: 742, y: 638, w: 92, h: 83 },
    mic: { x: 838, y: 638, w: 53, h: 82 },
    blouse: { x: 4, y: 779, w: 128, h: 79 },
    noteCyan: { x: 136, y: 779, w: 92, h: 76 },
    notePink: { x: 232, y: 779, w: 92, h: 76 },
    noteBlue: { x: 328, y: 779, w: 72, h: 74 },
    noteGreen: { x: 404, y: 779, w: 72, h: 74 },
    notePurple: { x: 480, y: 779, w: 72, h: 74 },
    skirt: { x: 556, y: 779, w: 143, h: 70 },
    tie: { x: 703, y: 779, w: 41, h: 59 },
    eyeOpen: { x: 748, y: 779, w: 47, h: 47 },
    mouthOpen: { x: 799, y: 779, w: 46, h: 46 },
    mouthTongue: { x: 849, y: 779, w: 77, h: 36 },
    eyeWink: { x: 930, y: 779, w: 71, h: 34 },
    eyeSleep: { x: 4, y: 862, w: 65, h: 23 },
    browL: { x: 73, y: 862, w: 32, h: 20 },
    browR: { x: 109, y: 862, w: 32, h: 20 },
    eyeHappy: { x: 145, y: 862, w: 53, h: 18 },
    eyeLashTick: { x: 202, y: 862, w: 11, h: 17 },
    blush: { x: 217, y: 862, w: 22, h: 16 },
    mouthW: { x: 243, y: 862, w: 37, h: 11 },
  };

  const _atlases = {
    miku: { img: null, ready: false, src: './assets/pipsqueak-miku.png' },
    teto: { img: null, ready: false, src: './assets/pipsqueak-teto.png' },
  };
  const _onAtlasLoadCbs = [];

  function checkAllReady() {
    if (_atlases.miku.ready && _atlases.teto.ready) {
      while (_onAtlasLoadCbs.length) {
        const cb = _onAtlasLoadCbs.shift();
        try { cb(); } catch (_e) {}
      }
    }
  }

  function ensureAtlases(customMap) {
    if (typeof Image === 'undefined') return;
    for (const id of ['miku', 'teto']) {
      const slot = _atlases[id];
      const targetSrc = (customMap && customMap[id]) || slot.src;
      if (slot.img && slot.img.getAttribute('data-src') === targetSrc) continue;
      slot.ready = false;
      slot.src = targetSrc;
      const img = new Image();
      img.setAttribute('data-src', targetSrc);
      img.onload = () => {
        slot.ready = true;
        checkAllReady();
      };
      img.src = targetSrc;
      slot.img = img;
    }
  }

  function ensurePipsqueakAtlas(mikuSrc, tetoSrc) {
    const map = {};
    if (mikuSrc) map.miku = mikuSrc;
    if (tetoSrc) map.teto = tetoSrc;
    ensureAtlases(Object.keys(map).length ? map : null);
  }

  function onAssetsReady(cb) {
    ensureAtlases();
    if (_atlases.miku.ready && _atlases.teto.ready) cb();
    else _onAtlasLoadCbs.push(cb);
  }

  function drawAtlasPart(ctx, charId, name, cx, cy, w, h, opts) {
    const slot = _atlases[charId] || _atlases.miku;
    if (!slot || !slot.ready || !slot.img) return false;
    const p = PIPSQUEAK_PARTS[name];
    if (!p) return false;
    const rot = (opts && opts.rot) || 0;
    const sx = ((opts && opts.scaleX != null) ? opts.scaleX : 1) * ((opts && opts.flipX) ? -1 : 1);
    const sy = (opts && opts.scaleY != null) ? opts.scaleY : 1;
    const ax = (opts && opts.ax != null) ? opts.ax : 0.5;
    const ay = (opts && opts.ay != null) ? opts.ay : 0.5;
    ctx.save();
    ctx.translate(cx, cy);
    if (rot) ctx.rotate(rot);
    if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
    ctx.drawImage(slot.img, p.x, p.y, p.w, p.h, -w * ax, -h * ay, w, h);
    ctx.restore();
    return true;
  }

  const CHARACTERS = {
    miku: {
      id: 'miku',
      name: 'Pipsqueak Miku',
      shortName: 'Miku',
      accent: '#6BC9DB',
      accentDark: '#3B8A9C',
      hair: '#78CEDD',
      hairShadow: '#59AEC2',
      hairOutline: '#3E6579',
      ink: '#3E5063',
      eyeDark: '#174857',
      propType: 'leek',
      propLabel: 'Puerro',
      voiceNotes: [659.25, 783.99, 1046.5],
    },
    teto: {
      id: 'teto',
      name: 'Pipsqueak Teto',
      shortName: 'Teto',
      accent: '#DF4C6E',
      accentDark: '#991E3A',
      hair: '#DF4C6E',
      hairShadow: '#BA2F52',
      hairOutline: '#6E2339',
      ink: '#6E2339',
      eyeDark: '#6E1632',
      propType: 'baguette',
      propLabel: 'Baguette',
      voiceNotes: [587.33, 739.99, 880.0],
    },
  };

  const CLIPS = [
    { id: 'idle', name: 'Idle', frames: 32, stripFrames: 16, duration: 4.0, loop: true },
    { id: 'walk', name: 'Walk', frames: 16, stripFrames: 16, duration: 0.72, loop: true },
    { id: 'run', name: 'Run', frames: 12, stripFrames: 12, duration: 0.44, loop: true },
    { id: 'drag', name: 'Slide / Drag', frames: 16, stripFrames: 16, duration: 0.56, loop: true },
    { id: 'scroll', name: 'Scroll', frames: 16, stripFrames: 16, duration: 0.64, loop: false },
    { id: 'sit', name: 'Sit / Wait', frames: 32, stripFrames: 16, duration: 4.0, loop: true },
    { id: 'fidget', name: 'Daydream', frames: 32, stripFrames: 16, duration: 3.4, loop: true },
    { id: 'loading', name: 'Loading', frames: 32, stripFrames: 16, duration: 3.2, loop: true },
    { id: 'sleep', name: 'Sleep', frames: 32, stripFrames: 16, duration: 3.6, loop: true },
    { id: 'wake', name: 'Wake up', frames: 28, stripFrames: 16, duration: 1.4, loop: false },
    { id: 'leftClick', name: 'Left click', frames: 16, stripFrames: 16, duration: 0.42, loop: false },
    { id: 'rightClick', name: 'Right click', frames: 16, stripFrames: 16, duration: 0.42, loop: false },
    { id: 'bothHands', name: 'Cheer', frames: 20, stripFrames: 16, duration: 0.54, loop: false },
    { id: 'sing', name: 'Sing', frames: 28, stripFrames: 16, duration: 1.5, loop: true },
    { id: 'dance', name: 'Dance', frames: 24, stripFrames: 16, duration: 1.05, loop: true },
    { id: 'spin', name: 'Spin', frames: 32, stripFrames: 16, duration: 1.4, loop: false },
    { id: 'dizzy', name: 'Dizzy', frames: 32, stripFrames: 16, duration: 2.0, loop: true },
  ];

  const DIRECTIONS = [
    { id: 'nw', label: 'Arriba izquierda', arrow: '↖', yaw: -Math.PI * 0.75 },
    { id: 'n', label: 'Arriba', arrow: '↑', yaw: Math.PI },
    { id: 'ne', label: 'Arriba derecha', arrow: '↗', yaw: Math.PI * 0.75 },
    { id: 'w', label: 'Izquierda', arrow: '←', yaw: -Math.PI * 0.5 },
    { id: 'e', label: 'Derecha', arrow: '→', yaw: Math.PI * 0.5 },
    { id: 'sw', label: 'Abajo izquierda', arrow: '↙', yaw: -Math.PI * 0.25 },
    { id: 's', label: 'Abajo (frente)', arrow: '↓', yaw: 0 },
    { id: 'se', label: 'Abajo derecha', arrow: '↘', yaw: Math.PI * 0.25 },
  ];

  const BONE_CHAINS = [
    { color: '#F5B82E', joints: ['pelvis', 'chest', 'neck', 'head', 'headTop'] },
    { color: '#38D399', joints: ['head', 'faceFwd'] },
    { color: '#38D399', joints: ['head', 'clipL'] },
    { color: '#38D399', joints: ['head', 'clipR'] },
    { color: '#FF5D73', joints: ['chest', 'shoulderL', 'elbowL', 'handL'] },
    { color: '#38BDF8', joints: ['chest', 'shoulderR', 'elbowR', 'handR'] },
    { color: '#FF5D73', joints: ['pelvis', 'hipL', 'kneeL', 'footL'] },
    { color: '#38BDF8', joints: ['pelvis', 'hipR', 'kneeR', 'footR'] },
    { color: '#A855F7', joints: ['clipL', 'hairL1', 'hairL2', 'hairL3', 'hairL4'] },
    { color: '#EC4899', joints: ['clipR', 'hairR1', 'hairR2', 'hairR3', 'hairR4'] },
  ];

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function clamp(v, lo, hi) {
    return v < lo ? lo : v > hi ? hi : v;
  }

  function wrapAngle(a) {
    const TAU = Math.PI * 2;
    while (a > Math.PI) a -= TAU;
    while (a < -Math.PI) a += TAU;
    return a;
  }

  function easeOutBack(t) {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  }

  function rotX(p, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return { x: p.x, y: p.y * c - p.z * s, z: p.y * s + p.z * c };
  }

  function rotY(p, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return { x: p.x * c + p.z * s, y: p.y, z: -p.x * s + p.z * c };
  }

  function rotZ(p, a) {
    const c = Math.cos(a), s = Math.sin(a);
    return { x: p.x * c - p.y * s, y: p.x * s + p.y * c, z: p.z };
  }

  function add(a, b) {
    return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
  }

  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }

  // Smooth bell bump centered at `center` with half-width `halfW` (exact CatClips vA helper!)
  function bump(u, center, halfW) {
    const d = Math.abs(u - center) / halfW;
    if (d >= 1) return 0;
    const t = 1 - d * d;
    return t * t;
  }

  // CatClips OA duty-cycle footstep curve (grounded slide + crisp asymmetric arc lift!)
  function footStep(phaseFrac, duty) {
    const q = ((phaseFrac % 1) + 1) % 1;
    if (q < duty) {
      // Stance phase: smoothly pushes backward along ground
      const s = q / duty;
      return { pitch: lerp(1, -1, s), lift: 0 };
    }
    // Swing phase: cubic smooth forward swing + crisp lifted arc
    const i = (q - duty) / (1 - duty);
    const s = i * i * (3 - 2 * i);
    const lift = Math.pow(Math.sin(Math.PI * Math.pow(i, 0.85)), 1.25);
    return { pitch: lerp(-1, 1, s), lift };
  }

  function computePose(clipId, u, charId, look, inertia) {
    const TAU = Math.PI * 2;
    const phase = u * TAU;
    const isTeto = charId === 'teto';

    let rootX = 0;
    let rootY = 0;
    let rootZ = 0;
    let squash = 1; // CatClips Disney squash & stretch anchored at ground!
    let torsoPitch = 0;
    let torsoRoll = 0;
    let torsoYaw = 0;
    let extraYaw = 0;

    let headPitch = 0;
    let headRoll = 0;
    let headYaw = 0;
    let headLagY = 0;

    let armLPitch = 0.08, armLSpread = 0.42, armLBend = 0.22;
    let armRPitch = 0.08, armRSpread = 0.42, armRBend = 0.22;

    let legLPitch = 0, legLBend = 0.05, legLSpread = 0.08;
    let legRPitch = 0, legRBend = 0.05, legRSpread = 0.08;

    let hairBounce = 0;
    let hairTrailZ = 0;
    let hairSplay = 0;
    let hairWavePhase = phase;
    let hairWaveAmp = 0.07;

    let expression = 'happy';
    let showProp = null; // null, 'left', 'right', 'mic'
    let propAngle = 0;
    let fx = null;

    switch (clipId) {
      case 'idle': {
        // Modeled directly on CatClips wV(): soft 2x breath, head lags by -0.08, subtle curious tilt bump!
        const breath = 0.5 - 0.5 * Math.cos(phase * 2);
        const breathLag = 0.5 - 0.5 * Math.cos(phase * 2 - 0.5);
        const tiltBump = bump(u, 0.62, 0.20);
        rootX = Math.sin(phase) * 0.025;
        rootY = breath * 0.026;
        headLagY = (breathLag - breath) * 0.022;
        squash = 1 + breath * 0.022;
        torsoRoll = Math.sin(phase) * 0.04;
        headYaw = 0.10 * tiltBump;
        headRoll = 0.07 * tiltBump + Math.sin(phase - 0.3) * 0.05;
        headPitch = breath * 0.028;
        armLSpread = 0.40 + breath * 0.045;
        armRSpread = 0.40 + breath * 0.045;
        hairBounce = Math.sin(phase * 2 - 0.75) * 0.05;
        hairWaveAmp = 0.075;
        if (bump(u, 0.30, 0.035) > 0.45 || bump(u, 0.84, 0.032) > 0.45) expression = 'blink';
        break;
      }

      case 'walk': {
        // Modeled on CatClips Eq(): duty=0.62 grounded footsteps, phase-lagged head bounce & counter-roll!
        const stL = footStep(u, 0.62);
        const stR = footStep(u + 0.5, 0.62);
        const bounce = Math.cos(phase * 2 - 0.62);
        const bounceLag = Math.cos(phase * 2 - 1.25);
        const sway = Math.cos(phase - 0.31);
        rootX = sway * 0.04;
        rootY = 0.045 + bounce * 0.052;
        headLagY = bounceLag * 0.026;
        squash = 1 + bounce * 0.042;
        torsoPitch = 0.11 + bounce * 0.025;
        torsoRoll = sway * 0.095;
        torsoYaw = -sway * 0.12;
        headRoll = -Math.cos(phase - 0.6) * 0.055;
        legLPitch = stL.pitch * 0.62;
        legRPitch = stR.pitch * 0.62;
        legLBend = stL.lift * 0.58;
        legRBend = stR.lift * 0.58;
        armLPitch = -stL.pitch * 0.54;
        armRPitch = -stR.pitch * 0.54;
        armLBend = 0.32 + stR.lift * 0.12;
        armRBend = 0.32 + stL.lift * 0.12;
        hairTrailZ = -0.22;
        hairBounce = Math.cos(phase * 2 - 1.05) * 0.11;
        hairWaveAmp = 0.14;
        break;
      }

      case 'run': {
        // Modeled on CatClips DA(): duty=0.28 bouncy spring stride, elastic squash/stretch & airy lift!
        const stL = footStep(u, 0.28);
        const stR = footStep(u + 0.5, 0.28);
        const air = 0.5 + 0.5 * Math.cos(phase * 2 - 0.74);
        const stride = Math.cos(phase - 0.36);
        rootY = 0.04 + air * 0.15;
        headLagY = Math.cos(phase * 2 - 1.35) * 0.032;
        squash = 1 + (air - 0.5) * 0.13;
        torsoPitch = 0.28 - stride * 0.05;
        torsoRoll = Math.sin(phase) * 0.085;
        torsoYaw = -Math.sin(phase) * 0.16;
        headPitch = -0.15 + Math.cos(phase - 0.42) * 0.06;
        legLPitch = stL.pitch * 0.92;
        legRPitch = stR.pitch * 0.92;
        legLBend = 0.24 + stL.lift * 0.85;
        legRBend = 0.24 + stR.lift * 0.85;
        armLPitch = -stL.pitch * 0.82 - 0.12;
        armRPitch = -stR.pitch * 0.82 - 0.12;
        armLBend = 0.80;
        armRBend = 0.80;
        armLSpread = 0.54;
        armRSpread = 0.54;
        hairTrailZ = -0.56;
        hairSplay = 0.18;
        hairBounce = Math.cos(phase * 2 - 1.1) * 0.16;
        hairWaveAmp = 0.20;
        expression = 'smile';
        fx = 'wind';
        break;
      }

      case 'drag': {
        const flutter = Math.sin(phase * 2);
        const sway = Math.sin(phase);
        rootY = 0.18 + flutter * 0.045;
        squash = 1 + flutter * 0.045;
        torsoPitch = 0.34;
        torsoRoll = sway * 0.14;
        headPitch = -0.12;
        headRoll = -sway * 0.11;
        armLPitch = 1.2 + flutter * 0.11;
        armRPitch = 1.2 - flutter * 0.11;
        armLSpread = 0.58;
        armRSpread = 0.58;
        armLBend = 0.42;
        armRBend = 0.42;
        legLPitch = -0.56 + flutter * 0.26;
        legRPitch = -0.56 - flutter * 0.26;
        legLBend = 0.52;
        legRBend = 0.52;
        legLSpread = 0.16;
        legRSpread = 0.16;
        hairTrailZ = -0.70;
        hairSplay = 0.30;
        hairBounce = 0.16 + flutter * 0.09;
        hairWaveAmp = 0.24;
        showProp = 'right';
        propAngle = 0.32 + flutter * 0.22;
        expression = 'surprised';
        fx = 'wind';
        break;
      }

      case 'scroll': {
        const hop = Math.sin(u * Math.PI);
        extraYaw = Math.sin(u * Math.PI) * 0.85;
        rootY = hop * 0.22;
        squash = 1 + (hop - 0.3) * 0.12;
        torsoRoll = Math.sin(phase) * 0.16;
        headRoll = -Math.sin(phase) * 0.13;
        armLSpread = 0.45 + hop * 0.8;
        armRSpread = 0.45 + hop * 0.8;
        armLPitch = 0.32 + Math.sin(phase) * 0.48;
        armRPitch = 0.32 - Math.sin(phase) * 0.48;
        legLPitch = hop * 0.38;
        legRPitch = -hop * 0.18;
        legLBend = hop * 0.62;
        legRBend = hop * 0.62;
        hairBounce = hop * 0.24;
        hairSplay = 0.2 + hop * 0.32;
        expression = 'smile';
        fx = 'sparkles';
        break;
      }

      case 'sit': {
        // Modeled on CatClips dA(): slow cozy breathing + head-lagged bob + cute blink!
        const breath = 0.5 - 0.5 * Math.cos(phase * 2);
        const breathLag = 0.5 - 0.5 * Math.cos(phase * 2 - 0.5);
        rootY = -0.26 + breath * 0.018;
        headLagY = (breathLag - breath) * 0.018;
        squash = 0.98 + breath * 0.025;
        torsoPitch = -0.05;
        headRoll = Math.sin(phase) * 0.065;
        legLPitch = 1.44 + Math.sin(phase) * 0.11;
        legRPitch = 1.44 - Math.sin(phase) * 0.11;
        legLBend = 0.18;
        legRBend = 0.18;
        legLSpread = 0.24;
        legRSpread = 0.24;
        armLPitch = 0.32;
        armRPitch = 0.32;
        armLSpread = 0.50;
        armRSpread = 0.50;
        armLBend = 0.22;
        armRBend = 0.22;
        hairTrailZ = -0.10;
        hairSplay = 0.14;
        hairWaveAmp = 0.04;
        if (isTeto) {
          expression = 'smile';
          fx = 'dream';
        } else {
          expression = bump(u, 0.40, 0.038) > 0.45 ? 'blink' : 'happy';
          fx = u > 0.35 && u < 0.85 ? 'dream' : null;
        }
        break;
      }

      case 'fidget': {
        const wave = Math.sin(phase);
        const beat = Math.sin(phase * 2);
        rootY = -0.24 + Math.max(0, beat) * 0.04;
        squash = 0.99 + Math.max(0, beat) * 0.04;
        torsoRoll = wave * 0.13;
        headRoll = -wave * 0.15;
        headYaw = Math.sin(phase) * 0.22;
        legLPitch = 1.42 + Math.sin(phase * 2) * 0.2;
        legRPitch = 1.42 - Math.sin(phase * 2) * 0.2;
        legLBend = 0.22;
        legRBend = 0.22;
        legLSpread = 0.22;
        legRSpread = 0.22;
        armLPitch = 0.7 + wave * 0.42;
        armRPitch = 0.7 - wave * 0.42;
        armLSpread = 0.54 + Math.abs(wave) * 0.22;
        armRSpread = 0.54 + Math.abs(wave) * 0.22;
        armLBend = 0.48;
        armRBend = 0.48;
        hairBounce = beat * 0.085;
        hairSplay = 0.16;
        showProp = isTeto ? 'right' : 'left';
        propAngle = wave * 0.55;
        expression = isTeto ? (u < 0.55 ? 'smile' : 'winkL') : (u < 0.5 ? 'smile' : 'sing');
        fx = isTeto ? 'dream' : 'notes';
        break;
      }

      case 'loading': {
        const sway = Math.sin(phase);
        rootY = Math.abs(Math.sin(phase)) * 0.05;
        headRoll = sway * 0.14;
        headPitch = -0.12;
        armLPitch = 0.5 + sway * 0.25;
        armRPitch = 0.5 - sway * 0.25;
        armLSpread = 0.46;
        armRSpread = 0.46;
        armLBend = 0.68;
        armRBend = 0.68;
        hairWaveAmp = 0.12;
        fx = 'loading';
        expression = 'smile';
        break;
      }

      case 'sleep': {
        // Modeled on CatClips Wq(): soft cozy 1.035 breathing squash + gentle head lag!
        const breath = 0.5 - 0.5 * Math.cos(phase);
        const breathLag = 0.5 - 0.5 * Math.cos(phase - 0.5);
        rootY = -0.30 + breath * 0.022;
        headLagY = (breathLag - breath) * 0.015;
        squash = 0.97 + breath * 0.04;
        torsoPitch = 0.20 + breath * 0.035;
        headPitch = 0.26 + breath * 0.05;
        headRoll = 0.14;
        legLPitch = 1.40;
        legRPitch = 1.40;
        legLBend = 0.40;
        legRBend = 0.40;
        legLSpread = 0.22;
        legRSpread = 0.22;
        armLPitch = 0.65;
        armRPitch = 0.65;
        armLSpread = 0.1;
        armRSpread = 0.1;
        armLBend = 0.72;
        armRBend = 0.72;
        hairTrailZ = 0.05;
        hairSplay = 0.18;
        hairWaveAmp = 0.025;
        expression = 'sleep';
        fx = 'zzz';
        break;
      }

      case 'wake': {
        // Modeled on CatClips VV(): elastic spring rise + joyful stretch + adorable wake-up head shake!
        const pop = u < 0.42 ? u / 0.42 : 1;
        const spring = easeOutBack(pop);
        const stretch = bump(u, 0.52, 0.22);
        const shakeEnv = bump(u, 0.82, 0.14);
        const shake = Math.sin(u * TAU * 7) * shakeEnv;
        rootY = lerp(-0.30, 0, spring) + stretch * 0.14;
        squash = 1 + stretch * 0.10 - (1 - pop) * 0.06;
        torsoPitch = lerp(0.22, -0.05, spring);
        headPitch = lerp(0.25, -0.06, spring);
        headRoll = shake * 0.22;
        headYaw = shake * 0.18;
        legLPitch = lerp(1.36, 0, spring);
        legRPitch = lerp(1.36, 0, spring);
        armLSpread = 0.38 + stretch * 0.95;
        armRSpread = 0.38 + stretch * 0.95;
        armLPitch = stretch * 0.78;
        armRPitch = stretch * 0.78;
        hairBounce = stretch * 0.26;
        hairSplay = stretch * 0.26 + Math.abs(shake) * 0.18;
        expression = u < 0.32 ? 'surprised' : (shakeEnv > 0.3 ? 'smile' : 'happy');
        fx = 'sparkles';
        break;
      }

      case 'leftClick': {
        // CatClips fA(): anticipation wind-up (0..0.24) -> whip strike (0.40) -> elastic settle!
        const windup = bump(u, 0.14, 0.14);
        const strike = bump(u, 0.42, 0.28);
        rootY = -windup * 0.04 + strike * 0.15;
        squash = 1 - windup * 0.08 + strike * 0.11;
        torsoYaw = -windup * 0.18 + strike * 0.34;
        torsoPitch = -windup * 0.08 + strike * 0.16;
        headRoll = windup * 0.12 - strike * 0.16;
        armLPitch = 0.20 - windup * 0.35 + strike * 1.65;
        armLSpread = 0.42 + windup * 0.35 + strike * 0.42;
        armLBend = 0.25 + windup * 0.4 - strike * 0.18;
        armRPitch = -strike * 0.32;
        armRSpread = 0.50;
        hairBounce = -windup * 0.08 + strike * 0.24;
        hairSplay = strike * 0.20;
        hairTrailZ = -strike * 0.24;
        showProp = 'left';
        propAngle = -0.95 * windup + 1.15 * strike;
        expression = 'winkR';
        fx = 'sparkles';
        break;
      }

      case 'rightClick': {
        // Mirror CatClips anticipation -> snappy strike -> elastic settle!
        const windup = bump(u, 0.14, 0.14);
        const strike = bump(u, 0.42, 0.28);
        rootY = -windup * 0.04 + strike * 0.15;
        squash = 1 - windup * 0.08 + strike * 0.11;
        torsoYaw = windup * 0.18 - strike * 0.34;
        torsoPitch = -windup * 0.08 + strike * 0.16;
        headRoll = -windup * 0.12 + strike * 0.16;
        armRPitch = 0.20 - windup * 0.35 + strike * 1.65;
        armRSpread = 0.42 + windup * 0.35 + strike * 0.42;
        armRBend = 0.25 + windup * 0.4 - strike * 0.18;
        armLPitch = -strike * 0.32;
        armLSpread = 0.50;
        hairBounce = -windup * 0.08 + strike * 0.24;
        hairSplay = strike * 0.20;
        hairTrailZ = -strike * 0.24;
        showProp = isTeto ? 'right' : 'mic';
        propAngle = -0.85 * windup + 1.10 * strike;
        expression = 'winkL';
        fx = 'notes';
        break;
      }

      case 'bothHands': {
        const windup = bump(u, 0.12, 0.12);
        const jump = bump(u, 0.48, 0.36);
        rootY = -windup * 0.05 + jump * 0.34;
        squash = 1 - windup * 0.10 + jump * 0.14;
        torsoPitch = -jump * 0.08;
        armLSpread = 0.42 + jump * 1.25;
        armRSpread = 0.42 + jump * 1.25;
        armLPitch = jump * 0.6;
        armRPitch = jump * 0.6;
        armLBend = 0.25;
        armRBend = 0.25;
        legLPitch = -jump * 0.25;
        legRPitch = -jump * 0.25;
        legLBend = jump * 0.72;
        legRBend = jump * 0.72;
        legLSpread = 0.15 + jump * 0.2;
        legRSpread = 0.15 + jump * 0.2;
        hairBounce = -jump * 0.18;
        hairSplay = jump * 0.38;
        showProp = 'right';
        propAngle = jump * 0.65;
        expression = 'smile';
        fx = 'sparkles';
        break;
      }

      case 'sing': {
        const beat = Math.sin(phase * 2);
        const sway = Math.sin(phase);
        rootY = Math.abs(beat) * 0.10;
        squash = 1 + Math.abs(beat) * 0.06;
        torsoRoll = sway * 0.14;
        headRoll = -sway * 0.15;
        headPitch = -0.06 + beat * 0.06;
        armRPitch = 1.1 + beat * 0.12;
        armRSpread = 0.22;
        armRBend = 1.0;
        armLPitch = 0.75 + Math.sin(phase + 0.6) * 0.4;
        armLSpread = 0.78 + sway * 0.22;
        armLBend = 0.3;
        legLPitch = sway * 0.14;
        legRPitch = -sway * 0.14;
        hairBounce = beat * 0.15;
        hairWaveAmp = 0.16;
        showProp = 'mic';
        propAngle = 0.15 + beat * 0.14;
        expression = 'sing';
        fx = 'notes';
        break;
      }

      case 'dance': {
        const beat = Math.sin(phase * 2);
        const sway = Math.sin(phase);
        rootY = Math.abs(beat) * 0.15;
        squash = 1 + (Math.abs(beat) - 0.3) * 0.09;
        torsoRoll = sway * 0.17;
        torsoYaw = sway * 0.2;
        headRoll = -sway * 0.15;
        armLPitch = 0.8 + Math.sin(phase * 2) * 0.48;
        armRPitch = 0.8 - Math.sin(phase * 2) * 0.48;
        armLSpread = 0.85 + sway * 0.24;
        armRSpread = 0.85 - sway * 0.24;
        armLBend = 0.42;
        armRBend = 0.42;
        legLPitch = Math.max(0, sway) * 0.48;
        legRPitch = Math.max(0, -sway) * 0.48;
        legLBend = Math.max(0, sway) * 0.62;
        legRBend = Math.max(0, -sway) * 0.62;
        hairBounce = Math.cos(phase * 2) * 0.17;
        hairSplay = 0.22 + Math.abs(sway) * 0.16;
        hairWaveAmp = 0.2;
        showProp = 'left';
        propAngle = phase * 2;
        expression = isTeto ? 'winkL' : 'smile';
        fx = 'notes';
        break;
      }

      case 'spin': {
        const lift = Math.sin(u * Math.PI);
        extraYaw = u * TAU;
        rootY = lift * 0.22;
        squash = 1 + (lift - 0.25) * 0.10;
        armLSpread = 0.42 + lift * 1.05;
        armRSpread = 0.42 + lift * 1.05;
        armLPitch = lift * 0.3;
        armRPitch = lift * 0.3;
        legLSpread = 0.08 + lift * 0.18;
        legRSpread = 0.08 + lift * 0.18;
        hairSplay = 0.18 + lift * 0.6;
        hairTrailZ = -lift * 0.26;
        hairBounce = lift * 0.22;
        expression = 'smile';
        fx = 'sparkles';
        break;
      }

      case 'dizzy': {
        const wobble = Math.sin(phase);
        const wobble2 = Math.cos(phase);
        rootY = Math.abs(Math.sin(phase * 2)) * 0.05;
        squash = 1 + Math.sin(phase * 2) * 0.05;
        torsoRoll = wobble * 0.24;
        torsoPitch = wobble2 * 0.12;
        headRoll = wobble * 0.2;
        headYaw = wobble2 * 0.22;
        armLSpread = 0.78 + wobble * 0.28;
        armRSpread = 0.78 - wobble * 0.28;
        armLPitch = 0.3 + wobble2 * 0.38;
        armRPitch = 0.3 - wobble2 * 0.38;
        legLSpread = 0.22;
        legRSpread = 0.22;
        hairSplay = 0.28;
        hairWaveAmp = 0.2;
        expression = 'dizzy';
        fx = 'dizzy';
        break;
      }
    }

    const lookYaw = (look && look.headYaw) || 0;
    const lookRoll = (look && look.headRoll) || 0;
    const eyeLookX = (look && look.eyeX) || 0;
    const eyeLookY = (look && look.eyeY) || 0;
    headYaw += lookYaw;
    headRoll += lookRoll;

    if (inertia) {
      torsoPitch += clamp(inertia.leanPitch || 0, -0.22, 0.22);
      torsoRoll += clamp(inertia.leanRoll || 0, -0.18, 0.18);
      headRoll -= clamp((inertia.leanRoll || 0) * 0.5, -0.12, 0.12);
      hairTrailZ += clamp(inertia.hairTrailZ || 0, -0.45, 0.25);
      hairSplay += clamp(inertia.hairSplay || 0, 0, 0.22);
    }

    const pelvisBase = { x: rootX, y: 0.56 + rootY, z: rootZ };

    function torsoTransform(v) {
      let p = rotX(v, torsoPitch);
      p = rotZ(p, torsoRoll);
      p = rotY(p, torsoYaw);
      return add(pelvisBase, p);
    }

    const pelvis = pelvisBase;
    const chest = torsoTransform({ x: 0, y: 0.35, z: 0 });
    const neck = torsoTransform({ x: 0, y: 0.43, z: 0 });

    function headTransform(v) {
      let p = rotX(v, headPitch);
      p = rotZ(p, headRoll);
      p = rotY(p, headYaw);
      p = rotX(p, torsoPitch * 0.55);
      p = rotZ(p, torsoRoll * 0.55);
      p = rotY(p, torsoYaw * 0.55);
      return add(neck, { x: p.x, y: p.y + headLagY, z: p.z });
    }

    const head = headTransform({ x: 0, y: 0.47, z: 0.03 });
    const headTop = headTransform({ x: 0, y: 1.0, z: 0 });
    const faceFwd = headTransform({ x: 0, y: 0.43, z: 0.58 });

    // Positioned cleanly on the crown edge so hair ties & twin-tails/drills stay crisp in all directions!
    const clipL = headTransform({ x: -0.52, y: 0.77, z: -0.02 });
    const clipR = headTransform({ x: 0.52, y: 0.77, z: -0.02 });

    function buildArm(side, pitch, spread, bend) {
      const shoulder = torsoTransform({ x: side * 0.22, y: 0.33, z: 0 });
      let upper = { x: 0, y: -0.21, z: 0 };
      upper = rotZ(upper, side * spread);
      upper = rotX(upper, -pitch);
      upper = rotY(upper, torsoYaw);
      const elbow = add(shoulder, upper);

      let lower = { x: 0, y: -0.21, z: 0 };
      lower = rotZ(lower, side * (spread * 0.65));
      lower = rotX(lower, -(pitch + bend));
      lower = rotY(lower, torsoYaw);
      const hand = add(elbow, lower);
      return { shoulder, elbow, hand };
    }

    const armL = buildArm(-1, armLPitch, armLSpread, armLBend);
    const armR = buildArm(1, armRPitch, armRSpread, armRBend);

    function buildLeg(side, pitch, bend, spread) {
      const hip = torsoTransform({ x: side * 0.13, y: -0.02, z: 0 });
      let thigh = { x: 0, y: -0.26, z: 0 };
      thigh = rotZ(thigh, side * spread);
      thigh = rotX(thigh, -pitch);
      thigh = rotY(thigh, torsoYaw * 0.4);
      const knee = add(hip, thigh);

      let shin = { x: 0, y: -0.28, z: 0 };
      shin = rotZ(shin, side * (spread * 0.4));
      shin = rotX(shin, -(pitch - bend));
      shin = rotY(shin, torsoYaw * 0.4);
      const foot = add(knee, shin);
      return { hip, knee, foot };
    }

    const legL = buildLeg(-1, legLPitch, legLBend, legLSpread);
    const legR = buildLeg(1, legRPitch, legRBend, legRSpread);

    function buildHairChain(side, anchor) {
      const pts = [anchor];
      const segCount = 4;
      const segLen = isTeto ? 0.24 : 0.32;
      let cur = anchor;

      for (let i = 1; i <= segCount; i++) {
        const frac = i / segCount;
        const lagPhase = hairWavePhase - i * 0.7;
        const waveX = Math.sin(lagPhase) * hairWaveAmp * frac * 1.35;
        const waveZ = Math.cos(lagPhase) * hairWaveAmp * frac * 0.85;

        const outBase = isTeto
          ? (i === 1 ? 0.22 : 0.06)
          : (i === 1 ? 0.24 : 0.08 - frac * 0.02);
        const splayX = side * (outBase + hairSplay * frac * 0.42) + waveX;
        const dropY = -(segLen * 0.90) + hairBounce * frac * 0.28;
        const trailZ = -0.08 * frac + hairTrailZ * (0.28 + frac * 0.45) + waveZ;

        const next = {
          x: cur.x + splayX,
          y: Math.max(0.06, cur.y + dropY),
          z: cur.z + trailZ,
        };
        pts.push(next);
        cur = next;
      }
      return pts;
    }

    const hairL = buildHairChain(-1, clipL);
    const hairR = buildHairChain(1, clipR);

    const joints = {
      pelvis,
      chest,
      neck,
      head,
      headTop,
      faceFwd,
      clipL,
      clipR,
      shoulderL: armL.shoulder,
      elbowL: armL.elbow,
      handL: armL.hand,
      shoulderR: armR.shoulder,
      elbowR: armR.elbow,
      handR: armR.hand,
      hipL: legL.hip,
      kneeL: legL.knee,
      footL: legL.foot,
      hipR: legR.hip,
      kneeR: legR.knee,
      footR: legR.foot,
      hairL1: hairL[1],
      hairL2: hairL[2],
      hairL3: hairL[3],
      hairL4: hairL[4],
      hairR1: hairR[1],
      hairR2: hairR[2],
      hairR3: hairR[3],
      hairR4: hairR[4],
    };

    return {
      joints,
      extraYaw,
      headYaw: headYaw + torsoYaw * 0.55,
      squash,
      expression,
      showProp,
      propAngle,
      fx,
      u,
      torsoRoll,
      headRoll,
      eyeLookX,
      eyeLookY,
      clipId,
    };
  }

  function projectJoints(joints, yaw, cx, groundY, scale) {
    const pitch = 0.22;
    const out = {};
    for (const key in joints) {
      let p = rotY(joints[key], yaw);
      p = rotX(p, pitch);
      out[key] = {
        x: cx + p.x * scale,
        y: groundY - p.y * scale,
        z: p.z,
      };
    }
    return out;
  }

  let _charCanvas = null;
  let _charCtx = null;
  let _silCanvas = null;
  let _silCtx = null;

  function ensureScratch(w, h) {
    if (!_charCanvas) {
      _charCanvas = document.createElement('canvas');
      _charCtx = _charCanvas.getContext('2d');
      _silCanvas = document.createElement('canvas');
      _silCtx = _silCanvas.getContext('2d');
    }
    if (_charCanvas.width !== w || _charCanvas.height !== h) {
      _charCanvas.width = w;
      _charCanvas.height = h;
      _silCanvas.width = w;
      _silCanvas.height = h;
    }
  }

  // ===== SHARED PIPSQUEAK ATLAS RENDERERS (BOTH MIKU & TETO!) =====

  function drawPipsqueakTwintail(ctx, charId, pts, scale, side) {
    const a = pts[0];
    const tip = pts[4];
    const dx = tip.x - a.x;
    const dy = tip.y - a.y;
    const isTeto = charId === 'teto';
    const len = clamp(Math.hypot(dx, dy) * 1.02, scale * (isTeto ? 0.80 : 0.94), scale * (isTeto ? 1.12 : 1.28));
    const angle = Math.atan2(dy, dx) - Math.PI / 2;
    const w = len * (173 / 394) * (isTeto ? 1.32 : 1.18);
    drawAtlasPart(ctx, charId, 'twintail', a.x, a.y, w, len, {
      rot: angle,
      flipX: side > 0,
      ax: 0.54,
      ay: 0.08,
    });
  }

  function drawPipsqueakRibbon(ctx, charId, p, scale, side, headTurnAngle) {
    // Rotate & foreshorten ribbon subtly with head yaw so it always sits naturally on the hair root!
    const sideVis = Math.max(0.55, 0.55 + 0.45 * Math.abs(Math.cos(headTurnAngle)));
    if (side < 0) {
      drawAtlasPart(ctx, charId, 'ribbonL', p.x - scale * 0.02, p.y - scale * 0.03, scale * 0.34, scale * 0.29, {
        rot: -0.10,
        scaleX: sideVis,
      });
    } else {
      drawAtlasPart(ctx, charId, 'ribbonR', p.x + scale * 0.02, p.y - scale * 0.03, scale * 0.28, scale * 0.34, {
        rot: 0.10,
        scaleX: sideVis,
      });
    }
  }

  // Seamless 2.5D/3D head turn — ZERO bald spots AND ZERO overlapping dark hair seam!
  // - hairBack sits purely BEHIND the face sphere (never drawn on top of bangs!).
  // - Front peach face + facial features + bangs slide & foreshorten smoothly toward the facing cheek,
  //   naturally shrinking into the side edge as she turns past 90° so the solid hairBack sphere seamlessly takes over!
  function drawPipsqueakHead(ctx, charId, P, pose, scale, pal, headTurnAngle) {
    const head = P.head;
    const r = scale * 0.58;
    const tilt = clamp((P.headTop.x - P.neck.x) / (scale * 1.05), -0.45, 0.45);
    const turnSin = Math.sin(headTurnAngle); // -1 = looking left, +1 = looking right
    const front = Math.cos(headTurnAngle);   // +1 = front, 0 = profile, -1 = back
    const absSin = Math.abs(turnSin);

    ctx.save();
    ctx.translate(head.x, head.y);
    ctx.rotate(tilt);

    // Teto's iconic bouncy painted ahoge on top of her head!
    if (charId === 'teto') {
      const sway = Math.sin(pose.u * Math.PI * 2) * 0.08;
      drawAtlasPart(ctx, 'teto', 'bow', turnSin * r * 0.16, -r * 1.12, r * 0.92, r * 0.48, {
        rot: sway + turnSin * 0.18,
        scaleX: Math.max(0.55, 1 - absSin * 0.25),
        ax: 0.44,
        ay: 0.85,
      });
    }

    // 1. Solid opaque back/crown hair dome (full 3D hair sphere underneath everything)
    drawAtlasPart(ctx, charId, 'hairBack', -turnSin * r * 0.04, -r * 0.08, r * 2.40, r * 2.20);

    // 2. Front hemisphere: smoothly wraps onto cheek edge & vanishes behind head past ~108° (front <= -0.30)
    const faceVis = smoothstep(-0.30, 0.65, front);
    if (faceVis > 0.02) {
      const headOffsetY = clamp((P.faceFwd.y - head.y) * 0.10, -r * 0.10, r * 0.10);
      const skinShiftX = turnSin * r * lerp(0.68, 0.30, faceVis);
      const skinSx = lerp(0.06, 1.0, faceVis);
      const slideX = turnSin * r * lerp(0.84, 0.52, faceVis);
      const featSx = lerp(0.18, 1.0, faceVis);

      // Clip cleanly inside the head sphere silhouette (so face & bangs NEVER spill outside the head dome!)
      ctx.save();
      ctx.beginPath();
      ctx.ellipse(0, r * 0.01 + headOffsetY, r * 1.00, r * 0.91, 0, 0, Math.PI * 2);
      ctx.clip();

      // Peach face skin ONLY on the front-facing hemisphere (ZERO bald spot on back/temples!)
      drawAtlasPart(ctx, charId, 'headFill', skinShiftX, r * 0.08 + headOffsetY, r * 1.86, r * 1.66, {
        scaleX: skinSx,
      });
      drawAtlasPart(ctx, charId, 'headLine', skinShiftX, r * 0.08 + headOffsetY, r * 1.90, r * 1.70, {
        scaleX: skinSx,
      });

      // Facial features rotating cleanly around the face hemisphere
      const eyeSpan = r * 0.41 * featSx;
      const eyeY = r * 0.19 + headOffsetY;
      const gx = pose.eyeLookX * r * 0.065 * Math.max(0.25, front);
      const gy = pose.eyeLookY * r * 0.048;
      const centerX = slideX + gx;
      const exL = centerX - eyeSpan;
      const exR = centerX + eyeSpan;
      const ey = eyeY + gy;

      // Soft pink blush
      drawAtlasPart(ctx, charId, 'blush', exL - r * 0.15 * featSx, ey + r * 0.22, r * 0.28, r * 0.19, { scaleX: featSx });
      drawAtlasPart(ctx, charId, 'blush', exR + r * 0.15 * featSx, ey + r * 0.22, r * 0.28, r * 0.19, { scaleX: featSx });

      // Eyebrows
      drawAtlasPart(ctx, charId, 'browL', exL, ey - r * 0.34, r * 0.24, r * 0.14, { scaleX: featSx });
      drawAtlasPart(ctx, charId, 'browR', exR, ey - r * 0.34, r * 0.24, r * 0.14, { scaleX: featSx });

      const drawPipEye = (ex, isLeft, mode) => {
        if (mode === 'sleep' || mode === 'closed') {
          drawAtlasPart(ctx, charId, 'eyeSleep', ex, ey + r * 0.04, r * 0.38, r * 0.14, { flipX: !isLeft, scaleX: featSx });
        } else if (mode === 'wink') {
          drawAtlasPart(ctx, charId, 'eyeWink', ex, ey + r * 0.02, r * 0.42, r * 0.21, { flipX: !isLeft, scaleX: featSx });
        } else if (mode === 'smile') {
          drawAtlasPart(ctx, charId, 'eyeHappy', ex, ey + r * 0.02, r * 0.38, r * 0.14, { scaleX: featSx });
          drawAtlasPart(ctx, charId, 'eyeLashTick', ex, ey - r * 0.09, r * 0.08, r * 0.11, { scaleX: featSx });
        } else if (mode === 'dizzy') {
          ctx.save();
          ctx.strokeStyle = pal.eyeDark;
          ctx.lineWidth = Math.max(1.4, scale * 0.04);
          ctx.beginPath();
          for (let t = 0; t < Math.PI * 3.5; t += 0.35) {
            const sr = (t / (Math.PI * 3.5)) * r * 0.18;
            const sx = ex + Math.cos(t + pose.u * Math.PI * 4) * sr * featSx;
            const sy = ey + Math.sin(t + pose.u * Math.PI * 4) * sr;
            if (t === 0) ctx.moveTo(sx, sy);
            else ctx.lineTo(sx, sy);
          }
          ctx.stroke();
          ctx.restore();
        } else {
          drawAtlasPart(ctx, charId, 'eyeOpen', ex, ey, r * 0.34, r * 0.34, { scaleX: featSx });
          drawAtlasPart(ctx, charId, 'eyeLashTick', ex, ey - r * 0.18, r * 0.085, r * 0.13, { scaleX: featSx });
        }
      };

      const exp = pose.expression;
      drawPipEye(exL, true,
        exp === 'blink' || exp === 'sleep' ? 'sleep'
          : exp === 'winkL' ? 'wink'
            : exp === 'smile' ? 'smile'
              : exp === 'dizzy' ? 'dizzy' : 'open'
      );
      drawPipEye(exR, false,
        exp === 'blink' || exp === 'sleep' ? 'sleep'
          : exp === 'winkR' ? 'wink'
            : exp === 'smile' ? 'smile'
              : exp === 'dizzy' ? 'dizzy' : 'open'
      );

      // Mouth
      const my = ey + r * 0.25;
      if (exp === 'sing' || exp === 'surprised') {
        drawAtlasPart(ctx, charId, 'mouthOpen', centerX, my + r * 0.03, r * 0.23, r * (exp === 'sing' ? 0.26 : 0.19), { scaleX: featSx });
        drawAtlasPart(ctx, charId, 'mouthTongue', centerX, my + r * 0.10, r * 0.18, r * 0.09, { scaleX: featSx });
      } else if (exp === 'sleep') {
        ctx.beginPath();
        ctx.arc(centerX, my + r * 0.02, r * 0.045, 0, Math.PI * 2);
        ctx.fillStyle = '#D97B9B';
        ctx.fill();
      } else {
        drawAtlasPart(ctx, charId, 'mouthW', centerX, my + r * 0.02, r * 0.28, r * 0.10, { scaleX: featSx });
      }

      // Side framing hair arch & glossy bangs smoothly aligned right over the shifted face (NO overlapping rear dome!)
      const bangsSx = lerp(0.18, 1.0, faceVis);
      const bangsShiftX = skinShiftX * 1.06;
      drawAtlasPart(ctx, charId, 'hairSideArch', bangsShiftX, r * 0.06 + headOffsetY * 0.4, r * 2.16, r * 1.94, {
        scaleX: bangsSx,
      });
      drawAtlasPart(ctx, charId, 'bangs', bangsShiftX, -r * 0.28 + headOffsetY * 0.25, r * 2.28, r * 1.56, {
        scaleX: bangsSx,
      });

      ctx.restore(); // end head sphere clip
    }

    ctx.restore();
  }

  function drawPipsqueakTorso(ctx, charId, P, scale, headTurnAngle) {
    const chest = P.chest;
    const pelvis = P.pelvis;
    const midX = (chest.x + pelvis.x) * 0.5;
    const midY = (chest.y + pelvis.y) * 0.5;
    const angle = Math.atan2(pelvis.y - chest.y, pelvis.x - chest.x) - Math.PI / 2;
    const h = Math.max(scale * 0.36, Math.hypot(pelvis.x - chest.x, pelvis.y - chest.y));
    const front = Math.cos(headTurnAngle);
    const turnSin = Math.sin(headTurnAngle);

    ctx.save();
    ctx.translate(midX, midY);
    ctx.rotate(angle);

    drawAtlasPart(ctx, charId, 'skirt', 0, h * 0.36, scale * 0.72, scale * 0.36);
    drawAtlasPart(ctx, charId, 'blouse', 0, -h * 0.14, scale * 0.68, scale * 0.42);
    if (front > -0.2) {
      const tieOff = turnSin * scale * 0.14;
      const tieSx = Math.max(0.45, 0.45 + 0.55 * Math.max(0, front));
      drawAtlasPart(ctx, charId, 'tie', tieOff, h * 0.04, scale * 0.23, scale * 0.33, { scaleX: tieSx });
    }
    ctx.restore();
  }

  function drawPipsqueakArm(ctx, charId, shoulder, hand, scale, side) {
    const dx = hand.x - shoulder.x;
    const dy = hand.y - shoulder.y;
    const len = Math.max(scale * 0.38, Math.hypot(dx, dy) * 1.15);
    const w = len * (92 / 83);
    const angle = Math.atan2(dy, dx);
    const baseAngle = side < 0 ? 2.38 : 0.76;
    drawAtlasPart(ctx, charId, side < 0 ? 'armL' : 'armR', shoulder.x, shoulder.y, w, len, {
      rot: angle - baseAngle,
      ax: side < 0 ? 0.78 : 0.22,
      ay: 0.20,
    });
  }

  function drawPipsqueakLeg(ctx, charId, hip, foot, scale, side) {
    const dx = foot.x - hip.x;
    const dy = foot.y - hip.y;
    const len = Math.max(scale * 0.46, Math.hypot(dx, dy) * 1.05);
    const w = len * (62 / 102) * 1.08;
    const angle = Math.atan2(dy, dx) - Math.PI / 2;
    drawAtlasPart(ctx, charId, side < 0 ? 'legL' : 'legR', hip.x, hip.y, w, len, {
      rot: angle,
      ax: 0.5,
      ay: 0.12,
    });
  }

  function drawProp(ctx, x, y, angle, scale, propType) {
    if (propType === 'leek') {
      drawAtlasPart(ctx, 'miku', 'leek', x, y, scale * 0.34, scale * 0.60, { rot: angle, ax: 0.5, ay: 0.72 });
      return;
    }
    if (propType === 'baguette') {
      drawAtlasPart(ctx, 'teto', 'leek', x, y, scale * 0.36, scale * 0.62, { rot: angle, ax: 0.5, ay: 0.72 });
      return;
    }
    if (propType === 'mic') {
      drawAtlasPart(ctx, 'miku', 'mic', x, y, scale * 0.32, scale * 0.50, { rot: angle, ax: 0.5, ay: 0.72 });
      return;
    }
  }

  function drawDreamBubble(ctx, headTop, u, scale, pal) {
    const ink = pal.ink;
    const bob = Math.sin(u * Math.PI * 2) * scale * 0.04;
    const bx = headTop.x + (pal.id === 'teto' ? -scale * 0.18 : scale * 0.22);
    const by = headTop.y - scale * 0.68 + bob;

    ctx.save();
    const dots = [
      { dx: pal.id === 'teto' ? 0.12 : -0.12, dy: 0.44, r: 0.04 },
      { dx: pal.id === 'teto' ? 0.06 : -0.06, dy: 0.30, r: 0.068 },
    ];
    for (const d of dots) {
      ctx.beginPath();
      ctx.arc(bx + d.dx * scale, by + d.dy * scale, d.r * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#FFFDF9';
      ctx.fill();
      ctx.strokeStyle = ink;
      ctx.lineWidth = Math.max(1.2, scale * 0.032);
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.ellipse(bx, by, scale * 0.44, scale * 0.26, -0.08, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFDF9';
    ctx.fill();
    ctx.strokeStyle = ink;
    ctx.lineWidth = Math.max(1.4, scale * 0.036);
    ctx.stroke();

    if (pal.id === 'teto') {
      drawProp(ctx, bx, by + scale * 0.08, 0.85, scale * 0.72, 'baguette');
    } else {
      drawProp(ctx, bx, by + scale * 0.10, 0.72, scale * 0.66, 'leek');
    }
    ctx.restore();
  }

  function drawFloatingFx(ctx, P, pose, scale, pal) {
    if (!pose.fx) return;
    const head = P.headTop;
    const u = pose.u;

    ctx.save();
    if (pose.fx === 'dream') {
      drawDreamBubble(ctx, head, u, scale, pal);
    } else if (pose.fx === 'zzz') {
      if (pal.id === 'teto') drawDreamBubble(ctx, head, u, scale * 0.86, pal);
      ctx.font = `700 ${Math.max(10, scale * 0.24)}px ui-rounded, system-ui, sans-serif`;
      ctx.fillStyle = pal.accent;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(2, scale * 0.06);
      for (let i = 0; i < 3; i++) {
        const t = (u + i / 3) % 1;
        const zx = head.x + scale * (0.34 + t * 0.36);
        const zy = head.y - scale * (0.04 + t * 0.56);
        ctx.globalAlpha = Math.sin(t * Math.PI);
        ctx.strokeText('z', zx, zy);
        ctx.fillText('z', zx, zy);
      }
      // Subtle floating pastel music note while sleeping to match sleep music!
      const nt = (u + 0.3) % 1;
      ctx.globalAlpha = Math.sin(nt * Math.PI) * 0.85;
      drawAtlasPart(ctx, pal.id, pal.id === 'teto' ? 'notePink' : 'noteCyan', head.x - scale * 0.45, head.y - scale * (0.1 + nt * 0.45), scale * 0.28, scale * 0.25);
    } else if (pose.fx === 'notes') {
      const noteNames = ['notePink', 'noteCyan', 'noteBlue', 'notePurple', 'noteGreen'];
      for (let i = 0; i < 2; i++) {
        const t = (u + i * 0.5) % 1;
        const side = i === 0 ? 1 : -1;
        const nx = head.x + side * scale * (0.50 + Math.sin(t * Math.PI * 2) * 0.14);
        const ny = head.y - scale * (0.08 + t * 0.56);
        ctx.globalAlpha = Math.sin(t * Math.PI);
        const nName = noteNames[(i + Math.floor(u * 2)) % noteNames.length];
        drawAtlasPart(ctx, pal.id, nName, nx, ny, scale * 0.34, scale * 0.30, { rot: Math.sin(t * Math.PI * 2) * 0.2 });
      }
    } else if (pose.fx === 'loading') {
      const cx = head.x;
      const cy = head.y - scale * 0.22;
      const rx = scale * 0.36;
      const ry = scale * 0.11;
      for (let i = 0; i < 6; i++) {
        const a = u * Math.PI * 2 + (i / 6) * Math.PI * 2;
        const dx = cx + Math.cos(a) * rx;
        const dy = cy + Math.sin(a) * ry;
        const r = scale * (0.038 + 0.022 * ((Math.sin(a) + 1) / 2));
        ctx.beginPath();
        ctx.arc(dx, dy, r, 0, Math.PI * 2);
        ctx.fillStyle = i % 2 === 0 ? pal.accent : '#FFFFFF';
        ctx.strokeStyle = pal.accentDark;
        ctx.lineWidth = Math.max(1, scale * 0.02);
        ctx.fill();
        ctx.stroke();
      }
    } else if (pose.fx === 'dizzy') {
      const cx = head.x;
      const cy = head.y - scale * 0.14;
      const sr = scale * 0.11;
      for (let i = 0; i < 3; i++) {
        const a = u * Math.PI * 4 + (i / 3) * Math.PI * 2;
        const sx = cx + Math.cos(a) * scale * 0.42;
        const sy = cy + Math.sin(a) * scale * 0.12;
        ctx.beginPath();
        for (let k = 0; k < 10; k++) {
          const rad = k % 2 === 0 ? sr : sr * 0.45;
          const ang = (k * Math.PI) / 5 - Math.PI / 2;
          const px = sx + Math.cos(ang) * rad;
          const py = sy + Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fillStyle = '#F5B82E';
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(1.5, scale * 0.04);
        ctx.stroke();
        ctx.fill();
      }
    } else if (pose.fx === 'sparkles') {
      const burst = Math.sin(u * Math.PI);
      ctx.globalAlpha = burst;
      const pts = [
        [head.x - scale * 0.58, head.y + scale * 0.06, scale * 0.13],
        [head.x + scale * 0.56, head.y - scale * 0.08, scale * 0.11],
      ];
      for (const [px, py, sr] of pts) {
        ctx.beginPath();
        ctx.moveTo(px, py - sr);
        ctx.quadraticCurveTo(px, py, px + sr, py);
        ctx.quadraticCurveTo(px, py, px, py + sr);
        ctx.quadraticCurveTo(px, py, px - sr, py);
        ctx.quadraticCurveTo(px, py, px, py - sr);
        ctx.closePath();
        ctx.fillStyle = pal.accent;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = Math.max(1.4, scale * 0.045);
        ctx.stroke();
        ctx.fill();
      }
    } else if (pose.fx === 'wind') {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.5, scale * 0.04);
      ctx.lineCap = 'round';
      ctx.globalAlpha = 0.72;
      for (let i = 0; i < 3; i++) {
        const t = (u + i * 0.33) % 1;
        const wy = P.pelvis.y - scale * 0.4 + i * scale * 0.32;
        const wx = P.pelvis.x - scale * (0.55 + t * 0.35);
        ctx.beginPath();
        ctx.moveTo(wx, wy);
        ctx.lineTo(wx - scale * 0.24, wy);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawBonesOverlay(ctx, P, scale) {
    const lw = Math.max(1.4, scale * 0.042);
    const jr = Math.max(2.1, scale * 0.055);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    for (const chain of BONE_CHAINS) {
      ctx.beginPath();
      for (let i = 0; i < chain.joints.length; i++) {
        const pt = P[chain.joints[i]];
        if (i === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.strokeStyle = 'rgba(12, 16, 24, 0.72)';
      ctx.lineWidth = lw + 2;
      ctx.stroke();

      ctx.strokeStyle = chain.color;
      ctx.lineWidth = lw;
      ctx.stroke();
    }

    for (const chain of BONE_CHAINS) {
      for (const jName of chain.joints) {
        const pt = P[jName];
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, jr, 0, Math.PI * 2);
        ctx.fillStyle = '#FFFFFF';
        ctx.fill();
        ctx.strokeStyle = chain.color;
        ctx.lineWidth = Math.max(1.2, lw * 0.7);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawCharacter(ctx, opts) {
    const {
      charId = 'miku',
      clipId = 'idle',
      u = 0,
      yaw = 0,
      cx,
      groundY,
      scale = 64,
      showBones = false,
      showShadow = true,
      outlineWidth = Math.max(2.5, scale * 0.085),
      look = null,
      blend = null,
      inertia = null,
    } = opts;

    ensureAtlases();
    const pal = CHARACTERS[charId] || CHARACTERS.miku;
    const pose = computePose(clipId, ((u % 1) + 1) % 1, charId, look, inertia);

    // Quintic 3D skeleton cross-fade between outgoing and incoming clips (eliminates 1-frame animation snaps!)
    if (blend && blend.fromClipId && blend.alpha >= 0 && blend.alpha < 0.999) {
      const fromPose = computePose(blend.fromClipId, ((blend.fromU % 1) + 1) % 1, charId, look, inertia);
      const t = blend.alpha;
      const q = t * t * t * (t * (t * 6 - 15) + 10); // C2-continuous quintic smoothstep
      for (const k in pose.joints) {
        const a = fromPose.joints[k];
        const b = pose.joints[k];
        if (a && b) {
          b.x = lerp(a.x, b.x, q);
          b.y = lerp(a.y, b.y, q);
          b.z = lerp(a.z, b.z, q);
        }
      }
      pose.extraYaw = wrapAngle(fromPose.extraYaw + wrapAngle(pose.extraYaw - fromPose.extraYaw) * q);
      pose.headYaw = lerp(fromPose.headYaw, pose.headYaw, q);
      pose.squash = lerp(fromPose.squash || 1, pose.squash || 1, q);
    }

    const totalYaw = wrapAngle(yaw + pose.extraYaw);
    const headTurnAngle = wrapAngle(totalYaw + pose.headYaw);
    const sqY = clamp(pose.squash || 1, 0.84, 1.18);
    const sqX = 1 / Math.sqrt(sqY);

    const sw = Math.ceil(scale * 4.4);
    const sh = Math.ceil(scale * 4.2);
    const scx = sw * 0.5;
    const sgy = sh * 0.82;

    ensureScratch(sw, sh);
    _charCtx.clearRect(0, 0, sw, sh);

    const P = projectJoints(pose.joints, totalYaw, scx, sgy, scale);

    const drawList = [];

    const hairLPts = [P.clipL, P.hairL1, P.hairL2, P.hairL3, P.hairL4];
    const hairRPts = [P.clipR, P.hairR1, P.hairR2, P.hairR3, P.hairR4];
    const hairLZ = (P.clipL.z + P.hairL2.z + P.hairL4.z) / 3 - 0.12;
    const hairRZ = (P.clipR.z + P.hairR2.z + P.hairR4.z) / 3 - 0.12;

    drawList.push({
      z: hairLZ,
      draw: () => drawPipsqueakTwintail(_charCtx, charId, hairLPts, scale, -1),
    });
    drawList.push({
      z: hairRZ,
      draw: () => drawPipsqueakTwintail(_charCtx, charId, hairRPts, scale, 1),
    });

    // True 3D depth-sorted ribbons:
    // - Near ribbon (or both at 0° front & 180° back) renders cleanly in front of head dome.
    // - Far ribbon in profile/3-4 renders behind the head dome attached to the far twin-tail so ribbons NEVER overlap!
    const headZ = P.head.z + 0.08;
    const ribbonLZ = P.clipL.z >= P.head.z - 0.14 ? Math.max(headZ + 0.06, hairLZ + 0.05) : Math.min(headZ - 0.04, hairLZ + 0.02);
    const ribbonRZ = P.clipR.z >= P.head.z - 0.14 ? Math.max(headZ + 0.06, hairRZ + 0.05) : Math.min(headZ - 0.04, hairRZ + 0.02);
    drawList.push({
      z: ribbonLZ,
      draw: () => drawPipsqueakRibbon(_charCtx, charId, P.clipL, scale, -1, headTurnAngle),
    });
    drawList.push({
      z: ribbonRZ,
      draw: () => drawPipsqueakRibbon(_charCtx, charId, P.clipR, scale, 1, headTurnAngle),
    });

    drawList.push({
      z: (P.hipL.z + P.footL.z) * 0.5 - 0.05,
      draw: () => drawPipsqueakLeg(_charCtx, charId, P.hipL, P.footL, scale, -1),
    });
    drawList.push({
      z: (P.hipR.z + P.footR.z) * 0.5 - 0.05,
      draw: () => drawPipsqueakLeg(_charCtx, charId, P.hipR, P.footR, scale, 1),
    });

    drawList.push({
      z: (P.chest.z + P.pelvis.z) * 0.5,
      draw: () => drawPipsqueakTorso(_charCtx, charId, P, scale, headTurnAngle),
    });

    drawList.push({
      z: (P.shoulderL.z + P.handL.z) * 0.5 + 0.04,
      draw: () => {
        drawPipsqueakArm(_charCtx, charId, P.shoulderL, P.handL, scale, -1);
        if (pose.showProp === 'left') {
          drawProp(_charCtx, P.handL.x, P.handL.y, pose.propAngle, scale, pal.propType);
        }
      },
    });
    drawList.push({
      z: (P.shoulderR.z + P.handR.z) * 0.5 + 0.04,
      draw: () => {
        drawPipsqueakArm(_charCtx, charId, P.shoulderR, P.handR, scale, 1);
        if (pose.showProp === 'right') {
          drawProp(_charCtx, P.handR.x, P.handR.y, -pose.propAngle, scale, pal.propType);
        } else if (pose.showProp === 'mic') {
          drawProp(_charCtx, P.handR.x, P.handR.y, -pose.propAngle, scale, 'mic');
        }
      },
    });

    drawList.push({
      z: headZ,
      draw: () => drawPipsqueakHead(_charCtx, charId, P, pose, scale, pal, headTurnAngle),
    });

    drawList.sort((a, b) => a.z - b.z);
    for (const item of drawList) item.draw();

    _silCtx.clearRect(0, 0, sw, sh);
    _silCtx.globalCompositeOperation = 'source-over';
    _silCtx.drawImage(_charCanvas, 0, 0);
    _silCtx.globalCompositeOperation = 'source-in';
    _silCtx.fillStyle = '#FFFFFF';
    _silCtx.fillRect(0, 0, sw, sh);
    _silCtx.globalCompositeOperation = 'source-over';

    const drawX = cx - scx;
    const drawY = groundY - sgy;

    if (showShadow) {
      ctx.save();
      ctx.beginPath();
      const shadowScale = clamp(1 - (pose.joints.pelvis.y - 0.56) * 0.55, 0.55, 1.15);
      ctx.ellipse(cx, groundY + scale * 0.05, scale * 0.52 * shadowScale, scale * 0.14 * shadowScale, 0, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.18)';
      ctx.fill();
      ctx.restore();
    }

    // Stamp white die-cut sticker outline & character WITH CatCursor Disney squash & stretch anchored at groundY!
    ctx.save();
    ctx.translate(cx, groundY);
    ctx.scale(sqX, sqY);
    ctx.translate(-cx, -groundY);

    ctx.save();
    ctx.shadowColor = 'rgba(15, 23, 42, 0.22)';
    ctx.shadowBlur = Math.max(3, scale * 0.12);
    ctx.shadowOffsetY = Math.max(1.5, scale * 0.04);
    const steps = 12;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      ctx.drawImage(_silCanvas, drawX + Math.cos(a) * outlineWidth, drawY + Math.sin(a) * outlineWidth);
      if (i === 0) {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;
      }
    }
    ctx.restore();

    ctx.drawImage(_charCanvas, drawX, drawY);
    ctx.restore();

    const Ptarget = projectJoints(pose.joints, totalYaw, cx, groundY, scale);

    if (showBones) {
      drawBonesOverlay(ctx, Ptarget, scale);
    }

    drawFloatingFx(ctx, Ptarget, pose, scale, pal);

    return Ptarget;
  }

  /**
   * Randomized authentic Miku & Teto voice pools + smooth fading iconic sleep theme music!
   */
  const VOICE_POOLS = {
    miku: {
      leftClick: ['./sounds/miku_left_click.mp3', './sounds/miku_pop.mp3', './sounds/miku_wake.mp3', './sounds/miku_cheer.mp3'],
      click: ['./sounds/miku_left_click.mp3', './sounds/miku_pop.mp3', './sounds/miku_cheer.mp3'],
      rightClick: ['./sounds/miku_right_click.mp3', './sounds/miku_dizzy.mp3', './sounds/miku_dance.mp3', './sounds/miku_dayo.mp3'],
      scroll: ['./sounds/miku_pop.mp3', './sounds/miku_left_click.mp3'],
      drag: ['./sounds/miku_cheer.mp3', './sounds/miku_dizzy.mp3', './sounds/miku_pop.mp3'],
      bothHands: ['./sounds/miku_dayo.mp3', './sounds/miku_dance.mp3', './sounds/miku_cheer.mp3', './sounds/miku_sing.mp3'],
      cheer: ['./sounds/miku_dayo.mp3', './sounds/miku_cheer.mp3', './sounds/miku_dance.mp3'],
      sing: ['./sounds/miku_sing.mp3', './sounds/miku_dayo.mp3'],
      dance: ['./sounds/miku_dayo.mp3', './sounds/miku_dance.mp3', './sounds/miku_sing.mp3'],
      spin: ['./sounds/miku_dance.mp3', './sounds/miku_cheer.mp3'],
      dizzy: ['./sounds/miku_dizzy.mp3'],
      wake: ['./sounds/miku_wake.mp3', './sounds/miku_cheer.mp3', './sounds/miku_dayo.mp3'],
      switch: ['./sounds/miku_wake.mp3', './sounds/miku_dayo.mp3', './sounds/miku_cheer.mp3'],
      fidget: ['./sounds/miku_right_click.mp3', './sounds/miku_pop.mp3', './sounds/miku_dance.mp3'],
    },
    teto: {
      leftClick: ['./sounds/teto_left_click.mp3', './sounds/teto_pop.mp3', './sounds/teto_wake.mp3', './sounds/teto_right_click.mp3'],
      click: ['./sounds/teto_left_click.mp3', './sounds/teto_pop.mp3', './sounds/teto_wake.mp3'],
      rightClick: ['./sounds/teto_right_click.mp3', './sounds/teto_sing.mp3', './sounds/teto_cheer.mp3', './sounds/teto_dizzy.mp3'],
      scroll: ['./sounds/teto_pop.mp3', './sounds/teto_left_click.mp3'],
      drag: ['./sounds/teto_right_click.mp3', './sounds/teto_dizzy.mp3', './sounds/teto_pop.mp3'],
      bothHands: ['./sounds/teto_kasane.mp3', './sounds/teto_cheer.mp3', './sounds/teto_sing.mp3'],
      cheer: ['./sounds/teto_kasane.mp3', './sounds/teto_cheer.mp3'],
      sing: ['./sounds/teto_kasane.mp3', './sounds/teto_sing.mp3'],
      dance: ['./sounds/teto_kasane.mp3', './sounds/teto_sing.mp3', './sounds/teto_cheer.mp3'],
      spin: ['./sounds/teto_cheer.mp3', './sounds/teto_kasane.mp3'],
      dizzy: ['./sounds/teto_dizzy.mp3'],
      wake: ['./sounds/teto_wake.mp3', './sounds/teto_kasane.mp3', './sounds/teto_boot.mp3'],
      switch: ['./sounds/teto_wake.mp3', './sounds/teto_kasane.mp3', './sounds/teto_boot.mp3'],
      fidget: ['./sounds/teto_boot.mp3', './sounds/teto_right_click.mp3', './sounds/teto_sing.mp3'],
    },
  };

  // Iconic sleep theme music playlists (softly faded in when sleeping!)
  const SLEEP_THEMES = {
    miku: ['./sounds/miku_theme_popipo.mp3', './sounds/miku_theme_chill.mp3'],
    teto: ['./sounds/teto_theme_tetoris.mp3', './sounds/teto_theme_chill.mp3'],
  };

  const SoundFX = {
    ctx: null,
    enabled: true,
    volume: 0.65,
    _cache: new Map(),
    _currentAudio: null,
    _lastPlayedAt: 0,
    _lastSrcByKey: new Map(),

    // Sleep theme music player state
    _sleepAudio: null,
    _sleepCharId: null,
    _sleepActive: false,
    _sleepIdx: { miku: 0, teto: 0 },
    _sleepFadeTimer: null,

    _getAudio(src) {
      if (typeof Audio === 'undefined') return null;
      let base = this._cache.get(src);
      if (!base) {
        base = new Audio(src);
        base.preload = 'auto';
        this._cache.set(src, base);
      }
      return base;
    },

    preload() {
      if (typeof Audio === 'undefined') return;
      for (const charMap of Object.values(VOICE_POOLS)) {
        for (const arr of Object.values(charMap)) {
          for (const src of arr) this._getAudio(src);
        }
      }
      for (const arr of Object.values(SLEEP_THEMES)) {
        for (const src of arr) this._getAudio(src);
      }
    },

    _pickFromPool(charId, kind) {
      const bank = VOICE_POOLS[charId] || VOICE_POOLS.miku;
      const pool = bank[kind] || bank.leftClick;
      if (!pool || !pool.length) return null;
      if (pool.length === 1) return pool[0];
      const key = `${charId}:${kind}`;
      const prev = this._lastSrcByKey.get(key);
      const candidates = pool.filter((s) => s !== prev);
      const chosen = candidates[Math.floor(Math.random() * candidates.length)] || pool[0];
      this._lastSrcByKey.set(key, chosen);
      return chosen;
    },

    ensure() {
      if (!this.enabled) return null;
      if (!this.ctx) {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },

    playVoice(charId, kind = 'leftClick', opts = {}) {
      if (!this.enabled) return;
      const nowMs = Date.now();
      const cooldown = opts.cooldownMs ?? 240;
      if (!opts.force && nowMs - this._lastPlayedAt < cooldown) return;
      this._lastPlayedAt = nowMs;

      const src = this._pickFromPool(charId, kind);
      const base = src ? this._getAudio(src) : null;

      if (base) {
        try {
          if (this._currentAudio && !this._currentAudio.paused) {
            this._currentAudio.pause();
            this._currentAudio.currentTime = 0;
          }
          const clip = base.cloneNode();
          clip.volume = clamp(this.volume, 0, 1);
          this._currentAudio = clip;
          const p = clip.play();
          if (p && typeof p.catch === 'function') {
            p.catch(() => this._playSynthFallback(charId, kind));
          }
          return;
        } catch (_e) {}
      }
      this._playSynthFallback(charId, kind);
    },

    playChime(charId, kind = 'sing') {
      this.playVoice(charId, kind);
    },

    // Smoothly fade in/out iconic character theme music while sleeping!
    setSleepMusic(active, charId) {
      const shouldPlay = !!(active && this.enabled);
      if (shouldPlay && this._sleepActive && this._sleepCharId === charId) {
        // Keep target volume synced if user changed volume
        if (this._sleepAudio && !this._sleepFadeTimer) {
          this._sleepAudio.volume = clamp(this.volume * 0.34, 0.05, 0.55);
        }
        return;
      }

      if (!shouldPlay) {
        if (!this._sleepActive && !this._sleepAudio) return;
        this._sleepActive = false;
        this._fadeOutSleepMusic();
        return;
      }

      // Start or switch character sleep theme!
      this._fadeOutSleepMusic(true);
      this._sleepActive = true;
      this._sleepCharId = charId;
      this._startNextSleepTrack(charId);
    },

    _startNextSleepTrack(charId) {
      if (!this._sleepActive || !this.enabled || typeof Audio === 'undefined') return;
      const tracks = SLEEP_THEMES[charId] || SLEEP_THEMES.miku;
      if (!tracks || !tracks.length) return;
      const idx = this._sleepIdx[charId] || 0;
      const src = tracks[idx % tracks.length];
      this._sleepIdx[charId] = (idx + 1) % tracks.length;

      const audio = new Audio(src);
      audio.volume = 0.01;
      audio.onended = () => {
        if (this._sleepActive && this._sleepCharId === charId && this.enabled) {
          this._startNextSleepTrack(charId);
        }
      };
      this._sleepAudio = audio;
      const targetVol = clamp(this.volume * 0.34, 0.06, 0.55);
      const p = audio.play();
      if (p && typeof p.catch === 'function') p.catch(() => {});

      if (this._sleepFadeTimer) clearInterval(this._sleepFadeTimer);
      this._sleepFadeTimer = setInterval(() => {
        if (!this._sleepAudio || this._sleepAudio !== audio || !this._sleepActive) {
          clearInterval(this._sleepFadeTimer);
          this._sleepFadeTimer = null;
          return;
        }
        const next = Math.min(targetVol, audio.volume + targetVol * 0.08);
        audio.volume = next;
        if (next >= targetVol - 0.005) {
          clearInterval(this._sleepFadeTimer);
          this._sleepFadeTimer = null;
        }
      }, 60);
    },

    _fadeOutSleepMusic(immediate = false) {
      if (this._sleepFadeTimer) {
        clearInterval(this._sleepFadeTimer);
        this._sleepFadeTimer = null;
      }
      const audio = this._sleepAudio;
      if (!audio) return;
      if (immediate) {
        try { audio.pause(); audio.currentTime = 0; } catch (_e) {}
        this._sleepAudio = null;
        return;
      }
      this._sleepAudio = null;
      const timer = setInterval(() => {
        try {
          if (audio.volume <= 0.025 || audio.paused) {
            audio.pause();
            audio.currentTime = 0;
            clearInterval(timer);
          } else {
            audio.volume = Math.max(0, audio.volume - 0.04);
          }
        } catch (_e) {
          clearInterval(timer);
        }
      }, 40);
    },

    _playSynthFallback(charId, kind = 'sing') {
      const ctx = this.ensure();
      if (!ctx) return;
      const pal = CHARACTERS[charId] || CHARACTERS.miku;
      const now = ctx.currentTime;
      const notes =
        kind === 'click' || kind === 'leftClick'
          ? [pal.voiceNotes[1], pal.voiceNotes[2]]
          : kind === 'dizzy'
            ? [520, 410, 330]
            : pal.voiceNotes;

      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = charId === 'teto' ? 'triangle' : 'sine';
        const t0 = now + idx * 0.075;
        osc.frequency.setValueAtTime(freq, t0);
        if (kind === 'dizzy') osc.frequency.exponentialRampToValueAtTime(freq * 0.72, t0 + 0.14);
        gain.gain.setValueAtTime(0.001, t0);
        gain.gain.linearRampToValueAtTime(this.volume * 0.25, t0 + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0008, t0 + 0.16);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t0);
        osc.stop(t0 + 0.18);
      });
    },
  };

  function renderSpriteSheetPNG({ charId = 'miku', clipId = null, yaw = 0, showBones = false, cellSize = 128 }) {
    const clipsToRender = clipId ? CLIPS.filter((c) => c.id === clipId) : CLIPS;
    const maxCols = Math.max(...clipsToRender.map((c) => c.stripFrames));
    const canvas = document.createElement('canvas');
    canvas.width = maxCols * cellSize;
    canvas.height = clipsToRender.length * cellSize;
    const ctx = canvas.getContext('2d');

    clipsToRender.forEach((clip, row) => {
      for (let col = 0; col < clip.stripFrames; col++) {
        const u = col / clip.stripFrames;
        drawCharacter(ctx, {
          charId,
          clipId: clip.id,
          u,
          yaw,
          cx: col * cellSize + cellSize * 0.5,
          groundY: row * cellSize + cellSize * 0.84,
          scale: cellSize * 0.34,
          showBones,
          showShadow: true,
        });
      }
    });

    return canvas.toDataURL('image/png');
  }

  ensureAtlases();

  global.MikuTetoEngine = {
    CHARACTERS,
    CLIPS,
    DIRECTIONS,
    BONE_CHAINS,
    computePose,
    drawCharacter,
    drawProp,
    renderSpriteSheetPNG,
    SoundFX,
    onAssetsReady,
    ensurePipsqueakAtlas,
    ensureAtlases,
  };
})(typeof window !== 'undefined' ? window : globalThis);
