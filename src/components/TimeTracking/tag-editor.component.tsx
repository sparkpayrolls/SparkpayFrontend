import { useState } from 'react';
import { Button } from '@/components/Button/Button.component';

interface TagEditorProps {
  tags: string[];
  onChange: (_tags: string[]) => void;
}

/** The list of tags employees can choose from. Saved with the settings. */
export const TagEditor = ({ tags, onChange }: TagEditorProps) => {
  const [tag, setTag] = useState('');

  const add = () => {
    const next = tag.trim();
    const known = tags.some((t) => t.toLowerCase() === next.toLowerCase());
    if (next && !known) onChange([...tags, next]);
    setTag('');
  };

  return (
    <div className="onboarding-fields">
      {tags.length > 0 && (
        <ul className="time-tracking__tags">
          {tags.map((known) => (
            <li key={known}>
              {known}
              <button
                type="button"
                className="onboarding-link"
                aria-label={`Remove ${known}`}
                onClick={() => onChange(tags.filter((t) => t !== known))}
              >
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="time-tracking__add">
        <label className="ask-hr__field">
          New tag
          <input
            value={tag}
            maxLength={30}
            onChange={(e) => setTag(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              // Enter adds the tag; it does not save the whole form
              e.preventDefault();
              add();
            }}
          />
        </label>
        <Button
          label="Add tag"
          onClick={add}
          disabled={!tag.trim() || tags.length >= 50}
        />
      </div>
    </div>
  );
};
