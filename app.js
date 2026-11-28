"use strict";
// Page de statut : lit status.json dans le dépôt privé avec le jeton de l'utilisateur. Aucune donnée n'est publiée ici.
const OWNER = "Xu-cn", REPO = "parking-robot";
const VAPID_PUBLIC = "BMGGPCydNdgsk9SitiX1T7BW47wN2ohlYpDV6vwjb1o_yzGpBNYcVF4efmP7YE9XTTtWwqtqNdcQ39lByUxtWnI";
const $ = id => document.getElementById(id);
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: k => { try { localStorage.removeItem(k); } catch {} } };
let status = null, loadedAt = 0;

// ---------- langues ----------
const T = {
  zh: {
    title: "停车守护", sub: "巴黎 Handi 免费停车票 · 自动续期", kExp: "票到期（巴黎时间）", kLeft: "剩余", refresh: "立即检查", notifOn: "开启推送通知",
    histTitle: "最近记录", infoTitle: "说明", tokTitle: "令牌（只需一次）", tokNote: "本页面是公开页面，不含任何数据。数据在私有仓库，需要你的令牌读取；令牌只保存在这台设备的浏览器里。",
    tokSteps: ["Repository access：Only select repositories → parking-robot（必须手动选）", "确认：Actions = Read and write，Contents = Read-only", "生成后复制，粘贴到下面"],
    openApp: "打开 PayByPhone App", tokLink: "点这里：自动填好令牌设置页", scTipT: "iPhone 想直接打开 App：在「快捷指令」里新建一个只有「打开 App → PayByPhone」的快捷指令，命名为 PayByPhone，然后点下面的按钮启用。", scOn: "我已创建快捷指令（启用）", scOff: "停用快捷指令", save: "保存", del: "删除令牌", empty: "暂无记录", locale: "zh-CN",
    info: ["周一至周六 9:00–20:00 收费，周日和 20:00 后免费。", "Handi 票只到当天 20:00。到期后机器人 20 秒内续票；周六晚不续，周一早上再取。", "同一车牌已有票时无法再拿第二张，所以只能到期后续。", "票名「Handi - toutes zones」，应全巴黎适用（未逐区实测）。", "倒计时用手机时钟，请设为自动。「立即检查」约 1 分钟。"],
    pillBadErr: "机器人出错", pillBad: "没有有效停车票", pillFree: "免费时段", pillWait: "等待续期", pillOld: "数据较旧", pillOk: "已覆盖", pillNone: "无数据", pillLogin: "未登录",
    headErr: "机器人上次运行失败", headBad: "现在没有停车票", headFree: "当前无票，不需要", headWait: "票有效，机器人在等待续期", headOk: "停车票有效", headNone: "还没有状态数据", headCant: "无法读取数据", headDel: "令牌已删除",
    detErr: m => m + " 请打开 PayByPhone 检查是否有停车票。", detBad: "这个时段需要有票。请立刻打开 PayByPhone 手动取一张（Handi - toutes zones）。", detFree: "周日、20:00 后或周六晚是免费时段，下一个收费日早上自动取票。",
    detWait: t => "将在 " + t + "（巴黎）续一张。", headOld: a => "票有效，但数据已 " + a, detOld: "点「立即检查」让机器人重新确认。", detOk: "到期后机器人会在 20 秒内续票。", detNone: "点「立即检查」读取一次。", detDel: "重新填写令牌才能读取。",
    noToken: "请先填写令牌。", badToken: "令牌无效或已过期，请重新生成。", readFail: m => "读取失败：" + m, skew: "（手机时钟可能不准，请设为自动。）",
    checkedAt: (t, a) => "PayByPhone 确认于 " + t + "（" + a + "）", none: "无票",
    now: "刚刚", min: n => n + " 分钟前", hr: n => n + " 小时前", dh: h => h + "小时 ", dm: m => m + "分 ", ds: s => s + "秒",
    hOk: "已续票", hChecked: "检查正常", hFail: m => "失败：" + m,
    started: "已发出，约 1 分钟…", queued: "排队中（机器人可能在等待续期）…", reading: "正在读取 PayByPhone…", startFail: c => "无法启动（HTTP " + c + "）", noRun: "没有找到这次检查，请稍后再试", tooLong: "超过 8 分钟未完成，请稍后再点",
    doneOk: t => "已确认，更新于 " + t + "（巴黎）", doneFail: c => "检查失败（" + c + "），请打开 PayByPhone 确认。",
    iosAdd: "iPhone 需先点 Safari「分享」→「添加到主屏幕」，再从图标打开本页。", noPush: "这个浏览器不支持推送。", denied: "通知权限被拒绝，请在系统设置里允许。", regFail: c => "注册失败（HTTP " + c + "）",
    pushSent: "已提交，约 1 分钟内会收到测试通知。收到才算开启成功。", notifRe: "重新注册通知 / 测试", saved: "已保存。", deleted: "已删除。"
  },
  fr: {
    title: "Veille parking", sub: "Ticket Handi gratuit à Paris · renouvellement auto", kExp: "Fin du ticket (heure de Paris)", kLeft: "Reste", refresh: "Vérifier maintenant", notifOn: "Activer les notifications",
    histTitle: "Historique", infoTitle: "Infos", tokTitle: "Jeton (une seule fois)", tokNote: "Cette page est publique et ne contient aucune donnée. Les données sont dans le dépôt privé, lues avec ton jeton, gardé uniquement dans le navigateur de cet appareil.",
    tokSteps: ["Repository access : Only select repositories → parking-robot (à choisir à la main)", "Vérifie : Actions = Read and write, Contents = Read-only", "Génère, copie, colle ci-dessous"],
    openApp: "Ouvrir l'appli PayByPhone", tokLink: "Ouvrir la page du jeton (déjà pré-remplie)", scTipT: "iPhone, pour ouvrir l'appli directement : dans « Raccourcis », crée un raccourci avec la seule action « Ouvrir l'app → PayByPhone », nomme-le PayByPhone, puis active-le ci-dessous.", scOn: "J'ai créé le raccourci (activer)", scOff: "Désactiver le raccourci", save: "Enregistrer", del: "Supprimer le jeton", empty: "Aucun historique", locale: "fr-FR",
    info: ["Payant du lundi au samedi, 9h-20h. Gratuit le dimanche et après 20h.", "Le ticket Handi s'arrête à 20h le jour même. Le robot en reprend un dans les 20 s ; pas de renouvellement le samedi soir, reprise le lundi matin.", "Impossible de prendre un 2e ticket tant que le premier est actif : on renouvelle après l'expiration.", "Tarif « Handi - toutes zones », censé valoir dans tout Paris (non vérifié zone par zone).", "Le compte à rebours suit l'horloge du téléphone (réglage automatique). « Vérifier » prend environ 1 minute."],
    pillBadErr: "Erreur du robot", pillBad: "Aucun ticket valide", pillFree: "Période gratuite", pillWait: "Renouvellement", pillOld: "Données anciennes", pillOk: "Couvert", pillNone: "Pas de données", pillLogin: "Non connecté",
    headErr: "Le dernier passage du robot a échoué", headBad: "Aucun ticket en ce moment", headFree: "Pas de ticket, pas nécessaire", headWait: "Ticket valide, le robot attend l'expiration", headOk: "Ticket valide", headNone: "Pas encore de données", headCant: "Lecture impossible", headDel: "Jeton supprimé",
    detErr: m => m + " Ouvre PayByPhone pour vérifier le ticket.", detBad: "Un ticket est nécessaire maintenant. Ouvre PayByPhone et prends-en un (Handi - toutes zones).", detFree: "Dimanche, après 20h ou samedi soir : gratuit. Le prochain ticket est pris automatiquement le prochain jour payant.",
    detWait: t => "Renouvellement à " + t + " (Paris).", headOld: a => "Ticket valide, mais données de " + a, detOld: "Appuie sur « Vérifier maintenant » pour reconfirmer.", detOk: "Après l'expiration, le robot renouvelle en 20 s.", detNone: "Appuie sur « Vérifier maintenant » pour lire une première fois.", detDel: "Ressaisis le jeton pour lire les données.",
    noToken: "Saisis d'abord le jeton.", badToken: "Jeton invalide ou expiré, génères-en un nouveau.", readFail: m => "Lecture impossible : " + m, skew: " (L'horloge du téléphone semble décalée, mets-la en automatique.)",
    checkedAt: (t, a) => "PayByPhone confirmé à " + t + " (" + a + ")", none: "Aucun",
    now: "à l'instant", min: n => "il y a " + n + " min", hr: n => "il y a " + n + " h", dh: h => h + " h ", dm: m => m + " min ", ds: s => s + " s",
    hOk: "Ticket renouvelé", hChecked: "Vérification OK", hFail: m => "Échec : " + m,
    started: "Envoyé, environ 1 minute…", queued: "En attente (le robot attend peut-être l'expiration)…", reading: "Lecture de PayByPhone…", startFail: c => "Démarrage impossible (HTTP " + c + ")", noRun: "Vérification introuvable, réessaie plus tard", tooLong: "Plus de 8 minutes, réessaie plus tard",
    doneOk: t => "Confirmé, mis à jour à " + t + " (Paris)", doneFail: c => "Échec (" + c + "), vérifie dans PayByPhone.",
    iosAdd: "Sur iPhone : Safari « Partager » → « Sur l'écran d'accueil », puis ouvre la page depuis l'icône.", noPush: "Ce navigateur ne gère pas les notifications.", denied: "Notifications refusées, autorise-les dans les réglages.", regFail: c => "Inscription impossible (HTTP " + c + ")",
    pushSent: "Envoyé : une notification de test arrive dans ~1 minute. Tant qu'elle n'est pas reçue, ce n'est pas activé.", notifRe: "Réinscrire / tester", saved: "Enregistré.", deleted: "Supprimé."
  }
};
let lang = store.get("lang") || ((navigator.language || "").toLowerCase().startsWith("fr") ? "fr" : "zh");
const tr = () => T[lang];
function applyLang() {
  const t = tr();
  document.documentElement.lang = t.locale;
  document.title = t.title;
  document.querySelectorAll("[data-i18n]").forEach(e => { e.textContent = t[e.dataset.i18n]; });
  $("sub").textContent = (status && status.plates && status.plates[0] ? status.plates[0].plate + " · " : "") + t.sub;
  $("info").replaceChildren(...t.info.map(x => { const li = document.createElement("li"); li.textContent = x; return li; }));
  $("tokSteps").replaceChildren(...t.tokSteps.map(x => { const li = document.createElement("li"); li.textContent = x; return li; }));
  document.querySelectorAll(".flag").forEach(b => b.setAttribute("aria-pressed", String(b.dataset.lang === lang)));
  if (store.get("notif")) $("notif").textContent = t.notifRe;
  $("scTip").textContent = isIOS ? t.scTipT : ""; $("scBtn").hidden = !isIOS; $("scBtn").textContent = store.get("sc") ? t.scOff : t.scOn;
  if (status) render(); else if (lastErr) showErr(lastErr);
}
let lastErr = null;
const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isAndroid = /Android/.test(navigator.userAgent);
// ---------- GitHub ----------
async function gh(path, opts = {}) {
  const t = store.get("tok");
  if (!t) throw new Error("NO_TOKEN");
  const r = await fetch("https://api.github.com" + path, { cache: "no-store", ...opts, headers: { Authorization: "Bearer " + t, Accept: "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", ...(opts.headers || {}) } });
  if (r.status === 401) throw new Error("BAD_TOKEN");
  return r;
}
const dispatch = (wf, inputs) => gh(`/repos/${OWNER}/${REPO}/actions/workflows/${wf}/dispatches`, { method: "POST", body: JSON.stringify({ ref: "main", inputs }) });
async function loadStatus() {
  const r = await gh(`/repos/${OWNER}/${REPO}/contents/status.json?ref=status`, { headers: { Accept: "application/vnd.github.raw+json" } });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error("HTTP " + r.status);
  loadedAt = Date.now();
  return r.json();
}

// ---------- heure de Paris ----------
const fmtParis = (d, o) => new Intl.DateTimeFormat(tr().locale, { timeZone: "Europe/Paris", hour12: false, ...o }).format(d);
const hm = d => fmtParis(d, { hour: "2-digit", minute: "2-digit" });
function parisParts(ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", weekday: "short", hour: "numeric", hour12: false }).formatToParts(ms).map(x => [x.type, x.value]));
  return { dow: { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday], h: +p.hour % 24 };
}
// Quand un ticket est nécessaire : lun-sam 9h-20h (payant) + soirée 17h-23h lun-ven (demande de l'utilisateur).
function ticketExpected(ms) { const { dow, h } = parisParts(ms); return (dow <= 6 && h >= 9 && h < 20) || (dow <= 5 && h >= 17 && h < 23); }
function dur(ms) { const t = tr(), s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? t.dh(h) : "") + (h || m ? t.dm(m) : "") + t.ds(s % 60); }
function ago(ms) { const t = tr(); return ms < 90e3 ? t.now : ms < 3600e3 ? t.min(Math.round(ms / 60e3)) : t.hr((ms / 3600e3).toFixed(1)); }

// ---------- affichage ----------
function setHero(cls, pill, big, line) {
  $("hero").className = "hero state-" + cls; $("pill").textContent = pill; $("headline").textContent = big; $("detail").textContent = line;
  document.body.classList.toggle("alert", cls === "bad");
}
function render() {
  if (!status) return;
  const t = tr(), now = Date.now(), p = (status.plates || [])[0] || {};
  const exp = p.expireTime ? new Date(p.expireTime).getTime() : 0, chk = status.checkedAt ? new Date(status.checkedAt).getTime() : 0;
  $("sub").textContent = (p.plate ? p.plate + " · " : "") + t.sub;
  $("exp").textContent = exp ? fmtParis(exp, { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }) : t.none;
  $("left").textContent = exp > now ? dur(exp - now) : "—";
  $("checked").textContent = chk ? t.checkedAt(hm(chk), ago(now - chk)) : "";
  const valid = exp > now, expected = ticketExpected(now), stale = chk && now - chk > 3 * 3600e3;
  const skew = status.updatedAt && new Date(status.updatedAt).getTime() > now + 120e3;
  if (status.state === "error") setHero("bad", t.pillBadErr, t.headErr, t.detErr((status.error || "").split("\n")[0]));
  else if (!valid && expected) setHero("bad", t.pillBad, t.headBad, t.detBad);
  else if (!valid) setHero("info", t.pillFree, t.headFree, t.detFree);
  else if (status.state === "waiting" && status.renewAt) setHero("info", t.pillWait, t.headWait, t.detWait(fmtParis(new Date(status.renewAt), { hour: "2-digit", minute: "2-digit", second: "2-digit" })));
  else if (stale) setHero("warn", t.pillOld, t.headOld(ago(now - chk)), t.detOld);
  else setHero("ok", t.pillOk, t.headOk, t.detOk);
  if (skew) $("detail").textContent += t.skew;
  renderHistory();
}
function renderHistory() {
  const t = tr(), ul = $("history"), h = (status ? status.history || [] : []).slice().reverse().slice(0, 5);
  ul.replaceChildren();
  if (!h.length) { const li = document.createElement("li"); li.className = "empty"; li.textContent = t.empty; ul.append(li); return; }
  for (const e of h) {
    const li = document.createElement("li"), l = document.createElement("span"), d = document.createElement("span");
    const err = e.result === "error", ren = /renewed/.test(e.result || "");
    l.textContent = err ? t.hFail((e.error || "").split("\n")[0].slice(0, 60)) : ren ? t.hOk : t.hChecked;
    l.className = err ? "badtxt" : ren ? "good" : "";
    d.className = "t"; d.textContent = fmtParis(new Date(e.t), { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
    li.append(l, d); ul.append(li);
  }
}
setInterval(() => status && render(), 1000);

async function refreshView() {
  try {
    lastErr = null; status = await loadStatus();
    if (!status) { const t = tr(); setHero("warn", t.pillNone, t.headNone, t.detNone); } else render();
  } catch (e) { lastErr = e; showErr(e); }
}
function showErr(e) {
  const t = tr(), m = e.message === "NO_TOKEN" ? t.noToken : e.message === "BAD_TOKEN" ? t.badToken : t.readFail(e.message);
  setHero("warn", t.pillLogin, t.headCant, m);
}

// ---------- vérifier maintenant ----------
const sleep = ms => new Promise(r => setTimeout(r, ms));
const runsPath = `/repos/${OWNER}/${REPO}/actions/workflows/parking.yml/runs?event=workflow_dispatch&per_page=5`;
async function doRefresh() {
  const t = tr(), b = $("refresh"), msg = $("refreshMsg"); b.disabled = true;
  try {
    const before = ((await (await gh(runsPath)).json()).workflow_runs || []).reduce((m, x) => Math.max(m, x.id), 0);
    const d = await dispatch("parking.yml", { mode: "status" });
    if (!d.ok) throw new Error(t.startFail(d.status));
    msg.textContent = t.started;
    let run = null;
    for (let i = 0; i < 24 && !run; i++) { await sleep(5000); run = ((await (await gh(runsPath)).json()).workflow_runs || []).find(x => x.id > before) || null; }
    if (!run) throw new Error(t.noRun);
    const t0 = Date.now();
    while (Date.now() - t0 < 8 * 60e3) {
      run = await (await gh(`/repos/${OWNER}/${REPO}/actions/runs/${run.id}`)).json();
      if (run.status === "completed") break;
      msg.textContent = run.status === "queued" ? tr().queued : tr().reading;
      await sleep(5000);
    }
    if (run.status !== "completed") throw new Error(tr().tooLong);
    await refreshView();
    msg.textContent = run.conclusion === "success" ? tr().doneOk(fmtParis(new Date(), { hour: "2-digit", minute: "2-digit", second: "2-digit" })) : tr().doneFail(run.conclusion);
  } catch (e) { msg.textContent = e.message === "BAD_TOKEN" ? tr().badToken : e.message === "NO_TOKEN" ? tr().noToken : e.message; }
  b.disabled = false;
}

// ---------- notifications ----------
const b64 = s => Uint8Array.from(atob((s + "=".repeat((4 - s.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function enableNotif() {
  const msg = $("notifMsg"), b = $("notif"); b.disabled = true;
  try {
    if (/iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone) throw new Error(tr().iosAdd);
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error(tr().noPush);
    const reg = await navigator.serviceWorker.register("sw.js");
    if ((await Notification.requestPermission()) !== "granted") throw new Error(tr().denied);
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC) });
    const d = await dispatch("subscribe.yml", { sub: JSON.stringify(sub), test: "true" });
    if (!d.ok) throw new Error(tr().regFail(d.status));
    store.set("notif", "1"); b.textContent = tr().notifRe;
    msg.textContent = tr().pushSent;
  } catch (e) { msg.textContent = e.message === "NO_TOKEN" ? tr().noToken : e.message; }
  b.disabled = false;
}

// ---------- jeton et langue ----------
$("tokenForm").addEventListener("submit", e => { e.preventDefault(); const v = $("token").value.trim(); if (!v) return; store.set("tok", v); $("token").value = ""; $("tokenMsg").textContent = tr().saved; $("setup").open = false; refreshView(); });
$("clearToken").addEventListener("click", () => { store.del("tok"); $("tokenMsg").textContent = tr().deleted; status = null; setHero("info", tr().pillLogin, tr().headDel, tr().detDel); });
$("refresh").addEventListener("click", doRefresh);
// Ouvrir l'appli PayByPhone (et pas le site) : Android par package, iPhone par raccourci ou App Store ; ailleurs le site web.
const PLAY = "https://play.google.com/store/apps/details?id=com.paybyphone", APPSTORE = "https://apps.apple.com/FR/app/id448474183";
$("openPbp").addEventListener("click", e => {
  if (isAndroid) { e.preventDefault(); location.href = "intent:#Intent;action=android.intent.action.MAIN;category=android.intent.category.LAUNCHER;package=com.paybyphone;S.browser_fallback_url=" + encodeURIComponent(PLAY) + ";end"; }
  else if (isIOS) { e.preventDefault(); location.href = store.get("sc") ? "shortcuts://run-shortcut?name=PayByPhone" : APPSTORE; }
});
$("scBtn").addEventListener("click", () => { if (store.get("sc")) store.del("sc"); else store.set("sc", "1"); applyLang(); });
$("notif").addEventListener("click", enableNotif);
document.querySelectorAll(".flag").forEach(b => b.addEventListener("click", () => { lang = b.dataset.lang; store.set("lang", lang); applyLang(); }));
$("setup").open = !store.get("tok");
applyLang();
refreshView();
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - loadedAt > 60e3) refreshView(); });
