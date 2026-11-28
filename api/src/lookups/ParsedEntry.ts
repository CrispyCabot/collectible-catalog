export interface ParsedEntry {
  sourceId: string;
  name: string;
  url: string;
  imageUrl: string | null;
  fields: Record<string, string>;
}
