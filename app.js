"use strict";
// Page de statut : lit status.json dans le dépôt privé avec le jeton de l'utilisateur. Aucune donnée n'est publiée ici.
const OWNER = "Xu-cn", REPO = "parking-robot";
const VAPID_PUBLIC = "BMGGPCydNdgsk9SitiX1T7BW47wN2ohlYpDV6vwjb1o_yzGpBNYcVF4efmP7YE9XTTtWwqtqNdcQ39lByUxtWnI";
const $ = id => document.getElementById(id);
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} }, del: k => { try { localStorage.removeItem(k); } catch {} } };
let status = null, loadedAt = 0;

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
const fmtParis = (d, o) => new Intl.DateTimeFormat("zh-CN", { timeZone: "Europe/Paris", hour12: false, ...o }).format(d);
const fmtFull = d => fmtParis(d, { month: "numeric", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit", second: "2-digit" });
const fmtLocal = d => new Intl.DateTimeFormat("zh-CN", { hour12: false, month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" }).format(d);
const sameZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone === "Europe/Paris";
function parisParts(ms) {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone: "Europe/Paris", weekday: "short", hour: "numeric", hour12: false }).formatToParts(ms).map(x => [x.type, x.value]));
  return { dow: { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 }[p.weekday], h: +p.hour % 24 };
}
// Quand une voiture doit avoir un ticket : lun-sam 9h-20h (heures payantes) + soirée 17h-23h du lundi au vendredi (demande de l'utilisateur).
function ticketExpected(ms) { const { dow, h } = parisParts(ms); return (dow <= 6 && h >= 9 && h < 20) || (dow <= 5 && h >= 17 && h < 23); }
const dur = ms => { const s = Math.max(0, Math.floor(ms / 1000)), h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60; return (h ? h + "小时 " : "") + (h || m ? m + "分 " : "") + x + "秒"; };
const ago = ms => ms < 90e3 ? "刚刚" : ms < 3600e3 ? Math.round(ms / 60e3) + " 分钟前" : (ms / 3600e3).toFixed(1) + " 小时前";

// ---------- affichage ----------
function setHero(cls, pill, big, line) {
  $("hero").className = "hero state-" + cls; $("pill").textContent = pill; $("headline").textContent = big; $("detail").textContent = line;
  document.body.classList.toggle("alert", cls === "bad");
}
function render() {
  if (!status) { return; }
  const now = Date.now(), p = (status.plates || [])[0] || {};
  const exp = p.expireTime ? new Date(p.expireTime).getTime() : 0, chk = status.checkedAt ? new Date(status.checkedAt).getTime() : 0;
  $("sub").textContent = (p.plate ? p.plate + " · " : "") + "巴黎 Handi 免费停车票 · 自动续期";
  $("exp").textContent = exp ? fmtFull(exp) : "无票";
  $("expLocal").textContent = exp && !sameZone() ? "你的时区：" + fmtLocal(exp) : "";
  $("left").textContent = exp > now ? dur(exp - now) : "—";
  $("checked").textContent = chk ? fmtParis(chk, { hour: "2-digit", minute: "2-digit" }) : "—";
  $("checkedAgo").textContent = chk ? ago(now - chk) : "";
  const valid = exp > now, expected = ticketExpected(now), stale = chk && now - chk > 3 * 3600e3;
  const skew = status.updatedAt && new Date(status.updatedAt).getTime() > now + 120e3;
  if (status.state === "error") setHero("bad", "机器人出错", "机器人上次运行失败", (status.error || "").split("\n")[0] + " ；请打开 PayByPhone 检查是否有停车票。");
  else if (!valid && expected) setHero("bad", "没有有效停车票", "现在没有停车票", "这个时段需要有票。请立刻打开 PayByPhone 手动取一张（Handi - toutes zones）。");
  else if (!valid) setHero("info", "免费时段", "当前无票，不需要", "周日、20:00 后或周六晚属于免费时段。下一张票会在下一个收费日早上自动取。");
  else if (status.state === "waiting" && status.renewAt) setHero("info", "等待续期", "票有效，机器人在等待续期", "将在 " + fmtParis(new Date(status.renewAt), { hour: "2-digit", minute: "2-digit", second: "2-digit" }) + "（巴黎）续一张。");
  else if (stale) setHero("warn", "数据较旧", "票到期前有效，但数据已 " + ago(now - chk), "点「立即检查」让机器人重新确认。");
  else setHero("ok", "已覆盖", "停车票有效", "到期后机器人会在 20 秒内续票。");
  $("detail").textContent += skew ? "（注意：你手机的时钟可能比实际快，请设为自动。）" : "";
  renderHistory();
}
function renderHistory() {
  const ul = $("history"), h = (status.history || []).slice().reverse().slice(0, 12);
  ul.replaceChildren();
  if (!h.length) { const li = document.createElement("li"); li.className = "empty"; li.textContent = "暂无记录"; ul.append(li); return; }
  for (const e of h) {
    const li = document.createElement("li"), l = document.createElement("span"), t = document.createElement("span");
    const err = e.result === "error", ren = /renewed/.test(e.result || "");
    l.textContent = err ? "失败：" + (e.error || "").split("\n")[0].slice(0, 70) : ren ? "已续票" : "检查正常";
    l.className = err ? "badtxt" : ren ? "good" : "";
    t.className = "t"; t.textContent = fmtParis(new Date(e.t), { month: "numeric", day: "numeric", hour: "2-digit", minute: "2-digit" });
    li.append(l, t); ul.append(li);
  }
}
setInterval(() => status && render(), 1000);

async function refreshView() {
  try {
    status = await loadStatus();
    if (!status) setHero("warn", "无数据", "还没有状态数据", "点「立即检查」让机器人读取一次。"); else render();
  } catch (e) { showErr(e); }
}
function showErr(e) {
  const m = e.message === "NO_TOKEN" ? "请先在页面底部填写令牌。" : e.message === "BAD_TOKEN" ? "令牌无效或已过期，请重新生成。" : "读取失败：" + e.message;
  setHero("warn", "无法读取", "读取数据失败", m);
}

// ---------- 立即检查 ----------
async function latestRunId() {
  const r = await gh(`/repos/${OWNER}/${REPO}/actions/workflows/parking.yml/runs?event=workflow_dispatch&per_page=5`);
  return ((await r.json()).workflow_runs || []).reduce((m, x) => Math.max(m, x.id), 0);
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function doRefresh() {
  const b = $("refresh"), msg = $("refreshMsg"); b.disabled = true;
  try {
    const before = await latestRunId();
    const d = await dispatch("parking.yml", { mode: "status" });
    if (!d.ok) throw new Error("无法启动检查（HTTP " + d.status + "）");
    msg.textContent = "已发出，正在启动…（约 1 分钟）";
    let run = null;
    for (let i = 0; i < 24 && !run; i++) { await sleep(5000); const r = await (await gh(`/repos/${OWNER}/${REPO}/actions/workflows/parking.yml/runs?event=workflow_dispatch&per_page=5`)).json(); run = (r.workflow_runs || []).find(x => x.id > before) || null; }
    if (!run) throw new Error("没有找到这次检查，请稍后再试");
    const t0 = Date.now();
    while (Date.now() - t0 < 8 * 60e3) {
      run = await (await gh(`/repos/${OWNER}/${REPO}/actions/runs/${run.id}`)).json();
      if (run.status === "completed") break;
      msg.textContent = run.status === "queued" ? "排队中（机器人可能正在等待续期，稍等）…" : "正在登录 PayByPhone 读取…";
      await sleep(5000);
    }
    if (run.status !== "completed") throw new Error("超过 8 分钟仍未完成，请稍后再点");
    await refreshView();
    msg.textContent = run.conclusion === "success" ? "已确认，数据更新于 " + fmtParis(new Date(), { hour: "2-digit", minute: "2-digit", second: "2-digit" }) + "（巴黎）" : "检查失败（" + run.conclusion + "），请打开 PayByPhone 手动确认。";
  } catch (e) { msg.textContent = e.message === "BAD_TOKEN" || e.message === "NO_TOKEN" ? "请先填写有效令牌。" : e.message; }
  b.disabled = false;
}

// ---------- 通知 ----------
const b64 = s => Uint8Array.from(atob((s + "=".repeat((4 - s.length % 4) % 4)).replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0));
async function enableNotif() {
  const msg = $("notifMsg"), b = $("notif"); b.disabled = true;
  try {
    const ios = /iPhone|iPad/.test(navigator.userAgent);
    if (ios && !navigator.standalone) throw new Error("iPhone 需要先点 Safari 的「分享」→「添加到主屏幕」，再从主屏幕图标打开本页，然后再点这里。");
    if (!("serviceWorker" in navigator) || !("PushManager" in window)) throw new Error("这个浏览器不支持推送通知。");
    const reg = await navigator.serviceWorker.register("sw.js");
    if ((await Notification.requestPermission()) !== "granted") throw new Error("通知权限被拒绝，请在系统设置里允许。");
    const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(VAPID_PUBLIC) });
    const d = await dispatch("subscribe.yml", { sub: JSON.stringify(sub), test: "true" });
    if (!d.ok) throw new Error("注册失败（HTTP " + d.status + "）");
    store.set("notif", "1");
    msg.textContent = "已提交，约 1 分钟内会收到一条测试通知。收到了才算开启成功。";
  } catch (e) { msg.textContent = e.message === "NO_TOKEN" ? "请先填写令牌。" : e.message; }
  b.disabled = false;
}

// ---------- 令牌 ----------
$("tokenForm").addEventListener("submit", e => { e.preventDefault(); const v = $("token").value.trim(); if (!v) return; store.set("tok", v); $("token").value = ""; $("tokenMsg").textContent = "已保存在本设备。"; refreshView(); });
$("clearToken").addEventListener("click", () => { store.del("tok"); $("tokenMsg").textContent = "已删除。"; status = null; setHero("unknown", "未登录", "令牌已删除", "需要重新填写令牌才能读取数据。"); });
$("refresh").addEventListener("click", doRefresh);
$("notif").addEventListener("click", enableNotif);
if (store.get("notif")) $("notif").textContent = "重新注册通知 / 发送测试";
refreshView();
document.addEventListener("visibilitychange", () => { if (!document.hidden && Date.now() - loadedAt > 60e3) refreshView(); });
