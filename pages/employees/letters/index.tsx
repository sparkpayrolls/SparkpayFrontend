import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useRef, useState } from 'react';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import {
  DocumentsFrame,
  HrFilter,
} from '@/components/HrPage/hr-page.component';
import { Button } from '@/components/Button/Button.component';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import {
  Letter,
  LetterBatch,
  LetterDetails,
  LetterStatus,
  PaginationMeta,
} from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { LetterTable } from '@/components/Letter/letter-table.component';
import { LETTER_STATUSES } from '@/components/Letter/letter.helpers';
import { NewLetterModal } from '@/components/Letter/new-letter-modal.component';
import { OfferModal } from '@/components/Letter/offer-modal.component';
import { SendManyModal } from '@/components/Letter/send-many-modal.component';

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

  // only the newest request counts: a slow answer for another list is dropped
  const newest = useRef(0);
  const load = useCallback(async () => {
    newest.current += 1;
    const mine = newest.current;
    setStatus('loading');
    try {
      const res = await $api.letter.getLetters(params);
      if (mine !== newest.current) return;
      setLetters(res.data);
      setMeta(res.meta);
      setStatus('ready');
    } catch (error) {
      if (mine !== newest.current) return;
      setStatus('failed');
      notifyError(error, 'Letters not loaded');
    }
  }, [params]);

  // the progress page links here with a status
  const asked = router.query.status as LetterStatus | undefined;
  useEffect(() => {
    if (asked && asked in LETTER_STATUSES) {
      setParams((current) => ({ ...current, page: 1, status: asked }));
    }
  }, [asked]);

  useEffect(() => {
    if (enabled && router.isReady) load();
  }, [enabled, router.isReady, load]);

  const add = () =>
    NiceModal.show(NewLetterModal).then((letter) =>
      router.push(`/employees/letters/${(letter as LetterDetails).id}`),
    );

  // offers have a switch of their own, on top of letters
  const [offers, setOffers] = useState(false);
  useEffect(() => {
    if (!enabled || !canWrite) return;
    $api.letter.getOptions().then(
      (options) => setOffers(!!options.offers),
      () => undefined,
    );
  }, [enabled, canWrite]);

  const addOffer = () =>
    NiceModal.show(OfferModal).then((letter) =>
      router.push(`/employees/letters/${(letter as LetterDetails).id}`),
    );

  const sendMany = () =>
    NiceModal.show(SendManyModal).then((batch) =>
      router.push(`/employees/letters/batches/${(batch as LetterBatch).id}`),
    );

  return (
    <DashboardLayout pageTitle="Documents">
      <Head>
        <title>Letters</title>
      </Head>
      {!enabled ? (
        <FeatureOff />
      ) : (
        <DocumentsFrame
          tab="letters"
          action={
            canWrite && (
              <div className="hr-actions">
                <Button label="Send to many" onClick={sendMany} />
                {offers && <Button label="New offer" onClick={addOffer} />}
                <Button label="New letter" primary onClick={add} />
              </div>
            )
          }
        >
          <div className="hr-filters">
            <HrFilter
              label="Show"
              all="All letters"
              value={params.status}
              options={Object.entries(LETTER_STATUSES).map(
                ([value, label]) => ({ value, label }),
              )}
              onChange={(next) =>
                setParams({
                  page: 1,
                  limit: params.limit,
                  status: next as LetterStatus | undefined,
                })
              }
            />
          </div>
          <LetterTable letters={letters} loading={status === 'loading'} />
          {status === 'ready' && letters.length === 0 && (
            <TableEmptyState
              text={
                params.status ? 'No letters with this status' : 'No letters yet'
              }
            />
          )}
          {status === 'failed' && <Button label="Try again" onClick={load} />}
          <Pagination
            noun="letters"
            nounOne="letter"
            meta={meta}
            perPageItems={['20', '50', '100']}
            refresh={({ page, perPage }) =>
              setParams((now) => ({
                ...now,
                page: Number(page) || 1,
                limit: Number(perPage),
              }))
            }
          />
        </DocumentsFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LettersPage, ['Employee', 'read']);
