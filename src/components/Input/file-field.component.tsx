import { useState } from 'react';
import { sizeInWords } from 'src/helpers/file-size';

type IFileField = {
  id: string;
  label: string;
  /** The endings that can be chosen, such as ".pdf,.png". */
  accept: string;
  /** Shown in the box: what kind of file, and how big. */
  hint: string;
  file: File | null;
  /** What is happening to the file. Never "uploaded" before it is saved. */
  status: string;
  problem?: string;
  disabled?: boolean;
  // eslint-disable-next-line no-unused-vars
  onChange(file: File | null): void;
};

const isAccepted = ({ name }: File, accept: string) =>
  accept
    .split(',')
    .some((ending) => name.toLowerCase().endsWith(ending.trim()));

/** One file: press the box or drop a file on it, then see it below (DS-04). */
export const FileField = (props: IFileField) => {
  const { id, label, accept, hint, file, status, disabled, onChange } = props;
  const [isOver, setIsOver] = useState(false);
  const [refused, setRefused] = useState('');
  const problem = refused || props.problem;
  const messageId = `${id}_message`;

  const take = (chosen?: File) => {
    if (!chosen || disabled) return;
    // a dropped file skips the browser's own check of its kind
    const isRight = isAccepted(chosen, accept);
    setRefused(isRight ? '' : `${chosen.name} cannot be used. Choose ${hint}.`);
    onChange(isRight ? chosen : null);
  };

  return (
    <div className="file-field">
      <label className="text__label" htmlFor={id}>
        {label}
      </label>
      {file ? (
        <div className={`file-field__file${problem ? ' is-error' : ''}`}>
          <div className="file-field__about">
            <p>{file.name}</p>
            <small role="status">
              {sizeInWords(file.size)}, {status}
            </small>
          </div>
          <button
            type="button"
            disabled={disabled}
            aria-label={`Remove ${file.name}`}
            onClick={() => {
              setRefused('');
              onChange(null);
            }}
          >
            Remove
          </button>
        </div>
      ) : (
        <div
          className={`file-field__drop${isOver ? ' is-over' : ''}${
            problem ? ' is-error' : ''
          }`}
          onDragOver={(event) => {
            event.preventDefault();
            setIsOver(true);
          }}
          onDragLeave={() => setIsOver(false)}
          onDrop={(event) => {
            event.preventDefault();
            setIsOver(false);
            take(event.dataTransfer.files[0]);
          }}
        >
          <svg width="32" height="32" viewBox="0 0 20 20" aria-hidden="true">
            <path
              fill="currentColor"
              d="M10 2 4.8 7.4h3.4v5h3.6v-5h3.4L10 2ZM3 13.6v2.2C3 17 4 18 5.2 18h9.6c1.2 0 2.2-1 2.2-2.2v-2.2h-2.4v2H5.4v-2H3Z"
            />
          </svg>
          <p>
            <b>{isOver ? 'Drop the file here' : 'Upload a file'}</b>
            {!isOver && <span> or drag and drop</span>}
          </p>
          <small>{hint}</small>
          <input
            id={id}
            type="file"
            accept={accept}
            disabled={disabled}
            aria-invalid={!!problem}
            aria-describedby={messageId}
            onChange={(event) => {
              take(event.target.files?.[0]);
              // so the same file can be chosen again
              event.target.value = '';
            }}
          />
        </div>
      )}
      <p id={messageId} role="alert" className="text__text-sm text__danger">
        {problem}
      </p>
    </div>
  );
};
