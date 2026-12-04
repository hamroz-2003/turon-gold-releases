// Kirish oynasi (2.0.x dagi tizim, egasi qarori bilan qaytarildi): Qurilma ID → @Turongold_bot → TGK- kalit → ism + Telegram.
// Kalit: bot "TURONGOLD1:<ID>" ni P-256 (ECDSA, SHA-256) bilan imzolaydi. Dastur faqat OCHIQ kalit bilan tekshiradi
// (maxfiy kalit faqat botda). Kalit faqat shu qurilmada ishlaydi. Ma'lumot localStorage'da ("turon-gold-gate") —
// 2.0.x da faollashtirilgan qurilmalar qayta kalit so'ramaydi. Kompyuter va telefonda bir xil.
const BOT = "Turongold_bot";
// Ochiq kalit (sir emas): faqat bot serveri imzolaydi (2026-12-03, egasi qarori). Maxfiy qismi faqat Supabase'da.
// Eski generator, eski «Kalit beruvchi» ilova va eski bot kalitlari endi qabul qilinmaydi — hamma yangi botdan kalit oladi.
const LICENSE = { pubs: ["MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAE9MvIdFFWT4qunvLiWw+NYjnALv3gPECfNZ/tLqDQ6kulhftT8RIGTQODCG0Hw7OPDYD9izUlL1VYV9yYKuiFyQ=="], prefix: "TGK-", message: "TURONGOLD1:" };
const KEY = "turon-gold-gate";
const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const store = patch => { const v = Object.assign(load(), patch); try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} return v; };
const B32 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const base32 = b => { let s = "", buf = 0, bits = 0; for (const x of b) { buf = (buf << 8) | x; bits += 8; while (bits >= 5) { s += B32[(buf >> (bits - 5)) & 31]; bits -= 5; } buf &= 0xff; } return s; };
// Qurilma ID: kompyuter/telefonning o'z identifikatoridan (main.js app:device, telefonda Device plugin).
// Dastur papkasi yoki xotirasi boshqa qurilmaga ko'chirilsa, ID o'zgaradi va kalit ishlamaydi.
async function deviceId() {
  let src = ""; try { src = String(await window.turon?.device?.() || ""); } catch {}
  if (/^[0-9a-f]{64}$/i.test(src)) { const id = (MOBILE() ? "TM" : "TG") + base32(Uint8Array.from(src.match(/../g), h => parseInt(h, 16))).slice(0, 14); if (load().device !== id) store({ device: id }); return id; }
  let id = load().device;   // qurilma identifikatori olinmasa (eski muhit) — saqlangan tasodifiy ID
  if (id && MOBILE() && id.startsWith("TG")) { id = "TM" + id.slice(2); store({ device: id }); }   // eski telefon versiyasidan qolgan
  if (!id) { const h = new Uint8Array(await crypto.subtle.digest("SHA-256", crypto.getRandomValues(new Uint8Array(32)))); id = (MOBILE() ? "TM" : "TG") + base32(h).slice(0, 14); store({ device: id }); }
  return id;
}
// Eski ID (2.1.5 gacha: Windows MachineGuid) — o'sha ID'ga berilgan kalitlar ham ishlayveradi
async function legacyId() {
  let src = ""; try { src = String(await window.turon?.deviceLegacy?.() || ""); } catch {}
  return /^[0-9a-f]{64}$/i.test(src) ? "TG" + base32(Uint8Array.from(src.match(/../g), h => parseInt(h, 16))).slice(0, 14) : "";
}
// Shu qurilmaning BARCHA apparatdan olingan ID variantlari: chip ID (hozir o'qilgan), saqlangan chip ID, zaxira (MachineGuid).
// Sekin kompyuterda chip so'rovi kechiksa ID vaqtincha zaxiraga o'tadi — kalit qaysi variantga berilgan bo'lsa ham qabul qilinadi.
// Faqat apparatdan olingan IDlar: localStorage'dagi ID qabul qilinmaydi (dastur papkasini boshqa kompyuterga ko'chirish ishlamasin).
const toId = (hex, p) => p + base32(Uint8Array.from(hex.match(/../g), h => parseInt(h, 16))).slice(0, 14);
async function candidates(primary) {
  const P = MOBILE() ? "TM" : "TG", out = [primary];
  try { const a = await window.turon?.deviceAll?.(); for (const h of [a?.hw, a?.saved, a?.machine]) if (/^[0-9a-f]{64}$/i.test(h || "")) out.push(toId(h, P)); } catch {}
  if (!MOBILE()) { const old = await legacyId(); if (old) out.push(old); }
  return [...new Set(out.filter(Boolean))];
}
async function verifyAny(key, ids) { for (const id of ids) if (id && await verify(key, id)) return id; return null; }
const shown = id => id.match(/.{1,4}/g).join("-");
const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
// Bot xabaridan kalitning o'zini ajratib olish ("Sizning kalitingiz: TGK-…" butunligicha qo'yilsa ham ishlaydi)
// (imzo 64 bayt = 86 ta base64url belgi; eski kalitlarda oxirida "==" bo'lishi mumkin)
export const keyOf = s => { const raw = String(s || ""), re = /TGK-?[A-Za-z0-9_\-+/]{86}(?:==)?/i; return (re.exec(raw) || re.exec(raw.replace(/\s+/g, "")) || [raw.trim().replace(/\s+/g, "")])[0]; };
// Qurilma ID qo'lda ko'chirilganda adashadigan belgilar: S↔5, Z↔2, G↔6 (ID alifbosida 0, 1, 8, 9 yo'q).
// Kalit admin xato yozgan ID uchun yasalgan bo'lsa ham shu qurilmada qabul qilinadi.
const SWAP = { S: "5", 5: "S", Z: "2", 2: "Z", G: "6", 6: "G" };
function variants(id) {
  const pos = [...id].map((c, i) => i >= 2 && SWAP[c] ? i : -1).filter(i => i >= 0).slice(0, 8), out = [];
  for (let m = 1; m < 1 << pos.length; m++) { const a = [...id]; pos.forEach((p, k) => { if (m >> k & 1) a[p] = SWAP[a[p]]; }); out.push(a.join("")); }
  return out;
}
let PUBS = null;
const pubs = async () => PUBS ||= await Promise.all(LICENSE.pubs.map(p => crypto.subtle.importKey("spki", b64(p), { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"])));
export async function verify(key, id) {
  try {
    let raw = keyOf(key).replace(/^TGK-?/i, "").replace(/-/g, "+").replace(/_/g, "/").replace(/=+$/, "");
    while (raw.length % 4) raw += "=";
    const sig = b64(raw); if (sig.length !== 64) return false;
    const keys = await pubs(), ok = async x => { for (const pub of keys) if (await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, pub, sig, new TextEncoder().encode(LICENSE.message + x))) return true; return false; };
    if (await ok(id)) return true;
    for (const v of variants(id)) if (await ok(v)) return true;
    return false;
  } catch { return false; }
}
export const gateInfo = () => { const r = load(); return { device: r.device || "", name: r.name || "", telegram: r.telegram || "", licensed: !!r.licence }; };

const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k.startsWith("on")) n.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === "class") n.className = v;
    else if (k in n && k !== "list") n[k] = v; else n.setAttribute(k, v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) n.append(c.nodeType ? c : document.createTextNode(String(c)));
  return n;
};
const svg = html => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
const steps = n => el("div", { class: "gate-steps", "aria-hidden": "true" }, [0, 1, 2].map(i => el("i", { class: i < n ? "on" : "" })));
const field = (label, input) => el("label", { class: "field" }, el("span", { class: "lbl" }, label), input);
// Telegram havolasi: telefonda Telegram ilovasining o'zi ochiladi (ilova ichidagi brauzer emas)
const openUrl = url => { try { (window.turon.shell.openApp || window.turon.shell.open)(url); } catch { window.open(url, "_blank"); } };
const MOBILE = () => window.turon?.platform === "mobile";
const copyText = async t => { try { await navigator.clipboard.writeText(t); return true; } catch { return false; } };

// Kalitsiz dastur ochilmaydi. Promise — dastur ochilganda (kalit va ism tayyor bo'lganda) bajariladi.
export function startGate() {
  return new Promise(async resolve => {
    const logo = document.querySelector(".side-logo img")?.getAttribute("src") || "";
    const id0 = await deviceId(), r0 = load(), H = await candidates(id0);
    const id = H.includes(r0.shownDevice) ? r0.shownDevice : id0;   // ekranda bir marta ko'rsatilgan ID keyingi ochilishda ham o'sha bo'lsin
    let active = id, licensed0 = false;
    if (r0.licence) { const m = await verifyAny(r0.licence, [r0.licDevice, id, ...H].filter(x => x && H.includes(x))); if (m) { licensed0 = true; active = m; } }
    // kalit O'CHIRILMAYDI: mos kelmasa ham saqlanadi (ID keyingi safar boshqacha o'qilsa — yana tekshiriladi)
    if (r0.licence && !licensed0) store({ oldLicence: true });
    if (licensed0 && r0.name && r0.telegram) { await guard(active); resolve(); return; }
    const gate = el("div", { class: "gate", id: "gate" }), box = el("div", { class: "gate-box", role: "region", "aria-live": "polite" });
    gate.append(box); document.body.append(gate); document.body.classList.add("gated");
    const back = to => { const b = el("button", { type: "button", class: "btn gate-back", "aria-label": "Orqaga", onClick: () => show(to) }); b.append(svg('<svg class="glyph" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7"/></svg>')); return b; };
    function show(page) {
      box.replaceChildren(...{ id: pageId, enter, profile, done }[page]().filter(x => x != null && x !== false));
      gate.scrollTop = 0;
      box.querySelector("input")?.focus({ preventScroll: true });
    }
    // 1) Qurilma ID va bot
    function pageId() {
      store({ shownDevice: id });
      const copy = el("button", { type: "button", class: "btn", onClick: async () => { copy.textContent = await copyText(shown(id)) ? "Nusxalandi ✓" : shown(id); } }, "ID'ni nusxalash");
      return [
        steps(1),
        el("div", { class: "gate-hero" }, logo && el("div", { class: "gate-logo" }, el("img", { src: logo, alt: "Turon Gold" })),
          el("h2", {}, "Kalit olish"), el("p", {}, load().oldLicence ? "Kalit tizimi yangilandi. Eski kalit endi ishlamaydi — yangi botdan bepul yangi kalit oling (1–2 daqiqa)." : "Dasturdan foydalanish uchun shu qurilmaga kalit oling.")),
        el("div", { class: "gate-id" }, el("small", {}, "Qurilma ID"), el("strong", {}, shown(id)), copy),
        el("ol", {}, [`@${BOT} ni oching va kontaktingizni ulashing.`, `«${MOBILE() ? "📱 Telefon" : "💻 Kompyuter"} uchun kalit» tugmasini bosib, shu Qurilma ID'ni yuboring.`, "Bot yuborgan kalitni keyingi oynaga qo'ying."]
          .map((t, i) => el("li", {}, el("b", {}, String(i + 1)), el("span", {}, t)))),
        el("button", { type: "button", class: "btn gold", onClick: async () => { await copyText(shown(id)); openUrl("https://t.me/" + BOT); setTimeout(() => show("enter"), 700); } }, `@${BOT} dan kalit olish`),
        MOBILE() && window.turon?.shareText && el("button", { type: "button", class: "btn", onClick: () => window.turon.shareText(`Turon Gold Qurilma ID: ${shown(id)}`) }, "ID'ni Telegram'ga ulashish"),
        el("button", { type: "button", class: "btn", onClick: () => show("enter") }, "Kalitim bor"),
        el("p", { class: "gate-small" }, "Tugma bosilganda ID o'zi nusxalanadi — botga qo'yib yuboring.")
      ];
    }
    // 2) Kalitni kiritish
    function enter() {
      const input = el("input", { type: "text", placeholder: LICENSE.prefix + "…", autocomplete: "off", spellcheck: false, "aria-label": "Kalit" });
      const row = el("div", { class: "gate-key" }, input,
        el("button", { type: "button", class: "btn", onClick: async () => { try { input.value = (await navigator.clipboard.readText()).trim(); sync(); } catch { input.focus(); } } }, "Qo'yish"));
      const err = el("div", { class: "gate-err", role: "alert", hidden: true });
      const go = el("button", { type: "button", class: "btn gold", disabled: true }, "Faollashtirish");
      const sync = () => { go.disabled = !input.value.trim(); err.hidden = true; row.classList.remove("bad"); };
      input.addEventListener("input", sync);
      input.addEventListener("keydown", e => { if (e.key === "Enter" && !go.disabled) go.click(); });
      go.addEventListener("click", async () => {
        go.disabled = true;
        const k = keyOf(input.value);
        const m = await verifyAny(k, [id, ...H]);
        if (m) { active = m; store({ licence: k, licDevice: m, oldLicence: false }); show("profile"); }
        else {
          const short = k.replace(/^TGK-?/i, "").length < 80;
          err.textContent = short ? "Kalit to'liq emas. Bot yuborgan kalitni boshidan oxirigacha nusxalang (TGK- dan keyin 86 ta belgi)."
            : "Bu kalit shu qurilmaga mos emas. Kalit boshqa Qurilma ID uchun yasalgan. «ID'ni nusxalash» tugmasi bilan aynan shu ID'ni botga yuboring (qo'lda yozmang).";
          err.hidden = false; row.classList.add("bad"); go.disabled = false;
        }
      });
      return [
        steps(2), back("id"),
        el("h2", {}, "Kalitni kiriting"),
        el("p", {}, "Bot yuborgan kalitni (TGK- bilan boshlanadi) shu yerga qo'ying."),
        field("Kalit", row), err,
        el("div", { class: "gate-line" }, el("span", {}, "Qurilma ID"), el("span", {}, shown(id))),
        go,
        el("p", { class: "gate-small" }, "Kalit yo'qmi? ", el("button", { type: "button", class: "gate-link", onClick: () => openUrl("https://t.me/" + BOT) }, `@${BOT} ga yozish`))
      ];
    }
    // 3) Ism va Telegram username
    function profile() {
      const r = load();
      const name = el("input", { type: "text", class: "input", placeholder: "Ismingiz", value: r.name || "", autocomplete: "name" });
      const tg = el("input", { type: "text", class: "input", placeholder: "@username", value: r.telegram || "", autocomplete: "off", spellcheck: false });
      const err = el("div", { class: "gate-err", role: "alert", hidden: true });
      const fail = (t, x) => { err.textContent = t; err.hidden = false; x?.focus(); };
      const save = () => {
        const n = name.value.trim(), u = tg.value.trim().replace(/^https?:\/\/t\.me\//i, "").replace(/^@/, "");
        if (n.length < 2) return fail("Ismingizni yozing.", name);
        if (!/^[A-Za-z0-9_]{4,32}$/.test(u)) return fail("Telegram username'ni to'g'ri yozing (masalan: @turon_user).", tg);
        store({ name: n, telegram: "@" + u, registered: true }); show("done");
      };
      tg.addEventListener("keydown", e => { if (e.key === "Enter") save(); });
      return [
        steps(3),
        el("h2", {}, "Ma'lumotlaringiz"),
        el("p", {}, "Kalit faollashdi. Endi ismingiz va Telegram username'ingizni yozing."),
        field("Ismingiz", name), field("Telegram username", tg), err,
        el("button", { type: "button", class: "btn gold", onClick: save }, "Davom etish")
      ];
    }
    function done() {
      const tick = el("div", { class: "gate-tick" }); tick.append(svg('<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'));
      return [
        tick,
        el("div", { class: "gate-hero" }, el("h2", {}, "Faollashtirildi!"), el("p", {}, `Xush kelibsiz, ${load().name}! Turon Gold shu qurilmada to'liq ochildi.`)),
        el("span", { class: "gate-pill" }, "Litsenziya · " + shown(id)),
        el("button", { type: "button", class: "btn gold", onClick: async () => { gate.remove(); document.body.classList.remove("gated"); await guard(active); resolve(); } }, "Boshlash")
      ];
    }
    show(licensed0 ? "profile" : "id");
  });
}

// ---------------- Bloklash (admin panel → «Foydalanuvchilar») ----------------
// Dastur ochilganda va har 30 daqiqada server bilan tekshiriladi: qurilma bloklangan bo'lsa — ishlash to'xtaydi (loyihalar saqlangan).
// Internet bo'lmasa ishlayveradi, lekin oxirgi muvaffaqiyatli tekshiruvdan 7 kun o'tsa — bir marta internetga ulanish so'raladi.
const GRACE = 7 * 86400e3, EVERY = 30 * 60e3;
let watchTimer = null, lockOpen = null;
async function ping(id) { const r = load(); try { return (await window.turon?.gatePing?.({ device: id, name: r.name || "", telegram: r.telegram || "" })) || null; } catch { return null; } }
async function check(id) {
    const res = await ping(id); if (res) { store({ lastOk: Date.now(), blocked: res.blocked ? { reason: res.reason || "" } : null }); if (!res.blocked && res.messages?.length) showWarnings(id, res.messages); } return res; }
async function guard(id) {
  const r = load(); if (!r.lastOk) store({ lastOk: Date.now() });
  const stale = Date.now() - (load().lastOk || 0) > GRACE;
  if (r.blocked || stale) { const res = await check(id); if (!res || res.blocked) await lockScreen(id, res ? (res.reason || "") : null); }
  else check(id).then(res => { if (res?.blocked) lockScreen(id, res.reason || ""); });
  clearInterval(watchTimer); watchTimer = setInterval(() => check(id).then(res => { if (res?.blocked) lockScreen(id, res.reason || ""); }), EVERY);
}
// reason: null — internet kerak (uzoq vaqt tekshirilmagan); satr — bloklangan (sababi bilan)
function lockScreen(id, reason) {
  if (lockOpen) return lockOpen;
  return lockOpen = new Promise(resolve => {
    const offline = reason === null, gate = el("div", { class: "gate", id: "gateLock" }), box = el("div", { class: "gate-box", role: "alertdialog", "aria-live": "assertive" });
    const msg = el("div", { class: "gate-err", role: "alert", hidden: true });
    const retry = el("button", { type: "button", class: "btn gold", onClick: async () => { retry.disabled = true; retry.textContent = "Tekshirilmoqda…"; const res = await check(id);
      if (res && !res.blocked) { gate.remove(); document.body.classList.remove("gated"); lockOpen = null; resolve(); return; }
      msg.textContent = !res ? "Server bilan bog'lanib bo'lmadi. Internetni tekshirib, qayta urinib ko'ring." : "Qurilma hali ham bloklangan."; msg.hidden = false; retry.disabled = false; retry.textContent = "Qayta tekshirish"; } }, "Qayta tekshirish");
    box.append(...[
      el("div", { class: "gate-hero" }, el("h2", {}, offline ? "Internetga ulaning" : "Dastur bloklangan"),
        el("p", {}, offline ? "Litsenziyani tekshirish uchun dastur bir marta internetga ulanishi kerak. Ulanib, «Qayta tekshirish» ni bosing." : "Bu qurilmada Turon Gold'dan foydalanish administrator tomonidan to'xtatilgan.")),
      !offline && reason ? el("div", { class: "gate-line" }, el("span", {}, "Sabab"), el("span", {}, reason)) : null,
      el("div", { class: "gate-line" }, el("span", {}, "Qurilma ID"), el("span", {}, shown(id))),
      msg, retry,
      el("button", { type: "button", class: "btn", onClick: () => openUrl("https://t.me/" + BOT) }, `@${BOT} ga yozish`),
      el("p", { class: "gate-small" }, "Loyihalaringiz saqlangan — blok olib tashlansa, davom ettirasiz.")
    ].filter(Boolean));
    gate.append(box); document.body.append(gate); document.body.classList.add("gated");
  });
}

// Admin ogohlantirishi (admin ilova → «Ogohlantirish yuborish»): ekranda ko'rsatiladi, «Tushundim» bosilgach o'qildi deb belgilanadi
let warnOpen = false;
function showWarnings(id, list) {
  const seen = new Set(load().seenMsgs || []), fresh = list.filter(m => !seen.has(m.id)); if (!fresh.length || warnOpen) return; warnOpen = true;
  const gate = el("div", { class: "gate", id: "gateWarn" }), box = el("div", { class: "gate-box", role: "alertdialog", "aria-live": "assertive" });
  box.append(el("div", { class: "gate-hero" }, el("h2", {}, "⚠️ Ogohlantirish"), el("p", {}, "Administratordan xabar:")),
    ...fresh.map(m => el("div", { class: "gate-line", style: "display:block;white-space:pre-wrap;text-align:left" }, m.text)),
    el("button", { type: "button", class: "btn gold", onClick: async () => { const ids = fresh.map(m => m.id); store({ seenMsgs: [...seen, ...ids].slice(-200) }); try { await window.turon?.gateAck?.({ device: id, ids }); } catch {} gate.remove(); warnOpen = false; } }, "Tushundim"));
  gate.append(box); document.body.append(gate);
}
