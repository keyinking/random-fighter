const SKILLS = [
  { id: "heavy", name: "重拳", type: "active", rarity: "普通", desc: "稳定造成额外伤害", unlock: "初始技能", damage: 10, chance: 0.32 },
  { id: "dodge", name: "灵巧闪避", type: "passive", rarity: "普通", desc: "受到攻击时有概率完全闪避", unlock: "完成 3 场战斗", chance: 0.18 },
  { id: "spin", name: "旋风腿", type: "active", rarity: "稀有", desc: "造成较高伤害", unlock: "累计造成 1000 点伤害", damage: 24, chance: 0.16 },
  { id: "counter", name: "以下犯上", type: "passive", rarity: "稀有", desc: "面对高等级对手时有概率发动强力反击", unlock: "战胜高于自己 3 级的对手", chance: 0.12 },
  { id: "rage", name: "狂暴状态", type: "passive", rarity: "史诗", desc: "生命值低于 30% 时提高伤害", unlock: "连续获得 5 场胜利", chance: 0.2 },
  { id: "meteor", name: "流星冲击", type: "active", rarity: "史诗", desc: "极低概率造成爆发伤害", unlock: "达到 10 级", damage: 38, chance: 0.08 }
];

const TASKS = [
  { id: "fight3", title: "初出茅庐", desc: "完成 3 场战斗", target: 3, reward: "灵巧闪避", skill: "dodge", key: "battles" },
  { id: "damage1000", title: "火力全开", desc: "累计造成 1000 点伤害", target: 1000, reward: "旋风腿", skill: "spin", key: "damage" },
  { id: "underdog", title: "逆风翻盘", desc: "战胜高于自己 3 级的对手", target: 1, reward: "以下犯上", skill: "counter", key: "underdogWins" },
  { id: "streak5", title: "连胜挑战", desc: "连续获得 5 场胜利", target: 5, reward: "狂暴状态", skill: "rage", key: "streak" },
  { id: "level10", title: "进阶格斗家", desc: "角色达到 10 级", target: 10, reward: "流星冲击", skill: "meteor", key: "level" }
];

function freshState() {
  return {
    gender: "male", name: "新手格斗家", level: 1, exp: 0, wins: 0, losses: 0,
    streak: 0, damage: 0, dodges: 0, underdogWins: 0, battles: 0,
    hp: 100, maxHp: 100, attack: 12, defense: 4,
    learned: ["heavy"], equipped: ["heavy"], battleLog: ["欢迎来到随机格斗场。完成任务，学习技能，挑战更强的对手。"],
    opponentLevel: 1, tasksClaimed: []
  };
}
function randomInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function expNeed(level) { return 80 + (level - 1) * 35; }
function progressFor(task, s) {
  if (task.key === "streak") return Math.min(s.streak, task.target);
  return Math.min(s[task.key] || 0, task.target);
}

Page({
  data: {
    player: freshState(), skills: SKILLS, tasks: [], showTasks: false,
    fighting: false, lastResult: "", expPercent: 0, liveLog: [], battleView: { playerHp: 100, playerMaxHp: 100, enemyHp: 0, enemyMaxHp: 100, enemyLevel: 1, round: 0, actionText: "等待挑战", actor: "intro" }
  },
  onLoad() {
    const saved = wx.getStorageSync("random_fighter_save");
    const player = saved && saved.level ? saved : freshState();
    this.refresh(player);
  },
  refresh(player) {
    const tasks = TASKS.map(t => ({ ...t, progress: progressFor(t, player), claimed: player.tasksClaimed.includes(t.id) }));
    const skills = SKILLS.map(s => ({ ...s, learned: player.learned.includes(s.id), equipped: player.equipped.includes(s.id) }));
    this.setData({ player, tasks, skills, expPercent: Math.min(100, Math.round(player.exp / expNeed(player.level) * 100)) });
    wx.setStorageSync("random_fighter_save", player);
  },
  chooseGender(e) {
    if (this.data.fighting) return;
    const player = { ...this.data.player, gender: e.currentTarget.dataset.gender };
    this.refresh(player);
  },
  startFight() {
    if (this.data.fighting) return;
    const p = JSON.parse(JSON.stringify(this.data.player));
    const enemyLevel = Math.max(1, p.level + randomInt(-2, 3));
    const enemy = { level: enemyLevel, hp: 80 + enemyLevel * 14, maxHp: 80 + enemyLevel * 14, attack: 9 + enemyLevel * 2, defense: 2 + Math.floor(enemyLevel / 2) };
    const events = [{ text: `遭遇等级 ${enemyLevel} 的对手！`, playerHp: p.hp, enemyHp: enemy.hp, round: 0, actor: "intro" }];
    let rounds = 0;

    while (p.hp > 0 && enemy.hp > 0 && rounds < 12) {
      rounds++;
      const order = Math.random() < 0.5 ? ["player", "enemy"] : ["enemy", "player"];
      order.forEach(actor => {
        if (p.hp <= 0 || enemy.hp <= 0) return;
        if (actor === "player") {
          const active = SKILLS.filter(s => s.type === "active" && p.equipped.includes(s.id));
          const skill = active.find(s => Math.random() < s.chance);
          const crit = Math.random() < 0.12;
          const rage = p.equipped.includes("rage") && p.hp / p.maxHp < 0.3;
          let damage = Math.max(3, p.attack + randomInt(-3, 5) - enemy.defense);
          if (skill) damage += skill.damage;
          if (rage) damage = Math.floor(damage * 1.35);
          if (crit) damage = Math.floor(damage * 1.7);
          enemy.hp = Math.max(0, enemy.hp - damage);
          p.damage += damage;
          events.push({ text: `你发动${skill ? skill.name : "普通攻击"}，造成 ${damage} 点伤害。${rage ? " 狂暴加成！" : ""}${crit ? " 暴击！" : ""}`, playerHp: p.hp, enemyHp: enemy.hp, round: rounds, actor: "player", damage });
        } else {
          const passiveDodge = p.equipped.includes("dodge") && Math.random() < 0.18;
          if (passiveDodge) {
            p.dodges++;
            events.push({ text: "你触发灵巧闪避，躲开了攻击。", playerHp: p.hp, enemyHp: enemy.hp, round: rounds, actor: "dodge" });
            return;
          }
          const damage = Math.max(2, enemy.attack + randomInt(-2, 4) - p.defense);
          p.hp = Math.max(0, p.hp - damage);
          events.push({ text: `对手攻击，你受到 ${damage} 点伤害。`, playerHp: p.hp, enemyHp: enemy.hp, round: rounds, actor: "enemy", damage });
          const gap = enemy.level - p.level;
          if (p.hp > 0 && gap > 0) {
            const comebackChance = Math.min(0.25, 0.05 + gap * 0.015 + (p.equipped.includes("counter") ? 0.12 : 0));
            if (Math.random() < comebackChance) {
              const counterDamage = Math.max(5, Math.floor(p.attack * 1.4 + randomInt(-2, 6) - enemy.defense));
              enemy.hp = Math.max(0, enemy.hp - counterDamage);
              p.damage += counterDamage;
              events.push({ text: `你触发以下犯上！反击造成 ${counterDamage} 点伤害。`, playerHp: p.hp, enemyHp: enemy.hp, round: rounds, actor: "counter", damage: counterDamage });
            }
          }
        }
      });
    }

    const won = enemy.hp <= 0 || (p.hp > 0 && enemy.hp > 0 && p.hp >= enemy.hp);
    p.battles++;
    if (won) {
      p.wins++; p.streak++; p.exp += 35 + enemyLevel * 8;
      if (enemyLevel >= p.level + 3) p.underdogWins++;
      events.push({ text: "胜利！获得经验奖励。", playerHp: p.hp, enemyHp: enemy.hp, round: rounds, actor: "result" });
    } else {
      p.losses++; p.streak = 0; p.exp += 12;
      events.push({ text: "本场落败，但仍获得少量经验。", playerHp: p.hp, enemyHp: enemy.hp, round: rounds, actor: "result" });
    }
    while (p.exp >= expNeed(p.level)) {
      p.exp -= expNeed(p.level); p.level++; p.maxHp += 12; p.attack += 2; p.defense += 1;
      events.push({ text: `等级提升！当前等级 ${p.level}。`, playerHp: p.hp, enemyHp: enemy.hp, round: rounds, actor: "level" });
    }
    p.hp = p.maxHp;
    p.opponentLevel = enemyLevel;
    p.battleLog = events.map(item => item.text).reverse().slice(0, 16);
    this.setData({
      fighting: true,
      lastResult: "",
      battleView: { playerHp: this.data.player.hp, playerMaxHp: this.data.player.maxHp, enemyHp: enemy.maxHp, enemyMaxHp: enemy.maxHp, enemyLevel, round: 0, actionText: "战斗即将开始", actor: "intro" },
      liveLog: []
    });

    let index = 0;
    this.battleTimer = setInterval(() => {
      if (index >= events.length) {
        clearInterval(this.battleTimer);
        this.battleTimer = null;
        this.refresh(p);
        this.setData({ fighting: false, lastResult: won ? "胜利" : "失败", battleView: { playerHp: p.maxHp, playerMaxHp: p.maxHp, enemyHp: enemy.hp, enemyMaxHp: enemy.maxHp, enemyLevel, round: rounds, actionText: won ? "对手倒下，你赢得了胜利！" : "本场战斗结束，继续提升实力。", actor: "result" } });
        return;
      }
      const event = events[index++];
      const liveLog = this.data.liveLog.concat(event.text).slice(-7);
      this.setData({
        battleView: { playerHp: event.playerHp, playerMaxHp: this.data.player.maxHp, enemyHp: event.enemyHp, enemyMaxHp: enemy.maxHp, enemyLevel, round: event.round, actionText: event.text, actor: event.actor },
        liveLog
      });
    }, 680);
  },
  onUnload() {
    if (this.battleTimer) {
      clearInterval(this.battleTimer);
      this.battleTimer = null;
    }
  },
  claimTask(e) {
    const id = e.currentTarget.dataset.id;
    const task = TASKS.find(t => t.id === id);
    const p = JSON.parse(JSON.stringify(this.data.player));
    if (!task || p.tasksClaimed.includes(id) || progressFor(task, p) < task.target) return;
    p.tasksClaimed.push(id);
    if (!p.learned.includes(task.skill)) p.learned.push(task.skill);
    p.exp += 25;
    while (p.exp >= expNeed(p.level)) {
      p.exp -= expNeed(p.level); p.level++; p.maxHp += 12; p.attack += 2; p.defense += 1;
    }
    p.battleLog.unshift(`任务完成：${task.title}，学会了技能「${task.reward}」。`);
    this.refresh(p);
  },
  toggleSkill(e) {
    const id = e.currentTarget.dataset.id;
    const p = JSON.parse(JSON.stringify(this.data.player));
    if (!p.learned.includes(id)) return;
    const skill = SKILLS.find(s => s.id === id);
    const equipped = p.equipped.includes(id);
    const activeCount = p.equipped.filter(x => SKILLS.find(s => s.id === x).type === "active").length;
    const passiveCount = p.equipped.filter(x => SKILLS.find(s => s.id === x).type === "passive").length;
    if (equipped) p.equipped = p.equipped.filter(x => x !== id);
    else if ((skill.type === "active" && activeCount < 6) || (skill.type === "passive" && passiveCount < 3)) p.equipped.push(id);
    else { wx.showToast({ title: "对应技能槽已满", icon: "none" }); return; }
    this.refresh(p);
  },
  toggleTasks() { this.setData({ showTasks: !this.data.showTasks }); },
  resetSave() {
    wx.showModal({ title: "重置存档", content: "确定删除当前角色的全部成长记录吗？", success: r => {
      if (r.confirm) { const p = freshState(); this.refresh(p); this.setData({ lastResult: "" }); }
    }});
  }
});
