import { FormEvent, useEffect, useState } from 'react';
import { $api } from 'src/api';
import { LeaveRequest, LeaveRequestPreview } from 'src/api/types';
import { Button } from '../Button/Button.component';
import { Dropdown } from '../Controls';
import { InputV2 } from '../Input/Input.component';
import { FormError } from '../Shared/form-error.component';

type Part = 'all' | 'morning' | 'afternoon';

const partOf = (request: LeaveRequest): { first: Part; last: Part } => {
  if (request.from === request.to) {
    if (request.startsMidday) return { first: 'afternoon', last: 'all' };

    return { first: request.endsMidday ? 'morning' : 'all', last: 'all' };
  }

  return {
    first: request.startsMidday ? 'afternoon' : 'all',
    last: request.endsMidday ? 'morning' : 'all',
  };
};

/**
 * HR moves the dates of a request (M04-09). Approved leave is agreed straight
 * away; waiting leave starts its approval again. The days are counted first
 * with the same preview as new leave, so HR sees what changes before saving.
 */
export const ChangeDatesForm = ({
  request,
  onChanged,
}: {
  request: LeaveRequest;
  onChanged(_request: LeaveRequest): void;
}) => {
  const [open, setOpen] = useState(false);
  const [from, setFrom] = useState(request.from);
  const [to, setTo] = useState(request.to);
  const [parts, setParts] = useState(partOf(request));
  const [preview, setPreview] = useState<LeaveRequestPreview | null>(null);
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string>();

  const isOneDay = !!from && from === to;
  const dates =
    from && to && from <= to
      ? {
          from,
          to,
          startsMidday: parts.first === 'afternoon',
          endsMidday: isOneDay
            ? parts.first === 'morning'
            : parts.last === 'morning',
        }
      : null;
  const key = open && dates ? JSON.stringify(dates) : null;
  const unchanged =
    !!dates &&
    dates.from === request.from &&
    dates.to === request.to &&
    dates.startsMidday === request.startsMidday &&
    dates.endsMidday === request.endsMidday;

  useEffect(() => {
    setPreview(null);
    if (!key || !request.employee) return undefined;
    let isCurrent = true;
    setFailure(undefined);
    $api.leave
      .previewRequest({
        ...JSON.parse(key),
        employeeId: request.employee.id,
        policyId: request.policyId,
        requestId: request.id,
      })
      .then((answer) => isCurrent && setPreview(answer))
      .catch(
        (error) => isCurrent && setFailure({ error, title: 'Days not counted' }),
      );

    return () => {
      isCurrent = false;
    };
  }, [key, request.employee, request.policyId, request.id]);

  if (!open) {
    return (
      <div className="leave-review__change">
        <Button label="Change dates" onClick={() => setOpen(true)} />
      </div>
    );
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!dates) {
      setProblem('The last day must be on or after the first day.');
      return;
    }
    if (unchanged) {
      setProblem('Choose different dates.');
      return;
    }
    setProblem(undefined);
    setSaving(true);
    try {
      onChanged(await $api.leave.changeDates(request.id, dates));
    } catch (error) {
      setFailure({ error, title: 'Dates not changed' });
      setSaving(false);
    }
  };

  const morning = { value: 'morning' as Part, label: 'Morning only' };
  const afternoon = { value: 'afternoon' as Part, label: 'Afternoon only' };
  const whole = { value: 'all' as Part, label: 'Whole day' };

  return (
    <form
      className="leave-review__change onboarding-fields"
      onSubmit={onSubmit}
      noValidate
      aria-label="Change dates"
    >
      <p className="leave-review__heading">Change dates</p>
      <p className="leave__hint">
        {request.status === 'approved'
          ? 'The new dates are agreed straight away.'
          : 'The new dates go through approval again from the first step.'}
      </p>
      <InputV2
        label="First day"
        id="change_from"
        labelFor="change_from"
        type="date"
        value={from}
        onChange={(e) => {
          const next = e.target.value;
          setFrom(next);
          if (!to || to < next) setTo(next);
        }}
      />
      <InputV2
        label="Last day"
        id="change_to"
        labelFor="change_to"
        type="date"
        value={to}
        onChange={(e) => setTo(e.target.value)}
      />
      {dates && (
        <Dropdown
          size="form"
          label={isOneDay ? 'How much of the day' : 'On the first day'}
          value={parts.first}
          options={isOneDay ? [whole, morning, afternoon] : [whole, afternoon]}
          onChange={(first) => setParts((now) => ({ ...now, first }))}
        />
      )}
      {dates && !isOneDay && (
        <Dropdown
          size="form"
          label="On the last day"
          value={parts.last}
          options={[whole, morning]}
          onChange={(last) => setParts((now) => ({ ...now, last }))}
        />
      )}
      {preview && (
        <p className="leave__hint" aria-live="polite">
          {[preview.words?.length, preview.words?.back, preview.leftAfter?.text]
            .filter(Boolean)
            .join(' ')}
        </p>
      )}
      {problem && (
        <p className="text__danger" role="alert">
          {problem}
        </p>
      )}
      <FormError error={failure?.error} title={failure?.title || ''} />
      <div className="leave-review__buttons">
        <Button
          label="Keep the dates"
          disabled={saving}
          onClick={() => {
            setOpen(false);
            setFrom(request.from);
            setTo(request.to);
            setParts(partOf(request));
            setProblem(undefined);
            setFailure(undefined);
          }}
        />
        <Button
          label="Save new dates"
          type="submit"
          primary
          showSpinner={saving}
          disabled={saving}
        />
      </div>
    </form>
  );
};
