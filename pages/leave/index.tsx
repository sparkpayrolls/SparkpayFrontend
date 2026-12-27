import NiceModal from '@ebay/nice-modal-react';
import { Drawer } from 'antd';
import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { LeaveRequest, PaginationMeta } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { personName } from '@/components/Approvals/approvals.helpers';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { HrFilter, LeaveFrame } from '@/components/HrPage/hr-page.component';
import { LeaveDetails } from '@/components/Leave/leave-details.component';
import {
  datesText,
  daysText,
  LEAVE_STATUS_OPTIONS,
  LEAVE_STATUSES,
} from '@/components/Leave/leave-request.helpers';
import { RecordLeaveModal } from '@/components/Leave/record-leave-form.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

/** Everybody's leave, and recording it for them (M04-04). */
const LeavePage: NextPage = () => {
  const enabled = isFeatureOn('leave');
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [view, setView] = useState<'loading' | 'ready' | 'failed' | 'off'>(
    'loading',
  );
  const [status, setStatus] = useState('');
  const [page, setPage] = useState<Record<string, unknown>>({});
  const [version, setVersion] = useState(0);
  const [open, setOpen] = useState<LeaveRequest | null>(null);
  const reload = useCallback(() => setVersion((count) => count + 1), []);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for a list that has since changed is dropped
    let isCurrent = true;
    setView('loading');
    $api.leave
      .getRequests({ ...page, ...(status ? { status } : {}) })
      .then((res) => {
        if (!isCurrent) return;
        setRequests(res.data);
        setMeta(res.meta);
        setView('ready');
      })
      .catch((error) => {
        if (!isCurrent) return;
        if (HttpError.parse(error).status === 404) {
          // the server's switch for this company is off
          setView('off');
          return;
        }
        setRequests([]);
        setView('failed');
        notifyError(error, 'Leave not loaded');
      });

    return () => {
      isCurrent = false;
    };
  }, [enabled, status, page, version]);

  const record = () =>
    NiceModal.show(RecordLeaveModal).then(() => {
      toast.success('Leave recorded');
      reload();
    });

  return (
    <DashboardLayout pageTitle="Leave">
      <Head>
        <title>Leave</title>
      </Head>
      {!enabled || view === 'off' ? (
        <FeatureOff />
      ) : (
        <LeaveFrame
          tab="requests"
          action={
            canWrite && <Button label="Record leave" primary onClick={record} />
          }
        >
          <div className="hr-filters">
            <HrFilter
              label="Status"
              all="All statuses"
              value={status}
              options={LEAVE_STATUS_OPTIONS}
              onChange={(value = '') => {
                setStatus(value);
                setPage({ page: 1 });
              }}
            />
          </div>
          <TableLayout>
            <TableV2 loading={view === 'loading'}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Dates</th>
                  <th className="hr-table__wide">Uses</th>
                  <th>Status</th>
                  <th className="onboarding-table__action">Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <tr key={request.id}>
                    <td>
                      {personName(request.employee)}
                      <span className="onboarding-table__note">
                        {request.policyName}
                      </span>
                    </td>
                    <td>{datesText(request)}</td>
                    <td className="hr-table__wide">{daysText(request.days)}</td>
                    <td>
                      <StatusChip {...LEAVE_STATUSES[request.status]} />
                    </td>
                    <td className="onboarding-table__action">
                      <button
                        type="button"
                        className="onboarding-link"
                        aria-label={`View ${personName(request.employee)}`}
                        onClick={() => setOpen(request)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {view === 'failed' && (
            <div className="flex flex-col items-center gap-2">
              <TableEmptyState text="We could not load the leave." />
              <Button label="Try again" onClick={reload} />
            </div>
          )}
          {view === 'ready' && requests.length === 0 && (
            <TableEmptyState
              text={
                status
                  ? 'No leave has this status'
                  : 'Nobody has asked for leave yet'
              }
            />
          )}
          {requests.some((request) => request.status === 'pending') && (
            <Link href="/approvals">
              <a className="onboarding-link">
                Decide the ones that are waiting
              </a>
            </Link>
          )}
          <Pagination meta={meta} refresh={(next) => setPage(next)} />
          <Drawer
            visible={!!open}
            onClose={() => setOpen(null)}
            destroyOnClose
            placement="right"
            title={open ? personName(open.employee) : ''}
          >
            {open && (
              <LeaveDetails
                requestId={open.id}
                canCancel={canWrite}
                showStatus
                onCancelled={reload}
              />
            )}
          </Drawer>
        </LeaveFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LeavePage, ['Employee', 'read']);
