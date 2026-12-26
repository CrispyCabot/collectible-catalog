import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import type { FeedbackKind, FeedbackRequest } from '@cc/shared';
import type { AuthedUser } from '../AuthedUser.js';

const SUBJECTS: Record<FeedbackKind, string> = {
  feedback: 'Collectible Catalog feedback',
  themeSuggestion: 'Collectible Catalog theme suggestion',
};

let ses: SESv2Client | undefined;

export async function sendFeedbackEmail(request: FeedbackRequest, user: AuthedUser | undefined): Promise<void> {
  ses ??= new SESv2Client({});
  const lines = [
    request.message,
    '',
    '---',
    `From: ${request.email}`,
    `Account: ${user === undefined ? 'not signed in' : user.sub}`,
    `Site: ${process.env.WEB_ORIGIN}`,
  ];
  await ses.send(
    new SendEmailCommand({
      FromEmailAddress: String(process.env.FEEDBACK_FROM),
      Destination: { ToAddresses: [String(process.env.FEEDBACK_TO)] },
      ReplyToAddresses: [request.email],
      Content: {
        Simple: {
          Subject: { Data: request.subject === undefined ? SUBJECTS[request.kind] : `${SUBJECTS[request.kind]}: ${request.subject}` },
          Body: { Text: { Data: lines.join('\n') } },
        },
      },
    }),
  );
}
