const fs = require('fs');
const path = require('path');

module.exports.config = {
    name: 'حماية_الادمنز',
    aliases: ['antiadmin', 'حماية_ادمن'],
    description: 'حماية المشرفين: يمنع إضافة أو إزالة الأدمنز ويعاقب المخالف',
    usage: 'حماية_الادمنز',
    category: 'admin',
    cooldown: 3,
    adminOnly: true
};

// ═══════════════════════════════════════════════
// 🛠️ المتغيرات والدوال المساعدة
// ═══════════════════════════════════════════════
const sleep = ms => new Promise(r => setTimeout(r, ms));

// لتتبع إجراءات البوت (لمنع الحلقات اللانهائية)
const botActions = new Map(); 

// دالة تغيير صلاحية الأدمن بشكل احترافي (Promise)
const setAdminAsync = (api, tid, uid, status) => new Promise(resolve => {
    try {
        api.changeAdminStatus(String(tid), String(uid), status, err => {
            resolve(err ? String(err.error || err.message || err) : null);
        });
    } catch (e) { resolve(String(e.message || e)); }
});

// التحقق مما إذا كان البوت قام بإجراء مؤخراً (لمنع تكرار الأحداث)
function isRecentBotAction(threadID, targetID, action) {
    const key = `${threadID}:${targetID}:${action}`;
    const time = botActions.get(key);
    if (time && Date.now() - time < 10000) { // خلال 10 ثوانٍ
        return true;
    }
    return false;
}

// تسجيل إجراء البوت
function recordBotAction(threadID, targetID, action) {
    const key = `${threadID}:${targetID}:${action}`;
    botActions.set(key, Date.now());
    // تنظيف الذاكرة
    setTimeout(() => botActions.delete(key), 15000);
}

// التحقق من الصلاحيات (المطور أو المساعد)
function isAllowedOwner(uid, cfg) {
    if (cfg.isAdmin(String(uid))) return true;
    try {
        const devsPath = path.join(__dirname, '..', '..', 'Heba_DB', 'assistant_devs.json');
        if (fs.existsSync(devsPath)) {
            const devs = JSON.parse(fs.readFileSync(devsPath, 'utf8'));
            return devs.includes(String(uid));
        }
    } catch (e) {}
    return false;
}

// ═══════════════════════════════════════════════
// 🛡️ حدث حماية الأدمنز (يعمل تلقائياً)
// ═══════════════════════════════════════════════
module.exports.onEvent = async ({ api, event, cfg }) => {
    if (!event || event.type !== "event") return;

    const threadID = String(event.threadID);
    const botID = String(api.getCurrentUserID());
    const logType = String(event.logMessageType || "");
    const data = event.logMessageData || {};

    // استخراج المنفّذ والهدف
    const actorID = String(event.author || data.adminID || data.actorID || data.senderID || "");
    const targetID = String(data.TARGET_ID || data.targetID || data.userID || data.participantID || "");

    // تجاهل إذا كان المنفذ غير معروف أو هو البوت نفسه
    if (!actorID || actorID === botID) return;

    // الحماية لا تؤثر على المطورين والمساعدين
    if (isAllowedOwner(actorID, cfg)) return;

    // تحديد نوع التغيير
    const rawEvent = JSON.stringify({ logType, data }).toLowerCase();
    const isAdminRemove = logType.includes("admin") && (rawEvent.includes("remove") || data.ADMIN_EVENT === "remove_admin");
    const isAdminAdd = logType.includes("admin") && (rawEvent.includes("add") || data.ADMIN_EVENT === "add_admin");

    if (!isAdminRemove && !isAdminAdd) return;

    // ---------------------------------------------------------
    // 1. إذا قام شخص بإزالة البوت من دور أدمن
    // ---------------------------------------------------------
    if (isAdminRemove && targetID === botID) {
        if (isRecentBotAction(threadID, botID, "add")) return;

        await sleep(900);
        recordBotAction(threadID, botID, "add"); // تسجيل أن البوت أعاد نفسه
        await setAdminAsync(api, threadID, botID, true);

        if (!isAllowedOwner(actorID, cfg)) {
            await sleep(1500);
            recordBotAction(threadID, actorID, "remove"); // تسجيل أن البوت أزال المنفذ
            await setAdminAsync(api, threadID, actorID, false);
        }

        await sleep(1000);
        return api.sendMessage("🛡️ تم استرجاع صلاحية الأدمن للبوت وسحبها من المنفّذ لمخالفته نظام الحماية.", threadID);
    }

    // ---------------------------------------------------------
    // 2. إذا قام مسؤول بإزالة مسؤول آخر
    // ---------------------------------------------------------
    if (isAdminRemove && targetID && targetID !== botID) {
        if (isRecentBotAction(threadID, targetID, "remove")) return;

        // لا نُنزِل المطور أبداً
        if (!isAllowedOwner(actorID, cfg)) {
            await sleep(1200);
            recordBotAction(threadID, actorID, "remove");
            await setAdminAsync(api, threadID, actorID, false);
        }

        if (!isAllowedOwner(targetID, cfg)) {
            await sleep(1500);
            recordBotAction(threadID, targetID, "add");
            await setAdminAsync(api, threadID, targetID, true);
        }

        await sleep(1000);
        return api.sendMessage("🛡️ حماية الأدمن: تم سحب الأدمن ممن قام بالإزالة وإعادة صلاحية الأدمن للمتضرر.", threadID);
    }

    // ---------------------------------------------------------
    // 3. إذا قام شخص بإضافة مسؤول جديد
    // ---------------------------------------------------------
    if (isAdminAdd && targetID) {
        if (isRecentBotAction(threadID, targetID, "add")) return;

        if (!isAllowedOwner(actorID, cfg) && actorID !== botID) {
            await sleep(1200);
            recordBotAction(threadID, actorID, "remove");
            await setAdminAsync(api, threadID, actorID, false);
        }

        if (!isAllowedOwner(targetID, cfg) && targetID !== botID) {
            await sleep(1500);
            recordBotAction(threadID, targetID, "remove");
            await setAdminAsync(api, threadID, targetID, false);
        }

        await sleep(1000);
        return api.sendMessage("🛡️ حماية الأدمن: تم سحب صلاحية الأدمن من الطرفين لعدم السماح بإضافة أدمن جدد.", threadID);
    }
};

// دالة التشغيل الفارغة (ضرورية لكي يتعرف النظام على الملف كأمر)
module.exports.run = async () => {};
