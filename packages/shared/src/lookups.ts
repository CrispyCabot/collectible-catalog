import { z } from 'zod';

export const LOOKUP_IDS = ['monsterHighDolls'] as const;
export const LookupIdSchema = z.enum(LOOKUP_IDS);
export type LookupId = z.infer<typeof LookupIdSchema>;

export const LookupFieldSchema = z.object({ key: z.string(), name: z.string() });
export type LookupField = z.infer<typeof LookupFieldSchema>;

export const LookupSchema = z.object({
  id: LookupIdSchema,
  name: z.string(),
  description: z.string(),
  sourceName: z.string(),
  sourceUrl: z.string(),
  fields: z.array(LookupFieldSchema),
  entryCount: z.number().int().nonnegative(),
  refreshedAt: z.string().nullable(),
  refreshing: z.boolean(),
});
export type Lookup = z.infer<typeof LookupSchema>;

export const LookupEntrySchema = z.object({
  sourceId: z.string(),
  name: z.string(),
  imageKey: z.string().nullable(),
  url: z.string().nullable(),
  fields: z.record(z.string(), z.string()),
});
export type LookupEntry = z.infer<typeof LookupEntrySchema>;

export const RunLookupSchema = z.object({
  filters: z.record(z.string(), z.array(z.string())).default({}),
});

export const LookupResultSchema = z.object({
  added: z.number().int().nonnegative(),
  skipped: z.number().int().nonnegative(),
});
export type LookupResult = z.infer<typeof LookupResultSchema>;

export const LOOKUP_DEFINITIONS: Record<LookupId, Omit<Lookup, 'entryCount' | 'refreshedAt' | 'refreshing'>> = {
  monsterHighDolls: {
    id: 'monsterHighDolls',
    name: 'Monster High Dolls',
    description: 'Every doll, fashion pack and playset listed on the Monster High Wiki, across all generations.',
    sourceName: 'Monster High Wiki (Fandom), CC BY-SA',
    sourceUrl: 'https://monsterhigh.fandom.com',
    fields: [
      { key: 'character', name: 'Character' },
      { key: 'generation', name: 'Generation' },
      { key: 'line', name: 'Line' },
      { key: 'year', name: 'Year' },
      { key: 'release', name: 'Release' },
      { key: 'modelNumber', name: 'Model number' },
    ],
  },
};
