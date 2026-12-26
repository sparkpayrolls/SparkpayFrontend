import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useEffect, useState } from 'react';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import {
  Confirmed,
  DocumentsFrame,
  HrSection,
} from '@/components/HrPage/hr-page.component';
import { StepsDone } from '@/components/Onboarding/onboarding-frame.component';
import { TableLayout } from '@/components/Table/table-layout.component';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HrDocument, LetterBatch, LetterCounts } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { saveCsv } from 'src/helpers/save-csv';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { formatDay } from '@/components/HrDocument/hr-document.helpers';
import { askedToSign } from '@/components/Letter/letter-batch.helpers';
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

  const csv = (what: 'letters' | 'policies', isEmpty: boolean) => (
    <button
      type="button"
      className="onboarding-link"
      aria-label={`Download ${what} (CSV)`}
      disabled={saving || isEmpty}
      onClick={() => download(what)}
    >
      Download CSV
    </button>
  );

  return (
    <DashboardLayout pageTitle="Documents">
      <Head>
        <title>Letters and policies progress</title>
      </Head>
      {!enabled ? (
        <FeatureOff />
      ) : (
        <DocumentsFrame tab="progress">
          <HrSection title="Letters" aside={csv('letters', !counts?.total)}>
            <FormError error={failure} title="Letters not loaded" />
            {!!failure && (
              <Button
                label="Try again"
                onClick={() => setVersion((count) => count + 1)}
              />
            )}
            {counts?.total === 0 && <TableEmptyState text="No letters yet" />}
            {!!counts?.total && <LetterFigures counts={counts} linked />}
          </HrSection>
          {batches.items.length > 0 && (
            <HrSection title="Sent to many people">
              <TableLayout>
                <TableV2>
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th className="hr-table__wide">Sent</th>
                      <th className="hr-table__wide">Sign by</th>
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
                        <td className="hr-table__wide">
                          {formatDay(batch.createdAt)}
                        </td>
                        <td className="hr-table__wide">
                          {formatDay(batch.signBy)}
                        </td>
                        <td>
                          <StepsDone
                            done={batch.byStatus.signed}
                            total={askedToSign(batch)}
                          />
                        </td>
                        <td>
                          {batch.working ? 'Sending' : batch.byStatus.draft}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </TableV2>
              </TableLayout>
              {batches.more}
            </HrSection>
          )}
          <HrSection
            title="Policies"
            aside={csv('policies', !policies.items.length)}
          >
            {policies.items.length > 0 && (
              <TableLayout>
                <TableV2>
                  <thead>
                    <tr>
                      <th>Title</th>
                      <th className="hr-table__wide">Shared</th>
                      <th className="hr-table__wide">Confirm by</th>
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
                        <td className="hr-table__wide">
                          {formatDay(policy.sharedAt)}
                        </td>
                        <td className="hr-table__wide">
                          {formatDay(policy.dueDate)}
                        </td>
                        <td>
                          <Confirmed document={policy} />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </TableV2>
              </TableLayout>
            )}
            {policies.isEmpty && <TableEmptyState text="No policies yet" />}
            {policies.more}
          </HrSection>
        </DocumentsFrame>
      )}
    </DashboardLayout>
  );
};

export default withAuth(LetterProgressPage, ['Employee', 'read']);
