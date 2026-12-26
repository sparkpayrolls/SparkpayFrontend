import { FormEvent, useRef, useState } from 'react';
import { $api } from 'src/api';
import { TicketDetails, TicketReplyStatus } from 'src/api/types';
import { Button } from '../Button/Button.component';
import {
  FILE_ACCEPT,
  fileProblem,
  readAsDataUri,
} from '../HrDocument/hr-document.helpers';
import { FormError } from '../Shared/form-error.component';
import { REPLY_OPTIONS } from './ask-hr.helpers';
import { Options } from './options.component';

interface TicketReplyProps {
  ticketId: string;
  // eslint-disable-next-line no-unused-vars
  onSaved(ticket: TicketDetails): void;
}

/**
 * Answers the employee, or keeps a private note. The two are separate choices
 * with their own button text, so a note is not sent by mistake.
 */
export const TicketReply = ({ ticketId, onSaved }: TicketReplyProps) => {
  const [isNote, setIsNote] = useState(false);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<TicketReplyStatus>('answered');
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState('');
  const [failure, setFailure] = useState<unknown>(null);
  const [saving, setSaving] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);

  const clearFile = () => {
    setFile(null);
    if (fileInput.current) fileInput.current.value = '';
  };

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const message = text.trim();
    const wrong = message
      ? (!isNote && file && fileProblem(file)) || ''
      : `Write your ${isNote ? 'note' : 'reply'}.`;
    setProblem(wrong);
    setFailure(null);
    if (wrong) return;

    setSaving(true);
    try {
      const saved = isNote
        ? await $api.ticket.addNote(ticketId, message)
        : await $api.ticket.reply(ticketId, {
            message,
            status,
            ...(file && {
              file: { filename: file.name, data: await readAsDataUri(file) },
            }),
          });
      setText('');
      clearFile();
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
              name="ticket_kind"
              checked={isNote === note}
              onChange={() => setIsNote(note)}
            />
            {note
              ? 'A private note that the employee never sees'
              : 'A reply to the employee'}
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
              onChange={(e) => setStatus(e.target.value as TicketReplyStatus)}
            >
              <Options options={REPLY_OPTIONS} />
            </select>
          </label>
          <label className="ask-hr__field">
            Add a file (optional; PDF, PNG or JPG, up to 10 MB)
            <input
              ref={fileInput}
              type="file"
              accept={FILE_ACCEPT}
              onChange={(e) => setFile(e.target.files?.[0] || null)}
            />
          </label>
          {file && <Button label="Remove file" onClick={clearFile} />}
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
