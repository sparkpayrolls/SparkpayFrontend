import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useEffect, useState } from 'react';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HrDocument, LetterBatch, LetterCounts } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { saveCsv } from 'src/helpers/save-csv';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import {
  completionLabel,
  formatDay,
} from '@/components/HrDocument/hr-document.helpers';
import { signedLabel } from '@/components/Letter/letter-batch.helpers';
import { LetterFigures } from '@/components/Letter/letter-figures.component';
import { useMore } from '@/components/Letter/use-more';
import { FormError } from '@/components/Shared/form-error.component';
import { TableV2 } from '@/components/Table/Table.component';

const getPolicies = (page: number) =>
  $api.hrDocument.getDocuments({ kind: 'policy', page, limit: 10 });
const getBatches = (page: number) =>
  $api.letter.getBatches({ page, limit: 10 });

/** Where letters and policies stand, for the whole company (M06-08). */
const LetterProgressPage: NextPage = () => {
  const enabled = isFeatureOn('documents');
  const [counts, setCounts] = useState<LetterCounts | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  const [version, setVersion] = useState(0);
  const [saving, setSaving] = useState(false);
  const batches = useMore<LetterBatch>(getBatches, enabled);
  const policies = useMore<HrDocument>(getPolicies, enabled);

  useEffect(() => {
    if (!enabled) return;
    setFailure(null);
    $api.letter.getCounts().then(setCounts).catch(setFailure);
  }, [enabled, version]);

  const download = async (what: 'letters' | 'policies') => {
    setSaving(true);
    try {
      saveCsv(await $api.letter.exportReport(what));
    } catch (error) {
      notifyError(error, 'File not downloaded');
    } finally {
      setSaving(false);
    }
  };

  return (
    <DashboardLayout pageTitle="Letters">
      <Head>
        <title>Letters and policies progress</title>
      </Head>
      {!enabled ? (
        <FeatureOff />
      ) : (
        <div className="ask-hr">
          <Link href="/employees/letters">
            <a>Back to letters</a>
          </Link>
          <section className="ask-hr">
            <div className="hr-document__header">
              <div>
                <h2 className="ask-hr__title">Letters</h2>
                {counts && counts.total > 0 && <p>{signedLabel(counts)}</p>}
              </div>
              <Button
                label="Download letters (CSV)"
                disabled={saving || !counts?.total}
                onClick={() => download('letters')}
              />
            </div>
            <FormError error={failure} title="Letters not loaded" />
            {!!failure && (
              <Button
                label="Try again"
                onClick={() => setVersion((count) => count + 1)}
              />
            )}
            {counts?.total === 0 && (
              <TableEmptyState text="You have not written any letters yet." />
            )}
            {!!counts?.total && <LetterFigures counts={counts} linked />}
          </section>
          {batches.items.length > 0 && (
            <section className="ask-hr">
              <h2 className="ask-hr__title">Sent to many people</h2>
              <TableV2>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Sent</th>
                    <th>Sign by</th>
                    <th>Signed</th>
                    <th>Not sent</th>
                  </tr>
                </thead>
                <tbody>
                  {batches.items.map((batch) => (
                    <tr key={batch.id}>
                      <td>
                        <Link href={`/employees/letters/batches/${batch.id}`}>
                          <a>{batch.title}</a>
                        </Link>
                      </td>
                      <td>{formatDay(batch.createdAt)}</td>
                      <td>{formatDay(batch.signBy)}</td>
                      <td>{signedLabel(batch)}</td>
                      <td>
                        {batch.working ? 'Sending' : batch.byStatus.draft}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </TableV2>
              {batches.more}
            </section>
          )}
          <section className="ask-hr">
            <div className="hr-document__header">
              <h2 className="ask-hr__title">Policies</h2>
              <Button
                label="Download policies (CSV)"
                disabled={saving || !policies.items.length}
                onClick={() => download('policies')}
              />
            </div>
            {policies.items.length > 0 && (
              <TableV2>
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Shared</th>
                    <th>Confirm by</th>
                    <th>Confirmed</th>
                  </tr>
                </thead>
                <tbody>
                  {policies.items.map((policy) => (
                    <tr key={policy.id}>
                      <td>
                        <Link href={`/employees/documents/${policy.id}`}>
                          <a>{policy.title}</a>
                        </Link>
                      </td>
                      <td>{formatDay(policy.sharedAt)}</td>
                      <td>{formatDay(policy.dueDate)}</td>
                      <td>{completionLabel(policy)}</td>
                    </tr>
                  ))}
                </tbody>
              </TableV2>
            )}
            {policies.isEmpty && (
              <TableEmptyState text="You have not shared any policies yet." />
            )}
            {policies.more}
          </section>
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LetterProgressPage, ['Employee', 'read']);
