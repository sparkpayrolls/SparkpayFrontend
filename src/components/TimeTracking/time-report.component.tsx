import Link from 'next/link';
import { ReactNode } from 'react';
import { TimeReport as Report } from 'src/api/types';
import { personName } from '../Approvals/approvals.helpers';
import { HrFigures, HrNotice, HrSection } from '../HrPage/hr-page.component';
import { StatusChip } from '../StatusChip/status-chip.component';
import { TableLayout } from '../Table/table-layout.component';
import { TableV2 } from '../Table/Table.component';
import {
  FEWER_THAN_CLAIMED,
  OVERTIME_CLAIM_STATUSES,
} from './overtime.helpers';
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
  <HrSection title={title}>
    <TableLayout>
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
  </HrSection>
);

/** Where the time went, and who has not handed in their week (M05-10). */
export const TimeReport = ({ report }: { report: Report }) => (
  <>
    <HrFigures
      items={[
        { label: 'Total time', value: duration(report.totalSeconds) },
        { label: 'Billable', value: duration(report.billableSeconds) },
        {
          label: 'Not billable',
          value: duration(report.totalSeconds - report.billableSeconds),
        },
      ]}
    />
    {report.unconfirmedSeconds > 0 && (
      <HrNotice>
        {`${duration(report.unconfirmedSeconds)} of this comes from timers that were left on. It may change when the employee says when they finished.`}
      </HrNotice>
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
    {report.overtime && (
      // M05-11: only while overtime is on for the company
      <Hours
        title="Overtime"
        heads={['Employee', 'Week', 'Normal hours', 'Extra hours', 'Overtime claim']}
      >
        {report.overtime.length === 0 && (
          <tr>
            <td colSpan={5}>No overtime in these dates.</td>
          </tr>
        )}
        {report.overtime.map(
          ({
            employee,
            week,
            normalSeconds,
            extraSeconds,
            claims,
            fewerThanClaimed,
          }) => (
            <tr key={`${employee?.id} ${week}`}>
              <td>{personName(employee)}</td>
              <td>{weekLabel(week)}</td>
              <td>{duration(normalSeconds)}</td>
              <td>{duration(extraSeconds)}</td>
              <td>
                {claims.length === 0
                  ? 'No claim'
                  : claims.map((status, index) => (
                      <StatusChip
                        key={`${status} ${index}`}
                        {...OVERTIME_CLAIM_STATUSES[status]}
                      />
                    ))}
                {fewerThanClaimed && (
                  <span className="onboarding-table__note text__danger">
                    {FEWER_THAN_CLAIMED}
                  </span>
                )}
              </td>
            </tr>
          ),
        )}
      </Hours>
    )}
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
        <p className="hr-hint">
          Their week has ended and they have not handed it in.{' '}
          <Link href="/time-tracking/timesheets">
            <a className="onboarding-link">See every week</a>
          </Link>
        </p>
      </>
    )}
  </>
);
