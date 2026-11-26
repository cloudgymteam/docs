// Fetches the API OpenAPI document and writes openapi.json without exposing the API host.
// Usage: node scripts/update-openapi.mjs <url-or-file>
// Optional env: API_TOKEN (Bearer token sent when the source is a URL).
import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const OUTPUT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "openapi.json");
const source = process.argv[2];

if (!source) {
  console.error("Usage: node scripts/update-openapi.mjs <url-or-file>");
  process.exit(1);
}

const isUrl = /^https?:\/\//.test(source);

async function load() {
  if (!isUrl) return JSON.parse(await readFile(source, "utf8"));

  const headers = { Accept: "application/json" };
  if (process.env.API_TOKEN) headers.Authorization = `Bearer ${process.env.API_TOKEN}`;

  const res = await fetch(source, { headers });
  if (!res.ok) throw new Error(`Failed to fetch ${source}: HTTP ${res.status}`);
  return res.json();
}

const spec = await load();

// Replace servers with a user-typed variable, matching the Swagger UI "Try it out" setup.
spec.servers = [
  {
    url: "{baseUrl}",
    description: "Enter the API base URL",
    variables: {
      baseUrl: {
        default: "",
        description: "Base URL of the API, without trailing slash. Example: https://your-api-host",
      },
    },
  },
];

const text = JSON.stringify(spec, null, 2) + "\n";

// Abort if the API host from the source URL leaks into the published file.
const hosts = new Set();
if (isUrl) {
  const url = new URL(source);
  hosts.add(url.host);
  hosts.add(url.hostname);
}
for (const host of hosts) {
  if (text.includes(host)) {
    throw new Error(`Refusing to write: output contains API host "${host}"`);
  }
}

await writeFile(OUTPUT, text);
console.log(`Wrote openapi.json with ${Object.keys(spec.paths ?? {}).length} paths`);
