import Head from 'next/head';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { ClaimReport } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Button } from '@/components/Button/Button.component';
import {
  moveMonth,
  monthLabel,
  naira,
  thisMonth,
} from '@/components/Claims/claim.helpers';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import {
  ClaimsFrame,
  HrFigures,
  HrSection,
} from '@/components/HrPage/hr-page.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

/** Approved claims by department, one month at a time (M03-05). */
const ClaimReportPage: NextPage = () => {
  const enabled = isFeatureOn('claims');
  const [month, setMonth] = useState(thisMonth);
  const [report, setReport] = useState<ClaimReport | null>(null);
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((count) => count + 1), []);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for a month that is no longer shown is dropped
    let isCurrent = true;
    setFailed(false);
    $api.claims
      .getReport(month)
      .then((loaded) => {
        if (isCurrent) setReport(loaded);
      })
      .catch((error) => {
        if (!isCurrent) return;
        if (HttpError.parse(error).status === 404) {
          // the server's switch for this company is off
          setSwitchedOff(true);
          return;
        }
        setFailed(true);
        notifyError(error, 'Report not loaded');
      });

    return () => {
      isCurrent = false;
    };
  }, [enabled, month, version]);

  const shown = report?.month === month ? report : null;

  return (
    <DashboardLayout pageTitle="Claims">
      <Head>
        <title>Claims report</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <ClaimsFrame tab="report">
          <HrSection
            title={monthLabel(month)}
            aside={
              <div className="hr-row-actions is-beside">
                <button
                  type="button"
                  className="onboarding-link"
                  onClick={() => setMonth(moveMonth(month, -1))}
                >
                  Month before
                </button>
                <button
                  type="button"
                  className="onboarding-link"
                  disabled={month >= thisMonth()}
                  onClick={() => setMonth(moveMonth(month, 1))}
                >
                  Month after
                </button>
              </div>
            }
          >
            <p>
              Approved claims for work and expenses dated in this month. They
              can be paid in a later month.
            </p>
            {shown && shown.people > 0 && (
              <HrFigures
                items={[
                  { label: 'People', value: shown.people },
                  {
                    label: 'Overtime and allowances',
                    value: naira(shown.workKobo),
                  },
                  { label: 'Expenses', value: naira(shown.expensesKobo) },
                  { label: 'Paid so far', value: naira(shown.paidKobo) },
                ]}
              />
            )}
            <TableLayout>
              <TableV2 loading={!shown && !failed}>
                <thead>
                  <tr>
                    <th>Department</th>
                    <th className="hr-table__wide">People</th>
                    <th>Overtime and allowances</th>
                    <th>Expenses</th>
                    <th className="hr-table__wide">Paid so far</th>
                  </tr>
                </thead>
                <tbody>
                  {shown?.departments.map((row) => (
                    <tr key={row.department ?? ''}>
                      <td>{row.department ?? 'No department'}</td>
                      <td className="hr-table__wide">{row.people}</td>
                      <td>{naira(row.workKobo)}</td>
                      <td>{naira(row.expensesKobo)}</td>
                      <td className="hr-table__wide">{naira(row.paidKobo)}</td>
                    </tr>
                  ))}
                </tbody>
              </TableV2>
            </TableLayout>
            {failed && (
              <div className="flex flex-col items-center gap-2">
                <TableEmptyState text="We could not load the report." />
                <Button label="Try again" onClick={reload} />
              </div>
            )}
            {!failed && shown?.departments.length === 0 && (
              <TableEmptyState text="No approved claims in this month" />
            )}
          </HrSection>
        </ClaimsFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ClaimReportPage, ['Employee', 'read']);
