import { Options } from '../AskHr/options.component';
import { GlyphButton } from '../Onboarding/onboarding-frame.component';
import { useRef } from 'react';
import { LetterBlock, LetterField } from 'src/api/types';
import { blockText, moveBlock, toBlock } from './letter.helpers';

const BLOCK_TYPES: { value: LetterBlock['type']; label: string }[] = [
  { value: 'heading', label: 'Heading' },
  { value: 'paragraph', label: 'Paragraph' },
  { value: 'list', label: 'List' },
];

/** Said once, beside the heading of the editor. */
export const WORDING_HELP =
  'Fields fill in from the employee\u2019s record. Use **two stars** for bold.';

type ILetterEditor = {
  blocks: LetterBlock[];
  fields: LetterField[];
  // eslint-disable-next-line no-unused-vars
  onChange(blocks: LetterBlock[]): void;
};

/** Edits a letter as simple blocks. There is no HTML and no free layout. */
export const LetterEditor = ({ blocks, fields, onChange }: ILetterEditor) => {
  const boxes = useRef<(HTMLTextAreaElement | null)[]>([]);

  const replace = (index: number, block: LetterBlock) =>
    onChange(blocks.map((current, i) => (i === index ? block : current)));

  const insertField = (index: number, field: string) => {
    const block = blocks[index];
    const text = blockText(block);
    const box = boxes.current[index];
    const start = box ? box.selectionStart : text.length;
    const end = box ? box.selectionEnd : text.length;
    replace(
      index,
      toBlock(
        block.type,
        `${text.slice(0, start)}{{${field}}}${text.slice(end)}`,
      ),
    );
    box?.focus();
  };

  return (
    <div className="onboarding-fields">
      {blocks.map((block, index) => {
        const name = `Part ${index + 1}`;

        return (
          <div key={index} className="letter-part">
            <div className="letter-part__head">
              <h3>{name}</h3>
              <span className="onboarding-step__tools">
                <GlyphButton
                  name="up"
                  label={`${name}: move up`}
                  disabled={index === 0}
                  onClick={() => onChange(moveBlock(blocks, index, -1))}
                />
                <GlyphButton
                  name="down"
                  label={`${name}: move down`}
                  disabled={index === blocks.length - 1}
                  onClick={() => onChange(moveBlock(blocks, index, 1))}
                />
                <GlyphButton
                  name="remove"
                  label={`${name}: remove`}
                  onClick={() => onChange(blocks.filter((_, i) => i !== index))}
                />
              </span>
            </div>
            <div className="letter-part__tools">
              <select
                aria-label={`${name}: type`}
                value={block.type}
                onChange={(e) =>
                  replace(
                    index,
                    toBlock(
                      e.target.value as LetterBlock['type'],
                      blockText(block),
                    ),
                  )
                }
              >
                <Options options={BLOCK_TYPES} />
              </select>
              <select
                aria-label={`${name}: insert a field`}
                value=""
                onChange={(e) => insertField(index, e.target.value)}
              >
                <option value="">Insert a field</option>
                <Options
                  options={fields.map(({ field, label }) => ({
                    value: field,
                    label,
                  }))}
                />
              </select>
            </div>
            <textarea
              className="hr-text"
              ref={(box) => {
                boxes.current[index] = box;
              }}
              aria-label={
                block.type === 'list'
                  ? `${name}: wording, one item on each line`
                  : `${name}: wording`
              }
              rows={block.type === 'heading' ? 1 : 4}
              maxLength={5000}
              value={blockText(block)}
              onChange={(e) =>
                replace(index, toBlock(block.type, e.target.value))
              }
            />
          </div>
        );
      })}
      <button
        type="button"
        className="onboarding-link hr-add"
        onClick={() => onChange([...blocks, { type: 'paragraph', text: '' }])}
      >
        Add a part
      </button>
    </div>
  );
};
