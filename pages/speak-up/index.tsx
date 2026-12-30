import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { PaginationMeta, SpeakUpReport } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import {
  HrFilter,
  HrNotice,
  SpeakUpFrame,
} from '@/components/HrPage/hr-page.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import {
  concernLabel,
  formatDay,
  REPORT_CHIPS,
  STATUS_OPTIONS,
  statusLabel,
} from '@/components/SpeakUp/speak-up.helpers';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

const SpeakUpPage: NextPage = () => {
  const enabled = isFeatureOn('speakUp');
  const administrator = useAppSelector((state) => state.administrator);
  const [reports, setReports] = useState<SpeakUpReport[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [params, setParams] = useState<{
    page: number;
    limit: number;
    status?: string;
  }>({ page: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for a filter that has since changed is dropped
    let current = true;
    setLoading(true);
    setFailed(false);
    $api.speakUp
      .getReports(params)
      .then((res) => {
        if (!current) return;
        setReports(res.data);
        setMeta(res.meta);
      })
      .catch((error) => {
        if (!current) return;
        if (HttpError.parse(error).status === 404) {
          // the server's switch for this company is off
          setSwitchedOff(true);
          return;
        }
        setReports([]);
        setMeta(undefined);
        setFailed(true);
        notifyError(error, 'Reports not loaded');
      })
      .finally(() => current && setLoading(false));

    return () => {
      current = false;
    };
  }, [enabled, params, attempt]);

  return (
    <DashboardLayout pageTitle="Speak Up">
      <Head>
        <title>Speak Up</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <SpeakUpFrame tab="reports" isOwner={!!administrator?.isRoot}>
          <HrNotice>
            Reports carry no name. Please do not try to find out who sent one.
          </HrNotice>
          <div className="hr-filters">
            <HrFilter
              label="Status"
              all="All statuses"
              value={params.status}
              options={STATUS_OPTIONS}
              onChange={(status) =>
                setParams((now) => ({ ...now, page: 1, status }))
              }
            />
          </div>
          <TableLayout>
            <TableV2 loading={loading}>
              <thead>
                <tr>
                  <th>About</th>
                  <th>Status</th>
                  <th className="hr-table__wide">Received</th>
                  <th>Last message</th>
                </tr>
              </thead>
              <tbody>
                {reports.map((report) => (
                  <tr key={report.id}>
                    <td>
                      <Link href={`/speak-up/${report.id}`}>
                        <a>{concernLabel(report.concern)}</a>
                      </Link>
                      {report.toContact && (
                        <span className="onboarding-table__note">
                          Only you can see this
                        </span>
                      )}
                    </td>
                    <td>
                      <StatusChip
                        status={REPORT_CHIPS[report.status]}
                        label={statusLabel(report.status)}
                      />
                    </td>
                    <td className="hr-table__wide">
                      {formatDay(report.receivedOn)}
                    </td>
                    <td>{formatDay(report.lastMessageOn)}</td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {!loading && failed && (
            <div className="flex flex-col items-center gap-2">
              <TableEmptyState text="We could not load the reports." />
              <Button
                label="Try again"
                onClick={() => setAttempt((count) => count + 1)}
              />
            </div>
          )}
          {!loading && !failed && reports.length === 0 && (
            <TableEmptyState
              text={
                params.status
                  ? 'No reports match this status'
                  : 'No reports yet'
              }
            />
          )}
          <Pagination
            noun="reports"
            nounOne="report"
            meta={meta}
            perPageItems={['20', '50', '100']}
            refresh={({ page, perPage }) =>
              setParams((now) => ({
                ...now,
                page: Number(page) || 1,
                limit: Number(perPage) || now.limit,
              }))
            }
          />
        </SpeakUpFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(SpeakUpPage, ['Employee', 'read']);
