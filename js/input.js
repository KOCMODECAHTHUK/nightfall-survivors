/* Ввод: клавиатура + виртуальный джойстик на указателе (мышь/тач). */
"use strict";

class Input {
  constructor(canvas, onKey) {
    this.canvas = canvas;
    this.onKey = onKey || function () {};
    this.keys = Object.create(null);
    this.joy = { active: false, pointerId: null, baseX: 0, baseY: 0, dx: 0, dy: 0, max: 58 };
    this._vector = { x: 0, y: 0 };

    this._kd = (e) => {
      const code = e.code;
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) e.preventDefault();
      if (!e.repeat) this.onKey(code, e);
      this.keys[code] = true;
    };
    this._ku = (e) => { this.keys[e.code] = false; };

    this._pd = (e) => {
      if (!e.isPrimary) return;
      if (e.target !== this.canvas) return;
      this.joy.active = true;
      this.joy.pointerId = e.pointerId;
      this.joy.baseX = e.clientX;
      this.joy.baseY = e.clientY;
      this.joy.dx = 0;
      this.joy.dy = 0;
      this.canvas.setPointerCapture && this.canvas.setPointerCapture(e.pointerId);
    };
    this._pm = (e) => {
      if (!this.joy.active || e.pointerId !== this.joy.pointerId) return;
      let dx = e.clientX - this.joy.baseX;
      let dy = e.clientY - this.joy.baseY;
      const len = Math.hypot(dx, dy);
      const max = this.joy.max;
      if (len > max) { dx = (dx / len) * max; dy = (dy / len) * max; }
      this.joy.dx = dx;
      this.joy.dy = dy;
    };
    this._pu = (e) => {
      if (e.pointerId !== this.joy.pointerId) return;
      this.joy.active = false;
      this.joy.pointerId = null;
      this.joy.dx = 0;
      this.joy.dy = 0;
    };

    window.addEventListener("keydown", this._kd);
    window.addEventListener("keyup", this._ku);
    canvas.addEventListener("pointerdown", this._pd);
    window.addEventListener("pointermove", this._pm);
    window.addEventListener("pointerup", this._pu);
    window.addEventListener("pointercancel", this._pu);
    window.addEventListener("blur", () => { this.keys = Object.create(null); });
  }

  /** Нормализованный вектор движения. */
  move() {
    let x = 0, y = 0;
    const k = this.keys;
    if (k.KeyW || k.ArrowUp) y -= 1;
    if (k.KeyS || k.ArrowDown) y += 1;
    if (k.KeyA || k.ArrowLeft) x -= 1;
    if (k.KeyD || k.ArrowRight) x += 1;

    if (this.joy.active) {
      const len = Math.hypot(this.joy.dx, this.joy.dy);
      if (len > 6) {
        const power = Math.min(1, len / this.joy.max);
        x += (this.joy.dx / len) * power;
        y += (this.joy.dy / len) * power;
      }
    }

    const len = Math.hypot(x, y);
    if (len > 1) { x /= len; y /= len; }
    this._vector.x = x;
    this._vector.y = y;
    return this._vector;
  }

  reset() {
    this.keys = Object.create(null);
    this.joy.active = false;
    this.joy.pointerId = null;
    this.joy.dx = 0;
    this.joy.dy = 0;
  }

  dispose() {
    window.removeEventListener("keydown", this._kd);
    window.removeEventListener("keyup", this._ku);
    this.canvas.removeEventListener("pointerdown", this._pd);
    window.removeEventListener("pointermove", this._pm);
    window.removeEventListener("pointerup", this._pu);
    window.removeEventListener("pointercancel", this._pu);
  }
}
