/* DOM-слой: HUD, экраны, карточки апгрейдов, тосты. */
"use strict";

class UI {
  constructor() {
    const $ = (id) => document.getElementById(id);
    this.el = {
      hud: $("hud"),
      hpFill: $("hp-fill"),
      hpText: $("hp-text"),
      xpFill: $("xp-fill"),
      levelText: $("level-text"),
      timer: $("timer"),
      kills: $("kill-count"),
      bossWrap: $("boss-wrap"),
      bossName: $("boss-name"),
      bossFill: $("boss-fill"),
      menu: $("menu"),
      levelup: $("levelup"),
      cards: $("cards"),
      pause: $("pause"),
      gameover: $("gameover"),
      victory: $("victory"),
      goTime: $("go-time"),
      goStats: $("go-stats"),
      winStats: $("win-stats"),
      toast: $("toast"),
      best: $("best-time"),
      btnMute: $("btn-mute"),
      btnPause: $("btn-pause"),
    };
    this._toastTimer = 0;
  }

  hideAll() {
    ["menu", "levelup", "pause", "gameover", "victory"].forEach((k) => this.el[k].classList.add("hidden"));
  }

  showHud() { this.el.hud.classList.remove("hidden"); }
  hideHud() { this.el.hud.classList.add("hidden"); }

  showMenu(best) {
    this.hideAll();
    this.hideHud();
    this.el.menu.classList.remove("hidden");
    this.el.best.textContent = best > 0 ? Utils.formatTime(best) : "—";
  }

  showPause() { this.el.pause.classList.remove("hidden"); }
  hidePause() { this.el.pause.classList.add("hidden"); }

  update(game) {
    const maxHp = game.maxHp();
    const hp = Math.max(0, game.player.hp);
    this.el.hpFill.style.width = Utils.clamp((hp / maxHp) * 100, 0, 100) + "%";
    this.el.hpText.textContent = Math.ceil(hp) + " / " + maxHp;

    this.el.xpFill.style.width = Utils.clamp((game.xp / game.xpNext) * 100, 0, 100) + "%";
    this.el.levelText.textContent = "Ур. " + game.level;

    if (game.endless) {
      this.el.timer.textContent = Utils.formatTime(game.time);
    } else {
      this.el.timer.textContent = Utils.formatTime(Math.max(0, CFG.runSeconds - game.time));
    }
    this.el.timer.style.color = !game.endless && game.time > CFG.runSeconds - 30 ? "#ff8aa4" : "";

    this.el.kills.textContent = Utils.formatNum(game.kills);

    const boss = game.boss;
    if (boss && !boss.dead) {
      this.el.bossWrap.classList.remove("hidden");
      this.el.bossName.textContent = boss.name;
      this.el.bossFill.style.width = Utils.clamp((boss.hp / boss.maxHp) * 100, 0, 100) + "%";
    } else {
      this.el.bossWrap.classList.add("hidden");
    }
  }

  showLevelUp(cards, onPick) {
    this.el.cards.innerHTML = "";

    cards.forEach((c, i) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "card";
      btn.dataset.id = c.id;

      const lvl = c.max > 1
        ? '<span class="lvl">' + Array.from({ length: c.max }, (_, k) =>
            '<i class="' + (k < c.level ? "on" : "") + '"></i>').join("") + "</span>"
        : "";

      btn.innerHTML =
        '<span class="key">' + (i + 1) + "</span>" +
        '<span class="icon">' + c.icon + "</span>" +
        '<span class="body">' +
          '<span class="kind">' + c.kind + "</span>" +
          '<span class="name">' + c.name + "</span>" +
          '<span class="desc">' + (c.desc || "") + "</span>" +
        "</span>" +
        lvl;

      btn.addEventListener("click", () => onPick(c.id));
      this.el.cards.appendChild(btn);
    });

    this.el.levelup.classList.remove("hidden");
    const first = this.el.cards.querySelector(".card");
    if (first) first.focus({ preventScroll: true });
  }

  hideLevelUp() {
    this.el.levelup.classList.add("hidden");
    this.el.cards.innerHTML = "";
  }

  pickByIndex(i) {
    const btn = this.el.cards.querySelectorAll(".card")[i];
    if (btn) btn.click();
    return !!btn;
  }

  showGameOver(stats, best) {
    this.hideAll();
    this.el.gameover.classList.remove("hidden");
    this.el.goTime.textContent = Utils.formatTime(stats.time);
    this.el.goStats.innerHTML = this.statsHtml(stats, best);
  }

  showVictory(stats, best) {
    this.hideAll();
    this.el.victory.classList.remove("hidden");
    this.el.winStats.innerHTML = this.statsHtml(stats, best);
  }

  statsHtml(stats, best) {
    const rows = [
      ["Убито", Utils.formatNum(stats.kills)],
      ["Уровень", String(stats.level)],
      ["Урон", Utils.formatNum(stats.damage)],
      ["Боссов", String(stats.bosses)],
      ["Опыта собрано", Utils.formatNum(stats.gems)],
      ["Лучшее время", best > 0 ? Utils.formatTime(best) : "—"],
    ];
    return rows.map(([k, v]) => '<div class="row"><span>' + k + "</span><b>" + v + "</b></div>").join("");
  }

  toast(text, ms) {
    const el = this.el.toast;
    el.textContent = text;
    el.classList.remove("hidden");
    clearTimeout(this._toastTimer);
    this._toastTimer = setTimeout(() => el.classList.add("hidden"), ms || 2200);
  }

  setSound(on) {
    this.el.btnMute.textContent = on ? "SND" : "MUTE";
    this.el.btnMute.classList.toggle("off", !on);
  }
}
