import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { LetterTemplate, PaginationMeta } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { formatDay } from '@/components/HrDocument/hr-document.helpers';
import { templateKindLabel } from '@/components/Letter/letter.helpers';

const LetterTemplatesPage: NextPage = () => {
  const enabled = isFeatureOn('documents');
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [templates, setTemplates] = useState<LetterTemplate[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );
  const [params, setParams] = useState({ page: 1, limit: 20 });

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const res = await $api.letter.getTemplates(params);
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
    <DashboardLayout pageTitle="Letter templates">
      <Head>
        <title>Letter templates</title>
      </Head>
      {!enabled ? (
        <FeatureOff />
      ) : (
        <div>
          <Link href="/employees/letters">
            <a>Back to letters</a>
          </Link>
          <TableLayout
            title="Letter templates"
            buttons={
              canWrite
                ? [
                    {
                      label: 'New template',
                      primary: true,
                      href: '/employees/letters/templates/new',
                    },
                  ]
                : undefined
            }
          >
            <TableV2 loading={status === 'loading'}>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Type</th>
                  <th>Last changed</th>
                </tr>
              </thead>
              <tbody>
                {templates.map((template) => (
                  <tr key={template.id}>
                    <td>
                      <Link
                        href={`/employees/letters/templates/${template.id}`}
                      >
                        <a>{template.name}</a>
                      </Link>
                    </td>
                    <td>{templateKindLabel(template.kind)}</td>
                    <td>{formatDay(template.updatedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {status === 'ready' && templates.length === 0 && (
            <TableEmptyState text="Write a letter once and use it for everyone." />
          )}
          {status === 'failed' && (
            <button type="button" onClick={load}>
              Try again
            </button>
          )}
          <Pagination
            meta={meta}
            perPageItems={['20', '50', '100']}
            refresh={({ page, perPage }) =>
              setParams({ page: Number(page) || 1, limit: Number(perPage) })
            }
          />
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LetterTemplatesPage, ['Employee', 'read']);
