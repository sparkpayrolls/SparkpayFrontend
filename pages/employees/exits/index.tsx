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
import { exitChip } from '@/components/Exits/exit.helpers';
import { StartExitModal } from '@/components/Exits/start-exit-modal.component';
import { fullDay } from '@/components/Onboarding/onboarding.helpers';
import { Pagination } from '@/components/Pagination/pagination.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

const EMPTY: Record<string, string> = {
  open: 'Nobody is leaving right now.',
  complete: 'No exit checklists are complete yet.',
  '': 'No exit checklists yet. Add a template, then start one when someone is leaving.',
};

/** People who are leaving, and how far their checklists are. */
const ExitsPage: NextPage = () => {
  const enabled = isFeatureOn('exits');
  const router = useRouter();
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [exits, setExits] = useState<Exit[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [params, setParams] = useState({ page: 1, limit: 20, state: '' });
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
      .getExits({ ...params, state: params.state || undefined })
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
        <div className="hr-document">
          <div className="hr-document__header">
            <Link href="/employees">
              <a>Back to employees</a>
            </Link>
            <Link href="/employees/exits/templates">
              <a>Templates</a>
            </Link>
          </div>
          <label className="ask-hr__field hr-document__filter">
            Show
            <select
              value={params.state}
              onChange={(e) =>
                setParams((now) => ({
                  ...now,
                  page: 1,
                  state: e.target.value,
                }))
              }
            >
              <option value="">Everyone</option>
              <option value="open">In progress</option>
              <option value="complete">Complete</option>
            </select>
          </label>
          <TableLayout
            title="People leaving"
            buttons={
              canWrite
                ? [
                    {
                      label: 'Start exit checklist',
                      primary: true,
                      action: start,
                    },
                  ]
                : []
            }
          >
            <TableV2 loading={status === 'loading'}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Last day</th>
                  <th>Template</th>
                  <th>Steps done</th>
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
                    </td>
                    <td>{fullDay(exit.lastDay)}</td>
                    <td>{exit.templateName}</td>
                    <td>
                      {exit.progress.done} of {exit.progress.total}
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
            <TableEmptyState text={EMPTY[params.state]} />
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
                ...now,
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

export default withAuth(ExitsPage, ['Employee', 'read']);
