// =====================================================================
//  appearance.ts — a customer's look from a seed. Pure: used both by the
//  rules (human or robot name) and by the scene (drawing).
// =====================================================================
import { DAY0, LANDLORD_SEED } from './data';
import { CHARACTER, COLOR, CUSTOMER_TONES } from './palette';
import type { Appearance, CustomerLook, LandlordLook } from './types';

/** Deterministic PRNG (Park–Miller) so a seed always gives the same result. */
export function seededRandom(seed: number): () => number {
  let value = seed % 2147483647;
  if (value <= 0) {
    value += 2147483646;
  }
  return () => (value = value * 16807 % 2147483647) / 2147483647;
}

function pickSeeded<T>(random: () => number, list: readonly T[]): T {
  return list[Math.floor(random() * list.length)];
}

const LANDLORD_LOOK: LandlordLook = {
  kind: 'landlord',
  skin: CHARACTER.landlordSkin,
  jacket: CHARACTER.landlordCoat,
  jdark: CHARACTER.landlordCoatDark,
  metal: COLOR.dim,
  metal2: COLOR.steel,
  eye: COLOR.red,
};

/** Yakov (task 51): always the same old mechanic — grey hair, work jacket, an eyepiece. */
const YAKOV_LOOK: CustomerLook = {
  kind: 'human',
  skin: CUSTOMER_TONES.skins[0],
  hair: COLOR.dim,
  style: 0,
  jacket: CUSTOMER_TONES.jackets[0][0],
  jdark: CUSTOMER_TONES.jackets[0][1],
  shirt: CUSTOMER_TONES.shirts[0],
  trim: CUSTOMER_TONES.trims[0],
  eye: CUSTOMER_TONES.eyes[0],
  acc: 3,
  pads: true,
  metal: CUSTOMER_TONES.metals[0],
  metal2: CUSTOMER_TONES.darkMetals[0],
};

/** Customer look from a seed: kind 'human' | 'android' | 'box' | 'dome' | 'landlord'. */
export function appearanceFor(seed: number): Appearance {
  if (seed === LANDLORD_SEED) {
    return LANDLORD_LOOK;
  }
  if (seed === DAY0.yakovSeed) {
    return YAKOV_LOOK;
  }
  const random = seededRandom(seed);
  const kindRoll = random();
  // one roll picks the outfit (it used to be a hue): jacket pair, shirt and trim from the base colors
  const outfit = Math.floor(random() * 360);
  const { jackets, shirts, trims } = CUSTOMER_TONES;
  const [jacket, jdark] = jackets[outfit % jackets.length];
  return {
    kind: kindRoll < 0.6 ? 'human' : kindRoll < 0.74 ? 'android' : kindRoll < 0.88 ? 'box' : 'dome',
    skin: pickSeeded(random, CUSTOMER_TONES.skins),
    hair: pickSeeded(random, CUSTOMER_TONES.hairs),
    style: Math.floor(random() * 6),
    jacket,
    jdark,
    shirt: shirts[Math.floor(outfit / jackets.length) % shirts.length],
    trim: trims[Math.floor(outfit / (jackets.length * shirts.length)) % trims.length],
    eye: pickSeeded(random, CUSTOMER_TONES.eyes),
    acc: Math.floor(random() * 5),
    pads: random() < 0.45,
    metal: pickSeeded(random, CUSTOMER_TONES.metals),
    metal2: pickSeeded(random, CUSTOMER_TONES.darkMetals),
  };
}
