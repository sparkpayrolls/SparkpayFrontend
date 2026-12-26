import Link from 'next/link';
import { ReactNode } from 'react';
import { TimeReport as Report } from 'src/api/types';
import { personName } from '../Approvals/approvals.helpers';
import { StatusChip } from '../StatusChip/status-chip.component';
import { TableLayout } from '../Table/table-layout.component';
import { TableV2 } from '../Table/Table.component';
import {
  duration,
  projectName,
  TIMESHEET_STATUSES,
  weekLabel,
} from './timesheet.helpers';

const Hours = ({
  title,
  heads,
  children,
}: {
  title: string;
  heads: string[];
  children: ReactNode;
}) => (
  <TableLayout title={title}>
    <TableV2>
      <thead>
        <tr>
          {heads.map((head) => (
            <th key={head}>{head}</th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </TableV2>
  </TableLayout>
);

/** Where the time went, and who has not handed in their week (M05-10). */
export const TimeReport = ({ report }: { report: Report }) => (
  <>
    <dl className="ask-hr__figures">
      <div>
        <dt>Total time</dt>
        <dd>{duration(report.totalSeconds)}</dd>
      </div>
      <div>
        <dt>Billable</dt>
        <dd>{duration(report.billableSeconds)}</dd>
      </div>
      <div>
        <dt>Not billable</dt>
        <dd>{duration(report.totalSeconds - report.billableSeconds)}</dd>
      </div>
    </dl>
    {report.unconfirmedSeconds > 0 && (
      <p>
        {`${duration(report.unconfirmedSeconds)} of this comes from timers that were left on. It may change when the employee says when they finished.`}
      </p>
    )}
    <Hours title="By person" heads={['Employee', 'Time', 'Billable']}>
      {report.byEmployee.map(({ employee, seconds, billableSeconds }) => (
        <tr key={employee.id}>
          <td>{personName(employee)}</td>
          <td>{duration(seconds)}</td>
          <td>{duration(billableSeconds)}</td>
        </tr>
      ))}
    </Hours>
    <Hours title="By project" heads={['Project', 'Time', 'Billable']}>
      {report.byProject.map(({ project, seconds }) => (
        <tr key={project?.id ?? 'none'}>
          <td>{projectName(project) ?? 'No project'}</td>
          <td>{duration(seconds)}</td>
          <td>{project?.billable ? 'Yes' : 'No'}</td>
        </tr>
      ))}
    </Hours>
    <Hours title="By client" heads={['Client', 'Time', 'Billable']}>
      {report.byClient.map(({ client, seconds, billableSeconds }) => (
        <tr key={client ?? ''}>
          <td>{client ?? 'No client'}</td>
          <td>{duration(seconds)}</td>
          <td>{duration(billableSeconds)}</td>
        </tr>
      ))}
    </Hours>
    {report.missing.length > 0 && (
      <>
        <Hours
          title="Missing timesheets"
          heads={['Employee', 'Week', 'Time', 'Status']}
        >
          {report.missing.map(({ employee, week, status, seconds }) => (
            <tr key={`${employee.id} ${week}`}>
              <td>{personName(employee)}</td>
              <td>{weekLabel(week)}</td>
              <td>{duration(seconds)}</td>
              <td>
                <StatusChip {...TIMESHEET_STATUSES[status]} />
              </td>
            </tr>
          ))}
        </Hours>
        <p>
          These people tracked time in a week that has ended and have not handed
          it in. See every week in{' '}
          <Link href="/time-tracking/timesheets">
            <a className="ask-hr__link">Weekly timesheets</a>
          </Link>
          .
        </p>
      </>
    )}
  </>
);
