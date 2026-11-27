import { z } from 'zod';
export const ThoughtInput = z.object({
  initials: z.string().trim().regex(/^[a-zA-Z]{2}$/, 'Use exactly two letters for your initials.').transform(value => value.toUpperCase()),
  message: z.string().trim().min(1, 'Write a thought before posting.').max(240, 'Keep your note to 240 characters.'),
  rating: z.number().int().min(1).max(5),
  color: z.enum(['yellow', 'pink', 'blue', 'green']).default('yellow'),
});
export type ThoughtDraft = z.infer<typeof ThoughtInput>;
export type Thought = ThoughtDraft & { id: string; createdAt: string };
