import Link from 'next/link';
import moment from 'moment';
import { useEffect, useState } from 'react';
import { $api } from 'src/api';
import { LetterHistory } from 'src/api/types';
import { eventLabel, LETTER_STATUSES } from './letter.helpers';

/** What happened to each version of a letter. */
export const LetterTimeline = ({ letterId }: { letterId: string }) => {
  const [history, setHistory] = useState<LetterHistory | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let current = true;
    $api.letter.getHistory(letterId).then(
      (found) => current && setHistory(found),
      () => current && setFailed(true),
    );

    return () => {
      current = false;
    };
  }, [letterId]);

  return (
    <section className="hr-document__section">
      <h2>History</h2>
      {failed && <p>We could not load the history. Refresh to try again.</p>}
      {history?.versions.map((version) => (
        <div key={version.id}>
          <h3>
            {version.id === letterId ? (
              `Version ${version.version}`
            ) : (
              <Link href={`/employees/letters/${version.id}`}>
                <a>Version {version.version}</a>
              </Link>
            )}
            : {LETTER_STATUSES[version.status]}
          </h3>
          <ul>
            {history.events
              .filter((event) => event.version === version.version)
              .map((event) => (
                <li key={`${event.type}-${event.at}`}>
                  {eventLabel(event)},{' '}
                  {moment(event.at).format('D MMM YYYY, h:mm a')}
                </li>
              ))}
          </ul>
        </div>
      ))}
    </section>
  );
};
