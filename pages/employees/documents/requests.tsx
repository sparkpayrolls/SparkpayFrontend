import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { PaginationMeta, UploadRequest } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';
import { openInNewTab } from '@/components/HrDocument/hr-document.helpers';
import { AskDocumentModal } from '@/components/UploadRequest/ask-document-modal.component';
import {
  fullDay,
  STATE_CHIP,
  stateLabel,
  STATES,
} from '@/components/UploadRequest/upload-request.helpers';

type Params = { page: number; limit: number; state?: string };

const UploadRequestsPage: NextPage = () => {
  const enabled = isFeatureOn('documents');
  const administrator = useAppSelector((state) => state.administrator);
  const canChange = Util.canActivate([['Employee', 'write']], administrator);
  const [requests, setRequests] = useState<UploadRequest[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );
  const [params, setParams] = useState<Params>({ page: 1, limit: 20 });
  const [busy, setBusy] = useState(false);
  const latest = useRef(0);

  const load = useCallback(async () => {
    // an answer for a filter that has since changed is dropped
    latest.current += 1;
    const mine = latest.current;
    setStatus('loading');
    try {
      const res = await $api.uploadRequest.getRequests(params);
      if (mine !== latest.current) return;
      setRequests(res.data);
      setMeta(res.meta);
      setStatus('ready');
    } catch (error) {
      if (mine !== latest.current) return;
      setRequests([]);
      setStatus('failed');
      notifyError(error, 'Requests not loaded');
    }
  }, [params]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const run = async (title: string, action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (error) {
      notifyError(error, title);
    } finally {
      setBusy(false);
    }
  };

  const ask = () =>
    NiceModal.show(AskDocumentModal).then(() =>
      // new requests are first on the first page
      setParams(({ limit }) => ({ page: 1, limit })),
    );

  const open = ({ id }: UploadRequest) =>
    run('File not opened', () =>
      openInNewTab(() => $api.uploadRequest.getLink(id)),
    );

  const remind = ({ id }: UploadRequest) =>
    run('Reminder not sent', async () => {
      await $api.uploadRequest.remind(id);
      toast.success('Reminder sent. Nobody gets more than one a day.');
    });

  const remove = async ({ id, uploadedAt }: UploadRequest) => {
    const sure = await confirmation({
      title: 'Remove this request?',
      text: uploadedAt
        ? 'The request and the uploaded file will no longer be available to you or the employee.'
        : 'The employee will no longer be asked for this document.',
      okText: 'Remove',
      cancelText: 'Keep',
    });
    if (!sure) return;
    await run('Request not removed', async () => {
      await $api.uploadRequest.removeRequest(id);
      toast.success('Request removed');
      // the last row on a later page: go back one
      if (requests.length === 1 && params.page > 1) {
        setParams((current) => ({ ...current, page: current.page - 1 }));
      } else {
        await load();
      }
    });
  };

  return (
    <DashboardLayout pageTitle="Upload requests">
      <Head>
        <title>Upload requests</title>
      </Head>
      {!enabled ? (
        <FeatureOff />
      ) : (
        <div className="hr-document">
          <Link href="/employees/documents">
            <a>Back to documents</a>
          </Link>
          <p className="hr-document__filter">
            <label htmlFor="request_state">Show </label>
            <select
              id="request_state"
              value={params.state || ''}
              onChange={(e) =>
                setParams(({ limit }) => ({
                  page: 1,
                  limit,
                  state: e.target.value || undefined,
                }))
              }
            >
              <option value="">All requests</option>
              {STATES.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </p>
          <TableLayout
            title="Upload requests"
            buttons={
              canChange
                ? [{ label: 'Ask for a document', primary: true, action: ask }]
                : []
            }
          >
            <TableV2 loading={status === 'loading'}>
              <thead>
                <tr>
                  <th>Document</th>
                  <th>Employee</th>
                  <th>Due</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => {
                  const what = `${request.title} from ${personName(
                    request.employee,
                  )}`;

                  return (
                    <tr key={request.id}>
                      <td>
                        {request.title}
                        {request.note && (
                          <div className="hr-document__note text__text-sm">
                            {request.note}
                          </div>
                        )}
                      </td>
                      <td>{personName(request.employee)}</td>
                      <td>{fullDay(request.dueDate)}</td>
                      <td>
                        <StatusChip
                          status={STATE_CHIP[request.state]}
                          label={
                            request.uploadedAt
                              ? `Uploaded ${fullDay(request.uploadedAt)}`
                              : stateLabel(request.state)
                          }
                        />
                      </td>
                      <td>
                        <div className="hr-document__row-actions">
                          {request.uploadedAt && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => open(request)}
                              aria-label={`Open ${what}`}
                            >
                              Open
                            </button>
                          )}
                          {canChange && !request.uploadedAt && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => remind(request)}
                              aria-label={`Send a reminder for ${what}`}
                            >
                              Remind
                            </button>
                          )}
                          {canChange && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => remove(request)}
                              aria-label={`Remove ${what}`}
                            >
                              Remove
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </TableV2>
          </TableLayout>
          {status === 'ready' && requests.length === 0 && (
            <TableEmptyState
              text={
                params.state
                  ? 'No requests to show here.'
                  : 'Ask an employee for a guarantor form, certificate or ID.'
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
              setParams((current) => ({
                ...current,
                page: Number(page) || 1,
                limit: Number(perPage),
              }))
            }
          />
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(UploadRequestsPage, ['Employee', 'read']);
