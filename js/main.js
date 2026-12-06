/* Точка входа: связывает модель, ввод, рендер и UI. */
"use strict";

(function () {
  const canvas = document.getElementById("game");
  const sfx = new Sfx();
  const game = new Game();
  const input = new Input(canvas, onKey);
  const renderer = new Renderer(canvas, game, input);
  const ui = new UI();

  game.sfx = sfx;

  const BEST_KEY = "nightfall_best";
  let bestTime = parseFloat(localStorage.getItem(BEST_KEY) || "0") || 0;

  ui.setSound(sfx.enabled);

  function saveBest(stats) {
    if (stats.time > bestTime) {
      bestTime = stats.time;
      localStorage.setItem(BEST_KEY, String(bestTime));
    }
  }

  function startRun() {
    sfx.unlock();
    sfx.click();
    game.start();
    input.reset();
    ui.hideAll();
    ui.showHud();
  }

  function toMenu() {
    game.reset();
    game.state = "menu";
    input.reset();
    ui.showMenu(bestTime);
  }

  function togglePause() {
    if (game.state === "playing") {
      game.state = "paused";
      ui.showPause();
    } else if (game.state === "paused") {
      game.state = "playing";
      ui.hidePause();
      input.reset();
    }
  }

  function toggleSound() {
    const on = sfx.toggle();
    ui.setSound(on);
    if (on) { sfx.unlock(); sfx.click(); }
  }

  function pickUpgrade(id) {
    if (game.state !== "levelup") return;
    sfx.click();
    game.pickUpgrade(id);
    if (game.state !== "levelup") ui.hideLevelUp();
  }

  game.onLevelUp = (cards) => {
    input.reset();
    ui.showLevelUp(cards, pickUpgrade);
  };

  game.onDeath = (stats) => {
    saveBest(stats);
    ui.showGameOver(stats, bestTime);
  };

  game.onVictory = (stats) => {
    saveBest(stats);
    ui.showVictory(stats, bestTime);
  };

  game.onToast = (msg) => ui.toast(msg);

  function onKey(code) {
    if (code === "KeyM") { toggleSound(); return; }

    if (code === "Escape" || code === "KeyP") {
      if (game.state === "playing" || game.state === "paused") togglePause();
      return;
    }

    if (game.state === "levelup") {
      if (code === "Digit1" || code === "Numpad1") ui.pickByIndex(0);
      else if (code === "Digit2" || code === "Numpad2") ui.pickByIndex(1);
      else if (code === "Digit3" || code === "Numpad3") ui.pickByIndex(2);
      return;
    }

    if (game.state === "menu" && (code === "Enter" || code === "Space")) {
      startRun();
    } else if ((game.state === "dead" || game.state === "victory") && (code === "KeyR" || code === "Enter")) {
      if (game.state === "victory") {
        game.continueEndless();
        ui.hideAll();
        ui.showHud();
        input.reset();
      } else {
        startRun();
      }
    }
  }

  document.getElementById("btn-start").addEventListener("click", startRun);
  document.getElementById("btn-retry").addEventListener("click", startRun);
  document.getElementById("btn-menu").addEventListener("click", toMenu);
  document.getElementById("btn-win-menu").addEventListener("click", toMenu);
  document.getElementById("btn-resume").addEventListener("click", togglePause);
  document.getElementById("btn-quit").addEventListener("click", toMenu);
  document.getElementById("btn-pause").addEventListener("click", togglePause);
  document.getElementById("btn-mute").addEventListener("click", toggleSound);

  document.getElementById("btn-endless").addEventListener("click", () => {
    game.continueEndless();
    input.reset();
    ui.hideAll();
    ui.showHud();
  });

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && game.state === "playing") togglePause();
  });

  ui.showMenu(bestTime);

  let last = performance.now();
  function frame(now) {
    let dt = (now - last) / 1000;
    last = now;
    if (!isFinite(dt) || dt <= 0) dt = 1 / 60;
    dt = Math.min(dt, 0.05);

    game.move = game.state === "playing" ? input.move() : { x: 0, y: 0 };
    game.update(dt);
    renderer.draw();
    ui.update(game);

    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* для отладки и тестов */
  window.Nightfall = { game, renderer, ui, input, sfx };
})();
