// Envía UN borrador a la bandeja de TikTok (sin música: se elige en la app). Los registros son públicos: sin claves ni identificadores.
import fs from "node:fs";
const key = process.env.BUNDLE_API_KEY;
if (!key) throw new Error("Falta el secreto BUNDLE_API_KEY");

async function api(ruta, opciones = {}) {
  const r = await fetch("https://api.bundle.social/api/v1" + ruta, {
    ...opciones,
    headers: { "x-api-key": key, ...(opciones.headers ?? {}) },
  });
  const texto = await r.text();
  if (!r.ok) throw new Error(`${ruta.split("?")[0]} -> ${r.status}: ${texto.slice(0, 600)}`);
  return JSON.parse(texto);
}

const res = await api("/team");
const equipo = (Array.isArray(res) ? res : res.items)[0];

const form = new FormData();
form.append("teamId", equipo.id);
form.append("file", new Blob([fs.readFileSync("preparadas/borrador.jpg")], { type: "image/jpeg" }), "prueba.jpg");
const subida = await api("/upload/", { method: "POST", body: form });

const post = await api("/post", {
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify({
    teamId: equipo.id,
    title: "Borrador Marco Aurelio",
    postDate: new Date().toISOString(),
    status: "SCHEDULED",
    socialAccountTypes: ["TIKTOK"],
    data: {
      TIKTOK: {
        type: "IMAGE",
        text: "Marco Aurelio. #estoicismo #marcoaurelio #disciplina #crecimientopersonal",
        uploadIds: [subida.id],
        privacy: "PUBLIC_TO_EVERYONE",
        uploadToDraft: true,
      },
    },
  }),
});
console.log("Creado. Estado:", post.status);

for (let i = 0; i < 30; i++) {
  await new Promise((r) => setTimeout(r, 10000));
  const p = await api(`/post/${post.id}`);
  console.log("Estado:", p.status);
  if (["POSTED", "ERROR", "REVIEW"].includes(p.status)) {
    const errores = JSON.stringify(p.errorsVerbose ?? p.errors ?? null).replaceAll(equipo.id, "***");
    if (p.status !== "POSTED") { console.log("Detalle:", errores.slice(0, 800)); process.exitCode = 1; }
    const enlace = p.externalData?.TIKTOK?.permalink;
    if (enlace) console.log("Enlace:", enlace);
    break;
  }
}
