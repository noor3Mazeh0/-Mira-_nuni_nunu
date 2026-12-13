const fs = require('fs-extra'); // 👈 تم تعديل هذا السطر هنا
const path = require('path');

module.exports.config = {
    name: "تحذير",
    aliases: ["warn"],
    version: "2.0.1",
    credits: "تويكس",
    description: "إعطاء تحذير لعضو (3 تحذيرات = طرد)",
    category: "admin",
    usage: "تحذير (بالرد على رسالة الشخص)",
    cooldown: 2,
    adminOnly: false // نتحقق يدوياً للسماح للمساعدين أيضاً
};

// ═══════════════════════════════════════════════
// 🗂️ إدارة قاعدة بيانات التحذيرات
// ═══════════════════════════════════════════════
const DB_DIR = path.join(__dirname, '..', '..', 'Heba_DB');
const WARN_FILE = path.join(DB_DIR, 'warnings.json');

function loadWarnings() {
    try { return JSON.parse(fs.readFileSync(WARN_FILE, 'utf8')); } 
    catch (e) { return {}; }
}
function saveWarnings(data) {
    fs.ensureDirSync(DB_DIR);
    fs.writeFileSync(WARN_FILE, JSON.stringify(data, null, 2));
}

// ═══════════════════════════════════════════════
// 🛡️ التحقق من صلاحيات المطور أو المساعد
// ═══════════════════════════════════════════════
function hasDevAccess(senderID, cfg) {
    if (cfg.isAdmin(String(senderID))) return true;
    try {
        const devsPath = path.join(DB_DIR, 'assistant_devs.json');
        if (fs.existsSync(devsPath)) {
            const devs = JSON.parse(fs.readFileSync(devsPath, 'utf8'));
            return devs.includes(String(senderID));
        }
    } catch (e) {}
    return false;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

// ═══════════════════════════════════════════════
// 🛠️ دالة تنفيذ التحذير (مشتركة بين الأمر والحدث)
// ═══════════════════════════════════════════════
async function executeWarn({ api, event, helpers, cfg }) {
    const { threadID, senderID, messageID } = event;
    const sender = String(senderID);

    // 1. التحقق من الصلاحية
    if (!hasDevAccess(sender, cfg)) {
        return; // تجاهل صامت إذا لم يكن مطوراً أو مساعداً
    }

    // 2. التأكد من وجود رد (Reply)
    if (!event.messageReply) {
        await sleep(500);
        return helpers.reply(api, event, "⚠️ قم بالرد (Reply) على رسالة الشخص الذي تريد تحذيره.");
    }

    const targetID = String(event.messageReply.senderID);
    const botID = String(api.getCurrentUserID());

    // 3. منع تحذير البوت أو أصحاب الصلاحية
    if (targetID === botID || hasDevAccess(targetID, cfg)) {
        await sleep(500);
        return helpers.reply(api, event, "❌ لا يمكن إعطاء تحذير للبوت أو للمطورين والمساعدين.");
    }

    // 4. زيادة عداد التحذيرات
    const warnings = loadWarnings();
    if (!warnings[threadID]) warnings[threadID] = {};
    
    const currentCount = (warnings[threadID][targetID] || 0) + 1;
    warnings[threadID][targetID] = currentCount;
    saveWarnings(warnings);

    // 5. إذا وصل إلى 3 تحذيرات يتم طرده
    if (currentCount >= 3) {
        delete warnings[threadID][targetID];
        saveWarnings(warnings);

        await sleep(1000);
        return api.removeUserFromGroup(targetID, threadID, (err) => {
            if (err) {
                return helpers.reply(api, event, "⚠️ وصل العضو إلى (3/3) تحذيرات، لكن تعذر طرده (تأكد أن البوت أدمن في المجموعة).");
            }
            api.sendMessage("🚫 وصل العضو إلى (3/3) تحذيرات، وتم طرده من المجموعة!", threadID);
        });
    }

    // 6. إرسال تنبيه بعدد التحذيرات الحالي
    await sleep(500);
    return helpers.reply(api, event, `⚠️ تم توجيه تحذير للعضو.\n• عدد التحذيرات الحالي: (${currentCount}/3)\n• عند الوصول إلى 3 تحذيرات سيتم الطرد تلقائياً.`);
}

// ═══════════════════════════════════════════════
// 1️⃣ التشغيل بالبادئة (مثال: .تحذير)
// ═══════════════════════════════════════════════
module.exports.run = async ({ api, event, helpers, cfg }) => {
    await executeWarn({ api, event, helpers, cfg });
};

// ═══════════════════════════════════════════════
// 2️⃣ التشغيل بدون بادئة (إذا كتب الشخص "تحذير" فقط)
// ═══════════════════════════════════════════════
module.exports.onMessage = async ({ api, event, helpers, cfg }) => {
    const text = String(event.body || '').trim();
    
    if (text === 'تحذير') {
        await executeWarn({ api, event, helpers, cfg });
        return true; // لإخبار النظام أن الرسالة تمت معالجتها
    }
    return false;
};
