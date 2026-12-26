import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { CheckInSide, OnboardingCheckIns } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { Button } from '@/components/Button/Button.component';
import { personName } from '@/components/EmploymentProfile/employment-profile.helpers';
import { StatusChip } from '@/components/StatusChip/status-chip.component';
import { Glyph, OnboardingCard } from './onboarding-frame.component';
import { fullDay } from './onboarding.helpers';

const Answers = ({ title, side }: { title: string; side: CheckInSide }) => (
  <div>
    <h3>{title}</h3>
    {side.answers ? (
      <dl>
        {side.questions.map((question, index) => (
          <div key={`${index + 1}. ${question}`}>
            <dt>{question}</dt>
            <dd>{side.answers?.[index] || 'No answer'}</dd>
          </div>
        ))}
      </dl>
    ) : (
      <p>Not answered yet.</p>
    )}
  </div>
);

const When = ({ day, dueOn }: { day: number; dueOn: string }) => (
  <span className="onboarding-row__main">
    <strong>Day {day}</strong>
    <span className="onboarding-row__meta">{fullDay(dueOn)}</span>
  </span>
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
    <OnboardingCard
      title="Check-ins"
      note={
        hasManager
          ? undefined
          : 'No line manager, so only the new hire is asked. Add one in their employment profile.'
      }
      aside={
        <Link href="/employees/onboarding/check-ins">
          <a className="onboarding-link" aria-label="Check-in settings">
            Settings
          </a>
        </Link>
      }
    >
      {failed && <Button label="Try again" onClick={load} />}
      {checkIns && !sent.length && !upcoming.length && (
        <p className="onboarding-card__empty">No check-ins planned.</p>
      )}
      <ul className="onboarding-rows">
        {sent.map((checkIn) => {
          const answered = [checkIn.employee, checkIn.manager].filter(
            (side) => side.answers,
          ).length;

          return (
            <li key={checkIn.id}>
              <details className="check-in">
                <summary className="onboarding-row">
                  <When day={checkIn.day} dueOn={checkIn.dueOn} />
                  <StatusChip
                    status={answered === 2 ? 'completed' : 'pending'}
                    label={`${answered} of 2 answered`}
                  />
                  <span className="check-in__arrow">
                    <Glyph name="down" />
                  </span>
                </summary>
                <div className="check-in__answers">
                  <Answers title="New hire" side={checkIn.employee} />
                  <Answers
                    title={
                      checkIn.manager.by
                        ? `Manager, ${personName(checkIn.manager.by)}`
                        : 'Manager'
                    }
                    side={checkIn.manager}
                  />
                  <div className="check-in__next">
                    <h3>Next steps</h3>
                    <p>{checkIn.nextSteps || 'Not written yet.'}</p>
                  </div>
                </div>
              </details>
            </li>
          );
        })}
        {upcoming.map(({ day, dueOn }) => (
          <li key={day} className="onboarding-row">
            <When day={day} dueOn={dueOn} />
            <StatusChip status="draft" label="To come" />
          </li>
        ))}
      </ul>
    </OnboardingCard>
  );
};
