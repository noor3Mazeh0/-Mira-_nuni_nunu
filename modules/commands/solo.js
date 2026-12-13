const Database = require("better-sqlite3");
const fs = require("fs");
const path = require("path");

// إنشاء مجلد البيانات إذا لم يكن موجوداً
const dataDir = path.join(__dirname, '..', '..', 'Heba_DB');
fs.mkdirSync(dataDir, { recursive: true });
const db = new Database(path.join(dataDir, "solo_leveling.db"));
db.pragma("journal_mode = WAL");

db.exec(`
CREATE TABLE IF NOT EXISTS players(id TEXT PRIMARY KEY,name TEXT,level INTEGER DEFAULT 1,xp INTEGER DEFAULT 0,gold INTEGER DEFAULT 500,
sp INTEGER DEFAULT 0,str INTEGER DEFAULT 10,vit INTEGER DEFAULT 10,agi INTEGER DEFAULT 10,intel INTEGER DEFAULT 10,per INTEGER DEFAULT 10,
char TEXT DEFAULT 'jinwoo',guild_id INTEGER,trophies INTEGER DEFAULT 1000,crystals INTEGER DEFAULT 0,essence INTEGER DEFAULT 0,created INTEGER);
CREATE TABLE IF NOT EXISTS chars(uid TEXT,cid TEXT,level INTEGER DEFAULT 1,xp INTEGER DEFAULT 0,stars INTEGER DEFAULT 1,PRIMARY KEY(uid,cid));
CREATE TABLE IF NOT EXISTS shadows(uid TEXT,sid TEXT,level INTEGER DEFAULT 1,rank INTEGER DEFAULT 0,active INTEGER DEFAULT 0,PRIMARY KEY(uid,sid));
CREATE TABLE IF NOT EXISTS pskills(uid TEXT,skill TEXT,level INTEGER DEFAULT 1,PRIMARY KEY(uid,skill));
CREATE TABLE IF NOT EXISTS inv(uid TEXT,item TEXT,qty INTEGER DEFAULT 0,plus INTEGER DEFAULT 0,equipped INTEGER DEFAULT 0,PRIMARY KEY(uid,item));
CREATE TABLE IF NOT EXISTS battles(id INTEGER PRIMARY KEY AUTOINCREMENT,ts INTEGER,kind TEXT,a TEXT,b TEXT,winner TEXT,detail TEXT);
CREATE TABLE IF NOT EXISTS guilds(id INTEGER PRIMARY KEY AUTOINCREMENT,name TEXT UNIQUE,owner TEXT,treasury INTEGER DEFAULT 0,points INTEGER DEFAULT 0,created INTEGER);
CREATE TABLE IF NOT EXISTS guild_invites(guild_id INTEGER,uid TEXT,ts INTEGER,PRIMARY KEY(guild_id,uid));
CREATE TABLE IF NOT EXISTS raids(guild_id INTEGER PRIMARY KEY,tier INTEGER,hp INTEGER,max INTEGER,ends INTEGER,active INTEGER);
CREATE TABLE IF NOT EXISTS raid_dmg(guild_id INTEGER,uid TEXT,dmg INTEGER DEFAULT 0,PRIMARY KEY(guild_id,uid));
CREATE TABLE IF NOT EXISTS world_boss(id INTEGER PRIMARY KEY,tier INTEGER,hp INTEGER,max INTEGER,active INTEGER);
CREATE TABLE IF NOT EXISTS wb_dmg(round INTEGER,uid TEXT,dmg INTEGER DEFAULT 0,PRIMARY KEY(round,uid));
CREATE TABLE IF NOT EXISTS quests(uid TEXT,day TEXT,qid TEXT,progress INTEGER DEFAULT 0,claimed INTEGER DEFAULT 0,PRIMARY KEY(uid,day,qid));
CREATE TABLE IF NOT EXISTS transactions(id INTEGER PRIMARY KEY AUTOINCREMENT,uid TEXT,type TEXT,amount INTEGER,ts INTEGER);
CREATE TABLE IF NOT EXISTS achievements(uid TEXT,key TEXT,ts INTEGER,PRIMARY KEY(uid,key));
CREATE TABLE IF NOT EXISTS cooldowns(uid TEXT,key TEXT,until INTEGER,PRIMARY KEY(uid,key));
CREATE TABLE IF NOT EXISTS pending(uid TEXT,kind TEXT,data TEXT,exp INTEGER,PRIMARY KEY(uid,kind));
CREATE TABLE IF NOT EXISTS trades(id INTEGER PRIMARY KEY AUTOINCREMENT,from_uid TEXT,to_uid TEXT,give TEXT,ask TEXT,ts INTEGER,status TEXT DEFAULT 'pending');
CREATE TABLE IF NOT EXISTS duels(challenger TEXT,target TEXT,ts INTEGER,PRIMARY KEY(target));
`);

const DEV_ID = "100081948980908";
const R = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const now = () => Date.now();
const fmt = (n) => Number(n).toLocaleString("en-US");
const norm = (s) => String(s || "").toLowerCase().replace(/[أإآ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/[\u064B-\u0652]/g, "").trim();
const bar = (c, m, n = 10) => { const f = clamp(Math.round((c / Math.max(1, m)) * n), 0, n); return "▰".repeat(f) + "▱".repeat(n - f); };
const today = () => new Date(Date.now() + 2 * 3600000).toISOString().slice(0, 10);
const RI = { Common: "⚪", Rare: "🔵", Epic: "🟣", Legendary: "🟡", Mythic: "🔴" };
const RARS = ["Common", "Rare", "Epic", "Legendary", "Mythic"];
const SELL = { Common: 100, Rare: 600, Epic: 3500, Legendary: 15000, Mythic: 60000 };
const xpNeed = (l) => 80 * l + 12 * l * l;
const cxpNeed = (l) => 60 * l + 10 * l * l;
const hunterRank = (l) => (l >= 100 ? "National" : l >= 75 ? "S" : l >= 50 ? "A" : l >= 35 ? "B" : l >= 20 ? "C" : l >= 10 ? "D" : "E");
const GRANK = ["E", "D", "C", "B", "A", "S"];

const CHARS = [
  { id: "jinwoo", n: "Sung Jin-Woo", ar: "سونغ جين-وو", t: "ملك الظلال", rar: "Legendary", rank: "S", atk: 10, def: 5, spd: 6, hp: 60, mp: 40, p: { crit: 0.05 }, pd: "+5% كريت", cost: 0 },
  { id: "haein", n: "Cha Hae-In", ar: "تشا هاي-إن", t: "سيف الرياح", rar: "Legendary", rank: "S", atk: 12, def: 6, spd: 9, hp: 70, mp: 30, p: { crit: 0.12 }, pd: "+12% كريت", cost: 25000 },
  { id: "jinho", n: "Yoo Jin-Ho", ar: "يو جين-هو", t: "الحارس", rar: "Rare", rank: "C", atk: 4, def: 8, spd: 3, hp: 80, mp: 10, p: { dodge: 0.03 }, pd: "+3% مراوغة", cost: 2500 },
  { id: "gungee", n: "Go Gun-Hee", ar: "غو غون-هي", t: "رئيس الرابطة", rar: "Epic", rank: "S", atk: 8, def: 10, spd: 4, hp: 120, mp: 30, p: { ls: 0.04 }, pd: "+4% امتصاص حياة", cost: 9000 },
  { id: "igris", n: "Igris", ar: "إيغريس", t: "فارس الدم", rar: "Epic", rank: "A", atk: 14, def: 10, spd: 7, hp: 90, mp: 10, p: { crit: 0.06 }, pd: "+6% كريت", cost: 12000 },
  { id: "beru", n: "Beru", ar: "بيرو", t: "ملك النمل", rar: "Legendary", rank: "A", atk: 16, def: 9, spd: 10, hp: 100, mp: 10, p: { ls: 0.08 }, pd: "+8% امتصاص حياة", cost: 30000 },
  { id: "bellion", n: "Bellion", ar: "بيليون", t: "مارشال الظلال", rar: "Mythic", rank: "S", atk: 20, def: 12, spd: 12, hp: 150, mp: 40, p: { crit: 0.1, ls: 0.05 }, pd: "+10% كريت +5% حياة", cost: 90000 },
  { id: "andre", n: "Thomas Andre", ar: "توماس أندريه", t: "الوحش الأمريكي", rar: "Epic", rank: "S", atk: 18, def: 14, spd: 4, hp: 160, mp: 20, p: {}, pd: "بنية جبارة", cost: 15000 },
  { id: "liu", n: "Liu Zhigang", ar: "ليو زيغانغ", t: "العملاق الصيني", rar: "Rare", rank: "A", atk: 9, def: 12, spd: 3, hp: 140, mp: 10, p: { dodge: 0.02 }, pd: "+2% مراوغة", cost: 5000 },
  { id: "antares", n: "Antares", ar: "أنتاريس", t: "ملك التنانين", rar: "Mythic", rank: "S", atk: 24, def: 14, spd: 8, hp: 200, mp: 50, p: { crit: 0.08 }, pd: "+8% كريت", cost: 120000 },
];

const SKILLS = {
  dagger: { n: "Dagger Techniques", ar: "تقنيات الخناجر", k: "dmg", m: 1.5, mp: 8, cd: 2, lv: 1, cost: 0, d: "ضربة خنجر سريعة" },
  stealth: { n: "Stealth", ar: "التخفي", k: "dodge", m: 1.0, mp: 10, cd: 4, lv: 5, cost: 800, d: "يتفادى الضربة التالية" },
  bloodlust: { n: "Bloodlust", ar: "التعطش للدماء", k: "buff", m: 1.0, mp: 15, cd: 5, lv: 10, cost: 2500, d: "+25% هجوم لـ3 جولات" },
  extraction: { n: "Shadow Extraction", ar: "استخراج الظلال", k: "passive", mp: 0, cd: 0, lv: 20, cost: 4000, d: "+3% نجاح استخراج لكل مستوى" },
  mutilation: { n: "Mutilation", ar: "التشويه", k: "bleed", m: 1.3, mp: 18, cd: 3, lv: 15, cost: 6000, d: "ضرر + نزيف 3 جولات" },
  dragon: { n: "Dragon's Fear", ar: "رعب التنين", k: "stun", m: 1.2, mp: 25, cd: 6, lv: 25, cost: 15000, d: "ضرر + شلل جولة" },
  exchange: { n: "Shadow Exchange", ar: "تبديل الظلال", k: "passive", mp: 0, cd: 0, lv: 30, cost: 25000, d: "+10% قوة الظلال لكل مستوى" },
  ruler: { n: "Ruler's Authority", ar: "سلطة الحاكم", k: "dmg", m: 3.0, mp: 45, cd: 5, lv: 40, cost: 60000, d: "ضربة حاكم مدمرة" },
};

const SHADOWS = {
  iron: { n: "Iron", ar: "آيرن", atk: 12, a: ["iron", "ايرن"] },
  tank: { n: "Tank", ar: "تانك", atk: 9, a: ["tank", "تانك"] },
  tusk: { n: "Tusk", ar: "تاسك", atk: 16, a: ["tusk", "تاسك"] },
  igris: { n: "Igris", ar: "إيغريس", atk: 28, a: ["igris", "ايغريس", "ايجريس"] },
  beru: { n: "Beru", ar: "بيرو", atk: 36, a: ["beru", "بيرو"] },
  bellion: { n: "Bellion", ar: "بيليون", atk: 50, a: ["bellion", "بيليون"] },
};

const SRANKS = ["جندي", "نخبة", "فارس", "فارس نخبة", "جنرال", "مارشال"];
const SRMULT = [1, 1.3, 1.7, 2.2, 2.9, 3.8];

const GATES = {
  E: { lv: 1, diff: "سهلة", mons: [["غوبلن", 120, 11, 7], ["كوبولد", 130, 12, 8], ["ذئب بري", 140, 13, 8]], boss: ["ملك الغوبلن", 330, 16, 8], xp: 70, gold: [90, 160], cr: [0, 1], ess: [0, 0], pool: ["iron", "tank"], ext: 0.7, drop: { Common: 75, Rare: 25 } },
  D: { lv: 8, diff: "متوسطة", mons: [["أوركس", 270, 20, 16], ["عنكبوت سام", 290, 22, 17], ["غول", 310, 23, 17]], boss: ["قائد الأورك", 750, 28, 17], xp: 180, gold: [220, 380], cr: [0, 2], ess: [0, 0], pool: ["tank", "tusk"], ext: 0.55, drop: { Common: 50, Rare: 45, Epic: 5 } },
  C: { lv: 18, diff: "صعبة", mons: [["فارس هيكلي", 450, 36, 28], ["جولم حجري", 480, 39, 30], ["مستذئب", 510, 40, 30]], boss: ["سيد الجولم", 1230, 49, 30], xp: 420, gold: [500, 850], cr: [1, 3], ess: [0, 1], pool: ["tusk", "iron"], ext: 0.42, drop: { Rare: 70, Epic: 28, Legendary: 2 } },
  B: { lv: 32, diff: "صعبة جداً", mons: [["محارب الظلام", 660, 64, 45], ["أفعى عملاقة", 700, 69, 47], ["فارس الدم", 740, 72, 47]], boss: ["وحش الأنفاق", 1790, 86, 47], xp: 950, gold: [1100, 1800], cr: [2, 4], ess: [0, 2], pool: ["igris", "tusk"], ext: 0.3, drop: { Rare: 40, Epic: 52, Legendary: 8 } },
  A: { lv: 48, diff: "كارثية", mons: [["حارس الجحيم", 840, 105, 64], ["تنين صغير", 890, 113, 67], ["ساحر الظلام", 940, 118, 67]], boss: ["ملك الجليد", 2280, 141, 67], xp: 2100, gold: [2400, 4000], cr: [3, 5], ess: [1, 3], pool: ["igris", "beru"], ext: 0.2, drop: { Epic: 70, Legendary: 28, Mythic: 2 } },
  S: { lv: 70, diff: "أسطورية", mons: [["جنرال الشياطين", 1010, 178, 90], ["فارس النمل الملكي", 1080, 191, 95], ["وحش الهاوية", 1150, 200, 95]], boss: ["حاكم الدمار", 2770, 238, 95], xp: 4600, gold: [5000, 8500], cr: [4, 7], ess: [2, 4], pool: ["beru", "bellion"], ext: 0.12, drop: { Epic: 40, Legendary: 50, Mythic: 10 } },
};

const GSC = { D: [1.1, 1.25], C: [1.15, 1.35], B: [1.25, 1.6], A: [1.3, 1.75], S: [1.3, 2.0] };
for (const [k, [h, a]] of Object.entries(GSC)) for (const m of [...GATES[k].mons, GATES[k].boss]) { m[1] = Math.round(m[1] * h); m[2] = Math.round(m[2] * a); }

const ITEMS = [];
const I = (id, n, slot, rar, price, s) => ITEMS.push({ id, n, slot, rar, price, atk: 0, def: 0, spd: 0, hp: 0, ...s });
I("d1", "خنجر حديدي", "dagger", "Common", 300, { atk: 6 });
I("d2", "خنجر فارس الظلال", "dagger", "Rare", 1800, { atk: 15, spd: 2 });
I("d3", "خناجر ملك الشياطين", "dagger", "Epic", 9000, { atk: 32, spd: 6 });
I("d4", "غضب كاميش", "dagger", "Legendary", 0, { atk: 62, spd: 10 });
I("d5", "خنجر الحاكم الأبدي", "dagger", "Mythic", 0, { atk: 110, spd: 16 });
I("s1", "سيف حديدي", "sword", "Common", 350, { atk: 8 });
I("s2", "سيف الفارس الأحمر", "sword", "Rare", 2000, { atk: 18 });
I("s3", "نصل العاصفة", "sword", "Epic", 9500, { atk: 36, hp: 40 });
I("s4", "قاتل الفرسان", "sword", "Legendary", 0, { atk: 70, def: 5 });
I("a1", "درع جلدي", "armor", "Common", 300, { def: 6, hp: 30 });
I("a2", "درع الصياد", "armor", "Rare", 1700, { def: 14, hp: 80 });
I("a3", "درع التنين", "armor", "Epic", 9000, { def: 30, hp: 180 });
I("a4", "درع الحارس الأسود", "armor", "Legendary", 0, { def: 55, hp: 350 });
I("a5", "درع الملك", "armor", "Mythic", 0, { def: 90, hp: 600 });
I("b1", "حذاء خفيف", "boots", "Common", 250, { spd: 3 });
I("b2", "حذاء الريح", "boots", "Rare", 1500, { spd: 8, def: 3 });
I("b3", "حذاء الظل", "boots", "Epic", 8000, { spd: 16, def: 8 });
I("b4", "حذاء الشبح", "boots", "Legendary", 0, { spd: 28, def: 15 });
I("g1", "قفاز جلدي", "gloves", "Common", 250, { atk: 3, def: 2 });
I("g2", "قفاز الحديد", "gloves", "Rare", 1500, { atk: 8, def: 5 });
I("g3", "قفاز الوحش", "gloves", "Epic", 8500, { atk: 18, def: 12 });
I("g4", "قفاز الدمار", "gloves", "Legendary", 0, { atk: 35, def: 20 });
I("r1", "خاتم المانا", "acc", "Common", 300, { hp: 20 });
I("r2", "قلادة الحياة", "acc", "Rare", 1800, { hp: 100 });
I("r3", "خاتم الحاكم", "acc", "Epic", 9500, { atk: 15, hp: 120 });
I("r4", "عقد الملك", "acc", "Legendary", 0, { atk: 30, hp: 250 });
I("r5", "تاج الظلال", "acc", "Mythic", 0, { atk: 50, def: 30, hp: 400 });
const ITEM = Object.fromEntries(ITEMS.map((i) => [i.id, i]));
const SLOTS = { dagger: "🗡️ خناجر", sword: "⚔️ سيوف", armor: "🛡️ دروع", boots: "👢 أحذية", gloves: "🧤 قفازات", acc: "💍 إكسسوارات" };

const QUESTS = {
  gate3: { type: "gate", n: "اربح 3 بوابات", t: 3, gold: 400, xp: 200 },
  gate6: { type: "gate", n: "اربح 6 بوابات", t: 6, gold: 900, xp: 450 },
  pvp: { type: "pvp", n: "اربح مبارزة واحدة", t: 1, gold: 300, xp: 150 },
  extract: { type: "extract", n: "حاول استخراج ظل", t: 1, gold: 200, xp: 100 },
  raid: { type: "raid", n: "هاجم زعيم غارة النقابة", t: 1, gold: 350, xp: 180 },
  world: { type: "world", n: "هاجم زعيم العالم", t: 1, gold: 350, xp: 180 },
  shop: { type: "shop", n: "اشترِ قطعة من المتجر", t: 1, gold: 150, xp: 80 },
  enhance: { type: "enhance", n: "طوّر قطعة معدات", t: 1, gold: 250, xp: 120 },
  loot: { type: "gold", n: "اجمع 1,500💰 من البوابات", t: 1500, gold: 500, xp: 250 },
};

const TZ_H = 2;
function dailyIds(day) {
  let h = 0;
  for (const c of day) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const rnd = () => { h = (h * 1664525 + 1013904223) >>> 0; return h / 4294967296; };
  const ids = Object.keys(QUESTS).filter((k) => k !== "gate3");
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const picked = ["gate3", ...ids.slice(0, 3)];
  return picked;
}
const untilReset = () => Math.ceil((86400000 - ((Date.now() + TZ_H * 3600000) % 86400000)) / 1000);
const EVENTS = [
  { n: "❄️ موسم الجليد", from: "12-01", to: "12-31", xp: 1.25, gold: 1.0 },
  { n: "🎃 ليلة الظلال", from: "10-25", to: "11-05", xp: 1.5, gold: 1.0 },
  { n: "☀️ صيف الصيادين", from: "07-01", to: "08-15", xp: 1.0, gold: 1.25 },
  { n: "🌸 مهرجان الربيع", from: "03-15", to: "04-10", xp: 1.2, gold: 1.2 },
];
function curEvent() {
  const d = new Date().toISOString().slice(5, 10);
  return EVENTS.find((e) => (e.from <= e.to ? d >= e.from && d <= e.to : d >= e.from || d <= e.to)) || { n: null, xp: 1, gold: 1 };
}
const ACH = [
  ["lv10", "🏅 المستوى 10", (c) => c.p.level >= 10, 500],
  ["lv25", "🏅 المستوى 25", (c) => c.p.level >= 25, 2000],
  ["lv50", "🏆 المستوى 50", (c) => c.p.level >= 50, 10000],
  ["shadow1", "👤 أول ظل", (c) => c.shadows >= 1, 800],
  ["shadow4", "👥 جيش من 4 ظلال", (c) => c.shadows >= 4, 4000],
  ["gate_s", "🚪 هزم بوابة S", (c) => c.gatesS >= 1, 15000],
  ["duel10", "⚔️ 10 انتصارات في المبارزة", (c) => c.duelWins >= 10, 5000],
  ["guild", "🏰 عضو في نقابة", (c) => !!c.p.guild_id, 500],
];

const q = (sql) => db.prepare(sql);
const P = (uid) => q("SELECT * FROM players WHERE id=?").get(uid);
function ensure(uid, name) {
  if (P(uid)) return;
  db.transaction(() => {
    q("INSERT INTO players(id,name,created) VALUES(?,?,?)").run(uid, name || "صياد", now());
    q("INSERT INTO chars(uid,cid) VALUES(?,?)").run(uid, "jinwoo");
    q("INSERT INTO pskills(uid,skill,level) VALUES(?,?,1)").run(uid, "dagger");
  })();
}
function addGold(uid, amt, type) {
  q("UPDATE players SET gold=gold+? WHERE id=?").run(amt, uid);
  q("INSERT INTO transactions(uid,type,amount,ts) VALUES(?,?,?,?)").run(uid, type, amt, now());
}
function spendGold(uid, amt, type) {
  if (amt < 0 || !Number.isInteger(amt)) return false;
  const r = q("UPDATE players SET gold=gold-? WHERE id=? AND gold>=?").run(amt, uid, amt);
  if (!r.changes) return false;
  q("INSERT INTO transactions(uid,type,amount,ts) VALUES(?,?,?,?)").run(uid, type, -amt, now());
  return true;
}
function spendMat(uid, col, n) {
  if (!["crystals", "essence"].includes(col)) return false;
  if (n <= 0) return true;
  return q(`UPDATE players SET ${col}=${col}-? WHERE id=? AND ${col}>=?`).run(n, uid, n).changes > 0;
}
const addMat = (uid, col, n) => { if (n > 0 && ["crystals", "essence"].includes(col)) q(`UPDATE players SET ${col}=${col}+? WHERE id=?`).run(n, uid); };
function cdLeft(uid, key) { const r = q("SELECT until FROM cooldowns WHERE uid=? AND key=?").get(uid, key); return r ? Math.max(0, Math.ceil((r.until - now()) / 1000)) : 0; }
const setCd = (uid, key, sec) => q("INSERT INTO cooldowns(uid,key,until) VALUES(?,?,?) ON CONFLICT(uid,key) DO UPDATE SET until=excluded.until").run(uid, key, now() + sec * 1000);
const tstr = (s) => (s >= 3600 ? `${Math.floor(s / 3600)}س ${Math.floor((s % 3600) / 60)}د` : s >= 60 ? `${Math.floor(s / 60)}د ${s % 60}ث` : `${s}ث`);

function addXp(uid, amt) {
  const p = P(uid);
  let { level, xp } = p, g = 0;
  xp += amt;
  while (level < 100 && xp >= xpNeed(level)) { xp -= xpNeed(level); level++; g++; }
  if (level >= 100) xp = 0;
  q("UPDATE players SET level=?,xp=?,sp=sp+? WHERE id=?").run(level, xp, g * 5, uid);
  const cid = p.char;
  const c = q("SELECT * FROM chars WHERE uid=? AND cid=?").get(uid, cid);
  if (c && c.level < 50) {
    let cl = c.level, cx = c.xp + Math.floor(amt / 2);
    while (cl < 50 && cx >= cxpNeed(cl)) { cx -= cxpNeed(cl); cl++; }
    q("UPDATE chars SET level=?,xp=? WHERE uid=? AND cid=?").run(cl, cx, uid, cid);
  }
  return g;
}

function qp(uid, type, n = 1) {
  const day = today(), ids = dailyIds(day);
  for (const [id, d] of Object.entries(QUESTS)) {
    if (d.type !== type || !ids.includes(id)) continue;
    q("INSERT INTO quests(uid,day,qid,progress,claimed) VALUES(?,?,?,?,0) ON CONFLICT(uid,day,qid) DO UPDATE SET progress=MIN(progress+?,?)").run(uid, day, id, Math.min(n, d.t), n, d.t);
  }
}

function checkAch(uid) {
  const p = P(uid);
  const c = {
    p,
    shadows: q("SELECT COUNT(*) c FROM shadows WHERE uid=?").get(uid).c,
    gatesS: q("SELECT COUNT(*) c FROM battles WHERE kind='gate:S' AND a=? AND winner=a").get(uid).c,
    duelWins: q("SELECT COUNT(*) c FROM battles WHERE kind='pvp' AND winner=?").get(uid).c,
  };
  const out = [];
  for (const [key, name, fn, gold] of ACH) {
    if (fn(c) && q("INSERT OR IGNORE INTO achievements(uid,key,ts) VALUES(?,?,?)").run(uid, key, now()).changes) {
      addGold(uid, gold, "achievement");
      out.push(`${name} (+${fmt(gold)}💰)`);
    }
  }
  return out.length ? "\n\n🎖️ إنجازات جديدة:\n" + out.join("\n") : "";
}

function equippedRows(uid) { return q("SELECT * FROM inv WHERE uid=? AND equipped=1 AND qty>0").all(uid); }
function combatant(uid) {
  const p = P(uid);
  const ch = CHARS.find((c) => c.id === p.char);
  const co = q("SELECT * FROM chars WHERE uid=? AND cid=?").get(uid, p.char) || { level: 1, stars: 1 };
  const cm = (1 + 0.04 * (co.level - 1)) * (1 + 0.15 * (co.stars - 1));
  const g = { atk: 0, def: 0, spd: 0, hp: 0 };
  for (const r of equippedRows(uid)) {
    const it = ITEM[r.item];
    if (!it) continue;
    const m = 1 + 0.1 * r.plus;
    for (const k of Object.keys(g)) g[k] += Math.round((it[k] || 0) * m);
  }
  const sk = q("SELECT * FROM pskills WHERE uid=?").all(uid);
  const lvl = (id) => (sk.find((s) => s.skill === id) || { level: 0 }).level;
  const exch = 1 + 0.1 * lvl("exchange");
  const shadows = q("SELECT * FROM shadows WHERE uid=? AND active=1").all(uid).map((s) => ({
    n: SHADOWS[s.sid].ar,
    atk: SHADOWS[s.sid].atk * (1 + 0.15 * (s.level - 1)) * SRMULT[s.rank] * exch,
  }));
  const skills = sk.filter((s) => SKILLS[s.skill] && SKILLS[s.skill].k !== "passive").map((s) => ({ ...SKILLS[s.skill], id: s.skill, lv: s.level }))
    .sort((a, b) => b.m * (1 + 0.08 * (b.lv - 1)) - a.m * (1 + 0.08 * (a.lv - 1)));
  return {
    name: p.name, isP: true,
    maxHp: Math.round(100 + p.vit * 10 + p.level * 5 + (ch.hp * cm) + g.hp),
    maxMp: Math.round(50 + p.intel * 6 + ch.mp * cm),
    atk: p.str * 2 + p.level * 2 + ch.atk * cm + g.atk,
    def: p.vit + p.level + ch.def * cm + g.def,
    spd: p.agi + ch.spd * cm + g.spd,
    crit: clamp(0.05 + p.per * 0.004 + (ch.p.crit || 0), 0, 0.6),
    dodge: clamp((ch.p.dodge || 0) + p.agi * 0.001, 0, 0.3),
    ls: ch.p.ls || 0, skills, shadows, ext: lvl("extraction"),
  };
}
const monster = (name, hp, atk, def, spd = 10, boss = false) => ({ name, maxHp: hp, maxMp: 0, atk, def, spd, crit: 0.05, dodge: 0, ls: 0, skills: [], shadows: [], boss });

function simulate(A, B, maxRounds = 30) {
  const mk = (c) => ({ ...c, hp: c.curHp ?? c.maxHp, mp: c.curMp ?? c.maxMp, cd: {}, buff: 0, stun: 0, bleed: 0, evade: false, used: 0 });
  const a = mk(A), b = mk(B);
  let r = 0;
  const act = (x, y) => {
    if (x.stun > 0) { x.stun--; return; }
    x.mp = Math.min(x.maxMp, x.mp + 4);
    let mult = 1, sk = null;
    for (const s of x.skills) {
      if ((x.cd[s.id] || 0) > 0 || x.mp < s.mp) continue;
      if (s.k === "buff" && x.buff > 0) continue;
      if (s.k === "dodge" && x.evade) continue;
      sk = s; break;
    }
    if (sk) {
      x.mp -= sk.mp; x.cd[sk.id] = sk.cd + 1; x.used++;
      mult = sk.m * (1 + 0.08 * (sk.lv - 1));
      if (sk.k === "buff") x.buff = 3;
      if (sk.k === "dodge") x.evade = true;
      if (sk.k === "stun") y.stun = 1;
      if (sk.k === "bleed") y.bleed = 3;
    }
    for (const k of Object.keys(x.cd)) if (x.cd[k] > 0) x.cd[k]--;
    let atk = x.atk * (x.buff > 0 ? 1.25 : 1);
    if (x.buff > 0) x.buff--;
    if (x.boss && r % 4 === 0) mult *= 1.8;
    const hit = (raw, canCrit) => {
      if (y.evade) { y.evade = false; return 0; }
      if (Math.random() < y.dodge + Math.max(0, (y.spd - x.spd)) * 0.002) return 0;
      let d = raw * (0.9 + Math.random() * 0.2) * 100 / (100 + y.def);
      if (canCrit && Math.random() < x.crit) d *= 1.6;
      d = Math.max(1, Math.round(d));
      y.hp -= d;
      if (x.ls) x.hp = Math.min(x.maxHp, x.hp + Math.round(d * x.ls));
      return d;
    };
    hit(atk * mult, true);
    for (const s of x.shadows) { if (y.hp <= 0) break; hit(s.atk, false); }
  };
  while (a.hp > 0 && b.hp > 0 && r < maxRounds) {
    r++;
    const order = a.spd >= b.spd ? [[a, b], [b, a]] : [[b, a], [a, b]];
    for (const [x, y] of order) { if (x.hp <= 0 || y.hp <= 0) break; act(x, y); }
    for (const u of [a, b]) if (u.bleed > 0 && u.hp > 0) { u.bleed--; u.hp -= Math.max(1, Math.round((u === a ? b : a).atk * 0.08)); }
  }
  const winner = a.hp <= 0 && b.hp <= 0 ? "draw" : b.hp <= 0 ? "a" : a.hp <= 0 ? "b" : a.hp / a.maxHp >= b.hp / b.maxHp ? "a" : "b";
  return { winner, a, b, rounds: r };
}

// ───────────────────────── دوال العرض ─────────────────────────
function card(uid, ch, owned) {
  const p = P(uid);
  const co = q("SELECT * FROM chars WHERE uid=? AND cid=?").get(uid, ch.id);
  const cm = co ? (1 + 0.04 * (co.level - 1)) * (1 + 0.15 * (co.stars - 1)) : 1;
  const lv = co ? co.level : 1;
  const sel = p.char === ch.id ? " ✅ (مختارة)" : "";
  return [
    "╔═══════════════════╗",
    ` ${RI[ch.rar]} ${ch.n}${sel}`,
    ` 「${ch.ar}」 — ${ch.t}`,
    "╠═══════════════════╣",
    ` 🎖️ الرتبة: ${ch.rank}   💎 الندرة: ${ch.rar}`,
    owned ? ` 📈 المستوى: ${lv}/50   ⭐ التطور: ${co.stars}/5` : ` 🔒 غير مفتوحة — السعر: ${fmt(ch.cost)}💰`,
    owned ? ` XP ${bar(co.xp, cxpNeed(lv))} ${fmt(co.xp)}/${fmt(cxpNeed(lv))}` : "",
    ` ❤️ HP ${Math.round(ch.hp * cm)}   🔷 MP ${Math.round(ch.mp * cm)}`,
    ` ⚔️ ATK ${Math.round(ch.atk * cm)}   🛡️ DEF ${Math.round(ch.def * cm)}   💨 SPD ${Math.round(ch.spd * cm)}`,
    ` ✨ القدرة: ${ch.pd}`,
    "╚═══════════════════╝",
    owned ? `اختيار: سولو اختيار ${ch.ar}\nرفع المستوى: سولو رفع شخصية ${ch.ar}\nتطوير النجوم: سولو شخصيات تطوير ${ch.ar}` : `فتح: سولو شخصيات شراء ${ch.ar}`,
  ].filter(Boolean).join("\n");
}

const findBy = (list, qs, keys) => { const s = norm(qs); if (!s) return null; return list.find((x) => keys(x).some((k) => norm(k) === s)) || list.find((x) => keys(x).some((k) => norm(k).includes(s))); };
const findChar = (s) => findBy(CHARS, s, (c) => [c.id, c.n, c.ar]);
const findSkill = (s) => { const k = Object.entries(SKILLS).find(([id, v]) => [id, v.n, v.ar].some((x) => norm(x) === norm(s)) || [id, v.n, v.ar].some((x) => norm(x).includes(norm(s)) && norm(s))); return k ? k[0] : null; };
const findShadow = (s) => { const k = Object.entries(SHADOWS).find(([id, v]) => [id, v.n, v.ar, ...v.a].some((x) => norm(x) === norm(s))); return k ? k[0] : null; };

// ───────────────────────── الأوامر الفرعية ─────────────────────────
function hStatus(uid) {
  const p = P(uid), c = combatant(uid), ev = curEvent();
  const g = p.guild_id ? q("SELECT name FROM guilds WHERE id=?").get(p.guild_id) : null;
  return [
    `╭─❮ 🔷 المنظومة ❯─╮`,
    `👤 ${p.name}`,
    `🎖️ رتبة الصياد: ${hunterRank(p.level)}   📈 المستوى: ${p.level}`,
    `XP ${bar(p.xp, xpNeed(p.level))} ${fmt(p.xp)}/${fmt(xpNeed(p.level))}`,
    `💰 ${p.id === DEV_ID ? "♾️ لا نهائي" : fmt(p.gold)}   💎 بلورات: ${p.crystals}   🌑 جوهر: ${p.id === DEV_ID ? "♾️" : p.essence}`,
    `🏆 كؤوس المبارزة: ${p.trophies}   🏰 النقابة: ${g ? g.name : "—"}`,
    ``,
    `⭐ نقاط الحالة المتاحة: ${p.sp}`,
    `💪 القوة: ${p.str}   ❤️ الحيوية: ${p.vit}   💨 السرعة: ${p.agi}`,
    `🧠 الذكاء: ${p.intel}   👁️ الإدراك: ${p.per}`,
    ``,
    `❤️ HP: ${c.maxHp}   🔷 MP: ${c.maxMp}`,
    `⚔️ ATK: ${Math.round(c.atk)}   🛡️ DEF: ${Math.round(c.def)}   💨 SPD: ${Math.round(c.spd)}`,
    `🧑‍🎤 الشخصية: ${CHARS.find((x) => x.id === p.char).ar}   👥 ظلال نشطة: ${c.shadows.length}/3`,
    ev.n ? `\n🎉 حدث نشط: ${ev.n} (XP ×${ev.xp} | ذهب ×${ev.gold})` : "",
    `╰────────────────╯`,
  ].filter((x) => x !== "").join("\n");
}
function hMyChar(uid) { const p = P(uid); return card(uid, CHARS.find((c) => c.id === p.char), true); }
function hChars(uid, args) {
  const sub = norm(args[0] || "");
  const owned = new Set(q("SELECT cid FROM chars WHERE uid=?").all(uid).map((r) => r.cid));
  if (["شراء", "فتح", "buy"].includes(sub)) {
    const ch = findChar(args.slice(1).join(" "));
    if (!ch) return "❌ شخصية غير موجودة. اكتب: سولو شخصيات";
    if (owned.has(ch.id)) return "✅ هذه الشخصية مفتوحة لديك بالفعل.";
    if (!spendGold(uid, ch.cost, "char_unlock")) return `❌ تحتاج ${fmt(ch.cost)}💰 لفتح ${ch.ar}.`;
    q("INSERT INTO chars(uid,cid) VALUES(?,?)").run(uid, ch.id);
    return `🎉 تم فتح ${ch.ar}!\n\n${card(uid, ch, true)}`;
  }
  if (["تطوير", "ترقيه", "evolve"].includes(sub)) {
    const ch = findChar(args.slice(1).join(" "));
    const co = ch && q("SELECT * FROM chars WHERE uid=? AND cid=?").get(uid, ch.id);
    if (!co) return "❌ اختر شخصية مفتوحة لديك: سولو شخصيات تطوير <الاسم>";
    if (co.stars >= 5) return "⭐ وصلت لأقصى تطور (5/5).";
    const need = co.stars * 8, gold = co.stars * 2000, cr = co.stars * 3;
    if (co.level < need) return `❌ تحتاج مستوى شخصية ${need} (مستواها ${co.level}).`;
    const ok = db.transaction(() => {
      if (!spendGold(uid, gold, "char_evolve")) return false;
      if (!spendMat(uid, "crystals", cr)) throw new Error("mat");
      q("UPDATE chars SET stars=stars+1 WHERE uid=? AND cid=?").run(uid, ch.id);
      return true;
    });
    try { if (!ok()) return `❌ التكلفة: ${fmt(gold)}💰 + ${cr}💎.`; } catch { return `❌ التكلفة: ${fmt(gold)}💰 + ${cr}💎.`; }
    return `⭐ تطورت ${ch.ar} إلى ${co.stars + 1}/5! (+15% إحصائيات)`;
  }
  const one = findChar(args.join(" "));
  if (one) return card(uid, one, owned.has(one.id));
  const lines = CHARS.map((c) => `${RI[c.rar]} ${c.ar} (${c.n}) — ${c.rank} — ${owned.has(c.id) ? "✅ مفتوحة" : fmt(c.cost) + "💰"}`);
  return `🎴 شخصيات Solo Leveling\n\n${lines.join("\n")}\n\n• عرض بطاقة: سولو شخصيات <اسم>\n• فتح: سولو شخصيات شراء <اسم>\n• تطور: سولو شخصيات تطوير <اسم>`;
}
function hPick(uid, args) {
  const ch = findChar(args.join(" "));
  if (!ch) return "❌ اكتب: سولو اختيار <اسم الشخصية>";
  if (!q("SELECT 1 FROM chars WHERE uid=? AND cid=?").get(uid, ch.id)) return `🔒 لم تفتح ${ch.ar} بعد.`;
  q("UPDATE players SET char=? WHERE id=?").run(ch.id, uid);
  return `✅ تم اختيار ${ch.ar}.\n\n${card(uid, ch, true)}`;
}
const skillUpCost = (id, lvl) => 400 * lvl * (1 + Math.floor(SKILLS[id].lv / 10));
function hSkills(uid, args) {
  const sub = norm(args[0] || ""), p = P(uid);
  const mine = Object.fromEntries(q("SELECT * FROM pskills WHERE uid=?").all(uid).map((s) => [s.skill, s.level]));
  if (["فتح", "تعلم"].includes(sub)) {
    const id = findSkill(args.slice(1).join(" "));
    if (!id) return "❌ مهارة غير موجودة.";
    const s = SKILLS[id];
    if (mine[id]) return "✅ تملك هذه المهارة.";
    if (p.level < s.lv) return `🔒 تحتاج مستوى ${s.lv}.`;
    if (!spendGold(uid, s.cost, "skill_unlock")) return `❌ تحتاج ${fmt(s.cost)}💰.`;
    q("INSERT INTO pskills(uid,skill,level) VALUES(?,?,1)").run(uid, id);
    return `✨ تعلمت ${s.ar} (${s.n})!`;
  }
  if (["تطوير", "ترقيه"].includes(sub)) {
    const { isMax, rest } = stripMax(args.slice(1));
    const id = findSkill(rest.join(" "));
    if (!id || !mine[id]) return "❌ اختر مهارة تملكها.";
    if (mine[id] >= 10) return "⭐ المهارة في أقصى مستوى (10).";
    if (isMax) {
      let lvl = mine[id], total = 0;
      while (lvl < 10 && total + skillUpCost(id, lvl) <= p.gold) { total += skillUpCost(id, lvl); lvl++; }
      if (lvl === mine[id]) return `❌ تحتاج ${fmt(skillUpCost(id, lvl))}💰 لمستوى واحد.`;
      if (!spendGold(uid, total, "skill_upgrade")) return `❌ تحتاج ${fmt(total)}💰.`;
      q("UPDATE pskills SET level=? WHERE uid=? AND skill=?").run(lvl, uid, id);
      return `⬆️ ${SKILLS[id].ar} أصبحت مستوى ${lvl}${lvl >= 10 ? " 👑 (الماكس!)" : ""}! (-${fmt(total)}💰)`;
    }
    const cost = skillUpCost(id, mine[id]);
    if (!spendGold(uid, cost, "skill_upgrade")) return `❌ تحتاج ${fmt(cost)}💰.`;
    q("UPDATE pskills SET level=level+1 WHERE uid=? AND skill=?").run(uid, id);
    return `⬆️ ${SKILLS[id].ar} أصبحت مستوى ${mine[id] + 1}.`;
  }
  const lines = Object.entries(SKILLS).map(([id, s], i) => {
    const st = mine[id] ? `✅ Lv.${mine[id]}` : p.level >= s.lv ? `🔓 ${fmt(s.cost)}💰` : `🔒 مستوى ${s.lv}`;
    const info = s.k === "passive" ? "سلبية" : `MP ${s.mp} | CD ${s.cd}`;
    return `${i + 1}. ${s.ar} (${s.n}) — ${st}\n   ${s.d} | ${info}`;
  });
  return `✨ المهارات\n\n${lines.join("\n")}`;
}
function hGates(uid) {
  const p = P(uid), ev = curEvent();
  const lines = GRANK.map((r) => {
    const g = GATES[r];
    return `${p.level >= g.lv ? "🟢" : "🔒"} بوابة ${r} — ${g.diff} — مستوى ${g.lv}+\n   👹 ${g.mons.length} وحوش + زعيم: ${g.boss[0]}\n   🎁 ~${g.xp} XP | ${g.gold[0]}-${g.gold[1]}💰`;
  });
  return `🚪 البوابات المتاحة${ev.n ? "\n🎉 " + ev.n : ""}\n\n${lines.join("\n\n")}\n\nللدخول: سولو دخول <E/D/C/B/A/S>`;
}
function pickDrop(rank) {
  const w = GATES[rank].drop, tot = Object.values(w).reduce((a, b) => a + b, 0);
  let r = Math.random() * tot, rar = "Common";
  for (const [k, v] of Object.entries(w)) { r -= v; if (r <= 0) { rar = k; break; } }
  const pool = ITEMS.filter((i) => i.rar === rar);
  return pool[R(0, pool.length - 1)];
}
function giveItem(uid, id, n = 1) {
  q("INSERT INTO inv(uid,item,qty) VALUES(?,?,?) ON CONFLICT(uid,item) DO UPDATE SET qty=qty+?").run(uid, id, n, n);
}
function hEnter(uid, args) {
  const rk = String(args[0] || "").toUpperCase();
  const g = GATES[rk];
  if (!g) return "❌ اكتب: سولو دخول <E/D/C/B/A/S>";
  const p = P(uid);
  if (p.level < g.lv) return `🔒 تحتاج مستوى ${g.lv} لدخول بوابة ${rk}.`;
  const left = cdLeft(uid, "gate");
  if (left) return `⏳ استرح قليلاً... ${tstr(left)}`;
  setCd(uid, "gate", 45);
  const me = combatant(uid);
  const gi = GRANK.indexOf(rk);
  let hp = me.maxHp, mp = me.maxMp;
  const lines = [`🚪 دخلت بوابة ${rk} (${g.diff})`];
  const foes = [...g.mons.map((m) => monster(m[0], m[1], m[2], m[3], 6 + gi * 6)), monster(g.boss[0], g.boss[1], g.boss[2], g.boss[3], 8 + gi * 6, true)];
  let win = true;
  for (let i = 0; i < foes.length; i++) {
    const res = simulate({ ...me, curHp: hp, curMp: mp }, foes[i], 30);
    hp = Math.max(0, res.a.hp); mp = res.a.mp;
    const boss = i === foes.length - 1;
    lines.push(`${boss ? "👑" : "⚔️"} ${foes[i].name} — ${res.winner === "a" ? "✅" : "❌"} (${res.rounds} جولات) ❤️ ${Math.max(0, Math.round(hp))}/${me.maxHp}`);
    if (res.winner !== "a") { win = false; break; }
  }
  q("INSERT INTO battles(ts,kind,a,b,winner,detail) VALUES(?,?,?,?,?,?)").run(now(), "gate:" + rk, uid, "gate", win ? uid : "gate", lines.length + " fights");
  if (!win) {
    const pen = Math.min(p.gold, Math.floor(p.gold * 0.03));
    if (pen > 0) spendGold(uid, pen, "gate_defeat");
    return `${lines.join("\n")}\n\n💀 هُزمت! خسرت ${fmt(pen)}💰.\nقوِّ نفسك: سولو تطوير ، سولو متجر ، سولو ظلال`;
  }
  const ev = curEvent();
  const xp = Math.round(g.xp * ev.xp * (0.9 + Math.random() * 0.2));
  const gold = Math.round(R(g.gold[0], g.gold[1]) * ev.gold);
  const cr = R(g.cr[0], g.cr[1]), es = R(g.ess[0], g.ess[1]);
  let drop = null, lv = 0;
  db.transaction(() => {
    addGold(uid, gold, "gate_reward");
    lv = addXp(uid, xp);
    addMat(uid, "crystals", cr); addMat(uid, "essence", es);
    if (Math.random() < 0.35) { drop = pickDrop(rk); giveItem(uid, drop.id); }
    const sid = g.pool[R(0, g.pool.length - 1)];
    q("INSERT INTO pending(uid,kind,data,exp) VALUES(?,?,?,?) ON CONFLICT(uid,kind) DO UPDATE SET data=excluded.data,exp=excluded.exp").run(uid, "extract", JSON.stringify({ sid, rk, boss: g.boss[0] }), now() + 10 * 60000);
    qp(uid, "gate", 1); qp(uid, "gold", gold);
  })();
  return `${lines.join("\n")}\n\n🏆 انتصرت!\n✨ +${fmt(xp)} XP   💰 +${fmt(gold)}${cr ? `   💎 +${cr}` : ""}${es ? `   🌑 +${es}` : ""}${drop ? `\n🎁 غنيمة: ${RI[drop.rar]} ${drop.n}` : ""}${lv ? `\n⬆️ ارتفع مستواك ${lv} مرة! (+${lv * 5} نقاط حالة)` : ""}\n\n🌑 جثة ${g.boss[0]} جاهزة — لديك 10 دقائق: سولو استخراج${checkAch(uid)}`;
}
function hExtract(uid) {
  const pe = q("SELECT * FROM pending WHERE uid=? AND kind='extract'").get(uid);
  if (!pe || pe.exp < now()) return "🌑 لا توجد جثة جاهزة. اهزم زعيم بوابة أولاً.";
  const d = JSON.parse(pe.data), c = combatant(uid);
  const chance = clamp(GATES[d.rk].ext + c.ext * 0.03 + P(uid).intel * 0.002, 0.05, 0.9);
  let msg;
  db.transaction(() => {
    q("DELETE FROM pending WHERE uid=? AND kind='extract'").run(uid);
    qp(uid, "extract", 1);
    if (Math.random() > chance) { msg = `💨 فشل الاستخراج! تلاشى ظل ${d.boss}...\n(نسبة النجاح كانت ${Math.round(chance * 100)}%)`; return; }
    const sh = SHADOWS[d.sid], ex = q("SELECT * FROM shadows WHERE uid=? AND sid=?").get(uid, d.sid);
    if (ex) {
      if (ex.level < 50) q("UPDATE shadows SET level=level+1 WHERE uid=? AND sid=?").run(uid, d.sid);
      addMat(uid, "essence", 2);
      msg = `🌑 "انهض!" — ${sh.ar} موجود لديك، فاندمج الظل الجديد: مستواه +1 (+2🌑)`;
    } else {
      const act = q("SELECT COUNT(*) c FROM shadows WHERE uid=? AND active=1").get(uid).c;
      q("INSERT INTO shadows(uid,sid,active) VALUES(?,?,?)").run(uid, d.sid, act < 3 ? 1 : 0);
      msg = `🌑 "انهض!" — نجح الاستخراج!\n👤 انضم ${sh.ar} (${sh.n}) إلى جيشك ${act < 3 ? "(نشط)" : "(احتياطي)"}`;
    }
  })();
  return msg + checkAch(uid);
}
function hShadows(uid, args) {
  const sub = norm(args[0] || "");
  const rows = q("SELECT * FROM shadows WHERE uid=?").all(uid);
  if (["تفعيل", "نشط", "احتياطي", "تطوير", "ترقيه"].includes(sub)) {
    const id = findShadow(args.slice(1).join(" "));
    const s = rows.find((r) => r.sid === id);
    if (!s) return "❌ لا تملك هذا الظل.";
    const sh = SHADOWS[id];
    if (sub === "تفعيل" || sub === "نشط") {
      if (s.active) return "✅ هو نشط بالفعل.";
      if (rows.filter((r) => r.active).length >= 3) return "❌ الحد 3 ظلال نشطة. أرسل بعضها للاحتياط: سولو ظلال احتياطي <اسم>";
      q("UPDATE shadows SET active=1 WHERE uid=? AND sid=?").run(uid, id);
      return `⚔️ ${sh.ar} أصبح ضمن التشكيلة الأساسية.`;
    }
    if (sub === "احتياطي") { q("UPDATE shadows SET active=0 WHERE uid=? AND sid=?").run(uid, id); return `🛌 ${sh.ar} انتقل للاحتياط.`; }
    if (sub === "تطوير") {
      if (s.level >= 50) return "⭐ أقصى مستوى (50).";
      const cost = 200 * s.level;
      if (!spendGold(uid, cost, "shadow_level")) return `❌ تحتاج ${fmt(cost)}💰.`;
      q("UPDATE shadows SET level=level+1 WHERE uid=? AND sid=?").run(uid, id);
      return `⬆️ ${sh.ar} أصبح مستوى ${s.level + 1}.`;
    }
    if (s.rank >= 5) return "👑 أعلى رتبة (مارشال).";
    const needLv = (s.rank + 1) * 10, cost = (s.rank + 1) * 3000, es = (s.rank + 1) * 4;
    if (s.level < needLv) return `❌ يحتاج مستوى ${needLv} للترقية.`;
    const t = db.transaction(() => { if (!spendGold(uid, cost, "shadow_rank")) return false; if (!spendMat(uid, "essence", es)) throw new Error("e"); q("UPDATE shadows SET rank=rank+1 WHERE uid=? AND sid=?").run(uid, id); return true; });
    try { if (!t()) return `❌ التكلفة: ${fmt(cost)}💰 + ${es}🌑.`; } catch { return `❌ التكلفة: ${fmt(cost)}💰 + ${es}🌑.`; }
    return `🌟 ${sh.ar} ترقى إلى رتبة ${SRANKS[s.rank + 1]}!`;
  }
  if (!rows.length) return "🌑 لا ظلال لديك بعد. اهزم زعيم بوابة ثم اكتب: سولو استخراج";
  const fmtS = (r) => `• ${SHADOWS[r.sid].ar} (${SHADOWS[r.sid].n}) — ${SRANKS[r.rank]} Lv.${r.level} — ⚔️ ${Math.round(SHADOWS[r.sid].atk * (1 + 0.15 * (r.level - 1)) * SRMULT[r.rank])}`;
  const main = rows.filter((r) => r.active).map(fmtS), res = rows.filter((r) => !r.active).map(fmtS);
  return `🌑 جيش الظلال\n\n⚔️ الأساسية (${main.length}/3):\n${main.join("\n") || "—"}\n\n🛌 الاحتياط:\n${res.join("\n") || "—"}\n\nسولو ظلال تفعيل|احتياطي|تطوير|ترقية <اسم>`;
}
function hUpgrade(uid, args) {
  const map = { قوه: "str", القوه: "str", str: "str", حيويه: "vit", الحيويه: "vit", vit: "vit", سرعه: "agi", السرعه: "agi", agi: "agi", ذكاء: "intel", الذكاء: "intel", int: "intel", ادراك: "per", الادراك: "per", per: "per" };
  const col = map[norm(args[0] || "")];
  const p = P(uid);
  if (!col) return `⭐ نقاط الحالة المتاحة: ${p.sp}\nاستخدم: سولو تطوير <قوة/حيوية/سرعة/ذكاء/إدراك> [العدد]`;
  let n = args[1] ? parseInt(args[1]) : 1;
  if (!Number.isInteger(n) || n < 1) return "❌ عدد غير صالح.";
  const r = q(`UPDATE players SET ${col}=${col}+?,sp=sp-? WHERE id=? AND sp>=?`).run(n, n, uid, n);
  if (!r.changes) return `❌ نقاطك غير كافية (لديك ${p.sp}).`;
  return `✅ +${n} ${args[0]}.\n\n${hStatus(uid)}`;
}
function itemLine(it, row) {
  const st = ["atk", "def", "spd", "hp"].filter((k) => it[k]).map((k) => `${k.toUpperCase()}+${Math.round(it[k] * (1 + 0.1 * (row?.plus || 0)))}`).join(" ");
  return `${RI[it.rar]} [${it.id}] ${it.n}${row?.plus ? ` +${row.plus}` : ""} — ${st}`;
}
function hShop(uid, args) {
  const sub = norm(args[0] || "");
  if (["شراء", "buy"].includes(sub)) {
    const it = ITEM[norm(args[1] || "")];
    const n = Math.max(1, parseInt(args[2]) || 1);
    if (!it) return "❌ كود غير صحيح. شاهد المتجر: سولو متجر";
    if (!it.price) return "🔒 هذا العنصر لا يُباع — يُغنم من البوابات والزعماء فقط.";
    if (n > 20) return "❌ الحد 20 قطعة في المرة.";
    const ok = db.transaction(() => { if (!spendGold(uid, it.price * n, "shop_buy")) return false; giveItem(uid, it.id, n); return true; })();
    if (ok) qp(uid, "shop", 1);
    return ok ? `🛒 اشتريت ${n}× ${it.n} بـ ${fmt(it.price * n)}💰` : `❌ تحتاج ${fmt(it.price * n)}💰.`;
  }
  const slot = Object.keys(SLOTS).find((s) => [s, SLOTS[s]].some((x) => norm(x).includes(norm(args[0] || "zzz"))));
  const list = ITEMS.filter((i) => i.price > 0 && (!slot || i.slot === slot));
  const out = list.map((i) => `${itemLine(i)} — ${fmt(i.price)}💰`);
  return `🛒 المتجر${slot ? " — " + SLOTS[slot] : ""}\n(الأساطير والملحميات النادرة تُغنم من البوابات)\n\n${out.join("\n")}\n\nشراء: سولو متجر شراء <الكود> [العدد]\nتصفية: سولو متجر خنجر|سيف|درع|حذاء|قفاز|إكسسوار`;
}
function hBag(uid, args) {
  const sub = norm(args[0] || ""), p = P(uid);
  const rows = q("SELECT * FROM inv WHERE uid=? AND qty>0").all(uid);
  const get = (id) => rows.find((r) => r.item === norm(id || ""));
  if (sub === "لبس" || sub === "تجهيز") {
    const r = get(args[1]); if (!r) return "❌ لا تملك هذا العنصر.";
    const it = ITEM[r.item];
    db.transaction(() => {
      for (const o of rows) if (ITEM[o.item].slot === it.slot && o.equipped) q("UPDATE inv SET equipped=0 WHERE uid=? AND item=?").run(uid, o.item);
      q("UPDATE inv SET equipped=1 WHERE uid=? AND item=?").run(uid, r.item);
    })();
    return `✅ جهّزت ${it.n}.`;
  }
  if (sub === "نزع") {
    const r = get(args[1]); if (!r || !r.equipped) return "❌ هذا العنصر غير مجهز.";
    q("UPDATE inv SET equipped=0 WHERE uid=? AND item=?").run(uid, r.item);
    return `✅ نزعت ${ITEM[r.item].n}.`;
  }
  if (sub === "بيع") {
    const r = get(args[1]); if (!r) return "❌ لا تملك هذا العنصر.";
    const n = Math.max(1, parseInt(args[2]) || 1), it = ITEM[r.item];
    if (n > r.qty - (r.equipped ? 1 : 0)) return "❌ لا يمكنك بيع القطعة المجهزة أو أكثر مما تملك (انزعها أولاً).";
    const val = (it.price ? Math.floor(it.price * 0.4) : SELL[it.rar]) * n;
    db.transaction(() => { q("UPDATE inv SET qty=qty-? WHERE uid=? AND item=?").run(n, uid, r.item); addGold(uid, val, "sell"); })();
    return `💰 بعت ${n}× ${it.n} مقابل ${fmt(val)}💰`;
  }
  if (sub === "تطوير" || sub === "تحسين") {
    const r = get(args[1]); if (!r) return "❌ لا تملك هذا العنصر.";
    if (r.plus >= 10) return "⭐ أقصى تطوير (+10).";
    const it = ITEM[r.item], gold = (r.plus + 1) * 500 * (RARS.indexOf(it.rar) + 1), cr = r.plus + 1;
    const t = db.transaction(() => { if (!spendGold(uid, gold, "enhance")) return false; if (!spendMat(uid, "crystals", cr)) throw new Error("c"); q("UPDATE inv SET plus=plus+1 WHERE uid=? AND item=?").run(uid, r.item); return true; });
    try { if (!t()) return `❌ التكلفة: ${fmt(gold)}💰 + ${cr}💎.`; } catch { return `❌ التكلفة: ${fmt(gold)}💰 + ${cr}💎.`; }
    qp(uid, "enhance", 1);
    return `🔨 ${it.n} أصبح +${r.plus + 1}!`;
  }
  if (!rows.length) return `🎒 حقيبتك فارغة.\n💰 ${p.id === DEV_ID ? "♾️" : fmt(p.gold)}  💎 ${p.crystals}  🌑 ${p.id === DEV_ID ? "♾️" : p.essence}\nاشترِ من: سولو متجر`;
  const lines = rows.map((r) => `${itemLine(ITEM[r.item], r)}${r.qty > 1 ? ` ×${r.qty}` : ""}${r.equipped ? " ✅" : ""}`);
  return `🎒 الحقيبة\n💰 ${p.id === DEV_ID ? "♾️" : fmt(p.gold)}  💎 ${p.crystals}  🌑 ${p.id === DEV_ID ? "♾️" : p.essence}\n\n${lines.join("\n")}\n\nسولو حقيبتي لبس|نزع|بيع|تطوير <الكود>`;
}
function hQuests(uid, args) {
  const day = today(), ids = dailyIds(day);
  const prog = Object.fromEntries(q("SELECT * FROM quests WHERE uid=? AND day=?").all(uid, day).map((r) => [r.qid, r]));
  if (["استلام", "جائزه", "claim"].includes(norm(args[0] || ""))) {
    let tg = 0, tx = 0, n = 0;
    db.transaction(() => {
      for (const id of ids) {
        const d = QUESTS[id];
        if (q("UPDATE quests SET claimed=1 WHERE uid=? AND day=? AND qid=? AND claimed=0 AND progress>=?").run(uid, day, id, d.t).changes) { addGold(uid, d.gold, "quest"); addXp(uid, d.xp); tg += d.gold; tx += d.xp; n++; }
      }
    })();
    return n ? `🎁 استلمت ${n} مهام: +${fmt(tg)}💰 +${fmt(tx)} XP${checkAch(uid)}` : "❌ لا توجد مهام مكتملة غير مستلمة.";
  }
  const lines = ids.map((id) => { const d = QUESTS[id], r = prog[id], pr = r ? r.progress : 0; return `${r?.claimed ? "✅" : pr >= d.t ? "🎁" : "▫️"} ${d.n} (${fmt(pr)}/${fmt(d.t)}) — ${fmt(d.gold)}💰 ${d.xp}XP`; });
  return `📜 المهام اليومية\n⏳ تتجدد بعد ${tstr(untilReset())}\n\n${lines.join("\n")}\n\nللاستلام: سولو مهام استلام`;
}
function hRank(uid, args) {
  const t = norm(args[0] || "");
  if (["نقابات", "نقابه"].includes(t)) {
    const r = q("SELECT g.name,g.points,(SELECT COUNT(*) FROM players WHERE guild_id=g.id) m FROM guilds g ORDER BY points DESC,m DESC LIMIT 10").all();
    return `🏰 ترتيب النقابات\n\n${r.map((x, i) => `${i + 1}. ${x.name} — ${x.points} نقطة — 👥${x.m}`).join("\n") || "لا توجد نقابات بعد."}`;
  }
  if (["مبارزه", "كؤوس", "pvp"].includes(t)) {
    const r = q("SELECT name,trophies FROM players ORDER BY trophies DESC LIMIT 10").all();
    return `⚔️ ترتيب المبارزات\n\n${r.map((x, i) => `${i + 1}. ${x.name} — 🏆${x.trophies}`).join("\n")}`;
  }
  const r = q("SELECT name,level,xp FROM players ORDER BY level DESC,xp DESC LIMIT 10").all();
  const me = q("SELECT COUNT(*)+1 c FROM players WHERE level>(SELECT level FROM players WHERE id=?) OR (level=(SELECT level FROM players WHERE id=?) AND xp>(SELECT xp FROM players WHERE id=?))").get(uid, uid, uid).c;
  return `🏆 ترتيب الصيادين\n\n${r.map((x, i) => `${i + 1}. ${x.name} — Lv.${x.level} (${hunterRank(x.level)})`).join("\n")}\n\nترتيبك: #${me}\nسولو ترتيب نقابات | مبارزة`;
}

function hGuild(uid, args) {
  const p = P(uid), sub = norm(args[0] || "");
  const gd = p.guild_id ? q("SELECT * FROM guilds WHERE id=?").get(p.guild_id) : null;
  if (sub === "انشاء") {
    const name = args.slice(1).join(" ").trim();
    if (gd) return "❌ أنت في نقابة بالفعل.";
    if (name.length < 3 || name.length > 20) return "❌ اسم النقابة من 3 إلى 20 حرفاً.";
    if (p.gold < 5000) return "❌ إنشاء نقابة يكلف 5,000💰.";
    try {
      db.transaction(() => {
        if (!spendGold(uid, 5000, "guild_create")) throw new Error("gold");
        const id = q("INSERT INTO guilds(name,owner,created) VALUES(?,?,?)").run(name, uid, now()).lastInsertRowid;
        q("UPDATE players SET guild_id=? WHERE id=?").run(id, uid);
      })();
    } catch (e) { return e.message === "gold" ? "❌ ذهب غير كافٍ." : "❌ هذا الاسم مستخدم."; }
    return `🏰 تم إنشاء نقابة「${name}」!${checkAch(uid)}`;
  }
  if (sub === "انضمام") {
    const name = args.slice(1).join(" ").trim();
    if (gd) return "❌ غادر نقابتك أولاً.";
    const g = q("SELECT * FROM guilds WHERE name=?").get(name);
    if (!g) return "❌ نقابة غير موجودة.";
    if (q("SELECT COUNT(*) c FROM players WHERE guild_id=?").get(g.id).c >= 30) return "❌ النقابة ممتلئة (30).";
    if (!q("SELECT 1 FROM guild_invites WHERE guild_id=? AND uid=?").get(g.id, uid)) return "🔒 النقابات بالدعوة فقط. اطلب من قائدها: سولو نقابة دعوة @أنت";
    db.transaction(() => { q("UPDATE players SET guild_id=? WHERE id=?").run(g.id, uid); q("DELETE FROM guild_invites WHERE uid=?").run(uid); })();
    return `🏰 انضممت إلى「${g.name}」!${checkAch(uid)}`;
  }
  if (sub === "مغادره") {
    if (!gd) return "❌ لست في نقابة.";
    if (gd.owner === uid) {
      const next = q("SELECT id FROM players WHERE guild_id=? AND id!=? ORDER BY level DESC LIMIT 1").get(gd.id, uid);
      if (next) q("UPDATE guilds SET owner=? WHERE id=?").run(next.id, gd.id);
      else db.transaction(() => { q("DELETE FROM guilds WHERE id=?").run(gd.id); q("DELETE FROM raids WHERE guild_id=?").run(gd.id); q("DELETE FROM raid_dmg WHERE guild_id=?").run(gd.id); })();
    }
    q("UPDATE players SET guild_id=NULL WHERE id=?").run(uid);
    return "🚪 غادرت النقابة.";
  }
  if (sub === "دعوه") {
    if (!gd || gd.owner !== uid) return "❌ القائد فقط يدعو.";
    return "INVITE";
  }
  if (sub === "ايداع") {
    const n = parseInt(args[1]);
    if (!gd) return "❌ لست في نقابة.";
    if (!Number.isInteger(n) || n < 1) return "❌ اكتب: سولو نقابة ايداع <المبلغ>";
    const ok = db.transaction(() => { if (!spendGold(uid, n, "guild_deposit")) return false; q("UPDATE guilds SET treasury=treasury+?,points=points+? WHERE id=?").run(n, Math.floor(n / 100), gd.id); return true; })();
    return ok ? `🏦 أودعت ${fmt(n)}💰 في خزينة النقابة.` : "❌ ذهب غير كافٍ.";
  }
  if (sub === "قبول") {
    return "❌ الانضمام بالدعوة: اكتب سولو نقابة انضمام <اسم النقابة> بعد استلام الدعوة.";
  }
  if (!gd) return "🏰 النقابات\n\n• سولو نقابة انشاء <اسم> (5,000💰)\n• سولو نقابة انضمام <اسم> (بدعوة)\n• سولو غارة — غارة جماعية\n• سولو ترتيب نقابات";
  const mem = q("SELECT name,level FROM players WHERE guild_id=? ORDER BY level DESC").all(gd.id);
  return `🏰 ${gd.name}\n👑 القائد: ${P(gd.owner)?.name}\n🏦 الخزينة: ${fmt(gd.treasury)}💰   ⭐ النقاط: ${gd.points}\n👥 الأعضاء (${mem.length}/30):\n${mem.slice(0, 15).map((m) => `• ${m.name} Lv.${m.level}`).join("\n")}\n\nإيداع | دعوة @ | مغادرة | غارة`;
}

function rewardsShare(rows, tier, kind) {
  const total = rows.reduce((a, b) => a + b.dmg, 0) || 1;
  const out = [];
  rows.forEach((r, i) => {
    const share = r.dmg / total;
    const gold = Math.round((kind === "raid" ? 6000 : 9000) * tier * share) + 300 * tier, xp = Math.round(3000 * tier * share) + 200 * tier;
    addGold(r.uid, gold, kind + "_reward"); addXp(r.uid, xp); addMat(r.uid, "crystals", i < 3 ? 5 : 2);
    if (i === 0) { const pool = ITEMS.filter((x) => x.rar === (Math.random() < 0.15 ? "Legendary" : "Epic")); giveItem(r.uid, pool[R(0, pool.length - 1)].id); }
    out.push(`${i + 1}. ${P(r.uid)?.name} — ${fmt(r.dmg)} ضرر (+${fmt(gold)}💰)`);
  });
  return out.slice(0, 5).join("\n");
}

function bossAttack(uid, boss) {
  const me = combatant(uid);
  const b = { ...boss, hp: 1e12 };
  const res = simulate(me, { ...b, curHp: 1e12, maxHp: 1e12 }, 15);
  const dmg = Math.max(1, Math.round(1e12 - res.b.hp));
  return { dmg, died: res.winner === "b" };
}

function hRaid(uid, args) {
  const p = P(uid);
  if (!p.guild_id) return "❌ يجب أن تكون في نقابة لبدء الغارات.";
  const gd = q("SELECT * FROM guilds WHERE id=?").get(p.guild_id);
  let raid = q("SELECT * FROM raids WHERE guild_id=?").get(gd.id);
  if (raid && raid.active && raid.ends < now()) { q("UPDATE raids SET active=0 WHERE guild_id=?").run(gd.id); q("DELETE FROM raid_dmg WHERE guild_id=?").run(gd.id); raid = { ...raid, active: 0 }; }
  const members = q("SELECT COUNT(*) c FROM players WHERE guild_id=?").get(gd.id).c;
  if (!raid || !raid.active) {
    if (gd.owner !== uid) return "🏰 لا توجد غارة نشطة. قائد النقابة يبدأها بـ: سولو غارة (تكلف 2,000💰 من الخزينة)";
    if (gd.treasury < 2000) return "❌ خزينة النقابة تحتاج 2,000💰 (سولو نقابة ايداع).";
    const tier = clamp(1 + Math.floor((gd.points || 0) / 500), 1, 8);
    const hp = Math.round(15000 * tier * (1 + 0.3 * (members - 1)));
    db.transaction(() => {
      q("UPDATE guilds SET treasury=treasury-2000 WHERE id=?").run(gd.id);
      q("DELETE FROM raid_dmg WHERE guild_id=?").run(gd.id);
      q("INSERT INTO raids(guild_id,tier,hp,max,ends,active) VALUES(?,?,?,?,?,1) ON CONFLICT(guild_id) DO UPDATE SET tier=excluded.tier,hp=excluded.hp,max=excluded.max,ends=excluded.ends,active=1").run(gd.id, tier, hp, hp, now() + 24 * 3600000);
    })();
    return `⚔️ بدأت غارة جماعية! (مستوى ${tier})\n👹 ${fmt(hp)} HP — ينتهي خلال 24 ساعة\nكل عضو يهاجم بـ: سولو غارة (كل 10 دقائق)`;
  }
  const left = cdLeft(uid, "raid");
  if (left) return `⏳ هجومك القادم بعد ${tstr(left)}\n👹 ${fmt(raid.hp)}/${fmt(raid.max)} ${bar(raid.hp, raid.max)}`;
  setCd(uid, "raid", 600);
  const { dmg, died } = bossAttack(uid, monster("زعيم الغارة", 1, 60 + raid.tier * 45, 30 + raid.tier * 22, 20 + raid.tier * 8, true));
  let text = "";
  db.transaction(() => {
    q("INSERT INTO raid_dmg(guild_id,uid,dmg) VALUES(?,?,?) ON CONFLICT(guild_id,uid) DO UPDATE SET dmg=dmg+?").run(gd.id, uid, dmg, dmg);
    qp(uid, "raid", 1);
    const cur = q("SELECT * FROM raids WHERE guild_id=? AND active=1").get(gd.id);
    const hp = Math.max(0, cur.hp - dmg);
    q("UPDATE raids SET hp=? WHERE guild_id=?").run(hp, gd.id);
    text = `⚔️ هاجمت زعيم الغارة: ${fmt(dmg)} ضرر${died ? " (سقطت في المعركة لكن ضررك محسوب)" : ""}\n👹 ${fmt(hp)}/${fmt(cur.max)} ${bar(hp, cur.max)}`;
    if (hp === 0 && q("UPDATE raids SET active=0 WHERE guild_id=? AND active=1").run(gd.id).changes) {
      const rows = q("SELECT * FROM raid_dmg WHERE guild_id=? ORDER BY dmg DESC").all(gd.id);
      const lst = rewardsShare(rows, cur.tier, "raid");
      q("UPDATE guilds SET treasury=treasury+?,points=points+? WHERE id=?").run(5000 * cur.tier, 100 * cur.tier, gd.id);
      q("DELETE FROM raid_dmg WHERE guild_id=?").run(gd.id);
      text += `\n\n🏆 سقط زعيم الغارة! مكافأة النقابة: +${fmt(5000 * cur.tier)}💰 +${100 * cur.tier} نقطة\n${lst}`;
    }
  })();
  return text;
}

function hWorld(uid) {
  let wb = q("SELECT * FROM world_boss WHERE id=1").get();
  if (!wb || !wb.active) {
    const tier = wb ? Math.min(10, wb.tier + 1) : 1, hp = 60000 * tier;
    db.transaction(() => {
      q("INSERT INTO world_boss(id,tier,hp,max,active) VALUES(1,?,?,?,1) ON CONFLICT(id) DO UPDATE SET tier=excluded.tier,hp=excluded.hp,max=excluded.max,active=1").run(tier, hp, hp);
      q("DELETE FROM wb_dmg").run();
    })();
    wb = q("SELECT * FROM world_boss WHERE id=1").get();
  }
  const left = cdLeft(uid, "world");
  if (left) return `⏳ هجومك القادم بعد ${tstr(left)}\n🌍 زعيم العالم (Lv.${wb.tier}): ${fmt(wb.hp)}/${fmt(wb.max)} ${bar(wb.hp, wb.max)}`;
  setCd(uid, "world", 300);
  const { dmg, died } = bossAttack(uid, monster("حاكم الدمار العالمي", 1, 70 + wb.tier * 50, 35 + wb.tier * 25, 25 + wb.tier * 8, true));
  let text = "";
  db.transaction(() => {
    q("INSERT INTO wb_dmg(round,uid,dmg) VALUES(1,?,?) ON CONFLICT(round,uid) DO UPDATE SET dmg=dmg+?").run(uid, dmg, dmg);
    qp(uid, "world", 1);
    const cur = q("SELECT * FROM world_boss WHERE id=1 AND active=1").get();
    if (!cur) { text = "⚠️ سقط الزعيم قبل هجومك!"; return; }
    const hp = Math.max(0, cur.hp - dmg);
    q("UPDATE world_boss SET hp=? WHERE id=1").run(hp);
    text = `🌍 هاجمت زعيم العالم: ${fmt(dmg)} ضرر${died ? " (سقطت لكن ضررك محسوب)" : ""}\n👹 ${fmt(hp)}/${fmt(cur.max)} ${bar(hp, cur.max)}`;
    if (hp === 0 && q("UPDATE world_boss SET active=0 WHERE id=1 AND active=1").run().changes) {
      const rows = q("SELECT * FROM wb_dmg WHERE round=1 ORDER BY dmg DESC").all();
      text += `\n\n🏆 سقط زعيم العالم! المكافآت:\n${rewardsShare(rows, cur.tier, "world")}`;
    }
  })();
  return text;
}

function hDuel(uid, args, targetId) {
  const sub = norm(args[0] || "");
  if (sub === "رفض") { q("DELETE FROM duels WHERE target=?").run(uid); return "🚫 رفضت التحدي."; }
  if (sub === "قبول") {
    const d = q("SELECT * FROM duels WHERE target=?").get(uid);
    if (!d || now() - d.ts > 5 * 60000) return "❌ لا يوجد تحدٍّ فعّال (ينتهي بعد 5 دقائق).";
    q("DELETE FROM duels WHERE target=?").run(uid);
    const A = P(d.challenger), B = P(uid);
    if (!A) return "❌ المتحدي غير موجود.";
    const res = simulate(combatant(d.challenger), combatant(uid), 40);
    const winner = res.winner === "a" ? d.challenger : res.winner === "b" ? uid : null;
    const lines = [`⚔️ مبارزة: ${A.name} 🆚 ${B.name}`, `⏱️ ${res.rounds} جولات`, `❤️ ${A.name}: ${Math.max(0, Math.round(res.a.hp))}/${res.a.maxHp}`, `❤️ ${B.name}: ${Math.max(0, Math.round(res.b.hp))}/${res.b.maxHp}`];
    if (!winner) return lines.join("\n") + "\n🤝 تعادل!";
    const loser = winner === uid ? d.challenger : uid;
    const W = P(winner), L = P(loser);
    const exp = 1 / (1 + Math.pow(10, (L.trophies - W.trophies) / 400)), delta = Math.max(1, Math.round(24 * (1 - exp)));
    let reward = 0;
    db.transaction(() => {
      q("UPDATE players SET trophies=trophies+? WHERE id=?").run(delta, winner);
      q("UPDATE players SET trophies=MAX(0,trophies-?) WHERE id=?").run(delta, loser);
      const dayCnt = q("SELECT COUNT(*) c FROM battles WHERE kind='pvp' AND winner=? AND ts>?").get(winner, now() - 86400000).c;
      const farmed = cdLeft(winner, "pvp:" + loser) > 0;
      if (dayCnt < 5 && !farmed && Math.abs(L.trophies - W.trophies) <= 300) { reward = 100 + L.level * 5; addGold(winner, reward, "pvp_reward"); }
      setCd(winner, "pvp:" + loser, 600); setCd(loser, "pvp:" + winner, 600);
      q("INSERT INTO battles(ts,kind,a,b,winner,detail) VALUES(?,?,?,?,?,?)").run(now(), "pvp", d.challenger, uid, winner, `delta ${delta}`);
      qp(winner, "pvp", 1);
    })();
    return `${lines.join("\n")}\n\n🏆 الفائز: ${W.name}\n📈 كؤوس: +${delta} / -${delta}${reward ? `\n💰 +${fmt(reward)}` : "\n(لا مكافأة ذهب: حد يومي أو تكرار نفس الخصم)"}${checkAch(winner)}`;
  }
  if (!targetId) return "⚔️ اكتب: سولو مبارزة @لاعب (أو ردّ على رسالته) لتحديه\nوللقبول: سولو مبارزة قبول";
  if (targetId === uid) return "😅 لا يمكنك تحدي نفسك.";
  if (!P(targetId)) return "❌ هذا اللاعب لم يبدأ اللعبة بعد.";
  const l = cdLeft(uid, "duel");
  if (l) return `⏳ انتظر ${tstr(l)} قبل تحدٍّ جديد.`;
  setCd(uid, "duel", 30);
  q("INSERT INTO duels(challenger,target,ts) VALUES(?,?,?) ON CONFLICT(target) DO UPDATE SET challenger=excluded.challenger,ts=excluded.ts").run(uid, targetId, now());
  return `⚔️ ${P(uid).name} يتحدى ${P(targetId).name}!\nعلى ${P(targetId).name} كتابة: سولو مبارزة قبول (خلال 5 دقائق)`;
}

const MAXW = ["ماكس", "max", "اقصي", "الحد", "كامل"];
const stripMax = (a) => ({ isMax: a.some((x) => MAXW.includes(norm(x))), rest: a.filter((x) => !MAXW.includes(norm(x))) });
const lvCost = (l) => ({ gold: 300 * l + 15 * l * l, ess: 1 + Math.floor(l / 5) });
function lvTotal(from, n) { let g = 0, e = 0; for (let l = from; l < from + n; l++) { const c = lvCost(l); g += c.gold; e += c.ess; } return { g, e }; }
const chCost = (l) => ({ gold: 200 * l + 10 * l * l, ess: 1 + Math.floor(l / 10) });
function chTotal(from, n) { let g = 0, e = 0; for (let l = from; l < from + n; l++) { const c = chCost(l); g += c.gold; e += c.ess; } return { g, e }; }
function hCharLevel(uid, rawArgs) {
  const { isMax, rest: args } = stripMax(rawArgs);
  const p = P(uid);
  const num = args.map((a) => parseInt(a)).find((x) => Number.isInteger(x));
  const name = args.filter((a) => !Number.isInteger(parseInt(a))).join(" ");
  const ch = name ? findChar(name) : CHARS.find((c) => c.id === p.char);
  if (!ch) return "❌ شخصية غير موجودة. اكتب: رفع شخصية <الاسم> [العدد]";
  const co = q("SELECT * FROM chars WHERE uid=? AND cid=?").get(uid, ch.id);
  if (!co) return `🔒 لم تفتح ${ch.ar} بعد.`;
  if (co.level >= 50) return `👑 ${ch.ar} وصلت لأقصى مستوى (50).`;
  if (!num && !isMax) {
    const one = chTotal(co.level, 1), five = chTotal(co.level, Math.min(5, 50 - co.level)), all = chTotal(co.level, 50 - co.level);
    return `⬆️ رفع مستوى الشخصية\n\n${RI[ch.rar]} ${ch.ar} — Lv.${co.level}/50 ⭐${co.stars}\n💰 ${p.id === DEV_ID ? "♾️" : fmt(p.gold)}   🌑 ${p.id === DEV_ID ? "♾️" : p.essence}\n\n• مستوى واحد: ${fmt(one.g)}💰 + ${one.e}🌑\n• ${Math.min(5, 50 - co.level)} مستويات: ${fmt(five.g)}💰 + ${five.e}🌑\n• الماكس (50): ${fmt(all.g)}💰 + ${all.e}🌑\nكل مستوى يرفع إحصائيات الشخصية +4%.`;
  }
  let n;
  if (isMax) {
    n = 0;
    while (co.level + n < 50) { const t = chTotal(co.level, n + 1); if (t.g > p.gold || t.e > p.essence) break; n++; }
    if (n === 0) { const c1 = chTotal(co.level, 1); return `❌ لا تكفي مواردك لمستوى واحد: تحتاج ${fmt(c1.g)}💰 + ${c1.e}🌑.`; }
  } else n = clamp(num, 1, Math.min(10, 50 - co.level));
  const c = chTotal(co.level, n);
  const run = db.transaction(() => {
    if (!spendGold(uid, c.g, "char_level")) return false;
    if (!spendMat(uid, "essence", c.e)) throw new Error("ess");
    q("UPDATE chars SET level=level+?,xp=0 WHERE uid=? AND cid=?").run(n, uid, ch.id);
    return true;
  });
  let ok;
  try { ok = run(); } catch { ok = false; }
  if (!ok) return `❌ تحتاج ${fmt(c.g)}💰 + ${c.e}🌑 لرفع ${ch.ar} ${n} ${n === 1 ? "مستوى" : "مستويات"}.`;
  return `⬆️ ${ch.ar} أصبحت Lv.${co.level + n}${co.level + n >= 50 ? " 👑 (الماكس!)" : ""}! (-${fmt(c.g)}💰 -${c.e}🌑)`;
}
function hLevelUp(uid, rawArgs) {
  if (["شخصيه", "شخصيات", "char"].includes(norm(rawArgs[0] || ""))) return hCharLevel(uid, rawArgs.slice(1));
  const { isMax, rest: args } = stripMax(rawArgs);
  const p = P(uid);
  const num = args.map((a) => parseInt(a)).find((x) => Number.isInteger(x));
  if (p.level >= 100) return "👑 وصلت لأقصى مستوى (100).";
  if (!num && !isMax) {
    const one = lvTotal(p.level, 1), five = lvTotal(p.level, Math.min(5, 100 - p.level)), all = lvTotal(p.level, 100 - p.level);
    return `⬆️ رفع المستوى بالموارد\n\n📈 مستواك: ${p.level}\n💰 ${p.id === DEV_ID ? "♾️" : fmt(p.gold)}   🌑 ${p.id === DEV_ID ? "♾️" : p.essence}\n\n• مستوى واحد: ${fmt(one.g)}💰 + ${one.e}🌑\n• ${Math.min(5, 100 - p.level)} مستويات: ${fmt(five.g)}💰 + ${five.e}🌑\n• الماكس (100): ${fmt(all.g)}💰 + ${all.e}🌑\nكل مستوى يعطيك 5 نقاط حالة.\n(الجوهر 🌑 يُغنم من زعماء البوابات B وما فوق ومن الغارات)`;
  }
  let n;
  if (isMax) {
    n = 0;
    while (p.level + n < 100) { const t = lvTotal(p.level, n + 1); if (t.g > p.gold || t.e > p.essence) break; n++; }
    if (n === 0) { const c1 = lvTotal(p.level, 1); return `❌ لا تكفي مواردك لمستوى واحد: تحتاج ${fmt(c1.g)}💰 + ${c1.e}🌑.`; }
  } else n = clamp(num, 1, Math.min(10, 100 - p.level));
  const c = lvTotal(p.level, n);
  const ok = db.transaction(() => {
    if (!spendGold(uid, c.g, "level_up")) return false;
    if (!spendMat(uid, "essence", c.e)) throw new Error("ess");
    q("UPDATE players SET level=level+?,sp=sp+? WHERE id=?").run(n, n * 5, uid);
    addXp(uid, 0);
    return true;
  });
  let res;
  try { res = ok(); } catch { res = false; }
  if (!res) return `❌ تحتاج ${fmt(c.g)}💰 + ${c.e}🌑 لرفع ${n} ${n === 1 ? "مستوى" : "مستويات"}.`;
  const np = P(uid);
  return `⬆️ ارتفع مستواك إلى ${np.level}${np.level >= 100 ? " 👑 (الماكس!)" : ""}! (-${fmt(c.g)}💰 -${c.e}🌑)\n⭐ +${n * 5} نقاط حالة — وزّعها بـ: تطوير${checkAch(uid)}`;
}

const TKIND = { ذهب: "gold", gold: "gold", بلورات: "crystals", crystals: "crystals", جوهر: "essence", essence: "essence", شخصيه: "char", char: "char", مهاره: "skill", skill: "skill", ظل: "shadow", shadow: "shadow", قطعه: "item", معده: "item", item: "item" };
let tradeNotice = null;
function parseTradeItems(str) {
  const items = [];
  for (const part of String(str || "").split(/[,،+\n]/).map((x) => x.trim()).filter(Boolean)) {
    const w = part.split(/\s+/), kind = TKIND[norm(w[0])];
    if (!kind) return { err: `❌ نوع غير معروف: "${w[0]}"\nالأنواع: ذهب، بلورات، جوهر، شخصية، مهارة، ظل، قطعة` };
    const val = w.slice(1).join(" ").replace(/^[=:]/, "").trim();
    if (!val) return { err: `❌ اكتب قيمة بعد "${w[0]}".` };
    if (["gold", "crystals", "essence"].includes(kind)) {
      const n = parseInt(val.replace(/[,،]/g, ""));
      if (!Number.isInteger(n) || n < 1 || n > 1e9) return { err: `❌ كمية غير صالحة: ${val}` };
      items.push({ k: kind, n });
    } else if (kind === "char") { const c = findChar(val); if (!c) return { err: `❌ شخصية غير موجودة: ${val}` }; items.push({ k: kind, id: c.id }); }
    else if (kind === "skill") { const id = findSkill(val); if (!id) return { err: `❌ مهارة غير موجودة: ${val}` }; items.push({ k: kind, id }); }
    else if (kind === "shadow") { const id = findShadow(val); if (!id) return { err: `❌ ظل غير موجود: ${val}` }; items.push({ k: kind, id }); }
    else {
      const t = val.split(/\s+/), n = t.length > 1 ? parseInt(t[1]) : 1, id = norm(t[0]);
      if (!ITEM[id]) return { err: `❌ كود قطعة غير صحيح: ${t[0]}` };
      if (!Number.isInteger(n) || n < 1 || n > 20) return { err: "❌ عدد القطع من 1 إلى 20." };
      items.push({ k: kind, id, n });
    }
  }
  if (items.length > 5) return { err: "❌ الحد 5 عناصر لكل طرف." };
  return { items };
}
function tradeDesc(it) {
  if (it.k === "gold") return `💰 ${fmt(it.n)} ذهب`;
  if (it.k === "crystals") return `💎 ${fmt(it.n)} بلورات`;
  if (it.k === "essence") return `🌑 ${fmt(it.n)} جوهر`;
  if (it.k === "char") return `🎴 شخصية: ${CHARS.find((c) => c.id === it.id).ar}`;
  if (it.k === "skill") return `✨ مهارة: ${SKILLS[it.id].ar}`;
  if (it.k === "shadow") return `👤 ظل: ${SHADOWS[it.id].ar}`;
  return `${RI[ITEM[it.id].rar]} ${ITEM[it.id].n} ×${it.n}`;
}
function tradeCheck(from, to, it) {
  const nm = P(from)?.name || "اللاعب";
  if (["gold", "crystals", "essence"].includes(it.k)) {
    const col = it.k === "gold" ? "gold" : it.k;
    return P(from)[col] >= it.n ? null : `${nm} لا يملك ${tradeDesc(it)}`;
  }
  if (it.k === "char") {
    if (it.id === "jinwoo") return "شخصية Jin-Woo الأساسية لا تُتبادل";
    if (!q("SELECT 1 FROM chars WHERE uid=? AND cid=?").get(from, it.id)) return `${nm} لا يملك ${tradeDesc(it)}`;
    if (q("SELECT 1 FROM chars WHERE uid=? AND cid=?").get(to, it.id)) return `المستلم يملك ${tradeDesc(it)} بالفعل`;
    return null;
  }
  if (it.k === "skill") {
    if (it.id === "dagger") return "مهارة الخناجر الأساسية لا تُتبادل";
    if (!q("SELECT 1 FROM pskills WHERE uid=? AND skill=?").get(from, it.id)) return `${nm} لا يملك ${tradeDesc(it)}`;
    if (q("SELECT 1 FROM pskills WHERE uid=? AND skill=?").get(to, it.id)) return `المستلم يملك ${tradeDesc(it)} بالفعل`;
    if (P(to).level < SKILLS[it.id].lv && to !== DEV_ID) return `المستلم يحتاج مستوى ${SKILLS[it.id].lv} لهذه المهارة`;
    return null;
  }
  if (it.k === "shadow") {
    if (!q("SELECT 1 FROM shadows WHERE uid=? AND sid=?").get(from, it.id)) return `${nm} لا يملك ${tradeDesc(it)}`;
    if (q("SELECT 1 FROM shadows WHERE uid=? AND sid=?").get(to, it.id)) return `المستلم يملك ${tradeDesc(it)} بالفعل`;
    return null;
  }
  const r = q("SELECT * FROM inv WHERE uid=? AND item=?").get(from, it.id);
  return r && r.qty - (r.equipped ? 1 : 0) >= it.n ? null : `${nm} لا يملك ${tradeDesc(it)} غير مجهّز (انزع القطعة أولاً)`;
}
function tradeMove(from, to, it) {
  if (it.k === "gold") { if (!spendGold(from, it.n, "trade_out")) throw new Error("gold"); addGold(to, it.n, "trade_in"); return; }
  if (it.k === "crystals" || it.k === "essence") { if (!spendMat(from, it.k, it.n)) throw new Error("mat"); addMat(to, it.k, it.n); return; }
  if (it.k === "char") {
    const r = q("SELECT * FROM chars WHERE uid=? AND cid=?").get(from, it.id);
    q("DELETE FROM chars WHERE uid=? AND cid=?").run(from, it.id);
    if (P(from).char === it.id) q("UPDATE players SET char='jinwoo' WHERE id=?").run(from);
    q("INSERT INTO chars(uid,cid,level,xp,stars) VALUES(?,?,?,?,?)").run(to, it.id, r.level, r.xp, r.stars);
    return;
  }
  if (it.k === "skill") {
    const r = q("SELECT * FROM pskills WHERE uid=? AND skill=?").get(from, it.id);
    q("DELETE FROM pskills WHERE uid=? AND skill=?").run(from, it.id);
    q("INSERT INTO pskills(uid,skill,level) VALUES(?,?,?)").run(to, it.id, r.level);
    return;
  }
  if (it.k === "shadow") {
    const r = q("SELECT * FROM shadows WHERE uid=? AND sid=?").get(from, it.id);
    q("DELETE FROM shadows WHERE uid=? AND sid=?").run(from, it.id);
    const act = q("SELECT COUNT(*) c FROM shadows WHERE uid=? AND active=1").get(to).c;
    q("INSERT INTO shadows(uid,sid,level,rank,active) VALUES(?,?,?,?,?)").run(to, it.id, r.level, r.rank, act < 3 ? 1 : 0);
    return;
  }
  const r = q("SELECT * FROM inv WHERE uid=? AND item=?").get(from, it.id);
  if (!q("UPDATE inv SET qty=qty-? WHERE uid=? AND item=? AND qty-equipped>=?").run(it.n, from, it.id, it.n + (r.equipped ? 1 : 0)).changes) throw new Error("item");
  if (q("SELECT 1 FROM inv WHERE uid=? AND item=?").get(to, it.id)) q("UPDATE inv SET qty=qty+? WHERE uid=? AND item=?").run(it.n, to, it.id);
  else q("INSERT INTO inv(uid,item,qty,plus) VALUES(?,?,?,?)").run(to, it.id, it.n, r.plus);
}
const TRADE_TTL = 10 * 60000;
function hTrade(uid, args, target) {
  const sub = norm(args[0] || "");
  const me = P(uid);
  if (["قبول", "رفض"].includes(sub)) {
    const tid = parseInt(args[1]);
    const t = Number.isInteger(tid) ? q("SELECT * FROM trades WHERE id=? AND to_uid=? AND status='pending'").get(tid, uid) : q("SELECT * FROM trades WHERE to_uid=? AND status='pending' ORDER BY id DESC LIMIT 1").get(uid);
    if (!t) return "❌ لا يوجد طلب تبادل بانتظارك.";
    if (now() - t.ts > TRADE_TTL) { q("UPDATE trades SET status='expired' WHERE id=?").run(t.id); return "⌛ انتهت مهلة هذا الطلب (10 دقائق)."; }
    const A = P(t.from_uid);
    if (sub === "رفض") { q("UPDATE trades SET status='rejected' WHERE id=? AND status='pending'").run(t.id); return `🚫 ${me.name} رفض عرض التبادل من ${A.name}.`; }
    const give = JSON.parse(t.give), ask = JSON.parse(t.ask);
    const err = [...give.map((i) => tradeCheck(t.from_uid, uid, i)), ...ask.map((i) => tradeCheck(uid, t.from_uid, i))].find(Boolean);
    if (err) { q("UPDATE trades SET status='failed' WHERE id=?").run(t.id); return `❌ تعذّر التبادل: ${err}.\nأُلغي الطلب.`; }
    try {
      db.transaction(() => {
        if (!q("UPDATE trades SET status='done' WHERE id=? AND status='pending'").run(t.id).changes) throw new Error("done");
        for (const i of give) tradeMove(t.from_uid, uid, i);
        for (const i of ask) tradeMove(uid, t.from_uid, i);
      })();
    } catch { q("UPDATE trades SET status='failed' WHERE id=? AND status='pending'").run(t.id); return "❌ فشل التبادل ولم يتغير شيء لدى الطرفين."; }
    return `✅ تم التبادل #${t.id} بين ${A.name} و ${me.name}!\n\n${A.name} أعطى:\n${give.map(tradeDesc).join("\n") || "—"}\n\n${me.name} أعطى:\n${ask.map(tradeDesc).join("\n") || "—"}`;
  }
  if (["الغاء", "الغي"].includes(sub)) {
    const n = q("UPDATE trades SET status='cancelled' WHERE from_uid=? AND status='pending'").run(uid).changes;
    return n ? "🗑️ ألغيت طلباتك المعلّقة." : "❌ لا توجد طلبات معلّقة لديك.";
  }
  if (!target) return [
    "🔄 التبادل بين اللاعبين",
    "",
    "اكتب:",
    "تبادل @لاعب أعطي <ما تعرضه> اطلب <ما تريده>",
    "(أو ردّ على رسالة اللاعب بنفس الأمر بدون منشن)",
    "",
    "أمثلة:",
    "• تبادل @فلان أعطي ذهب 5000 اطلب مهارة stealth",
    "• تبادل @فلان أعطي شخصية هاي, قطعة d1 اطلب ذهب 20000",
    "• تبادل @فلان أعطي ظل igris  (هدية)",
    "",
    "الأنواع: ذهب، بلورات، جوهر، شخصية، مهارة، ظل، قطعة <كود> [عدد]",
    "افصل بين العناصر بفاصلة (حتى 5). الطرف الآخر يرد على رسالة العرض بـ 1 قبول أو 2 رفض.",
  ].join("\n");
  if (target === uid) return "😅 لا يمكنك التبادل مع نفسك.";
  const to = P(target);
  if (!to) return "❌ هذا اللاعب لم يبدأ اللعبة بعد.";
  if ((me.level < 5 && uid !== DEV_ID) || (to.level < 5 && target !== DEV_ID)) return "🔒 التبادل متاح لمن وصل مستوى 5 (الطرفان).";
  const l = cdLeft(uid, "trade");
  if (l) return `⏳ انتظر ${tstr(l)} قبل عرض جديد.`;
  const text = args.join(" ");
  const gi = text.search(/(أعطي|اعطي|عرض)/), ai = text.search(/(أطلب|اطلب|مقابل)/);
  if (gi < 0 && ai < 0) return "❌ حدّد ما تعرضه بكلمة «أعطي» و/أو ما تطلبه بكلمة «اطلب».\nاكتب «تبادل» لرؤية الأمثلة.";
  const cut = (from, to2) => text.slice(from, to2 < 0 || to2 < from ? undefined : to2).replace(/^(أعطي|اعطي|عرض|أطلب|اطلب|مقابل)/, "");
  const giveStr = gi >= 0 ? cut(gi, ai) : "", askStr = ai >= 0 ? cut(ai, gi) : "";
  const g = parseTradeItems(giveStr); if (g.err) return g.err;
  const a = parseTradeItems(askStr); if (a.err) return a.err;
  if (!g.items.length && !a.items.length) return "❌ العرض فارغ.";
  const err = [...g.items.map((i) => tradeCheck(uid, target, i)), ...a.items.map((i) => tradeCheck(target, uid, i))].find(Boolean);
  if (err) return `❌ ${err}.`;
  setCd(uid, "trade", 20);
  q("UPDATE trades SET status='cancelled' WHERE from_uid=? AND to_uid=? AND status='pending'").run(uid, target);
  const id = q("INSERT INTO trades(from_uid,to_uid,give,ask,ts) VALUES(?,?,?,?,?)").run(uid, target, JSON.stringify(g.items), JSON.stringify(a.items), now()).lastInsertRowid;
  tradeNotice = { id: Number(id), to: target };
  return `🔄 طلب تبادل #${id}\n👤 ${me.name} يعرض على ${to.name}:\n${g.items.map(tradeDesc).join("\n") || "— لا شيء —"}\n\n🎯 مقابل:\n${a.items.map(tradeDesc).join("\n") || "— لا شيء (هدية) —"}\n\n⏳ ينتهي خلال 10 دقائق`;
}

async function getName(api, id) {
  try {
    return await new Promise((res) => {
      const t = setTimeout(() => res(null), 4000);
      api.getUserInfo(id, (err, d) => { clearTimeout(t); res(err ? null : d?.[id]?.name || null); });
    });
  } catch { return null; }
}
const busy = new Set();
const routes = {
  منظومة: hStatus, حالتي: hStatus, status: hStatus,
  شخصيتي: hMyChar, شخصيات: hChars, اختيار: hPick, مهاراتي: hSkills, مهارات: hSkills,
  بوابات: hGates, دخول: hEnter, ظلال: hShadows, استخراج: hExtract, نقابة: hGuild, غارة: hRaid, عالمي: hWorld,
  متجر: hShop, ترتيب: hRank, مهام: hQuests, تطوير: hUpgrade, حقيبتي: hBag, حقيبه: hBag, مبارزة: hDuel, تبادل: hTrade, مبادله: hTrade, رفع: hLevelUp, ترقيه: hLevelUp,
};
const routeKey = (w) => Object.keys(routes).find((k) => norm(k) === norm(String(w || "").replace(/^[!\/]/, "")));
const MAIN = [["منظومة", "حالتي"], ["شخصيتي", "بطاقة شخصيتي"], ["شخصيات", "كل الشخصيات"], ["مهاراتي", "المهارات"], ["بوابات", "البوابات"], ["ظلال", "جيش الظلال"], ["استخراج", "استخراج ظل"], ["متجر", "المتجر"], ["حقيبتي", "الحقيبة والمعدات"], ["مهام", "المهام اليومية"], ["تطوير", "توزيع نقاط الحالة"], ["نقابة", "النقابة"], ["غارة", "غارة جماعية"], ["عالمي", "زعيم العالم"], ["مبارزة", "المبارزات"], ["رفع", "رفع المستوى (ذهب + جوهر)"], ["تبادل", "تبادل مع لاعب"], ["ترتيب", "الترتيب"]];
const HINTS = {
  ظلال: "أو اكتب: تفعيل / احتياطي / تطوير / ترقية + اسم الظل",
  متجر: "أو اكتب: شراء + كود القطعة (مثال: شراء d1)",
  حقيبتي: "أو اكتب: لبس / نزع / بيع / تطوير + كود القطعة",
  نقابة: "أو اكتب: انشاء <اسم> / انضمام <اسم> / ايداع <مبلغ> / دعوة @لاعب / مغادرة",
  مبارزة: "أو اكتب: @لاعب لتحديه، أو قبول / رفض",
  مهاراتي: "لأقصى مستوى اكتب: تطوير <اسم المهارة> ماكس",
  تبادل: "مثال: تبادل @فلان أعطي ذهب 5000 اطلب مهارة stealth",
  تطوير: "اكتب مثلاً: قوة 3  (قوة/حيوية/سرعة/ذكاء/إدراك)",
};
function menuOpts(key, rest, uid) {
  const L = (cmd, label) => ({ cmd, label });
  const cardOpts = (c) => [...(() => {
    const co = q("SELECT level FROM chars WHERE uid=? AND cid=?").get(uid, c.id);
    if (!co || co.level >= 50) return [];
    const k = chTotal(co.level, 1);
    return [L(`رفع شخصية ${c.id} 1`, `رفع مستوى ${c.ar} (${fmt(k.g)}💰 + ${k.e}🌑)`)];
  })(), L(`اختيار ${c.id}`, `اختيار ${c.ar}`), L(`شخصيات تطوير ${c.id}`, "تطوير النجوم"), L(`شخصيات شراء ${c.id}`, "فتح الشخصية"), L("شخصيات", "كل الشخصيات")];
  if (key === "main") return MAIN.map(([k, l]) => L(k, l));
  if (key === "شخصيات") {
    const sub = norm(rest[0] || "");
    if (!sub) return CHARS.map((c) => L(`شخصيات ${c.id}`, `${c.ar} (${c.rar})`));
    const c = !["شراء", "فتح", "buy", "تطوير", "ترقيه", "evolve"].includes(sub) && findChar(rest.join(" "));
    return c ? cardOpts(c) : [L("شخصيات", "كل الشخصيات")];
  }
  if (key === "شخصيتي") return cardOpts(CHARS.find((c) => c.id === P(uid).char));
  if (key === "اختيار") return [L("شخصيتي", "بطاقة شخصيتي"), L("شخصيات", "كل الشخصيات")];
  if (key === "مهاراتي" || key === "مهارات") {
    const mine = Object.fromEntries(q("SELECT * FROM pskills WHERE uid=?").all(uid).map((x) => [x.skill, x.level]));
    const lv = P(uid).level;
    return Object.entries(SKILLS).map(([id, sk]) => {
      if (mine[id] >= 10) return L("مهاراتي", `${sk.ar} — أقصى مستوى ⭐`);
      if (mine[id]) return L(`مهاراتي تطوير ${id}`, `تطوير ${sk.ar} → Lv.${mine[id] + 1} (${fmt(skillUpCost(id, mine[id]))}💰)`);
      if (lv >= sk.lv) return L(`مهاراتي فتح ${id}`, `تعلّم ${sk.ar} (${fmt(sk.cost)}💰)`);
      return L("مهاراتي", `${sk.ar} — 🔒 مستوى ${sk.lv}`);
    });
  }
  if ((key === "رفع" || key === "ترقيه") && ["شخصيه", "شخصيات", "char"].includes(norm(rest[0] || ""))) {
    const name = rest.slice(1).filter((a) => !Number.isInteger(parseInt(a))).join(" ");
    const ch = name ? findChar(name) : CHARS.find((c) => c.id === P(uid).char);
    const co = ch && q("SELECT level FROM chars WHERE uid=? AND cid=?").get(uid, ch.id);
    if (!co || co.level >= 50) return [L("شخصيات", "كل الشخصيات")];
    const m = Math.min(5, 50 - co.level), a = chTotal(co.level, 1), b = chTotal(co.level, m);
    return [L(`رفع شخصية ${ch.id} 1`, `رفع مستوى (${fmt(a.g)}💰 + ${a.e}🌑)`), L(`رفع شخصية ${ch.id} ${m}`, `رفع ${m} مستويات (${fmt(b.g)}💰 + ${b.e}🌑)`), L(`رفع شخصية ${ch.id} ماكس`, "رفع لأقصى ما تقدر 🔝"), L(`شخصيات ${ch.id}`, "بطاقة الشخصية")];
  }
  if (key === "رفع" || key === "ترقيه") {
    const p = P(uid), m = Math.min(100 - p.level, 5);
    if (p.level >= 100) return [];
    const a = lvTotal(p.level, 1), b = lvTotal(p.level, m), c2 = lvTotal(p.level, Math.min(10, 100 - p.level));
    return [L("رفع 1", `رفع مستوى (${fmt(a.g)}💰 + ${a.e}🌑)`), L(`رفع ${m}`, `رفع ${m} مستويات (${fmt(b.g)}💰 + ${b.e}🌑)`), L(`رفع ${Math.min(10, 100 - p.level)}`, `رفع ${Math.min(10, 100 - p.level)} (${fmt(c2.g)}💰 + ${c2.e}🌑)`), L("رفع ماكس", "رفع لأقصى ما تقدر 🔝"), L("رفع شخصية", "رفع مستوى شخصيتي"), L("تطوير", "توزيع نقاط الحالة")];
  }
  if (key === "بوابات") return GRANK.map((r) => L(`دخول ${r}`, `دخول بوابة ${r}`));
  if (key === "دخول") return [L("استخراج", "استخراج الظل"), L("بوابات", "البوابات")];
  if (key === "استخراج") return [L("بوابات", "بوابات جديدة"), L("ظلال", "جيش الظلال")];
  if (key === "متجر") return Object.keys(SLOTS).map((s) => L(`متجر ${s}`, SLOTS[s]));
  if (key === "مهام") return [L("مهام استلام", "استلام المكافآت")];
  if (key === "ترتيب") return [L("ترتيب", "الصيادون"), L("ترتيب نقابات", "النقابات"), L("ترتيب مبارزة", "المبارزات")];
  if (key === "غارة" || key === "عالمي") return [L(key, "هجوم")];
  if (key === "منظومة") return [L("تطوير", "توزيع النقاط"), L("شخصيتي", "بطاقة شخصيتي")];
  return [];
}

function runLine(uid, line, event, via, api) {
  const args = String(line || "").trim().split(/\s+/).filter(Boolean);
  const key = args.length ? routeKey(args[0]) : null;
  if (!key) return { key: "main", rest: [], text: help() };
  const rest = args.slice(1);
  let botId = ""; try { botId = String(api?.getCurrentUserID?.() || ""); } catch {}
  const rs = event.messageReply?.senderID ? String(event.messageReply.senderID) : null;
  const replyTarget = via === "cmd" && rs && rs !== botId ? rs : null;
  const target = Object.keys(event.mentions || {})[0] || replyTarget || (/^\d{5,}$/.test(rest[0] || "") ? rest[0] : null);
  tradeNotice = null;
  let out = key === "مبارزة" ? hDuel(uid, rest, target ? String(target) : null) : key === "تبادل" || key === "مبادله" ? hTrade(uid, rest, target ? String(target) : null) : routes[key](uid, rest);
  if (out === "INVITE") {
    const inv = Object.keys(event.mentions || {})[0] || replyTarget || rest[1];
    if (!inv || !P(String(inv))) out = "❌ اذكر لاعباً (منشن) أو ردّ على رسالته: نقابة دعوة";
    else {
      const gid = P(uid).guild_id;
      q("INSERT OR REPLACE INTO guild_invites(guild_id,uid,ts) VALUES(?,?,?)").run(gid, String(inv), now());
      const gn = q("SELECT name FROM guilds WHERE id=?").get(gid).name;
      out = `📨 تمت دعوة اللاعب إلى「${gn}」.\nعليه كتابة: سولو نقابة انضمام ${gn}`;
    }
  }
  return { key, rest, text: out, trade: tradeNotice };
}
function help() {
  return "🎮 SOLO LEVELING: SHADOW MONARCH\nمرحباً أيها الصياد! اختر من القائمة بالرد على هذه الرسالة برقم:";
}

// نظام الردود المحلي (بديل global.client.handler.reply)
const replySessions = new Map();

async function respond(api, event, uid, res) {
  if (res.trade) {
    const msg = `${String(res.text).slice(0, 1700)}\n\n🔢 الطرف الآخر يرد على هذه الرسالة:\n1. قبول\n2. رفض`;
    return new Promise((r) => api.sendMessage(msg, event.threadID, (err, info) => {
      if (info?.messageID) {
        replySessions.set(String(info.messageID), { name: "سولو", author: res.trade.to, ctx: { trade: res.trade.id, key: "تبادل", rest: [], opts: [] } });
      }
      r();
    }, event.messageID));
  }
  const opts = menuOpts(res.key, res.rest, uid);
  let body = String(res.text).slice(0, 1650);
  const foot = [];
  if (opts.length) { foot.push(res.key === "main" ? "" : "🔢 رد على هذه الرسالة برقم:"); opts.forEach((o, i) => foot.push(`${i + 1}. ${o.label}`)); }
  if (HINTS[res.key]) foot.push(`\n✍️ ${HINTS[res.key]}`);
  if (res.key !== "main") foot.push("0. القائمة الرئيسية");
  const msg = body + (foot.length ? "\n\n" + foot.join("\n").trim() : "");
  
  await new Promise((r) => api.sendMessage(msg.slice(0, 1990), event.threadID, (err, info) => {
    if (info?.messageID) {
      replySessions.set(String(info.messageID), { name: "سولو", author: uid, ctx: { key: res.key, rest: res.rest, opts } });
    }
    r();
  }, event.messageID));
}

async function handle(api, event, line, via) {
  const uid = String(event.senderID);
  if (busy.has(uid)) return;
  busy.add(uid);
  try {
    const name = (await getName(api, uid)) || "صياد";
    ensure(uid, name);
    if (uid === DEV_ID) q("UPDATE players SET gold=MAX(gold,1000000000000),essence=MAX(essence,1000000000) WHERE id=?").run(uid);
    if (name !== "صياد") q("UPDATE players SET name=? WHERE id=?").run(name, uid);
    const res = runLine(uid, line, event, via, api);
    await respond(api, event, uid, res);
  } catch (e) {
    console.error("[SOLO]", e);
    api.sendMessage("⚠️ حدث خطأ داخلي، حاول مرة أخرى.", event.threadID, () => {}, event.messageID);
  } finally { busy.delete(uid); }
}

module.exports.config = {
    name: "سولو",
    aliases: ["solo", "sl", "سولو_ليفلينق"],
    description: "لعبة RPG كاملة: Solo Leveling Shadow Monarch",
    usage: "سولو",
    category: "games",
    cooldown: 2,
    adminOnly: false
};

module.exports.run = async ({ api, event, args }) => {
    const line = (args || []).join(" ");
    await handle(api, event, line, "cmd");
};

// معالج الردود (عندما يرد المستخدم برقم من القائمة)
module.exports.onMessage = async ({ api, event }) => {
    if (event.type !== 'message_reply' || !event.messageReply) return false;
    
    const replyID = String(event.messageReply.messageID);
    const session = replySessions.get(replyID);
    if (!session) return false;
    
    if (session.author !== String(event.senderID)) return false;

    const uid = String(event.senderID);
    const reply = session;

    // التعامل مع طلبات التبادل (Trade)
    if (reply?.ctx?.trade) {
        const tt = norm(event.body || "");
        if (["1", "قبول", "موافق", "نعم", "اقبل"].includes(tt)) {
            await handle(api, event, `تبادل قبول ${reply.ctx.trade}`, "reply");
            return true;
        }
        if (["2", "رفض", "لا", "ارفض"].includes(tt)) {
            await handle(api, event, `تبادل رفض ${reply.ctx.trade}`, "reply");
            return true;
        }
        return false;
    }

    const body = String(event.body || "").trim();
    if (!body) return false;
    
    const t = norm(body), ctx = reply.ctx || { key: "main", rest: [], opts: [] };
    let line;
    
    if (["0", "قائمه", "القائمه", "menu", "رجوع"].includes(t)) {
        line = "";
    } else if (/^\d{1,2}$/.test(t)) {
        const o = ctx.opts[parseInt(t) - 1];
        if (!o) {
            api.sendMessage("❌ رقم غير صحيح. اختر رقماً من القائمة أو 0 للرئيسية.", event.threadID, () => {}, event.messageID);
            return true;
        }
        line = o.cmd;
    } else if (ctx.key === "شخصيات" && ctx.rest.length && ["شراء", "فتح", "تطوير", "ترقيه"].includes(t)) {
        line = `شخصيات ${t} ${ctx.rest.join(" ")}`;
    } else if (routeKey(body.split(/\s+/)[0])) {
        line = body;
    } else if (ctx.key && ctx.key !== "main") {
        line = `${ctx.key} ${body}`;
    } else {
        line = "";
    }
    
    await handle(api, event, line, "reply");
    return true;
};
