import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { CheckInSide, OnboardingCheckIns } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { Button } from '@/components/Button/Button.component';
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import { fullDay } from './onboarding.helpers';

const Answers = ({ title, side }: { title: string; side: CheckInSide }) => (
  <>
    <h4 className="check-in__side">{title}</h4>
    {side.answers ? (
      <dl className="check-in__answers">
        {side.questions.map((question, index) => (
          <div key={`${index + 1}. ${question}`}>
            <dt className="text__text-sm">{question}</dt>
            <dd>{side.answers?.[index] || 'No answer'}</dd>
          </div>
        ))}
      </dl>
    ) : (
      <p>Not answered yet.</p>
    )}
  </>
);

/** What a new hire and their manager said, for HR (M07-07). */
export const CheckIns = ({ onboardingId }: { onboardingId: string }) => {
  const [checkIns, setCheckIns] = useState<OnboardingCheckIns | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setCheckIns(await $api.onboarding.getCheckIns(onboardingId));
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Check-ins not loaded');
    }
  }, [onboardingId]);

  useEffect(() => {
    load();
  }, [load]);

  const { sent = [], upcoming = [], hasManager = true } = checkIns || {};

  return (
    <section
      className="hr-document__section"
      aria-labelledby="check-ins-heading"
    >
      <h2 id="check-ins-heading">Check-ins</h2>
      <Link href="/employees/onboarding/check-ins">
        <a className="check-in-settings-link">Change days and questions</a>
      </Link>
      {failed && <Button label="Try again" onClick={load} />}
      {checkIns && !hasManager && (
        <p>
          They have no line manager, so only they will be asked. Add one in
          their employment profile.
        </p>
      )}
      {checkIns && !sent.length && !upcoming.length && (
        <p>There are no check-ins to come.</p>
      )}
      {sent.map((checkIn) => (
        <details key={checkIn.id} className="check-in">
          <summary>
            Day {checkIn.day}, {fullDay(checkIn.dueOn)}:{' '}
            {
              [checkIn.employee, checkIn.manager].filter((s) => s.answers)
                .length
            }{' '}
            of 2 answered
          </summary>
          <Answers title="New hire" side={checkIn.employee} />
          <Answers
            title={
              checkIn.manager.by
                ? `Manager, ${personName(checkIn.manager.by)}`
                : 'Manager'
            }
            side={checkIn.manager}
          />
          <h4 className="check-in__side">Next steps</h4>
          <p className="check-in__text">
            {checkIn.nextSteps || 'Not written yet.'}
          </p>
        </details>
      ))}
      {upcoming.length > 0 && (
        <p>
          To come:{' '}
          {upcoming
            .map(({ day, dueOn }) => `day ${day} on ${fullDay(dueOn)}`)
            .join('; ')}
          .
        </p>
      )}
    </section>
  );
};
