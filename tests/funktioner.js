// Kartfliken, jämförelsen, turloggen, snökartan, delningen och offline.
const { chromium } = require("playwright"); const { rutter, rapport, BAS } = require("./hjalp.js");
(async () => {
  const b = await chromium.launch(); const problem = []; const krav = (ok, text) => { if (!ok) problem.push(text); };
  const ctx = await b.newContext({ viewport: { width: 390, height: 1600 }, permissions: ["clipboard-read", "clipboard-write"], serviceWorkers: "block" });
  await rutter(ctx);
  const p = await ctx.newPage(); const fel = []; p.on("pageerror", e => fel.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem("vk-akt", JSON.stringify("Snöskoter")); localStorage.setItem("vk-sedd-version", JSON.stringify("x")); } catch (e) {} });
  await p.goto(BAS); await p.waitForSelector("#stampel:not(:has(.snurr))", { timeout: 30000 });
  krav(await p.locator(".kort:has(.faktorer)").count() === 1, "lössnö-indexet saknas");
  krav(await p.locator("#jamfor-kort").count() === 1, "jämför två dagar saknas");
  await p.click("[data-sno-karta]"); await p.waitForSelector("#sno-karta.leaflet-container", { timeout: 15000 }).catch(() => problem.push("snökartan laddades inte"));
  await p.click("[data-dela]"); const delat = await p.evaluate(() => navigator.clipboard.readText()).catch(() => "");
  krav(delat.startsWith("Väderkoll:"), "dela prognosen kopierade ingen text");
  // Turlogg
  await p.click("[data-logga-tur]"); await p.click('[data-tur-skala="betygDin"][data-v="7"]'); await p.click("[data-tur-spara]");
  krav(await p.locator(".tur").count() === 1, "turen sparades inte");
  // Karta
  await p.click("#flik-karta"); await p.waitForSelector("#mk-karta.leaflet-container", { timeout: 15000 });
  const box = await p.locator("#mk-karta").boundingBox();
  await p.click('[data-mk-lage="punkt"]'); await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await p.fill("#mk-namn", "Testpunkt"); await p.click("[data-mk-spara]");
  await p.click('[data-mk-lage="omrade"]');
  for (const [dx, dy] of [[-60, -40], [60, -40], [0, 60]]) await p.mouse.click(box.x + box.width / 2 + dx, box.y + box.height / 2 + dy);
  await p.click("[data-mk-klar]"); await p.fill("#mk-namn", "Testområde"); await p.click("[data-mk-spara]");
  krav(await p.locator(".mk-rad").count() === 2, "platserna på kartan sparades inte");
  await p.reload(); await p.waitForSelector("#stampel"); await p.click("#flik-karta"); await p.waitForTimeout(300);
  krav(await p.locator(".mk-rad").count() === 2, "platserna försvann efter omstart");
  if (fel.length) problem.push("JS-fel: " + fel.join(" | "));
  await ctx.close();
  // Offline: sparad prognos och service worker
  const ctx2 = await b.newContext({ viewport: { width: 390, height: 900 } });
  await rutter(ctx2);
  const q = await ctx2.newPage();
  await q.goto(BAS); await q.waitForSelector("#stampel:not(:has(.snurr))", { timeout: 30000 });
  await q.evaluate(() => navigator.serviceWorker.ready); await q.reload(); await q.waitForTimeout(500);
  await ctx2.setOffline(true); await q.reload(); await q.waitForSelector("#stampel", { timeout: 10000 }).catch(() => problem.push("appen startar inte offline"));
  krav((await q.locator("h1").innerText().catch(() => "")) === "Väderkoll", "appen startar inte offline");
  await ctx2.close();
  await b.close(); rapport("funktioner", problem);
})().catch(e => { console.log("FEL: testet kraschade: " + e.message); process.exitCode = 1; });
