import { z } from 'zod';
import { IdSchema } from './ids.js';

const FieldName = z.string().trim().min(1).max(60);

export const TextFieldSchema = z.object({ id: IdSchema, type: z.literal('text'), name: FieldName });
export const EnumFieldSchema = z.object({
  id: IdSchema,
  type: z.literal('enum'),
  name: FieldName,
  options: z.array(z.string().trim().min(1).max(80)).max(100),
});
export const CurrencyFieldSchema = z.object({ id: IdSchema, type: z.literal('currency'), name: FieldName });

export const CustomFieldSchema = z.discriminatedUnion('type', [TextFieldSchema, EnumFieldSchema, CurrencyFieldSchema]);
export type CustomField = z.infer<typeof CustomFieldSchema>;
export type CustomFieldType = CustomField['type'];

export const FIELD_TYPE_LABELS: Record<CustomFieldType, string> = {
  text: 'Free text',
  enum: 'List of choices',
  currency: 'Currency',
};

export const FieldValueSchema = z.union([z.string().max(2000), z.number().finite(), z.null()]);
export type FieldValue = z.infer<typeof FieldValueSchema>;
export const FieldValuesSchema = z.record(IdSchema, FieldValueSchema);
export type FieldValues = z.infer<typeof FieldValuesSchema>;

export function cleanFieldValues(fields: CustomField[], values: FieldValues): FieldValues {
  const cleaned: FieldValues = {};
  for (const field of fields) {
    const value = values[field.id];
    if (value === undefined || value === null || value === '') continue;
    if (field.type === 'currency') {
      const amount = typeof value === 'number' ? value : Number(value);
      if (Number.isFinite(amount)) cleaned[field.id] = amount;
    } else if (field.type === 'enum') {
      if (typeof value === 'string' && field.options.includes(value)) cleaned[field.id] = value;
    } else {
      cleaned[field.id] = String(value);
    }
  }
  return cleaned;
}
