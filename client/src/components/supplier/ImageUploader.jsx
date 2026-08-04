import { useRef, useState } from 'react';
import { GripVertical, ImagePlus, Link2, Loader2, Star, Trash2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { cn } from '../../lib/cn';
import { endpoints } from '../../lib/api';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { SmartImage } from '../ui/Misc';

const MAX_IMAGES = 8;

/**
 * Product image manager.
 *
 * Accepts file uploads (multipart, stored by the API) or direct URLs, because a
 * supplier migrating a catalogue usually already has images hosted somewhere. The
 * first image is the one buyers see on cards, so reordering is explicit rather
 * than implied.
 */
export function ImageUploader({ images = [], onChange, disabled = false }) {
  const inputRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [urlDraft, setUrlDraft] = useState('');
  const [showUrlField, setShowUrlField] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const remaining = MAX_IMAGES - images.length;

  const upload = async (files) => {
    const list = Array.from(files ?? []).slice(0, remaining);
    if (!list.length) return;

    const formData = new FormData();
    list.forEach((file) => formData.append('images', file));

    setUploading(true);
    try {
      const res = await endpoints.supplier.upload(formData);
      const uploaded = (res.data ?? []).map((file) => ({ url: file.url, alt: '' }));
      onChange([...images, ...uploaded].slice(0, MAX_IMAGES));
      toast.success(res.message ?? `${uploaded.length} image(s) uploaded`);
    } catch (err) {
      toast.error(err.message || 'Upload failed');
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const addUrl = () => {
    const url = urlDraft.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) {
      toast.error('Enter a full URL starting with http:// or https://');
      return;
    }
    onChange([...images, { url, alt: '' }].slice(0, MAX_IMAGES));
    setUrlDraft('');
    setShowUrlField(false);
  };

  const remove = (index) => onChange(images.filter((_, i) => i !== index));

  /** Promotes an image to first position, making it the card image. */
  const makePrimary = (index) => {
    if (index === 0) return;
    const next = [...images];
    const [moved] = next.splice(index, 1);
    onChange([moved, ...next]);
  };

  const move = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    const next = [...images];
    [next[index], next[target]] = [next[target], next[index]];
    onChange(next);
  };

  return (
    <div>
      <div className="mb-2 flex items-center justify-between gap-3">
        <p className="field-label mb-0">Product images</p>
        <span className="text-2xs text-ink-muted">
          {images.length}/{MAX_IMAGES}
        </span>
      </div>

      {/* Existing images */}
      {images.length > 0 && (
        <ul className="mb-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {images.map((image, index) => (
            <li
              key={`${image.url}-${index}`}
              className={cn(
                'group relative overflow-hidden rounded-xl border-2 bg-white',
                index === 0 ? 'border-brand-500' : 'border-sand-200'
              )}
            >
              <SmartImage src={image.url} alt={image.alt || ''} ratio="aspect-square" />

              {index === 0 && (
                <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-md bg-brand-600 px-1.5 py-0.5 text-2xs font-semibold text-white">
                  <Star className="h-2.5 w-2.5 fill-current" aria-hidden />
                  Main
                </span>
              )}

              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-ink/70 p-1.5 opacity-0 backdrop-blur-sm transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
                <div className="flex gap-0.5">
                  <button
                    type="button"
                    onClick={() => move(index, -1)}
                    disabled={index === 0 || disabled}
                    aria-label="Move image earlier"
                    className="grid h-6 w-6 place-items-center rounded text-white/80 transition-colors hover:bg-white/20 hover:text-white disabled:opacity-30"
                  >
                    <GripVertical className="h-3 w-3 rotate-90" aria-hidden />
                  </button>
                  {index !== 0 && (
                    <button
                      type="button"
                      onClick={() => makePrimary(index)}
                      disabled={disabled}
                      aria-label="Use as main image"
                      title="Use as main image"
                      className="grid h-6 w-6 place-items-center rounded text-white/80 transition-colors hover:bg-white/20 hover:text-white"
                    >
                      <Star className="h-3 w-3" aria-hidden />
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => remove(index)}
                  disabled={disabled}
                  aria-label="Remove image"
                  className="grid h-6 w-6 place-items-center rounded text-white/80 transition-colors hover:bg-danger-500 hover:text-white"
                >
                  <Trash2 className="h-3 w-3" aria-hidden />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {/* Drop zone */}
      {remaining > 0 && (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            if (!disabled) upload(e.dataTransfer.files);
          }}
          className={cn(
            'rounded-xl border-2 border-dashed p-5 text-center transition-colors',
            dragOver ? 'border-brand-500 bg-brand-50' : 'border-sand-300 bg-sand-50/60'
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
            multiple
            hidden
            onChange={(e) => upload(e.target.files)}
          />

          {uploading ? (
            <div className="flex items-center justify-center gap-2 text-sm text-ink-soft">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              Uploading…
            </div>
          ) : (
            <>
              <ImagePlus className="mx-auto h-6 w-6 text-ink-muted" aria-hidden />
              <p className="mt-2 text-sm font-medium">Drop images here</p>
              <p className="mt-0.5 text-xs text-ink-muted">
                JPG, PNG, WebP or AVIF · up to 5 MB each · {remaining} slot
                {remaining === 1 ? '' : 's'} left
              </p>

              <div className="mt-3.5 flex flex-wrap justify-center gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  icon={Upload}
                  disabled={disabled}
                  onClick={() => inputRef.current?.click()}
                >
                  Choose files
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={Link2}
                  disabled={disabled}
                  onClick={() => setShowUrlField((v) => !v)}
                >
                  Add by URL
                </Button>
              </div>

              {showUrlField && (
                <div className="mx-auto mt-3 flex max-w-md items-start gap-2">
                  <Input
                    placeholder="https://example.com/fabric.jpg"
                    aria-label="Image URL"
                    value={urlDraft}
                    onChange={(e) => setUrlDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addUrl();
                      }
                    }}
                    className="h-10"
                  />
                  <Button type="button" size="sm" className="h-10" onClick={addUrl}>
                    Add
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <p className="hint">
        The first image is what buyers see on marketplace cards. A clear, well-lit shot of the full
        roll works best.
      </p>
    </div>
  );
}

export default ImageUploader;
