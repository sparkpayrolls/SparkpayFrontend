import Head from 'next/head';
import Image from 'next/image';
import Link from 'next/link';
import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useCallback, useEffect, useState } from 'react';
import withAuth from 'src/helpers/HOC/withAuth';
import { $api } from 'src/api';
import { TicketExport } from 'src/api/types';
import { isFeatureOn } from 'src/helpers/features';
import {
  firstReplyLabel,
  formatTime,
  stageLabel,
  statusLabel,
  topicLabel,
} from '@/components/AskHr/ask-hr.helpers';
import { Button } from '@/components/Button/Button.component';
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import { FeatureOff } from '@/components/EmploymentProfile/feature-off.component';
import { FormError } from '@/components/Shared/form-error.component';
import Logo from '../../../public/svgs/logo.svg';

/** Paper is white: the dark theme is taken off while the browser prints. */
const usePrintInLight = () =>
  useEffect(() => {
    const page = document.documentElement;
    let theme: string | null = null;
    const before = () => {
      theme = page.getAttribute('data-theme');
      page.removeAttribute('data-theme');
    };
    const after = () => {
      if (theme) page.setAttribute('data-theme', theme);
    };
    window.addEventListener('beforeprint', before);
    window.addEventListener('afterprint', after);

    return () => {
      window.removeEventListener('beforeprint', before);
      window.removeEventListener('afterprint', after);
    };
  }, []);

/**
 * One request on paper, without the menu. The browser saves it as a PDF, so a
 * grievance is not sent to an outside service to be turned into one.
 */
const TicketExportPage: NextPage = () => {
  const enabled = isFeatureOn('askHr');
  const id = useRouter().query.id as string | undefined;
  const [request, setRequest] = useState<TicketExport | null>(null);
  const [failure, setFailure] = useState<unknown>(null);
  usePrintInLight();

  const load = useCallback(async () => {
    if (!id) return;
    setFailure(null);
    try {
      setRequest(await $api.ticket.exportTicket(id));
    } catch (error) {
      setFailure(error);
    }
  }, [id]);

  useEffect(() => {
    if (enabled) load();
  }, [enabled, load]);

  if (!enabled) return <FeatureOff />;

  const facts = request && [
    ['Employee', personName(request.employee)],
    ['Topic', topicLabel(request.topic)],
    ['Sent', formatTime(request.createdAt)],
    ['Status', statusLabel(request.status)],
    ['First reply', firstReplyLabel(request)],
    ['Given to', request.assignedTo || 'Nobody'],
    ['Request number', request.id],
  ];
  const hasFiles = request?.messages.some(({ file }) => file);

  return (
    <main className="ask-hr ask-hr-export">
      <Head>
        {/* also the name the browser suggests for the PDF */}
        <title>{`HR request ${id || ''}`}</title>
      </Head>
      <div className="ask-hr-export__controls">
        <Link href={`/ask-hr/${id}`}>
          <a className="ask-hr__link">Back to the request</a>
        </Link>
        {request && (
          <>
            <p>
              This includes private notes that the employee has not seen. To
              keep a copy, print it and choose &quot;Save as PDF&quot;. The
              audit trail records that you opened it.
            </p>
            <Button
              label="Print or save as PDF"
              primary
              onClick={() => window.print()}
            />
          </>
        )}
        {!!failure && (
          <>
            <FormError error={failure} title="Export not ready" />
            <Button label="Try again" onClick={load} />
          </>
        )}
      </div>
      {request && facts && (
        <article className="ask-hr-export__paper">
          <header className="ask-hr-export__brand">
            <strong>{request.company}</strong>
            <span>Confidential</span>
          </header>
          <h1 className="ask-hr-export__title">{request.subject}</h1>
          <dl className="ask-hr-export__facts">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {request.stages.length > 0 && (
            <section>
              <h2>Stages</h2>
              <ol>
                {request.stages.map(({ stage, by, at }) => (
                  <li key={at}>
                    {stageLabel(stage)}, {formatTime(at)}
                    {by && `, by ${by}`}
                  </li>
                ))}
              </ol>
            </section>
          )}
          <section>
            <h2>Messages and notes</h2>
            {request.messages.map((message) => (
              <div key={message.id} className="ask-hr-export__message">
                <p>
                  <strong>
                    {message.from === 'employee'
                      ? `${personName(request.employee)} (employee)`
                      : `${message.author || 'Unknown'} (HR)`}
                  </strong>
                  , {formatTime(message.at)}
                  {message.note && (
                    <strong>. Private note, not seen by the employee</strong>
                  )}
                </p>
                <p className="ask-hr__body">{message.body}</p>
                {message.file && <p>Attached file: {message.file.filename}</p>}
              </div>
            ))}
            {hasFiles && (
              <p>
                Attached files are named here but not included. Open them from
                the request.
              </p>
            )}
          </section>
          <p>
            Exported {formatTime(request.exportedAt)}
            {request.exportedBy && ` by ${request.exportedBy}`}. Times are in
            the time zone of the computer that made this copy.
          </p>
          <footer className="ask-hr-export__foot">
            {/* loaded at once, so it is there when the page is printed */}
            <Image src={Logo} alt="SparkPay" width={84} height={24} priority />
          </footer>
        </article>
      )}
    </main>
  );
};

export default withAuth(TicketExportPage, ['Employee', 'write']);
