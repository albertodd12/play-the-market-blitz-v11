// Server lokal nol-dependensi: statis + proxy harga/health.
// Kenapa proxy: browser di host ini tidak bisa egress langsung
// (ERR_TUNNEL_CONNECTION_FAILED teruji 14 Des 2026), sedangkan Node bisa.
// Proxy ini juga menghindari CORS/rate-limit saat demo. Harga tetap NYATA
// dari API publik yang sama; respons menyebut sumbernya apa adanya.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT || 5173);
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript",
  ".mjs": "text/javascript", ".md": "text/markdown", ".png": "image/png", ".json": "application/json" };

const PRICE_SOURCES = [
  { name: "Coinbase", url: "https://api.coinbase.com/v2/prices/SOL-USD/spot",
    parse: (j) => parseFloat(j?.data?.amount) },
  { name: "Kraken", url: "https://api.kraken.com/0/public/Ticker?pair=SOLUSD",
    parse: (j) => parseFloat(j?.result?.SOLUSD?.c?.[0]) },
  { name: "CoinGecko", url: "https://api.coingecko.com/api/v3/simple/price?ids=solana&vs_currencies=usd",
    parse: (j) => parseFloat(j?.solana?.usd) },
];

async function fetchPrice() {
  for (const src of PRICE_SOURCES) {
    try {
      const res = await fetch(src.url, { signal: AbortSignal.timeout(4000) });
      if (!res.ok) continue;
      const price = src.parse(await res.json());
      if (Number.isFinite(price) && price > 0)
        return { price, source: `${src.name} (via server lokal)`, simulated: false };
    } catch { /* sumber berikutnya */ }
  }
  return null;
}

async function fetchErHealth() {
  const endpoint = "https://devnet-as.magicblock.app";
  try {
    const res = await fetch(endpoint, {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "getHealth" }),
      signal: AbortSignal.timeout(5000),
    });
    const json = await res.json();
    return { ok: json?.result === "ok", endpoint };
  } catch (err) {
    return { ok: false, endpoint, error: String(err) };
  }
}

createServer(async (req, res) => {
  const pathname = new URL(req.url, "http://x").pathname;
  if (pathname === "/api/price" || pathname === "/api/er-health") {
    const data = pathname === "/api/price" ? await fetchPrice() : await fetchErHealth();
    res.writeHead(data ? 200 : 502, { "Content-Type": "application/json" });
    return res.end(JSON.stringify(data ?? { error: "semua sumber harga gagal" }));
  }
  try {
    const path = normalize(decodeURIComponent(pathname));
    const file = join(root, path === "/" ? "index.html" : path);
    if (!file.startsWith(root)) throw new Error("forbidden");
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": types[extname(file)] || "application/octet-stream" });
    res.end(body);
  } catch {
    res.writeHead(404); res.end("not found");
  }
}).listen(port, () => console.log(`Play the Market: http://localhost:${port}`));
