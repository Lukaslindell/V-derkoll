// Kartfliken, jämförelsen, turloggen, snökartan, delningen och offline.
const { chromium } = require("playwright"); const { rutter, rapport, BAS } = require("./hjalp.js");
(async () => {
  const b = await chromium.launch(); const problem = []; const krav = (ok, text) => { if (!ok) problem.push(text); };
  const ctx = await b.newContext({ viewport: { width: 390, height: 1600 }, permissions: ["clipboard-read", "clipboard-write"], serviceWorkers: "block" });
  await rutter(ctx);
  const p = await ctx.newPage(); const fel = []; p.on("pageerror", e => fel.push(e.message));
  await p.addInitScript(() => { try { localStorage.setItem("vk-akt", JSON.stringify("Snöskoter")); localStorage.setItem("vk-sedd-version", JSON.stringify("x")); } catch (e) {} });
  await p.goto(BAS); await p.waitForSelector("#stampel:not(:has(.snurr))", { timeout: 30000 });
  krav(await p.locator(".kort:has(.kortrubrik:has-text('Snöindex'))").count() === 1, "snöindex-kortet saknas");
  const vinter = await p.evaluate(() => { const m = svManad(); return m >= 11 || m <= 4; });
  if (vinter) krav((await p.locator("#resultat").innerText()).includes("Testbyn"), "uppmätt snödjup från SMHI:s station visas inte");
  // Alla källor i jämförelsen, inklusive SMHI:s egen prognos
  krav(await p.evaluate(() => (nu?.modeller?.lista || []).map(m => m[1]).join("|")).then(t => t.includes("SMHI (Sverige)") && t.includes("MET Nordic") && t.includes("YR direkt")), "SMHI, YR direkt eller MET Nordic saknas bland källorna");
  { const txt = await p.locator("#resultat").innerText(); krav(txt.includes("Testlarm Örnsköldsvik"), "VMA för kommunen visas inte"); krav(!txt.includes("Ska inte synas"), "VMA för en annan plats visas"); krav(!txt.includes("Sundsvall ska inte synas"), "VMA för en annan kommun i samma län visas"); }
  // Träffsäkerhet: med sparad historik ska SMHI vara bäst och en vägd prognos visas
  {
    const p2 = await ctx.newPage();
    await p2.addInitScript(logg => { localStorage.setItem("vk-akt", JSON.stringify("Båttur")); localStorage.setItem("vk-sedd-version", JSON.stringify("x")); localStorage.setItem("vk-trf", JSON.stringify(logg)); }, require("./mock.js").trfLogg());
    await p2.goto(BAS); await p2.waitForSelector("#stampel:not(:has(.snurr))", { timeout: 30000 }); await p2.waitForTimeout(800);
    const t2 = await p2.locator("#resultat").innerText();
    krav(t2.includes("Bäst här: SMHI"), "träffsäkerheten visar inte SMHI som bäst");
    krav(t2.includes("Vägd efter träffsäkerhet"), "den vägda prognosen visas inte");
    const sparad = await p2.evaluate(() => JSON.parse(localStorage.getItem("vk-trf")));
    krav(Object.values(sparad["63.17,18.57"].prog).length > 7, "prognosen för imorgon sparades inte i loggen");
    await p2.close();
  }
  // Vädret där jag står
  await ctx.grantPermissions(["geolocation"]); await ctx.setGeolocation({ latitude: 63.2512, longitude: 18.7123 });
  await p.click("#har-jag-star"); await p.waitForFunction(() => document.getElementById("plats").value === "Där jag står" && document.querySelector("#stampel:not(:has(.snurr))"), null, { timeout: 15000 }).catch(() => problem.push("vädret där jag står hämtades inte"));
  krav((await p.locator("#resultat").innerText()).includes("63,251° N"), "positionen visas inte i prognosen");
  await p.fill("#plats", "Köpmanholmen"); await p.click("#hamta"); await p.waitForSelector("#stampel:not(:has(.snurr))");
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
  // Bild på en plats
  const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVQI12P4z8DAwMDAxMDAwMDAAAANBQEBc8bnkgAAAABJRU5ErkJggg==", "base64");
  await p.locator("#mk-lista [data-mk-andra]").first().click();
  await p.setInputFiles("#mk-bild-in", { name: "test.png", mimeType: "image/png", buffer: PNG });
  await p.waitForFunction(() => document.querySelector("#mk-form .bilder img")?.src.startsWith("blob:"), null, { timeout: 10000 }).catch(() => problem.push("bilden sparades inte"));
  await p.click("[data-mk-spara]");
  // Dela en plats och öppna länken som en kompis
  await p.locator("#mk-lista [data-mk-dela]").first().click(); await p.waitForTimeout(300);
  const delad = await p.evaluate(() => navigator.clipboard.readText()).catch(() => "");
  const lank = delad.slice(delad.indexOf("http")).replace(/^https?:\/\/[^/]+\/[^#]*/, BAS);
  krav(lank.includes("#plats="), "delningslänken saknas");
  const kompis = await b.newContext({ viewport: { width: 390, height: 1200 }, serviceWorkers: "block" }); await rutter(kompis);
  const k = await kompis.newPage(); await k.goto(lank);
  await k.waitForSelector(".delad", { timeout: 15000 }).catch(() => problem.push("den delade platsen öppnades inte hos kompisen"));
  await k.click("[data-mk-delad-spara]").catch(() => {});
  krav(await k.locator(".mk-rad").count() === 1, "kompisen kunde inte spara den delade platsen");
  await kompis.close();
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
