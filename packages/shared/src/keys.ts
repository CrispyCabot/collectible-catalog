/**
 * CollectibleCatalog:        USER#<sub> (SETTINGS | PLAN | COLLECTION#<id> | IMAGE#<id> | UPLOAD#<at>#<id>), COLLECTION#<id> (META | WISHLIST | ITEM#<itemId> | VALUE#<itemId>#<at>)
 *                            FEEDBACK#<addressHash> | FEEDBACK#ALL (<at>#<id>, rate-limit entries with a TTL)
 * CollectibleCatalogLookups: LOOKUP#<lookupId> (META | ENTRY#<sourceId>)
 */
export const META = 'META';
export const SETTINGS = 'SETTINGS';
export const PLAN = 'PLAN';
export const WISHLIST = 'WISHLIST';

export const COLLECTION_SK_PREFIX = 'COLLECTION#';
export const ITEM_SK_PREFIX = 'ITEM#';
export const ENTRY_SK_PREFIX = 'ENTRY#';
export const VALUE_SK_PREFIX = 'VALUE#';
export const IMAGE_SK_PREFIX = 'IMAGE#';
export const UPLOAD_SK_PREFIX = 'UPLOAD#';

export const GSI1 = 'GSI1';
export const PUBLIC_PARTITION = 'PUBLIC';

export const userPk = (sub: string): string => `USER#${sub}`;
export const collectionPk = (id: string): string => `COLLECTION#${id}`;
export const collectionIndexSk = (id: string): string => `${COLLECTION_SK_PREFIX}${id}`;
export const itemSk = (id: string): string => `${ITEM_SK_PREFIX}${id}`;
export const valueItemPrefix = (itemId: string): string => `${VALUE_SK_PREFIX}${itemId}#`;
export const valueSk = (itemId: string, at: string): string => `${valueItemPrefix(itemId)}${at}`;
export const imageSk = (id: string): string => `${IMAGE_SK_PREFIX}${id}`;
export const uploadSk = (at: string, id: string): string => `${UPLOAD_SK_PREFIX}${at}#${id}`;
export const feedbackAddressPk = (addressHash: string): string => `FEEDBACK#${addressHash}`;
export const FEEDBACK_ALL_PK = 'FEEDBACK#ALL';
export const lookupPk = (id: string): string => `LOOKUP#${id}`;
export const entrySk = (sourceId: string): string => `${ENTRY_SK_PREFIX}${sourceId}`;
export const publicSk = (updatedAt: string, id: string): string => `${updatedAt}#${id}`;
