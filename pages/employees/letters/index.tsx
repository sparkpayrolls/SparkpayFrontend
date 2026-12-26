import { StatusChip } from '@/components/StatusChip/status-chip.component';
import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import {
  Letter,
  LetterDetails,
  LetterStatus,
  PaginationMeta,
} from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import { formatDay } from '@/components/HrDocument/hr-document.helpers';
import {
  LETTER_STATUS_CHIPS,
  LETTER_STATUSES,
} from '@/components/Letter/letter.helpers';
import { NewLetterModal } from '@/components/Letter/new-letter-modal.component';

const LettersPage: NextPage = () => {
  const enabled = isFeatureOn('documents');
  const router = useRouter();
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [letters, setLetters] = useState<Letter[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );
  const [params, setParams] = useState<{
    page: number;
    limit: number;
    status?: LetterStatus;
  }>({ page: 1, limit: 20 });

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const res = await $api.letter.getLetters(params);
      setLetters(res.data);
      setMeta(res.meta);
      setStatus('ready');
    } catch (error) {
      setStatus('failed');
      notifyError(error, 'Letters not loaded');
    }
  }, [params]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const add = () =>
    NiceModal.show(NewLetterModal).then((letter) =>
      router.push(`/employees/letters/${(letter as LetterDetails).id}`),
    );

  return (
    <DashboardLayout pageTitle="Letters">
      <Head>
        <title>Letters</title>
      </Head>
      {!enabled ? (
        <FeatureOff />
      ) : (
        <div>
          <label className="text__label" htmlFor="letter_status">
            Show
          </label>
          <select
            id="letter_status"
            value={params.status || ''}
            onChange={(e) =>
              setParams({
                page: 1,
                limit: params.limit,
                status: (e.target.value || undefined) as LetterStatus,
              })
            }
          >
            <option value="">All letters</option>
            {Object.entries(LETTER_STATUSES).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <TableLayout
            title="Letters"
            buttons={[
              { label: 'Templates', href: '/employees/letters/templates' },
              ...(canWrite
                ? [{ label: 'New letter', primary: true, action: add }]
                : []),
            ]}
          >
            <TableV2 loading={status === 'loading'}>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Employee</th>
                  <th>Status</th>
                  <th>Sign by</th>
                  <th>Started</th>
                </tr>
              </thead>
              <tbody>
                {letters.map((letter) => (
                  <tr key={letter.id}>
                    <td>
                      <Link href={`/employees/letters/${letter.id}`}>
                        <a>{letter.title}</a>
                      </Link>
                    </td>
                    <td>{personName(letter.employee)}</td>
                    <td>
                      <StatusChip
                        status={LETTER_STATUS_CHIPS[letter.status]}
                        label={LETTER_STATUSES[letter.status]}
                      />
                      {letter.emailFailed && (
                        <span className="text__danger"> (email not sent)</span>
                      )}
                    </td>
                    <td>{formatDay(letter.signBy)}</td>
                    <td>{formatDay(letter.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {status === 'ready' && letters.length === 0 && (
            <TableEmptyState
              text={
                params.status
                  ? 'No letters with this status.'
                  : 'Write a letter from a template, or upload a finished PDF.'
              }
            />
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
              setParams({
                ...params,
                page: Number(page) || 1,
                limit: Number(perPage),
              })
            }
          />
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LettersPage, ['Employee', 'read']);
