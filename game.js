const canvas = wx.createCanvas();
const ctx = canvas.getContext("2d");
const sys = wx.getSystemInfoSync();
const W = sys.windowWidth;
const H = sys.windowHeight;
const dpr = sys.pixelRatio || 1;
canvas.width = W * dpr;
canvas.height = H * dpr;
ctx.scale(dpr, dpr);

const SKILLS = [
  { id:"heavy", name:"重拳", type:"主动", rarity:"普通", desc:"稳定造成额外伤害", unlock:"初始技能", damage:10, chance:.32 },
  { id:"dodge", name:"灵巧闪避", type:"被动", rarity:"普通", desc:"受到攻击时有概率完全闪避", unlock:"完成 3 场战斗", chance:.18 },
  { id:"spin", name:"旋风腿", type:"主动", rarity:"稀有", desc:"造成较高伤害", unlock:"累计造成 1000 点伤害", damage:24, chance:.16 },
  { id:"counter", name:"以下犯上", type:"被动", rarity:"稀有", desc:"面对高等级对手时有概率强力反击", unlock:"战胜高于自己 3 级的对手", chance:.12 },
  { id:"rage", name:"狂暴状态", type:"被动", rarity:"史诗", desc:"生命值低于 30% 时提高伤害", unlock:"连续获得 5 场胜利", chance:.2 },
  { id:"meteor", name:"流星冲击", type:"主动", rarity:"史诗", desc:"极低概率造成爆发伤害", unlock:"达到 10 级", damage:38, chance:.08 }
];
const TASKS = [
  {id:"fight3",title:"初出茅庐",desc:"完成 3 场战斗",target:3,reward:"灵巧闪避",skill:"dodge",key:"battles"},
  {id:"damage1000",title:"火力全开",desc:"累计造成 1000 点伤害",target:1000,reward:"旋风腿",skill:"spin",key:"damage"},
  {id:"underdog",title:"逆风翻盘",desc:"战胜高于自己 3 级的对手",target:1,reward:"以下犯上",skill:"counter",key:"underdogWins"},
  {id:"streak5",title:"连胜挑战",desc:"连续获得 5 场胜利",target:5,reward:"狂暴状态",skill:"rage",key:"streak"},
  {id:"level10",title:"进阶格斗家",desc:"角色达到 10 级",target:10,reward:"流星冲击",skill:"meteor",key:"level"}
];
function fresh(){return {gender:"male",name:"新手格斗家",level:1,exp:0,wins:0,losses:0,streak:0,damage:0,dodges:0,underdogWins:0,battles:0,hp:100,maxHp:100,attack:12,defense:4,learned:["heavy"],equipped:["heavy"],battleLog:["欢迎来到随机格斗场。完成任务，学习技能，挑战更强的对手。"],tasksClaimed:[]};}
function need(l){return 80+(l-1)*35;}
function rnd(a,b){return Math.floor(Math.random()*(b-a+1))+a;}
function clone(x){return JSON.parse(JSON.stringify(x));}
let player;
try { player=wx.getStorageSync("random_fighter_save"); } catch(e) {}
if(!player || !player.level) player=fresh();
let tab="battle", fighting=false, viewLog=player.battleLog.slice(0,7), battle={enemyLevel:1,enemyHp:0,enemyMax:1,playerHp:player.hp,round:0,text:"等待挑战",actor:"intro"};
let scroll=0, contentHeight=0, lastY=0, moved=false, hitAreas=[];
function save(){wx.setStorageSync("random_fighter_save",player);}
function progress(t){return Math.min(player[t.key]||0,t.target);}
function unlockSkill(id){if(!player.learned.includes(id))player.learned.push(id);}
function levelUp(){while(player.exp>=need(player.level)){player.exp-=need(player.level);player.level++;player.maxHp+=12;player.attack+=2;player.defense++;}}
function text(s,x,y,size=14,color="#263047",weight="400",align="left"){ctx.fillStyle=color;ctx.font=weight+" "+size+"px sans-serif";ctx.textAlign=align;ctx.textBaseline="middle";ctx.fillText(String(s),x,y);}
function rounded(x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1;ctx.stroke();}}
function bar(x,y,w,h,p,color){rounded(x,y,w,h,h/2,"#e9edf4");rounded(x,y,Math.max(0,w*Math.max(0,Math.min(1,p))),h,h/2,color);}
function button(x,y,w,h,label,action,fill="#5869c8"){rounded(x,y,w,h,10,fill);text(label,x+w/2,y+h/2,14,"#fff","600","center");hitAreas.push({x,y,w,h,action});}
function card(y,h){rounded(14,y,W-28,h,16,"#fff");}
function drawHeader(){rounded(0,0,W,74,0,"#171d2c");text("RANDOM FIGHTER",18,19,10,"#aab3ca","700");text("随机格斗家",18,46,22,"#fff","700");rounded(W-76,25,58,28,14,"#303950");text("LV."+player.level,W-47,39,13,"#fff","700","center");}
function drawTabs(){const labels=[["battle","竞技场"],["skills","技能图鉴"],["tasks","成长任务"]];labels.forEach((v,i)=>{const x=14+i*((W-28)/3),w=(W-28)/3-5;rounded(x,84,w,36,10,tab===v[0]?"#303a58":"#fff");text(v[1],x+w/2,102,13,tab===v[0]?"#fff":"#626d83","600","center");hitAreas.push({x,y:84,w,h:36,action:()=>{tab=v[0];scroll=0;draw();}});});}
function drawBattle(){let y=134;card(y,188);text("我的角色",28,y+23,12,"#9299a9");text(player.name,28,y+51,19,"#252d42","700");
  button(W-112,y+14,42,30,player.gender==="male"?"男 ✓":"男",()=>{player.gender="male";save();draw();},"#5666bd");
  button(W-62,y+14,42,30,player.gender==="female"?"女 ✓":"女",()=>{player.gender="female";save();draw();},"#a55f83");
  rounded(W/2-33,y+65,66,66,22,player.gender==="male"?"#e9eefc":"#faeaf1");
  text(player.gender==="male"?"♂":"♀",W/2,y+98,35,player.gender==="male"?"#5a6db8":"#b76c91","700","center");
  text("生命 "+player.hp+" / "+player.maxHp,28,y+151,12);text("攻击 "+player.attack, W/2,y+151,12,"#263047","600","center");text("防御 "+player.defense,W-28,y+151,12,"#263047","600","right");
  bar(28,y+169,W-56,7,player.exp/need(player.level),"#7583dc");text("经验 "+player.exp+" / "+need(player.level),28,y+181,10,"#9299a9");
  y+=202;card(y,264);text("随机竞技场",28,y+24,18,"#252d42","700");text("系统自动选择行动与技能",28,y+46,11,"#9299a9");
  rounded(34,y+68,76,76,18,"#edf0fb");text(player.gender==="male"?"♂":"♀",72,y+106,35,"#6373bb","700","center");text("你 · LV."+player.level,72,y+160,12,"#263047","600","center");
  text("VS",W/2,y+108,18,"#b4bac8","700","center");rounded(W-110,y+68,76,76,18,"#f8eceb");text("?",W-72,y+106,36,"#c07873","700","center");text("随机对手",W-72,y+160,12,"#263047","600","center");
  const py=y+184; text("你  LV."+player.level,28,py,11);text(player.hp+"/"+player.maxHp,W-28,py,11,"#9299a9","400","right");bar(28,py+13,W-56,8,player.hp/player.maxHp,"#51bd91");
  text("对手  LV."+battle.enemyLevel,28,py+39,11);text(battle.enemyHp+"/"+battle.enemyMax,W-28,py+39,11,"#9299a9","400","right");bar(28,py+52,W-56,8,battle.enemyHp/battle.enemyMax,"#df827e");
  rounded(26,py+72,W-52,48,10,"#f5f6fa");text(battle.text, W/2,py+96,11,battle.actor==="enemy"?"#b45f5b":battle.actor==="counter"?"#a36b27":"#5969a8","600","center");
  button(28,y+232,W-56,40,fighting?"战斗播放中…":"开始随机对战",startFight,fighting?"#9ca3b5":"#5869c8");
  y+=278;card(y,Math.max(90,viewLog.length*25+50));text("战斗记录",28,y+23,13,"#263047","700");viewLog.slice(-7).forEach((s,i)=>text("· "+s,30,y+49+i*22,10,"#70798d"));
  y+=Math.max(100,viewLog.length*25+60);card(y,78);text("累计战绩",28,y+24,12,"#9299a9");text(player.wins+" 胜",28,y+52,17,"#299b72","700");text(player.losses+" 败",W/2-15,y+52,17,"#d07872","700");text(player.streak+" 连胜",W-28,y+52,17,"#5869c8","700","right");contentHeight=y+100;
}
function drawSkills(){let y=137;card(y,90);text("已学会 "+player.learned.length+" / "+SKILLS.length,28,y+30,16,"#263047","700");text("主动技能最多 6 个 · 被动技能最多 3 个",28,y+58,11,"#9299a9");y+=104;
  SKILLS.forEach(s=>{card(y,94);rounded(26,y+17,42,42,12,s.rarity==="史诗"?"#fff0e5":s.rarity==="稀有"?"#f1eafa":"#edf0fb");text(s.type==="主动"?"⚔":"✦",47,y+39,19,"#6876bd","700","center");text(s.name,80,y+27,14,"#263047","700");text(s.rarity+" · "+s.type,80,y+48,10,"#9b83bd");text(s.desc,80,y+70,10,"#7f8798");if(player.learned.includes(s.id)){button(W-100,y+29,70,32,player.equipped.includes(s.id)?"已装备":"装备",()=>toggleSkill(s.id),player.equipped.includes(s.id)?"#329b77":"#5869c8");}else{text("未解锁",W-30,y+47,10,"#a3a9b5","400","right");text(s.unlock,W-30,y+66,9,"#a3a9b5","400","right");}y+=104;});contentHeight=y+20;
}
function drawTasks(){let y=137;TASKS.forEach(t=>{card(y,118);const p=progress(t);const claimed=player.tasksClaimed.includes(t.id);text(t.title,28,y+25,15,"#263047","700");text(p+" / "+t.target, W-28,y+25,11,"#6f7890","600","right");text(t.desc+" · 奖励："+t.reward,28,y+51,10,"#81899a");bar(28,y+68,W-56,7,p/t.target,"#7885d7");if(claimed)text("已领取",28,y+96,11,"#299b72","600");else if(p>=t.target)button(W-112,y+82,84,27,"领取技能",()=>claim(t),"#329b77");else text("进行中",28,y+96,10,"#a1a7b3");y+=130;});button(28,y+4,W-56,38,"重置存档",reset,"#8b6471");contentHeight=y+65;}
function draw(){ctx.clearRect(0,0,W,H);ctx.fillStyle="#f1f3f8";ctx.fillRect(0,0,W,H);hitAreas=[];drawHeader();drawTabs();ctx.save();ctx.beginPath();ctx.rect(0,130,W,H-130);ctx.clip();ctx.translate(0,-scroll);if(tab==="battle")drawBattle();else if(tab==="skills")drawSkills();else drawTasks();ctx.restore();text("随机格斗家 · 原生微信小游戏",W/2,H-12,9,"#a4aaba","400","center");}
function toggleSkill(id){if(fighting)return;const s=SKILLS.find(x=>x.id===id),on=player.equipped.includes(id);const a=player.equipped.filter(x=>SKILLS.find(k=>k.id===x).type==="主动").length;const p=player.equipped.filter(x=>SKILLS.find(k=>k.id===x).type==="被动").length;if(on)player.equipped=player.equipped.filter(x=>x!==id);else if((s.type==="主动"&&a<6)||(s.type==="被动"&&p<3))player.equipped.push(id);else{wx.showToast({title:"对应技能槽已满",icon:"none"});return;}save();draw();}
function claim(t){if(player.tasksClaimed.includes(t.id)||progress(t)<t.target)return;player.tasksClaimed.push(t.id);unlockSkill(t.skill);player.exp+=25;levelUp();player.battleLog.unshift("任务完成："+t.title+"，学会了技能「"+t.reward+"」。");save();viewLog=player.battleLog.slice(0,7);draw();}
function startFight(){if(fighting)return;fighting=true;tab="battle";scroll=0;const p=clone(player),el=Math.max(1,p.level+rnd(-2,3));const e={level:el,hp:80+el*14,maxHp:80+el*14,attack:9+el*2,defense:2+Math.floor(el/2)};const events=[{text:"遭遇等级 "+el+" 的对手！",actor:"intro",round:0}];let rounds=0;
while(p.hp>0&&e.hp>0&&rounds<12){rounds++;const order=Math.random()<.5?["player","enemy"]:["enemy","player"];order.forEach(actor=>{if(p.hp<=0||e.hp<=0)return;if(actor==="player"){const active=SKILLS.filter(s=>s.type==="主动"&&p.equipped.includes(s.id));const sk=active.find(s=>Math.random()<s.chance),crit=Math.random()<.12,rage=p.equipped.includes("rage")&&p.hp/p.maxHp<.3;let d=Math.max(3,p.attack+rnd(-3,5)-e.defense);if(sk)d+=sk.damage;if(rage)d=Math.floor(d*1.35);if(crit)d=Math.floor(d*1.7);e.hp=Math.max(0,e.hp-d);p.damage+=d;events.push({text:"你发动"+(sk?sk.name:"普通攻击")+"，造成 "+d+" 点伤害。"+(rage?" 狂暴加成！":"")+(crit?" 暴击！":""),actor:"player",rounds});}else{if(p.equipped.includes("dodge")&&Math.random()<.18){p.dodges++;events.push({text:"你触发灵巧闪避，躲开了攻击。",actor:"dodge",rounds});return;}const d=Math.max(2,e.attack+rnd(-2,4)-p.defense);p.hp=Math.max(0,p.hp-d);events.push({text:"对手攻击，你受到 "+d+" 点伤害。",actor:"enemy",rounds});const gap=e.level-p.level;if(p.hp>0&&gap>0&&Math.random()<Math.min(.25,.05+gap*.015+(p.equipped.includes("counter") ? 0.12 : 0))){const cd=Math.max(5,Math.floor(p.attack*1.4+rnd(-2,6)-e.defense));e.hp=Math.max(0,e.hp-cd);p.damage+=cd;events.push({text:"触发以下犯上！反击造成 "+cd+" 点伤害。",actor:"counter",rounds});}}});}
const won=e.hp<=0||(p.hp>0&&e.hp>0&&p.hp>=e.hp);p.battles++;if(won){p.wins++;p.streak++;p.exp+=35+el*8;if(el>=p.level+3)p.underdogWins++;events.push({text:"胜利！获得经验奖励。",actor:"result",rounds});}else{p.losses++;p.streak=0;p.exp+=12;events.push({text:"本场落败，但仍获得少量经验。",actor:"result",rounds});}
while(p.exp>=need(p.level)){p.exp-=need(p.level);p.level++;p.maxHp+=12;p.attack+=2;p.defense++;events.push({text:"等级提升！当前等级 "+p.level+"。",actor:"level",rounds});}p.hp=p.maxHp;p.battleLog=events.map(x=>x.text).reverse().slice(0,16);
battle={enemyLevel:el,enemyHp:e.maxHp,enemyMax:e.maxHp,playerHp:player.hp,round:0,text:"战斗即将开始",actor:"intro"};viewLog=[];draw();let i=0;const timer=setInterval(()=>{if(i>=events.length){clearInterval(timer);player=p;fighting=false;battle={enemyLevel:el,enemyHp:e.hp,enemyMax:e.maxHp,playerHp:p.maxHp,round:rounds,text:won?"对手倒下，你赢得了胜利！":"本场战斗结束，继续提升实力。",actor:"result"};viewLog=p.battleLog.slice(0,7);save();draw();return;}const ev=events[i++];if(ev.actor==="player"||ev.actor==="counter")battle.enemyHp=Math.max(0,battle.enemyHp-(ev.text.match(/造成 (\d+)/)?Number(ev.text.match(/造成 (\d+)/)[1]):0));if(ev.actor==="enemy"){const m=ev.text.match(/受到 (\d+)/);if(m)battle.playerHp=Math.max(0,battle.playerHp-Number(m[1]));}battle.round=ev.rounds||0;battle.text=ev.text;battle.actor=ev.actor;viewLog.push(ev.text);viewLog=viewLog.slice(-7);draw();},680);}
function reset(){wx.showModal({title:"重置存档",content:"确定删除当前角色的全部成长记录吗？",success:r=>{if(r.confirm){player=fresh();battle={enemyLevel:1,enemyHp:0,enemyMax:1,playerHp:player.hp,round:0,text:"等待挑战",actor:"intro"};viewLog=player.battleLog.slice();save();draw();}}});}
function touchStart(e){lastY=e.touches[0].clientY;moved=false;}
function touchMove(e){const y=e.touches[0].clientY,dy=y-lastY;if(Math.abs(dy)>4)moved=true;if(moved){scroll=Math.max(0,Math.min(Math.max(0,contentHeight-H+155),scroll-dy));draw();}lastY=y;}
function touchEnd(e){if(moved)return;const x=e.changedTouches[0].clientX,y=e.changedTouches[0].clientY;const cy=y+(scroll>0&&y>130?scroll:0);for(let i=hitAreas.length-1;i>=0;i--){const a=hitAreas[i];const yy=y>130?y+scroll:y;if(x>=a.x&&x<=a.x+a.w&&yy>=a.y&&yy<=a.y+a.h){a.action();return;}}}
wx.onTouchStart(touchStart);wx.onTouchMove(touchMove);wx.onTouchEnd(touchEnd);
draw();
