import { LetterBlock, LetterTemplateKind } from 'src/api/types';

export const TEMPLATE_KINDS: { value: LetterTemplateKind; label: string }[] = [
  { value: 'offer', label: 'Offer' },
  { value: 'contract', label: 'Contract' },
  { value: 'confirmation', label: 'Confirmation' },
  { value: 'promotion', label: 'Promotion' },
  { value: 'other', label: 'Other' },
];

export const templateKindLabel = (kind: LetterTemplateKind) =>
  TEMPLATE_KINDS.find(({ value }) => value === kind)?.label || '';

/** What the text box shows: a list has one item on each line. */
export const blockText = (block: LetterBlock) =>
  block.type === 'list' ? (block.items || []).join('\n') : block.text || '';

export const toBlock = (
  type: LetterBlock['type'],
  text: string,
): LetterBlock =>
  type === 'list' ? { type, items: text.split('\n') } : { type, text };

/** Moves one block up (-1) or down (1). Does nothing at either end. */
export const moveBlock = (
  blocks: LetterBlock[],
  index: number,
  by: -1 | 1,
): LetterBlock[] => {
  const target = index + by;
  if (target < 0 || target >= blocks.length) {
    return blocks;
  }
  const moved = [...blocks];
  [moved[index], moved[target]] = [moved[target], moved[index]];

  return moved;
};

export const hasWording = (blocks: LetterBlock[]) =>
  blocks.some((block) => blockText(block).trim());
