import { $api } from 'src/api';
import { Employee, LetterCounts, PaginationMeta } from 'src/api/types';

/** The API takes no more in one go. */
export const MAX_LETTERS = 200;
const PAGE_SIZE = 100;

export const newFormKey = () =>
  `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}-form`;

/** Everyone who works here now, however many pages that takes. */
export const allActiveIds = async (page = 1): Promise<string[]> => {
  const { data, meta }: { data: Employee[]; meta?: PaginationMeta } =
    await $api.employee.getEmployees({
      status: 'active',
      limit: PAGE_SIZE,
      page,
    });
  const ids = data.map(({ id }) => id);

  return meta?.hasNextPage ? [...ids, ...(await allActiveIds(page + 1))] : ids;
};

/** Drafts and cancelled letters ask nobody to sign. */
export const askedToSign = ({ total, byStatus }: LetterCounts) =>
  total - byStatus.draft - byStatus.cancelled;

/** "12 of 40 signed" */
export const signedLabel = (counts: LetterCounts) =>
  `${counts.byStatus.signed} of ${askedToSign(counts)} signed`;
