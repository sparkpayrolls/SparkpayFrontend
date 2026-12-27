import { FormEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { CompanyHoliday } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { Button } from '@/components/Button/Button.component';
import { formatDay } from '@/components/HrDocument/hr-document.helpers';
import { DayInput } from '@/components/Input/day-input.component';
import { OnboardingCard } from '@/components/Onboarding/onboarding-frame.component';
import { FormError } from '@/components/Shared/form-error.component';

/** The company's own public holidays, which holiday rates go by (F-08b). */
export const HolidaysCard = ({ canEdit }: { canEdit: boolean }) => {
  const [year, setYear] = useState(() => new Date().getFullYear());
  const [holidays, setHolidays] = useState<CompanyHoliday[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [date, setDate] = useState('');
  const [name, setName] = useState('');
  const [failure, setFailure] = useState<unknown>(null);
  const [busy, setBusy] = useState('');

  const load = useCallback(async (shown: number) => {
    setFailed(false);
    try {
      setHolidays(await $api.claims.getHolidays(shown));
    } catch (error) {
      setFailed(true);
      notifyError(error, 'Public holidays not loaded');
    }
  }, []);

  useEffect(() => {
    setHolidays(null);
    load(year);
  }, [load, year]);

  const add = async (event: FormEvent) => {
    event.preventDefault();
    setFailure(null);
    setBusy('add');
    try {
      await $api.claims.addHoliday({ date, name: name.trim() });
      toast.success('Public holiday added');
      setDate('');
      setName('');
      const added = Number(date.slice(0, 4));
      if (added === year) await load(year);
      else setYear(added);
    } catch (error) {
      setFailure(error);
    } finally {
      setBusy('');
    }
  };

  const remove = async (holiday: CompanyHoliday) => {
    setBusy(holiday.id);
    try {
      await $api.claims.removeHoliday(holiday.id);
      toast.success('Public holiday removed');
      await load(year);
    } catch (error) {
      notifyError(error, 'Public holiday not removed');
    } finally {
      setBusy('');
    }
  };

  return (
    <OnboardingCard
      title="Your public holidays"
      note="Public holiday rates apply on these dates only. We never add any for you."
      aside={
        <div className="hr-row-actions is-beside">
          <button
            type="button"
            className="onboarding-link"
            onClick={() => setYear(year - 1)}
          >
            {year - 1}
          </button>
          <button
            type="button"
            className="onboarding-link"
            onClick={() => setYear(year + 1)}
          >
            {year + 1}
          </button>
        </div>
      }
    >
      <ul className="claims-list" aria-label={`Public holidays in ${year}`}>
        {holidays?.map((holiday) => (
          <li key={holiday.id}>
            <span>
              {holiday.name}
              <time dateTime={holiday.date}>{formatDay(holiday.date)}</time>
            </span>
            {canEdit && (
              <button
                type="button"
                className="onboarding-link"
                aria-label={`Remove ${holiday.name}`}
                disabled={!!busy}
                onClick={() => remove(holiday)}
              >
                Remove
              </button>
            )}
          </li>
        ))}
      </ul>
      {holidays?.length === 0 && (
        <p className="hr-hint">You have not added any for {year}.</p>
      )}
      {failed && <Button label="Try again" onClick={() => load(year)} />}
      {canEdit && (
        <form className="onboarding-fields hr-side-fields" onSubmit={add}>
          <div className="ask-hr__field">
            <label htmlFor="holiday_date">Date</label>
            <DayInput id="holiday_date" value={date} onChange={setDate} />
          </div>
          <label className="ask-hr__field">
            Name
            <input
              value={name}
              maxLength={100}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
          <FormError error={failure} title="Public holiday not added" />
          <Button
            label="Add"
            aria-label="Add public holiday"
            type="submit"
            showSpinner={busy === 'add'}
            disabled={!!busy || !date || !name.trim()}
          />
        </form>
      )}
    </OnboardingCard>
  );
};
