import { FormEvent, useState } from 'react';
import { $api } from 'src/api';
import { SpeakUpReplyStatus, SpeakUpReportDetails } from 'src/api/types';
import { Options } from '../AskHr/options.component';
import { Button } from '../Button/Button.component';
import { FormError } from '../Shared/form-error.component';
import { REPLY_OPTIONS } from './speak-up.helpers';

interface ReportReplyProps {
  reportId: string;
  // eslint-disable-next-line no-unused-vars
  onSaved(report: SpeakUpReportDetails): void;
}

/** Answers the reporter, or keeps a private note, as in Ask HR. */
export const ReportReply = ({ reportId, onSaved }: ReportReplyProps) => {
  const [isNote, setIsNote] = useState(false);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<SpeakUpReplyStatus>('waiting_for_you');
  const [problem, setProblem] = useState('');
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const message = text.trim();
    setProblem(message ? '' : `Write your ${isNote ? 'note' : 'reply'}.`);
    setFailure(null);
    if (!message) return;

    setSaving(true);
    try {
      const saved = isNote
        ? await $api.speakUp.addNote(reportId, message)
        : await $api.speakUp.reply(reportId, { message, status });
      setText('');
      onSaved(saved);
    } catch (error) {
      setFailure(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <form className="ask-hr__form" onSubmit={onSubmit} noValidate>
      <fieldset>
        <legend className="text__label">What are you writing?</legend>
        {[false, true].map((note) => (
          <label key={String(note)} className="ask-hr__choice">
            <input
              type="radio"
              name="report_kind"
              checked={isNote === note}
              onChange={() => setIsNote(note)}
            />
            {note
              ? 'A private note that the reporter never sees'
              : 'A reply to the reporter'}
          </label>
        ))}
      </fieldset>
      <label className="ask-hr__field">
        {isNote ? 'Private note' : 'Reply'}
        <textarea
          rows={5}
          maxLength={4000}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      {!isNote && (
        <>
          <label className="ask-hr__field">
            After this reply
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as SpeakUpReplyStatus)}
            >
              <Options options={REPLY_OPTIONS} />
            </select>
          </label>
          <p>
            They see your reply when they next use their follow-up code. We
            cannot tell them it is there. Your name is not shown.
          </p>
        </>
      )}
      {problem && (
        <p role="alert" className="text__danger">
          {problem}
        </p>
      )}
      <FormError
        error={failure}
        title={isNote ? 'Note not saved' : 'Reply not sent'}
      />
      <Button
        label={isNote ? 'Save note' : 'Send reply'}
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving}
      />
    </form>
  );
};
