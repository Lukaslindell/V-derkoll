// Alla aktiviteter x alla dagar x ljust/mörkt: JS-fel, NaN/undefined och sidscroll i sidled.
const { chromium } = require("playwright"); const { M, rutter, rapport, BAS } = require("./hjalp.js");
const AKT = ["Bara vädret", "Snöskoter", "Skidor", "Båttur", "Vattenskoter", "Wakeboard", "Segling", "Fiske", "Jobba utomhus", "Hundpromenad"];
const PER = ["Idag", "Imorgon", "Helgen", "7 dagar"];
(async () => {
  const b = await chromium.launch(); const problem = [];
  for (const tema of ["light", "dark"]) {
    globalThis.MOCK_HOJD = 650;
    const ctx = await b.newContext({ viewport: { width: 375, height: 800 }, serviceWorkers: "block", colorScheme: tema });
    await rutter(ctx);
    const p = await ctx.newPage(); const fel = []; p.on("pageerror", e => fel.push(e.message));
    await p.addInitScript(() => { try { localStorage.setItem("vk-sedd-version", JSON.stringify("x")); localStorage.setItem("vk-platser", JSON.stringify([{ namn: "Köpmanholmen", lat: 63.1667, lon: 18.5667, admin: "Örnsköldsvik" }])); localStorage.setItem("vk-lae", JSON.stringify([{ namn: "Viken", oppen: [false, false, false, false, false, true, true, false] }])); } catch (e) {} });
    await p.goto(BAS); await p.waitForSelector("#stampel:not(:has(.snurr))", { timeout: 30000 });
    for (const a of AKT) for (const per of PER) {
      await p.click(`[data-a="${a}"]`); await p.click(`[data-p="${per}"]`); await p.waitForTimeout(120);
      const r = await p.evaluate(() => {
        const t = document.getElementById("resultat").innerText;
        const breda = [...document.querySelectorAll("#resultat *")].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1 && !e.closest(".timmar,.segel,.vecka,.leaflet-container,.kvart,.lankar")).length;
        return { nan: /NaN|undefined|\[object|Infinity/.test(t), bred: document.documentElement.scrollWidth > window.innerWidth + 1, breda, fel: t.includes("Prognosen gick inte att visa") };
      });
      if (r.nan || r.bred || r.breda || r.fel) problem.push(`${tema} ${a} ${per}: ${r.nan ? "NaN/undefined i texten " : ""}${r.bred || r.breda ? "sidan går utanför skärmen " : ""}${r.fel ? "prognosen kraschade" : ""}`);
    }
    for (const f of ["karta", "turer", "hamn", "nytt", "vader"]) { await p.click("#flik-" + f); await p.waitForTimeout(150); if (await p.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1)) problem.push(`${tema} fliken ${f} går utanför skärmen`); }
    if (fel.length) problem.push(`${tema} JS-fel: ${[...new Set(fel)].join(" | ")}`);
    await ctx.close();
  }
  await b.close(); rapport("alla aktiviteter och dagar", problem);
})().catch(e => { console.log("FEL: testet kraschade: " + e.message); process.exitCode = 1; });
