import { useRef } from 'react';
import { useUploadImage } from '../api/queries.js';
import { imageUrl } from '../config.js';

const ACCEPT = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'];

export function ImagePicker({
  collectionId,
  imageKey,
  onChange,
}: {
  collectionId: string;
  imageKey: string | null;
  onChange: (key: string | null) => void;
}) {
  const upload = useUploadImage(collectionId);
  const input = useRef<HTMLInputElement>(null);
  const src = imageUrl(imageKey);

  return (
    <div className="image-picker">
      <button type="button" className="image-picker__frame" onClick={() => input.current?.click()}>
        {src === null ? <span>{upload.isPending ? 'Uploading…' : 'Add a photo'}</span> : <img src={src} alt="" />}
      </button>
      <input
        ref={input}
        type="file"
        accept={ACCEPT.join(',')}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file !== undefined && ACCEPT.includes(file.type)) upload.mutate(file, { onSuccess: onChange });
        }}
      />
      <div className="image-picker__actions">
        <button type="button" className="btn btn--small" onClick={() => input.current?.click()} disabled={upload.isPending}>
          {src === null ? 'Upload' : 'Replace'}
        </button>
        {src !== null && (
          <button type="button" className="btn btn--small btn--ghost" onClick={() => onChange(null)}>
            Remove
          </button>
        )}
      </div>
      {upload.isError && <p className="error">{upload.error.message}</p>}
    </div>
  );
}
