import { HrChoice, HrFile } from '../HrPage/hr-page.component';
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
    <form className="onboarding-fields" onSubmit={onSubmit} noValidate>
      <HrChoice
        name="ticket_kind"
        legend="What are you writing?"
        options={[
          {
            label: 'A reply to the employee',
            checked: !isNote,
            onChoose: () => setIsNote(false),
          },
          {
            label: 'A private note that the employee never sees',
            checked: isNote,
            onChoose: () => setIsNote(true),
          },
        ]}
      />
      <label className="ask-hr__field">
        {isNote ? 'Private note' : 'Reply'}
        <textarea
          className="hr-text"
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
          <HrFile
            inputRef={fileInput}
            id="ticket_file"
            label="Add a file (optional)"
            hint="PDF, PNG or JPG, up to 10 MB"
            accept={FILE_ACCEPT}
            onChange={setFile}
          />
          {file && (
            <button
              type="button"
              className="onboarding-link hr-add"
              onClick={clearFile}
            >
              Remove file
            </button>
          )}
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
        className="hr-add"
        label={isNote ? 'Save note' : 'Send reply'}
        type="submit"
        primary
        showSpinner={saving}
        disabled={saving}
      />
    </form>
  );
};
