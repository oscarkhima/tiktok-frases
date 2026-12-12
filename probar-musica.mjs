// Comprobación de solo lectura: ¿bundle.social devuelve música para TikTok?
// Los registros del repositorio son públicos: no se imprimen claves ni identificadores.
const key = process.env.BUNDLE_API_KEY;
if (!key) throw new Error("Falta el secreto BUNDLE_API_KEY");

async function get(ruta) {
  const r = await fetch("https://api.bundle.social/api/v1" + ruta, { headers: { "x-api-key": key } });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${ruta.split("?")[0]} -> ${r.status}: ${texto.slice(0, 300)}`);
  return JSON.parse(texto);
}

const res = await get("/team");
const equipos = Array.isArray(res) ? res : res.items ?? [];
console.log("Equipos:", equipos.length);

for (const e of equipos) {
  const cuentas = e.socialAccounts ?? (await get(`/team/${e.id}`)).socialAccounts ?? [];
  console.log("Cuentas conectadas:", cuentas.map((c) => c.type).join(", ") || "ninguna");
  try {
    const lista = await get(`/misc/tiktok/cml/trending-list?teamId=${e.id}&countryCode=ES&dateRange=7DAY&genre=POP`);
    console.log("Canciones disponibles:", lista.length);
    for (const t of lista.slice(0, 10)) console.log(`- ${t.commercial_music_name} (${t.artist})`);
  } catch (err) {
    console.log("No se pudo leer la música:", err.message.replaceAll(e.id, "***"));
  }
}
