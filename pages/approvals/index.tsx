import { StatusChip } from '@/components/StatusChip/status-chip.component';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import { Drawer } from 'antd';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { ApprovalRequest, PaginationMeta } from 'src/api/types';
import { isFeatureOn } from 'src/helpers/features';
import { notifyError } from 'src/helpers/errors/notify-error';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { formatDay } from '@/components/HrDocument/hr-document.helpers';
import { HrFilter } from '@/components/HrPage/hr-page.component';
import { PageFrame } from '@/components/Onboarding/onboarding-frame.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { Button } from '@/components/Button/Button.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { ApprovalDetails } from '@/components/Approvals/approval-details.component';
import {
  APPROVAL_STATUS_OPTIONS,
  APPROVAL_TYPE_OPTIONS,
  approvalStatusLabel,
  approvalTypeLabel,
  personName,
  stepKindLabel,
} from '@/components/Approvals/approvals.helpers';

type Filters = { type: string; status: string };

const ApprovalsPage: NextPage = () => {
  const enabled = isFeatureOn('approvals');
  const administrator = useAppSelector((state) => state.administrator);
  const canDecide = Util.canActivate([['Employee', 'write']], administrator);
  // M04-12: a leave allowance is pay
  const canSeePay = Util.canActivate([['Payroll', 'read']], administrator);
  const [requests, setRequests] = useState<ApprovalRequest[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [filters, setFilters] = useState<Filters>({
    type: '',
    status: 'pending',
  });
  const [page, setPage] = useState<Record<string, unknown>>({});
  const [open, setOpen] = useState<ApprovalRequest | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const params: Record<string, unknown> = { ...page };
      if (filters.type) params.type = filters.type;
      if (filters.status) params.status = filters.status;
      const res = await $api.approvals.getRequests(params);
      setRequests(res.data);
      setMeta(res.meta);
    } catch (error) {
      if (HttpError.parse(error).status === 404) {
        // the server's switch for this company is off
        setSwitchedOff(true);
      } else {
        setLoadError(true);
        notifyError(error, 'Approvals not loaded');
      }
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const setFilter =
    (field: keyof Filters) =>
    (value = '') => {
      setFilters((current) => ({ ...current, [field]: value }));
      setPage({ page: 1 });
    };

  const onDecided = (saved: ApprovalRequest) => {
    setOpen(saved);
    load();
  };

  const emptyText =
    filters.status === 'pending' && !filters.type
      ? 'Nothing is waiting for a decision'
      : 'No requests match these filters';

  return (
    <DashboardLayout pageTitle="Approvals">
      <Head>
        <title>Approvals</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <PageFrame title="Approvals">
          <div className="hr-filters">
            <HrFilter
              label="Type"
              all="All types"
              value={filters.type}
              options={APPROVAL_TYPE_OPTIONS}
              onChange={setFilter('type')}
            />
            <HrFilter
              label="Status"
              all="All statuses"
              value={filters.status}
              options={APPROVAL_STATUS_OPTIONS}
              onChange={setFilter('status')}
            />
          </div>
          <TableLayout>
            <TableV2 loading={loading}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th className="hr-table__wide">Waiting on</th>
                  <th>Status</th>
                  <th className="hr-table__wide">Requested</th>
                  <th className="onboarding-table__action">Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <tr key={request.id}>
                    <td>
                      {personName(request.employee)}
                      <span className="onboarding-table__note">
                        {approvalTypeLabel(request.type)}
                      </span>
                    </td>
                    <td className="hr-table__wide">
                      {request.waitingOn
                        ? stepKindLabel(request.waitingOn)
                        : '-'}
                    </td>
                    <td>
                      <StatusChip
                        status={request.status}
                        label={approvalStatusLabel(request.status)}
                      />
                    </td>
                    <td className="hr-table__wide">
                      {formatDay(request.createdAt)}
                    </td>
                    <td className="onboarding-table__action">
                      <button
                        type="button"
                        className="onboarding-link"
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
          {!loading && loadError && (
            <div className="flex flex-col items-center gap-2">
              <TableEmptyState text="We could not load the requests." />
              <Button label="Try again" onClick={load} />
            </div>
          )}
          {!loading && !loadError && requests.length === 0 && (
            <TableEmptyState text={emptyText} />
          )}
          <Pagination
            noun="requests"
            nounOne="request" meta={meta} refresh={(next) => setPage(next)} />
          <Drawer
            visible={!!open}
            onClose={() => setOpen(null)}
            destroyOnClose
            placement="right"
            title="Request details"
          >
            {open && (
              <ApprovalDetails
                request={open}
                canDecide={canDecide}
                onDecided={onDecided}
                canSeePay={canSeePay}
              />
            )}
          </Drawer>
        </PageFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ApprovalsPage, ['Employee', 'read']);
