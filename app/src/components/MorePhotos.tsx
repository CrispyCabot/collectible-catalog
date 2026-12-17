import { useRef } from 'react';
import { Link } from 'react-router';
import { useAccount, useUploadImage } from '../api/queries.js';
import { imageUrl } from '../config.js';
import { isAndroidApp } from '../native.js';

const ACCEPT = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

/** Photos after the main one, up to the plan's photos per item. */
export function MorePhotos({
  collectionId,
  mainImageKey,
  imageKeys,
  onChange,
}: {
  collectionId: string;
  mainImageKey: string | null;
  imageKeys: string[];
  onChange: (keys: string[]) => void;
}) {
  const account = useAccount();
  const upload = useUploadImage(collectionId);
  const input = useRef<HTMLInputElement>(null);
  if (account.data === undefined) return null;

  const allowed = account.data.limits.photosPerItem;
  const total = (mainImageKey === null ? 0 : 1) + imageKeys.length;
  const canAdd = mainImageKey !== null && total < allowed;

  return (
    <div className="more-photos">
      {imageKeys.length > 0 && (
        <ul className="more-photos__list">
          {imageKeys.map((key) => (
            <li key={key} className="more-photos__photo">
              <img src={imageUrl(key) ?? ''} alt="" />
              <button
                type="button"
                className="btn btn--small btn--ghost"
                aria-label="Remove this photo"
                onClick={() => onChange(imageKeys.filter((k) => k !== key))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      {canAdd && (
        <button type="button" className="btn btn--small" onClick={() => input.current?.click()} disabled={upload.isPending}>
          {upload.isPending ? 'Uploading…' : `Add another photo (${total} of ${allowed})`}
        </button>
      )}
      {allowed === 1 && mainImageKey !== null && (
        <p className="muted">
          Pro keeps up to 10 photos per item.{!isAndroidApp && <> <Link to="/pricing">See Pro</Link></>}
        </p>
      )}
      <input
        ref={input}
        type="file"
        accept={ACCEPT.join(',')}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file !== undefined && ACCEPT.includes(file.type)) {
            upload.mutate(file, { onSuccess: (key) => onChange([...imageKeys, key]) });
          }
        }}
      />
      {upload.isError && <p className="error">{upload.error.message}</p>}
    </div>
  );
}
