// Fetches the API OpenAPI document and writes openapi.json without exposing the API host.
// Usage: node scripts/update-openapi.mjs <url-or-file>
// Optional env when the source is a URL: API_LOGIN_USER and API_LOGIN_PASSWORD (standard user).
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

// Logs in with Basic auth on /auth/token and returns the access_token.
async function login(origin, user, password) {
  const basic = Buffer.from(`${user}:${password}`).toString("base64");
  const res = await fetch(`${origin}/auth/token`, {
    method: "POST",
    headers: {
      Authorization: `Basic ${basic}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({ grantType: "password" }),
  });
  if (!res.ok) throw new Error(`Login failed: HTTP ${res.status}`);

  const json = await res.json();
  if (!json.access_token) throw new Error("Login response has no access_token");
  return json.access_token;
}

async function load() {
  if (!isUrl) return JSON.parse(await readFile(source, "utf8"));

  const headers = { Accept: "application/json" };
  const user = process.env.API_LOGIN_USER;
  const password = process.env.API_LOGIN_PASSWORD;
  if (user && password) {
    const token = await login(new URL(source).origin, user, password);
    headers.Authorization = `Bearer ${token}`;
  }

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
