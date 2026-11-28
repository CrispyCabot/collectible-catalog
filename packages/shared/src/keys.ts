/**
 * CollectibleCatalog:        USER#<sub> (SETTINGS | COLLECTION#<id>), COLLECTION#<id> (META | ITEM#<itemId> | VALUE#<itemId>#<at>)
 * CollectibleCatalogLookups: LOOKUP#<lookupId> (META | ENTRY#<sourceId>)
 */
export const META = 'META';
export const SETTINGS = 'SETTINGS';

export const COLLECTION_SK_PREFIX = 'COLLECTION#';
export const ITEM_SK_PREFIX = 'ITEM#';
export const ENTRY_SK_PREFIX = 'ENTRY#';
export const VALUE_SK_PREFIX = 'VALUE#';

export const GSI1 = 'GSI1';
export const PUBLIC_PARTITION = 'PUBLIC';

export const userPk = (sub: string): string => `USER#${sub}`;
export const collectionPk = (id: string): string => `COLLECTION#${id}`;
export const collectionIndexSk = (id: string): string => `${COLLECTION_SK_PREFIX}${id}`;
export const itemSk = (id: string): string => `${ITEM_SK_PREFIX}${id}`;
export const valueItemPrefix = (itemId: string): string => `${VALUE_SK_PREFIX}${itemId}#`;
export const valueSk = (itemId: string, at: string): string => `${valueItemPrefix(itemId)}${at}`;
export const lookupPk = (id: string): string => `LOOKUP#${id}`;
export const entrySk = (sourceId: string): string => `${ENTRY_SK_PREFIX}${sourceId}`;
export const publicSk = (updatedAt: string, id: string): string => `${updatedAt}#${id}`;
