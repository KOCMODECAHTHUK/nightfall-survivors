/* Игровая модель: состояние забега, спавн, бой, опыт, апгрейды. Без DOM и canvas. */
"use strict";

class Game {
  constructor() {
    this.grid = new SpatialGrid(CFG.world.w, CFG.world.h, 56);
    this.sfx = null;
    this.onLevelUp = function () {};
    this.onDeath = function () {};
    this.onVictory = function () {};
    this.onToast = function () {};
    this.onBoss = function () {};
    this.move = { x: 0, y: 0 };
    this._id = 1;
    this.reset();
  }

  reset() {
    this.state = "menu";
    this.time = 0;
    this.kills = 0;
    this.level = 1;
    this.xp = 0;
    this.xpNext = CFG.xp.base;
    this.pendingLevels = 0;

    this.enemies = [];
    this.projectiles = [];
    this.gems = [];
    this.particles = [];
    this.texts = [];
    this.effects = [];
    this.blades = [];

    this.spawnTimer = 0.4;
    this.bossTimer = CFG.boss.interval;
    this.bossCount = 0;
    this.boss = null;

    this.pendingCards = [];
    this.endless = false;
    this.finished = false;

    this.damageDealt = 0;
    this.gemsCollected = 0;
    this.shake = 0;
    this.hitFlash = 0;

    this.player = {
      x: CFG.world.w / 2,
      y: CFG.world.h / 2,
      r: CFG.player.radius,
      hp: CFG.player.baseHp,
      facing: -Math.PI / 2,
      invuln: 0,
      attackFlash: 0,
      upg: {
        bolt: 1, orbit: 0, nova: 0, storm: 0,
        damage: 0, haste: 0, swift: 0, vitality: 0,
        regen: 0, magnet: 0, plating: 0,
      },
      timers: { bolt: 0.5, nova: 1.6, storm: 1.8, spin: 0 },
    };

    this.cam = { x: this.player.x, y: this.player.y };
  }

  start() {
    this.reset();
    this.state = "playing";
  }

  /* ---------- производные характеристики ---------- */

  maxHp() { return CFG.player.baseHp + 20 * this.player.upg.vitality; }

  damageMul() { return 1 + 0.12 * this.player.upg.damage; }

  cdMul() { return Math.pow(0.93, this.player.upg.haste); }

  moveSpeed() { return CFG.player.speed * (1 + 0.07 * this.player.upg.swift); }

  pickupRadius() { return CFG.player.pickup * (1 + 0.35 * this.player.upg.magnet); }

  armor() { return this.player.upg.plating; }

  regen() { return 0.5 * this.player.upg.regen; }

  difficulty() { return this.time / 60; }

  /* ---------- основной цикл ---------- */

  update(dt) {
    if (this.state !== "playing") return;

    this.time += dt;
    if (!this.endless && !this.finished && this.time >= CFG.runSeconds) {
      this.finished = true;
      this.state = "victory";
      this.onVictory(this.getStats());
      return;
    }

    this.updatePlayer(dt);
    this.rebuildGrid();
    this.updateEnemies(dt);
    this.rebuildGrid();
    this.updateWeapons(dt);
    this.updateProjectiles(dt);
    this.updateGems(dt);
    this.updateParticles(dt);
    this.updateCamera(dt);

    this.shake = Math.max(0, this.shake - dt * 34);
    this.hitFlash = Math.max(0, this.hitFlash - dt * 2.4);
    this.player.attackFlash = Math.max(0, this.player.attackFlash - dt * 6);

    if (this.enemies.some((e) => e.dead)) {
      this.enemies = this.enemies.filter((e) => !e.dead);
    }
  }

  updatePlayer(dt) {
    const p = this.player;
    const v = this.move;
    const speed = this.moveSpeed();

    p.x += v.x * speed * dt;
    p.y += v.y * speed * dt;
    p.x = Utils.clamp(p.x, 40, CFG.world.w - 40);
    p.y = Utils.clamp(p.y, 40, CFG.world.h - 40);

    if (v.x || v.y) p.facing = Math.atan2(v.y, v.x);

    p.invuln = Math.max(0, p.invuln - dt);
    const regen = this.regen();
    if (regen > 0 && p.hp < this.maxHp()) {
      p.hp = Math.min(this.maxHp(), p.hp + regen * dt);
    }
  }

  updateCamera(dt) {
    const t = Math.min(1, dt * CFG.camera.lerp);
    this.cam.x = Utils.lerp(this.cam.x, this.player.x, t);
    this.cam.y = Utils.lerp(this.cam.y, this.player.y, t);
  }

  /* ---------- спавн ---------- */

  rebuildGrid() {
    this.grid.clear();
    const list = this.enemies;
    for (let i = 0; i < list.length; i++) {
      if (!list[i].dead) this.grid.insert(list[i]);
    }
  }

  updateSpawning(dt) {
    const ramp = Math.min(1, this.time / CFG.spawn.rampSeconds);

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && this.enemies.length < CFG.spawn.maxAlive) {
      this.spawnTimer += Utils.lerp(CFG.spawn.baseInterval, CFG.spawn.minInterval, ramp);
      const batch = 1 + Math.floor(ramp * 2);
      for (let i = 0; i < batch; i++) this.spawnEnemy();
    }

    this.bossTimer -= dt;
    if (this.bossTimer <= 0) {
      this.bossTimer += CFG.boss.interval;
      this.spawnBoss();
    }
  }

  pickEnemyType() {
    const t = this.time;
    const entries = Object.entries(CFG.enemies).filter(([, def]) => t >= def.minT);
    let total = 0;
    const weights = entries.map(([key, def]) => {
      let w = def.weight;
      if (key !== "bat") w *= 1 + (t / CFG.runSeconds) * 1.4;
      total += w;
      return [key, w];
    });
    let roll = Math.random() * total;
    for (const [key, w] of weights) {
      roll -= w;
      if (roll <= 0) return key;
    }
    return "bat";
  }

  spawnEnemy() {
    const type = this.pickEnemyType();
    const def = CFG.enemies[type];
    const angle = Math.random() * Math.PI * 2;
    const radius = Math.max(window.innerWidth, window.innerHeight) * 0.62 + CFG.spawn.ringPad;
    const x = Utils.clamp(this.player.x + Math.cos(angle) * radius, 24, CFG.world.w - 24);
    const y = Utils.clamp(this.player.y + Math.sin(angle) * radius, 24, CFG.world.h - 24);

    const hpScale = 1 + this.difficulty() * 0.55;
    const speedScale = 1 + (this.time / CFG.runSeconds) * 0.22;
    const hp = Math.round(def.hp * hpScale);

    this.enemies.push({
      id: this._id++,
      type,
      x, y,
      r: def.r,
      hp, maxHp: hp,
      dmg: def.dmg,
      speed: def.speed * speedScale * Utils.rand(0.92, 1.08),
      xp: def.xp,
      color: def.color,
      phase: Math.random() * 10,
      atkCd: 0,
      orbitCd: 0,
      flash: 0,
      kx: 0,
      ky: 0,
      dead: false,
      isBoss: false,
    });
  }

  spawnBoss() {
    const def = CFG.boss;
    const index = this.bossCount % def.names.length;
    const scale = 1 + this.bossCount * 0.85;
    const angle = Math.random() * Math.PI * 2;
    const dist = Math.max(window.innerWidth, window.innerHeight) * 0.55;
    const hp = Math.round(def.hp * scale);

    const boss = {
      id: this._id++,
      type: "boss",
      name: def.names[index],
      x: Utils.clamp(this.player.x + Math.cos(angle) * dist, 60, CFG.world.w - 60),
      y: Utils.clamp(this.player.y + Math.sin(angle) * dist, 60, CFG.world.h - 60),
      r: def.r,
      hp, maxHp: hp,
      dmg: def.dmg,
      speed: def.speed,
      xp: def.xp,
      color: "#ffd166",
      phase: 0,
      atkCd: 0,
      orbitCd: 0,
      flash: 0,
      kx: 0, ky: 0,
      dead: false,
      isBoss: true,
    };
    this.enemies.push(boss);
    this.boss = boss;
    this.bossCount++;
    this.shake = 12;
    this.sfx && this.sfx.boss();
    this.onBoss(boss);
    this.onToast("Появился " + boss.name + "!");
  }

  /* ---------- враги ---------- */

  updateEnemies(dt) {
    this.updateSpawning(dt);

    const p = this.player;
    const list = this.enemies;

    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (e.dead) continue;

      e.flash = Math.max(0, e.flash - dt);
      e.atkCd = Math.max(0, e.atkCd - dt);
      e.orbitCd = Math.max(0, e.orbitCd - dt);

      const dx = p.x - e.x;
      const dy = p.y - e.y;
      const dist = Math.hypot(dx, dy) || 0.0001;

      let vx = (dx / dist) * e.speed;
      let vy = (dy / dist) * e.speed;

      /* расталкивание, чтобы толпа не слипалась в одну точку */
      let sx = 0, sy = 0;
      this.grid.query(e.x, e.y, e.r * 2 + 8, (o) => {
        if (o === e || o.dead) return;
        const ox = e.x - o.x;
        const oy = e.y - o.y;
        const d2 = ox * ox + oy * oy;
        const min = e.r + o.r;
        if (d2 > 0.001 && d2 < min * min) {
          const d = Math.sqrt(d2);
          const push = (min - d) / min;
          sx += (ox / d) * push;
          sy += (oy / d) * push;
        }
      });

      vx += sx * e.speed * 1.6;
      vy += sy * e.speed * 1.6;

      /* отбрасывание от волны/ударов */
      vx += e.kx;
      vy += e.ky;
      e.kx *= Math.pow(0.0015, dt);
      e.ky *= Math.pow(0.0015, dt);

      e.x += vx * dt;
      e.y += vy * dt;
      e.x = Utils.clamp(e.x, 12, CFG.world.w - 12);
      e.y = Utils.clamp(e.y, 12, CFG.world.h - 12);

      const touch = e.r + p.r + 3;
      if (dist < touch && e.atkCd <= 0 && p.invuln <= 0) {
        e.atkCd = 0.75;
        this.damagePlayer(e.dmg);
        const push = 60;
        e.kx -= (dx / dist) * push;
        e.ky -= (dy / dist) * push;
      }

      if (e.isBoss) {
        /* босс иногда «пульсирует» — визуально и по урону при контакте */
        e.phase += dt * 1.4;
      }
    }
  }

  /* ---------- оружие ---------- */

  updateWeapons(dt) {
    const p = this.player;
    const upg = p.upg;

    /* 1. Тайная стрела */
    if (upg.bolt > 0) {
      const lv = Upgrades.weapons.bolt.levels[upg.bolt];
      p.timers.bolt -= dt;
      if (p.timers.bolt <= 0) {
        const targets = this.nearestEnemies(lv.count, 1000);
        if (targets.length) {
          p.timers.bolt = lv.cd * this.cdMul();
          for (const target of targets) {
            const angle = Math.atan2(target.y - p.y, target.x - p.x);
            this.projectiles.push({
              x: p.x + Math.cos(angle) * 16,
              y: p.y + Math.sin(angle) * 16,
              vx: Math.cos(angle) * 560,
              vy: Math.sin(angle) * 560,
              r: 5,
              dmg: lv.dmg,
              pierce: lv.pierce,
              life: 1.5,
              hit: new Set(),
              angle,
            });
          }
          p.attackFlash = 1;
          this.sfx && this.sfx.shoot();
        } else {
          p.timers.bolt = 0.12;
        }
      }
    }

    /* 2. Клинки тьмы */
    this.blades = [];
    if (upg.orbit > 0) {
      const lv = Upgrades.weapons.orbit.levels[upg.orbit];
      p.timers.spin += dt * lv.spin;
      for (let i = 0; i < lv.count; i++) {
        const a = p.timers.spin + (Math.PI * 2 * i) / lv.count;
        const bx = p.x + Math.cos(a) * lv.radius;
        const by = p.y + Math.sin(a) * lv.radius;
        this.blades.push({ x: bx, y: by, angle: a });

        this.grid.query(bx, by, 26, (e) => {
          if (e.dead || e.orbitCd > 0) return;
          const d2 = Utils.dist2(bx, by, e.x, e.y);
          const rr = 14 + e.r;
          if (d2 < rr * rr) {
            e.orbitCd = 0.32;
            this.dealDamage(e, lv.dmg);
            const a2 = Math.atan2(e.y - p.y, e.x - p.x);
            e.kx += Math.cos(a2) * 60;
            e.ky += Math.sin(a2) * 60;
            this.addParticles(e.x, e.y, "#b06cff", 3, 80);
          }
        });
      }
    }

    /* 3. Волна бездны */
    if (upg.nova > 0) {
      const lv = Upgrades.weapons.nova.levels[upg.nova];
      p.timers.nova -= dt;
      if (p.timers.nova <= 0) {
        p.timers.nova = lv.cd * this.cdMul();
        this.effects.push({ kind: "nova", x: p.x, y: p.y, r: 10, maxR: lv.radius, life: 0.4, maxLife: 0.4 });
        this.shake = Math.max(this.shake, 5);
        this.sfx && this.sfx.nova();
        this.grid.query(p.x, p.y, lv.radius + 30, (e) => {
          if (e.dead) return;
          const d2 = Utils.dist2(p.x, p.y, e.x, e.y);
          if (d2 < (lv.radius + e.r) * (lv.radius + e.r)) {
            this.dealDamage(e, lv.dmg);
            const a = Math.atan2(e.y - p.y, e.x - p.x);
            e.kx += Math.cos(a) * lv.knock;
            e.ky += Math.sin(a) * lv.knock;
          }
        });
      }
    }

    /* 4. Цепная гроза */
    if (upg.storm > 0) {
      const lv = Upgrades.weapons.storm.levels[upg.storm];
      p.timers.storm -= dt;
      if (p.timers.storm <= 0) {
        const targets = this.nearestEnemies(lv.targets, 520);
        if (targets.length) {
          p.timers.storm = lv.cd * this.cdMul();
          this.sfx && this.sfx.storm();
          let from = { x: p.x, y: p.y };
          for (const t of targets) {
            this.effects.push({ kind: "bolt", x1: from.x, y1: from.y, x2: t.x, y2: t.y, life: 0.18, maxLife: 0.18 });
            this.dealDamage(t, lv.dmg);
            this.addParticles(t.x, t.y, "#5bf0c8", 4, 120);
            from = { x: t.x, y: t.y };
          }
        } else {
          p.timers.storm = 0.25;
        }
      }
    }
  }

  nearestEnemies(count, maxDist) {
    const p = this.player;
    const found = [];
    const limit = maxDist * maxDist;
    for (const e of this.enemies) {
      if (e.dead) continue;
      const d2 = Utils.dist2(p.x, p.y, e.x, e.y);
      if (d2 <= limit) found.push([d2, e]);
    }
    found.sort((a, b) => a[0] - b[0]);
    return found.slice(0, count).map((x) => x[1]);
  }

  /* ---------- снаряды ---------- */

  updateProjectiles(dt) {
    const out = [];
    for (const pr of this.projectiles) {
      pr.life -= dt;
      if (pr.life <= 0) continue;

      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      if (Math.random() < 0.5) {
        this.addParticles(pr.x, pr.y, "#c9a8ff", 1, 30, 0.25);
      }

      let dead = false;
      this.grid.query(pr.x, pr.y, 24, (e) => {
        if (dead || e.dead || pr.hit.has(e.id)) return;
        const rr = pr.r + e.r;
        if (Utils.dist2(pr.x, pr.y, e.x, e.y) < rr * rr) {
          pr.hit.add(e.id);
          this.dealDamage(e, pr.dmg);
          this.addParticles(pr.x, pr.y, "#efeaff", 4, 130);
          if (pr.pierce > 0) {
            pr.pierce--;
          } else {
            dead = true;
          }
        }
      });

      if (!dead && pr.x > 0 && pr.y > 0 && pr.x < CFG.world.w && pr.y < CFG.world.h) out.push(pr);
    }
    this.projectiles = out;
  }

  /* ---------- урон ---------- */

  dealDamage(enemy, baseDmg) {
    if (enemy.dead) return;
    const dmg = Math.max(1, Math.round(baseDmg * this.damageMul()));
    enemy.hp -= dmg;
    enemy.flash = 0.12;
    this.damageDealt += dmg;

    if (this.texts.length < CFG.fx.maxTexts && (dmg > 15 || Math.random() < 0.45)) {
      this.texts.push({
        x: enemy.x + Utils.rand(-6, 6),
        y: enemy.y - enemy.r - 4,
        vy: -46,
        life: 0.65,
        maxLife: 0.65,
        text: String(dmg),
        color: dmg > 30 ? "#ffd166" : "#efeaff",
        size: dmg > 30 ? 16 : 13,
      });
    }

    this.sfx && this.sfx.hit();

    if (enemy.hp <= 0) this.killEnemy(enemy);
  }

  killEnemy(enemy) {
    if (enemy.dead) return;
    enemy.dead = true;
    this.kills++;

    this.addParticles(enemy.x, enemy.y, enemy.color, enemy.isBoss ? 26 : 7, enemy.isBoss ? 260 : 130);

    if (enemy.isBoss) {
      this.boss = null;
      this.shake = 14;
      this.player.hp = Math.min(this.maxHp(), this.player.hp + 25);
      this.dropGem(enemy.x, enemy.y, enemy.xp, true);
      for (let i = 0; i < 5; i++) {
        this.dropGem(enemy.x, enemy.y, 3, false);
      }
      this.onToast(enemy.name + " повержен! +25 HP");
      this.sfx && this.sfx.levelup();
    } else {
      this.dropGem(enemy.x, enemy.y, enemy.xp, false);
    }
  }

  damagePlayer(amount) {
    const p = this.player;
    if (p.invuln > 0 || this.state !== "playing") return;

    const dmg = Math.max(1, Math.round(amount) - this.armor());
    p.hp -= dmg;
    p.invuln = CFG.player.invulnAfterHit;
    this.shake = 9;
    this.hitFlash = 1;
    this.sfx && this.sfx.hurt();

    this.texts.push({
      x: p.x,
      y: p.y - 26,
      vy: -58,
      life: 0.8,
      maxLife: 0.8,
      text: "-" + dmg,
      color: "#ff5f8f",
      size: 18,
    });

    if (p.hp <= 0) {
      p.hp = 0;
      this.state = "dead";
      this.sfx && this.sfx.death();
      this.onDeath(this.getStats());
    }
  }

  /* ---------- опыт и апгрейды ---------- */

  dropGem(x, y, xp, big) {
    if (this.gems.length > 500 && !big) return;
    const speed = big ? 0 : 90;
    const a = Math.random() * Math.PI * 2;
    this.gems.push({
      x, y,
      vx: Math.cos(a) * speed,
      vy: Math.sin(a) * speed,
      xp,
      r: big ? 12 : 6,
      big: !!big,
      phase: Math.random() * 10,
    });
  }

  updateGems(dt) {
    const p = this.player;
    const pickup = this.pickupRadius();
    const out = [];

    for (const g of this.gems) {
      g.phase += dt * 3;

      const d2 = Utils.dist2(g.x, g.y, p.x, p.y);
      if (d2 < pickup * pickup) {
        const d = Math.sqrt(d2) || 1;
        const pull = 520 + (1 - d / pickup) * 700;
        g.vx = ((p.x - g.x) / d) * pull;
        g.vy = ((p.y - g.y) / d) * pull;
      } else {
        g.vx *= Math.pow(0.08, dt);
        g.vy *= Math.pow(0.08, dt);
      }

      g.x += g.vx * dt;
      g.y += g.vy * dt;

      if (d2 < (p.r + 10) * (p.r + 10)) {
        this.addXp(g.xp);
        this.gemsCollected++;
        this.sfx && this.sfx.pickup();
        this.addParticles(g.x, g.y, "#5bf0c8", 3, 70, 0.3);
      } else {
        out.push(g);
      }
    }
    this.gems = out;
  }

  addXp(amount) {
    this.xp += amount;
    while (this.xp >= this.xpNext) {
      this.xp -= this.xpNext;
      this.level++;
      this.xpNext = Math.round(CFG.xp.base + CFG.xp.step * (this.level - 1));
      this.pendingLevels++;
    }

    if (this.pendingLevels > 0 && this.state === "playing") {
      this.openLevelUp();
    }
  }

  openLevelUp() {
    this.state = "levelup";
    this.pendingCards = Upgrades.roll(this, 3);
    this.sfx && this.sfx.levelup();
    this.onLevelUp(this.pendingCards);
  }

  pickUpgrade(id) {
    const p = this.player;
    if (id === "heal") {
      p.hp = Math.min(this.maxHp(), p.hp + 35);
    } else if (Upgrades.weapons[id]) {
      p.upg[id] = (p.upg[id] || 0) + 1;
    } else if (Upgrades.passives[id]) {
      p.upg[id] = (p.upg[id] || 0) + 1;
      if (id === "vitality") p.hp = Math.min(this.maxHp(), p.hp + 20);
    }

    this.pendingLevels--;
    if (this.pendingLevels > 0) {
      this.pendingCards = Upgrades.roll(this, 3);
      this.onLevelUp(this.pendingCards);
    } else {
      this.pendingCards = [];
      this.state = "playing";
    }
  }

  continueEndless() {
    this.endless = true;
    this.state = "playing";
  }

  /* ---------- эффекты ---------- */

  addParticles(x, y, color, count, speed, life) {
    if (this.particles.length > CFG.fx.maxParticles) return;
    life = life || 0.5;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = Utils.rand(speed * 0.35, speed);
      this.particles.push({
        x, y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        r: Utils.rand(1.2, 3.2),
        life: life * Utils.rand(0.6, 1.2),
        maxLife: life,
        color,
      });
    }
  }

  updateParticles(dt) {
    if (this.particles.length) {
      const out = [];
      for (const pt of this.particles) {
        pt.life -= dt;
        if (pt.life <= 0) continue;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vx *= Math.pow(0.12, dt);
        pt.vy *= Math.pow(0.12, dt);
        out.push(pt);
      }
      this.particles = out;
    }

    if (this.texts.length) {
      const outT = [];
      for (const t of this.texts) {
        t.life -= dt;
        if (t.life <= 0) continue;
        t.y += t.vy * dt;
        outT.push(t);
      }
      this.texts = outT;
    }

    if (this.effects.length) {
      const outE = [];
      for (const fx of this.effects) {
        fx.life -= dt;
        if (fx.life <= 0) continue;
        if (fx.kind === "nova") fx.r = Utils.lerp(10, fx.maxR, 1 - fx.life / fx.maxLife);
        outE.push(fx);
      }
      this.effects = outE;
    }
  }

  getStats() {
    return {
      time: this.time,
      kills: this.kills,
      level: this.level,
      damage: Math.round(this.damageDealt),
      gems: this.gemsCollected,
      bosses: this.bossCount,
      endless: this.endless,
    };
  }
}
