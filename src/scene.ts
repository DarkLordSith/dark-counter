// =====================================================================
//  scene.ts — the 160×100 pixel scene: shop, junkyard, customers,
//  item icons and the animation loop. Everything is drawn with plain
//  rectangles; sprites are lists of [x, y, w, h, color] relative to an
//  anchor point.
// =====================================================================
import { appearanceFor, seededRandom } from './appearance';
import { BELL_AT, HOTSPOTS, LANDLORD_SEED, MAX_HEAT, SHOP_SIGN } from './data';
import { t } from './i18n';
import { clockOf } from './day';
import { day0Of, day0ShowsPlayer } from './day0';
import type { DigResult } from './economy';
import { heatMeterRects } from './heatmeter';
import { GLYPH_ADVANCE, GLYPHS, SIGN_TEXT_Y, signTextX } from './sign';
import { BELL_IDLE_ALPHA, bellSprite, HINTED, hitTest, isLive, PRESS_MS } from './hotspots';
import { patienceBarRects } from './patiencebar';
import { CHARACTER, COLOR, GLOW, ITEM_COLORS, JUNKYARD, MEANING, SHADE, SHOP } from './palette';
import { byId } from './dom';
import { decodeSprite, GROBOV_FACE_CROP, type Sprite, spriteRects } from './sprite';
import grobovPng from './sprites/grobov-32.png';
import { actor, COUNTER_X, DOOR_X, state } from './state';
import type { Appearance, CustomerLook, Hotspot, HotspotId, ItemType, JunkVisit, LandlordLook } from './types';

/** A filled rectangle relative to a sprite's anchor: [x, y, width, height, color]. */
type Rect = [number, number, number, number, string];

/* ---------- config ---------- */
const SCENE_W = 160;
const SCENE_H = 100;
const ICON_W = 28;
const ICON_H = 16;
const WALK_SPEED = 46; // px per second
const MAX_FRAME_DT = 0.05; // s, avoids jumps after a background tab
const DOOR_OPENS_AT_X = 104;
const DOOR_SPEED = 8;
const DOORWAY_LEFT_X = 118; // actor is clipped by the door frame beyond this x
const EXIT_MARGIN = 4;
const SCAN_DURATION_MS = 700;
const SIGN_FLICKER_CHANCE = 0.015;
const LAMP_FLICKER_CHANCE = 0.04;

/* ---------- drawing primitives ---------- */
const sceneCanvas = byId<HTMLCanvasElement>('scn');
let ctx = context2d(sceneCanvas);

function context2d(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const context = canvas.getContext('2d');
  if (!context) {
    throw new Error('Canvas 2D is not supported');
  }
  return context;
}

function fillRect(x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function fillRects(originX: number, originY: number, rects: Rect[]): void {
  for (const [x, y, w, h, color] of rects) {
    fillRect(originX + x, originY + y, w, h, color);
  }
}

function fillPolygon(color: string, points: [number, number][]): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(...points[0]);
  points.slice(1).forEach(point => ctx.lineTo(...point));
  ctx.closePath();
  ctx.fill();
}

function fillCircle(color: string, x: number, y: number, radius: number): void {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, 7);
  ctx.fill();
}

function withClip(x: number, y: number, w: number, h: number, draw: () => void): void {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  draw();
  ctx.restore();
}

/** 0/1 square wave with the given period. */
const flicker = (now: number, periodMs: number): number => (now / periodMs | 0) % 2;

/* ---------- customer sprites (anchor: horizontal center, top of scene + bob) ---------- */

function landlordSprite(look: LandlordLook, now: number, blink: boolean): Rect[] {
  return [
    // coat
    [-13, 40, 26, 31, look.jacket],
    [-15, 43, 30, 28, look.jacket],
    [5, 40, 10, 31, SHADE.shadow22],
    // shirt and tie
    [-3, 39, 6, 9, CHARACTER.landlordShirt],
    [-1, 40, 2, 10, CHARACTER.landlordRed],
    // lapels
    [-7, 40, 4, 12, CHARACTER.landlordLapel],
    [3, 40, 4, 12, CHARACTER.landlordLapel],
    // gold chain
    [-9, 53, 18, 1, COLOR.gold],
    [-7, 54, 14, 1, COLOR.gold],
    [-1, 55, 2, 2, COLOR.gold],
    [-9, 58, 3, 1, COLOR.dim],
    // neck and head
    [-3, 35, 6, 4, look.skin],
    [-6, 22, 12, 13, look.skin],
    [-5, 35, 10, 1, look.skin],
    [-7, 31, 1, 3, look.skin],
    [6, 31, 1, 3, look.skin],
    [3, 22, 3, 13, SHADE.shadow13],
    // eye and cyber monocle
    [-4, 28, 2, 1, blink ? SHADE.closedEye : CHARACTER.pupil],
    [1, 27, 4, 3, COLOR.steel],
    [2, 28, 2, 1, flicker(now, 600) ? look.eye : CHARACTER.landlordRed],
    // moustache
    [-4, 31, 8, 2, CHARACTER.landlordMoustache],
    [-5, 32, 2, 1, CHARACTER.landlordMoustache],
    [3, 32, 2, 1, CHARACTER.landlordMoustache],
    // hat
    [-10, 20, 20, 2, CHARACTER.landlordHat],
    [-6, 12, 12, 8, CHARACTER.landlordHat],
    [-6, 18, 12, 1, CHARACTER.landlordRed],
  ];
}

const HAIR_STYLES: ((look: CustomerLook) => Rect[])[] = [
  look => [[-5, 21, 10, 3, look.hair], [-6, 22, 1, 5, look.hair], [5, 22, 1, 5, look.hair]],
  look => [[-1, 17, 2, 6, look.hair], [-2, 19, 4, 3, look.hair]],
  look => [[-5, 21, 10, 3, look.hair], [-6, 22, 2, 4, look.hair], [4, 22, 2, 4, look.hair]],
  look => [[-7, 20, 14, 3, look.jdark], [-7, 23, 2, 13, look.jdark], [5, 23, 2, 13, look.jdark]], // hood
  look => [[-5, 21, 10, 3, look.hair], [-2, 18, 4, 3, look.hair]],
  look => [[-6, 20, 12, 4, look.trim], [-6, 23, 9, 1, COLOR.ink]], // cap
];

const ACCESSORIES: ((look: CustomerLook) => Rect[])[] = [
  () => [],
  look => [[-5, 27, 10, 2, look.eye], [-5, 27, 10, 1, SHADE.shine35]], // visor
  () => [[-5, 30, 10, 5, COLOR.line], [-4, 32, 8, 1, COLOR.sceneBg]], // mask
  look => [[0, 26, 4, 4, COLOR.line], [1, 28, 2, 1, look.eye]], // eyepiece
  () => [],
];

function humanoidSprite(look: CustomerLook, blink: boolean): Rect[] {
  const android = look.kind === 'android';
  const human = look.kind === 'human';
  const skin = android ? look.metal : look.skin;
  const collar = android ? look.metal2 : look.shirt;
  const rects: Rect[] = [];
  // back layer: hood or long hair
  if (human && look.style === 3) {
    rects.push([-8, 20, 16, 18, look.jdark]);
  }
  if (human && look.style === 2) {
    rects.push([-7, 22, 3, 15, look.hair], [4, 22, 3, 15, look.hair]);
  }
  // body
  rects.push(
    [-9, 39, 18, 1, look.jacket],
    [-11, 40, 22, 1, look.jacket],
    [-12, 41, 24, 30, look.jacket],
    [4, 41, 8, 30, SHADE.shadow16],
    [-8, 45, 1, 24, look.jdark],
    [7, 45, 1, 24, look.jdark],
    [-3, 39, 6, 4, collar],
    [-2, 43, 4, 1, collar],
    [0, 44, 1, 26, look.jdark],
  );
  if (look.pads) {
    rects.push([-12, 40, 5, 3, look.trim], [7, 40, 5, 3, look.trim]);
  }
  // neck and head
  rects.push(
    [-2, 35, 4, 4, skin],
    [-2, 35, 4, 1, SHADE.shadow25],
    [-4, 22, 8, 1, skin],
    [-5, 23, 10, 11, skin],
    [-4, 34, 8, 1, skin],
    [-6, 27, 1, 3, skin],
    [5, 27, 1, 3, skin],
    [3, 23, 2, 11, SHADE.shadow13],
  );
  if (android) {
    const eye = blink ? SHADE.closedEyeAndroid : look.eye;
    rects.push(
      [-5, 30, 10, 1, SHADE.shadow30],
      [0, 23, 1, 4, SHADE.shadow25],
      [-7, 26, 2, 5, look.metal2],
      [5, 26, 2, 5, look.metal2],
      [-3, 28, 2, 1, eye],
      [1, 28, 2, 1, eye],
      [-2, 32, 4, 1, COLOR.line],
      [-5, 23, 10, 1, SHADE.shine20],
    );
    return rects;
  }
  if (blink) {
    rects.push([-3, 28, 2, 1, SHADE.closedEye], [1, 28, 2, 1, SHADE.closedEye]);
  } else {
    rects.push([-3, 28, 2, 1, CHARACTER.eyeWhite], [-2, 28, 1, 1, CHARACTER.pupil], [1, 28, 2, 1, CHARACTER.eyeWhite], [1, 28, 1, 1, CHARACTER.pupil]);
  }
  rects.push(
    [-3, 26, 2, 1, look.hair], // brows
    [1, 26, 2, 1, look.hair],
    [0, 29, 1, 2, SHADE.shadow18], // nose
    [-1, 32, 3, 1, CHARACTER.mouth], // mouth
  );
  rects.push(...HAIR_STYLES[look.style](look));
  rects.push(...ACCESSORIES[look.acc](look));
  return rects;
}

function boxBotSprite(look: CustomerLook, now: number, blink: boolean): Rect[] {
  return [
    // body and shoulders
    [-11, 39, 22, 32, look.metal],
    [4, 39, 7, 32, SHADE.shadow18],
    [-14, 39, 5, 5, look.metal2],
    [9, 39, 5, 5, look.metal2],
    [-12, 41, 1, 1, COLOR.ink],
    [11, 41, 1, 1, COLOR.ink],
    // chest panel
    [-6, 44, 12, 9, COLOR.ink],
    [-4, 46, 2, 2, flicker(now, 500) ? COLOR.cyan : CHARACTER.botLedOff],
    [0, 46, 2, 2, COLOR.amber],
    [-4, 50, 8, 1, COLOR.green],
    [-9, 56, 1, 1, look.metal2],
    [8, 56, 1, 1, look.metal2],
    // neck
    [-3, 34, 2, 5, look.metal2],
    [1, 34, 2, 5, look.metal2],
    // head and screen face
    [-7, 21, 14, 13, look.metal],
    [-7, 21, 14, 1, SHADE.shine25],
    [3, 22, 4, 12, SHADE.shadow15],
    [-5, 24, 10, 6, SHOP.screenDark],
    blink ? [-4, 27, 3, 1, look.eye] : [-4, 26, 3, 2, look.eye],
    blink ? [1, 27, 3, 1, look.eye] : [1, 26, 3, 2, look.eye],
    // grille mouth
    [-4, 31, 8, 1, COLOR.ink],
    [-3, 32, 1, 1, COLOR.ink],
    [0, 32, 1, 1, COLOR.ink],
    [3, 32, 1, 1, COLOR.ink],
    // ears and antenna
    [-8, 25, 1, 5, look.metal2],
    [7, 25, 1, 5, look.metal2],
    [0, 16, 1, 5, look.metal2],
    [-1, 15, 3, 2, flicker(now, 700) ? look.eye : COLOR.line],
  ];
}

function domeBotSprite(look: CustomerLook, now: number): Rect[] {
  const rects: Rect[] = [
    // arms
    [-13, 42, 3, 26, look.metal2],
    [10, 42, 3, 26, look.metal2],
    // body
    [-9, 40, 18, 31, look.metal],
    [-10, 44, 20, 24, look.metal],
    [3, 40, 7, 31, SHADE.shadow18],
  ];
  for (let x = -9; x < 9; x += 4) {
    rects.push([x, 53, 2, 2, COLOR.amber]);
  }
  const eyeShift = Math.round(Math.sin(now / 700) * 3);
  rects.push(
    [-4, 37, 8, 3, look.metal2],
    // dome head
    [-3, 19, 6, 1, look.metal],
    [-5, 20, 10, 1, look.metal],
    [-6, 21, 12, 2, look.metal],
    [-7, 23, 14, 14, look.metal],
    [-4, 21, 3, 1, SHADE.shine40],
    [3, 23, 4, 14, SHADE.shadow15],
    // scanning eye
    [-6, 27, 12, 4, COLOR.ink],
    [-1 + eyeShift, 28, 3, 2, look.eye],
    [-5, 33, 10, 1, look.metal2],
  );
  return rects;
}

function drawCustomer(centerX: number, bob: number, look: Appearance, now: number): void {
  const blink = (now % 4200) < 140;
  let rects: Rect[];
  if (look.kind === 'landlord') {
    rects = landlordSprite(look, now, blink);
  } else if (look.kind === 'human' || look.kind === 'android') {
    rects = humanoidSprite(look, blink);
  } else if (look.kind === 'box') {
    rects = boxBotSprite(look, now, blink);
  } else {
    rects = domeBotSprite(look, now);
  }
  fillRects(centerX, bob, rects);
}

/** Hands resting on the counter, drawn over the item. */
function drawHands(centerX: number, look: Appearance): void {
  const rects: Rect[] = [];
  const handXs = [-18, 11];
  if (look.kind === 'human' || look.kind === 'landlord') {
    if (look.kind === 'landlord') {
      rects.push([-17, 69, 4, 1, COLOR.gold]); // ring
    }
    handXs.forEach(x => rects.push(
      [x, 64, 7, 3, look.jacket],
      [x, 67, 7, 3, look.skin],
      [x + 1, 66, 6, 1, look.skin],
      [x + 2, 68, 1, 2, SHADE.shadow20],
      [x + 4, 68, 1, 2, SHADE.shadow20],
    ));
  } else {
    const metal = look.kind === 'android' ? look.metal : look.metal2;
    const sleeve = look.kind === 'android' ? look.jacket : metal;
    handXs.forEach(x => rects.push(
      [x + 1, 63, 5, 4, sleeve],
      [x, 67, 7, 3, metal],
      [x, 69, 1, 1, COLOR.ink],
      [x + 3, 69, 1, 1, COLOR.ink],
      [x + 6, 69, 1, 1, COLOR.ink],
      [x + 1, 67, 5, 1, SHADE.shine20],
    ));
  }
  fillRects(centerX, 0, rects);
}

/* ---------- pixel font for the shop sign (glyphs: sign.ts) ---------- */
function drawPixelText(text: string, x: number, y: number, color: string): void {
  [...text].forEach((char, index) => {
    const glyph = GLYPHS[char];
    if (!glyph) {
      return;
    }
    glyph.forEach((row, rowY) => [...row].forEach((bit, colX) => {
      if (bit === '1') {
        fillRect(x + index * GLYPH_ADVANCE + colX, y + rowY, 1, 1, color);
      }
    }));
  });
}

/* ---------- item sprites (anchor: horizontal center, bottom) ---------- */

/** Item icons by type; a type without an entry is drawn without an icon. */
const ITEM_SPRITES: Partial<Record<ItemType, (now: number) => Rect[]>> = {
  comm: () => [
    [-3, -10, 6, 10, ITEM_COLORS.commBody],
    [-2, -9, 4, 6, COLOR.cyan],
    [-2, -9, 4, 1, ITEM_COLORS.glassShine],
    [-1, -2, 2, 1, ITEM_COLORS.light],
    [2, -12, 1, 2, ITEM_COLORS.light],
  ],
  battery: now => [
    [-6, -6, 12, 6, ITEM_COLORS.batteryBody],
    [6, -4, 1, 2, ITEM_COLORS.batteryTerminal],
    [-5, -5, Math.max(1, Math.floor((now / 400) % 5) + 1) * 2, 4, COLOR.green], // charge level
    [-6, -6, 12, 1, SHADE.shine20],
  ],
  servo: () => [
    [-5, -7, 10, 7, ITEM_COLORS.mid],
    [-2, -9, 4, 2, ITEM_COLORS.light],
    [-1, -5, 2, 2, COLOR.amber],
    [3, -7, 2, 7, SHADE.shadow20],
    [-7, -3, 2, 2, ITEM_COLORS.dark],
    [5, -3, 2, 2, ITEM_COLORS.dark],
  ],
  cutter: now => [
    [-9, -4, 13, 4, ITEM_COLORS.mid],
    [-8, -1, 3, 1, ITEM_COLORS.dark],
    [-7, 0, 2, 0, ITEM_COLORS.dark],
    [4, -3, 4, 2, ITEM_COLORS.dark],
    [8, -3, 1, 2, flicker(now, 200) ? COLOR.red : ITEM_COLORS.cutterLedOff],
    [-9, -4, 13, 1, SHADE.shine20],
  ],
  visor: () => [
    [-8, -3, 1, 2, ITEM_COLORS.dark],
    [7, -3, 1, 2, ITEM_COLORS.dark],
    [-7, -4, 14, 3, ITEM_COLORS.dark],
    [-6, -4, 12, 2, COLOR.cyan],
    [-6, -4, 5, 1, ITEM_COLORS.glassShine],
  ],
  drone: () => [
    [-3, -4, 6, 4, ITEM_COLORS.mid],
    [-9, -6, 6, 1, ITEM_COLORS.light],
    [3, -6, 6, 1, ITEM_COLORS.light],
    [-7, -5, 1, 3, ITEM_COLORS.dark],
    [6, -5, 1, 3, ITEM_COLORS.dark],
    [-1, -3, 2, 1, COLOR.red],
  ],
  chip: now => {
    const rects: Rect[] = [
      [-4, -6, 8, 6, ITEM_COLORS.chipBoard],
      [-2, -4, 4, 2, ITEM_COLORS.chipDie],
    ];
    for (let pin = 0; pin < 4; pin++) {
      rects.push([-4 + pin * 2 + 1, -7, 1, 1, COLOR.gold], [-4 + pin * 2 + 1, 0, 1, 0, COLOR.gold]);
    }
    rects.push([2, -2, 1, 1, flicker(now, 300) ? COLOR.green : ITEM_COLORS.chipBoard]);
    return rects;
  },
  arm: () => [
    [-11, -4, 8, 4, ITEM_COLORS.light],
    [-3, -4, 6, 3, ITEM_COLORS.mid],
    [-3, -3, 1, 1, COLOR.cyan],
    [3, -5, 3, 5, ITEM_COLORS.light],
    [6, -5, 2, 1, ITEM_COLORS.light],
    [6, -2, 2, 1, ITEM_COLORS.light],
    [-11, -1, 8, 1, SHADE.shadow25],
  ],
  // task 40: the new goods, the same style (≈ 20×12, anchored at the bottom centre)
  ration: () => [
    [-5, -6, 10, 6, ITEM_COLORS.crate],
    [-5, -6, 10, 1, SHADE.shine20],
    [-3, -4, 6, 2, ITEM_COLORS.paper],
    [4, -6, 1, 6, SHADE.shadow20],
  ],
  water: () => [
    [-4, -9, 8, 9, ITEM_COLORS.mid],
    [-2, -11, 3, 2, ITEM_COLORS.dark],
    [-3, -6, 6, 4, COLOR.cyan],
    [-3, -6, 6, 1, ITEM_COLORS.glassShine],
    [3, -9, 1, 9, SHADE.shadow20],
  ],
  lamp: now => [
    [-2, -8, 4, 8, ITEM_COLORS.mid],
    [-3, -10, 6, 2, ITEM_COLORS.light],
    [-2, -11, 4, 1, flicker(now, 500) ? ITEM_COLORS.gold : ITEM_COLORS.light],
    [-1, -5, 2, 2, ITEM_COLORS.dark],
  ],
  antirad: () => [
    [-3, -8, 6, 8, ITEM_COLORS.paper],
    [-3, -10, 6, 2, COLOR.amber],
    [-1, -6, 2, 3, COLOR.amber],
    [2, -8, 1, 8, SHADE.shadow20],
  ],
  medkit: () => [
    [-2, -8, 4, 1, ITEM_COLORS.dark],
    [-6, -7, 12, 7, ITEM_COLORS.paper],
    [-1, -6, 2, 5, COLOR.red],
    [-3, -4, 6, 1, COLOR.red],
    [-6, -1, 12, 1, SHADE.shadow20],
  ],
  stims: () => [
    [-10, -2, 2, 1, ITEM_COLORS.light],
    [-8, -3, 10, 2, ITEM_COLORS.light],
    [-6, -3, 6, 2, COLOR.green],
    [2, -4, 1, 4, ITEM_COLORS.dark],
    [3, -3, 3, 2, ITEM_COLORS.dark],
  ],
  shocker: now => [
    [-9, -3, 12, 3, ITEM_COLORS.dark],
    [3, -4, 4, 5, ITEM_COLORS.mid],
    [7, -4, 1, 1, flicker(now, 150) ? COLOR.cyan : ITEM_COLORS.light],
    [7, -1, 1, 1, flicker(now, 150) ? ITEM_COLORS.light : COLOR.cyan],
    [-9, -3, 12, 1, SHADE.shine20],
  ],
  needler: () => [
    [-6, -7, 11, 3, ITEM_COLORS.mid],
    [-6, -4, 3, 4, ITEM_COLORS.dark],
    [5, -6, 2, 1, ITEM_COLORS.dark],
    [-2, -4, 2, 1, ITEM_COLORS.dark],
    [-6, -7, 11, 1, SHADE.shine20],
  ],
  railgun: () => [
    [-11, -6, 20, 3, ITEM_COLORS.mid],
    [-11, -6, 20, 1, ITEM_COLORS.light],
    [-1, -8, 6, 1, COLOR.cyan],
    [-9, -3, 4, 3, ITEM_COLORS.dark],
    [-2, -3, 2, 2, ITEM_COLORS.dark],
    [9, -5, 2, 1, COLOR.cyan],
  ],
  eye: now => [
    [-4, -7, 8, 6, ITEM_COLORS.light],
    [-3, -6, 6, 4, ITEM_COLORS.chipDie],
    [-1, -5, 2, 2, flicker(now, 700) ? COLOR.red : ITEM_COLORS.cutterLedOff],
    [4, -5, 3, 1, ITEM_COLORS.dark],
  ],
  badge: () => [
    [-5, -8, 10, 8, ITEM_COLORS.cloth],
    [-4, -7, 8, 6, ITEM_COLORS.dark],
    [-2, -6, 4, 4, ITEM_COLORS.gold],
    [-1, -5, 2, 2, ITEM_COLORS.cloth],
  ],
  model: () => [
    [-6, -7, 6, 2, ITEM_COLORS.mid],
    [-8, -5, 14, 3, ITEM_COLORS.light],
    [6, -4, 2, 1, ITEM_COLORS.light],
    [-2, -4, 4, 1, COLOR.cyan],
    [-10, -3, 3, 2, ITEM_COLORS.dark],
    [-5, -2, 6, 2, ITEM_COLORS.dark],
  ],
  coin: () => [
    [-3, -8, 6, 8, ITEM_COLORS.gold],
    [-4, -7, 8, 6, ITEM_COLORS.gold],
    [-2, -6, 3, 3, SHADE.shadow20],
    [2, -7, 2, 6, SHADE.shadow15],
  ],
};

/** The father's cassette player of Day 0 (task 51): not goods, so not in the catalog. */
const PLAYER_SPRITE: Rect[] = [
  [-7, -9, 14, 9, ITEM_COLORS.mid],
  [-7, -9, 14, 1, SHADE.shine20],
  [-5, -7, 10, 4, ITEM_COLORS.dark],
  [-3, -6, 2, 2, ITEM_COLORS.light],
  [1, -6, 2, 2, ITEM_COLORS.light],
  [-5, -2, 2, 1, COLOR.amber],
  [-2, -2, 2, 1, ITEM_COLORS.light],
  [1, -2, 2, 1, ITEM_COLORS.light],
  [6, -9, 1, 9, SHADE.shadow20],
];

function drawItem(type: string, centerX: number, bottomY: number, now: number, infected: boolean): void {
  if (type === 'player') {
    fillRects(centerX, bottomY, PLAYER_SPRITE);
    return;
  }
  const sprite = ITEM_SPRITES[type as ItemType];
  if (sprite) {
    fillRects(centerX, bottomY, sprite(now));
  }
  if (infected && flicker(now, 250)) {
    fillRect(centerX - 1, bottomY - 12, 2, 2, COLOR.red);
  }
}

/** Draws every <canvas data-ico> icon and <canvas data-face> portrait currently in the DOM. */
export function paintIcons(): void {
  document.querySelectorAll<HTMLCanvasElement>('canvas[data-ico]').forEach(canvas => {
    const sceneCtx = ctx;
    ctx = context2d(canvas);
    ctx.clearRect(0, 0, ICON_W, ICON_H);
    drawItem(canvas.dataset.ico ?? '', ICON_W / 2, ICON_H - 2, 0, canvas.dataset.inf === '1');
    ctx = sceneCtx;
  });
  paintFaces();
}

/** Mini portrait (V2.3, until "Графика v1"): the head of the customer's own sprite in a 24×24 frame. */
export const FACE_SIZE = 24;
/** Sprite y at the top of the frame: the head and the collar (sprite rows 18–41). */
const FACE_TOP = 18;

/* ---------- PNG sprites (#23, task 39) ---------- */
/** Sprites decoded from PNG so far; a missing one is drawn by code (still loading or failed). */
const pngSprites: { grobov?: Sprite } = {};

/**
 * PNG → offscreen canvas → getImageData → token indices (src/sprite.ts). A color outside
 * palette A or a semi-transparent pixel is skipped with one warning per sprite; a load error
 * leaves the sprite missing, so the code portrait stays and the game goes on.
 */
function loadPngSprite(name: keyof typeof pngSprites, url: string): void {
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement('canvas');
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const context = canvas.getContext('2d');
    if (!context) {
      return;
    }
    context.drawImage(image, 0, 0);
    const { sprite, unknown, semi } = decodeSprite(canvas.width, canvas.height, context.getImageData(0, 0, canvas.width, canvas.height).data);
    if (unknown.length || semi.length) {
      const first = [...unknown, ...semi][0];
      console.warn(`sprite ${name}: ${unknown.length} pixels outside palette A, ${semi.length} semi-transparent, skipped (first at ${first.x},${first.y} ${first.hex} a=${first.a})`);
    }
    pngSprites[name] = sprite;
    paintFaces();
  };
  image.onerror = () => console.warn(`sprite ${name}: ${url} did not load, drawing it by code`);
  image.src = url;
}

loadPngSprite('grobov', grobovPng);

/** Draws every <canvas data-face="seed"> portrait currently in the DOM. */
function paintFaces(): void {
  document.querySelectorAll<HTMLCanvasElement>('canvas[data-face]').forEach(canvas => {
    const sceneCtx = ctx;
    ctx = context2d(canvas);
    const seed = Number(canvas.dataset.face);
    if (seed === LANDLORD_SEED && pngSprites.grobov) {
      // transparent PNG pixels show the window's panel color
      fillRect(0, 0, FACE_SIZE, FACE_SIZE, COLOR.panel);
      fillRects(-GROBOV_FACE_CROP.x, -GROBOV_FACE_CROP.y, spriteRects(pngSprites.grobov));
    } else {
      fillRect(0, 0, FACE_SIZE, FACE_SIZE, SHOP.wall);
      drawCustomer(FACE_SIZE / 2, -FACE_TOP, appearanceFor(seed), 0);
    }
    ctx = sceneCtx;
  });
}

/* ---------- shop ---------- */
// The window starts at x = 7 (V1.4 fix: x 0–5 is the wanted-level plate), so its glass is 48 wide.
const WINDOW_GLASS_W = 48;
const STARS = Array.from({ length: 26 }, () => ({
  x: Math.random() * 48,
  y: Math.random() * 28,
  speed: 0.6 + Math.random() * 2.2,
  bright: Math.random() < 0.25,
}));

function drawBackWall(): void {
  fillRect(0, 0, SCENE_W, SCENE_H, COLOR.sceneBg);
  for (let x = 0; x < SCENE_W; x += 20) {
    fillRect(x, 0, 1, 68, SHOP.wallSeam);
  }
  fillRect(0, 46, SCENE_W, 1, SHOP.wallSeam);
  for (let x = 10; x < SCENE_W; x += 20) {
    fillRect(x, 3, 1, 1, SHOP.wallRivet);
    fillRect(x, 43, 1, 1, SHOP.wallRivet);
  }
}

/** Porthole with drifting stars, a planet and a passing ship. */
function drawWindow(seconds: number): void {
  fillRect(7, 7, 52, 34, SHOP.wall);
  fillRect(9, 9, WINDOW_GLASS_W, 30, SHOP.space);
  withClip(9, 9, WINDOW_GLASS_W, 30, () => {
    STARS.forEach(star => {
      const x = ((star.x - seconds * star.speed) % WINDOW_GLASS_W + WINDOW_GLASS_W) % WINDOW_GLASS_W;
      fillRect(9 + x, 9 + star.y, 1, 1, star.bright ? COLOR.fg : SHOP.starDim);
    });
    fillCircle(SHOP.planetShadow, 52, 44, 15);
    fillCircle(SHOP.planet, 50, 46, 13);
    fillRect(34, 34, 26, 1, GLOW.planetRing);
    const shipProgress = (seconds % 15) / 15;
    if (shipProgress < 0.6) {
      const x = shipProgress / 0.6 * 64 - 8;
      fillRect(9 + x, 17, 6, 1, COLOR.dim);
      fillRect(9 + x + 2, 16, 2, 1, COLOR.dim);
      fillRect(9 + x - 1, 17, 1, 1, COLOR.amber);
    }
  });
  fillRect(11, 11, 1, 7, SHADE.shine07);
}

function drawShelves(seconds: number): void {
  // shelves start at x = 7, right of the wanted-level plate; boxes moved 2 px right with them
  fillRect(7, 50, 52, 2, COLOR.line);
  ([[9, SHOP.shelfBoxSlate, 8, 6], [19, SHOP.shelfBoxBrown, 6, 8], [27, SHOP.shelfBoxGreen, 10, 5], [40, SHOP.shelfBoxPurple, 7, 7], [49, SHOP.shelfBoxSlate, 9, 4]] as const)
    .forEach(([x, color, w, h]) => fillRect(x, 50 - h, w, h, color));
  fillRect(29, 46, 2, 1, (seconds * 2 | 0) % 3 ? COLOR.green : SHOP.shelfLedGreenOff);
  fillRect(51, 47, 1, 1, (seconds * 1.3 | 0) % 2 ? COLOR.red : SHOP.shelfLedRedOff);
  fillRect(7, 60, 52, 2, COLOR.line);
  ([[11, COLOR.line, 12, 5], [26, SHOP.shelfBoxSlate, 6, 7], [36, COLOR.steel, 14, 4], [52, SHOP.shelfBoxPurple, 6, 6]] as const)
    .forEach(([x, color, w, h]) => fillRect(x, 60 - h, w, h, color));
}

function drawDoorway(): void {
  fillRect(118, 8, 40, 60, SHOP.wall);
  fillRect(122, 12, 32, 56, SHOP.doorway);
  fillRect(122, 12, 32, 2, GLOW.doorway);
}

/** Neon sign ("ЛАВКА 7Б" / "SHOP 7B", task 37) and the ceiling lamp. Off at night, flickers by day. */
function drawSignAndLamp(night: boolean): void {
  const brightness = night ? 0 : (Math.random() < SIGN_FLICKER_CHANCE ? 0.3 : 1);
  fillRect(SHOP_SIGN.x, SHOP_SIGN.y, SHOP_SIGN.w, SHOP_SIGN.h, COLOR.ink);
  fillRect(SHOP_SIGN.x + 1, SHOP_SIGN.y + 1, SHOP_SIGN.w - 2, SHOP_SIGN.h - 2, GLOW.sign(brightness));
  const sign = t('app.sign');
  drawPixelText(sign, signTextX(sign), SIGN_TEXT_Y, night ? SHOP.signOff : brightness < 1 ? SHOP.signDim : COLOR.cyan);
  fillRect(77, 0, 6, 2, COLOR.line);
  if (!night) {
    fillPolygon(GLOW.shopLamp, [[78, 2], [82, 2], [112, 68], [48, 68]]);
  }
}

function drawWalkingActor(look: Appearance, now: number): void {
  const walking = actor.phase === 'in' || actor.phase === 'out';
  const bob = walking ? flicker(now, 140) : flicker(now, 900);
  ctx.save();
  if (actor.x > DOORWAY_LEFT_X) {
    ctx.beginPath();
    ctx.rect(122, 0, 38, SCENE_H);
    ctx.clip();
  }
  drawCustomer(Math.round(actor.x), bob, look, now);
  ctx.restore();
}

function doorLightColor(): string {
  if (actor.phase === 'in' || actor.phase === 'out') {
    return COLOR.green;
  }
  return state.phase === 'shop' && state.slot < state.cn && !state.over ? COLOR.amber : COLOR.red;
}

function drawSlidingDoor(): void {
  const panelWidth = 16 * (1 - actor.doorOpen);
  fillRect(122, 12, panelWidth, 56, SHOP.doorPanel);
  fillRect(154 - panelWidth, 12, panelWidth, 56, SHOP.doorPanel);
  if (panelWidth > 1) {
    fillRect(122 + panelWidth - 1, 12, 1, 56, SHOP.panelEdge);
    fillRect(154 - panelWidth, 12, 1, 56, SHOP.panelEdge);
  }
  fillRect(118, 8, 4, 60, SHOP.wall);
  fillRect(154, 8, 4, 60, SHOP.wall);
  fillRect(132, 9, 12, 2, doorLightColor());
}

function drawCounter(seconds: number, now: number): void {
  fillRect(0, 68, SCENE_W, 32, SHOP.counter);
  fillRect(0, 68, SCENE_W, 2, SHOP.panelEdge);
  fillRect(0, 68, SCENE_W, 1, SHOP.counterHighlight);
  for (let x = 4; x < SCENE_W; x += 26) {
    fillRect(x, 75, 22, 20, SHOP.counterPanel);
    fillRect(x, 75, 22, 1, SHOP.counterPanelEdge);
  }
  fillRect(0, 97, SCENE_W, 3, SHOP.counterBase);
  for (let x = 0; x < SCENE_W; x += 8) {
    fillRect(x, 97, 4, 1, GLOW.counterHazard);
  }
  // card reader
  fillRect(18, 64, 12, 4, COLOR.line);
  fillRect(19, 65, 3, 2, COLOR.cyan);
  fillRect(26, 63, 2, 1, COLOR.steel);
  // terminal with scrolling lines
  fillRect(112, 52, 24, 15, COLOR.line);
  fillRect(114, 54, 20, 11, SHOP.screenDark);
  for (let line = 0; line < 3; line++) {
    fillRect(116, 56 + line * 3, 6 + ((seconds * 3 + line * 5) | 0) % 10, 1, COLOR.cyan);
  }
  fillRect(122, 67, 4, 1, COLOR.line);
  drawBell(now);
}

/** The bell (V2.1): faded when there is no one to call, pressed for PRESS_MS after a tap. */
function drawBell(now: number): void {
  const bell = HOTSPOTS.find(spot => spot.id === 'bell');
  const live = bell ? isLive(bell, state, actor, 'touch') : false;
  ctx.save();
  ctx.globalAlpha = live ? 1 : BELL_IDLE_ALPHA;
  fillRects(BELL_AT.x, BELL_AT.y, [...bellSprite(isPressed('bell', now))]);
  ctx.restore();
}

function drawScanLine(now: number): void {
  const progress = (now - actor.scanStart) / SCAN_DURATION_MS;
  if (progress >= 0 && progress < 1) {
    const y = 56 + progress * 12;
    fillRect(66, y, 28, 1, COLOR.cyan);
    fillRect(66, y - 1, 28, 1, GLOW.scanLine);
    fillRect(66, y + 1, 28, 1, GLOW.scanLine);
  }
}

function drawShop(now: number): void {
  const seconds = now / 1000;
  const night = state.phase === 'evening';
  drawBackWall();
  drawWindow(seconds);
  drawShelves(seconds);
  drawDoorway();
  drawSignAndLamp(night);
  const look = actor.phase !== 'empty' ? appearanceFor(actor.seed) : null;
  if (look) {
    drawWalkingActor(look, now);
  }
  drawSlidingDoor();
  drawCounter(seconds, now);
  if (look && actor.phase === 'idle') {
    drawHands(Math.round(actor.x), look);
    const customer = state.cust;
    // the wholesaler (task 36) puts nothing on the counter: his batch is in the pane
    if (customer && (customer.kind === 'sell' || customer.kind === 'buy') && customer.item) {
      drawItem(customer.item.t, COUNTER_X, 68, now, customer.item.k.flaw && customer.item.infected);
      drawScanLine(now);
    }
    const day0 = day0Of(state);
    if (day0 && day0ShowsPlayer(day0.s)) {
      drawItem('player', COUNTER_X, 68, now, false);
      drawScanLine(now);
    }
    if (customer && customer.kind !== 'rent') {
      fillRects(0, 0, patienceBarRects(customer.pat, customer.max, Math.round(actor.x), now, reducedMotion()));
    }
  }
  if (night) {
    fillRect(0, 0, SCENE_W, SCENE_H, SHOP.night);
  }
  // after the night shade: the wanted level and the hotspot hints stay readable in the evening
  drawHeatMeter(now);
  drawHotspots(now);
}

/** prefers-reduced-motion (V2.5): low patience does not blink then. Read every frame, so it follows the system setting live. */
const motionQuery = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
const reducedMotion = (): boolean => motionQuery?.matches ?? false;

/** Wanted level: a vertical meter on the left wall (shop) or the fence (junkyard). */
function drawHeatMeter(now: number): void {
  fillRects(0, 0, heatMeterRects(state.heat, MAX_HEAT, now));
}

/* ---------- hotspots (V2.1): first-day hints, mouse outline, tap flash, tooltip ---------- */

/** Last tapped hotspot: it flashes and (the bell) stays pressed for PRESS_MS. */
const press = { id: null as HotspotId | null, at: -Infinity };
/** Mouse over the scene: scene point and stage pixels (for the tooltip); null when the mouse is away. */
let hover: { x: number; y: number; px: number; py: number } | null = null;
/** First-day hints are on until the first hotspot tap (the profile flag, set by ui.ts). */
let hintsOn = false;

const isPressed = (id: HotspotId, now: number): boolean => press.id === id && now - press.at < PRESS_MS;

/** ui.ts after a hotspot tap: the object flashes, the bell goes down. */
export function pressHotspot(id: HotspotId): void {
  press.id = id;
  press.at = performance.now();
}

/** ui.ts from the profile: pulse the hotspots on day 1 until the first tap. */
export function setHotspotHints(on: boolean): void {
  hintsOn = on;
}

function strokeBox(x: number, y: number, w: number, h: number, color: string): void {
  fillRect(x, y, w, 1, color);
  fillRect(x, y + h - 1, w, 1, color);
  fillRect(x, y + 1, 1, h - 2, color);
  fillRect(x + w - 1, y + 1, 1, h - 2, color);
}

/** The live hotspot under the mouse, if any. */
const hovered = (): Hotspot | null => hover ? hitTest(hover.x, hover.y, state, actor, 'mouse') : null;

function drawHotspots(now: number): void {
  if (hintsOn && state.day === 1) {
    const alpha = 0.12 + 0.09 * (1 + Math.sin(now / 450));
    HOTSPOTS.filter(spot => HINTED.includes(spot.id) && isLive(spot, state, actor, 'touch'))
      .forEach(spot => strokeBox(spot.x, spot.y, spot.w, spot.h, GLOW.hotspotHint(alpha)));
  }
  const spot = hovered();
  if (spot?.action) {
    strokeBox(spot.x, spot.y, spot.w, spot.h, MEANING.action);
  }
  const tapped = HOTSPOTS.find(zone => zone.id === press.id);
  if (tapped && isPressed(tapped.id, now)) {
    fillRect(tapped.x, tapped.y, tapped.w, tapped.h, GLOW.hotspotFlash);
  }
}

const hotTip = byId('hottip');

/** Tooltip and cursor under the mouse; DOM is touched only when they change. */
function updatePointerUi(): void {
  const spot = state.where === 'junk' ? null : hovered();
  const onHeap = state.where === 'junk' && hover !== null && isOnHeapAt(hover.x, hover.y);
  const cursor = spot?.action || onHeap ? 'pointer' : '';
  if (sceneCanvas.style.cursor !== cursor) {
    sceneCanvas.style.cursor = cursor;
  }
  const text = spot && hover ? t(`hotspot.${spot.id}`, { n: state.heat, max: MAX_HEAT }) : '';
  hotTip.hidden = !text;
  if (!text || !hover) {
    return;
  }
  if (hotTip.textContent !== text) {
    hotTip.textContent = text;
  }
  // next to the cursor, inside the stage
  const stage = sceneCanvas.getBoundingClientRect();
  const left = Math.max(0, Math.min(hover.px + 12, stage.width - hotTip.offsetWidth));
  const top = hover.py + 16 + hotTip.offsetHeight > stage.height ? hover.py - hotTip.offsetHeight - 4 : hover.py + 16;
  hotTip.style.left = `${Math.round(left)}px`;
  hotTip.style.top = `${Math.round(Math.max(0, top))}px`;
}

function trackMouse(): void {
  sceneCanvas.addEventListener('pointermove', event => {
    if (event.pointerType !== 'mouse') {
      return;
    }
    const rect = sceneCanvas.getBoundingClientRect();
    const point = scenePoint(event.clientX, event.clientY);
    hover = { ...point, px: event.clientX - rect.left, py: event.clientY - rect.top };
  });
  sceneCanvas.addEventListener('pointerleave', () => {
    hover = null;
  });
}

/* ---------- junkyard ---------- */

/** The one junk heap (v2, v3): centre, base line, width and its height by stage (it thins with each dig). */
const HEAP = { x: 80, y: 94, w: 116, heights: [30, 24, 18, 12] };
const DIG_FX_MS = 450;

/** Last dig, for the shovel and the falling debris. */
const digFx = { at: -Infinity, kind: 'empty' as DigResult['kind'] };

/** Called by ui.ts after "Копать": starts the shovel / debris animation. */
export function playDigFx(kind: DigResult['kind']): void {
  digFx.at = performance.now();
  digFx.kind = kind;
}

/** Heap stage 0…3 by the share of the visit already dug. */
function heapStage(visit: JunkVisit): number {
  const total = visit.dp + visit.d;
  return total ? Math.min(HEAP.heights.length - 1, Math.floor(visit.dp / total * HEAP.heights.length)) : 0;
}

function drawHeap(visit: JunkVisit, now: number): void {
  const random = seededRandom(visit.s);
  const height = HEAP.heights[heapStage(visit)];
  const half = HEAP.w / 2;
  // mound silhouette
  for (let dx = -half; dx < half; dx += 2) {
    const k = dx / half;
    const columnHeight = Math.max(1, Math.round(height * (1 - k * k) + random() * 3));
    fillRect(HEAP.x + dx, HEAP.y - columnHeight, 2, columnHeight, (dx / 2) % 2 ? JUNKYARD.pileLight : JUNKYARD.pileDark);
  }
  // dug-out hollow on top: wider with depth
  if (visit.dp > 0) {
    const hollow = 6 + visit.dp * 4;
    fillRect(HEAP.x - hollow / 2, HEAP.y - height + 1, hollow, 3, JUNKYARD.pileDug);
  }
  // scattered junk: fewer pieces as the heap thins
  const pieces = 14 - heapStage(visit) * 3;
  for (let j = 0; j < pieces; j++) {
    const px = Math.round(HEAP.x - half * 0.7 + random() * HEAP.w * 0.7);
    const py = Math.round(HEAP.y - height * 0.8 + random() * height * 0.65);
    const kind = Math.floor(random() * 4);
    if (kind === 0) {
      fillRect(px, py, 4, 3, SHOP.panelEdge);
      fillRect(px + 1, py + 1, 2, 1, GLOW.scrapScreen);
    }
    if (kind === 1) {
      fillRect(px, py, 7, 1, COLOR.steel);
    }
    if (kind === 2) {
      fillRect(px, py, 3, 3, COLOR.sceneBg);
      fillRect(px + 1, py + 1, 1, 1, COLOR.steel);
    }
    if (kind === 3) {
      fillRect(px, py, 2, 4, JUNKYARD.rust);
      fillRect(px, py, 2, 1, JUNKYARD.rustLight);
    }
  }
  // occasional glint
  if ((now / 1000 % 3.2) < 0.15) {
    fillRect(HEAP.x - 10 + (visit.s % 21), HEAP.y - height + 4, 1, 1, JUNKYARD.glint);
  }
}

/** Shovel swing and debris sliding down the heap for DIG_FX_MS after a dig. */
function drawDigFx(visit: JunkVisit, now: number): void {
  const t = (now - digFx.at) / DIG_FX_MS;
  if (t < 0 || t > 1) {
    return;
  }
  const top = HEAP.y - HEAP.heights[heapStage(visit)];
  // shovel: rises out of the heap and tips to the right
  const lift = Math.round(Math.sin(t * Math.PI) * 8);
  const tip = Math.round(t * 6);
  fillRect(HEAP.x - 1 + tip, top - 10 - lift, 1, 9, JUNKYARD.rustLight);
  fillRect(HEAP.x - 2 + tip, top - 2 - lift, 3, 3, COLOR.steel);
  // debris: specks falling down both slopes
  for (let i = 0; i < 6; i++) {
    const side = i % 2 ? 1 : -1;
    const dx = side * (4 + i * 3 + t * 14);
    const dy = t * t * 18 + i;
    fillRect(Math.round(HEAP.x + dx), Math.round(top + dy), 1, 1, i % 3 ? JUNKYARD.pileSpeck : JUNKYARD.rustLight);
  }
  if (digFx.kind === 'rare' || digFx.kind === 'broken' || digFx.kind === 'parts') {
    fillRect(HEAP.x + tip, top - 14 - lift, 1, 1, JUNKYARD.glint); // a glint of the find
  }
}


function drawJunkyard(visit: JunkVisit, now: number): void {
  const seconds = now / 1000;
  // past midnight the sky is darker and the stars are thicker (task 16)
  const night = clockOf(state).night;
  fillRect(0, 0, SCENE_W, SCENE_H, night ? JUNKYARD.skyNight : JUNKYARD.sky);
  for (let i = 0; i < (night ? 34 : 20); i++) {
    fillRect((i * 37) % SCENE_W, (i * 13) % 30, 1, 1, i % 3 ? JUNKYARD.starDim : COLOR.dim);
  }
  // ceiling girders
  fillRect(0, 0, SCENE_W, 6, COLOR.sceneBg);
  for (let x = 0; x < SCENE_W; x += 16) {
    fillRect(x, 6, 2, 10, COLOR.sceneBg);
    fillRect(x + 2, 14, 12, 1, COLOR.sceneBg);
  }
  // distant junk hills
  for (let x = 0; x < SCENE_W; x += 4) {
    const h = 10 + Math.round(Math.sin(x * 0.13) * 6 + Math.sin(x * 0.37) * 4);
    fillRect(x, 52 - h, 4, h + 12, JUNKYARD.hills);
  }
  // street lamp
  const brightness = Math.random() < LAMP_FLICKER_CHANCE ? 0.3 : 1;
  fillRect(12, 20, 2, 44, COLOR.line);
  fillRect(10, 19, 8, 2, COLOR.line);
  fillRect(15, 21, 2, 1, brightness < 1 ? JUNKYARD.lampDim : COLOR.amber);
  fillPolygon(GLOW.junkLamp(brightness), [[14, 22], [18, 22], [50, 70], [0, 70]]);
  // ground and guard post
  fillRect(0, 60, SCENE_W, 40, JUNKYARD.ground);
  fillRect(0, 60, SCENE_W, 1, JUNKYARD.groundEdge);
  fillRect(146, 40, 10, 20, JUNKYARD.guardPost);
  fillRect(147, 42, 8, 3, COLOR.ink);
  fillRect(148, 43, 2, 1, (seconds | 0) % 2 ? COLOR.red : JUNKYARD.guardLedOff);
  drawHeap(visit, now);
  drawDigFx(visit, now);
  drawHeatMeter(now);
}

/** A page point (clientX / clientY) in scene pixels (160×100). */
export function scenePoint(clientX: number, clientY: number): { x: number; y: number } {
  const rect = sceneCanvas.getBoundingClientRect();
  return { x: (clientX - rect.left) / rect.width * SCENE_W, y: (clientY - rect.top) / rect.height * SCENE_H };
}

const isOnHeapAt = (x: number, y: number): boolean =>
  Math.abs(x - HEAP.x) < HEAP.w / 2 && y > HEAP.y - HEAP.heights[0] - 8 && y < HEAP.y + 4;

/** True when a click lands on the junk heap (a tap there digs, like "Копать"). */
export function isOnHeap(clientX: number, clientY: number): boolean {
  const { x, y } = scenePoint(clientX, clientY);
  return isOnHeapAt(x, y);
}

export function onSceneClick(handler: (event: MouseEvent) => void): void {
  sceneCanvas.addEventListener('click', handler);
}

/* ---------- animation loop ---------- */
let lastFrameTime = performance.now();
let onActorSettled: () => void = () => {};

/** Moves the actor; returns true when it reached the counter or left. */
function stepActor(dt: number): boolean {
  if (actor.phase === 'in') {
    actor.x -= WALK_SPEED * dt;
    if (actor.x <= COUNTER_X) {
      actor.x = COUNTER_X;
      actor.phase = 'idle';
      return true;
    }
  } else if (actor.phase === 'out') {
    actor.x += WALK_SPEED * dt;
    if (actor.x >= DOOR_X + EXIT_MARGIN) {
      actor.phase = 'empty';
      return true;
    }
  }
  return false;
}

function stepDoor(dt: number): void {
  const target = (actor.phase === 'in' || actor.phase === 'out') && actor.x > DOOR_OPENS_AT_X ? 1 : 0;
  actor.doorOpen += (target - actor.doorOpen) * Math.min(1, dt * DOOR_SPEED);
}

function frame(now: number): void {
  const dt = Math.min(MAX_FRAME_DT, (now - lastFrameTime) / 1000);
  lastFrameTime = now;
  if (stepActor(dt)) {
    onActorSettled();
  }
  stepDoor(dt);
  if (state.where === 'junk' && state.junk) {
    drawJunkyard(state.junk, now);
  } else {
    drawShop(now);
  }
  updatePointerUi();
  requestAnimationFrame(frame);
}

/** Starts the loop; `settled` is called when a customer arrives or leaves. */
export function startScene(settled: () => void): void {
  onActorSettled = settled;
  trackMouse();
  requestAnimationFrame(frame);
}
