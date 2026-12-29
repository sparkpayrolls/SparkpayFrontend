import NiceModal from '@ebay/nice-modal-react';
import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../../src/layouts/dashboard-layout/DashBoardLayout';
import {
  Confirmed,
  DocumentsFrame,
} from '@/components/HrPage/hr-page.component';
import { Button } from '@/components/Button/Button.component';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { HrDocument, PaginationMeta } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { TableLayout } from '@/components/Table/table-layout.component';
import { TableV2 } from '@/components/Table/Table.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { Pagination } from '@/components/Pagination/pagination.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { ShareDocumentModal } from '@/components/HrDocument/share-document-modal.component';
import {
  audienceLabel,
  formatDay,
  kindLabel,
} from '@/components/HrDocument/hr-document.helpers';

const DocumentsPage: NextPage = () => {
  const enabled = isFeatureOn('documents');
  const administrator = useAppSelector((state) => state.administrator);
  const canShare = Util.canActivate([['Employee', 'write']], administrator);
  const [documents, setDocuments] = useState<HrDocument[]>([]);
  const [meta, setMeta] = useState<PaginationMeta | undefined>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>(
    'loading',
  );
  const [params, setParams] = useState({ page: 1, limit: 20 });

  const load = useCallback(async () => {
    setStatus('loading');
    try {
      const res = await $api.hrDocument.getDocuments(params);
      setDocuments(res.data);
      setMeta(res.meta);
      setStatus('ready');
    } catch (error) {
      setStatus('failed');
      notifyError(error, 'Documents not loaded');
    }
  }, [params]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  const share = () =>
    NiceModal.show(ShareDocumentModal).then(() =>
      // the new document is first on the first page
      setParams((current) => ({ ...current, page: 1 })),
    );

  return (
    <DashboardLayout pageTitle="Documents">
      <Head>
        <title>Documents</title>
      </Head>
      {!enabled ? (
        <FeatureOff />
      ) : (
        <DocumentsFrame
          tab="shared"
          action={
            canShare && (
              <Button label="Share a document" primary onClick={share} />
            )
          }
        >
          <TableLayout>
            <TableV2 loading={status === 'loading'}>
              <thead>
                <tr>
                  <th>Title</th>
                  <th>For</th>
                  <th className="hr-table__wide">Confirm by</th>
                  <th>Confirmed</th>
                </tr>
              </thead>
              <tbody>
                {documents.map((document) => (
                  <tr key={document.id}>
                    <td>
                      <Link href={`/employees/documents/${document.id}`}>
                        <a>{document.title}</a>
                      </Link>
                      <span className="onboarding-table__note">
                        {kindLabel(document.kind)}
                      </span>
                    </td>
                    <td>{audienceLabel(document)}</td>
                    <td className="hr-table__wide">
                      {formatDay(document.dueDate)}
                    </td>
                    <td>
                      <Confirmed document={document} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </TableV2>
          </TableLayout>
          {status === 'ready' && documents.length === 0 && (
            <TableEmptyState text="Nothing shared yet" />
          )}
          {status === 'failed' && <Button label="Try again" onClick={load} />}
          <Pagination
            noun="documents"
            nounOne="document"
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

export default withAuth(DocumentsPage, ['Employee', 'read']);
