'use client';

import { useEffect, useRef, useState } from 'react';

import {
  createPreviewCows,
  cowWorldX,
  hashString,
  mulberry32,
  RaceEngine,
  SIM_STEP_SECONDS,
  TRACK_BOTTOM,
  TRACK_LENGTH,
  TRACK_TOP,
  type BubbleState,
  type ChaosType,
  type CowAction,
  type CowState,
  type RaceEvent,
  type RaceMode,
  type RaceResults,
} from '@/lib/race-engine';
import { sfx } from '@/lib/sound';
import type { ActiveRace, CowEntry } from '@/lib/types';
import { clamp, cn } from '@/lib/utils';

/* ------------------------------------------------------------------ */
/* Canvas constants                                                    */
/* ------------------------------------------------------------------ */

const W = 1280;
const H = 720;
const Y_ANCHOR = H * 0.54;
const CENTER_Y = Y_ANCHOR;
const START_CAM_X = -W * 0.3;
const MAX_CAM_X = TRACK_LENGTH - W * 0.68;
const START_CENTER_X = START_CAM_X + W / 2;
const MAX_CENTER_X = MAX_CAM_X + W / 2;
const TAU = Math.PI * 2;
const MAX_PARTICLES = 280;

type RuntimePhase = 'idle' | 'countdown' | 'racing' | 'finished';

interface CountdownState {
  id: number;
  text: string;
  kind: 'number' | 'go';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
  kind: 'dust' | 'fire' | 'mud';
  gravity: number;
}

interface RuntimeState {
  phase: RuntimePhase;
  runId: number;
  lastFrame: number;
  idleClock: number;
  countdownStart: number;
  countdownStep: number;
  goSent: boolean;
  overlayHideAt: number | null;
  overlayCleared: boolean;
  accumulator: number;
  slowTarget: number;
  camera: { centerX: number; centerY: number; zoom: number };
  particles: Particle[];
  finishSent: boolean;
  finishedAt: number | null;
  previewKey: string;
  previewCows: CowState[];
  fontFamily: string;
  lastSoundAt: Record<string, number>;
}

interface Decor {
  grass: { x: number; y: number; scale: number; phase: number }[];
  flowers: { x: number; y: number; color: string; scale: number; phase: number; petals: number }[];
  pebbles: { x: number; y: number; rx: number; color: string }[];
  puddles: { x: number; y: number; rx: number; ry: number }[];
  bushes: { x: number; y: number; scale: number }[];
}

function createRuntime(): RuntimeState {
  return {
    phase: 'idle',
    runId: 0,
    lastFrame: 0,
    idleClock: 0,
    countdownStart: 0,
    countdownStep: 3,
    goSent: false,
    overlayHideAt: null,
    overlayCleared: true,
    accumulator: 0,
    slowTarget: 0,
    camera: { centerX: START_CENTER_X, centerY: CENTER_Y, zoom: 1 },
    particles: [],
    finishSent: false,
    finishedAt: null,
    previewKey: '',
    previewCows: [],
    fontFamily: 'system-ui, sans-serif',
    lastSoundAt: {},
  };
}

/* ------------------------------------------------------------------ */
/* Small helpers                                                       */
/* ------------------------------------------------------------------ */

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function mod(value: number, divisor: number): number {
  return ((value % divisor) + divisor) % divisor;
}

function rrPath(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.max(0, Math.min(r, Math.min(w, h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let result = text;
  while (result.length > 1 && ctx.measureText(`${result}…`).width > maxWidth) {
    result = result.slice(0, -1);
  }
  return `${result}…`;
}

/* ------------------------------------------------------------------ */
/* Deterministic scenery decor (cached per seed)                        */
/* ------------------------------------------------------------------ */

const DECOR_CACHE = new Map<number, Decor>();
const FLOWER_COLORS = ['#ff7d9c', '#ffd23f', '#ffffff', '#c5a3ff', '#ff9f5a', '#8ed4ff'];

function getDecor(seed: number): Decor {
  const cached = DECOR_CACHE.get(seed);
  if (cached) return cached;
  const rng = mulberry32(hashString(`decor:${seed}`));
  const minX = -500;
  const maxX = TRACK_LENGTH + 620;

  const grass = Array.from({ length: 220 }, () => ({
    x: minX + rng() * (maxX - minX),
    y: TRACK_TOP + 26 + rng() * (TRACK_BOTTOM - TRACK_TOP - 34),
    scale: 0.65 + rng() * 0.8,
    phase: rng() * TAU,
  }));
  const flowers = Array.from({ length: 70 }, () => ({
    x: minX + rng() * (maxX - minX),
    y: TRACK_TOP + 24 + rng() * (TRACK_BOTTOM - TRACK_TOP - 46),
    color: FLOWER_COLORS[Math.floor(rng() * FLOWER_COLORS.length)],
    scale: 0.7 + rng() * 0.65,
    phase: rng() * TAU,
    petals: 5 + Math.floor(rng() * 2),
  }));
  const pebbles = Array.from({ length: 46 }, () => ({
    x: minX + rng() * (maxX - minX),
    y: TRACK_TOP + 60 + rng() * (TRACK_BOTTOM - TRACK_TOP - 80),
    rx: 4 + rng() * 7,
    color: rng() < 0.5 ? '#c8d4a8' : '#b8c98f',
  }));
  const puddles = Array.from({ length: 8 }, (_, index) => ({
    x: 280 + (index / 7) * (TRACK_LENGTH - 620) + (rng() - 0.5) * 130,
    y: TRACK_TOP + 120 + rng() * (TRACK_BOTTOM - TRACK_TOP - 190),
    rx: 64 + rng() * 42,
    ry: 15 + rng() * 9,
  }));
  puddles.sort((a, b) => a.x - b.x);

  const bushes = Array.from({ length: 24 }, () => ({
    x: minX + rng() * (maxX - minX),
    y: TRACK_TOP - 22 - rng() * 10,
    scale: 0.65 + rng() * 0.5,
  }));

  const decor: Decor = { grass, flowers, pebbles, puddles, bushes };
  DECOR_CACHE.set(seed, decor);
  return decor;
}

/* ------------------------------------------------------------------ */
/* Sky + parallax backdrop (screen-space, before world transform)      */
/* ------------------------------------------------------------------ */

function drawCloud(ctx: CanvasRenderingContext2D, x: number, y: number, scale: number, alpha: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(0, 12, 58, 20, 0, 0, TAU);
  ctx.ellipse(-32, 4, 28, 20, 0, 0, TAU);
  ctx.ellipse(4, -8, 32, 26, 0, 0, TAU);
  ctx.ellipse(36, 4, 26, 18, 0, 0, TAU);
  ctx.fill();
  ctx.restore();
}

function drawSky(ctx: CanvasRenderingContext2D, camera: RuntimeState['camera'], timeSec: number): void {
  // Sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, '#7fd2ff');
  sky.addColorStop(0.34, '#bdeaff');
  sky.addColorStop(0.62, '#e8f8ff');
  sky.addColorStop(1, '#fff3d0');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // Sun with warm glow
  const sunX = W - 168;
  const sunY = 108;
  const glow = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 180);
  glow.addColorStop(0, 'rgba(255, 236, 150, 0.95)');
  glow.addColorStop(0.38, 'rgba(255, 226, 115, 0.42)');
  glow.addColorStop(1, 'rgba(255, 226, 115, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(sunX, sunY, 180, 0, TAU);
  ctx.fill();
  ctx.fillStyle = '#ffe273';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 42, 0, TAU);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.beginPath();
  ctx.arc(sunX - 13, sunY - 14, 12, 0, TAU);
  ctx.fill();

  const camLeft = camera.centerX - W / 2;
  const layers = [
    { factor: 0.045, spacing: 430, y: 72, scale: 1.05, alpha: 0.88, phase: 0.15 },
    { factor: 0.075, spacing: 540, y: 128, scale: 0.8, alpha: 0.75, phase: 0.52 },
    { factor: 0.115, spacing: 650, y: 178, scale: 0.58, alpha: 0.62, phase: 0.86 },
  ];
  for (let layerIndex = 0; layerIndex < layers.length; layerIndex++) {
    const layer = layers[layerIndex];
    const offset = mod(camLeft * layer.factor + layer.phase * layer.spacing, layer.spacing);
    const drift = Math.sin(timeSec * 0.22 + layerIndex * 1.7) * 16;
    for (let i = -1; i < Math.ceil(W / layer.spacing) + 2; i++) {
      const x = i * layer.spacing - offset + drift;
      const variation = 0.86 + ((i * 37 + layerIndex * 13) % 9) / 26;
      drawCloud(ctx, x, layer.y + ((i * 23 + layerIndex * 11) % 17) - 8, layer.scale * variation, layer.alpha);
    }
  }

  // Distant hills (screen-space parallax, sitting behind the pasture horizon)
  const hillLayers = [
    { factor: 0.09, baseY: 206, amp: 34, wavelength: 255, color: '#b9e99b' },
    { factor: 0.16, baseY: 217, amp: 30, wavelength: 185, color: '#93da80' },
    { factor: 0.22, baseY: 228, amp: 22, wavelength: 145, color: '#6fc86a' },
  ];
  for (const hill of hillLayers) {
    const offset = camLeft * hill.factor;
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, hill.baseY);
    for (let x = 0; x <= W + 24; x += 24) {
      const y =
        hill.baseY -
        Math.sin((x + offset) / hill.wavelength) * hill.amp -
        Math.sin((x + offset) / (hill.wavelength * 0.43) + 1.4) * hill.amp * 0.32;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fillStyle = hill.color;
    ctx.fill();
  }
}

/* ------------------------------------------------------------------ */
/* Expressive cartoon cow                                              */
/* ------------------------------------------------------------------ */

interface CowDrawOptions {
  cow: CowState;
  x: number;
  y: number;
  timeSec: number;
  idle: boolean;
  finished: boolean;
}

function drawLeg(ctx: CanvasRenderingContext2D, x: number, swing: number, base: string, hoof: string, outline: string): void {
  ctx.save();
  ctx.translate(x, -27);
  ctx.rotate(swing);
  rrPath(ctx, -5.5, 0, 11, 27, 5.5);
  ctx.fillStyle = base;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  rrPath(ctx, -6, 18, 12, 9, 4);
  ctx.fillStyle = hoof;
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawCow(ctx: CanvasRenderingContext2D, options: CowDrawOptions): void {
  const { cow, x, y, timeSec, idle, finished } = options;
  const look = cow.look;
  const palette = look.palette;
  const s = cow.scale;
  const outline = '#4a2e1a';
  const action: CowAction = cow.action;

  let bob = 0;
  let legSwing = 0;
  let bodyRot = 0;
  let headTilt = 0;
  let headDrop = 0;
  let gait = 0;

  if (finished) {
    bob = -Math.abs(Math.sin(timeSec * 6.2 + cow.index * 1.1)) * 10;
    bodyRot = Math.sin(timeSec * 3 + cow.index) * 0.02;
    headTilt = -0.06;
  } else if (idle) {
    bob = Math.sin(timeSec * 2.3 + cow.index * 1.35) * 1.5;
    headTilt = Math.sin(timeSec * 2.3 + cow.index * 1.35 + 0.6) * 0.035;
  } else if (action === 'sprint') {
    gait = timeSec * 22 + cow.index * 1.7;
    bob = -2 - Math.abs(Math.sin(gait)) * 4.2;
    legSwing = Math.sin(gait) * 0.78;
    bodyRot = -0.055;
    headTilt = -0.05;
  } else if (action === 'graze') {
    bob = Math.sin(timeSec * 9 + cow.index) * 1.1;
    legSwing = 0;
    headTilt = 0.44;
    headDrop = 9;
  } else if (action === 'mud') {
    gait = timeSec * 12 + cow.index * 1.4;
    legSwing = Math.sin(gait) * 0.36;
    bob = Math.sin(gait * 1.3) * 1.4;
    bodyRot = Math.sin(timeSec * 20 + cow.index) * 0.095;
    headTilt = Math.sin(timeSec * 16) * 0.12;
  } else {
    gait = timeSec * 15 + cow.index * 1.6;
    bob = -Math.abs(Math.sin(gait)) * 2.8;
    legSwing = Math.sin(gait) * 0.56;
    bodyRot = Math.sin(gait) * 0.012;
    headTilt = Math.sin(gait + 0.8) * 0.035;
  }

  if (cow.bumpFlash > 0) {
    const flash = Math.min(1, cow.bumpFlash / 520);
    bodyRot += Math.sin(cow.bumpFlash * 0.07) * 0.11 * flash;
    headTilt += Math.sin(cow.bumpFlash * 0.09 + 1) * 0.12 * flash;
  }

  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);

  // Mud puddle under a sliding cow
  if (action === 'mud' && !idle) {
    ctx.save();
    ctx.fillStyle = 'rgba(120, 78, 40, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-4, 5, 56, 14, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 58, 28, 0.55)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.ellipse(-20, 1, 18, 4, -0.1, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // Ground shadow
  ctx.fillStyle = 'rgba(31, 78, 36, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 5, 47, 12, 0, 0, TAU);
  ctx.fill();

  // Grass clump for a grazing cow
  if (action === 'graze' && !idle) {
    ctx.save();
    ctx.translate(53, 0);
    for (let i = 0; i < 5; i++) {
      const sway = Math.sin(timeSec * 7 + i * 1.3 + cow.index) * 0.16;
      ctx.save();
      ctx.rotate(sway + (i - 2) * 0.17);
      ctx.fillStyle = i % 2 === 0 ? '#2f8b45' : '#44a857';
      rrPath(ctx, -2.5, -28 - (i % 3) * 4, 5, 30 + (i % 3) * 4, 2.5);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // Sprint speed lines behind the cow
  if (action === 'sprint' && !idle) {
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.68)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    for (let i = 0; i < 3; i++) {
      const y0 = -70 + i * 17;
      const len = 26 + ((Math.floor(timeSec * 15) + i) % 3) * 8;
      ctx.beginPath();
      ctx.moveTo(-62 - i * 4, y0);
      ctx.lineTo(-62 - i * 4 - len, y0);
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.rotate(bodyRot);
  ctx.translate(0, bob);

  // Tail
  ctx.save();
  const tailWag = Math.sin(timeSec * 5 + cow.index * 1.9) * 0.3;
  ctx.translate(-43, -55);
  ctx.rotate(tailWag);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 5.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.quadraticCurveTo(-18, -4, -19, 19);
  ctx.stroke();
  ctx.strokeStyle = palette.spotAlt;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(1, 0);
  ctx.quadraticCurveTo(-18, -4, -19, 19);
  ctx.stroke();
  ctx.fillStyle = palette.spot;
  ctx.beginPath();
  ctx.ellipse(-19, 22, 6.2, 8, 0.25, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();

  // Far legs
  drawLeg(ctx, 20, legSwing * 0.82, palette.base, palette.hoof, outline);
  drawLeg(ctx, -25, -legSwing * 0.82, palette.base, palette.hoof, outline);

  // Body
  ctx.beginPath();
  ctx.ellipse(0, -48, 46, 31, 0, 0, TAU);
  ctx.fillStyle = palette.base;
  ctx.fill();

  // Spots clipped inside body
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, -48, 46, 31, 0, 0, TAU);
  ctx.clip();
  const spotPattern = palette.accent + (cow.index % 3);
  if (spotPattern.endsWith('0')) {
    ctx.fillStyle = palette.spot;
    ctx.beginPath();
    ctx.ellipse(-20, -59, 17, 11, -0.28, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(10, -38, 14, 9, 0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = palette.spotAlt;
    ctx.beginPath();
    ctx.ellipse(-33, -40, 8, 6, 0.1, 0, TAU);
    ctx.fill();
  } else if (spotPattern.endsWith('1')) {
    ctx.fillStyle = palette.spot;
    ctx.beginPath();
    ctx.ellipse(18, -60, 16, 10, 0.25, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(-14, -38, 14, 9, -0.18, 0, TAU);
    ctx.fill();
    ctx.fillStyle = palette.spotAlt;
    ctx.beginPath();
    ctx.ellipse(34, -38, 9, 7, -0.15, 0, TAU);
    ctx.fill();
  } else {
    ctx.fillStyle = palette.spot;
    ctx.beginPath();
    ctx.ellipse(0, -68, 19, 9, 0.04, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(31, -46, 12, 10, 0.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = palette.spotAlt;
    ctx.beginPath();
    ctx.ellipse(-30, -55, 11, 8, -0.2, 0, TAU);
    ctx.fill();
  }
  ctx.restore();

  // Body outline + soft belly highlight
  ctx.beginPath();
  ctx.ellipse(0, -48, 46, 31, 0, 0, TAU);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3.6;
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.beginPath();
  ctx.ellipse(-14, -68, 22, 6, -0.3, 0, TAU);
  ctx.fill();

  // Near legs
  drawLeg(ctx, 27, -legSwing, palette.base, palette.hoof, outline);
  drawLeg(ctx, -31, legSwing, palette.base, palette.hoof, outline);

  // Head
  ctx.save();
  ctx.translate(36, -66 + headDrop);
  ctx.rotate(headTilt);

  // Ears + horns behind head
  ctx.save();
  ctx.translate(-21, -8);
  ctx.rotate(-0.5);
  ctx.beginPath();
  ctx.ellipse(0, 0, 13, 8, 0, 0, TAU);
  ctx.fillStyle = palette.base;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 1, 7, 4, 0, 0, TAU);
  ctx.fillStyle = palette.cheek;
  ctx.fill();
  ctx.restore();

  ctx.save();
  ctx.translate(18, -12);
  ctx.rotate(0.52);
  ctx.beginPath();
  ctx.ellipse(0, 0, 12, 7.5, 0, 0, TAU);
  ctx.fillStyle = palette.base;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(0, 1, 6.5, 3.8, 0, 0, TAU);
  ctx.fillStyle = palette.cheek;
  ctx.fill();
  ctx.restore();

  // Horns
  ctx.fillStyle = palette.horn;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-13, -18);
  ctx.quadraticCurveTo(-22, -34, -9, -34);
  ctx.quadraticCurveTo(-8, -26, -2, -21);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(5, -21);
  ctx.quadraticCurveTo(11, -26, 12, -35);
  ctx.quadraticCurveTo(26, -34, 15, -18);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head base
  ctx.beginPath();
  ctx.ellipse(0, 0, 25, 22.5, 0, 0, TAU);
  ctx.fillStyle = palette.base;
  ctx.fill();

  // Head spot
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 21.5, 0, 0, TAU);
  ctx.clip();
  ctx.fillStyle = cow.index % 2 === 0 ? palette.spot : palette.spotAlt;
  ctx.beginPath();
  ctx.ellipse(-12, -12, 11, 8, -0.35, 0, TAU);
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.ellipse(0, 0, 25, 22.5, 0, 0, TAU);
  ctx.strokeStyle = outline;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Hair tuft
  ctx.fillStyle = palette.spot;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-8, -21);
  ctx.quadraticCurveTo(-4, -31, 1, -24);
  ctx.quadraticCurveTo(6, -32, 10, -20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Snout
  ctx.beginPath();
  ctx.ellipse(12, 10, 17, 12, 0, 0, TAU);
  ctx.fillStyle = palette.snout;
  ctx.fill();
  ctx.strokeStyle = outline;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.fillStyle = '#5c3424';
  ctx.beginPath();
  ctx.ellipse(7, 9.5, 2.3, 3.2, 0, 0, TAU);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(17, 9.5, 2.3, 3.2, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#7c4530';
  ctx.lineWidth = 2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(12, 13, 5, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // Blush cheek
  ctx.fillStyle = palette.cheek;
  ctx.globalAlpha = 0.58;
  ctx.beginPath();
  ctx.ellipse(-12, 7, 6.5, 4.2, 0, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Eyes (happy arcs while celebrating / grazing, otherwise big shiny eyes)
  if (finished || action === 'graze' || idle) {
    ctx.strokeStyle = '#2f2118';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(-7, -4, 4.5, Math.PI + 0.25, TAU - 0.25);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(7, -4, 4.5, Math.PI + 0.25, TAU - 0.25);
    ctx.stroke();
  } else {
    for (const ex of [-7, 7]) {
      ctx.fillStyle = '#2f2118';
      ctx.beginPath();
      ctx.arc(ex, -4, 4.8, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(ex - 1.5, -5.8, 1.6, 0, TAU);
      ctx.fill();
    }
  }

  // Head accessory: sunglasses
  if (look.headAccessory === 'sunglasses') {
    ctx.strokeStyle = '#16161f';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-25, -7);
    ctx.lineTo(-16, -4);
    ctx.moveTo(16, -4);
    ctx.lineTo(25, -7);
    ctx.stroke();
    rrPath(ctx, -17, -12, 17, 12, 5.5);
    ctx.fillStyle = '#242631';
    ctx.fill();
    ctx.strokeStyle = '#0c0d14';
    ctx.lineWidth = 2.2;
    ctx.stroke();
    rrPath(ctx, 2, -12, 17, 12, 5.5);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#0c0d14';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-1, -6);
    ctx.quadraticCurveTo(1, -8, 3, -6);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.lineWidth = 2.1;
    ctx.beginPath();
    ctx.moveTo(-12, -9);
    ctx.lineTo(-5, -9);
    ctx.moveTo(7, -9);
    ctx.lineTo(14, -9);
    ctx.stroke();
  }

  // Head accessory: cowboy hat
  if (look.headAccessory === 'cowboy') {
    ctx.fillStyle = '#b3733a';
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(-2, -22, 35, 9.5, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-21, -23);
    ctx.quadraticCurveTo(-20, -47, -2, -47);
    ctx.quadraticCurveTo(16, -47, 17, -23);
    ctx.closePath();
    ctx.fillStyle = '#c78748';
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.moveTo(-20, -30);
    ctx.quadraticCurveTo(-2, -25, 16, -30);
    ctx.lineTo(17, -24);
    ctx.quadraticCurveTo(-2, -19, -21, -24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe084';
    ctx.beginPath();
    ctx.arc(-2, -27, 2.7, 0, TAU);
    ctx.fill();
  }

  ctx.restore(); // head

  // Scarf / cowbell around the neck
  if (look.neckAccessory === 'scarf') {
    ctx.fillStyle = palette.accent;
    ctx.strokeStyle = outline;
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(12, -55);
    ctx.quadraticCurveTo(27, -42, 44, -51);
    ctx.lineTo(42, -41);
    ctx.quadraticCurveTo(27, -30, 9, -44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(38, -45);
    ctx.quadraticCurveTo(52, -44, 56, -33);
    ctx.quadraticCurveTo(45, -30, 38, -37);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 248, 232, 0.85)';
    for (const [dx, dy] of [
      [22, -45],
      [31, -44],
      [39, -42],
    ]) {
      ctx.beginPath();
      ctx.arc(dx, dy, 1.8, 0, TAU);
      ctx.fill();
    }
  } else if (look.neckAccessory === 'bell') {
    ctx.strokeStyle = '#5b3a2a';
    ctx.lineWidth = 6.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(10, -55);
    ctx.quadraticCurveTo(26, -42, 43, -51);
    ctx.stroke();
    ctx.strokeStyle = '#8b5e3c';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(10, -55);
    ctx.quadraticCurveTo(26, -42, 43, -51);
    ctx.stroke();
    ctx.fillStyle = '#ffd23f';
    ctx.strokeStyle = '#9c640c';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(27, -37, 8.6, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff6c8';
    ctx.beginPath();
    ctx.arc(24, -40, 2.2, 0, TAU);
    ctx.fill();
  }

  ctx.restore(); // body bob
  ctx.restore(); // cow transform
}

/* ------------------------------------------------------------------ */
/* Scene renderer                                                      */
/* ------------------------------------------------------------------ */

interface SceneParams {
  ctx: CanvasRenderingContext2D;
  dpr: number;
  phase: RuntimePhase;
  mode: RaceMode;
  cows: CowState[];
  camera: RuntimeState['camera'];
  timeSec: number;
  particles: Particle[];
  decor: Decor;
  fontFamily: string;
  dtReal: number;
}

function spawnParticle(particles: Particle[], particle: Particle): void {
  if (particles.length >= MAX_PARTICLES) return;
  particles.push(particle);
}

function drawWorldDecor(
  ctx: CanvasRenderingContext2D,
  decor: Decor,
  left: number,
  right: number,
  timeSec: number,
  layers: { bushes?: boolean; ground?: boolean } = { bushes: true, ground: true },
): void {
  // Bushes behind the fence
  if (layers.bushes !== false) {
    for (const bush of decor.bushes) {
      if (bush.x < left - 100 || bush.x > right + 100) continue;
      ctx.save();
      ctx.translate(bush.x, bush.y);
      ctx.scale(bush.scale, bush.scale);
      ctx.fillStyle = '#3f9950';
      ctx.beginPath();
      ctx.arc(-22, 4, 20, 0, TAU);
      ctx.arc(2, -8, 24, 0, TAU);
      ctx.arc(25, 5, 19, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#5ab567';
      ctx.beginPath();
      ctx.arc(-18, -1, 11, 0, TAU);
      ctx.arc(5, -15, 13, 0, TAU);
      ctx.arc(24, 0, 9, 0, TAU);
      ctx.fill();
      ctx.restore();
    }
  }
  if (layers.ground === false) return;

  // Mud puddles first (so flowers/grass keep their feet dry)
  for (const puddle of decor.puddles) {
    if (puddle.x < left - 150 || puddle.x > right + 150) continue;
    ctx.save();
    ctx.translate(puddle.x, puddle.y);
    ctx.scale(1, puddle.ry / puddle.rx);
    const grad = ctx.createRadialGradient(-puddle.rx * 0.25, -puddle.rx * 0.15, 4, 0, 0, puddle.rx);
    grad.addColorStop(0, '#b08255');
    grad.addColorStop(0.62, '#91633a');
    grad.addColorStop(1, '#744c2a');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, puddle.rx, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(88, 56, 30, 0.55)';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = 'rgba(214, 239, 255, 0.25)';
    ctx.beginPath();
    ctx.ellipse(-puddle.rx * 0.2, -puddle.rx * 0.28, puddle.rx * 0.3, puddle.rx * 0.14, -0.2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  // Small pebbles
  for (const pebble of decor.pebbles) {
    if (pebble.x < left || pebble.x > right) continue;
    ctx.fillStyle = pebble.color;
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(pebble.x, pebble.y, pebble.rx, pebble.rx * 0.55, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Grass tufts
  for (const tuft of decor.grass) {
    if (tuft.x < left - 30 || tuft.x > right + 30) continue;
    ctx.save();
    ctx.translate(tuft.x, tuft.y);
    ctx.scale(tuft.scale, tuft.scale);
    const sway = Math.sin(timeSec * 1.6 + tuft.phase) * 0.09;
    ctx.strokeStyle = '#2e8a44';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * 6, 0);
      ctx.quadraticCurveTo(i * 9 + sway * 14, -11, i * 13 + sway * 24, -19 - Math.abs(i) * 3);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(126, 205, 113, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(sway * 12, -13, sway * 18, -22);
    ctx.stroke();
    ctx.restore();
  }

  // Wildflowers
  for (const flower of decor.flowers) {
    if (flower.x < left - 30 || flower.x > right + 30) continue;
    ctx.save();
    ctx.translate(flower.x, flower.y);
    ctx.scale(flower.scale, flower.scale);
    const sway = Math.sin(timeSec * 1.9 + flower.phase) * 0.18;
    ctx.strokeStyle = '#2e8a44';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.quadraticCurveTo(sway * 12, -13, sway * 20, -23);
    ctx.stroke();
    ctx.translate(sway * 20, -23);
    ctx.fillStyle = flower.color;
    for (let p = 0; p < flower.petals; p++) {
      const angle = (p / flower.petals) * TAU + flower.phase;
      ctx.beginPath();
      ctx.ellipse(Math.cos(angle) * 6, Math.sin(angle) * 6, 4.6, 3.4, angle, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#8a4f0d';
    ctx.beginPath();
    ctx.arc(0, 0, 3.2, 0, TAU);
    ctx.fill();
    ctx.fillStyle = '#ffe27a';
    ctx.beginPath();
    ctx.arc(0, 0, 2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

function drawFence(ctx: CanvasRenderingContext2D, left: number, right: number): void {
  const startX = Math.floor((left - 140) / 116) * 116;
  const topY = TRACK_TOP - 46;
  // Rails
  ctx.fillStyle = '#c78b4c';
  ctx.strokeStyle = '#8d5a2b';
  ctx.lineWidth = 2.2;
  for (const railY of [TRACK_TOP - 30, TRACK_TOP - 14]) {
    rrPath(ctx, startX - 8, railY, right - left + 400, 7.5, 3.5);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = '#d59c5b';
  for (let x = startX; x <= right + 120; x += 116) {
    rrPath(ctx, x, topY, 13, 58, 4);
    ctx.fill();
    ctx.stroke();
    rrPath(ctx, x - 2.5, topY - 3, 18, 9, 4);
    ctx.fill();
    ctx.stroke();
  }
}

function drawStartAndFinish(ctx: CanvasRenderingContext2D, fontFamily: string): void {
  // Start line
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 6;
  ctx.setLineDash([16, 14]);
  ctx.beginPath();
  ctx.moveTo(0, TRACK_TOP + 8);
  ctx.lineTo(0, TRACK_BOTTOM - 6);
  ctx.stroke();
  ctx.setLineDash([]);

  const startBoardY = TRACK_TOP + 8;
  ctx.fillStyle = '#b07a3f';
  ctx.strokeStyle = '#6d4520';
  ctx.lineWidth = 2.5;
  rrPath(ctx, -48, startBoardY + 34, 8, 34, 3);
  ctx.fill();
  ctx.stroke();
  rrPath(ctx, 40, startBoardY + 34, 8, 34, 3);
  ctx.fill();
  ctx.stroke();
  rrPath(ctx, -72, startBoardY, 144, 38, 12);
  ctx.fillStyle = '#fff7e6';
  ctx.fill();
  ctx.strokeStyle = '#b07a3f';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#8a4f0d';
  ctx.font = `800 19px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('XUẤT PHÁT', 0, startBoardY + 20);

  // Finish line checkered strip
  const finishX = TRACK_LENGTH;
  const colW = 16;
  const rowH = 22;
  for (let row = 0, y = TRACK_TOP + 4; y < TRACK_BOTTOM - 4; row++, y += rowH) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = (row + col) % 2 === 0 ? '#2f3142' : 'rgba(255, 255, 255, 0.94)';
      ctx.fillRect(finishX - colW + col * colW, y, colW, Math.min(rowH, TRACK_BOTTOM - 4 - y));
    }
  }
  ctx.strokeStyle = 'rgba(47, 49, 66, 0.55)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(finishX - colW, TRACK_TOP + 4, colW * 2, TRACK_BOTTOM - 8);

  // Finish arch banner
  const boardY = TRACK_TOP + 14;
  const boardW = 208;
  const boardH = 48;
  const postBottom = boardY + boardH + 34;
  for (const px of [finishX - boardW / 2 + 16, finishX + boardW / 2 - 24]) {
    rrPath(ctx, px, boardY + boardH - 6, 9, postBottom - (boardY + boardH - 6), 4);
    ctx.fillStyle = '#c78748';
    ctx.fill();
    ctx.strokeStyle = '#6d4520';
    ctx.lineWidth = 2.6;
    ctx.stroke();
  }
  // Balloons tied to the poles
  const balloons = [
    { x: finishX - boardW / 2 + 20, y: boardY - 8, color: '#ff7d9c' },
    { x: finishX + boardW / 2 - 20, y: boardY - 12, color: '#ffd23f' },
    { x: finishX + boardW / 2 - 34, y: boardY - 4, color: '#76c9ff' },
  ];
  for (const balloon of balloons) {
    ctx.strokeStyle = 'rgba(90, 60, 30, 0.5)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(balloon.x, balloon.y + 14);
    ctx.lineTo(balloon.x - 2, balloon.y + 34);
    ctx.stroke();
    ctx.fillStyle = balloon.color;
    ctx.strokeStyle = 'rgba(74, 46, 26, 0.55)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(balloon.x, balloon.y, 11, 14, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.beginPath();
    ctx.ellipse(balloon.x - 3.5, balloon.y - 5, 2.8, 4, -0.3, 0, TAU);
    ctx.fill();
  }

  // Bunting flags
  for (let i = 0; i < 6; i++) {
    const fx = finishX - boardW / 2 + 8 + i * ((boardW - 16) / 6);
    ctx.fillStyle = ['#ff7d9c', '#ffd23f', '#76c9ff', '#7ddb8a', '#c5a3ff', '#ff9f5a'][i];
    ctx.beginPath();
    ctx.moveTo(fx, boardY - 6);
    ctx.lineTo(fx + 12, boardY - 6);
    ctx.lineTo(fx + 6, boardY + 5);
    ctx.closePath();
    ctx.fill();
  }

  rrPath(ctx, finishX - boardW / 2, boardY, boardW, boardH, 14);
  ctx.fillStyle = '#fffdf5';
  ctx.fill();
  ctx.strokeStyle = '#b07a3f';
  ctx.lineWidth = 4;
  ctx.stroke();

  // Mini checkered corners
  for (const cornerX of [finishX - boardW / 2 + 6, finishX + boardW / 2 - 26]) {
    for (let r = 0; r < 2; r++) {
      for (let c = 0; c < 2; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#2f3142' : '#ffffff';
        ctx.fillRect(cornerX + c * 10, boardY + 6 + r * 10, 10, 10);
      }
    }
  }

  ctx.fillStyle = '#d9483b';
  ctx.font = `900 29px ${fontFamily}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('VỀ ĐÍCH', finishX, boardY + boardH / 2 + 1);
  ctx.restore();
}

function drawParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
): void {
  for (const particle of particles) {
    const alpha = clamp(particle.life / particle.maxLife, 0, 1);
    if (particle.kind === 'dust') {
      ctx.globalAlpha = alpha * 0.68;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * (1.5 - alpha * 0.5), 0, TAU);
      ctx.fill();
    } else if (particle.kind === 'fire') {
      ctx.globalAlpha = alpha * 0.92;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.arc(particle.x, particle.y, particle.size * (0.55 + alpha * 0.65), 0, TAU);
      ctx.fill();
    } else {
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = particle.color;
      ctx.beginPath();
      ctx.ellipse(particle.x, particle.y, particle.size * 1.2, particle.size * 0.8, 0, 0, TAU);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}

function updateParticles(particles: Particle[], dtReal: number): void {
  if (!(dtReal > 0)) return;
  for (let i = particles.length - 1; i >= 0; i--) {
    const particle = particles[i];
    particle.life -= dtReal;
    if (particle.life <= 0) {
      particles.splice(i, 1);
      continue;
    }
    particle.x += particle.vx * dtReal;
    particle.y += particle.vy * dtReal;
    particle.vy += particle.gravity * dtReal;
  }
}

const BUBBLE_STYLES: Record<ChaosType, { fill: string; stroke: string; text: string }> = {
  sprint: { fill: '#fff7cf', stroke: '#f59e0b', text: '#8a4a06' },
  graze: { fill: '#ecfbe9', stroke: '#54ad63', text: '#1e632f' },
  mud: { fill: '#f7e8d7', stroke: '#8a5a32', text: '#5a3212' },
  bump: { fill: '#ffe4e9', stroke: '#f2506b', text: '#981b32' },
};

interface PlacedRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function overlapsAny(rect: PlacedRect, placed: PlacedRect[]): boolean {
  for (const other of placed) {
    if (
      rect.x < other.x + other.w &&
      rect.x + rect.w > other.x &&
      rect.y < other.y + other.h &&
      rect.y + rect.h > other.y
    ) {
      return true;
    }
  }
  return false;
}

function drawBubbleBox(
  ctx: CanvasRenderingContext2D,
  bubble: BubbleState,
  cx: number,
  cy: number,
  fontFamily: string,
  alpha: number,
): { w: number; h: number } {
  const fontSize = 19;
  ctx.font = `800 ${fontSize}px ${fontFamily}`;
  const textW = ctx.measureText(bubble.text).width;
  const w = textW + 26;
  const h = fontSize + 16;
  const style = BUBBLE_STYLES[bubble.kind] ?? BUBBLE_STYLES.bump;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  // Tail
  ctx.fillStyle = style.fill;
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = 2.8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-9, h / 2 - 2);
  ctx.lineTo(0, h / 2 + 11);
  ctx.lineTo(9, h / 2 - 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Main rounded bubble
  rrPath(ctx, -w / 2, -h / 2, w, h, 12);
  ctx.fillStyle = style.fill;
  ctx.fill();
  ctx.strokeStyle = style.stroke;
  ctx.lineWidth = 2.8;
  ctx.stroke();
  // Cover the tail seam
  ctx.fillStyle = style.fill;
  ctx.fillRect(-7, h / 2 - 4, 14, 5);
  // Text
  ctx.fillStyle = style.text;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(bubble.text, 0, 1);
  ctx.restore();
  return { w, h };
}

function drawTagBox(
  ctx: CanvasRenderingContext2D,
  cow: CowState,
  cx: number,
  cy: number,
  fontFamily: string,
  finishedMedal: string | null,
): { w: number; h: number; rect: PlacedRect } {
  const fontSize = Math.round(clamp(15 + cow.scale * 2.6, 14, 19));
  const maxNameW = cow.scale < 0.65 ? 132 : 172;
  ctx.font = `800 ${fontSize}px ${fontFamily}`;
  const displayName = fitText(ctx, cow.name, maxNameW);
  const nameW = ctx.measureText(displayName).width;
  const medalW = finishedMedal ? fontSize + 4 : 0;
  const padX = 10;
  const w = padX * 2 + medalW + nameW;
  const h = fontSize + 12;
  const rect: PlacedRect = { x: cx - w / 2, y: cy - h / 2, w, h };

  ctx.save();
  ctx.shadowColor = 'rgba(74, 46, 26, 0.22)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 3;
  rrPath(ctx, rect.x, rect.y, w, h, h / 2);
  ctx.fillStyle = 'rgba(255, 253, 246, 0.95)';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = cow.look.palette.accent;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  let cursor = rect.x + padX;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  if (finishedMedal) {
    ctx.font = `800 ${fontSize}px ${fontFamily}`;
    ctx.fillText(finishedMedal, cursor, cy + 1);
    cursor += medalW;
  }
  ctx.font = `800 ${fontSize}px ${fontFamily}`;
  ctx.fillStyle = '#3a2416';
  ctx.fillText(displayName, cursor, cy + 1);
  ctx.restore();
  return { w, h, rect };
}

function renderScene(params: SceneParams): void {
  const { ctx, dpr, phase, mode, cows, camera, timeSec, particles, decor, fontFamily, dtReal } = params;
  const zoom = Math.max(0.5, camera.zoom);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, W, H);

  // Screen-space sky + clouds + hills
  drawSky(ctx, camera, timeSec);

  // World transform
  ctx.save();
  ctx.translate(W / 2, Y_ANCHOR);
  ctx.scale(zoom, zoom);
  ctx.translate(-camera.centerX, -camera.centerY);

  const left = camera.centerX - W / (2 * zoom) - 80;
  const right = camera.centerX + W / (2 * zoom) + 80;
  const fieldTop = TRACK_TOP - 24;

  // Far pasture fill — starts at the horizon so the parallax sky stays visible.
  const field = ctx.createLinearGradient(0, fieldTop, 0, TRACK_BOTTOM + 60);
  field.addColorStop(0, '#95dc7c');
  field.addColorStop(0.3, '#76ca64');
  field.addColorStop(1, '#3f9748');
  ctx.fillStyle = field;
  ctx.fillRect(left - 200, fieldTop, right - left + 400, TRACK_BOTTOM - fieldTop + 360);

  drawWorldDecor(ctx, decor, left, right, timeSec, { bushes: true, ground: false });
  drawFence(ctx, left, right);

  // Track surface
  const trackGrad = ctx.createLinearGradient(0, TRACK_TOP, 0, TRACK_BOTTOM);
  trackGrad.addColorStop(0, '#8fdd68');
  trackGrad.addColorStop(0.45, '#67c45a');
  trackGrad.addColorStop(1, '#4ca750');
  ctx.fillStyle = trackGrad;
  ctx.fillRect(left, TRACK_TOP, right - left, TRACK_BOTTOM - TRACK_TOP);
  // Soft highlight at the top edge
  ctx.fillStyle = 'rgba(214, 248, 169, 0.55)';
  ctx.fillRect(left, TRACK_TOP, right - left, 5);

  // Mowing stripes (scroll with the world, reinforcing speed)
  const stripeStart = Math.floor((left - 200) / 170) * 170;
  for (let x = stripeStart; x < right + 170; x += 170) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.065)';
    ctx.fillRect(x, TRACK_TOP + 5, 85, TRACK_BOTTOM - TRACK_TOP - 5);
  }
  const bottomShade = ctx.createLinearGradient(0, TRACK_BOTTOM - 110, 0, TRACK_BOTTOM);
  bottomShade.addColorStop(0, 'rgba(31, 95, 42, 0)');
  bottomShade.addColorStop(1, 'rgba(31, 95, 42, 0.16)');
  ctx.fillStyle = bottomShade;
  ctx.fillRect(left, TRACK_BOTTOM - 110, right - left, 110);

  // Puddles, grass tufts, wildflowers and pebbles on top of the pasture
  drawWorldDecor(ctx, decor, left, right, timeSec, { bushes: false, ground: true });

  drawStartAndFinish(ctx, fontFamily);

  // Update & spawn particles (visual-only)
  updateParticles(particles, dtReal);
  const visibleCows: { cow: CowState; x: number; y: number; scale: number; index: number }[] = [];
  for (const cow of cows) {
    const x = cowWorldX(cow);
    if (x < left - 180 || x > right + 180) continue;
    visibleCows.push({ cow, x, y: cow.laneY + cow.yJitter, scale: cow.scale, index: cow.index });
  }
  const emitting = phase === 'racing' || phase === 'finished';
  if (emitting && dtReal > 0) {
    for (const entry of visibleCows) {
      const { cow, x, y, scale } = entry;
      if (cow.finishTimeMs !== null) continue;
      if (cow.action === 'sprint') {
        if (Math.random() < dtReal * 52) {
          spawnParticle(particles, {
            x: x - (36 + Math.random() * 24) * scale,
            y: y - (8 + Math.random() * 12) * scale,
            vx: -(60 + Math.random() * 90) * scale,
            vy: -(18 + Math.random() * 36) * scale,
            life: 0.45 + Math.random() * 0.25,
            maxLife: 0.7,
            size: (6 + Math.random() * 7) * scale,
            color: Math.random() < 0.5 ? '#f4e4c6' : '#e8d0a6',
            kind: 'dust',
            gravity: -10,
          });
        }
        if (Math.random() < dtReal * 30) {
          spawnParticle(particles, {
            x: x - (42 + Math.random() * 18) * scale,
            y: y - (28 + Math.random() * 34) * scale,
            vx: -(50 + Math.random() * 90) * scale,
            vy: -(40 + Math.random() * 80) * scale,
            life: 0.3 + Math.random() * 0.22,
            maxLife: 0.52,
            size: (5 + Math.random() * 5) * scale,
            color: Math.random() < 0.5 ? '#ff9f3a' : '#ffd23f',
            kind: 'fire',
            gravity: -40,
          });
        }
      } else if (cow.action === 'mud') {
        if (Math.random() < dtReal * 28) {
          spawnParticle(particles, {
            x: x + (Math.random() * 46 - 26) * scale,
            y: y - (4 + Math.random() * 8) * scale,
            vx: (Math.random() * 120 - 60) * scale,
            vy: -(70 + Math.random() * 90) * scale,
            life: 0.4 + Math.random() * 0.28,
            maxLife: 0.68,
            size: (4 + Math.random() * 4) * scale,
            color: Math.random() < 0.5 ? '#7b5230' : '#a3764a',
            kind: 'mud',
            gravity: 460,
          });
        }
      }
    }
  }

  drawParticles(ctx, particles);

  // Cows sorted back-to-front (top lanes first, then same-lane order by progress)
  const sortedCows = [...visibleCows].sort(
    (a, b) => a.y - b.y || a.cow.progress - b.cow.progress || a.cow.index - b.cow.index,
  );
  for (const entry of sortedCows) {
    drawCow(ctx, {
      cow: entry.cow,
      x: entry.x,
      y: entry.y,
      timeSec,
      idle: phase === 'idle',
      finished: entry.cow.finishTimeMs !== null,
    });
  }

  // Labels: crisp name tags first, then bubbles anchored to their cow's tag.
  const placed: PlacedRect[] = [];
  const labelEntries = visibleCows.map((entry) => {
    const { cow } = entry;
    const isTop = cow.progress > 0.9;
    const priority = (cow.bubble ? 500 : 0) + (isTop ? 60 : 0) + (cow.index < 4 ? 10 : 0) + (1 - cow.progress) * 5;
    return { ...entry, priority };
  });
  const labelOrder = [...labelEntries].sort((a, b) => b.priority - a.priority || a.y - b.y || a.index - b.index);
  const tagFontSize = (scale: number) => Math.round(clamp(15 + scale * 2.6, 14, 19));
  const bubbleH = 19 + 16;
  const showAllTags = labelEntries.length <= 10;
  const tagRects = new Map<number, PlacedRect>();

  // 1. Name tags
  for (const entry of labelOrder) {
    const { cow, x, y, scale } = entry;
    const fontSize = tagFontSize(scale);
    const maxNameW = scale < 0.65 ? 132 : 172;
    ctx.font = `800 ${fontSize}px ${fontFamily}`;
    const displayName = fitText(ctx, cow.name, maxNameW);
    const nameW = ctx.measureText(displayName).width;
    const medal = cow.place !== null && cow.place <= 3 ? ['🥇', '🥈', '🥉'][cow.place - 1] : null;
    const medalW = medal ? fontSize + 4 : 0;
    const w = 20 + medalW + nameW;
    const h = fontSize + 12;
    const baseY = y - 132 * scale;
    const offsets: { dx: number; dy: number }[] = [
      { dx: 0, dy: 0 },
      { dx: -(w * 0.62), dy: 0 },
      { dx: w * 0.62, dy: 0 },
      { dx: 0, dy: -(h + 5) },
      { dx: -(w * 0.62), dy: -(h + 5) },
      { dx: w * 0.62, dy: -(h + 5) },
      { dx: 0, dy: -2 * (h + 5) },
    ];
    let chosen: PlacedRect | null = null;
    for (const offset of offsets) {
      const rect: PlacedRect = { x: x + offset.dx - w / 2, y: baseY + offset.dy - h / 2, w, h };
      if (!overlapsAny(rect, placed)) {
        chosen = rect;
        break;
      }
    }
    if (!chosen) {
      if (!showAllTags) continue;
      chosen = { x: x - w / 2, y: baseY - h / 2, w, h };
    }
    tagRects.set(cow.index, chosen);
    drawTagBox(ctx, cow, chosen.x + w / 2, chosen.y + h / 2, fontFamily, medal);
    placed.push(chosen);
  }

  // 2. Speech bubbles, always hovering just above their own tag.
  for (const entry of labelOrder) {
    const { cow, x, y, scale } = entry;
    if (!cow.bubble) continue;
    const fallbackH = tagFontSize(scale) + 12;
    const ownTag = tagRects.get(cow.index);
    const tagTop = ownTag ? ownTag.y : y - 132 * scale - fallbackH / 2;
    ctx.font = `800 19px ${fontFamily}`;
    const textW = ctx.measureText(cow.bubble.text).width;
    const bubbleW = textW + 26;
    const baseCenterY = tagTop - bubbleH / 2 - 13;
    const candidates: { dx: number; dy: number }[] = [
      { dx: 0, dy: 0 },
      { dx: -(bubbleW * 0.55), dy: 0 },
      { dx: bubbleW * 0.55, dy: 0 },
      { dx: 0, dy: -(bubbleH + 8) },
      { dx: 0, dy: -2 * (bubbleH + 8) },
    ];
    let chosen: PlacedRect | null = null;
    let chosenCx = x;
    for (const candidate of candidates) {
      const cy = baseCenterY + candidate.dy;
      const rect: PlacedRect = { x: x + candidate.dx - bubbleW / 2, y: cy - bubbleH / 2 - 4, w: bubbleW, h: bubbleH + 17 };
      if (!overlapsAny(rect, placed)) {
        chosen = rect;
        chosenCx = x + candidate.dx;
        break;
      }
    }
    if (!chosen) continue;
    const alpha = clamp(cow.bubble.remainingMs / 170, 0, 1);
    const cy = chosen.y + 4 + bubbleH / 2;
    drawBubbleBox(ctx, cow.bubble, chosenCx, cy, fontFamily, clamp(alpha, 0.15, 1));
    placed.push(chosen);
  }

  ctx.restore(); // world transform

  // ------------------------------------------------------------------
  // Top mini progress HUD (screen-space)
  // ------------------------------------------------------------------
  drawHud(ctx, phase, mode, cows, fontFamily);
}

function drawHud(
  ctx: CanvasRenderingContext2D,
  phase: RuntimePhase,
  mode: RaceMode,
  cows: CowState[],
  fontFamily: string,
): void {
  const panelX = 100;
  const panelY = 14;
  const panelW = 1080;
  const panelH = 68;

  ctx.save();
  ctx.shadowColor = 'rgba(74, 46, 26, 0.24)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  rrPath(ctx, panelX, panelY, panelW, panelH, 22);
  ctx.fillStyle = 'rgba(255, 253, 246, 0.95)';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.strokeStyle = '#e2c694';
  ctx.lineWidth = 2.4;
  ctx.stroke();

  // Left block
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#9a6a2f';
  ctx.font = `800 13px ${fontFamily}`;
  ctx.fillText('🏁 ĐƯỜNG ĐUA', panelX + 24, panelY + 22);

  const leader =
    cows.length > 0
      ? cows.reduce((best, cow) => (cow.progress > best.progress ? cow : best), cows[0])
      : null;
  ctx.fillStyle = '#3a2416';
  ctx.font = `800 17px ${fontFamily}`;
  let leaderText = 'Sẵn sàng xuất phát!';
  if (phase === 'countdown') leaderText = 'Chuẩn bị… ỤM BÒ!';
  else if (leader) {
    if (phase === 'idle' && leader.progress <= 0.0001) leaderText = 'Sẵn sàng xuất phát!';
    else if (phase === 'finished' && leader.finishTimeMs !== null) leaderText = `Quán quân: ${fitText(ctx, leader.name, 150)}`;
    else leaderText = `Dẫn đầu: ${fitText(ctx, leader.name, 150)}`;
  }
  ctx.fillText(leaderText, panelX + 24, panelY + 46);

  // Right block
  ctx.textAlign = 'right';
  ctx.fillStyle = '#3a2416';
  ctx.font = `800 15px ${fontFamily}`;
  const finishedCount = cows.filter((cow) => cow.finishTimeMs !== null).length;
  ctx.fillText(`Về đích ${finishedCount}/${cows.length}`, panelX + panelW - 22, panelY + 23);
  ctx.fillStyle = '#866a52';
  ctx.font = `700 12.5px ${fontFamily}`;
  ctx.fillText(mode === 'winner' ? 'Chọn quán quân' : 'Xếp hạng toàn bộ', panelX + panelW - 22, panelY + 45);

  // Progress bar
  const barX = panelX + 250;
  const barW = panelW - 250 - 190;
  const barY = panelY + 28;
  const barH = 13;
  rrPath(ctx, barX, barY, barW, barH, barH / 2);
  ctx.fillStyle = '#f0e2c7';
  ctx.fill();
  ctx.strokeStyle = '#e0c797';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // track markers
  if (phase !== 'idle' && cows.length > 0) {
    const markerR = cows.length > 24 ? 3.4 : cows.length > 10 ? 4.4 : 5.6;
    const sortedMarkers = [...cows].sort((a, b) => a.progress - b.progress || a.index - b.index);
    for (const cow of sortedMarkers) {
      const mx = barX + clamp(cow.progress, 0, 1) * barW;
      ctx.beginPath();
      ctx.arc(mx, barY + barH / 2, markerR, 0, TAU);
      ctx.fillStyle = cow.look.palette.accent;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }
    if (leader) {
      const lx = barX + clamp(leader.progress, 5 / barW, 1) * barW;
      ctx.beginPath();
      ctx.arc(lx, barY + barH / 2, markerR + 2.6, 0, TAU);
      ctx.fillStyle = leader.look.palette.accent;
      ctx.fill();
      ctx.strokeStyle = '#3a2416';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(lx, barY + barH / 2, 1.8, 0, TAU);
      ctx.fill();
    }
  }

  // Finish flag at the end of the bar
  const flagSize = 5.5;
  const flagX = barX + barW + 14;
  const flagY = panelY + 25;
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#2f3142' : '#ffffff';
      ctx.fillRect(flagX + c * flagSize, flagY + r * flagSize, flagSize, flagSize);
    }
  }
  ctx.strokeStyle = '#b07a3f';
  ctx.lineWidth = 2;
  ctx.strokeRect(flagX, flagY, flagSize * 4, flagSize * 4);

  ctx.restore();
}

/* ------------------------------------------------------------------ */
/* React component                                                     */
/* ------------------------------------------------------------------ */

interface RaceCanvasProps {
  entries: CowEntry[];
  seed: number;
  activeRace: ActiveRace | null;
  idleHint?: string;
  onGo: () => void;
  onFinish: (results: RaceResults) => void;
}

/** Advance an engine through wall-clock elapsed time using the same slow-mo scaling as the live loop. */
function fastForwardEngine(engine: RaceEngine, realElapsedSeconds: number): void {
  let remaining = Math.max(0, realElapsedSeconds);
  const sliceSeconds = 1 / 30;
  let accumulator = 0;
  while (remaining > 0 && engine.phase === 'racing') {
    const slice = Math.min(sliceSeconds, remaining);
    remaining -= slice;
    const slowActive = engine.getSlowMotion().active;
    accumulator += slice * (slowActive ? 0.44 : 1);
    let steps = 0;
    while (accumulator >= SIM_STEP_SECONDS && steps < 8 && engine.phase === 'racing') {
      engine.step(SIM_STEP_SECONDS);
      accumulator -= SIM_STEP_SECONDS;
      steps += 1;
      engine.drainEvents();
    }
  }
}

export function RaceCanvas({
  entries,
  seed,
  activeRace,
  idleHint,
  onGo,
  onFinish,
}: RaceCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const runtimeRef = useRef<RuntimeState | null>(null);
  const engineRef = useRef<RaceEngine | null>(null);
  const activeRaceRef = useRef<ActiveRace | null>(activeRace);
  const entriesRef = useRef(entries);
  const seedRef = useRef(seed);
  const onGoRef = useRef(onGo);
  const onFinishRef = useRef(onFinish);
  const [countdown, setCountdown] = useState<CountdownState | null>(null);

  activeRaceRef.current = activeRace;
  entriesRef.current = entries;
  seedRef.current = seed;
  onGoRef.current = onGo;
  onFinishRef.current = onFinish;

  const getRuntime = (): RuntimeState => {
    if (!runtimeRef.current) runtimeRef.current = createRuntime();
    return runtimeRef.current;
  };

  // Start / reset a race whenever a new runId is provided.
  useEffect(() => {
    const rt = getRuntime();
    if (!activeRace) {
      engineRef.current = null;
      rt.phase = 'idle';
      rt.camera = { centerX: START_CENTER_X, centerY: CENTER_Y, zoom: 1 };
      rt.particles = [];
      rt.lastSoundAt = {};
      setCountdown(null);
      return;
    }

    const engine = new RaceEngine(activeRace.config);
    engineRef.current = engine;
    const now = performance.now();
    const nowEpoch = Date.now();
    const targetEpoch = activeRace.config.startAt ?? nowEpoch + 3000;
    const remainingMs = targetEpoch - nowEpoch;

    rt.runId = activeRace.runId;
    rt.lastFrame = now;
    rt.goSent = false;
    rt.overlayHideAt = null;
    rt.overlayCleared = true;
    rt.accumulator = 0;
    rt.slowTarget = 0;
    rt.particles = [];
    rt.finishSent = false;
    rt.finishedAt = null;
    rt.lastSoundAt = {};
    rt.camera = { centerX: START_CENTER_X, centerY: CENTER_Y, zoom: 1 };

    if (remainingMs >= 0) {
      // Synchronized countdown: align the "3" moment with the shared startAt
      // target so host and every viewer hit GO on the same beat.
      const elapsedMs = Math.max(0, Math.min(3000, 3000 - remainingMs));
      rt.phase = 'countdown';
      rt.countdownStart = now - elapsedMs;
      const step = Math.min(3, Math.max(1, 3 - Math.floor(elapsedMs / 1000)));
      rt.countdownStep = step;
      rt.overlayCleared = false;
      setCountdown({ id: activeRace.runId * 10 + step, text: String(step), kind: 'number' });
      sfx.countdownBeep(step as 3 | 2 | 1);
    } else {
      // Late joiner / reconnect during an active race: deterministically
      // fast-forward the engine through the elapsed race time (including the
      // cinematic slow-motion stretch) to join the exact same moment.
      const elapsedMs = Math.min(180_000, -remainingMs);
      fastForwardEngine(engine, elapsedMs / 1000);
      rt.phase = 'racing';
      rt.goSent = true;
      rt.countdownStep = 0;
      rt.overlayCleared = true;
      setCountdown(null);
      let leader = engine.cows[0];
      for (const cow of engine.cows) {
        if (cow.progress > leader.progress) leader = cow;
      }
      const leaderX = leader ? cowWorldX(leader) : 0;
      const camLeft = clamp(leaderX - W * 0.58, START_CAM_X, MAX_CAM_X);
      rt.camera = { centerX: camLeft + W / 2, centerY: CENTER_Y, zoom: 1 };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRace?.runId]);

  // Single RAF loop drives both the idle line-up preview and active races.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rt = getRuntime();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
    rt.fontFamily = window.getComputedStyle(document.body).fontFamily || 'system-ui, sans-serif';
    rt.lastFrame = performance.now();

    let rafId = 0;

    const playEvents = (events: RaceEvent[], now: number): void => {
      if (events.length === 0) return;
      for (const event of events) {
        const last = rt.lastSoundAt[event.type] ?? -99999;
        if (event.type === 'sprint') {
          if (now - last > 340) {
            rt.lastSoundAt.sprint = now;
            sfx.boost();
          }
        } else if (event.type === 'graze') {
          if (now - last > 520) {
            rt.lastSoundAt.graze = now;
            sfx.grassMunch();
          }
        } else if (event.type === 'mud') {
          if (now - last > 520) {
            rt.lastSoundAt.mud = now;
            sfx.mudSquelch();
          }
        } else if (event.type === 'bump') {
          if (now - last > 300) {
            rt.lastSoundAt.bump = now;
            sfx.bumpThud();
          }
        }
      }
    };

    const ensurePreview = (): void => {
      const currentEntries = entriesRef.current;
      const currentSeed = seedRef.current;
      const key = `${currentSeed}:${currentEntries.map((entry) => `${entry.id}|${entry.name}`).join('||')}`;
      if (rt.previewKey !== key) {
        rt.previewKey = key;
        rt.previewCows = createPreviewCows(currentEntries, currentSeed);
        rt.particles = [];
      }
    };

    const updateActiveCamera = (engine: RaceEngine, dtReal: number): void => {
      const cam = rt.camera;
      let targetCenterX = START_CENTER_X;
      let targetCenterY = CENTER_Y;
      let targetZoom = 1;

      if (rt.phase === 'finished') {
        targetCenterX = MAX_CENTER_X;
        targetCenterY = CENTER_Y;
        targetZoom = 1.03;
      } else {
        let leader = engine.cows[0];
        for (const cow of engine.cows) {
          if (cow.progress > leader.progress) leader = cow;
        }
        const leaderX = leader ? cowWorldX(leader) : 0;
        const camLeft = clamp(leaderX - W * 0.58, START_CAM_X, MAX_CAM_X);
        targetCenterX = camLeft + W / 2;
        targetCenterY = CENTER_Y;
        targetZoom = 1;

        if (rt.phase === 'racing') {
          const slow = engine.getSlowMotion();
          if (slow.active) {
            targetCenterX = slow.focusX;
            targetCenterY = clamp(slow.focusY - 8, 452, 536);
            targetZoom = 1.27;
          }
        }
      }

      const zoomLerp = 1 - Math.exp(-dtReal * (targetZoom > cam.zoom ? 6.2 : 2.4));
      cam.zoom = lerp(cam.zoom, targetZoom, zoomLerp);
      const posLerp = 1 - Math.exp(-dtReal * 4.8);
      cam.centerX = lerp(cam.centerX, targetCenterX, posLerp);
      cam.centerY = lerp(cam.centerY, targetCenterY, 1 - Math.exp(-dtReal * 4.2));
    };

    const frame = (now: number): void => {
      const dtReal = Math.min(0.05, Math.max(0.001, (now - rt.lastFrame) / 1000));
      rt.lastFrame = now;
      rt.idleClock += dtReal;

      const active = activeRaceRef.current;
      const engine = engineRef.current;

      if (!active || !engine) {
        rt.phase = 'idle';
        rt.camera = { centerX: START_CENTER_X, centerY: CENTER_Y, zoom: 1 };
        ensurePreview();
        const decor = getDecor(seedRef.current);
        renderScene({
          ctx,
          dpr,
          phase: 'idle',
          mode: 'winner',
          cows: rt.previewCows,
          camera: rt.camera,
          timeSec: rt.idleClock,
          particles: rt.particles,
          decor,
          fontFamily: rt.fontFamily,
          dtReal: 0,
        });
      } else {
        const decor = getDecor(active.config.seed);

        if (rt.phase === 'countdown') {
          const elapsed = (now - rt.countdownStart) / 1000;
          if (elapsed >= 3) {
            if (!rt.goSent) {
              rt.goSent = true;
              rt.phase = 'racing';
              rt.overlayHideAt = now + 980;
              rt.overlayCleared = false;
              setCountdown({ id: rt.runId * 10, text: 'ỤM BÒ!', kind: 'go' });
              sfx.goBeep();
              sfx.moo('excited', { delay: 0.16, gain: 0.72 });
              onGoRef.current();
            }
          } else {
            const step = 3 - Math.floor(elapsed);
            if (step !== rt.countdownStep && step >= 1 && step <= 3) {
              rt.countdownStep = step;
              setCountdown({ id: rt.runId * 10 + step, text: String(step), kind: 'number' });
              sfx.countdownBeep(step as 3 | 2 | 1);
            }
          }
          updateActiveCamera(engine, dtReal);
          renderScene({
            ctx,
            dpr,
            phase: 'countdown',
            mode: engine.config.mode,
            cows: engine.cows,
            camera: rt.camera,
            timeSec: now / 1000,
            particles: rt.particles,
            decor,
            fontFamily: rt.fontFamily,
            dtReal: 0,
          });
        } else if (rt.phase === 'racing') {
          if (!rt.overlayCleared && rt.overlayHideAt !== null && now >= rt.overlayHideAt) {
            rt.overlayCleared = true;
            setCountdown(null);
          }
          const slow = engine.getSlowMotion();
          const timeScale = slow.active ? 0.44 : 1;
          rt.accumulator += dtReal * timeScale;
          let steps = 0;
          while (rt.accumulator >= SIM_STEP_SECONDS && steps < 14) {
            engine.step(SIM_STEP_SECONDS);
            rt.accumulator -= SIM_STEP_SECONDS;
            steps += 1;
            const events = engine.drainEvents();
            if (events.length > 0) playEvents(events, now);
            if (engine.phase === 'finished') {
              rt.accumulator = 0;
              break;
            }
          }
          if (engine.phase === 'finished') {
            rt.phase = 'finished';
            rt.finishedAt = now;
            if (!rt.finishSent) {
              rt.finishSent = true;
              const results = engine.results;
              if (results) onFinishRef.current(results);
            }
          }
          updateActiveCamera(engine, dtReal);
          renderScene({
            ctx,
            dpr,
            phase: rt.phase === 'finished' ? 'finished' : 'racing',
            mode: engine.config.mode,
            cows: engine.cows,
            camera: rt.camera,
            timeSec: now / 1000,
            particles: rt.particles,
            decor,
            fontFamily: rt.fontFamily,
            dtReal,
          });
        } else {
          // finished — keep the victory scene alive gently behind the modal
          updateActiveCamera(engine, dtReal);
          renderScene({
            ctx,
            dpr,
            phase: 'finished',
            mode: engine.config.mode,
            cows: engine.cows,
            camera: rt.camera,
            timeSec: now / 1000,
            particles: rt.particles,
            decor,
            fontFamily: rt.fontFamily,
            dtReal,
          });
        }
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const displayHint =
    idleHint ??
    (entries.length >= 2
      ? 'Sẵn sàng chưa? Bấm Bắt đầu đua để ỤM BÒ thôi! 🐄💨'
      : 'Thêm ít nhất 2 chú bò để mở đường đua nhé!');

  return (
    <div className="race-stage relative aspect-video w-full overflow-hidden rounded-[22px] border-2 border-[#c9b58f] bg-[#bfeaff] shadow-[inset_0_2px_0_rgba(255,255,255,0.45)] select-none">
      <canvas
        ref={canvasRef}
        className="block h-full w-full object-cover"
        role="img"
        aria-label="Đường đua bò: cả đàn bò đang tranh tài trên đồng cỏ xanh"
      />

      {countdown && (
        <div
          key={countdown.id}
          className="pointer-events-none absolute inset-0 grid place-items-center"
          aria-live="assertive"
        >
          <div className="animate-countdown-pop text-center">
            <span
              className={cn(
                'block whitespace-nowrap font-display font-extrabold leading-none',
                countdown.kind === 'go'
                  ? 'text-[17vw] text-[#fff6b8] sm:text-[124px]'
                  : 'text-[26vw] text-white sm:text-[168px]',
              )}
              style={{
                WebkitTextStroke: countdown.kind === 'go' ? '4px #b45309' : '4px #2a7a3d',
                textShadow: '0 8px 0 rgba(74, 46, 26, 0.35)',
              }}
            >
              {countdown.text}
            </span>
            {countdown.kind === 'go' && (
              <span className="mt-2 inline-block rounded-full border-2 border-[#f0cf93] bg-white/95 px-4 py-1 font-display text-base font-extrabold text-[#8a4f0d] shadow-[0_3px_0_#e2c694] sm:text-lg">
                Bò ơi… phi đi!!!
              </span>
            )}
          </div>
        </div>
      )}

      {!activeRace && (
        <div className="pointer-events-none absolute inset-x-0 bottom-3 flex justify-center px-3">
          <div className="flex max-w-[94%] items-center gap-1.5 rounded-full border-2 border-[#f0dcb6] bg-[#fffdf8]/95 px-3.5 py-1.5 text-[11px] font-extrabold text-brand-brown shadow-[0_3px_0_0_#e2c694] backdrop-blur sm:text-xs">
            <span className="shrink-0">🐄</span>
            <span className="truncate">{displayHint}</span>
          </div>
        </div>
      )}
    </div>
  );
}
