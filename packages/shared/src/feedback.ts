import { z } from 'zod';

export const FEEDBACK_KINDS = ['feedback', 'themeSuggestion'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_MESSAGE_MAX = 4000;
export const FEEDBACK_SUBJECT_MAX = 120;

export const FEEDBACK_SUBJECT_PARAM = 'subject';
export const LOOKUP_SUGGESTION_PATH = `/feedback?${new URLSearchParams({ [FEEDBACK_SUBJECT_PARAM]: 'Lookup Suggestion' })}`;

export const FeedbackRequestSchema = z.object({
  kind: z.enum(FEEDBACK_KINDS),
  email: z.email().max(254),
  subject: z
    .string()
    .trim()
    .min(1)
    .max(FEEDBACK_SUBJECT_MAX)
    .regex(/^[^\r\n]*$/)
    .optional(),
  message: z.string().trim().min(1).max(FEEDBACK_MESSAGE_MAX),
});
export type FeedbackRequest = z.infer<typeof FeedbackRequestSchema>;
