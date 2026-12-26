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
import { Onboarding, PaginationMeta } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { fullDay } from '@/components/Onboarding/onboarding.helpers';
import { StartOnboardingModal } from '@/components/Onboarding/start-onboarding-modal.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

const Progress = ({ progress }: Pick<Onboarding, 'progress'>) => {
  const { done, total, overdue } = progress;
  if (done === total) return <StatusChip status="completed" label="Complete" />;

  return overdue ? (
    <StatusChip status="failed" label={`${overdue} late`} />
  ) : (
    <StatusChip status="pending" label="In progress" />
  );
};

const OnboardingPage: NextPage = () => {
  const enabled = isFeatureOn('onboarding');
  const router = useRouter();
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [checklists, setChecklists] = useState<Onboarding[]>([]);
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
    $api.onboarding
      .getChecklists(params)
      .then((res) => {
        if (!current) return;
        setChecklists(res.data);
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
        setChecklists([]);
        setStatus('failed');
        notifyError(error, 'Onboarding not loaded');
      });

    return () => {
      current = false;
    };
  }, [enabled, params, attempt]);

  const start = () =>
    NiceModal.show(StartOnboardingModal).then((checklist) =>
      router.push(`/employees/onboarding/${(checklist as Onboarding).id}`),
    );

  return (
    <DashboardLayout pageTitle="Onboarding">
      <Head>
        <title>Onboarding</title>
      </Head>
      {!enabled || status === 'off' ? (
        <FeatureOff />
      ) : (
        <div className="hr-document">
          <div className="hr-document__header">
            <Link href="/employees">
              <a>Back to employees</a>
            </Link>
            <div className="onboarding-links">
              <Link href="/employees/onboarding/templates">
                <a>Templates</a>
              </Link>
              <Link href="/employees/onboarding/check-ins">
                <a>Check-ins</a>
              </Link>
            </div>
          </div>
          <TableLayout
            title="New hires"
            buttons={
              canWrite
                ? [{ label: 'Start onboarding', primary: true, action: start }]
                : []
            }
          >
            <TableV2 loading={status === 'loading'}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Start date</th>
                  <th>Template</th>
                  <th>Steps done</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {checklists.map((checklist) => (
                  <tr key={checklist.id}>
                    <td>
                      <Link href={`/employees/onboarding/${checklist.id}`}>
                        <a>{personName(checklist.employee)}</a>
                      </Link>
                    </td>
                    <td>{fullDay(checklist.startDate)}</td>
                    <td>{checklist.templateName}</td>
                    <td>
                      {checklist.progress.done} of {checklist.progress.total}
                    </td>
                    <td>
                      <Progress progress={checklist.progress} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {status === 'ready' && checklists.length === 0 && (
            <TableEmptyState text="Nobody is being onboarded. Start with a new hire and a template." />
          )}
          {status === 'failed' && (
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
                page: Number(page) || 1,
                limit: Number(perPage) || now.limit,
              }))
            }
          />
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(OnboardingPage, ['Employee', 'read']);
