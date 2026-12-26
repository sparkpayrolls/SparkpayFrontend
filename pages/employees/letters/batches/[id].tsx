import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import {
  Letter,
  LetterBatch,
  LetterStatus,
  PaginationMeta,
} from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { formatDay } from '@/components/HrDocument/hr-document.helpers';
import { signedLabel } from '@/components/Letter/letter-batch.helpers';
import { LetterFigures } from '@/components/Letter/letter-figures.component';
import { LetterTable } from '@/components/Letter/letter-table.component';
import { LETTER_STATUSES } from '@/components/Letter/letter.helpers';
import { Pagination } from '@/components/Pagination/pagination.component';

const REFRESH_MS = 3000;

/** Letters sent together: how far they got, and who was left out. */
const LetterBatchPage: NextPage = () => {
  const enabled = isFeatureOn('documents');
  const id = useRouter().query.id as string | undefined;
  const administrator = useAppSelector((state) => state.administrator);
  const canWrite = Util.canActivate([['Employee', 'write']], administrator);
  const [batch, setBatch] = useState<LetterBatch | null>(null);
  const [letters, setLetters] = useState<Letter[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [params, setParams] = useState({ page: 1, limit: 50 });
  /** Nothing until someone picks a list; '' is every letter */
  const [chosen, setChosen] = useState<LetterStatus | '' | null>(null);
  const [shown, setShown] = useState<LetterStatus | ''>('');
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [version, setVersion] = useState(0);
  const refresh = useCallback(() => setVersion((count) => count + 1), []);

  useEffect(() => {
    if (!enabled || !id) return undefined;
    let isCurrent = true;
    let timer: ReturnType<typeof setTimeout>;
    const loadAll = async () => {
      const found = await $api.letter.getBatch(id);
      // what still needs attention comes first, until someone picks a list
      const status =
        chosen ?? (!found.working && found.byStatus.draft ? 'draft' : '');
      const page = await $api.letter.getLetters({
        ...params,
        batchId: id,
        status: status || undefined,
      });

      return { found, page, status };
    };
    loadAll()
      .then(({ found, page, status }) => {
        if (!isCurrent) return;
        setFailed(false);
        setBatch(found);
        setShown(status);
        setLetters(page.data);
        setMeta(page.meta);
        // look again until they have all gone out
        if (found.working) timer = setTimeout(refresh, REFRESH_MS);
      })
      .catch((error) => {
        if (!isCurrent) return;
        setFailed(true);
        notifyError(error, 'Letters not loaded');
      });

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [enabled, id, params, chosen, version, refresh]);

  const retry = async () => {
    if (!batch) return;
    setBusy(true);
    try {
      setBatch(await $api.letter.retryBatch(batch.id));
      setChosen(null);
      setParams((current) => ({ ...current, page: 1 }));
      refresh();
    } catch (error) {
      notifyError(error, 'Letters not sent');
    } finally {
      setBusy(false);
    }
  };

  const left = batch?.byStatus.draft || 0;

  return (
    <DashboardLayout pageTitle="Letters">
      <Head>
        <title>Letters sent together</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && failed && <Button label="Try again" onClick={refresh} />}
      {enabled && !failed && !batch && <p role="status">Loading the letters</p>}
      {enabled && batch && (
        <div className="ask-hr">
          <Link href="/employees/letters/progress">
            <a>Back to progress</a>
          </Link>
          <div>
            <h1 className="ask-hr__title">{batch.title}</h1>
            <p>
              {signedLabel(batch)}. Sent on {formatDay(batch.createdAt)}, sign
              by {formatDay(batch.signBy)}.
            </p>
          </div>
          <p role="status">
            {batch.working && `Sending. ${left} of ${batch.total} left.`}
          </p>
          {!batch.working && left > 0 && (
            <>
              <p>
                {left === 1
                  ? '1 letter was not sent.'
                  : `${left} letters were not sent.`}{' '}
                The reason is beside each one below. Fix it, then send what is
                left. Nobody gets a letter twice.
              </p>
              <div className="ask-hr__filters">
                {canWrite && (
                  <Button
                    label={
                      left === 1 ? 'Send 1 letter' : `Send ${left} letters`
                    }
                    primary
                    showSpinner={busy}
                    disabled={busy}
                    onClick={retry}
                  />
                )}
              </div>
            </>
          )}
          <LetterFigures counts={batch} />
          <div className="ask-hr__filters">
            <label className="ask-hr__field">
              Show
              <select
                value={shown}
                onChange={(e) => {
                  setChosen(e.target.value as LetterStatus | '');
                  setParams({ ...params, page: 1 });
                }}
              >
                <option value="">All letters</option>
                {(Object.entries(LETTER_STATUSES) as [LetterStatus, string][])
                  .filter(
                    ([status]) => batch.byStatus[status] || status === shown,
                  )
                  .map(([status, label]) => (
                    <option key={status} value={status}>
                      {status === 'draft' ? 'Not sent' : label}
                    </option>
                  ))}
              </select>
            </label>
          </div>
          <LetterTable letters={letters} loading={false} />
          <Pagination
            meta={meta}
            perPageItems={['50', '100']}
            refresh={({ page, perPage }) =>
              setParams({ page: Number(page) || 1, limit: Number(perPage) })
            }
          />
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LetterBatchPage, ['Employee', 'read']);
