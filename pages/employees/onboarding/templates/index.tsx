import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { OnboardingTemplate, PaginationMeta } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { formatDay } from '@/components/HrDocument/hr-document.helpers';
import { Pagination } from '@/components/Pagination/pagination.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';

const OnboardingTemplatesPage: NextPage = () => {
  const enabled = isFeatureOn('onboarding');
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [templates, setTemplates] = useState<OnboardingTemplate[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );
  const [params, setParams] = useState({ page: 1, limit: 20 });

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const res = await $api.onboarding.getTemplates(params);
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
    <DashboardLayout pageTitle="Onboarding templates">
      <Head>
        <title>Onboarding templates</title>
      </Head>
      {!enabled ? (
        <FeatureOff />
      ) : (
        <div className="hr-document">
          <div className="hr-document__header">
            <Link href="/employees/onboarding">
              <a>Back to onboarding</a>
            </Link>
            {canWrite && (
              <Button
                element="a"
                href="/employees/onboarding/templates/new"
                label="New template"
                primary
              />
            )}
          </div>
          <TableLayout title="Templates">
            <TableV2 loading={status === 'loading'}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Steps</th>
                  <th>Last changed</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {templates.map(({ id, name, tasks, updatedAt }) => (
                  <tr key={id}>
                    <td>
                      <Link href={`/employees/onboarding/templates/${id}`}>
                        <a>{name}</a>
                      </Link>
                    </td>
                    <td>{tasks.length}</td>
                    <td>{formatDay(updatedAt)}</td>
                    <td>
                      {canWrite && (
                        <Link
                          href={`/employees/onboarding/templates/new?copy=${id}`}
                        >
                          <a aria-label={`Make a copy of ${name}`}>
                            Make a copy
                          </a>
                        </Link>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {status === 'ready' && templates.length === 0 && (
            <TableEmptyState text="Add a template for each kind of new hire, such as sales or remote staff." />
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
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(OnboardingTemplatesPage, ['Employee', 'read']);
