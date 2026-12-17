// Bygger fejkdata som liknar vädertjänsternas svar. Tiderna är i svensk tid, som hos Open-Meteo.
// globalThis.MOCK_NU kan sättas till en annan tidpunkt (ms) för att testa t.ex. sommar eller en lördag.
const nuMs = () => globalThis.MOCK_NU ?? Date.now();
function datum(d) { return d.toLocaleDateString("sv-SE", { timeZone: "Europe/Stockholm" }); }
const SV = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Stockholm", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
function svText(d) { const p = {}; for (const x of SV.formatToParts(d)) p[x.type] = x.value; return `${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}`; }
function dagar(past, antal) { const ut = []; const b = new Date(nuMs()); b.setDate(b.getDate() - past); for (let i = 0; i < antal; i++) { const d = new Date(b); d.setDate(d.getDate() + i); ut.push(datum(d)); } return ut; }
function timmar(ds) { const t = []; ds.forEach(d => { for (let h = 0; h < 24; h++) t.push(`${d}T${String(h).padStart(2, "0")}:00`); }); return t; }
exports.huvud = () => {
  const ds = dagar(7, 16), n = ds.length, f = (a, s = 3) => Array.from({ length: n }, (_, i) => a + (i % s));
  const ht = timmar(ds);
  return {
    elevation: globalThis.MOCK_HOJD ?? 20,
    current: { temperature_2m: -6, apparent_temperature: -11, wind_speed_10m: 4, wind_gusts_10m: 9, weather_code: 3 },
    hourly: (() => {
      const nu = nuMs(), alder = t => (nu - new Date(t).getTime()) / 3600e3;
      const tt = globalThis.MOCK_TO ? ht.map(t => (alder(t) > 40 && alder(t) < 50 ? 2 : -9)) : ht.map(t => -9 + 3 * Math.sin((+t.slice(11, 13) - 9) / 24 * 2 * Math.PI));
      return { time: ht, snow_depth: ht.map((t, k) => 0.30 + 0.12 * Math.min(1, k / (ht.length * 0.5))), cloud_cover: ht.map(() => 30), cape: ht.map(() => 0), temperature_2m: tt,
        apparent_temperature: tt.map(x => x - 5), weather_code: ht.map(t => (alder(t) > 12 && alder(t) < 36 ? 73 : 2)),
        wind_direction_10m: ht.map(t => (+t.slice(11, 13) < 22 ? 225 : 10)),
        wind_speed_10m: ht.map(t => { const h = +t.slice(11, 13); return h < 12 ? 3 : h < 16 ? 9 : 5; }), wind_gusts_10m: ht.map(t => { const h = +t.slice(11, 13); return h < 12 ? 6 : h < 16 ? 15 : 9; }),
        // Snöfall: ett dygn bakåt som förut, och framåt lite snö på morgnarna varje dag (som i dygnsvärdena)
        snowfall: ht.map(t => (globalThis.MOCK_TO ? 0 : alder(t) > 12 && alder(t) < 36 ? 0.8 : alder(t) < -24 && +t.slice(11, 13) >= 3 && +t.slice(11, 13) < 8 ? 0.4 : 0)), precipitation: ht.map(t => (!globalThis.MOCK_TO && alder(t) > 12 && alder(t) < 36 ? 0.6 : 0)) };
    })(),
    daily: { time: ds, temperature_2m_max: f(-4), temperature_2m_min: f(-12), apparent_temperature_max: f(-8), apparent_temperature_min: f(-17),
      precipitation_sum: f(0.5), wind_speed_10m_max: f(4), wind_gusts_10m_max: f(9), wind_direction_10m_dominant: f(200), weather_code: f(71),
      snowfall_sum: f(2), precipitation_probability_max: f(30), uv_index_max: f(0.2),
      rain_sum: ds.map((_, i) => (i === 10 ? 3.5 : 0)), sunshine_duration: ds.map((_, i) => 3600 * (i % 4)), daylight_duration: ds.map(() => 4.8 * 3600) },
  };
};
exports.modeller = (url) => {
  const ids = new URL(url).searchParams.get("models").split(",");
  const ds = dagar(0, 9); const daily = { time: ds };
  ids.forEach((id, k) => { daily[`temperature_2m_max_${id}`] = ds.map(() => -4 + k * 0.4); daily[`temperature_2m_min_${id}`] = ds.map(() => -12); daily[`wind_speed_10m_max_${id}`] = ds.map(() => 4); daily[`precipitation_sum_${id}`] = ds.map(() => 0.4); });
  return { daily };
};
exports.hav = () => { const ds = dagar(0, 9), ht = timmar(ds); return { daily: { time: ds, wave_height_max: ds.map(() => 0.5) }, hourly: { time: ht, wave_height: ht.map(() => 0.4), sea_surface_temperature: ht.map(() => 3.1), sea_level_height_msl: ht.map(() => -0.08) } }; };
exports.geo = () => ({ results: [{ name: "Köpmanholmen", latitude: 63.1667, longitude: 18.5667, admin1: "Västernorrland", admin2: "Örnsköldsvik", country: "Sverige", country_code: "SE" }] });
exports.varningar = () => {
  const start = new Date(nuMs() - 3600e3).toISOString(), slut = new Date(nuMs() + 20 * 3600e3).toISOString();
  return [
    { id: 1, event: { sv: "Vind", en: "Wind", code: "WIND" }, warningAreas: [{ warningLevel: { code: "ORANGE", sv: "Orange", en: "Orange" }, eventDescription: { sv: "Mycket kraftiga vindbyar", en: "Very strong gusts" }, areaName: { sv: "Höga kusten" }, approximateStart: start, approximateEnd: slut,
      area: { type: "FeatureCollection", features: [{ type: "Feature", geometry: { type: "Polygon", coordinates: [[[18.0, 62.8], [19.2, 62.8], [19.2, 63.5], [18.0, 63.5], [18.0, 62.8]]] } }] } }] },
    { id: 2, event: { sv: "Snö", code: "SNOW" }, warningAreas: [{ warningLevel: { code: "YELLOW" }, eventDescription: { sv: "Snöfall" }, areaName: { sv: "Skåne" }, approximateStart: start, approximateEnd: slut,
      area: { type: "Feature", geometry: { type: "Polygon", coordinates: [[[12.5, 55.3], [14.5, 55.3], [14.5, 56.5], [12.5, 56.5], [12.5, 55.3]]] } } }] },
    { id: 3, event: { sv: "Gammal" }, warningAreas: [{ warningLevel: { code: "RED" }, eventDescription: { sv: "Ska inte synas" }, approximateEnd: new Date(nuMs() - 3600e3).toISOString(),
      area: { type: "Feature", geometry: { type: "Polygon", coordinates: [[[18.0, 62.8], [19.2, 62.8], [19.2, 63.5], [18.0, 63.5], [18.0, 62.8]]] } } }] },
  ];
};
exports.kp = () => { const r = [["time_tag", "kp", "observed", "noaa_scale"]]; for (let h = -6; h < 30; h += 3) { const d = new Date(nuMs() + h * 3600e3); r.push([d.toISOString().slice(0, 19).replace("T", " "), "3.67", "predicted", null]); } return r; };

exports.kvart = () => {
  const b = Math.floor(nuMs() / 900e3) * 900e3 - 900e3; // senaste hela kvarten, minus en
  const time = [], precipitation = [], snowfall = [], temperature_2m = [];
  for (let k = 0; k < 27; k++) {
    time.push(svText(new Date(b + k * 900e3)));
    const pa = k >= 3 && k <= 9 ? 0.3 : 0;
    precipitation.push(pa); snowfall.push(pa ? 0.2 : 0); temperature_2m.push(-3);
  }
  return { time, precipitation, snowfall, temperature_2m };
};

exports.is = () => {
  const ds = dagar(60, 61);
  return { daily: { time: ds, temperature_2m_mean: ds.map((_, i) => (i < 20 ? 1 : -8)), temperature_2m_max: ds.map((_, i) => (i === 57 ? 1.5 : i < 20 ? 3 : -4)), rain_sum: ds.map(() => 0) } };
};

// SMHI:s prognos (snow1g): timvärden i UTC de närmaste 3 dygnen
exports.smhiPrognos = () => {
  const b = Math.floor(nuMs() / 3600e3) * 3600e3, timeSeries = [];
  for (let k = 1; k <= 72; k++) timeSeries.push({ time: new Date(b + k * 3600e3).toISOString().slice(0, 19) + "Z", data: { air_temperature: -7 + (k % 5), wind_speed: 3, precipitation_amount_mean: 0.1, precipitation_frozen_part: 100 } });
  return { timeSeries };
};
// SMHI:s snödjupsmätningar: stationslista och senaste dygnets värde
exports.snoObs = (url) => /parameter\/(19|20)\/station\//.test(url)
  ? { value: dagar(10, 10).map(d => ({ ref: d, value: url.includes("/parameter/20/") ? "-4.0" : "-12.0", quality: "G" })) }
  : url.includes("/station/")
  ? { value: [{ date: nuMs() - 3 * 3600e3, value: "0.62", quality: "G" }] }
  : { station: [{ id: 137220, name: "Testbyn", latitude: 63.25, longitude: 18.5, active: true }, { id: 1, name: "Långtbort", latitude: 59, longitude: 15, active: true }] };

// YR direkt (MET Norway locationforecast): timvärden de närmaste 3 dygnen
exports.yrDirekt = () => {
  const b = Math.floor(nuMs() / 3600e3) * 3600e3, timeseries = [];
  for (let k = 0; k < 72; k++) timeseries.push({ time: new Date(b + k * 3600e3).toISOString().slice(0, 19) + "Z", data: { instant: { details: { air_temperature: -8 + (k % 4), wind_speed: 2.5 } }, next_1_hours: { details: { precipitation_amount: 0.1 } } } });
  return { properties: { timeseries } };
};
// VMA från Sveriges Radio: ett test-VMA för Örnsköldsvik och ett för Skåne
exports.vma = () => ({ alerts: [
  { status: "Actual", msgType: "Alert", sent: new Date(nuMs()).toISOString(), info: [{ headline: "Testlarm Örnsköldsvik", description: "Gå inomhus och stäng fönster.", area: [{ areaDesc: "Örnsköldsviks kommun (Västernorrlands län)" }] }] },
  { status: "Actual", msgType: "Alert", info: [{ headline: "Ska inte synas", area: [{ areaDesc: "Malmö kommun (Skåne län)" }] }] },
  { status: "Actual", msgType: "Alert", info: [{ headline: "Sundsvall ska inte synas", area: [{ areaDesc: "Sundsvalls kommun (Västernorrlands län)", geocode: [{ valueName: "Kommun", value: "2281" }] }] }] },
] });

// Sparade prognoser för de senaste dagarna: SMHI har prickat rätt, NOAA har missat med 3 grader
exports.trfLogg = () => { const prog = {}; for (const d of dagar(8, 7)) prog[d] = { smhi: [-4.2, -12.1], gfs_seamless: [-1, -15], metno_seamless: [-5, -11] }; return { "63.17,18.57": { prog } }; };
