import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { ExitTemplate, PaginationMeta } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { EXIT_TABS } from '@/components/Exits/exit.helpers';
import { fullDay } from '@/components/Onboarding/onboarding.helpers';
import { OnboardingFrame } from '@/components/Onboarding/onboarding-frame.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

const ExitTemplatesPage: NextPage = () => {
  const enabled = isFeatureOn('exits');
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [templates, setTemplates] = useState<ExitTemplate[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );
  const [params, setParams] = useState({ page: 1, limit: 20 });

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const res = await $api.exit.getTemplates(params);
      setTemplates(res.data);
      setMeta(res.meta);
      setStatus('ready');
    } catch (error) {
      setStatus('failed');
      notifyError(error, 'Templates not loaded');
    }
  }, [params]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  return (
    <DashboardLayout pageTitle="Exit templates">
      <Head>
        <title>Exit templates</title>
      </Head>
      {!enabled ? (
        <FeatureOff />
      ) : (
        <OnboardingFrame
          back={{ href: '/employees', label: 'Employees' }}
          title="Leaving"
          tab="templates"
          tabs={EXIT_TABS}
          tabsLabel="Leaving"
          action={
            canWrite && (
              <Button
                element="a"
                href="/employees/exits/templates/new"
                label="New template"
                primary
              />
            )
          }
        >
          <TableLayout>
            <TableV2 loading={status === 'loading'}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Steps</th>
                  <th>Last changed</th>
                  <th className="onboarding-table__action">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {templates.map(({ id, name, tasks, updatedAt }) => (
                  <tr key={id}>
                    <td>
                      <Link href={`/employees/exits/templates/${id}`}>
                        <a>{name}</a>
                      </Link>
                    </td>
                    <td>{tasks.length}</td>
                    <td>{fullDay(updatedAt)}</td>
                    <td className="onboarding-table__action">
                      {canWrite && (
                        <Link
                          href={`/employees/exits/templates/new?copy=${id}`}
                        >
                          <a aria-label={`Make a copy of ${name}`}>Copy</a>
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {status === 'ready' && templates.length === 0 && (
            <TableEmptyState text="No templates yet" />
          )}
          {status === 'failed' && <Button label="Try again" onClick={load} />}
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
        </OnboardingFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ExitTemplatesPage, ['Employee', 'read']);
