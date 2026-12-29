import NiceModal from '@ebay/nice-modal-react';
import { ChangeEvent, useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { $api } from 'src/api';
import { LeaveRules, LeaveRulesFile } from 'src/api/types';
import { notifyError } from 'src/helpers/errors/notify-error';
import { personName } from '../Approvals/approvals.helpers';
import { Button } from '../Button/Button.component';
import {
  openInNewTab,
  readAsDataUri,
} from '../HrDocument/hr-document.helpers';
import { ModalLayout } from '../Modals/ModalLayout.component';
import { FormError } from '../Shared/form-error.component';
import { fileSize, longDate } from './leave-request.helpers';

const MAX_BYTES = 5 * 1024 * 1024;

/** A problem with a chosen file, in words, or nothing. */
export const rulesFileProblem = (file: File) => {
  const isPdf =
    file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '');
  if (!isPdf) return 'Choose a PDF file.';
  if (file.size > MAX_BYTES) return 'Choose a file of 5 MB or less.';
  if (!file.size) return 'This file is empty. Choose another one.';

  return undefined;
};

export const LeaveRulesModal = NiceModal.create(
  ({ canChange }: { canChange: boolean }) => (
    <ModalLayout title="Company leave rules">
      {() => <LeaveRulesPanel canChange={canChange} />}
    </ModalLayout>
  ),
);

/** The one PDF every employee can open from Time off (M04-07). */
export const LeaveRulesPanel = ({ canChange }: { canChange: boolean }) => {
  const [rules, setRules] = useState<LeaveRules | null>(null);
  const [failed, setFailed] = useState<unknown>(null);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | undefined>();
  const [error, setError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const load = useCallback(async () => {
    setFailed(null);
    try {
      setRules(await $api.leave.getLeaveRules());
    } catch (thrown) {
      setFailed(thrown);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const choose = (event: ChangeEvent<HTMLInputElement>) => {
    const chosen = event.target.files?.[0] || null;
    setFile(chosen);
    setError(null);
    setProblem(chosen ? rulesFileProblem(chosen) : undefined);
  };

  const save = async () => {
    if (!file) {
      setProblem('Choose a PDF file.');
      return;
    }
    if (problem) return;
    setBusy(true);
    setError(null);
    try {
      setRules(
        await $api.leave.putLeaveRules({
          filename: file.name,
          data: await readAsDataUri(file),
        }),
      );
      setFile(null);
      toast.success('Leave rules saved');
    } catch (thrown) {
      setError(thrown);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setError(null);
    try {
      setRules(await $api.leave.removeLeaveRules());
      setConfirmRemove(false);
      toast.success('Leave rules taken down');
    } catch (thrown) {
      setError(thrown);
    } finally {
      setBusy(false);
    }
  };

  const open = (one: LeaveRulesFile) =>
    openInNewTab(
      async () => (await $api.leave.getLeaveRulesLink(one.id)).url,
    ).catch((thrown) => notifyError(thrown, 'File not opened'));

  if (failed) {
    return (
      <div className="flex flex-col gap-2">
        <FormError error={failed} title="Leave rules not loaded" />
        <Button label="Try again" onClick={load} />
      </div>
    );
  }
  if (!rules) return <p role="status">Loading the leave rules</p>;

  const fileLine = (one: LeaveRulesFile) => (
    <div className="leave-file" key={one.id}>
      <div>
        <p className="leave-file__name">{one.filename}</p>
        <p className="leave__hint">
          {`${fileSize(one.size)}, added ${longDate(one.uploadedAt)}${
            one.uploadedBy ? ` by ${personName(one.uploadedBy)}` : ''
          }`}
        </p>
      </div>
      <button type="button" className="onboarding-link" onClick={() => open(one)}>
        Open
      </button>
    </div>
  );

  return (
    <div className="onboarding-fields">
      <p>
        Every employee can open this PDF from Time off. Replacing it keeps the
        old one in the history below.
      </p>
      <section aria-label="Current leave rules" className="flex flex-col gap-2">
        <h3 className="leave-review__heading">Now</h3>
        {rules.current ? (
          fileLine(rules.current)
        ) : (
          <p className="leave__hint">There are no leave rules yet.</p>
        )}
      </section>
      {canChange && (
        <div className="flex flex-col gap-2">
          <label className="leave__field">
            {rules.current ? 'Replace with a new PDF' : 'Choose a PDF'}
            <span className="leave__hint">One PDF, 5 MB at most.</span>
            <input
              type="file"
              accept="application/pdf,.pdf"
              onChange={choose}
              aria-invalid={!!problem}
            />
          </label>
          {problem && (
            <p className="text__danger" role="alert">
              {problem}
            </p>
          )}
          <FormError error={error} title="Leave rules not saved" />
          <div className="leave__actions">
            <Button
              label={rules.current ? 'Replace' : 'Upload'}
              primary
              showSpinner={busy}
              disabled={busy}
              onClick={save}
            />
            {rules.current && !confirmRemove && (
              <Button
                label="Take it down"
                disabled={busy}
                onClick={() => setConfirmRemove(true)}
              />
            )}
            {confirmRemove && (
              <>
                <Button
                  label="Yes, take it down"
                  disabled={busy}
                  onClick={remove}
                />
                <Button label="Keep it" onClick={() => setConfirmRemove(false)} />
              </>
            )}
          </div>
        </div>
      )}
      {rules.history.length > 0 && (
        <section aria-label="Earlier leave rules" className="flex flex-col gap-2">
          <h3 className="leave-review__heading">Earlier</h3>
          {rules.history.map(fileLine)}
        </section>
      )}
    </div>
  );
};
