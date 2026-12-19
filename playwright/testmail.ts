// Reads mails from the testmail.app inbox that EMAIL_REDIRECT_TO points to.
// The app under test sends every mail there, with the original recipients in
// the subject as "[an: …]" (see lib/Email/sendMail.ts).
import { loadEnvConfig } from "@next/env";

loadEnvConfig(process.cwd(), true);

const apiKey = process.env.TESTMAIL_API_KEY;
const namespace = process.env.TESTMAIL_NAMESPACE;

// tag of the inbox the app sends to: taken from the local EMAIL_REDIRECT_TO
// ("<namespace>.<tag>@inbox.testmail.app"), else TESTMAIL_TAG, else the tag
// the Vercel previews use
const tag =
  process.env.EMAIL_REDIRECT_TO?.match(
    /^[^.]+\.([^@]+)@inbox\.testmail\.app$/
  )?.[1] ||
  process.env.TESTMAIL_TAG ||
  "preview";

// the free tier allows 100 mails a month, so mail tests only run where the
// key is set (locally and on deploys of `develop`)
export const mailCheckEnabled = Boolean(apiKey && namespace);

type Mail = { subject: string; html: string; timestamp: number };

const fetchInbox = async (since: number): Promise<Mail[]> => {
  const res = await fetch("https://api.testmail.app/api/graphql", {
    method: "POST",
    headers: {
      // the header keeps the key out of URLs and logs
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      query: `query ($namespace: String!, $tag: String!, $since: Float!) {
        inbox(namespace: $namespace, tag: $tag, timestamp_from: $since, limit: 20) {
          result message emails { subject html timestamp }
        }
      }`,
      variables: { namespace, tag, since },
    }),
  });
  const body = await res.json();
  const inbox = body?.data?.inbox;
  if (!res.ok || body.errors || inbox?.result !== "success") {
    throw new Error(
      `testmail.app: ${JSON.stringify(
        body.errors ?? inbox?.message ?? res.status
      )}`
    );
  }
  return inbox.emails;
};

/**
 * Waits for a mail sent to `recipient` after `since` (ms) whose subject
 * contains `subject`. Polls instead of using livequery, so a mail meant for
 * another recipient cannot end the wait.
 */
export const waitForMail = async ({
  recipient,
  subject,
  since,
  timeout = 90_000,
}: {
  recipient: string;
  subject: string;
  since: number;
  timeout?: number;
}): Promise<Mail> => {
  if (!mailCheckEnabled) {
    throw new Error("TESTMAIL_API_KEY and TESTMAIL_NAMESPACE must be set");
  }
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const match = (await fetchInbox(since)).find(
      (mail) =>
        mail.subject.includes(`[an: ${recipient}]`) &&
        mail.subject.includes(subject)
    );
    if (match) return match;
    await new Promise((resolve) => setTimeout(resolve, 3_000));
  }
  throw new Error(
    `no mail "${subject}" for ${recipient} in inbox tag "${tag}" after ${timeout} ms`
  );
};

// first link in the mail's HTML whose path starts with `path`, as path +
// query, so the test opens it on its own baseURL (the mail links to the
// deployment URL, which may differ from the URL under test)
export const linkFromMail = (mail: Mail, path: string) => {
  const hrefs = Array.from(mail.html.matchAll(/href="([^"]+)"/g), (m) =>
    m[1].replace(/&amp;/g, "&")
  );
  for (const href of hrefs) {
    const url = new URL(href, "http://placeholder");
    // "//api/…" would be read as a host by page.goto
    const pathname = url.pathname.replace(/^\/+/, "/");
    if (pathname.startsWith(path)) return pathname + url.search;
  }
  throw new Error(`no link to ${path} in mail "${mail.subject}"`);
};
