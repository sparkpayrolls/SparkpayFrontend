import { Drawer } from 'antd';
import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { ClaimState, EmployeeClaim, PaginationMeta } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { personName } from '@/components/Approvals/approvals.helpers';
import { Button } from '@/components/Button/Button.component';
import { ClaimDetails } from '@/components/Claims/claim-details.component';
import {
  CLAIM_STATUSES,
  claimDays,
  naira,
  payLabel,
} from '@/components/Claims/claim.helpers';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { ClaimsFrame, HrFilter } from '@/components/HrPage/hr-page.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

const STATUS_OPTIONS = Object.entries(CLAIM_STATUSES).map(
  ([value, { label }]) => ({ value, label }),
);

/** Every claim employees sent. They are decided in Approvals (M03-04). */
const ClaimsPage: NextPage = () => {
  const enabled = isFeatureOn('claims');
  const [claims, setClaims] = useState<EmployeeClaim[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [params, setParams] = useState<{
    page: number;
    limit: number;
    status?: ClaimState;
  }>({ page: 1, limit: 20 });
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [switchedOff, setSwitchedOff] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [open, setOpen] = useState<EmployeeClaim | null>(null);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for a filter that has since changed is dropped
    let isCurrent = true;
    setLoading(true);
    setFailed(false);
    $api.claims
      .getClaims(params)
      .then((loaded) => {
        if (!isCurrent) return;
        setClaims(loaded.data);
        setMeta(loaded.meta);
      })
      .catch((error) => {
        if (!isCurrent) return;
        if (HttpError.parse(error).status === 404) {
          // the server's switch for this company is off
          setSwitchedOff(true);
          return;
        }
        setClaims([]);
        setMeta(undefined);
        setFailed(true);
        notifyError(error, 'Claims not loaded');
      })
      .finally(() => isCurrent && setLoading(false));

    return () => {
      isCurrent = false;
    };
  }, [enabled, params, attempt]);

  return (
    <DashboardLayout pageTitle="Claims">
      <Head>
        <title>Claims</title>
      </Head>
      {!enabled || switchedOff ? (
        <FeatureOff />
      ) : (
        <ClaimsFrame tab="claims">
          <div className="hr-filters">
            <HrFilter
              label="Status"
              all="All statuses"
              value={params.status}
              options={STATUS_OPTIONS}
              onChange={(status) =>
                setParams((now) => ({
                  ...now,
                  page: 1,
                  status: status as ClaimState | undefined,
                }))
              }
            />
          </div>
          {claims.some(({ status }) => status === 'submitted') && (
            <Link href="/approvals">
              <a className="onboarding-link">
                Decide the ones that are waiting
              </a>
            </Link>
          )}
          <Drawer
            visible={!!open}
            onClose={() => setOpen(null)}
            destroyOnClose
            placement="right"
            title={open ? personName(open.employee) : ''}
          >
            {open && <ClaimDetails claimId={open.id} />}
          </Drawer>
          <TableLayout>
            <TableV2 loading={loading}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Amount</th>
                  <th className="hr-table__wide">For</th>
                  <th>Status</th>
                  <th className="onboarding-table__action">Actions</th>
                </tr>
              </thead>
              <tbody>
                {claims.map((claim) => (
                  <tr key={claim.id}>
                    <td>
                      {personName(claim.employee)}
                      <span className="onboarding-table__note">
                        {claim.name}
                      </span>
                    </td>
                    <td>{naira(claim.amountKobo)}</td>
                    <td className="hr-table__wide">{claimDays(claim)}</td>
                    <td>
                      <StatusChip {...CLAIM_STATUSES[claim.status]} />
                      {claim.pay && (
                        <span className="onboarding-table__note">
                          {payLabel(claim.pay)}
                        </span>
                      )}
                      {claim.status === 'submitted' &&
                        claim.flags.length > 0 && (
                          <span className="onboarding-table__note hr-table__problem">
                            Needs a closer look
                          </span>
                        )}
                    </td>
                    <td className="onboarding-table__action">
                      <button
                        type="button"
                        className="onboarding-link"
                        aria-label={`View ${claim.name} from ${personName(
                          claim.employee,
                        )}`}
                        onClick={() => setOpen(claim)}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {!loading && failed && (
            <div className="flex flex-col items-center gap-2">
              <TableEmptyState text="We could not load the claims." />
              <Button
                label="Try again"
                onClick={() => setAttempt((count) => count + 1)}
              />
            </div>
          )}
          {!loading && !failed && claims.length === 0 && (
            <TableEmptyState
              text={
                params.status ? 'No claims match this filter' : 'No claims yet'
              }
            />
          )}
          <Pagination
            noun="claims"
            nounOne="claim"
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
        </ClaimsFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ClaimsPage, ['Employee', 'read']);
