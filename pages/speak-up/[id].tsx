import Head from 'next/head';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import DashboardLayout from '../../src/layouts/dashboard-layout/DashBoardLayout';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { SpeakUpReportDetails } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { isFeatureOn } from 'src/helpers/features';
import { Util } from 'src/helpers/util';
import { useAppSelector } from 'src/redux/hooks';
import { Button } from '@/components/Button/Button.component';
import { TableEmptyState } from '@/components/EmptyState/table-emptystate.component';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { ReportReply } from '@/components/SpeakUp/report-reply.component';
import {
  concernLabel,
  formatDay,
  statusLabel,
} from '@/components/SpeakUp/speak-up.helpers';

const ReportPage: NextPage = () => {
  const enabled = isFeatureOn('speakUp');
  const id = useRouter().query.id as string | undefined;
  const administrator = useAppSelector((state) => state.administrator);
  const canAnswer = Util.canActivate([['Employee', 'write']], administrator);
  const [report, setReport] = useState<SpeakUpReportDetails | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    if (!id) return;
    setFailed(false);
    try {
      setReport(await $api.speakUp.getReport(id));
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Report not loaded');
    }
  }, [id]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  return (
    <DashboardLayout pageTitle="Report">
      <Head>
        <title>Speak up report</title>
      </Head>
      {!enabled && <FeatureOff />}
      {enabled && failed && (
        <>
          <TableEmptyState text="We could not show this report." />
          <Button label="Try again" onClick={load} />
        </>
      )}
      {enabled && report && (
        <div className="ask-hr">
          <Link href="/speak-up">
            <a className="ask-hr__link">Back to reports</a>
          </Link>
          <h1 className="ask-hr__title">{concernLabel(report.concern)}</h1>
          <p>
            Received {formatDay(report.receivedOn)}.{' '}
            {report.toContact
              ? 'The reporter chose you as the independent contact, so only you can see this.'
              : 'Only the account owner and the people who handle grievances can see this.'}
          </p>
          <dl className="ask-hr__figures">
            <div>
              <dt>Status</dt>
              <dd>{statusLabel(report.status)}</dd>
            </div>
          </dl>
          <ul className="ask-hr__messages" aria-label="Messages">
            {report.messages.map((message, index) => (
              <li
                // messages are only ever added at the end
                key={index}
                className={
                  message.note
                    ? 'ask-hr__message ask-hr__message--note'
                    : 'ask-hr__message'
                }
              >
                <p>
                  <strong>
                    {message.from === 'reporter'
                      ? 'Reporter'
                      : message.author || 'HR'}
                  </strong>
                  {message.note && ' (private note)'}, {formatDay(message.on)}
                </p>
                <p className="ask-hr__body">{message.body}</p>
              </li>
            ))}
          </ul>
          {canAnswer && (
            <section className="ask-hr__card">
              <ReportReply reportId={report.id} onSaved={setReport} />
            </section>
          )}
        </div>
      )}
    </DashboardLayout>
  );
};

export default withAuth(ReportPage, ['Employee', 'read']);
