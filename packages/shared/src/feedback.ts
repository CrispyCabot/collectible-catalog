import { z } from 'zod';

export const FEEDBACK_KINDS = ['feedback', 'themeSuggestion'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export const FEEDBACK_MESSAGE_MAX = 4000;

export const FeedbackRequestSchema = z.object({
  kind: z.enum(FEEDBACK_KINDS),
  email: z.email().max(254),
  message: z.string().trim().min(1).max(FEEDBACK_MESSAGE_MAX),
});
export type FeedbackRequest = z.infer<typeof FeedbackRequestSchema>;
