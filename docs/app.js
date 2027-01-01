// PakkaList app. No AI here: it only shows, edits and counts.
const SERVER = "https://ebtlkpawbtqqlcnsgjiq.supabase.co/functions/v1/api";
const $ = (s, r = document) => r.querySelector(s), app = $("#app");
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const store = { get: (k) => { try { return localStorage.getItem(k) || ""; } catch { return ""; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
let timer, toastTimer, dirty = false;
function toast(m, bad) { const t = $("#toast"); t.textContent = m; t.className = "on" + (bad ? " err" : ""); clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.className = ""), 3500); }
async function api(action, data = {}) {
  let r; try { r = await fetch(SERVER, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, ...data }) }); } catch { throw new Error("No internet. Check your connection and try again."); }
  const b = await r.json().catch(() => ({ error: "The server did not answer properly. Try again." }));
  if (!r.ok) throw new Error(b.error || "Something went wrong."); return b;
}
const busy = async (btn, fn) => { btn.disabled = true; try { await fn(); } catch (e) { toast(e.message, 1); } finally { btn.disabled = false; } };
const time = (t) => { if (!t) return ""; const [h, m] = t.split(":"); return `${h % 12 || 12}:${m} ${h < 12 ? "am" : "pm"}`; };
const STATE = { done: "Done", late: "Late", problem: "Done, with a problem", going: "In progress", waiting: "Not started" };
const base = location.origin + location.pathname;
const copy = async (v) => { try { await navigator.clipboard.writeText(v); toast("Copied"); } catch { toast("Select the link and copy it", 1); } };
const linkBox = (v, label) => `<div class="link"><input readonly aria-label="${label}" value="${esc(v)}"><button class="btn" data-copy="${esc(v)}">Copy</button></div>`;
document.addEventListener("click", (e) => { const b = e.target.closest("[data-copy]"); if (b) copy(b.dataset.copy); });
const top_ = (name, extra = "") => `<header class="top"><div class="in"><a class="logo" href="#/">Pakka<b>List</b></a><span class="who">${esc(name)}</span>${extra}</div></header>`;
const fail = (e) => { app.innerHTML = `${top_("")}<div class="wrap"><div class="card"><h2>This page could not open</h2><p class="soft">${esc(e.message)}</p><p style="margin-top:14px"><a class="btn" href="#/">Go to the start</a></p></div></div>`; };

function home() {
  const mine = store.get("pakka_key");
  app.innerHTML = `<header class="hero"><div class="in"><div><p class="logo" style="margin:0 0 22px">Pakka<b>List</b></p>
  <h1>The work gets done, even when you aren't there</h1><p>Tell Claude how a job is done. PakkaList gives your staff the checklist every day, and shows you what got missed at each outlet.</p>
  <div class="row"><a class="btn sun" href="#/w/demo">Open the demo café</a><button class="btn" id="new">Start with my business</button>${mine ? `<a class="btn" href="#/w/${esc(mine)}">My business</a>` : ""}</div></div>
  <div class="slip"><h3>Opening the café</h3><span class="soft small">Koramangala, due 9:00 am</span><ul><li><i>✓</i>Switch on the coffee machine</li><li class="miss"><i>!</i>Check the fridge is at 5°C or below</li><li><i>✓</i>Wipe all tables</li><li><i>✓</i>Count the cash float</li></ul></div></div></header>
  <div class="wrap"><section id="start" hidden><div class="card"><h2>Start with your business</h2><p class="soft">You get a private link. Keep it safe: anyone with it can manage your checklists.</p>
  <form id="f" style="display:grid;gap:12px;margin-top:14px;max-width:480px"><label><span>Business name</span><input name="name" required maxlength="60" autocomplete="organization"></label><label><span>Outlets, separated by commas</span><input name="outlets" placeholder="Indiranagar, Koramangala"></label><button class="btn go">Create my business</button></form></div></section>
  <section><h2>How it works</h2><div class="three"><div class="card"><h3>Claude writes it</h3><p class="soft">Speak, type or send a photo of your rules. Claude turns them into simple steps.</p></div><div class="card"><h3>You approve it</h3><p class="soft">Change any step, then publish. Staff never see a draft.</p></div><div class="card"><h3>Staff finish it</h3><p class="soft">They tick it off on their phones. You see what is late or going wrong.</p></div></div></section>
  <section><h2>Why not just Claude?</h2><p class="soft" style="max-width:62ch;margin-top:8px">Claude can write a checklist, but it can't be in your kitchen at 9:00 am. PakkaList is there every day, keeps the record, and tells Claude what really happened, so the next version is better.</p></section></div>`;
  $("#new").onclick = () => { $("#start").hidden = false; $("#start").scrollIntoView({ behavior: "smooth" }); $("#f input").focus(); };
  $("#f").onsubmit = (e) => { e.preventDefault(); const d = new FormData(e.target); busy($("#f button"), async () => { const w = await api("create_workspace", { name: d.get("name"), outlets: String(d.get("outlets")).split(",") }); store.set("pakka_key", w.key); location.hash = `#/w/${w.key}`; }); };
}

async function owner(key, quiet) {
  const o = await api("owner", { key });
  if (quiet && !location.hash.startsWith(`#/w/${key}`)) return;
  const w = o.workspace, drafts = o.lists.filter((c) => c.status === "draft"), sug = o.lists.filter((c) => c.suggestion);
  const trouble = o.report.flatMap((c) => c.steps.map((s) => ({ ...s, list: c.title, lid: c.id, n: s.missed + s.problem }))).filter((s) => s.n).sort((a, b) => b.n - a.n || b.critical - a.critical).slice(0, 5);
  const mcp = `${SERVER}/mcp/${key}`;
  const sig = JSON.stringify(o.lists) + JSON.stringify(o.report) + o.now.slice(0, 2);
  if (quiet && sig === owner.sig) return; owner.sig = sig;
  app.innerHTML = `${top_(w.name, `<a class="btn sun" href="#/w/${esc(key)}/new">New checklist</a>`)}<div class="wrap">
  ${w.demo ? `<div class="card notice row"><span class="grow">This is a shared demo with sample data. Change anything you like.</span><button class="btn quiet" id="reset">Reset the demo</button></div>` : ""}
  ${drafts.length || sug.length ? `<section><h2>Waiting for you</h2>${[...drafts.map((c) => [c, c.made_by === "claude" ? "New from Claude. Check it, then publish." : "Draft, not published yet", "Review"]), ...sug.map((c) => [c, `Claude suggests a change: ${c.suggestion.reason}`, "Compare"])].map(([c, t, b]) => `<div class="card row"><div class="grow"><h3>${esc(c.title)}</h3><p class="soft">${esc(t)}</p></div><a class="btn go" href="#/w/${esc(key)}/${c.id}">${b}</a></div>`).join("")}</section>` : ""}
  <section><h2>Today</h2>${o.report.length ? `<div class="card scroll"><table><thead><tr><th>Checklist</th>${w.outlets.map((x) => `<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${o.report.map((c) => `<tr><td><a href="#/w/${esc(key)}/${c.id}"><b>${esc(c.title)}</b></a><br><span class="soft small">${c.due_time ? "By " + time(c.due_time) : "Any time"}</span></td>${c.outlets.map((x) => { const t = x.days.at(-1); return `<td><span class="tag ${t.state}">${STATE[t.state]}</span> <span class="soft small">${t.done + t.problems} of ${t.total}</span><div class="week" role="img" aria-label="Last ${x.days.length} days: ${x.days.filter((d) => d.state === "done").length} done">${x.days.map((d) => `<i class="${d.state}" title="${d.day}: ${STATE[d.state]}"></i>`).join("")}</div></td>`; }).join("")}</tr>`).join("")}</tbody></table></div><p class="soft small" style="margin-top:8px">Small squares show the last 7 days: green is done, yellow had a problem, red was not finished.</p>` : `<div class="card"><p>No live checklists yet. Ask Claude to make one, or press New checklist.</p></div>`}</section>
  ${trouble.length ? `<section><h2>What keeps going wrong</h2><div class="card">${trouble.map((s, i) => `<div style="${i ? "border-top:1px solid var(--line);margin-top:12px;padding-top:12px" : ""}"><b>${esc(s.text)}</b> ${s.critical ? '<span class="tag late">Critical</span>' : ""}<p class="soft">${esc(s.list)}. ${[s.missed && `Missed ${s.missed} ${s.missed > 1 ? "times" : "time"}`, s.problem && `${s.problem} ${s.problem > 1 ? "problems" : "problem"} reported`].filter(Boolean).join(", ")} this week (${Object.entries(s.where).map(([k, v]) => `${esc(k)} ${v}`).join(", ")}).</p>${s.notes.slice(-2).map((n) => `<p class="small">“${esc(n.note)}” from ${esc(n.who)}, ${esc(n.outlet)}</p>`).join("")}</div>`).join("")}</div><p class="soft small" style="margin-top:8px">Ask Claude: “What keeps going wrong this week, and how should we fix the checklist?”</p></section>` : ""}
  <section id="connect"><h2>Connect Claude</h2><div class="card"><p>In Claude, open <b>Settings</b>, then <b>Connectors</b>, then <b>Add custom connector</b>. Name it PakkaList and paste this link:</p><div style="margin:12px 0">${linkBox(mcp, "Claude connection link")}</div><p class="soft">Then type: “Make a checklist for receiving vegetables from the supplier. Check the weight, throw out anything rotten, keep the bill, and put it in the fridge within 15 minutes. Due by 8 am.”</p>${w.demo ? "" : `<p class="soft small" style="margin-top:10px">This link is private. Anyone who has it can add checklists to your business.</p>`}</div></section></div>`;
  if (w.demo) $("#reset").onclick = (e) => busy(e.target, async () => { await api("reset_demo"); toast("The demo is fresh again"); await owner(key); });
}

async function editor(key, id) {
  const o = await api("owner", { key }), isNew = id === "new";
  const c = isNew ? { title: "", role: "", due_time: "", status: "draft", steps: [{ text: "", tip: "", critical: false }] } : o.lists.find((x) => x.id === id);
  if (!c) throw new Error("This checklist was deleted or moved.");
  let steps = structuredClone(c.steps); dirty = false;
  const s = c.suggestion, old = new Map(c.steps.map((x) => [x.id, x]));
  app.innerHTML = `${top_(o.workspace.name, `<a class="btn" href="#/w/${esc(key)}">Back</a>`)}<div class="wrap">
  ${s ? `<div class="card" style="border:2px solid var(--amber)"><h2>Claude suggests a change</h2><p>${esc(s.reason)}</p><div class="diff"><div><h3>Now</h3><ol>${c.steps.map((x) => { const n = s.steps.find((y) => y.id === x.id); return `<li><span class="${n ? "" : "cut"}">${esc(x.text)}</span></li>`; }).join("")}</ol></div><div><h3>Suggested</h3><ol>${s.steps.map((x) => { const p = old.get(x.id); return `<li><span class="${p && p.text === x.text ? "" : "add"}">${esc(x.text)}</span>${x.tip && (!p || p.tip !== x.tip) ? `<br><small class="add">${esc(x.tip)}</small>` : ""}</li>`; }).join("")}</ol></div></div><div class="row"><button class="btn go" id="yes">Accept the change</button><button class="btn" id="no">Keep it as it is</button></div></div>` : ""}
  ${c.status === "live" ? `<div class="card"><h2>Staff link</h2><p class="soft">Send this on WhatsApp, or print it near the counter.</p><div style="margin-top:10px">${linkBox(`${base}#/s/${c.code}`, "Staff link")}</div><p style="margin-top:10px"><a href="#/s/${esc(c.code)}">Open it as staff</a></p></div>` : ""}
  <form class="card" id="f"><div class="row" style="margin-bottom:14px"><h2 class="grow">${isNew ? "New checklist" : "Edit the checklist"}</h2><span class="tag ${c.status === "live" ? "done" : "draft"}">${c.status === "live" ? "Live" : "Draft"}</span></div>
  <div class="fields"><label><span>Title</span><input id="t" maxlength="90" value="${esc(c.title)}" required></label><label><span>Who does it</span><input id="r" maxlength="60" value="${esc(c.role)}"></label><label><span>Finish by</span><input id="d" type="time" value="${esc(c.due_time)}"></label></div>
  <div id="steps" style="margin-top:16px"></div><button type="button" class="btn quiet" id="add">Add a step</button>
  <div class="row" style="margin-top:20px;border-top:1px solid var(--line);padding-top:16px"><button class="btn ${c.status === "live" ? "go" : ""}" id="save">Save</button>${c.status === "live" ? "" : `<button type="button" class="btn go" id="pub">Publish to staff</button>`}${c.status === "live" ? `<button type="button" class="btn quiet" id="un">Stop using it</button>` : ""}${isNew ? "" : `<button type="button" class="btn bad" id="del" style="margin-left:auto">Delete</button>`}</div></form></div>`;
  const draw = () => { $("#steps").innerHTML = steps.map((x, i) => `<div class="step" data-i="${i}"><span class="n">${i + 1}</span><div><input data-k="text" aria-label="Step ${i + 1}" maxlength="200" placeholder="What to do" value="${esc(x.text)}"><input class="tip" data-k="tip" aria-label="Tip for step ${i + 1}" maxlength="300" placeholder="Tip (optional)" value="${esc(x.tip)}"><label class="crit"><input type="checkbox" data-k="critical" ${x.critical ? "checked" : ""}>Critical: skipping it risks safety, hygiene or money</label></div><div class="moves"><button type="button" class="ic" data-m="-1" aria-label="Move step ${i + 1} up" ${i ? "" : "disabled"}>↑</button> <button type="button" class="ic" data-m="1" aria-label="Move step ${i + 1} down" ${i < steps.length - 1 ? "" : "disabled"}>↓</button> <button type="button" class="ic" data-m="x" aria-label="Remove step ${i + 1}" ${steps.length > 1 ? "" : "disabled"}>✕</button></div></div>`).join(""); };
  draw();
  $("#f").oninput = (e) => { dirty = true; const i = e.target.closest(".step")?.dataset.i, k = e.target.dataset.k; if (k) steps[i][k] = k === "critical" ? e.target.checked : e.target.value; };
  $("#steps").onclick = (e) => { const b = e.target.closest("[data-m]"); if (!b) return; const i = +b.closest(".step").dataset.i; dirty = true; if (b.dataset.m === "x") steps.splice(i, 1); else { const j = i + +b.dataset.m; [steps[i], steps[j]] = [steps[j], steps[i]]; } draw(); };
  $("#add").onclick = () => { steps.push({ text: "", tip: "", critical: false }); dirty = true; draw(); [...document.querySelectorAll('[data-k="text"]')].at(-1).focus(); };
  const save = async () => { const r = await api("save", { key, id: isNew ? undefined : c.id, title: $("#t").value, role: $("#r").value, due_time: $("#d").value, steps: steps.filter((x) => x.text.trim() || x.tip.trim()) }); dirty = false; return r; };
  const go = (x) => { const h = `#/w/${key}/${x}`; if (location.hash === h) route(); else location.hash = h; };
  $("#f").onsubmit = (e) => { e.preventDefault(); busy($("#save"), async () => { const r = await save(); toast("Saved"); go(r.id); }); };
  if ($("#pub")) $("#pub").onclick = (e) => busy(e.target, async () => { const r = await save(); await api("set_status", { key, id: r.id, status: "live" }); toast("Published. Staff can use it now."); go(r.id); });
  if ($("#un")) $("#un").onclick = (e) => busy(e.target, async () => { await api("set_status", { key, id: c.id, status: "draft" }); toast("Staff can no longer open it"); go(c.id); });
  if ($("#del")) $("#del").onclick = (e) => { if (confirm("Delete this checklist and its records? This cannot be undone.")) busy(e.target, async () => { await api("remove", { key, id: c.id }); dirty = false; toast("Deleted"); location.hash = `#/w/${key}`; }); };
  if (s) for (const [q, a] of [["#yes", true], ["#no", false]]) $(q).onclick = (e) => busy(e.target, async () => { await api("suggestion", { key, id: c.id, accept: a }); toast(a ? "Changed. Staff see the new steps now." : "Kept as it is"); go(c.id); });
}

async function staff(code) {
  let who = store.get("pakka_name"), outlet = store.get("pakka_outlet"), c = await api("staff", { code });
  if (!c.outlets.includes(outlet)) outlet = c.outlets.length === 1 ? c.outlets[0] : "";
  const ask = () => { app.innerHTML = `${top_(c.business)}<main class="phone"><h1>${esc(c.title)}</h1><p class="soft">${[c.role, c.due_time && "finish by " + time(c.due_time)].filter(Boolean).map(esc).join(", ")}</p><form class="card" id="f" style="display:grid;gap:14px"><label><span>Your name</span><input id="n" required maxlength="40" autocomplete="given-name" value="${esc(who)}"></label><label><span>Your outlet</span><select id="o" required><option value="">Choose one</option>${c.outlets.map((x) => `<option ${x === outlet ? "selected" : ""}>${esc(x)}</option>`).join("")}</select></label><button class="btn go">Start</button></form></main>`;
    $("#f").onsubmit = (e) => { e.preventDefault(); who = $("#n").value.trim(); outlet = $("#o").value; if (!who) return; store.set("pakka_name", who); store.set("pakka_outlet", outlet); busy($("#f button"), load); }; };
  let ticks = {}, open = null;
  const load = async () => { c = await api("staff", { code, outlet }); ticks = c.run?.ticks || {}; draw(); };
  const send = async (step, status, note = "") => { const before = ticks[step]; if (status === "clear") delete ticks[step]; else ticks[step] = { status, who, note, at: "" }; open = null; draw();
    try { const r = await api("tick", { code, outlet, who, step, status, note }); ticks = r.ticks; draw(); } catch (e) { if (before) ticks[step] = before; else delete ticks[step]; draw(); toast(e.message, 1); } };
  const draw = () => { const n = c.steps.filter((s) => ticks[s.id]).length, all = n === c.steps.length, bad = c.steps.filter((s) => ticks[s.id]?.status === "problem").length;
    app.innerHTML = `${top_(c.business)}<main class="phone"><h1>${esc(c.title)}</h1><p class="soft">${esc(outlet)}${c.due_time ? ", finish by " + time(c.due_time) : ""}. You are ${esc(who)}. <button class="txt" id="chg" style="padding:0;min-height:0">Change</button></p>
    <div class="bar"><i style="width:${(n / c.steps.length) * 100}%"></i></div><p class="soft small">${n} of ${c.steps.length} finished</p>
    ${all ? `<div class="fin"><h2>All finished. Thank you, ${esc(who)}!</h2><p>${bad ? "Your manager can see the problem you reported." : "Your manager can see it is done."}</p></div>` : ""}
    ${c.steps.map((s) => { const t = ticks[s.id]; return `<div class="tick ${t ? "is-" + t.status : ""}"><button data-s="${s.id}" aria-pressed="${!!t}"><span class="box" aria-hidden="true">${t ? (t.status === "done" ? "✓" : "!") : ""}</span><span><b>${esc(s.text)}</b>${s.critical ? '<span class="tag late">Critical</span>' : ""}${s.tip ? `<small>${esc(s.tip)}</small>` : ""}${t ? `<small>${t.status === "problem" ? `Problem: ${esc(t.note)}. ` : ""}${esc(t.who)}${t.at ? ", " + time(t.at) : ""}</small>` : ""}</span></button>${!t ? `<div class="more">${open === s.id ? `<form data-p="${s.id}"><label><span>What went wrong?</span><input maxlength="200" required></label><div class="row" style="margin-top:8px"><button class="btn go">Send</button><button type="button" class="btn quiet" data-x>Cancel</button></div></form>` : `<button class="txt" data-open="${s.id}">Can't do this? Report a problem</button>`}</div>` : ""}</div>`; }).join("")}</main>`;
    $("#chg").onclick = ask; if (open) $(`[data-p] input`).focus(); };
  app.onclick = (e) => { const b = e.target.closest("[data-s],[data-open],[data-x]"); if (!b || !location.hash.startsWith("#/s/")) return; if (b.dataset.s) send(b.dataset.s, ticks[b.dataset.s] ? "clear" : "done"); else { open = b.dataset.open || null; draw(); } };
  app.onsubmit = (e) => { const p = e.target.dataset.p; if (!p) return; e.preventDefault(); const v = $("input", e.target).value.trim(); if (v) send(p, "problem", v); };
  who && outlet ? await load() : ask();
}

let current = "";
async function route() {
  if (dirty && !confirm("Leave without saving your changes?")) { history.replaceState(null, "", current); return; }
  dirty = false; clearInterval(timer); app.onclick = app.onsubmit = null; owner.sig = ""; current = location.hash; scrollTo(0, 0);
  const [, p, a, b] = location.hash.split("/");
  try {
    if (p === "w" && a && b) await editor(a, b);
    else if (p === "w" && a) { await owner(a); timer = setInterval(() => { if (!document.hidden) owner(a, 1).catch(() => {}); }, 5000); }
    else if (p === "s" && a) await staff(a);
    else home();
  } catch (e) { fail(e); }
}
addEventListener("hashchange", route); addEventListener("beforeunload", (e) => { if (dirty) e.preventDefault(); }); route();
