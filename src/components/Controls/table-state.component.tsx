import { ReactNode } from 'react';

/** Grey bars where rows will be, while a table loads. */
export const SkeletonRows = ({
  rows = 5,
  columns,
  avatar,
}: {
  rows?: number;
  columns: number;
  /** A round spot before the first bar, for a person column */
  avatar?: boolean;
}) => (
  <>
    {Array.from({ length: rows }, (_row, r) => (
      <tr key={`skeleton-${r}`} className="sp-skeleton-row" aria-hidden="true">
        {Array.from({ length: columns }, (_cell, c) => (
          <td key={`skeleton-${r}-${c}`}>
            {avatar && c === 0 ? (
              <span className="sp-skeleton-person">
                <span className="sp-skeleton is-round" />
                <span className="sp-skeleton" />
              </span>
            ) : (
              <span className="sp-skeleton" />
            )}
          </td>
        ))}
      </tr>
    ))}
  </>
);

/**
 * What a table says instead of rows: nobody matches, none yet, or could not
 * load. The action is a plain button or link given by the page.
 */
export const TableMessage = ({
  title,
  text,
  action,
  alert,
}: {
  title: string;
  text?: ReactNode;
  action?: ReactNode;
  /** Read out straight away, for errors */
  alert?: boolean;
}) => (
  <div className="sp-table-message" role={alert ? 'alert' : 'status'}>
    <p className="sp-table-message__title">{title}</p>
    {text && <p className="sp-table-message__text">{text}</p>}
    {action && <div className="sp-table-message__action">{action}</div>}
  </div>
);
