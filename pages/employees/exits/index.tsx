import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useEffect, useState } from 'react';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { Exit, PaginationMeta } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { EXIT_TABS, exitChip } from '@/components/Exits/exit.helpers';
import { StartExitModal } from '@/components/Exits/start-exit-modal.component';
import { fullDay } from '@/components/Onboarding/onboarding.helpers';
import {
  OnboardingFrame,
  StepsDone,
} from '@/components/Onboarding/onboarding-frame.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

/** People who are leaving, and how far their checklists are. */
const ExitsPage: NextPage = () => {
  const enabled = isFeatureOn('exits');
  const router = useRouter();
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [exits, setExits] = useState<Exit[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [params, setParams] = useState({ page: 1, limit: 20 });
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed' | 'off'>(
    'loading',
  );
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!enabled) return undefined;
    // an answer for a page that has since changed is dropped
    let current = true;
    setStatus('loading');
    $api.exit
      .getExits(params)
      .then((res) => {
        if (!current) return;
        setExits(res.data);
        setMeta(res.meta);
        setStatus('ready');
      })
      .catch((error) => {
        if (!current) return;
        if (HttpError.parse(error).status === 404) {
          // the server's switch for this company is off
          setStatus('off');
          return;
        }
        setExits([]);
        setStatus('failed');
        notifyError(error, 'Exit checklists not loaded');
      });

    return () => {
      current = false;
    };
  }, [enabled, params, attempt]);

  const start = () =>
    NiceModal.show(StartExitModal).then((exit) =>
      router.push(`/employees/exits/${(exit as Exit).id}`),
    );

  return (
    <DashboardLayout pageTitle="Leaving">
      <Head>
        <title>Leaving</title>
      </Head>
      {!enabled || status === 'off' ? (
        <FeatureOff />
      ) : (
        <OnboardingFrame
          title="Leaving"
          tab="people"
          tabs={EXIT_TABS}
          tabsLabel="Leaving"
          action={
            canWrite && (
              <Button label="Start exit checklist" primary onClick={start} />
            )
          }
        >
          <TableLayout>
            <TableV2 loading={status === 'loading'}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Last day</th>
                  <th className="onboarding-table__progress">Progress</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {exits.map((exit) => (
                  <tr key={exit.id}>
                    <td>
                      <Link href={`/employees/exits/${exit.id}`}>
                        <a>{exit.employee.name}</a>
                      </Link>
                      <span className="onboarding-table__note">
                        {exit.templateName}
                      </span>
                    </td>
                    <td>{fullDay(exit.lastDay)}</td>
                    <td className="onboarding-table__progress">
                      <StepsDone {...exit.progress} />
                    </td>
                    <td>
                      <StatusChip {...exitChip(exit.progress)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {status === 'ready' && exits.length === 0 && (
            <TableEmptyState text="Nobody is leaving" />
          )}
          {status === 'failed' && (
            <Button
              label="Try again"
              onClick={() => setAttempt((count) => count + 1)}
            />
          )}
          <Pagination
            noun="checklists"
            nounOne="checklist"
            meta={meta}
            perPageItems={['20', '50', '100']}
            refresh={({ page, perPage }) =>
              setParams((now) => ({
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

export default withAuth(ExitsPage, ['Employee', 'read']);
