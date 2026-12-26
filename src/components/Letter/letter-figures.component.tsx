import { HrFigures } from '../HrPage/hr-page.component';
import Link from 'next/link';
import { LetterCounts, LetterStatus } from 'src/api/types';
import { LETTER_STATUSES } from './letter.helpers';

/** How many letters have each status. With `linked`, each opens its list. */
export const LetterFigures = ({
  counts,
  linked = false,
}: {
  counts: LetterCounts;
  linked?: boolean;
}) => (
  <HrFigures
    items={(Object.entries(LETTER_STATUSES) as [LetterStatus, string][])
      .filter(([status]) => counts.byStatus[status] > 0)
      .map(([status, label]) => ({
        label,
        value: linked ? (
          <Link href={`/employees/letters?status=${status}`}>
            <a aria-label={`${counts.byStatus[status]}, see the letters`}>
              {counts.byStatus[status]}
            </a>
          </Link>
        ) : (
          counts.byStatus[status]
        ),
      }))}
  />
);
