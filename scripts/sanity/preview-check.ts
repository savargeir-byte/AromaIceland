/**
 * Checks authenticated draft preview on a deployment (default: the Vercel URL):
 * creates a short-lived preview secret (as the Presentation tool does), enables
 * draft mode with it, reads one page in preview, exits preview and deletes the
 * secret. Writes no content. Tokens come from the environment, never printed.
 *
 *   SANITY_API_WRITE_TOKEN=… node --use-system-ca --import tsx scripts/sanity/preview-check.ts [--base URL]
 */
import { createClient } from "next-sanity";
import { createPreviewSecret } from "@sanity/preview-url-secret/create-secret";

const args = process.argv.slice(2);
const BASE = args.includes("--base")
  ? args[args.indexOf("--base") + 1]!
  : "https://aroma-iceland.vercel.app";
const token = process.env.SANITY_API_WRITE_TOKEN?.trim();
if (!token) throw new Error("Set SANITY_API_WRITE_TOKEN (never printed).");
const client = createClient({
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "iwtlvc0i",
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET || "production",
  apiVersion: "2025-10-01",
  useCdn: false,
  token,
});

async function main() {
  const { secret } = await createPreviewSecret(
    client as unknown as Parameters<typeof createPreviewSecret>[0],
    "aroma-preview-check",
    "/studio",
  );
  try {
    const enable = await fetch(
      `${BASE}/api/draft-mode/enable?sanity-preview-secret=${encodeURIComponent(secret)}&sanity-preview-pathname=/is`,
      { redirect: "manual" },
    );
    const jar = enable.headers
      .getSetCookie()
      .map((c) => c.split(";")[0])
      .join("; ");
    console.log(
      `enable: HTTP ${enable.status}, location ${enable.headers.get("location")}, draft cookie ${jar.includes("__prerender_bypass") ? "set" : "NOT set"}`,
    );
    const page = await fetch(`${BASE}/is`, { headers: { Cookie: jar } });
    console.log(
      `preview page: HTTP ${page.status}, x-robots-tag "${page.headers.get("x-robots-tag")}", cache-control "${page.headers.get("cache-control")}"`,
    );
    const disable = await fetch(`${BASE}/api/draft-mode/disable?redirect=/is`, {
      headers: { Cookie: jar },
      redirect: "manual",
    });
    console.log(`exit preview: HTTP ${disable.status}`);
  } finally {
    await client.delete({
      query: '*[_type == "sanity.previewUrlSecret" && secret == $s]',
      params: { s: secret },
    });
    console.log("preview secret deleted");
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
