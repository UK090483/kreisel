import MailerSendAdapter from "./sendAdapter/MailerSend.Adapter";
import templates, { template } from "./template";

export type sendMailProps = {
  to: string | string[];
  template: template;
};

// const from = `"KREISEL e.V." <${process.env.EMAIL_FROM}>`;

const from = { email: `info@kreiselhh.de`, name: "Kreisel e.V." };

const mailSendImplementation = MailerSendAdapter;

export { templates };

type Envelope = { to: string[]; subject: string };

/**
 * Decides where a mail really goes.
 *
 * - EMAIL_REDIRECT_TO set: every mail goes to that address only, and the
 *   original recipients are put in front of the subject (`[an: …] subject`)
 *   so tests can check them.
 * - No redirect, but the app runs against the `development` dataset: the
 *   mail is dropped (returns null). That dataset is a copy of production
 *   and may hold real addresses.
 * - Otherwise the mail goes out unchanged.
 */
export const resolveEnvelope = (
  { to, subject }: Envelope,
  env: Partial<Record<string, string>> = process.env
): Envelope | null => {
  const redirectTo = env.EMAIL_REDIRECT_TO?.trim();
  if (redirectTo) {
    return { to: [redirectTo], subject: `[an: ${to.join(", ")}] ${subject}` };
  }
  if (env.SANITY_PROJECT_DATASET === "development") {
    return null;
  }
  return { to, subject };
};

const sendMail = async ({ to, template }: sendMailProps) => {
  const envelope = resolveEnvelope({
    to: Array.isArray(to) ? to : [to],
    subject: template.subject,
  });

  if (!envelope) {
    // eslint-disable-next-line no-console
    console.warn(
      `sendMail: dataset "development" without EMAIL_REDIRECT_TO, mail "${template.subject}" not sent`
    );
    return false;
  }

  const isSend = await mailSendImplementation({
    from,
    to: envelope.to.map((email) => ({ email })),
    subject: envelope.subject,
    text: template.text,
    html: template.html,
  });

  return isSend;
};

export default sendMail;
