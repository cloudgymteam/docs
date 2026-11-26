# cloudgym-api-docs

Static Swagger UI for the Cloud Gym API, published with GitHub Pages from `main`.

## Updating openapi.json

Locally, from a file exported from the API:

```
node scripts/update-openapi.mjs path\to\openapi.json
```

From the running API, logging in with a standard user that can read `/v3/api-docs`:

```
$env:API_LOGIN_USER = "<user>"
$env:API_LOGIN_PASSWORD = "<password>"
node scripts/update-openapi.mjs https://<api-host>/v3/api-docs
```

The script replaces `servers` with the `{baseUrl}` variable and refuses to write if the API host appears in the output.

## Automation

The workflow `.github/workflows/update-openapi.yml` runs the script and commits `openapi.json` when it changes. It runs on manual dispatch or on a `repository_dispatch` event of type `openapi-updated`.

Repository secrets required:
- `API_OPENAPI_URL`: full URL of `/v3/api-docs` on the API.
- `API_LOGIN_USER` and `API_LOGIN_PASSWORD`: credentials of a standard user, used to log in on `/auth/token` and read the spec.