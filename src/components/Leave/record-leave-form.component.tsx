import NiceModal from '@ebay/nice-modal-react';
import { ChangeEvent, Dispatch, FormEvent, useEffect, useState } from 'react';
import { $api } from 'src/api';
import {
  LeaveBalance,
  LeaveColleague,
  LeaveEnd,
  LeaveRequest,
  LeaveRequestPreview,
  RecordLeavePayload,
} from 'src/api/types';
import { Options } from '../AskHr/options.component';
import { Button } from '../Button/Button.component';
import { EmployeeSelect } from '../EmploymentProfile/employee-select.component';
import { InputV2 } from '../Input/Input.component';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import { personName } from '../Approvals/approvals.helpers';
import { readAsDataUri } from '../HrDocument/hr-document.helpers';
import {
  daysText,
  fileSize,
  longDay,
  monthLabel,
  naira,
  sentence,
} from './leave-request.helpers';

type Part = 'all' | 'morning' | 'afternoon';

const DOCUMENT_TYPES = ['application/pdf', 'image/png', 'image/jpeg'];
const DOCUMENT_BYTES = 5 * 1024 * 1024;
const DOCUMENT_FILES = 5;

/** A problem with the chosen documents, in words, or nothing. */
export const documentsProblem = (files: File[]) => {
  if (files.length > DOCUMENT_FILES) return 'Add at most 5 files.';
  if (files.some((file) => !DOCUMENT_TYPES.includes(file.type))) {
    return 'Choose PDF, PNG or JPG files.';
  }
  if (files.some((file) => file.size > DOCUMENT_BYTES)) {
    return 'Each file must be 5 MB or smaller.';
  }
  if (files.some((file) => !file.size)) return 'A file is empty.';

  return undefined;
};
type Errors = Partial<
  Record<'employeeId' | 'policyId' | 'from' | 'to', string>
>;

/** "Their 15 days left end on 16 January 2027." */
const endText = (end: LeaveEnd) => {
  const day = `${new Date(end.lastDay as string).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })}${end.endsMidday ? ' at midday' : ''}`;
  return end.limit === 'longest'
    ? `The longest they can take in one go is ${daysText(
        end.days,
      ).toLowerCase()}. From this first day, that ends on ${day}.`
    : `Their ${daysText(end.days).toLowerCase()} left end on ${day}.`;
};

const Preview = ({ preview }: { preview: LeaveRequestPreview }) => (
  <section aria-label="What this uses" className="leave__card">
    <p>
      <strong>{daysText(preview.days)}</strong>
      {`. They have ${daysText(preview.available).toLowerCase()} to use.`}
    </p>
    {preview.holidays.length > 0 && (
      <p>
        Not counted: {preview.holidays.map(({ name }) => name).join(', ')}.
      </p>
    )}
    {preview.pay?.months.map(({ month, days, daysInMonth, amountKobo }) => (
      <p key={month}>
        {`Unpaid in ${monthLabel(month)}: ${days} of ${daysInMonth} days, ${naira(
          amountKobo,
        )}. One day is worth ${naira(
          Math.round(amountKobo / days),
        )}: their monthly salary shared over the ${daysInMonth} days it pays for that month.`}
      </p>
    ))}
    {!!preview.pay?.months.length && (
      <p className="leave__hint">
        {preview.pay.comesOffPay
          ? 'This comes off their salary in payroll, before pension and tax.'
          : 'Payroll does not take this off for you yet. Add it to their salary changes yourself.'}
      </p>
    )}
    {preview.words?.back && <p>{preview.words.back}</p>}
    {preview.leftAfter && <p>{preview.leftAfter.text}</p>}
    {preview.problem && (
      <p className="text__danger">{sentence(preview.problem)}</p>
    )}
  </section>
);

export const RecordLeaveModal = NiceModal.create(() => (
  <ModalLayout title="Record leave">
    {(modal) => (
      <RecordLeaveForm
        onDone={(request) => {
          modal.resolve(request);
          setTimeout(modal.hide, 10);
        }}
      />
    )}
  </ModalLayout>
));

/** HR records leave for someone. It is approved straight away. */
export const RecordLeaveForm = ({
  onDone,
}: {
  // eslint-disable-next-line no-unused-vars
  onDone(request: LeaveRequest): void;
}) => {
  const [employeeId, setEmployeeId] = useState('');
  const [balances, setBalances] = useState<LeaveBalance[] | null>(null);
  const [policyId, setPolicyId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [first, setFirst] = useState<Part>('all');
  const [last, setLast] = useState<Part>('all');
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [preview, setPreview] = useState<LeaveRequestPreview | null>(null);
  const [failure, setFailure] = useState<{ error: unknown; title: string }>();
  const [saving, setSaving] = useState(false);
  // M04-09: the cover person and the document
  const [coverId, setCoverId] = useState('');
  const [colleagues, setColleagues] = useState<LeaveColleague[] | null>(null);
  const [find, setFind] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [filesProblem, setFilesProblem] = useState<string | undefined>();
  const [later, setLater] = useState(false);

  const isOneDay = !!from && from === to;
  const leave: RecordLeavePayload | null =
    employeeId && policyId && from && to && from <= to
      ? {
          employeeId,
          policyId,
          from,
          to,
          startsMidday: first === 'afternoon',
          endsMidday: isOneDay ? first === 'morning' : last === 'morning',
          ...(coverId ? { coverEmployeeId: coverId } : {}),
        }
      : null;
  const key = leave && JSON.stringify(leave);
  const [end, setEnd] = useState<LeaveEnd | null>(null);
  const endKey =
    employeeId && policyId && from
      ? JSON.stringify({
          employeeId,
          policyId,
          from,
          startsMidday: first === 'afternoon',
        })
      : null;

  // where their days run out (M04-06); extra help, so it fails quietly
  useEffect(() => {
    setEnd(null);
    if (!endKey) return;
    let isCurrent = true;
    $api.leave
      .suggestEnd(JSON.parse(endKey))
      .then((answer) => isCurrent && setEnd(answer))
      .catch(() => {});

    return () => {
      isCurrent = false;
    };
  }, [endKey]);

  useEffect(() => {
    if (!employeeId) return;
    let isCurrent = true;
    setBalances(null);
    setPolicyId('');
    $api.leave
      .getEmployeeBalances(employeeId)
      .then((loaded) => isCurrent && setBalances(loaded))
      .catch(
        (error) =>
          isCurrent && setFailure({ error, title: 'Their leave not loaded' }),
      );

    return () => {
      isCurrent = false;
    };
  }, [employeeId]);

  useEffect(() => {
    setPreview(null);
    if (!key) return;
    let isCurrent = true;
    setFailure(undefined);
    $api.leave
      .previewRequest(JSON.parse(key))
      .then((answer) => isCurrent && setPreview(answer))
      .catch(
        (error) =>
          isCurrent && setFailure({ error, title: 'Days not counted' }),
      );

    return () => {
      isCurrent = false;
    };
  }, [key]);

  const asksCover = !!preview?.askCover && preview.askCover !== 'no';
  const search = find.trim().length >= 2 ? find.trim() : '';
  const colleaguesKey =
    asksCover && employeeId
      ? JSON.stringify({
          employeeId,
          ...(from && to ? { from, to } : {}),
          ...(search ? { search } : {}),
        })
      : null;
  useEffect(() => {
    if (!colleaguesKey) return undefined;
    let isCurrent = true;
    const timer = setTimeout(() => {
      $api.leave
        .getColleagues(JSON.parse(colleaguesKey))
        .then((found) => isCurrent && setColleagues(found))
        .catch((error) => {
          if (!isCurrent) return;
          setColleagues([]);
          setFailure({ error, title: 'Colleagues not loaded' });
        });
    }, 300);

    return () => {
      isCurrent = false;
      clearTimeout(timer);
    };
  }, [colleaguesKey]);
  // a policy that does not ask for cover takes none
  useEffect(() => {
    if (preview && !asksCover && coverId) setCoverId('');
  }, [preview, asksCover, coverId]);

  const chooseFiles = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = Array.from(event.target.files || []);
    setFiles(chosen);
    setFilesProblem(documentsProblem(chosen));
  };
  const document = preview?.document;
  const canLater = !!document?.required && document.allowLater;

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const problems: Errors = {
      ...(employeeId ? {} : { employeeId: 'Choose who it is for.' }),
      ...(policyId ? {} : { policyId: 'Choose the leave.' }),
      ...(from ? {} : { from: 'Choose the first day.' }),
      ...(to && to >= from
        ? {}
        : { to: 'Choose a last day on or after the first day.' }),
    };
    setErrors(problems);
    if (
      !leave ||
      Object.keys(problems).length ||
      preview?.problem ||
      filesProblem
    ) {
      return;
    }
    setFailure(undefined);
    setSaving(true);
    try {
      const documents = await Promise.all(
        files.map(async (file) => ({
          filename: file.name,
          data: await readAsDataUri(file),
        })),
      );
      onDone(
        await $api.leave.recordLeave({
          ...leave,
          ...(note.trim() ? { note: note.trim() } : {}),
          ...(documents.length ? { documents } : {}),
          ...(!documents.length && later && canLater
            ? { documentLater: true }
            : {}),
        }),
      );
    } catch (error) {
      setFailure({ error, title: 'Leave not recorded' });
      setSaving(false);
    }
  };

  const partSelect = (
    label: string,
    value: Part,
    onChange: Dispatch<Part>,
    parts: { value: Part; label: string }[],
  ) => (
    <label className="ask-hr__field">
      {label}
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as Part)}
      >
        <Options
          options={[{ value: 'all', label: 'Whole day' }, ...parts]}
        />
      </select>
    </label>
  );
  const morning = { value: 'morning' as const, label: 'Morning only' };
  const afternoon = { value: 'afternoon' as const, label: 'Afternoon only' };
  const chooseDates = (start: string, finish: string) => {
    setFrom(start);
    setTo(finish);
    // a morning can only end leave, not start it
    if (start !== finish && first === 'morning') setFirst('all');
  };
  const useAll = () => {
    if (!end?.lastDay) return;
    chooseDates(from, end.lastDay);
    setLast(end.endsMidday ? 'morning' : 'all');
  };

  return (
    <form className="onboarding-fields" onSubmit={onSubmit} noValidate>
      <EmployeeSelect
        label="Who is it for?"
        value={employeeId}
        error={errors.employeeId}
        onChange={setEmployeeId}
      />
      <div>
        <label className="ask-hr__field">
          Leave
          <select
            value={policyId}
            disabled={!balances}
            aria-invalid={!!errors.policyId}
            aria-describedby="leave_policy_error"
            onChange={(e) => setPolicyId(e.target.value)}
          >
            <option value="">Choose one</option>
            <Options
              options={(balances || []).map(
                ({ policyId: id, name, available }) => ({
                  value: id,
                  label: `${name} (${daysText(available).toLowerCase()} left)`,
                }),
              )}
            />
          </select>
        </label>
        <p id="leave_policy_error" className="text__text-sm text__danger">
          {errors.policyId}
        </p>
        {balances?.length === 0 && <p>No leave policy covers this person.</p>}
      </div>
      <InputV2
        label="First day"
        id="leave_from"
        labelFor="leave_from"
        type="date"
        value={from}
        error={errors.from}
        onChange={(e) =>
          chooseDates(
            e.target.value,
            to && to >= e.target.value ? to : e.target.value,
          )
        }
      />
      <InputV2
        label="Last day"
        id="leave_to"
        labelFor="leave_to"
        type="date"
        value={to}
        error={errors.to}
        onChange={(e) => chooseDates(from, e.target.value)}
      />
      {end?.lastDay && (
        <div className="leave__hint" aria-live="polite">
          <p>{endText(end)}</p>
          {(to !== end.lastDay ||
            (end.endsMidday && last !== 'morning')) && (
            <Button
              label={`Use all ${daysText(end.days).toLowerCase()}`}
              type="button"
              onClick={useAll}
            />
          )}
        </div>
      )}
      {end && !end.lastDay && (
        <p className="leave__hint">They have no days of this leave left.</p>
      )}
      {from &&
        to &&
        partSelect(
          isOneDay ? 'How much of the day' : 'On the first day',
          first,
          setFirst,
          isOneDay ? [morning, afternoon] : [afternoon],
        )}
      {from &&
        to &&
        !isOneDay &&
        partSelect('On the last day', last, setLast, [morning])}
      <label className="ask-hr__field">
        Note (optional)
        <textarea
          value={note}
          maxLength={500}
          rows={3}
          onChange={(e) => setNote(e.target.value)}
        />
      </label>
      {asksCover && (
        <div className="flex flex-col gap-2">
          <label className="ask-hr__field">
            {preview?.askCover === 'required'
              ? 'Who will cover'
              : 'Who will cover (optional)'}
            <select
              value={coverId}
              onChange={(e) => setCoverId(e.target.value)}
            >
              <option value="">Nobody</option>
              <Options
                options={(colleagues || []).map((one) => ({
                  value: one.id,
                  label: `${personName(one)}${
                    one.atWork ? '' : ' (away on some of these days)'
                  }`,
                }))}
              />
            </select>
          </label>
          <InputV2
            label="Find a colleague"
            id="leave_cover_find"
            labelFor="leave_cover_find"
            type="text"
            value={find}
            onChange={(e) => setFind(e.target.value)}
          />
          {preview?.cover?.text && (
            <p className="leave__hint">{preview.cover.text}</p>
          )}
        </div>
      )}
      {document && (
        <div className="flex flex-col gap-2">
          <label className="ask-hr__field">
            {document.words.label}
            {document.words.hint && (
              <span className="leave__hint">{document.words.hint}</span>
            )}
            <input
              type="file"
              multiple
              accept="application/pdf,image/png,image/jpeg"
              aria-invalid={!!filesProblem}
              onChange={chooseFiles}
            />
          </label>
          <p className="leave__hint">
            {`PDF, JPG or PNG, up to 5 MB each and 5 files. ${document.words.who}`}
          </p>
          {files.map((file) => (
            <p key={file.name} className="leave__hint">
              {`${file.name}, ${fileSize(file.size)}, saved when you record the leave`}
            </p>
          ))}
          {filesProblem && (
            <p className="text__danger" role="alert">
              {filesProblem}
            </p>
          )}
          {canLater && !files.length && (
            <label className="leave__choice">
              <input
                type="checkbox"
                checked={later}
                onChange={(e) => setLater(e.target.checked)}
              />
              They do not have it yet
            </label>
          )}
          {canLater && later && !files.length && document.dueOnIfLater && (
            <p className="leave__hint">
              {`They have until ${longDay(
                document.dueOnIfLater,
              )} to add it. We will remind them.`}
            </p>
          )}
        </div>
      )}
      <p className="text__text-sm">
        The employee sees this leave and the note. It is approved straight
        away.
      </p>
      {preview && <Preview preview={preview} />}
      <FormError error={failure?.error} title={failure?.title || ''} />
      <Button
        label="Record leave"
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving || !!preview?.problem}
      />
    </form>
  );
};
