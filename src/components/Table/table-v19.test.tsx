import { fireEvent, render, screen } from '@testing-library/react';
import { PaginationMeta } from 'src/api/types';
import { pick } from '../../../test/dropdown';
import { KebabMenu } from '../KebabMenu/KebabMenu.component';
import { Pagination, perPageChoices } from '../Pagination/pagination.component';
import { Table } from './Table.component';

const mockPush = jest.fn();
jest.mock('next/router', () => ({ useRouter: () => ({ push: mockPush }) }));

const meta = (total: number, page = 1, perPage = 10): PaginationMeta => ({
  total,
  page,
  perPage,
  pageCount: Math.ceil(total / perPage),
  pagingCounter: 1,
  hasPrevPage: page > 1,
  hasNextPage: page * perPage < total,
  previousPage: page > 1 ? page - 1 : null,
  nextPage: page * perPage < total ? page + 1 : null,
});

const table = (props: Partial<Parameters<typeof Table>[0]> = {}) =>
  render(
    <Table
      headerRow={['Name']}
      isNotSelectable
      pageNoun="employees"
      {...props}
    >
      {() => (
        <tbody>
          <tr>
            <td>Ada</td>
          </tr>
        </tbody>
      )}
    </Table>,
  );

describe('pages under a table (V-19)', () => {
  it('says which rows show, and pages with Prev and Next', () => {
    const refresh = jest.fn();
    table({ paginationMeta: meta(124), refresh });

    expect(screen.getByText(/Showing/).textContent).toBe(
      'Showing 1 to 10 of 124 employees',
    );
    expect(screen.getByRole('button', { name: 'Prev' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    expect(refresh).toHaveBeenLastCalledWith(2, 10, '', undefined);
  });

  it('still shows one page, with Prev and Next off', () => {
    table({ paginationMeta: meta(6) });

    expect(screen.getByText(/Showing/).textContent).toBe(
      'Showing 1 to 6 of 6 employees',
    );
    expect(screen.getByRole('button', { name: 'Prev' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('offers 10, 25, 50 and 100 a page, and keeps the size in use', async () => {
    expect(perPageChoices(10)).toEqual([10, 25, 50, 100]);
    expect(perPageChoices(20, ['20', '50', '100', 'all'])).toEqual([
      20, 50, 100,
    ]);
    const refresh = jest.fn();
    render(
      <Pagination meta={meta(124, 13)} refresh={refresh} noun="requests" />,
    );
    await pick('Rows a page', '50 a page');

    expect(refresh).toHaveBeenLastCalledWith({ page: 3, perPage: '50' });
  });
});

describe('table states (V-19)', () => {
  it('shows grey rows while it loads', () => {
    const { container } = table({ isEmpty: true, isLoading: true });

    expect(container.querySelectorAll('.sp-skeleton-row')).toHaveLength(5);
    expect(screen.getByText('Getting data')).toBeInTheDocument();
  });

  it('says nothing is here yet', () => {
    table({ isEmpty: true, emptyStateText: 'No employee yet' });

    expect(screen.getByText('No employee yet')).toBeInTheDocument();
  });

  it('offers Try again when the list did not load, never the raw error', () => {
    const onRetry = jest.fn();
    table({ isEmpty: true, loadFailed: true, onRetry });

    expect(screen.getByRole('alert')).toHaveTextContent(
      'This list did not load',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onRetry).toHaveBeenCalled();
  });

  it('offers to clear a search that finds nobody, from page 1', () => {
    const refresh = jest.fn();
    table({ isEmpty: true, refresh });
    const [box] = screen.getAllByPlaceholderText('Search by name');
    fireEvent.change(box, { target: { value: 'zzz' } });
    fireEvent.click(screen.getByRole('button', { name: 'Clear the filters' }));

    expect(refresh).toHaveBeenLastCalledWith(1, undefined, '');
    expect(box).toHaveValue('');
  });
});

describe('three-dot menu (V-19)', () => {
  it('puts Delete last and in red, and does what each item did', () => {
    const remove = jest.fn();
    render(
      <KebabMenu
        items={[
          { value: 'Delete', action: remove },
          { value: 'Edit', href: '/employees/1' },
        ]}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    const items = screen.getAllByRole('menuitem');

    expect(items.map((one) => one.textContent)).toEqual(['Edit', 'Delete']);
    expect(items[1]).toHaveClass('is-danger');
    fireEvent.click(items[0]);
    expect(mockPush).toHaveBeenCalledWith('/employees/1');
    fireEvent.click(screen.getByRole('button', { name: 'More actions' }));
    fireEvent.click(screen.getByRole('menuitem', { name: 'Delete' }));
    expect(remove).toHaveBeenCalled();
  });
});
