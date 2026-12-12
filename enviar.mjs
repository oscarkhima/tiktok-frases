// Manda las imágenes de la carpeta "imagenes" a la cola de Buffer (TikTok).
import fs from "node:fs";
import XLSX from "xlsx";

const env = (k) => process.env[k] ?? "";
if (!env("BUFFER_API_KEY")) throw new Error("Falta el secreto BUFFER_API_KEY en GitHub");
const TEXTO_POR_DEFECTO = "#estoicismo #frases #crecimientopersonal #motivacion";

async function buffer(query) {
  const r = await fetch("https://api.buffer.com", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env("BUFFER_API_KEY")}`,
    },
    body: JSON.stringify({ query }),
  });
  const j = await r.json();
  if (!r.ok || j.errors) throw new Error("Buffer: " + JSON.stringify(j.errors ?? j));
  return j.data;
}

async function canalTikTok() {
  if (env("BUFFER_CHANNEL_ID")) return env("BUFFER_CHANNEL_ID");
  const { account } = await buffer(`query { account { organizations { id } } }`);
  for (const org of account.organizations) {
    const { channels } = await buffer(
      `query { channels(input: { organizationId: ${JSON.stringify(org.id)} }) { id service } }`,
    );
    const c = channels.find((x) => x.service === "tiktok");
    if (c) return c.id;
  }
  throw new Error("No hay ningún canal de TikTok conectado en Buffer");
}

const textos = new Map();
if (fs.existsSync("textos.xlsx")) {
  const wb = XLSX.read(fs.readFileSync("textos.xlsx"));
  for (const f of XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]])) {
    if (f.archivo && f.descripcion) textos.set(String(f.archivo).trim(), String(f.descripcion));
  }
}

const enviadas = JSON.parse(fs.readFileSync("enviadas.json", "utf8"));
const pendientes = fs.readdirSync("imagenes").sort()
  .filter((n) => /\.(jpe?g|png|webp)$/i.test(n) && !enviadas.includes(n));

if (pendientes.length) {
  const canal = await canalTikTok();
  // "notification" = te avisa y publicas tú; "automatic" = se publica solo
  const modo = env("MODO") === "automatic" ? "automatic" : "notification";
  const base = `https://raw.githubusercontent.com/${env("GITHUB_REPOSITORY")}/${env("GITHUB_REF_NAME")}/imagenes/`;

  for (const nombre of pendientes) {
    const { createPost } = await buffer(`mutation { createPost(input: {
      text: ${JSON.stringify(textos.get(nombre) ?? TEXTO_POR_DEFECTO)},
      channelId: ${JSON.stringify(canal)},
      schedulingType: ${modo},
      mode: addToQueue,
      assets: [{ image: { url: ${JSON.stringify(base + encodeURIComponent(nombre))} } }]
    }) {
      ... on PostActionSuccess { post { id } }
      ... on MutationError { message }
    } }`);
    if (!createPost.post) {
      console.log("Buffer no admite más:", createPost.message); // normalmente: cola llena
      break;
    }
    enviadas.push(nombre);
    // se guarda tras cada envío para no repetir si algo falla después
    fs.writeFileSync("enviadas.json", JSON.stringify(enviadas, null, 2));
    console.log("Encolada:", nombre);
  }
}
