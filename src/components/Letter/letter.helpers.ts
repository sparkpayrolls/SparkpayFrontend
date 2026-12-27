import {
  Letter,
  LetterBlock,
  LetterHistory,
  LetterStatus,
  LetterTemplateKind,
} from 'src/api/types';
import { IStatusChip } from '@/components/types';

export const LETTER_STATUSES: Record<LetterStatus, string> = {
  draft: 'Draft',
  awaiting_company: 'Waiting for the company to sign',
  sent: 'Sent, not opened yet',
  viewed: 'Opened, not signed yet',
  signed: 'Signed',
  declined: 'Declined',
  cancelled: 'Cancelled',
  expired: 'Past its deadline',
};

/** Which color of status chip each one has. */
export const LETTER_STATUS_CHIPS: Record<LetterStatus, IStatusChip['status']> =
  {
    draft: 'draft',
    awaiting_company: 'pending',
    sent: 'processing',
    viewed: 'processing',
    signed: 'completed',
    declined: 'rejected',
    cancelled: 'cancelled',
    expired: 'failed',
  };

const EVENT_WORDS: Record<LetterHistory['events'][number]['type'], string> = {
  sent: 'Sent for signing',
  viewed: 'Opened by the employee',
  code_verified: 'Email code confirmed',
  signed: 'Signed',
  declined: 'Declined by the employee',
  cancelled: 'Cancelled',
  replaced: 'Replaced with a new version',
  expired: 'Passed its deadline',
};

/** Who a letter is for: an employee, or the candidate of an offer. */
export const recipientName = ({
  employee,
  candidate,
}: Pick<Letter, 'employee' | 'candidate'>) =>
  [employee || candidate]
    .map((person) => person && `${person.firstname} ${person.lastname}`)
    .join('');

export const eventLabel = (
  { type, by, party }: LetterHistory['events'][number],
  recipient: 'employee' | 'candidate' = 'employee',
) => {
  if (type === 'signed') {
    return `Signed by the ${(party || by) === 'company' ? 'company' : recipient}`;
  }
  if (type === 'sent' && party) {
    return `Sent to the ${party === 'company' ? party : recipient} to sign`;
  }

  return EVENT_WORDS[type];
};

export const TEMPLATE_KINDS: { value: LetterTemplateKind; label: string }[] = [
  { value: 'offer', label: 'Offer' },
  { value: 'contract', label: 'Contract' },
  { value: 'confirmation', label: 'Confirmation' },
  { value: 'promotion', label: 'Promotion' },
  { value: 'reference', label: 'Reference, for someone leaving' },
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
