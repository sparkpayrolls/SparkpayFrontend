import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { PaginationMeta, Probation } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { DecideProbationModal } from '@/components/Onboarding/decide-probation-modal.component';
import { fullDay } from '@/components/Onboarding/onboarding.helpers';
import { OnboardingFrame } from '@/components/Onboarding/onboarding-frame.component';
import {
  recommendationText,
  today,
} from '@/components/Onboarding/probation.helpers';
import { ProbationLength } from '@/components/Onboarding/probation-length.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

type View = 'open' | 'decided';

const Status = ({ status, endsOn }: Probation) => {
  if (status === 'confirmed') {
    return <StatusChip status="completed" label="Confirmed" />;
  }
  if (status === 'ended') return <StatusChip status="failed" label="Ended" />;

  return endsOn < today() ? (
    <StatusChip status="failed" label="Decision late" />
  ) : (
    <StatusChip status="pending" label="On probation" />
  );
};

/** Who is on probation, what their manager recommends, and HR's decision. */
const ProbationPage: NextPage = () => {
  const enabled = isFeatureOn('onboarding');
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [rows, setRows] = useState<Probation[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [params, setParams] = useState({
    status: 'open' as View,
    page: 1,
    limit: 20,
  });
  const [state, setState] = useState<'loading' | 'ready' | 'failed' | 'off'>(
    'loading',
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for a list that has since changed is dropped
    let current = true;
    setState('loading');
    $api.onboarding
      .getProbations(params)
      .then((res) => {
        if (!current) return;
        setRows(res.data);
        setMeta(res.meta);
        setState('ready');
      })
      .catch((error) => {
        if (!current) return;
        setRows([]);
        if (HttpError.parse(error).status === 404) {
          // the server's switch for this company is off
          setState('off');
          return;
        }
        setState('failed');
        notifyError(error, 'Probation not loaded');
      });

    return () => {
      current = false;
    };
  }, [enabled, params, attempt]);

  const decide = (probation: Probation) =>
    NiceModal.show(DecideProbationModal, { probation }).then(() => {
      toast.success('Decision saved');
      setAttempt((count) => count + 1);
    });

  const choice = (status: View, label: string) => (
    <Button
      label={label}
      aria-pressed={params.status === status}
      primary={params.status === status}
      onClick={() => setParams((now) => ({ ...now, status, page: 1 }))}
    />
  );
  const isOpen = params.status === 'open';

  return (
    <DashboardLayout pageTitle="Probation">
      <Head>
        <title>Probation</title>
      </Head>
      {!enabled || state === 'off' ? (
        <FeatureOff />
      ) : (
        <OnboardingFrame
          back={{ href: '/employees', label: 'Employees' }}
          title="Onboarding"
          tab="probation"
        >
          <ProbationLength canWrite={canWrite} />
          <div className="onboarding__actions probation__views">
            {choice('open', 'On probation')}
            {choice('decided', 'Decided')}
          </div>
          <TableLayout>
            <TableV2 loading={state === 'loading'}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Review date</th>
                  <th className="onboarding-table__progress">
                    Manager recommends
                  </th>
                  <th>Status</th>
                  <th className="onboarding-table__action">
                    {isOpen ? 'Decision' : 'Letter'}
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      {personName(row.person)}
                      <span className="onboarding-table__note">
                        {row.manager
                          ? `Manager: ${personName(row.manager)}`
                          : 'No line manager'}
                      </span>
                    </td>
                    <td>
                      {fullDay(row.endsOn)}
                      {row.extensions.length > 0 && (
                        <span className="onboarding-table__note">Extended</span>
                      )}
                    </td>
                    <td className="onboarding-table__progress">
                      {row.canDecide ? recommendationText(row) : 'Not shown'}
                    </td>
                    <td>
                      <Status {...row} />
                    </td>
                    <td className="onboarding-table__action">
                      {isOpen && canWrite && row.canDecide && (
                        <button
                          type="button"
                          className="onboarding-link"
                          aria-label={`Decide for ${personName(row.person)}`}
                          onClick={() => decide(row)}
                        >
                          Decide
                        </button>
                      )}
                      {isOpen && !row.canDecide && 'Someone else decides yours'}
                      {row.letter && (
                        <span className="onboarding-table__note">
                          <Link href={`/employees/letters/${row.letter.id}`}>
                            <a>Open letter</a>
                          </Link>
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {state === 'ready' && rows.length === 0 && (
            <TableEmptyState
              text={isOpen ? 'Nobody is on probation' : 'No decisions yet'}
            />
          )}
          {state === 'failed' && (
            <Button
              label="Try again"
              onClick={() => setAttempt((count) => count + 1)}
            />
          )}
          <Pagination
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
        </OnboardingFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ProbationPage, ['Employee', 'read']);
