/* Оружие, пассивные усиления и генерация карточек уровня. */
"use strict";

const Upgrades = {
  weapons: {
    bolt: {
      name: "Тайная стрела",
      icon: "✦",
      blurb: "Самонаводящийся снаряд в ближайшего врага.",
      max: 8,
      levels: [
        null,
        { dmg: 12, cd: 0.90, count: 1, pierce: 0 },
        { dmg: 16, cd: 0.90, count: 1, pierce: 0 },
        { dmg: 16, cd: 0.90, count: 2, pierce: 0 },
        { dmg: 18, cd: 0.78, count: 2, pierce: 0 },
        { dmg: 20, cd: 0.78, count: 2, pierce: 1 },
        { dmg: 22, cd: 0.70, count: 3, pierce: 1 },
        { dmg: 26, cd: 0.70, count: 3, pierce: 2 },
        { dmg: 30, cd: 0.60, count: 4, pierce: 2 },
      ],
      text: [
        "",
        "1 снаряд · 12 урона",
        "Урон 16",
        "2 снаряда · урон 16",
        "Перезарядка −13% · урон 18",
        "Пробивает 1 врага · урон 20",
        "3 снаряда · урон 22",
        "Перезарядка −10% · пробивает 2 · урон 26",
        "4 снаряда · урон 30",
      ],
    },

    orbit: {
      name: "Клинки тьмы",
      icon: "⚔",
      blurb: "Клинки вращаются вокруг героя и режут вплотную.",
      max: 5,
      levels: [
        null,
        { count: 2, dmg: 9,  radius: 66, spin: 2.6 },
        { count: 2, dmg: 12, radius: 72, spin: 2.8 },
        { count: 3, dmg: 14, radius: 78, spin: 3.0 },
        { count: 4, dmg: 17, radius: 84, spin: 3.2 },
        { count: 5, dmg: 21, radius: 92, spin: 3.4 },
      ],
      text: [
        "",
        "2 клинка · 9 урона",
        "Урон 12 · радиус +6",
        "3 клинка · урон 14",
        "4 клинка · урон 17",
        "5 клинков · урон 21",
      ],
    },

    nova: {
      name: "Волна бездны",
      icon: "◎",
      blurb: "Периодический взрыв вокруг героя отбрасывает врагов.",
      max: 5,
      levels: [
        null,
        { dmg: 18, radius: 112, cd: 3.4, knock: 190 },
        { dmg: 24, radius: 126, cd: 3.2, knock: 200 },
        { dmg: 30, radius: 142, cd: 2.9, knock: 210 },
        { dmg: 38, radius: 158, cd: 2.6, knock: 220 },
        { dmg: 48, radius: 178, cd: 2.3, knock: 240 },
      ],
      text: [
        "",
        "18 урона · радиус 112",
        "Урон 24 · радиус 126",
        "Урон 30 · перезарядка −9%",
        "Урон 38 · радиус 158",
        "Урон 48 · радиус 178",
      ],
    },

    storm: {
      name: "Цепная гроза",
      icon: "⚡",
      blurb: "Молния бьёт по нескольким врагам подряд.",
      max: 5,
      levels: [
        null,
        { dmg: 14, targets: 3, cd: 2.8 },
        { dmg: 18, targets: 3, cd: 2.6 },
        { dmg: 18, targets: 4, cd: 2.5 },
        { dmg: 24, targets: 5, cd: 2.3 },
        { dmg: 30, targets: 6, cd: 2.1 },
      ],
      text: [
        "",
        "3 цели · 14 урона",
        "Урон 18 · перезарядка −7%",
        "4 цели · урон 18",
        "5 целей · урон 24",
        "6 целей · урон 30",
      ],
    },
  },

  passives: {
    damage:   { name: "Мощь",            icon: "⚔", max: 5, desc: (l) => `+12% урона (сейчас +${Math.round(l * 12)}%)` },
    haste:    { name: "Скорость атаки",  icon: "⏱", max: 5, desc: (l) => `−7% перезарядки (сейчас −${Math.round((1 - Math.pow(0.93, l)) * 100)}%)` },
    swift:    { name: "Ловкость",        icon: "➤", max: 5, desc: (l) => `+7% скорости бега (сейчас +${Math.round(l * 7)}%)` },
    vitality: { name: "Живучесть",       icon: "♥", max: 5, desc: () => "+20 к максимуму HP и лечение на 20" },
    regen:    { name: "Регенерация",     icon: "✚", max: 4, desc: () => "+0,5 HP в секунду" },
    magnet:   { name: "Магнетизм",       icon: "◈", max: 3, desc: () => "+35% радиус подбора опыта" },
    plating:  { name: "Броня",           icon: "▣", max: 4, desc: () => "−1 получаемый урон (минимум 1)" },
  },

  /** Собирает карточку улучшения для текущего состояния игрока. */
  buildCard(game, id) {
    const p = game.player.upg;

    if (this.weapons[id]) {
      const def = this.weapons[id];
      const level = p[id] || 0;
      return {
        id,
        kind: level === 0 ? "Новое оружие" : "Оружие",
        name: def.name,
        icon: def.icon,
        desc: def.text[level + 1],
        blurb: level === 0 ? def.blurb : "",
        level: level + 1,
        max: def.max,
      };
    }

    if (this.passives[id]) {
      const def = this.passives[id];
      const level = p[id] || 0;
      return {
        id,
        kind: "Усиление",
        name: def.name,
        icon: def.icon,
        desc: def.desc(level),
        level: level + 1,
        max: def.max,
      };
    }
    return null;
  },

  /** Три варианта на выбор. Старается дать хотя бы одно оружие. */
  roll(game, count) {
    count = count || 3;
    const p = game.player.upg;
    const weaponPool = [];
    const passivePool = [];

    Object.keys(this.weapons).forEach((id) => {
      const lvl = p[id] || 0;
      if (lvl < this.weapons[id].max) weaponPool.push(id);
    });
    Object.keys(this.passives).forEach((id) => {
      const lvl = p[id] || 0;
      if (lvl < this.passives[id].max) passivePool.push(id);
    });

    Utils.shuffle(weaponPool);
    Utils.shuffle(passivePool);

    const picked = [];
    if (weaponPool.length) picked.push(weaponPool.pop());
    while (picked.length < count && (weaponPool.length || passivePool.length)) {
      const useWeapon = weaponPool.length && (!passivePool.length || Math.random() < 0.45);
      picked.push(useWeapon ? weaponPool.pop() : passivePool.pop());
    }

    const cards = picked.map((id) => this.buildCard(game, id)).filter(Boolean);
    if (!cards.length) {
      cards.push({
        id: "heal",
        kind: "Усиление",
        name: "Глоток жизни",
        icon: "♥",
        desc: "Вылечиться на 35 HP",
        level: 1,
        max: 1,
      });
    }
    return cards;
  },
};
