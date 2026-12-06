/* Рендер: Canvas 2D, всё рисуется кодом — без спрайтов и ассетов. */
"use strict";

class Renderer {
  constructor(canvas, game, input) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.game = game;
    this.input = input;
    this.dpr = 1;
    this.w = 0;
    this.h = 0;

    this._resize = () => this.resize();
    window.addEventListener("resize", this._resize);
    this.resize();

    /* звёзды для параллакса: фиксированные точки в долях экрана */
    this.stars = [];
    for (let i = 0; i < 140; i++) {
      this.stars.push({
        x: Math.random(),
        y: Math.random(),
        r: Utils.rand(0.4, 1.6),
        a: Utils.rand(0.15, 0.6),
        p: Utils.rand(0.04, 0.2),
      });
    }
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.dpr = dpr;
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
  }

  draw() {
    const ctx = this.ctx;
    const g = this.game;
    const w = this.w;
    const h = this.h;

    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    /* фон */
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, "#0c0818");
    bg.addColorStop(0.55, "#090612");
    bg.addColorStop(1, "#06040c");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    this.drawStars(ctx, w, h);

    const shakeX = g.shake > 0 ? Utils.shake(g.shake) : 0;
    const shakeY = g.shake > 0 ? Utils.shake(g.shake) : 0;
    const camX = g.cam.x - w / 2 + shakeX;
    const camY = g.cam.y - h / 2 + shakeY;

    ctx.save();
    ctx.translate(-camX, -camY);

    this.drawGrid(ctx, camX, camY, w, h);
    this.drawWorldEdge(ctx);
    this.drawGems(ctx, camX, camY, w, h);
    this.drawEnemies(ctx, camX, camY, w, h);
    this.drawBlades(ctx);
    this.drawPlayer(ctx);
    this.drawProjectiles(ctx);
    this.drawEffects(ctx);
    this.drawParticles(ctx);
    this.drawTexts(ctx);

    ctx.restore();

    this.drawVignette(ctx, w, h);
    this.drawJoystick(ctx);
  }

  drawStars(ctx, w, h) {
    const g = this.game;
    const t = g.time;
    ctx.save();
    for (const s of this.stars) {
      const px = ((s.x * w - g.cam.x * s.p) % w + w) % w;
      const py = ((s.y * h - g.cam.y * s.p) % h + h) % h;
      const tw = 0.65 + 0.35 * Math.sin(t * 1.6 + s.x * 40);
      ctx.globalAlpha = s.a * tw;
      ctx.fillStyle = "#cfc6ff";
      ctx.beginPath();
      ctx.arc(px, py, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawGrid(ctx, camX, camY, w, h) {
    const step = 96;
    const x0 = Math.floor(camX / step) * step;
    const y0 = Math.floor(camY / step) * step;

    ctx.save();
    ctx.lineWidth = 1;

    for (let x = x0; x < camX + w + step; x += step) {
      const major = Math.round(x / step) % 4 === 0;
      ctx.strokeStyle = major ? "rgba(140,105,220,0.13)" : "rgba(120,92,200,0.055)";
      ctx.beginPath();
      ctx.moveTo(x, camY);
      ctx.lineTo(x, camY + h);
      ctx.stroke();
    }
    for (let y = y0; y < camY + h + step; y += step) {
      const major = Math.round(y / step) % 4 === 0;
      ctx.strokeStyle = major ? "rgba(140,105,220,0.13)" : "rgba(120,92,200,0.055)";
      ctx.beginPath();
      ctx.moveTo(camX, y);
      ctx.lineTo(camX + w, y);
      ctx.stroke();
    }

    /* руны в узлах крупной сетки */
    ctx.fillStyle = "rgba(176,108,255,0.16)";
    for (let x = Math.ceil(x0 / (step * 4)) * step * 4; x < camX + w + step; x += step * 4) {
      for (let y = Math.ceil(y0 / (step * 4)) * step * 4; y < camY + h + step; y += step * 4) {
        ctx.fillRect(x - 1.5, y - 1.5, 3, 3);
      }
    }
    ctx.restore();
  }

  drawWorldEdge(ctx) {
    ctx.save();
    ctx.strokeStyle = "rgba(176,108,255,0.4)";
    ctx.lineWidth = 3;
    ctx.shadowColor = "rgba(176,108,255,0.6)";
    ctx.shadowBlur = 24;
    ctx.strokeRect(0, 0, CFG.world.w, CFG.world.h);
    ctx.restore();
  }

  drawGems(ctx, camX, camY, w, h) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const g of this.game.gems) {
      if (g.x < camX - 30 || g.x > camX + w + 30 || g.y < camY - 30 || g.y > camY + h + 30) continue;
      const bob = Math.sin(g.phase) * 2;
      const s = g.big ? 1.9 : 1;
      ctx.globalAlpha = 0.22;
      ctx.fillStyle = g.big ? "#ffd166" : "#5bf0c8";
      ctx.beginPath();
      ctx.arc(g.x, g.y + bob, 12 * s, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = g.big ? "#ffe6a3" : "#bffdf0";
      ctx.beginPath();
      ctx.moveTo(g.x, g.y - 6 * s + bob);
      ctx.lineTo(g.x + 4.5 * s, g.y + bob);
      ctx.lineTo(g.x, g.y + 6 * s + bob);
      ctx.lineTo(g.x - 4.5 * s, g.y + bob);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawEnemies(ctx, camX, camY, w, h) {
    const t = this.game.time;
    for (const e of this.game.enemies) {
      if (e.dead) continue;
      if (e.x < camX - 80 || e.x > camX + w + 80 || e.y < camY - 80 || e.y > camY + h + 80) continue;

      if (e.type === "boss") this.drawBoss(ctx, e, t);
      else this.drawEnemy(ctx, e, t);

      if (e.flash > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = e.flash * 5;
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r + 2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  drawEnemy(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const wob = Math.sin(t * 6 + e.phase);

    if (e.type === "bat") {
      const flap = Math.sin(t * 16 + e.phase) * 0.7;
      ctx.fillStyle = "#8b5cf6";
      ctx.beginPath();
      ctx.moveTo(-3, -2);
      ctx.lineTo(-16, -5 + flap * 6);
      ctx.lineTo(-7, 3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(3, -2);
      ctx.lineTo(16, -5 + flap * 6);
      ctx.lineTo(7, 3);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#c9a8ff";
      ctx.beginPath();
      ctx.moveTo(0, -8);
      ctx.lineTo(6, 0);
      ctx.lineTo(0, 8);
      ctx.lineTo(-6, 0);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#2a1250";
      ctx.beginPath();
      ctx.arc(-2, -1, 1.4, 0, Math.PI * 2);
      ctx.arc(2, -1, 1.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.type === "zombie") {
      ctx.rotate(wob * 0.06);
      ctx.fillStyle = "#3f8f5f";
      this.roundRect(ctx, -10, -11, 20, 22, 6);
      ctx.fill();
      ctx.fillStyle = "#63d68a";
      this.roundRect(ctx, -7, -8, 14, 12, 4);
      ctx.fill();
      ctx.fillStyle = "#16301f";
      ctx.fillRect(-4, -5, 3, 3);
      ctx.fillRect(2, -5, 3, 3);
      ctx.strokeStyle = "#2c6b45";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-9, 2); ctx.lineTo(-14, 9 + wob * 2);
      ctx.moveTo(9, 2); ctx.lineTo(14, 9 - wob * 2);
      ctx.stroke();
    } else if (e.type === "wraith") {
      const drift = Math.sin(t * 3 + e.phase) * 2;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = "#3f7fd0";
      ctx.beginPath();
      ctx.arc(0, drift, 11, Math.PI * 0.15, Math.PI * 0.85);
      ctx.lineTo(0, 16);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = "#9fd4ff";
      ctx.beginPath();
      ctx.arc(0, drift - 2, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#0f2742";
      ctx.beginPath();
      ctx.arc(-2.5, drift - 2, 1.5, 0, Math.PI * 2);
      ctx.arc(2.5, drift - 2, 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (e.type === "brute") {
      ctx.rotate(wob * 0.05);
      ctx.fillStyle = "#b3453a";
      this.polygon(ctx, 0, 0, 19, 6, Math.PI / 6);
      ctx.fill();
      ctx.fillStyle = "#ff7a6b";
      this.polygon(ctx, 0, 0, 13, 6, Math.PI / 6);
      ctx.fill();
      ctx.fillStyle = "#3a0f0a";
      ctx.fillRect(-6, -3, 4, 3);
      ctx.fillRect(2, -3, 4, 3);
      ctx.strokeStyle = "#7a2a22";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-13, -6); ctx.lineTo(-9, -15);
      ctx.moveTo(13, -6); ctx.lineTo(9, -15);
      ctx.stroke();
    }

    ctx.restore();
  }

  drawBoss(ctx, e, t) {
    ctx.save();
    ctx.translate(e.x, e.y);

    const pulse = 1 + Math.sin(t * 4) * 0.04;
    ctx.rotate(t * 0.5);

    ctx.fillStyle = "rgba(255,209,102,0.14)";
    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10;
      ctx.save();
      ctx.rotate(a);
      ctx.beginPath();
      ctx.moveTo(0, -e.r - 4);
      ctx.lineTo(7, -e.r - 18);
      ctx.lineTo(-7, -e.r - 18);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.rotate(-t * 0.5);
    ctx.scale(pulse, pulse);

    const grad = ctx.createRadialGradient(0, -6, 4, 0, 0, e.r);
    grad.addColorStop(0, "#ffe6a3");
    grad.addColorStop(0.55, "#ff5f8f");
    grad.addColorStop(1, "#3a0f2a");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, e.r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255,209,102,0.7)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, e.r + 5, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "#1a0713";
    ctx.beginPath();
    ctx.ellipse(0, -4, 13, 6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffd166";
    ctx.beginPath();
    ctx.arc(Math.sin(t * 2) * 5, -4, 3.2, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawPlayer(ctx) {
    const p = this.game.player;
    const t = this.game.time;
    const blink = p.invuln > 0 && Math.floor(t * 18) % 2 === 0;

    ctx.save();
    ctx.translate(p.x, p.y);

    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.beginPath();
    ctx.ellipse(0, p.r * 0.85, p.r * 0.9, p.r * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();

    if (blink) ctx.globalAlpha = 0.45;

    /* плащ */
    ctx.fillStyle = "#241a3f";
    ctx.beginPath();
    ctx.arc(0, 0, p.r + 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(176,108,255,0.75)";
    ctx.lineWidth = 2;
    ctx.stroke();

    /* мантия */
    ctx.fillStyle = "#3b2a63";
    ctx.beginPath();
    ctx.arc(0, 2, p.r - 3, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.fill();

    /* голова в сторону взгляда */
    const fx = Math.cos(p.facing);
    const fy = Math.sin(p.facing);
    ctx.fillStyle = "#f0c9a8";
    ctx.beginPath();
    ctx.arc(fx * 3, fy * 3 - 2, 6.4, 0, Math.PI * 2);
    ctx.fill();

    /* капюшон */
    ctx.fillStyle = "#1b1330";
    ctx.beginPath();
    ctx.arc(fx * 2.5, fy * 2.5 - 3.5, 7.6, Math.PI * 0.85, Math.PI * 2.15);
    ctx.fill();

    /* посох и светящийся шар */
    const handX = Math.cos(p.facing + 0.55) * 12;
    const handY = Math.sin(p.facing + 0.55) * 12;
    ctx.strokeStyle = "#8b6fb3";
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(handX * 0.55, handY * 0.55);
    ctx.lineTo(handX, handY);
    ctx.stroke();

    const glow = 3.4 + p.attackFlash * 4.5;
    ctx.globalCompositeOperation = "lighter";
    const orb = ctx.createRadialGradient(handX, handY, 0, handX, handY, glow * 3);
    orb.addColorStop(0, "rgba(200,170,255,0.95)");
    orb.addColorStop(0.5, "rgba(140,90,255,0.45)");
    orb.addColorStop(1, "rgba(140,90,255,0)");
    ctx.fillStyle = orb;
    ctx.beginPath();
    ctx.arc(handX, handY, glow * 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#d9c6ff";
    ctx.beginPath();
    ctx.arc(handX, handY, 2.6 + p.attackFlash, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  drawBlades(ctx) {
    const t = this.game.time;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const b of this.game.blades) {
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.rotate(b.angle + t * 2);

      ctx.globalAlpha = 0.25;
      ctx.fillStyle = "#b06cff";
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.fillStyle = "#d9c6ff";
      ctx.beginPath();
      ctx.moveTo(-3, 0);
      ctx.lineTo(0, -15);
      ctx.lineTo(3, 0);
      ctx.lineTo(0, 15);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  drawProjectiles(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.game.projectiles) {
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = "#9b6cff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.strokeStyle = "rgba(220,200,255,0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p.x - p.vx * 0.018, p.y - p.vy * 0.018);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      ctx.fillStyle = "#f2eaff";
      ctx.beginPath();
      ctx.arc(p.x, p.y, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawEffects(ctx) {
    ctx.save();
    for (const fx of this.game.effects) {
      const k = fx.life / fx.maxLife;
      if (fx.kind === "nova") {
        ctx.globalAlpha = k * 0.9;
        ctx.strokeStyle = "#b06cff";
        ctx.lineWidth = 3 + k * 3;
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.r, 0, Math.PI * 2);
        ctx.stroke();

        ctx.globalAlpha = k * 0.12;
        ctx.fillStyle = "#b06cff";
        ctx.beginPath();
        ctx.arc(fx.x, fx.y, fx.r, 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.kind === "bolt") {
        ctx.globalAlpha = Math.min(1, k * 1.4);
        ctx.strokeStyle = "#b9fff0";
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(fx.x1, fx.y1);
        const segs = 5;
        for (let i = 1; i < segs; i++) {
          const tt = i / segs;
          const x = Utils.lerp(fx.x1, fx.x2, tt) + Utils.rand(-9, 9);
          const y = Utils.lerp(fx.y1, fx.y2, tt) + Utils.rand(-9, 9);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(fx.x2, fx.y2);
        ctx.stroke();

        ctx.globalAlpha = k * 0.35;
        ctx.strokeStyle = "#5bf0c8";
        ctx.lineWidth = 7;
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawParticles(ctx) {
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (const p of this.game.particles) {
      const a = Math.max(0, p.life / p.maxLife);
      ctx.globalAlpha = a * 0.9;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  drawTexts(ctx) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const t of this.game.texts) {
      const a = Math.max(0, t.life / t.maxLife);
      ctx.globalAlpha = a;
      ctx.font = "700 " + t.size + "px Consolas, monospace";
      ctx.lineWidth = 3;
      ctx.strokeStyle = "rgba(0,0,0,0.65)";
      ctx.strokeText(t.text, t.x, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, t.x, t.y);
    }
    ctx.restore();
  }

  drawVignette(ctx, w, h) {
    const g = this.game;
    ctx.save();

    const vg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.32, w / 2, h / 2, Math.max(w, h) * 0.72);
    vg.addColorStop(0, "rgba(0,0,0,0)");
    vg.addColorStop(1, "rgba(0,0,0,0.62)");
    ctx.fillStyle = vg;
    ctx.fillRect(0, 0, w, h);

    if (g.hitFlash > 0) {
      const rg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.7);
      rg.addColorStop(0, "rgba(255,0,60,0)");
      rg.addColorStop(1, "rgba(255,0,60," + (0.4 * g.hitFlash).toFixed(3) + ")");
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }

    const hpRatio = g.player.hp / g.maxHp();
    if (g.state === "playing" && hpRatio < 0.3) {
      const pulse = 0.18 + Math.sin(g.time * 6) * 0.08;
      const rg = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.3, w / 2, h / 2, Math.max(w, h) * 0.7);
      rg.addColorStop(0, "rgba(255,0,60,0)");
      rg.addColorStop(1, "rgba(255,0,60," + pulse.toFixed(3) + ")");
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }

  drawJoystick(ctx) {
    const joy = this.input.joy;
    if (!joy.active) return;
    ctx.save();
    ctx.globalAlpha = 0.5;
    ctx.strokeStyle = "#b06cff";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(joy.baseX, joy.baseY, joy.max, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.7;
    ctx.fillStyle = "rgba(176,108,255,0.4)";
    ctx.beginPath();
    ctx.arc(joy.baseX + joy.dx, joy.baseY + joy.dy, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#e0d4ff";
    ctx.stroke();
    ctx.restore();
  }

  /* ---------- примитивы ---------- */

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  polygon(ctx, x, y, r, sides, rot) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (Math.PI * 2 * i) / sides;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
}
