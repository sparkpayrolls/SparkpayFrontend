import { TableLayout } from '../Table/table-layout.component';
import Link from 'next/link';
import { Letter } from 'src/api/types';
import { formatDay } from '../HrDocument/hr-document.helpers';
import { StatusChip } from '../StatusChip/status-chip.component';
import { TableV2 } from '../Table/Table.component';
import {
  LETTER_STATUS_CHIPS,
  LETTER_STATUSES,
  recipientName,
} from './letter.helpers';

/** Letters, one on each row, with where each one stands. */
export const LetterTable = ({
  letters,
  loading,
}: {
  letters: Letter[];
  loading: boolean;
}) => (
  <TableLayout>
    <TableV2 loading={loading}>
      <thead>
        <tr>
          <th>Title</th>
          <th>Status</th>
          <th className="hr-table__wide">Sign by</th>
          <th className="hr-table__wide">Started</th>
        </tr>
      </thead>
      <tbody>
        {letters.map((letter) => (
          <tr key={letter.id}>
            <td>
              <Link href={`/employees/letters/${letter.id}`}>
                <a>{letter.title}</a>
              </Link>
              <span className="onboarding-table__note">
                {recipientName(letter)}
                {letter.candidate && !letter.employee && ', candidate'}
              </span>
            </td>
            <td>
              <StatusChip
                status={LETTER_STATUS_CHIPS[letter.status]}
                label={LETTER_STATUSES[letter.status]}
              />
              {letter.emailFailed && (
                <span className="hr-table__problem">Email not sent</span>
              )}
              {letter.notSentReason && (
                <span className="hr-table__problem">
                  Not sent: {letter.notSentReason}
                </span>
              )}
            </td>
            <td className="hr-table__wide">{formatDay(letter.signBy)}</td>
            <td className="hr-table__wide">{formatDay(letter.createdAt)}</td>
          </tr>
        ))}
      </tbody>
    </TableV2>
  </TableLayout>
);
