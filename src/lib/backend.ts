import { createClient } from "@aws-amplifygen3/backend-client-js";

let client: ReturnType<typeof createClient> | undefined;

export function backend() {
  if (!process.env.AMPLIFY_BACKEND_URL || !process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY) {
    throw new Error(
      "AWS Amplify is not configured yet. Run `aws amplifygen3 local init --type fullstack`, then `aws amplifygen3 local run` or deploy to Amplify."
    );
  }

  client ??= createClient(
    process.env.AMPLIFY_BACKEND_URL,
    process.env.AMPLIFY_BACKEND_PUBLISHABLE_KEY
  );
  return client;
}
