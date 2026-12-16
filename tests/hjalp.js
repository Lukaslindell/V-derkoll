// Gemensamt för testerna: fejkade vädertjänster och kartbiblioteket från en lokal kopia.
const fs = require("fs"); const path = require("path"); const M = require("./mock.js");
const LDIR = path.join(__dirname, ".leaflet/package/dist/");
const BAS = process.env.VK_URL || "http://localhost:8765/";
async function rutter(ctx, svar = {}) {
  await ctx.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/leaflet/, r => { const css = r.request().url().endsWith(".css"); r.fulfill({ status: 200, contentType: css ? "text/css" : "application/javascript", body: fs.readFileSync(LDIR + (css ? "leaflet.css" : "leaflet.js")) }); });
  await ctx.route(/tile\.openstreetmap\.org|opentopomap|arcgisonline/, r => r.abort());
  await ctx.route(/api\.met\.no/, r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(svar.yr !== undefined ? svar.yr : M.yrDirekt()) }));
  await ctx.route(/vmaapi\.sr\.se/, r => r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(svar.vma !== undefined ? svar.vma : M.vma()) }));
  await ctx.route(/open-meteo\.com|smhi\.se|swpc|fonts\.g/, r => {
    const u = r.request().url(); if (/fonts/.test(u)) return r.abort();
    if (u.includes("hourly=snowfall,temperature_2m,wind_speed_10m,snow_depth")) { const n = new URL(u).searchParams.get("latitude").split(",").length; return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(Array.from({ length: n }, (_, k) => ({ elevation: k % 7 > 4 ? 0 : 200, hourly: M.huvud().hourly }))) }); }
    const typ = u.includes("geocoding") ? "geo" : u.includes("temperature_2m_mean") ? "is" : u.includes("minutely_15") ? "kvart" : u.includes("marine") ? "hav" : u.includes("models=") ? "modeller" : u.includes("metfcst") ? "smhiprognos" : u.includes("metobs") ? "snoobs" : u.includes("smhi") ? "smhi" : u.includes("noaa") ? "kp" : "huvud";
    const s = svar[typ];
    if (s === "fel") return r.fulfill({ status: 500, body: "fel" });
    if (s === "nere") return r.abort();
    const body = s !== undefined ? s : typ === "geo" ? M.geo() : typ === "is" ? M.is() : typ === "kvart" ? { minutely_15: M.kvart() } : typ === "hav" ? M.hav() : typ === "modeller" ? M.modeller(u) : typ === "smhiprognos" ? M.smhiPrognos() : typ === "snoobs" ? M.snoObs(u) : typ === "smhi" ? M.varningar() : typ === "kp" ? M.kp() : M.huvud();
    r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) });
  });
}
function rapport(namn, problem) {
  if (problem.length) { console.log(`FEL i ${namn}:\n- ` + problem.join("\n- ")); process.exitCode = 1; }
  else console.log(`OK: ${namn}`);
}
module.exports = { M, rutter, rapport, BAS };
