import type { CustomField, ItemInput } from '@cc/shared';

export interface ImportPlan {
  items: ItemInput[];
  fields: CustomField[];
  matchedColumns: string[];
  newFieldNames: string[];
  ignoredColumns: string[];
  skippedRows: number;
}
