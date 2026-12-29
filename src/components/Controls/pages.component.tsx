import classNames from 'classnames';
import { Dropdown } from './dropdown.component';

export const PER_PAGE_CHOICES = [10, 25, 50, 100];

type Props = {
  page: number;
  perPage: number;
  total: number;
  /** What the rows are, for "Showing 1 to 10 of 124 employees" */
  noun: string;
  /** Used when there is only one */
  nounOne?: string;
  onPage: (_page: number) => void;
  /** Leave out to hide the rows a page choice */
  onPerPage?: (_perPage: number) => void;
  perPageChoices?: number[];
  className?: string;
};

/**
 * Which page numbers to show: the first, the last, the pages next to this one,
 * and "..." for each gap. Seven pages or fewer show every number.
 */
export const pageNumbers = (page: number, count: number) => {
  if (count <= 7) return Array.from({ length: count }, (_x, i) => i + 1);
  const keep = new Set([1, count, page - 1, page, page + 1]);
  if (page <= 3) [2, 3, 4].forEach((one) => keep.add(one));
  if (page >= count - 2) [count - 3, count - 2, count - 1].forEach((one) => keep.add(one));
  const sorted = Array.from(keep)
    .filter((one) => one >= 1 && one <= count)
    .sort((a, b) => a - b);
  const shown: (number | 'gap')[] = [];
  sorted.forEach((one, i) => {
    const before = sorted[i - 1];
    if (before && one - before === 2) shown.push(before + 1);
    else if (before && one - before > 2) shown.push('gap');
    shown.push(one);
  });

  return shown;
};

/**
 * Pages under a table. A single page still shows, with Prev and Next off.
 * Nothing shows while there are no rows.
 */
export const Pages = ({
  page,
  perPage,
  total,
  noun,
  nounOne,
  onPage,
  onPerPage,
  perPageChoices = PER_PAGE_CHOICES,
  className,
}: Props) => {
  if (!total) return null;
  const count = Math.max(1, Math.ceil(total / perPage));
  const at = Math.min(Math.max(1, page), count);
  const from = (at - 1) * perPage + 1;
  const to = Math.min(total, at * perPage);
  const name = total === 1 && nounOne ? nounOne : noun;

  return (
    <nav
      className={classNames('sp-pages', className)}
      aria-label={`Pages of ${noun}`}
    >
      <p className="sp-pages__count">
        Showing <b>{from.toLocaleString('en-NG')}</b> to{' '}
        <b>{to.toLocaleString('en-NG')}</b> of{' '}
        <b>{total.toLocaleString('en-NG')}</b> {name}
      </p>
      <div className="sp-pages__right">
        {onPerPage && (
          <Dropdown
            label="Rows a page"
            hideLabel
            value={String(perPage)}
            options={perPageChoices.map((one) => ({
              value: String(one),
              label: `${one} a page`,
            }))}
            onChange={(next) => onPerPage(Number(next))}
            alignRight
          />
        )}
        <div className="sp-pages__numbers">
          <button
            type="button"
            className="sp-pages__button"
            disabled={at <= 1}
            onClick={() => onPage(at - 1)}
          >
            Prev
          </button>
          {pageNumbers(at, count).map((one, i) =>
            one === 'gap' ? (
              <span key={i < 3 ? 'gap-start' : 'gap-end'} className="sp-pages__gap" aria-hidden="true">
                ...
              </span>
            ) : (
              <button
                key={one}
                type="button"
                className="sp-pages__button"
                aria-current={one === at ? 'page' : undefined}
                aria-label={`Page ${one}`}
                onClick={() => onPage(one)}
              >
                {one}
              </button>
            ),
          )}
          <button
            type="button"
            className="sp-pages__button"
            disabled={at >= count}
            onClick={() => onPage(at + 1)}
          >
            Next
          </button>
        </div>
      </div>
    </nav>
  );
};
