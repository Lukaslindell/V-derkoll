// Vad händer när vädertjänsterna strular.
const { chromium } = require("playwright"); const { M, rutter, rapport, BAS } = require("./hjalp.js");
function glest() { const h = M.huvud(); const nolla = o => { for (const k in o) if (k !== "time" && Array.isArray(o[k])) o[k] = o[k].map(() => null); }; nolla(h.daily); nolla(h.hourly); h.current = {}; return h; }
const FALL = [
  ["glesa data", "Snöskoter", { huvud: glest(), modeller: { daily: { time: [] } } }, "utan värden"],
  ["allt nere", "Båttur", { geo: "nere", huvud: "nere", modeller: "nere", smhi: "nere", hav: "nere", kvart: "nere", is: "nere", kp: "nere" }, "ingen kontakt"],
  ["SMHI svarar inte", "Båttur", { smhi: "fel" }, "Kunde inte läsa SMHI"],
  ["delar nere", "Fiske", { modeller: "fel", hav: "fel", kvart: "fel", is: "fel" }, "Uppdaterad"],
  ["isdata saknar fält", "Snöskoter", { is: { daily: { time: ["2026-01-01"] } } }, "Lössnö-index"],
  ["okänd plats", "Båttur", { geo: { results: [] } }, "Hittade ingen plats"],
];
(async () => {
  const b = await chromium.launch(); const problem = [];
  for (const [namn, akt, svar, vantat] of FALL) {
    const ctx = await b.newContext({ viewport: { width: 375, height: 900 }, serviceWorkers: "block" });
    await rutter(ctx, svar);
    const p = await ctx.newPage(); const fel = []; p.on("pageerror", e => fel.push(e.message));
    await p.addInitScript(a => { try { localStorage.setItem("vk-akt", JSON.stringify(a)); localStorage.setItem("vk-sedd-version", JSON.stringify("x")); } catch (e) {} }, akt);
    await p.goto(BAS);
    await p.waitForFunction(() => { const r = document.getElementById("resultat"); return r && !r.querySelector(".laddar") && (r.querySelector("#stampel:not(:has(.snurr))") || r.querySelector(".meddelande")); }, null, { timeout: 30000 }).catch(() => {});
    await p.waitForTimeout(2500); // appen försöker en gång till innan den visar fel
    const t = (await p.locator("#resultat").innerText()).replace(/\s+/g, " ");
    if (/NaN|undefined|\[object/.test(t)) problem.push(`${namn}: NaN/undefined i texten`);
    if (!t.includes(vantat)) problem.push(`${namn}: väntade "${vantat}", fick "${t.slice(0, 120)}"`);
    if (fel.length) problem.push(`${namn}: JS-fel ${fel.join(" | ")}`);
    await ctx.close();
  }
  await b.close(); rapport("felfall", problem);
})().catch(e => { console.log("FEL: testet kraschade: " + e.message); process.exitCode = 1; });
