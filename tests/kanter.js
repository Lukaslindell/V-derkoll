// Kantfall: trasig sparad data, konstiga namn, olika tider på dygnet och året, annan tidszon,
// smala skärmar, mörkt läge, tryckytor och knappar som inte får fastna.
const { chromium } = require("playwright"); const { M, rutter, rapport, BAS } = require("./hjalp.js");
const SPARAD = [{ namn: "Köpmanholmen", lat: 63.1667, lon: 18.5667, admin: "Örnsköldsvik" }];
const sv = iso => Date.parse(iso); // tider skrivs med Z, alltså UTC
const problem = []; const krav = (ok, text) => { if (!ok) problem.push(text); };
let b;

// Ny sida med fejkad tjänst, valfri tid och tidszon. forinstall körs i sidan innan appen startar.
async function sida({ tid = null, tz = "Europe/Stockholm", bredd = 390, tema = "light", forinstall = null, arg = null, svar = {} } = {}) {
  globalThis.MOCK_NU = tid ?? undefined;
  const ctx = await b.newContext({ viewport: { width: bredd, height: 900 }, serviceWorkers: "block", timezoneId: tz, colorScheme: tema, permissions: ["clipboard-read", "clipboard-write"] });
  await rutter(ctx, svar);
  const p = await ctx.newPage(); const fel = []; p.on("pageerror", e => fel.push(e.message)); p.on("dialog", d => { fel.push("dialog: " + d.message()); d.dismiss(); });
  if (tid) await p.clock.setFixedTime(new Date(tid));
  await p.addInitScript(() => { try { localStorage.setItem("vk-sedd-version", JSON.stringify("x")); } catch (e) {} });
  if (forinstall) await p.addInitScript(forinstall, arg);
  return { ctx, p, fel };
}
const klar = p => p.waitForSelector("#stampel:not(:has(.snurr))", { timeout: 30000 });
const text = async p => (await p.locator("#resultat").innerText()).replace(/\s+/g, " ");
const konstigt = t => /NaN|undefined|\[object|Infinity|null/.test(t);

async function trasigData() {
  const { ctx, p, fel } = await sida({ forinstall: () => {
    const s = (k, v) => localStorage.setItem(k, v);
    s("vk-platser", '[null, 5, {"namn": 7}, {"namn": "Utan koordinater"}, {"namn": "Köpmanholmen", "lat": 63.1667, "lon": 18.5667}]');
    s("vk-hamnar", '{"inte": "en lista"}');
    s("vk-markeringar", '[null, {"id": "a", "namn": "Ond typ", "typ": "constructor", "punkt": [63.2, 18.6]}, {"id": "b", "namn": "Trasig", "punkt": "x"}, {"id": "c", "namn": "Område", "typ": "skoter", "omrade": [[63.1, 18.5], [63.2, 18.5], [63.2, 18.7]], "bilder": "nej"}]');
    s("vk-turer", '[1, {"id": "t"}, {"id": "t2", "datum": "2026-12-01", "akt": "Snöskoter", "plats": "Myren", "betygDin": 8}]');
    s("vk-lae", '[{"namn": "Halv"}, {"namn": "Viken", "oppen": [0, 0, 0, 0, 0, 1, 1, 0]}]');
    s("vk-geo", '{"constructor": 5, "köpmanholmen": {"name": 5}}');
    s("vk-cache", '{"63.167,18.567": null, "1,2": {"tid": "igår"}}');
    s("vk-kartvy", '{"lat": 63, "z": 10}'); s("vk-kartlager", '"constructor"'); s("vk-akt", "5"); s("vk-varn", '"x"'); s("vk-ioshint-stangd", '"ja"');
  } });
  await p.goto(BAS); await klar(p).catch(() => problem.push("trasig data: prognosen visades inte"));
  krav((await text(p)).includes("°"), "trasig data: ingen temperatur i prognosen");
  krav(await p.locator("#sparade .sparad").count() === 1, "trasig data: fel antal sparade platser");
  await p.fill("#plats", "constructor"); await p.press("#plats", "Enter"); await p.waitForTimeout(1500);
  krav(!(await p.locator("#hamta").isDisabled()), "trasig data: knappen fastnade efter sökning på \"constructor\"");
  for (const f of ["karta", "turer", "hamn", "nytt", "vader"]) { await p.click("#flik-" + f); await p.waitForTimeout(f === "karta" ? 1500 : 200); }
  await p.click("#flik-karta"); await p.waitForTimeout(500);
  krav(await p.locator(".mk-rad").count() === 2, `trasig data: väntade 2 platser på kartan, fick ${await p.locator(".mk-rad").count()}`);
  krav(await p.locator("#mk-karta.leaflet-container").count() === 1, "trasig data: kartan laddades inte");
  await p.click("#flik-turer"); krav(await p.locator(".tur").count() === 1, "trasig data: fel antal turer");
  if (fel.length) problem.push("trasig data: JS-fel " + [...new Set(fel)].join(" | "));
  await ctx.close();
}

async function konstigaNamn() {
  const ond = '<img src=x onerror="window.__xss=1">';
  const { ctx, p, fel } = await sida({ arg: ond, forinstall: ond => {
    localStorage.setItem("vk-akt", JSON.stringify("Båttur"));
    localStorage.setItem("vk-platser", JSON.stringify([{ namn: ond, lat: 63.1667, lon: 18.5667, admin: ond }]));
    localStorage.setItem("vk-markeringar", JSON.stringify([{ id: "m1", typ: "bat", namn: ond, anteckning: "<script>window.__xss=1</script>", punkt: [63.2, 18.6] }]));
    localStorage.setItem("vk-turer", JSON.stringify([{ id: "1", datum: "2026-12-01", akt: "Båttur", plats: ond, betygDin: 6, anteckning: ond }]));
    localStorage.setItem("vk-lae", JSON.stringify([{ namn: ond, oppen: [true, false, false, false, false, false, false, false] }]));
  } });
  await p.goto(BAS); await klar(p).catch(() => problem.push("konstiga namn: prognosen visades inte"));
  for (const f of ["karta", "turer", "hamn", "nytt", "vader"]) { await p.click("#flik-" + f); await p.waitForTimeout(f === "karta" ? 1500 : 200); }
  await p.click("#flik-karta"); await p.locator("#mk-lista [data-mk-visa]").first().click().catch(() => {}); await p.waitForTimeout(400);
  const xss = await p.evaluate(() => window.__xss || document.querySelectorAll('img[src="x"], script:not([src])').length > 1);
  krav(!xss, "konstiga namn: kod i ett namn kördes eller blev en riktig bild");
  // Delad länk med en typ som är ett inbyggt namn i JavaScript, och en trasig länk
  for (const hash of ["#plats=" + Buffer.from(JSON.stringify({ t: "constructor", n: "Ond", p: [63, 18] })).toString("base64url"), "#plats=" + Buffer.from(JSON.stringify({ t: "__proto__", n: "Ond", p: [63, 18] })).toString("base64url"), "#plats=%%%inte-base64", "#plats=" + Buffer.from("null").toString("base64url")]) {
    await p.goto(BAS + hash); await p.reload(); await p.waitForTimeout(800); // ladda om, annars byts bara #-delen
    krav(await p.locator(".delad").count() === 0, `konstiga namn: trasig delad länk visades som plats (${hash.slice(0, 30)})`);
  }
  if (fel.length) problem.push("konstiga namn: JS-fel " + [...new Set(fel)].join(" | "));
  await ctx.close();
}

async function smalSkarm() {
  const lang = "Jättelångtnamnutanmellanslagsomaldrigtarslutochbaragårochgårvidareochvidare".repeat(2);
  for (const tema of ["light", "dark"]) {
    const { ctx, p, fel } = await sida({ bredd: 320, tema, arg: lang, forinstall: lang => {
      localStorage.setItem("vk-akt", JSON.stringify("Wakeboard"));
      localStorage.setItem("vk-platser", JSON.stringify([{ namn: "Köpmanholmen", lat: 63.1667, lon: 18.5667, admin: "Örnsköldsvik" }, { namn: lang, lat: 63.2, lon: 18.6, admin: lang }]));
      localStorage.setItem("vk-hamnar", JSON.stringify([{ namn: lang, lat: 63.2, lon: 18.6, admin: "" }]));
      localStorage.setItem("vk-markeringar", JSON.stringify([{ id: "m1", typ: "skoter", namn: lang, anteckning: lang, punkt: [63.2, 18.6] }]));
      localStorage.setItem("vk-turer", JSON.stringify([{ id: "1", datum: "2026-12-01", akt: "Snöskoter", plats: lang, betygDin: 6, anteckning: lang }]));
      localStorage.setItem("vk-lae", JSON.stringify([{ namn: lang, oppen: [true, false, false, false, false, false, false, false] }]));
    } });
    await p.goto(BAS); await klar(p).catch(() => problem.push(`smal skärm ${tema}: prognosen visades inte`));
    const bred = () => p.evaluate(() => {
      const ut = [...document.querySelectorAll(".wrap *")].filter(e => { const r = e.getBoundingClientRect(); return r.width && r.right > window.innerWidth + 1 && !e.closest(".timmar,.segel,.vecka,.leaflet-container,.kvart,[hidden]"); });
      return { sida: document.documentElement.scrollWidth > window.innerWidth + 1, ut: ut.slice(0, 3).map(e => e.tagName + "." + e.className) };
    });
    for (const f of ["vader", "karta", "hamn", "turer", "nytt"]) {
      await p.click("#flik-" + f); await p.waitForTimeout(f === "karta" ? 1500 : 250);
      if (f === "karta") {
        await p.locator("#mk-lista [data-mk-visa]").first().click().catch(() => {});
        const g = await p.evaluate(() => { const z = document.querySelector("#mk-karta .leaflet-control-zoom")?.getBoundingClientRect(), l = document.querySelector("#mk-karta .leaflet-control-layers")?.getBoundingClientRect(); return z && l ? { glapp: l.left - z.right, hojd: l.height } : null; });
        krav(g && g.glapp >= 4 && g.hojd <= 60, `smal skärm ${tema}: kartans lagerval täcker kartan eller zoomknapparna (${JSON.stringify(g)})`);
      }
      if (f === "hamn") { await p.locator("#sparadehamnar .sparad button").first().click(); await p.waitForTimeout(800); }
      const r = await bred();
      if (r.sida || r.ut.length) problem.push(`smal skärm ${tema}, fliken ${f}: går utanför skärmen (${r.ut.join(", ")})`);
    }
    // Den långa platsens prognos
    await p.click("#flik-vader"); await p.locator("#sparade .sparad button").nth(2).click(); await klar(p); await p.waitForTimeout(300);
    const r = await bred(); if (r.sida || r.ut.length) problem.push(`smal skärm ${tema}: prognosen för långt namn går utanför (${r.ut.join(", ")})`);
    if (fel.length) problem.push(`smal skärm ${tema}: JS-fel ` + [...new Set(fel)].join(" | "));
    await ctx.close();
  }
}

async function tiderPaDygnet() {
  // Svensk tid i december är UTC+1
  for (const [utc, timme] of [["2026-12-15T23:30:00Z", "00"], ["2026-12-15T05:20:00Z", "06"], ["2026-12-15T11:00:00Z", "12"], ["2026-12-15T20:45:00Z", "21"], ["2026-12-15T22:30:00Z", "23"]]) {
    const { ctx, p, fel } = await sida({ tid: sv(utc), forinstall: s => localStorage.setItem("vk-platser", JSON.stringify(s)), arg: SPARAD });
    await p.goto(BAS); await klar(p).catch(() => problem.push(`kl. ${timme}: prognosen visades inte`));
    for (const a of ["Snöskoter", "Segling", "Bara vädret", "Hundpromenad"]) {
      await p.click(`[data-a="${a}"]`); await p.click('[data-p="Idag"]'); await p.waitForTimeout(150);
      const t = await text(p);
      if (konstigt(t)) problem.push(`kl. ${timme} ${a}: konstiga värden i texten`);
      if (t.includes("Prognosen gick inte att visa")) problem.push(`kl. ${timme} ${a}: prognosen kraschade`);
      const forsta = await p.locator(".timmar .timme .kl").first().innerText().catch(() => "");
      krav(forsta === timme, `kl. ${timme} ${a}: timprognosen börjar kl. ${forsta || "–"}`);
      if (a === "Segling") krav(t.includes(timme >= "21" ? "Segelväder imorgon" : "Segelväder idag"), `kl. ${timme}: segelvädret visar fel dag`);
    }
    if (fel.length) problem.push(`kl. ${timme}: JS-fel ` + [...new Set(fel)].join(" | "));
    await ctx.close();
  }
}

async function annanTidszon() {
  // Telefonen står i New York (kl. 00:20) men platsen är svensk (kl. 06:20)
  const { ctx, p, fel } = await sida({ tid: sv("2026-12-15T05:20:00Z"), tz: "America/New_York", forinstall: s => { localStorage.setItem("vk-platser", JSON.stringify(s)); localStorage.setItem("vk-akt", JSON.stringify("Snöskoter")); }, arg: SPARAD });
  await p.goto(BAS); await klar(p);
  const forsta = await p.locator(".timmar .timme .kl").first().innerText().catch(() => "");
  krav(forsta === "06", `annan tidszon: timprognosen börjar kl. ${forsta}, inte 06 som i Sverige`);
  const t = await text(p);
  krav(/(börjar|Uppehåll från) ca kl\. 0[67]:\d\d \(om \d+ min\)/.test(t), "annan tidszon: snön minut för minut visar fel tid: " + (t.match(/Närmaste 6 timmarna.{0,90}/)?.[0] || "kortet saknas"));
  if (fel.length) problem.push("annan tidszon: JS-fel " + fel.join(" | "));
  await ctx.close();
}

async function arstider() {
  const fall = [
    ["sommar", "2026-07-15T08:00:00Z", "Fiske", ["Flytväst", "Fiskekort"], ["Isborr", "Isläge på sjöarna", "Norrsken"]],
    ["sommar", "2026-07-15T08:00:00Z", "Hundpromenad", ["Fästingskydd"], ["Ficklampa"]],
    ["sommar", "2026-07-15T08:00:00Z", "Båttur", ["Vattentemperatur", "Våghöjd"], ["Snödjup", "Isläge"]],
    ["vinter", "2027-01-15T09:00:00Z", "Fiske", ["Isdubbar", "Isborr", "Isläge på sjöarna"], ["Myggmedel", "Mygg­medel"]],
    ["vinter", "2027-01-15T09:00:00Z", "Hundpromenad", ["Reflexväst", "Ficklampa"], ["Fästingskydd"]],
  ];
  for (const [namn, utc, akt, ska, skaInte] of fall) {
    const { ctx, p, fel } = await sida({ tid: sv(utc), forinstall: ([s, a]) => { localStorage.setItem("vk-platser", JSON.stringify(s)); localStorage.setItem("vk-akt", JSON.stringify(a)); }, arg: [SPARAD, akt] });
    await p.goto(BAS); await klar(p).catch(() => problem.push(`${namn} ${akt}: prognosen visades inte`));
    const t = await text(p);
    for (const x of ska) krav(t.includes(x), `${namn} ${akt}: "${x}" saknas`);
    for (const x of skaInte) krav(!t.includes(x), `${namn} ${akt}: "${x}" ska inte synas`);
    if (konstigt(t)) problem.push(`${namn} ${akt}: konstiga värden i texten`);
    if (fel.length) problem.push(`${namn} ${akt}: JS-fel ` + fel.join(" | "));
    await ctx.close();
  }
}

async function helgen() {
  for (const [dag, utc, vantat] of [["måndag", "2026-12-14T09:00:00Z", "lördag 19 december – söndag 20 december"], ["lördag", "2026-12-19T09:00:00Z", "lördag 19 december – söndag 20 december"], ["söndag", "2026-12-20T09:00:00Z", "söndag 20 december"]]) {
    const { ctx, p, fel } = await sida({ tid: sv(utc), forinstall: s => { localStorage.setItem("vk-platser", JSON.stringify(s)); localStorage.setItem("vk-akt", JSON.stringify("Snöskoter")); }, arg: SPARAD });
    const natUrl = []; p.on("request", r => { if (r.url().includes("hourly=snowfall,temperature_2m,wind_speed_10m,snow_depth")) natUrl.push(r.url()); });
    await p.goto(BAS); await klar(p);
    await p.click('[data-p="Helgen"]'); await p.waitForTimeout(200);
    const t = await text(p);
    krav(t.includes(vantat) && (dag !== "söndag" || !t.includes("– måndag")), `helgen på en ${dag}: väntade "${vantat}"`);
    if (dag === "måndag") {
      await p.click("[data-sno-karta]"); await p.waitForSelector("#sno-karta.leaflet-container", { timeout: 15000 }).catch(() => {});
      const dagar = +new URL(natUrl[0] || BAS).searchParams.get("forecast_days");
      krav(dagar >= 7, `snökartan för helgen hämtar bara ${dagar || 0} dagars prognos, lördagen kommer inte med`);
      krav((await text(p)).includes("Bäst:"), "snökartan för helgen visar ingen bästa plats");
    }
    if (fel.length) problem.push(`helgen ${dag}: JS-fel ` + fel.join(" | "));
    await ctx.close();
  }
}

async function knappenFastnarInte() {
  const { ctx, p, fel } = await sida({ forinstall: s => { localStorage.setItem("vk-platser", JSON.stringify(s)); localStorage.setItem("vk-akt", JSON.stringify("Snöskoter")); }, arg: SPARAD });
  await p.goto(BAS); await klar(p);
  // En långsam plats som inte är sparad: geokodning till annan plats och en vädertjänst som dröjer
  await ctx.route(/open-meteo\.com/, async r => {
    const u = r.request().url();
    if (u.includes("geocoding") && u.includes("ngsamby")) return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ results: [{ name: "Långsamby", latitude: 65.5, longitude: 20.5, admin1: "Norrbotten", admin2: "Piteå", country: "Sverige", country_code: "SE" }] }) });
    if (u.includes("latitude=65.5")) { await new Promise(ok => setTimeout(ok, 4000)); return r.fallback(); }
    return r.fallback();
  });
  await p.fill("#plats", "Långsamby"); await p.press("#plats", "Enter");
  await p.waitForFunction(() => document.getElementById("hamta").disabled, null, { timeout: 5000 }).catch(() => {});
  await p.locator("#sparade .sparad button").first().click(); // Köpmanholmen har en färsk sparad prognos
  await p.waitForTimeout(6000);
  krav(!(await p.locator("#hamta").isDisabled()), "knappen fastnade på \"Hämtar prognos…\" efter byte av plats");
  krav((await text(p)).includes("Köpmanholmen"), "den långsamma sökningen skrev över den nyare");
  if (fel.length) problem.push("knappen: JS-fel " + fel.join(" | "));
  await ctx.close();
}

async function gammalPrognos() {
  globalThis.MOCK_NU = Date.now() - 11 * 864e5; const gammal = M.huvud(); globalThis.MOCK_NU = undefined;
  const { ctx, p, fel } = await sida({ svar: { huvud: "nere", modeller: "nere", geo: "nere" }, arg: [SPARAD, gammal, Date.now() - 11 * 864e5], forinstall: ([s, h, tid]) => {
    localStorage.setItem("vk-platser", JSON.stringify(s));
    localStorage.setItem("vk-cache", JSON.stringify({ "63.167,18.567": { huvud: h, tid, kp: null, isData: null, hav: null, havHamtad: false } }));
  } });
  await p.goto(BAS); await p.waitForTimeout(4000);
  const t = await text(p);
  krav(t.includes("för gammal"), "en 11 dagar gammal prognos visas som om den gällde idag");
  if (fel.length) problem.push("gammal prognos: JS-fel " + fel.join(" | "));
  await ctx.close();
}

async function sakerhetskopia() {
  const { ctx, p, fel } = await sida({ forinstall: s => localStorage.setItem("vk-platser", JSON.stringify(s)), arg: SPARAD });
  await p.goto(BAS); await klar(p);
  await p.click("#flik-karta"); await p.waitForTimeout(800);
  await p.locator("summary", { hasText: "Säkerhetskopiera" }).click();
  const skrap = { app: "Väderkoll", platser: [{ x: 1 }, null, { namn: "Bra plats", lat: 63, lon: 18 }], hamnar: "nej", markeringar: "nej", turer: [null, { id: "t1", datum: "2026-12-01", akt: "Snöskoter", plats: "X", betygDin: 7 }], lae: [{ namn: "L", oppen: [true, false, false, false, false, false, false, false] }, { namn: 5 }] };
  await p.fill("#backup-in", JSON.stringify(skrap)); await p.click("[data-backup-aterstall]"); await p.waitForTimeout(300);
  const st = await p.locator("#backup-status").innerText();
  krav(st.includes("1 sparad plats") && st.includes("1 tur") && st.includes("1 lä-plats"), `säkerhetskopia: fel besked "${st}"`);
  await p.fill("#backup-in", JSON.stringify(skrap)); await p.click("[data-backup-aterstall]"); await p.waitForTimeout(300);
  krav((await p.locator("#backup-status").innerText()).includes("fanns redan"), "säkerhetskopia: samma kopia två gånger lade till dubbletter");
  await p.click("#flik-vader");
  krav(await p.locator("#sparade .sparad").count() === 2, "säkerhetskopia: den återställda platsen syns inte");
  // Ta bort en tur kräver två tryck
  await p.click("#flik-turer"); await p.locator("[data-tur-ta-bort]").first().click();
  krav(await p.locator(".tur").count() === 1 && (await p.locator("[data-tur-ta-bort]").first().innerText()).includes("Ja"), "turloggen: ett tryck på Ta bort raderade turen direkt");
  await p.locator("[data-tur-ta-bort]").first().click();
  krav(await p.locator(".tur").count() === 0, "turloggen: turen gick inte att ta bort");
  if (fel.length) problem.push("säkerhetskopia: JS-fel " + fel.join(" | "));
  await ctx.close();
}

async function kontrastOchTryckytor() {
  const kontrast = (a, b) => { const l = c => { const [r, g, bl] = c.match(/[\d.]+/g).slice(0, 3).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; }; const [x, y] = [l(a), l(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  for (const tema of ["light", "dark"]) {
    globalThis.MOCK_HOJD = 650;
    const { ctx, p, fel } = await sida({ tema, forinstall: s => { localStorage.setItem("vk-platser", JSON.stringify(s)); localStorage.setItem("vk-akt", JSON.stringify("Snöskoter")); }, arg: SPARAD });
    await p.goto(BAS); await klar(p);
    const farg = sel => p.locator(sel).first().evaluate(e => { const s = getComputedStyle(e); return [s.color, s.backgroundColor]; }).catch(() => null);
    const kolla = async (sel, namn) => { const f = await farg(sel); if (!f) return problem.push(`${tema}: hittade inte ${namn}`); const k = kontrast(f[0], f[1]); if (k < 4.5) problem.push(`${tema}: ${namn} har för svag kontrast (${k.toFixed(1)}:1, minst 4,5:1)`); };
    await kolla('#perioder [aria-pressed="true"]', "vald dag (Idag)");
    await kolla(".storlank", "knappen Öppna lavinprognoser.se");
    await p.click('[data-a="Båttur"]'); await p.waitForTimeout(300); await klar(p);
    await p.click("[data-lae-ny]"); await p.click('[data-lae-streck="0"]');
    await kolla('.kompass-val [aria-pressed="true"]', "valt väderstreck i lä-hittaren");
    // Tryckytor i alla flikar
    const sma = new Set();
    const mat = async flik => (await p.evaluate(() => [...document.querySelectorAll("button, summary, select, input:not([type=file]), .lankar a, .storlank, .fil-knapp")]
      .filter(e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !e.closest(".leaflet-control-attribution,.leaflet-control-layers,[hidden]"); })
      .filter(e => { const r = e.getBoundingClientRect(); return r.height < 43.5 || r.width < 40; })
      .map(e => `${(e.innerText || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 30)} (${Math.round(e.getBoundingClientRect().width)}x${Math.round(e.getBoundingClientRect().height)})`))).forEach(x => sma.add(`${flik}: ${x}`));
    await p.click('[data-a="Snöskoter"]'); await mat("väder");
    await p.click("#flik-karta"); await p.waitForTimeout(1500); await p.locator("summary").first().click(); await mat("karta");
    await p.click("#flik-turer"); await p.click("[data-tur-ny]"); await mat("turer");
    await p.click("#flik-hamn"); await p.fill("#hamn", "Köpmanholmen"); await p.click("#hamnsok"); await p.waitForTimeout(1500); await mat("båthamn");
    await p.click("#flik-nytt"); await mat("nytt");
    if (sma.size) problem.push(`${tema}: för små att trycka på: ${[...sma].join("; ")}`);
    if (fel.length) problem.push(`kontrast ${tema}: JS-fel ` + fel.join(" | "));
    await ctx.close();
    globalThis.MOCK_HOJD = undefined;
  }
}

async function valdPlatsOchSkrivande() {
  // "Där jag står" sparad med stjärnan på ett annat ställe: knappen ska ändå ge platsen där du står nu
  const { ctx, p, fel } = await sida({ forinstall: s => { localStorage.setItem("vk-platser", JSON.stringify(s)); localStorage.setItem("vk-akt", JSON.stringify("Bara vädret")); },
    arg: [...SPARAD, { namn: "Där jag står", lat: 60.1, lon: 15.1, admin: "Gammal plats" }] });
  await p.goto(BAS); await klar(p);
  await ctx.grantPermissions(["geolocation"]); await ctx.setGeolocation({ latitude: 63.2512, longitude: 18.7123 });
  const lat = []; p.on("request", r => { const u = r.request ? r.request().url() : r.url(); if (u.includes("api.open-meteo.com/v1/forecast") && u.includes("past_days=7")) lat.push(new URL(u).searchParams.get("latitude")); });
  await p.click("#har-jag-star"); await p.waitForTimeout(2500);
  krav(lat.includes("63.251") && !(await text(p)).includes("Gammal plats"), `vädret där jag står visade den sparade gamla positionen (${lat.join(",") || "ingen hämtning"})`);
  // Ett tryck på den sparade platsen ger den sparade platsen
  lat.length = 0; await p.locator("#sparade .sparad button", { hasText: "Där jag står" }).click(); await p.waitForTimeout(2500);
  krav(lat.includes("60.1") || (await text(p)).includes("Gammal plats"), "den sparade platsen \"Där jag står\" gick inte att välja");
  // Delningstexten för Bara vädret har ingen bästa tid
  await p.locator("#sparade .sparad button", { hasText: "Köpmanholmen" }).click(); await klar(p);
  await p.click("[data-dela]"); const delat = await p.evaluate(() => navigator.clipboard.readText()).catch(() => "");
  krav(delat.startsWith("Väderkoll:") && !delat.includes("Bästa tiden"), "delningstexten för Bara vädret tog med en bästa tid");
  // Ny data medan du skriver i lä-hittaren stänger inte fältet
  await p.click('[data-a="Båttur"]'); await klar(p); await p.click("[data-lae-ny]");
  await p.fill("#lae-namn", "Vik"); await p.focus("#lae-namn");
  const fore = await p.evaluate(() => { window.__falt = document.getElementById("lae-namn"); return true; });
  await p.evaluate(() => hamtaPrognos({ tvinga: true })); await p.waitForTimeout(2500);
  krav(await p.evaluate(() => document.activeElement === window.__falt), "ny data stängde fältet medan man skrev i lä-hittaren");
  await p.click('[data-lae-streck="0"]'); await p.waitForTimeout(300);
  krav(await p.evaluate(() => !document.querySelector("#stampel .snurr") && document.getElementById("lae-namn")?.value === "Vik" && document.querySelector('[data-lae-streck="0"]')?.getAttribute("aria-pressed") === "true"),
    "efter trycket ritades inte den nya prognosen, eller så försvann det du skrev");
  if (fel.length) problem.push("vald plats och skrivande: JS-fel " + fel.join(" | "));
  await ctx.close();
}

async function snodjupKoder() {
  // SMHI skriver -0.02 för fläckvis snö och -0.01 för under en halv centimeter. Det får aldrig bli "-2 cm".
  for (const [kod, vantat] of [["-0.02", "Fläckvis snö"], ["-0.01", "Under 1 cm"]]) {
    const { ctx, p, fel } = await sida({ forinstall: s => { localStorage.setItem("vk-platser", JSON.stringify(s)); localStorage.setItem("vk-akt", JSON.stringify("Snöskoter")); }, arg: SPARAD });
    await ctx.route(/metobs.*parameter\/(8|52)\/station\//, r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ value: [{ date: Date.now() - 3 * 3600e3, value: kod, quality: "G" }] }) }));
    await p.goto(BAS); await klar(p); await p.waitForTimeout(500);
    const t = await text(p);
    krav(t.includes(vantat) && !/-\d+ cm vid SMHI/.test(t), `snödjupskoden ${kod} visas fel: ${(t.match(/Uppmätt.{0,60}/) || ["saknas"])[0]}`);
    if (fel.length) problem.push(`snödjupskod ${kod}: JS-fel ` + fel.join(" | "));
    await ctx.close();
  }
}

async function snodjupManuell() {
  // Ingen automatisk station svarar, men en manuell station mätte för 4 dygn sedan: värdet ska visas med sin ålder
  const { ctx, p, fel } = await sida({ forinstall: s => { localStorage.setItem("vk-platser", JSON.stringify(s)); localStorage.setItem("vk-akt", JSON.stringify("Snöskoter")); }, arg: SPARAD });
  await ctx.route(/metobs.*parameter\/52/, r => r.abort());
  await ctx.route(/metobs.*parameter\/8\/station\//, r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ value: [{ date: Date.now() - 4 * 864e5, value: "0.41", quality: "G" }] }) }));
  await p.goto(BAS); await klar(p); await p.waitForTimeout(500);
  const t = await text(p);
  krav(t.includes("41 cm vid SMHI") && t.includes("4 dygn gammalt"), `manuell snöstation visas inte rätt: ${(t.match(/Uppmätt.{0,90}/) || ["saknas"])[0]}`);
  if (fel.length) problem.push("manuell snöstation: JS-fel " + fel.join(" | "));
  await ctx.close();
}

async function lossnoIBetyget() {
  // Skoterbetyget ska följa lössnön: dålig lössnö drar ner, riktigt bra puder lyfter, skare drar ner,
  // och för lite snö dras inte av två gånger. Andra aktiviteter påverkas inte.
  const { ctx, p, fel } = await sida({ forinstall: s => { localStorage.setItem("vk-platser", JSON.stringify(s)); localStorage.setItem("vk-akt", JSON.stringify("Snöskoter")); }, arg: SPARAD });
  await p.goto(BAS); await klar(p);
  const r = await p.evaluate(() => {
    const bas = { tmax: -5, tmin: -10, vind: 3, by: 6, regn: 0, kod: 3, sno: 0.8 };
    const L = (index, extra = {}) => ({ index, total: 0, n24: 0, djup: 0.5, skare: false, forLite: false, kommande: 0, ...extra });
    const dalig = betygDag("Snöskoter", { ...bas, lossno: L(3) });
    return { utan: betygDag("Snöskoter", bas).betyg, dalig: dalig.betyg, daligTips: dalig.tips[0] || "", bra: betygDag("Snöskoter", { ...bas, lossno: L(9), tmax: 2 }).betyg,
      braUtan: betygDag("Snöskoter", { ...bas, tmax: 2 }).betyg, skare: betygDag("Snöskoter", { ...bas, lossno: L(6, { skare: true }) }).betyg,
      lite: betygDag("Snöskoter", { ...bas, sno: 0.1, lossno: L(2, { forLite: true }) }).betyg, liteUtan: betygDag("Snöskoter", { ...bas, sno: 0.1 }).betyg,
      skidor: betygDag("Skidor", { ...bas, lossno: L(2) }).betyg, skidorUtan: betygDag("Skidor", bas).betyg,
      djup: [0.05, 0.15, 0.3, 0.5, 0.8].map(sno => betygDag("Snöskoter", { ...bas, sno }).betyg) };
  });
  krav(r.dalig === 5 && r.daligTips.startsWith("Snöindex 3/10,") && r.daligTips.includes("Bättre för leder"), `snöindex 3 ska ge högst 5/10 (${JSON.stringify(r)})`);
  krav(r.bra === r.braUtan, `bra puder ska inte sänka betyget (${r.bra} mot ${r.braUtan})`);
  krav(r.skare === 4, `skare ska ge högst 4/10, gav ${r.skare}`);
  krav(r.lite === r.liteUtan, "för lite snö dras av två gånger");
  krav(r.skidor === r.skidorUtan, "lössnön påverkar betyget för skidor");
  // Perfekt väder men olika snödjup: 5 cm ingen skoterdag, 15 cm bara leder, 30 cm leder och myrar, 50 cm skogen, 80 cm allt
  const tak = [1, 3, 6, 8, 10];
  krav(r.djup.every((b, k) => b <= tak[k]) && r.djup[4] === 10, `skoterbetyget följer inte snödjupet (5/15/30/50/80 cm gav ${r.djup.join("/")})`);
  // I appen: säger lössnö-kortet dålig lössnö ska betyget för samma dag säga det också
  for (const period of ["Idag", "Imorgon"]) {
    await p.click(`[data-p="${period}"]`); await p.waitForTimeout(150);
    const t = await text(p), m = t.match(/Snöindex (?:just nu|\S+ \S+)[^0-9]*?(\d+)\s*\/\s*10/);
    if (m && +m[1] <= 3 && !/för lite för att köra/.test(t)) krav(/Snöindex \d+\/10, [^.]+\. Bättre för leder/.test(t), `${period}: lössnö-kortet visar ${m[1]}/10 men betyget säger inget om det`);
  }
  if (fel.length) problem.push("lössnö i betyget: JS-fel " + fel.join(" | "));
  await ctx.close();
}

async function sammaSvar() {
  // Samma plats och samma tid ska ge samma siffra överallt: betyget i översikten, i veckan och i Jämför två dagar,
  // snöindex i kortet, i jämförelsen, i delningstexten och i snökartans mittruta.
  const { ctx, p, fel } = await sida({ forinstall: s => { localStorage.setItem("vk-platser", JSON.stringify(s)); localStorage.setItem("vk-akt", JSON.stringify("Snöskoter")); }, arg: SPARAD });
  await p.goto(BAS); await klar(p);
  const dagar = await p.evaluate(() => { const t = nu.huvud.daily.time, i = t.indexOf(datumStr(new Date())); return [t[i], t[i + 1]]; });
  for (const [k, period] of [[0, "Idag"], [1, "Imorgon"]]) {
    await p.click(`[data-p="${period}"]`); await p.waitForTimeout(200);
    const stora = await p.$$eval("#resultat .kond.num", el => el.filter(e => e.style.fontSize === "56px").map(e => +e.firstChild.textContent));
    const [betyg, sno] = stora;
    const vecka = await p.$$eval("#resultat div.betyg", el => el.map(e => parseInt(e.textContent)));
    krav(vecka[k] === betyg, `${period}: betyget ${betyg}/10 men veckan säger ${vecka[k]}/10`);
    await p.selectOption("#jf-a", dagar[k]); await p.selectOption("#jf-b", dagar[1 - k]); await p.waitForTimeout(150);
    const jf = await p.evaluate(() => [...document.querySelectorAll(".jamfor-tab tr")].map(r => [...r.children].map(c => c.textContent.trim())));
    const rad = namn => jf.find(r => r[0] && r[0].startsWith(namn));
    krav(rad("Betyg för") && parseInt(rad("Betyg för")[1]) === betyg, `${period}: jämförelsen ger ${rad("Betyg för")?.[1]} men betyget är ${betyg}/10`);
    krav(rad("Snöindex") && parseInt(rad("Snöindex")[1]) === sno, `${period}: jämförelsen ger snöindex ${rad("Snöindex")?.[1]} men kortet ${sno}/10`);
    await p.click("[data-dela]"); const delat = await p.evaluate(() => navigator.clipboard.readText()).catch(() => "");
    krav(delat.includes(`Snöskoter: ${betyg}/10`) && delat.includes(`Snöindex ${sno}/10,`), `${period}: delningstexten säger något annat än appen (${delat.split("\n").slice(2, 6).join(" | ")})`);
    if (!(await p.locator("#sno-karta.leaflet-container").count())) await p.click("[data-sno-karta]");
    await p.waitForFunction(() => typeof snoKarta !== "undefined" && snoKarta.mittVarde !== undefined, null, { timeout: 15000 }).catch(() => {});
    await p.waitForTimeout(300);
    const mitt = await p.evaluate(() => snoKarta.mittVarde);
    krav(mitt === sno, `${period}: snökartans ruta för platsen säger ${mitt} men kortet ${sno}/10`);
    // Ingen timme får vara bättre än vad dagens tak tillåter
    const timmar = await p.$$eval("#resultat .timme .b", el => el.map(e => +e.textContent));
    const tak = await p.evaluate(iso => { const i = nu.huvud.daily.time.indexOf(iso); return betygDag("Snöskoter", dagDataFran(nu.huvud, nu.hav, i)).tak; }, dagar[k]);
    krav(timmar.every(x => x <= tak), `${period}: timprognosen ger ${Math.max(...timmar)} fast snödjupet bara tillåter ${tak}/10`);
  }
  if (fel.length) problem.push("samma svar: JS-fel " + fel.join(" | "));
  await ctx.close();
}

async function vattenEfterArstid() {
  // Kallt vatten ger lågt betyg för båt och vattensport, hur fint vädret än är. Varmt vatten på sommaren gör det inte.
  const kallt = M.hav(); // 3,1 grader i fejkdatan
  const varmt = M.hav(); varmt.hourly.sea_surface_temperature = varmt.hourly.sea_surface_temperature.map(() => 19);
  for (const [namn, tid, hav, tak] of [["december, kallt vatten", null, kallt, { Båttur: 2, Segling: 2, Wakeboard: 2, Vattenskoter: 2 }],
    ["juli, varmt vatten", sv("2026-07-15T08:00:00Z"), varmt, null]]) {
    const { ctx, p, fel } = await sida({ tid, svar: { hav }, forinstall: s => localStorage.setItem("vk-platser", JSON.stringify(s)), arg: SPARAD });
    await p.goto(BAS); await klar(p);
    for (const akt of ["Båttur", "Segling", "Wakeboard", "Vattenskoter"]) {
      await p.click(`[data-a="${akt}"]`); await klar(p); await p.click('[data-p="Imorgon"]'); await p.waitForTimeout(200);
      const r = await p.evaluate(a => { const t = nu.huvud.daily.time, i = t.indexOf(datumStr(new Date())) + 1; return betygDag(a, dagDataFran(nu.huvud, nu.hav, i)); }, akt);
      const timmar = await p.$$eval("#resultat .timme .b", el => el.map(e => +e.textContent));
      if (tak) {
        krav(r.betyg <= tak[akt] && /Vattnet är \d+°/.test(r.tips[0] || ""), `${namn}: ${akt} får ${r.betyg}/10 (${r.tips[0] || "inget tips"})`);
        krav(timmar.every(x => x <= tak[akt]), `${namn}: timprognosen för ${akt} ger upp till ${Math.max(...timmar)}`);
      } else krav(r.tak === 10, `${namn}: ${akt} får tak ${r.tak} fast vattnet är 19°`);
    }
    if (fel.length) problem.push(`${namn}: JS-fel ` + fel.join(" | "));
    await ctx.close();
  }
  // Utan mätt vattentemperatur i december räknas vattnet som kallt
  const { ctx, p } = await sida({ forinstall: s => localStorage.setItem("vk-platser", JSON.stringify(s)), arg: SPARAD });
  await p.goto(BAS); await klar(p);
  const r = await p.evaluate(() => betygDag("Båttur", { tmax: 3, tmin: 0, vind: 3, by: 5, regn: 0, kod: 1, iso: "2026-12-17", vatten: null }));
  krav(r.betyg <= 2 && /troligen under 5°/.test(r.tips[0]), `båttur i december utan vattentemperatur får ${r.betyg}/10`);
  await ctx.close();
}

async function rimligaBetyg() {
  // Typiska skoterdagar och vilket snöindex och betyg som är rimligt för någon som kör mest i lössnö.
  // Varje dag får ett intervall [min, max]. Hamnar appen utanför har något i formlerna ändrats åt fel håll.
  const S = [
    ["pudderdag", [0, 0, 20], -8, 2, 5, 0.7, 0, -6, -12, null, [9, 10], [9, 10], "Puder"],
    ["lite nysnö", [0, 0, 5], -6, 3, 6, 0.6, 0, -5, -10, null, [5, 7], [7, 9], "Lössnö"],
    ["gammal snö i kyla", [0, 0, 0], -10, 2, 5, 0.7, 0, -8, -14, null, [4, 6], [6, 8], "Packad snö"],
    ["snöar hela dagen", [0, 0, 10], -5, 4, 8, 0.8, 12, -4, -7, null, [6, 8], [8, 10], "Lössnö"],
    ["blåsigt", [0, 0, 8], -10, 13, 20, 0.6, 0, -8, -12, null, [3, 5], [3, 5], "Vindpackad snö"],
    ["töväder med regn", [0, 0, 0], 3, 4, 8, 0.7, 4, 3, 0, "tö", [1, 2], [1, 3], "Blötsnö"],
    ["skare", [0, 0, 0], -8, 3, 6, 0.6, 0, -6, -12, "skare", [1, 3], [3, 4], "Skare"],
    ["nysnö på skare", [0, 0, 6], -8, 3, 6, 0.6, 0, -6, -12, "skare", [3, 7], [4, 9], "Lössnö på skarebotten"],
    ["nästan ingen snö", [0, 0, 1], -5, 2, 4, 0.03, 0, -4, -8, null, [1, 2], [1, 1], "Nästan ingen snö"],
    ["sträng kyla", [0, 0, 0], -22, 1, 3, 0.7, 0, -22, -28, null, [4, 6], [4, 6], "Packad snö"],
    ["tunt snötäcke 30 cm", [0, 0, 10], -6, 2, 5, 0.3, 0, -5, -9, null, [4, 6], [5, 6], "Lössnö"],
    ["blötsnö kring 0°", [0, 0, 10], 0.3, 3, 6, 0.7, 0, 0.3, -2, null, [2, 3], [4, 5], "Blötsnö"],
  ];
  const { ctx, p, fel } = await sida({ forinstall: s => localStorage.setItem("vk-platser", JSON.stringify(s)), arg: SPARAD });
  await p.goto(BAS); await klar(p);
  const ut = await p.evaluate(S => S.map(([namn, ny, t, v, by, djup, regn, tmax, tmin, typ]) => {
    const n = 96, ref = 90, H = { time: [], snowfall: [], temperature_2m: [], wind_speed_10m: [], snow_depth: [], precipitation: [] };
    for (let i = 0; i < n; i++) {
      const alder = ref - i, dygn = alder > 48 ? 0 : alder > 24 ? 1 : 2;
      H.time.push(`t${i}`); H.snowfall.push(alder > 0 && alder <= 72 ? ny[dygn] / 24 : 0);
      H.temperature_2m.push(typ === "skare" && alder > 40 && alder < 60 ? 2 : typ === "tö" ? 3 : t);
      H.wind_speed_10m.push(v); H.snow_depth.push(djup); H.precipitation.push(typ === "tö" && alder <= 24 ? regn / 24 : 0);
    }
    const L = lossnoIndex({ hourly: H }, ref);
    return [L ? L.index : null, snoTyp(L)?.typ, betygDag("Snöskoter", { tmax, tmin, vind: v, by, regn, kod: regn > 0 ? 71 : 2, sno: djup, snofall: typ ? 0 : regn, lossno: L, iso: "2027-01-15" }).betyg];
  }), S.map(x => x.slice(0, 10)));
  S.forEach(([namn, , , , , , , , , , [smin, smax], [bmin, bmax], vantadTyp], k) => {
    const [sno, typ, betyg] = ut[k];
    krav(typ === vantadTyp, `${namn}: snötypen blev "${typ}", väntade "${vantadTyp}"`);
    krav(sno >= smin && sno <= smax, `${namn}: snöindex ${sno}, rimligt är ${smin}–${smax}`);
    krav(betyg >= bmin && betyg <= bmax, `${namn}: skoterbetyg ${betyg}, rimligt är ${bmin}–${bmax}`);
  });
  if (fel.length) problem.push("rimliga betyg: JS-fel " + fel.join(" | "));
  await ctx.close();
}

async function framover() {
  // Framöver-kortet: finns för alla aktiviteter, har en rad per dag, sammanfattningen stämmer med staplarna
  const { ctx, p, fel } = await sida({ bredd: 320, forinstall: s => localStorage.setItem("vk-platser", JSON.stringify(s)), arg: SPARAD });
  await p.goto(BAS); await klar(p);
  for (const akt of ["Bara vädret", "Snöskoter", "Båttur"]) {
    await p.click(`[data-a="${akt}"]`); await klar(p); await p.waitForTimeout(150);
    const k = p.locator(".kort:has(.fram-rad)");
    krav(await k.count() === 1, `${akt}: Framöver-kortet saknas`);
    const r = await k.evaluate(e => ({ rader: e.querySelectorAll(".fram-rad").length, text: e.innerText.replace(/\s+/g, " "), typer: e.querySelectorAll(".fram-typ").length,
      bredd: e.scrollWidth > e.clientWidth + 1 }));
    krav(r.rader >= 7, `${akt}: Framöver har bara ${r.rader} dagar`);
    krav(/Regn lör|Regn [a-zåäö]+ \(ca 3,5 mm\)/i.test(r.text) || r.text.includes("3,5 mm"), `${akt}: regnet syns inte i Framöver`);
    krav(/Snö .+ cm\)/.test(r.text), `${akt}: snön saknas i sammanfattningen`);
    krav(!/NaN|undefined|Infinity/.test(r.text), `${akt}: konstiga värden i Framöver`);
    krav(!r.bredd, `${akt}: Framöver går utanför på smal skärm`);
    krav(akt === "Snöskoter" ? r.typer === r.rader : r.typer === 0, `${akt}: snötyp per dag visas fel (${r.typer} av ${r.rader})`);
  }
  if (fel.length) problem.push("framöver: JS-fel " + fel.join(" | "));
  await ctx.close();
}

async function snoOmrakning() {
  // 1 mm vatten: ca 0,7 cm blöt snö vid plusgrader, ca 1 cm vid -5°, högst 1,2 cm i sträng kyla.
  // Dygnets snö ska vara summan av timmarna, och sparad data får inte räknas om två gånger.
  const { ctx, p, fel } = await sida({ forinstall: s => localStorage.setItem("vk-platser", JSON.stringify(s)), arg: SPARAD });
  await p.goto(BAS); await klar(p);
  const r = await p.evaluate(() => {
    const H = nu.huvud.hourly, d = nu.huvud.daily, i = d.time.indexOf(datumStr(new Date())) + 1, iso = d.time[i];
    const timSum = H.time.reduce((a, t, j) => (t.startsWith(iso) ? a + (H.snowfall[j] || 0) : a), 0);
    const igen = fyllData(JSON.parse(JSON.stringify(nu.huvud)));
    return { plus: snoCm(0.7, 1), minus5: snoCm(0.7, -5), kallt: snoCm(0.7, -25), dag: d.snowfall_sum[i], timSum, igen: igen.daily.snowfall_sum[i] };
  });
  krav(Math.abs(r.plus - 0.7) < 0.01 && Math.abs(r.minus5 - 1.0) < 0.01 && Math.abs(r.kallt - 1.2) < 0.01, `snöomräkningen ger fel (${JSON.stringify(r)})`);
  krav(Math.abs(r.dag - r.timSum) < 0.06, `dygnets snö (${r.dag}) är inte summan av timmarna (${r.timSum})`);
  krav(r.igen === r.dag, `sparad prognos räknas om två gånger (${r.igen} mot ${r.dag})`);
  if (fel.length) problem.push("snöomräkning: JS-fel " + fel.join(" | "));
  await ctx.close();
}

async function fartvindOchMane() {
  // Kyleffekt: -10° och 70 km/h ska kännas som ca -23° (SMHI:s formel). Måne: jämförd med astronomiprogrammet ephem.
  const { ctx, p, fel } = await sida({ forinstall: s => { localStorage.setItem("vk-platser", JSON.stringify(s)); localStorage.setItem("vk-akt", JSON.stringify("Snöskoter")); }, arg: SPARAD });
  await p.goto(BAS); await klar(p);
  const r = await p.evaluate(() => ({
    kyla: kyleffekt(-10, 70), kyla2: kyleffekt(-20, 90), risk: koldRisk(-35).niva,
    mane: [["2026-12-20T19:00:00Z", 46.6, 84.9], ["2026-12-24T01:00:00Z", 47.2, 99.9], ["2027-01-02T20:00:00Z", -47.8, 21.4], ["2027-03-10T18:00:00Z", 12.5, 5.9]]
      .map(([t, hojd, pr]) => [t, manHojd(Date.parse(t), 63.1667, 18.5667) - hojd, manBelysning(Date.parse(t)).andel * 100 - pr]),
  }));
  krav(Math.abs(r.kyla + 23.4) < 0.6, `kyleffekten för -10° och 70 km/h blev ${r.kyla.toFixed(1)}, väntade ca -23`);
  krav(r.kyla2 < -38 && r.risk === 2, `kyleffekt eller köldrisk fel (${r.kyla2.toFixed(1)}, nivå ${r.risk})`);
  for (const [tid, dh, dp] of r.mane) krav(Math.abs(dh) < 1.5 && Math.abs(dp) < 3, `månen ${tid}: höjden fel med ${dh.toFixed(1)}° eller upplyst fel med ${dp.toFixed(1)} %`);
  // Korten: fartvind bara för skoter, månljus på vinterhalvåret för alla
  const har = async sel => (await p.locator(sel).count()) > 0;
  krav(await har(".kortrubrik:has-text('Fartvind på skotern')"), "fartvindskortet saknas för snöskoter");
  krav(await har(".kortrubrik:has-text('Månljus på kvällen')"), "månljuskortet saknas i december");
  const txt = await text(p);
  krav(!/NaN|undefined|Infinity/.test(txt), "konstiga värden i fartvind eller månljus");
  await p.click('[data-a="Båttur"]'); await klar(p);
  krav(!(await har(".kortrubrik:has-text('Fartvind på skotern')")), "fartvindskortet visas för båttur");
  if (fel.length) problem.push("fartvind och måne: JS-fel " + fel.join(" | "));
  await ctx.close();
  // Sommar: inget månljuskort (ljusa nätter)
  const s2 = await sida({ tid: sv("2026-07-15T08:00:00Z"), forinstall: s => localStorage.setItem("vk-platser", JSON.stringify(s)), arg: SPARAD });
  await s2.p.goto(BAS); await klar(s2.p);
  krav(await s2.p.locator(".kortrubrik:has-text('Månljus på kvällen')").count() === 0, "månljuskortet visas mitt i sommaren");
  await s2.ctx.close();
}

async function motorvarmare() {
  // Rutan finns inte från början, och inte i någon annans telefon. Slås på med "motorvärmare" i platsrutan
  // eller #motorvarmare i länken. Kl 06:00 svensk tid och avfärd 07:00 vid ca -10° ger "Slå på kl. 06:00" (1 timme).
  const tid = sv("2026-12-17T04:00:00Z");
  const { ctx, p, fel } = await sida({ tid, forinstall: s => localStorage.setItem("vk-platser", JSON.stringify(s)), arg: SPARAD });
  await p.goto(BAS); await klar(p);
  krav(await p.locator("#mv-kort").count() === 0, "motorvärmarrutan syns utan att den är påslagen");
  await p.fill("#plats", "motorvärmare"); await p.press("#plats", "Enter"); await p.waitForTimeout(600);
  krav(await p.locator("#mv-kort").count() === 1, "motorvärmarrutan kom inte fram med \"motorvärmare\" i platsrutan");
  krav((await p.inputValue("#plats")) === "Köpmanholmen", "platsrutan återställdes inte efter motorvärmare");
  const r = await p.evaluate(() => { const H = nu.huvud.hourly, i = H.time.indexOf(datumStr(new Date()) + "T07:00"); return { t: H.temperature_2m[i], txt: document.getElementById("mv-kort").innerText }; });
  const vantat = r.t >= 10 ? "Behövs inte" : r.t >= 0 ? "06:40" : r.t > -15 ? "06:00" : "05:30";
  krav(r.txt.includes(vantat), `motorvärmaren vid ${r.t.toFixed(1)}° visar fel tid: ${r.txt.split("\n").slice(1, 3).join(" ")}`);
  // Ändrad avfärdstid sparas
  await p.fill("#mv-tid", "08:30"); await p.dispatchEvent("#mv-tid", "change"); await p.waitForTimeout(300);
  krav((await p.evaluate(() => JSON.parse(localStorage.getItem("vk-mv")).tid)) === "08:30", "avfärdstiden sparades inte");
  // Följer inte med när man delar prognosen eller i säkerhetskopian
  await p.click("[data-dela]"); const delat = await p.evaluate(() => navigator.clipboard.readText()).catch(() => "");
  krav(!/otorvärm/.test(delat), "motorvärmaren följde med i den delade prognosen");
  await p.click("#flik-karta"); await p.waitForTimeout(800); await p.locator("summary", { hasText: "Säkerhetskopiera" }).click();
  await p.click("[data-backup-kopiera]"); await p.waitForTimeout(300);
  const kopia = await p.evaluate(() => navigator.clipboard.readText()).catch(() => "");
  krav(kopia.includes("Väderkoll"), "säkerhetskopian gick inte att kopiera i testet");
  krav(!/vk-mv|otorvärm/.test(kopia), "motorvärmaren följde med i säkerhetskopian");
  await p.click("#flik-vader");
  await p.click("[data-mv-av]"); await p.waitForTimeout(300);
  krav(await p.locator("#mv-kort").count() === 0, "motorvärmaren gick inte att stänga av");
  if (fel.length) problem.push("motorvärmare: JS-fel " + fel.join(" | "));
  await ctx.close();
  // Länken med #motorvarmare slår på den, och en vanlig länk gör det inte i en annan telefon
  const s2 = await sida({ tid, forinstall: s => localStorage.setItem("vk-platser", JSON.stringify(s)), arg: SPARAD });
  await s2.p.goto(BAS + "#motorvarmare"); await klar(s2.p);
  krav(await s2.p.locator("#mv-kort").count() === 1 && !(await s2.p.evaluate(() => location.hash)), "#motorvarmare i länken slog inte på rutan eller låg kvar i länken");
  await s2.ctx.close();
}

(async () => {
  b = await chromium.launch();
  for (const [namn, fn] of [["trasig sparad data", trasigData], ["konstiga namn", konstigaNamn], ["smal skärm", smalSkarm], ["tider på dygnet", tiderPaDygnet],
    ["annan tidszon", annanTidszon], ["årstider", arstider], ["helgen", helgen], ["knappen", knappenFastnarInte], ["gammal prognos", gammalPrognos],
    ["säkerhetskopia och turlogg", sakerhetskopia], ["kontrast och tryckytor", kontrastOchTryckytor], ["vald plats och skrivande", valdPlatsOchSkrivande], ["snödjupskoder", snodjupKoder], ["snödjup manuell station", snodjupManuell], ["lössnö i betyget", lossnoIBetyget], ["samma svar överallt", sammaSvar], ["vatten efter årstid", vattenEfterArstid], ["rimliga betyg", rimligaBetyg], ["framöver", framover], ["snöomräkning", snoOmrakning], ["fartvind och måne", fartvindOchMane], ["motorvärmare", motorvarmare]]) {
    if (process.env.VK_TEST && !namn.includes(process.env.VK_TEST)) continue;
    try { await fn(); } catch (e) { problem.push(`${namn}: testet kraschade: ${e.message.split("\n")[0]}`); }
  }
  await b.close(); rapport("kantfall", problem);
})().catch(e => { console.log("FEL: testet kraschade: " + e.message); process.exitCode = 1; });
