# Blanket Run — Next.js + AWS Amplify Gen 3

A community donation platform for coordinating winter essentials. The public homepage at `/` shows live community impact and safe previews of open requests; members use `/dashboard` to post, claim, and complete requests.

## Stack

- **Next.js App Router + React + TypeScript** — application and UI
- **Tailwind CSS + shadcn/ui + Motion + Lucide** — responsive public homepage and dashboard
- **AWS Amplify Gen 3** — AWS hosting, managed PostgreSQL 17, email/password authentication, and a Data API
- **PostgreSQL row-level security (RLS)** — signed-in members can read the request board; public users can only preview open requests and read aggregate impact numbers

The request board is backed by the AWS database. It does not use `localStorage` or hard-coded sample data.

## 1. Prerequisites

- Node.js 24 or newer
- pnpm
- AWS CLI v2 with the current `aws amplifygen3` commands
- An AWS account with permissions to create Amplify apps and backends
- Docker or Finch only if you want to run the Amplify backend locally

Check versions:

```bash
node --version
pnpm --version
aws --version
aws amplifygen3 help
```

If `aws amplifygen3 help` is not recognised, update AWS CLI v2 using the official installer:
<https://docs.aws.amazon.com/cli/latest/userguide/getting-started-install.html>

## 2. Install the app dependencies and initialise Amplify

From this project directory:

```bash
pnpm install
aws amplifygen3 local init --type fullstack
pnpm install
```

The Amplify command creates `amplify.jsonc` and installs the Amplify backend client package. The `migrations/` folder and the initial SQL migration are already included. It does not create cloud resources yet.

After the command, open `amplify.jsonc`. If its `deploy.install` command is `npm ci`, change it to `pnpm install --frozen-lockfile` because this starter uses pnpm. Keep the generated Amplify Next.js adapter build command.

## 3. Sign in to AWS

Use the current AWS CLI browser login flow:

```bash
aws login
aws sts get-caller-identity
```

For an organisation using IAM Identity Center, use `aws sso login` instead. Do not create or use root-account access keys. This project is configured for the Sydney region:

```bash
aws configure set region ap-southeast-2
```

## 4. Database migration (already included)

The SQL migrations in `migrations/` create the `donation_requests` table, add request categories, and expose only safe public request previews and aggregate impact statistics. Signed-in members retain the full request workflow. Public access does not include request notes or account identifiers.

Do not run `aws amplifygen3 local migration create` again unless you are adding a separate schema change. Each migration needs grants and RLS policies before the Amplify Data API can expose its table.

## 5. Connect Next.js to the Amplify backend

`next.config.ts` and `src/lib/backend.ts` are already included. The browser receives only the backend URL and its publishable key. Never put a database password, AWS secret key, or service-role key in browser code. The homepage reads featured requests from the RLS-protected `featured_requests_public` view and impact totals from the restricted `community_impact()` database function.

Amplify's default auth is email/password. The public homepage is at `/`; create an account or sign in at `/dashboard` to see the full board and use its request workflows.

## 6. Run locally (optional)

Start Docker Desktop or Finch, then run:

```bash
aws amplifygen3 local run
```

This starts the local backend, applies the migration, injects the Amplify connection values, and starts the Next.js dev server. Open <http://localhost:3000>.

If you do not have Docker/Finch ready, skip local backend mode and use the cloud preview in the next step.

## 7. Deploy to AWS

From the project directory:

```bash
aws amplifygen3 deploy
```

The first deployment creates the Amplify app and its preview backend, applies the SQL migration, and deploys the Next.js app. Open the `Visit:` URL printed by the CLI. Create a new account on the deployed URL and test the workflow.

For the final version, deploy the production environment:

```bash
aws amplifygen3 deploy --env production
```

The live app uses AWS Amplify hosting, its managed PostgreSQL database, its sign-in service, and its Data API. Show the Amplify deployment and the database table in your demo so the AWS usage is visible.

## 8. Demo checklist

1. Sign up and sign in.
2. Post a request for blankets or warm clothes in a neighbourhood.
3. Show that it appears in the board and the open-request count increments.
4. Claim the request.
5. Mark it delivered and show the dashboard count update.
6. Refresh the browser and show the record still exists in the AWS-backed database.
7. Show the AWS Amplify app/deployment and the `donation_requests` table.

## Important limitations

- This is a hackathon MVP. It uses email/password authentication and a basic workflow, not identity verification or location tracking.
- The update policy is intentionally small for the demo. Before a public production launch, move state transitions into a database function/transaction, add moderation and abuse controls, and add notifications.
- Do not publish exact home addresses or sensitive personal information in request notes.
- AWS services can incur charges. Review the AWS Billing dashboard and remove resources after the event if you no longer need them.

## AI/tool disclosure

When submitting, disclose any AI coding assistant you used, as required by the event rules. Describe only the code and AWS services that are actually present in your final repository and deployed demo.
