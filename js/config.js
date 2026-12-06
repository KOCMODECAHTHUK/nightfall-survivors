/* NIGHTFALL — баланс и константы. Всё в одном месте, чтобы прототип было легко тюнить. */
"use strict";

const CFG = {
  world: { w: 3200, h: 3200 },
  runSeconds: 300,

  player: {
    radius: 15,
    speed: 188,
    baseHp: 100,
    pickup: 74,
    invulnAfterHit: 0.85,
    regen: 0,
  },

  camera: { lerp: 6.5 },

  spawn: {
    baseInterval: 1.1,
    minInterval: 0.16,
    rampSeconds: 230,
    maxAlive: 240,
    ringPad: 110,
  },

  xp: { base: 5, step: 2.6 },

  enemies: {
    bat:    { hp: 14,  speed: 138, dmg: 6,  r: 10, xp: 1, color: "#b06cff", weight: 46, minT: 0 },
    zombie: { hp: 34,  speed: 72,  dmg: 10, r: 13, xp: 1, color: "#63d68a", weight: 30, minT: 8 },
    wraith: { hp: 64,  speed: 98,  dmg: 13, r: 12, xp: 2, color: "#5fb4ff", weight: 18, minT: 45 },
    brute:  { hp: 150, speed: 58,  dmg: 18, r: 18, xp: 3, color: "#ff7a6b", weight: 11, minT: 95 },
  },

  boss: {
    hp: 900,
    speed: 60,
    dmg: 26,
    r: 30,
    xp: 24,
    interval: 60,
    names: ["СТРАЖ НОЧИ", "ПОЖИРАТЕЛЬ", "ХРАНИТЕЛЬ БЕЗДНЫ", "КОРОЛЬ ПЕПЛА"],
  },

  fx: {
    maxParticles: 420,
    maxTexts: 70,
  },
};
