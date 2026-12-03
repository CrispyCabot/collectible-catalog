import { LOOKUP_DEFINITIONS, type LookupId } from '@cc/shared';

export function LookupCredit({ lookupId, full = false }: { lookupId: LookupId; full?: boolean }) {
  const { credit } = LOOKUP_DEFINITIONS[lookupId];
  return (
    <p className="lookup-credit muted">
      {credit.covers} from{' '}
      <a href={credit.sourceUrl} target="_blank" rel="noreferrer noopener">
        {credit.sourceName}
      </a>
      , used under{' '}
      <a href={credit.licenseUrl} target="_blank" rel="noreferrer noopener">
        {credit.licenseName}
      </a>
      . {full && `${credit.changes} `}
      {credit.notice}
    </p>
  );
}
