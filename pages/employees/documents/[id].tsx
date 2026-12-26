import { StatusChip } from '@/components/StatusChip/status-chip.component';
import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import {
  HrDocumentDetails,
  HrDocumentPerson,
  PaginationMeta,
} from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableV2 } from '@/components/Table/Table.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { confirmation } from '@/components/Modals/ConfirmationModal.component';
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import {
  audienceLabel,
  completionLabel,
  formatDay,
  kindLabel,
  openInNewTab,
  openedLabel,
  personStatus,
} from '@/components/HrDocument/hr-document.helpers';

type PeopleParams = { page: number; limit: number; state?: string };

const DocumentPage: NextPage = () => {
  const enabled = isFeatureOn('documents');
  const router = useRouter();
  const id = router.query.id as string | undefined;
  const administrator = useAppSelector((state) => state.administrator);
  const canChange = Util.canActivate([['Employee', 'write']], administrator);
  const [document, setDocument] = useState<HrDocumentDetails | null>(null);
  const [failed, setFailed] = useState(false);
  const [people, setPeople] = useState<HrDocumentPerson[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [params, setParams] = useState<PeopleParams>({ page: 1, limit: 20 });
  const [loadingPeople, setLoadingPeople] = useState(true);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    try {
      setDocument(await $api.hrDocument.getDocument(id));
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Document not loaded');
    }
  }, [id]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  useEffect(() => {
    if (!enabled || !id) return undefined;
    // an answer for a filter that has since changed is dropped
    let current = true;
    setLoadingPeople(true);
    $api.hrDocument
      .getPeople(id, params)
      .then((res) => {
        if (!current) return;
        setPeople(res.data);
        setMeta(res.meta);
      })
      .catch((error) => current && notifyError(error, 'People not loaded'))
      .finally(() => current && setLoadingPeople(false));

    return () => {
      current = false;
    };
  }, [enabled, id, params]);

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

  const open = () =>
    run('Document not opened', () =>
      openInNewTab(() => $api.hrDocument.getLink(id as string)),
    );

  const remind = () =>
    run('Reminders not sent', async () => {
      const count = await $api.hrDocument.remind(id as string);
      toast.success(
        count
          ? 'Reminders are on their way. Nobody gets more than one a day.'
          : 'Everyone has confirmed, so nobody was reminded.',
      );
    });

  const remove = async () => {
    const sure = await confirmation({
      title: 'Remove this document?',
      text: 'Employees will no longer see it. The record of who confirmed is kept.',
      okText: 'Remove',
      cancelText: 'Keep',
    });
    if (!sure) return;
    await run('Document not removed', async () => {
      await $api.hrDocument.removeDocument(id as string);
      toast.success('Document removed');
      await router.push('/employees/documents');
    });
  };

  const outstanding = document
    ? document.completion.total - document.completion.confirmed
    : 0;

  return (
    <DashboardLayout pageTitle="Document">
      <Head>
        <title>Document</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && failed && (
        <>
          <TableEmptyState text="We could not show this document." />
          <button type="button" onClick={load}>
            Try again
          </button>
        </>
      )}
      {enabled && document && (
        <div className="hr-document">
          <Link href="/employees/documents">
            <a>Back to documents</a>
          </Link>
          <div className="hr-document__header">
            <div>
              <h1>{document.title}</h1>
              <p>
                {kindLabel(document.kind)} for {audienceLabel(document)}, shared
                on {formatDay(document.sharedAt)}
                {document.dueDate &&
                  `, to confirm by ${formatDay(document.dueDate)}`}
              </p>
              <p>Confirmed: {completionLabel(document)}</p>
            </div>
            <div className="hr-document__actions">
              <Button label="Open file" onClick={open} disabled={busy} />
              {canChange && document.mustAcknowledge && outstanding > 0 && (
                <Button
                  label="Send reminders"
                  primary
                  onClick={remind}
                  disabled={busy}
                />
              )}
              {canChange && (
                <Button
                  label="Remove"
                  danger
                  onClick={remove}
                  disabled={busy}
                />
              )}
            </div>
          </div>

          {document.mustAcknowledge && document.kind === 'policy' && (
            <section className="hr-document__section">
              <h2>By department</h2>
              <TableV2>
                <thead>
                  <tr>
                    <th>Department</th>
                    <th>Confirmed</th>
                  </tr>
                </thead>
                <tbody>
                  {document.teams.map((team) => (
                    <tr key={team.department ?? ''}>
                      <td>{team.department ?? 'No department'}</td>
                      <td>
                        {team.confirmed} of {team.total}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableV2>
            </section>
          )}

          <section className="hr-document__section">
            <h2>People</h2>
            {document.mustAcknowledge && (
              <p>
                <label htmlFor="people_state">Show </label>
                <select
                  id="people_state"
                  value={params.state || ''}
                  onChange={(e) =>
                    setParams(({ limit }) => ({
                      page: 1,
                      limit,
                      state: e.target.value || undefined,
                    }))
                  }
                >
                  <option value="">Everyone</option>
                  <option value="outstanding">Not confirmed</option>
                  <option value="confirmed">Confirmed</option>
                </select>
              </p>
            )}
            <TableV2 loading={loadingPeople}>
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Department</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {people.map((person) => (
                  <tr key={person.id}>
                    <td>{personName(person)}</td>
                    <td>{person.department}</td>
                    <td>
                      {document.mustAcknowledge ? (
                        <StatusChip
                          status={
                            person.acknowledgedAt ? 'completed' : 'pending'
                          }
                          label={personStatus(person)}
                        />
                      ) : (
                        openedLabel(person)
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
            {!loadingPeople && people.length === 0 && (
              <TableEmptyState text="Nobody to show here." />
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
          </section>
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(DocumentPage, ['Employee', 'read']);
