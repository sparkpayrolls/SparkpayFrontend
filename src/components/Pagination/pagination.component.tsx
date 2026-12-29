import { Pages, PER_PAGE_CHOICES } from '../Controls';
import { IPagination } from '../types';

/**
 * The rows a page that can be chosen: the page's own list, or the design
 * system's 10, 25, 50 and 100, always with the size in use now.
 */
export const perPageChoices = (perPage: number, items?: string[]) => {
  const given = (items || [])
    .map(Number)
    .filter((one) => Number.isFinite(one) && one > 0);
  const choices = given.length ? given : PER_PAGE_CHOICES;

  return Array.from(new Set([...choices, perPage])).sort((a, b) => a - b);
};

/**
 * V-19: the shared Pages under a list. Callers keep their own refresh, which
 * gets { page, perPage } as before.
 */
export const Pagination = (props: IPagination) => {
  const { perPage = 10, total = 0, page = 1 } = props.meta || {};
  const { refresh = () => {}, perPageItems, noun = 'results', nounOne } = props;

  return (
    <Pages
      className="pagination"
      page={page}
      perPage={perPage}
      total={total}
      noun={noun}
      nounOne={nounOne}
      perPageChoices={perPageChoices(perPage, perPageItems)}
      onPage={(next) => refresh({ page: next, perPage })}
      onPerPage={(next) => {
        const numberOfPages = Math.max(1, Math.ceil(total / next));
        refresh({ page: Math.min(page, numberOfPages), perPage: String(next) });
      }}
    />
  );
};
