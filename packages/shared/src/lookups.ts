import { z } from 'zod';

export const LOOKUP_IDS = ['monsterHighDolls'] as const;
export const LookupIdSchema = z.enum(LOOKUP_IDS);
export type LookupId = z.infer<typeof LookupIdSchema>;

export function asLookupId(value: string): LookupId | null {
  const parsed = LookupIdSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export const LookupFieldSchema = z.object({ key: z.string(), name: z.string() });
export type LookupField = z.infer<typeof LookupFieldSchema>;

export const LookupCreditSchema = z.object({
  covers: z.string(),
  sourceName: z.string(),
  sourceUrl: z.string(),
  licenseName: z.string(),
  licenseUrl: z.string(),
  changes: z.string(),
  notice: z.string(),
});
export type LookupCredit = z.infer<typeof LookupCreditSchema>;

export const LookupSchema = z.object({
  id: LookupIdSchema,
  name: z.string(),
  description: z.string(),
  sourceName: z.string(),
  sourceUrl: z.string(),
  credit: LookupCreditSchema,
  fields: z.array(LookupFieldSchema),
  entryCount: z.number().int().nonnegative(),
  refreshedAt: z.string().nullable(),
  refreshing: z.boolean(),
  startedAt: z.string().nullable(),
  lastDurationMs: z.number().int().nonnegative().nullable(),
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

export const LOOKUP_DEFINITIONS: Record<LookupId, Omit<Lookup, 'entryCount' | 'refreshedAt' | 'refreshing' | 'startedAt' | 'lastDurationMs'>> = {
  monsterHighDolls: {
    id: 'monsterHighDolls',
    name: 'Monster High Dolls',
    description: 'Every Monster High doll release listed on MH Merch, across all generations.',
    sourceName: 'MH Merch',
    sourceUrl: 'https://mh-merch.com/dolls/all/',
    credit: {
      covers: 'Monster High doll details and photos',
      sourceName: 'MH Merch',
      sourceUrl: 'https://mh-merch.com/',
      licenseName: 'CC BY-NC 4.0',
      licenseUrl: 'https://creativecommons.org/licenses/by-nc/4.0/',
      changes: 'Details are arranged into collection fields, and photos are stored as copies so they keep working.',
      notice: 'Monster High is a trademark of Mattel. Collectible Catalog is not affiliated with or endorsed by MH Merch or Mattel.',
    },
    fields: [
      { key: 'character', name: 'Character' },
      { key: 'generation', name: 'Generation' },
      { key: 'series', name: 'Series' },
      { key: 'set', name: 'Set' },
      { key: 'year', name: 'Year' },
      { key: 'modelCode', name: 'Model code' },
    ],
  },
};
