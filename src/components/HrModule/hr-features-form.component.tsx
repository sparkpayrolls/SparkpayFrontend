import Link from 'next/link';
import moment from 'moment';
import { FormEvent, useState } from 'react';
import { HrFeatureInfo, listWords } from 'src/helpers/hr-modules';
import { SuiteRequest } from 'src/helpers/hooks/use-suite-request.hook';
import { Button } from '../Button/Button.component';
import { formatDay } from '../HrDocument/hr-document.helpers';
import { OnboardingCard } from '../Onboarding/onboarding-frame.component';
import { lagosDay } from './hr-bill.component';
import { AskFailure, PRICE_PROMISE } from './request-hr-suite.component';

/** The day in Nigeria a price starts, for example "1 February 2027". */
const startDay = (from: string) =>
  moment(lagosDay(new Date(from))).format('D MMMM YYYY');

interface Props {
  features: HrFeatureInfo[];
  isOpen(_feature: HrFeatureInfo): boolean;
  suite: SuiteRequest;
  /** Released later, so nobody can ask for it yet. */
  comingSoon?: { title: string; description: string };
}

/** Every HR feature: open the ones that are on, tick the others to ask. */
export const HrFeaturesForm = (props: Props) => {
  const { features, isOpen, suite, comingSoon } = props;
  const { request, failure, asking, ask, isAllOrNothing, isAskedFor } = suite;
  const [ticked, setTicked] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [missing, setMissing] = useState(false);
  const [sent, setSent] = useState('');
  const canTick = !!request && !isAllOrNothing;
  const askable = canTick
    ? features.filter((one) => !isOpen(one) && !isAskedFor(one.key))
    : [];
  // what was ticked may have been asked for by a colleague since
  const chosen = askable.filter(({ key }) => ticked.includes(key));

  const toggle = (key: string) => {
    setMissing(false);
    setSent('');
    setTicked((now) =>
      now.includes(key) ? now.filter((one) => one !== key) : [...now, key],
    );
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSent('');
    setMissing(!chosen.length);
    if (!chosen.length) return;
    const isSent = await ask({
      features: chosen.map(({ key }) => key),
      note: note.trim() || undefined,
    });
    if (!isSent) return;
    setTicked([]);
    setNote('');
    setSent(
      `You asked for ${listWords(
        chosen.map(({ title }) => title),
      )}. We will email everyone who asked when we have looked at it.`,
    );
  };

  const stateOf = (feature: HrFeatureInfo) => {
    if (isOpen(feature)) {
      const price = request?.prices?.find((one) => one.feature === feature.key);

      return (
        <>
          {price && <span className="hr-suite__state">{price.priceLabel}</span>}
          {price?.next && (
            <span className="hr-suite__state">
              {price.next.priceLabel} from {startDay(price.next.from)}
            </span>
          )}
          <div className="hr-suite__links">
            {feature.modules.map(({ href, title }) => (
              <Link key={href} href={href}>
                <a className="onboarding-link" aria-label={`Open ${title}`}>
                  Open{feature.modules.length > 1 && ` ${title}`}
                </a>
              </Link>
            ))}
          </div>
        </>
      );
    }
    if (isAskedFor(feature.key) && request) {
      return (
        <span className="hr-suite__state">
          Asked for on {formatDay(request.requestedAt)}
        </span>
      );
    }

    return (
      <>
        <span className="hr-suite__state">Not switched on</span>
        {canTick && (
          <label className="hr-choice">
            <input
              type="checkbox"
              checked={ticked.includes(feature.key)}
              disabled={asking}
              onChange={() => toggle(feature.key)}
            />
            Ask for {feature.title}
          </label>
        )}
      </>
    );
  };

  return (
    <form className="onboarding__stack" onSubmit={onSubmit} noValidate>
      <ul className="hr-suite__list">
        {features.map((feature) => (
          <li key={feature.key}>
            <h2>{feature.title}</h2>
            {feature.modules.map(({ href, description }) => (
              <p key={href}>{description}</p>
            ))}
            {feature.modules.length > 1 && (
              <p>One feature: {feature.title} are switched on together.</p>
            )}
            {stateOf(feature)}
          </li>
        ))}
        {comingSoon && (
          <li>
            <h2>{comingSoon.title}</h2>
            <p>{comingSoon.description}</p>
            <span className="hr-suite__state">Coming soon</span>
          </li>
        )}
      </ul>
      {/* always there, so screen readers hear the words put in it */}
      <div role="status">
        {sent && <p className="hr-suite__asked">{sent}</p>}
      </div>
      {askable.length > 0 && (
        <OnboardingCard
          title="Ask for HR features"
          note={`Tick what you want above. When we switch a feature on, your employees see it too. ${PRICE_PROMISE}`}
        >
          <div className="onboarding-fields">
            <label className="ask-hr__field">
              Anything we should know? (optional)
              <textarea
                className="hr-text"
                rows={3}
                maxLength={500}
                value={note}
                disabled={asking}
                onChange={(event) => setNote(event.target.value)}
              />
            </label>
            {chosen.length > 0 && (
              <p className="hr-hint">
                You ticked {listWords(chosen.map(({ title }) => title))}.
              </p>
            )}
            {missing && (
              <p role="alert" className="text__danger">
                Tick at least one feature first.
              </p>
            )}
            <AskFailure error={failure} />
            <Button
              className="hr-add"
              label="Ask for these features"
              type="submit"
              primary
              showSpinner={asking}
              disabled={asking}
            />
          </div>
        </OnboardingCard>
      )}
    </form>
  );
};
