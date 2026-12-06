/* Мелкие утилиты: математика, случайности, форматирование, spatial hash. */
"use strict";

const Utils = {
  clamp(v, a, b) { return v < a ? a : v > b ? b : v; },

  lerp(a, b, t) { return a + (b - a) * t; },

  rand(a, b) { return a + Math.random() * (b - a); },

  randInt(a, b) { return Math.floor(a + Math.random() * (b - a + 1)); },

  pick(arr) { return arr[(Math.random() * arr.length) | 0]; },

  shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  },

  dist2(ax, ay, bx, by) {
    const dx = bx - ax, dy = by - ay;
    return dx * dx + dy * dy;
  },

  angle(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); },

  /** Небольшой procedural shake, затухающий по времени. */
  shake(amount) { return (Math.random() - 0.5) * 2 * amount; },

  formatTime(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return String(m).padStart(2, "0") + ":" + String(r).padStart(2, "0");
  },

  formatNum(n) { return Math.round(n).toLocaleString("ru-RU"); },
};

/**
 * Равномерная сетка для быстрых запросов «кто рядом».
 * Перестраивается один раз за кадр, хранит ссылки на врагов.
 */
class SpatialGrid {
  constructor(worldW, worldH, cell) {
    this.cell = cell;
    this.cols = Math.ceil(worldW / cell);
    this.rows = Math.ceil(worldH / cell);
    this.buckets = new Array(this.cols * this.rows);
    for (let i = 0; i < this.buckets.length; i++) this.buckets[i] = [];
  }

  clear() {
    for (let i = 0; i < this.buckets.length; i++) {
      if (this.buckets[i].length) this.buckets[i].length = 0;
    }
  }

  insert(e) {
    const cx = Utils.clamp((e.x / this.cell) | 0, 0, this.cols - 1);
    const cy = Utils.clamp((e.y / this.cell) | 0, 0, this.rows - 1);
    this.buckets[cy * this.cols + cx].push(e);
  }

  /** Вызывает cb для всех врагов в радиусе (приблизительно, по клеткам). */
  query(x, y, radius, cb) {
    const c = this.cell;
    const x0 = Utils.clamp(((x - radius) / c) | 0, 0, this.cols - 1);
    const x1 = Utils.clamp(((x + radius) / c) | 0, 0, this.cols - 1);
    const y0 = Utils.clamp(((y - radius) / c) | 0, 0, this.rows - 1);
    const y1 = Utils.clamp(((y + radius) / c) | 0, 0, this.rows - 1);
    for (let cy = y0; cy <= y1; cy++) {
      const row = cy * this.cols;
      for (let cx = x0; cx <= x1; cx++) {
        const bucket = this.buckets[row + cx];
        for (let i = 0; i < bucket.length; i++) cb(bucket[i]);
      }
    }
  }
}
