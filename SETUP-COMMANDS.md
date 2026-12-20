# Fast setup commands

Run these in PowerShell from the extracted project folder:

```powershell
pnpm install
aws amplifygen3 local init --type fullstack
pnpm install
aws login
aws sts get-caller-identity
aws configure set region ap-south-1
```

The SQL migration is already present in `migrations/20261220172400_create_donation_requests.sql`. Check that `amplify.jsonc` uses `pnpm install --frozen-lockfile` for its install step.

Local run (Docker Desktop or Finch required):

```powershell
aws amplifygen3 local run
```

Cloud preview (no local Docker required for the remote deployment):

```powershell
aws amplifygen3 deploy
```

The CLI prints the preview URL on success.
