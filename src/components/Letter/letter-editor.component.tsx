import { useRef } from 'react';
import { LetterBlock, LetterField } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { blockText, moveBlock, toBlock } from './letter.helpers';

const BLOCK_TYPES: { value: LetterBlock['type']; label: string }[] = [
  { value: 'heading', label: 'Heading' },
  { value: 'paragraph', label: 'Paragraph' },
  { value: 'list', label: 'List' },
];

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
    <div className="letter-editor">
      <p className="text__text-sm">
        Fields such as {'{{first_name}}'} are filled in from each
        employee&apos;s record. Put ** on both sides of words to make them bold.
      </p>
      {blocks.map((block, index) => {
        const name = `Part ${index + 1}`;

        return (
          <fieldset key={index} className="letter-editor__block">
            <legend className="text__label">{name}</legend>
            <div className="letter-editor__tools">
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
                {BLOCK_TYPES.map(({ value, label }) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                aria-label={`${name}: insert a field`}
                value=""
                onChange={(e) => insertField(index, e.target.value)}
              >
                <option value="">Insert a field</option>
                {fields.map(({ field, label }) => (
                  <option key={field} value={field}>
                    {label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                aria-label={`${name}: move up`}
                disabled={index === 0}
                onClick={() => onChange(moveBlock(blocks, index, -1))}
              >
                Up
              </button>
              <button
                type="button"
                aria-label={`${name}: move down`}
                disabled={index === blocks.length - 1}
                onClick={() => onChange(moveBlock(blocks, index, 1))}
              >
                Down
              </button>
              <button
                type="button"
                aria-label={`${name}: remove`}
                onClick={() => onChange(blocks.filter((_, i) => i !== index))}
              >
                Remove
              </button>
            </div>
            <textarea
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
          </fieldset>
        );
      })}
      <Button
        label="Add a part"
        onClick={() => onChange([...blocks, { type: 'paragraph', text: '' }])}
      />
    </div>
  );
};
