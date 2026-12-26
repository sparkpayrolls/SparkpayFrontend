import Link from 'next/link';
import { Letter } from 'src/api/types';
import { personName } from '../EmploymentProfile/employment-profile.helpers';
import { formatDay } from '../HrDocument/hr-document.helpers';
import { StatusChip } from '../StatusChip/status-chip.component';
import { TableV2 } from '../Table/Table.component';
import { LETTER_STATUS_CHIPS, LETTER_STATUSES } from './letter.helpers';

/** Letters, one on each row, with where each one stands. */
export const LetterTable = ({
  letters,
  loading,
}: {
  letters: Letter[];
  loading: boolean;
}) => (
  <TableV2 loading={loading}>
    <thead>
      <tr>
        <th>Title</th>
        <th>Employee</th>
        <th>Status</th>
        <th>Sign by</th>
        <th>Started</th>
      </tr>
    </thead>
    <tbody>
      {letters.map((letter) => (
        <tr key={letter.id}>
          <td>
            <Link href={`/employees/letters/${letter.id}`}>
              <a>{letter.title}</a>
            </Link>
          </td>
          <td>{personName(letter.employee)}</td>
          <td>
            <StatusChip
              status={LETTER_STATUS_CHIPS[letter.status]}
              label={LETTER_STATUSES[letter.status]}
            />
            {letter.emailFailed && (
              <span className="text__danger"> (email not sent)</span>
            )}
            {letter.notSentReason && (
              <p className="hr-document__note text__danger">
                Not sent: {letter.notSentReason}
              </p>
            )}
          </td>
          <td>{formatDay(letter.signBy)}</td>
          <td>{formatDay(letter.createdAt)}</td>
        </tr>
      ))}
    </tbody>
  </TableV2>
);
