import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { Dropdown, DropdownOption } from './dropdown.component';
import { Pages, pageNumbers } from './pages.component';
import { RowMenu } from './row-menu.component';
import { Switch } from './switch.component';
import { IconButton } from './icon-button.component';

const few: DropdownOption[] = [
  { value: 'waiting', label: 'Waiting' },
  { value: 'approved', label: 'Approved' },
  { value: 'away', label: 'Away now' },
];
const many: DropdownOption[] = [
  'Finance',
  'Sales',
  'People',
  'Legal',
  'Tech',
  'Support',
  'Design',
  'Marketing',
  'Operations',
].map((name) => ({ value: name.toLowerCase(), label: name }));

const Picker = ({
  options,
  start = '',
  onPick = () => undefined,
}: {
  options: DropdownOption[];
  start?: string;
  onPick?: (_value: string) => void;
}) => {
  const [value, setValue] = useState(start);

  return (
    <>
      <Dropdown
        label="Status"
        value={value}
        options={options}
        onChange={(next) => {
          setValue(next);
          onPick(next);
        }}
      />
      <p>Outside</p>
    </>
  );
};

const box = () => screen.getByRole('button', { name: /Status/ });

describe('Dropdown', () => {
  it('names the box with its label and shows the choice', () => {
    render(<Picker options={few} start="approved" />);

    expect(box()).toHaveAccessibleName('Status Approved');
    expect(box()).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('picks with the mouse and closes after the choice', () => {
    const onPick = jest.fn();
    render(<Picker options={few} onPick={onPick} />);

    fireEvent.click(box());
    expect(screen.getAllByRole('option')).toHaveLength(3);
    fireEvent.click(screen.getByRole('option', { name: 'Away now' }));

    expect(onPick).toHaveBeenCalledWith('away');
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(box()).toHaveAccessibleName('Status Away now');
  });

  it('works with the keyboard', () => {
    const onPick = jest.fn();
    render(<Picker options={few} start="waiting" onPick={onPick} />);

    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    const list = screen.getByRole('listbox');
    expect(list).toHaveFocus();
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    fireEvent.keyDown(list, { key: 'ArrowDown' });
    fireEvent.keyDown(list, { key: 'ArrowUp' });
    fireEvent.keyDown(list, { key: 'Enter' });

    expect(onPick).toHaveBeenCalledWith('approved');
    expect(box()).toHaveFocus();
  });

  it('closes on Escape and on a click outside without choosing', () => {
    const onPick = jest.fn();
    render(<Picker options={few} onPick={onPick} />);

    fireEvent.click(box());
    fireEvent.keyDown(screen.getByRole('listbox'), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();

    fireEvent.click(box());
    fireEvent.mouseDown(screen.getByText('Outside'));
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(onPick).not.toHaveBeenCalled();
  });

  it('has no search for 7 or fewer and a search box for more', () => {
    const { unmount } = render(<Picker options={few} />);
    fireEvent.click(box());
    expect(screen.queryByRole('textbox')).toBeNull();
    unmount();

    render(<Picker options={many} />);
    fireEvent.click(box());
    const search = screen.getByRole('textbox', { name: 'Search status' });
    expect(search).toHaveFocus();

    fireEvent.change(search, { target: { value: 'sa' } });
    expect(screen.getAllByRole('option').map((one) => one.textContent)).toEqual([
      'Sales',
    ]);
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(box()).toHaveAccessibleName('Status Sales');
  });

  it('says so when the search finds nothing', () => {
    render(<Picker options={many} />);
    fireEvent.click(box());
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'zzz' } });

    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByText('Nothing matches. Try another word.')).toBeTruthy();
  });

  it('cannot open when off and shows what to fix', () => {
    const { rerender } = render(
      <Dropdown label="Type" value="" options={few} onChange={jest.fn()} disabled />,
    );
    expect(screen.getByRole('button', { name: /Type/ })).toBeDisabled();

    rerender(
      <Dropdown
        label="Type"
        value=""
        options={few}
        onChange={jest.fn()}
        error="Choose a type."
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Choose a type.');
    expect(screen.getByRole('button', { name: /Type/ })).toHaveAccessibleDescription(
      'Choose a type.',
    );
  });
});

describe('Pages', () => {
  it('shows the first, the last and the pages around this one', () => {
    expect(pageNumbers(1, 3)).toEqual([1, 2, 3]);
    // as drawn in 04-balances and 04a-balances-last-page
    expect(pageNumbers(1, 13)).toEqual([1, 2, 3, 'gap', 13]);
    expect(pageNumbers(13, 13)).toEqual([1, 2, 'gap', 12, 13]);
    expect(pageNumbers(6, 13)).toEqual([1, 2, 'gap', 5, 6, 7, 'gap', 13]);
    expect(pageNumbers(4, 13)).toEqual([1, 2, 3, 4, 5, 'gap', 13]);
  });

  it('says which rows show and moves between pages', () => {
    const onPage = jest.fn();
    render(
      <Pages page={1} perPage={10} total={124} noun="employees" onPage={onPage} />,
    );

    expect(screen.getByText(/Showing/)).toHaveTextContent(
      'Showing 1 to 10 of 124 employees',
    );
    expect(screen.getByRole('button', { name: 'Prev' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Page 1' })).toHaveAttribute(
      'aria-current',
      'page',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Next' }));
    fireEvent.click(screen.getByRole('button', { name: 'Page 13' }));
    expect(onPage.mock.calls).toEqual([[2], [13]]);
  });

  it('still shows one page with Prev and Next off', () => {
    render(<Pages page={1} perPage={10} total={4} noun="requests" onPage={jest.fn()} />);

    expect(screen.getByText(/Showing/)).toHaveTextContent('Showing 1 to 4 of 4 requests');
    expect(screen.getByRole('button', { name: 'Prev' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
  });

  it('shows the last page and changes the rows a page', () => {
    const onPerPage = jest.fn();
    render(
      <Pages
        page={13}
        perPage={10}
        total={124}
        noun="employees"
        onPage={jest.fn()}
        onPerPage={onPerPage}
      />,
    );

    expect(screen.getByText(/Showing/)).toHaveTextContent(
      'Showing 121 to 124 of 124 employees',
    );
    expect(screen.getByRole('button', { name: 'Next' })).toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: /Rows a page/ }));
    fireEvent.click(screen.getByRole('option', { name: '50 a page' }));
    expect(onPerPage).toHaveBeenCalledWith(50);
  });

  it('shows nothing when there are no rows', () => {
    const { container } = render(
      <Pages page={1} perPage={10} total={0} noun="requests" onPage={jest.fn()} />,
    );

    expect(container.innerHTML).toBe('');
  });
});

describe('RowMenu', () => {
  it('puts delete last and red, and runs the choice', () => {
    const onDelete = jest.fn();
    const onEdit = jest.fn();
    render(
      <RowMenu
        label="More for Annual leave"
        items={[
          { key: 'delete', label: 'Delete', icon: 'trash', danger: true, onSelect: onDelete },
          { key: 'edit', label: 'Edit', icon: 'pencil', onSelect: onEdit },
        ]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'More for Annual leave' }));
    const items = screen.getAllByRole('menuitem');
    expect(items.map((one) => one.textContent)).toEqual(['Edit', 'Delete']);
    expect(items[1]).toHaveClass('is-danger');
    expect(items[0]).toHaveFocus();

    fireEvent.keyDown(screen.getByRole('menu'), { key: 'ArrowDown' });
    expect(items[1]).toHaveFocus();
    fireEvent.click(items[1]);
    expect(onDelete).toHaveBeenCalled();
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('closes on Escape', () => {
    render(
      <RowMenu label="More" items={[{ key: 'a', label: 'Edit', onSelect: jest.fn() }]} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'More' }));
    fireEvent.keyDown(screen.getByRole('menu'), { key: 'Escape' });

    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByRole('button', { name: 'More' })).toHaveFocus();
  });
});

describe('Switch and IconButton', () => {
  it('turns on and off', () => {
    const onChange = jest.fn();
    render(<Switch label="Needs approval" checked={false} onChange={onChange} />);
    fireEvent.click(screen.getByRole('switch', { name: 'Needs approval' }));

    expect(onChange).toHaveBeenCalledWith(true);
  });

  it('has a name for screen readers and a tip', () => {
    render(<IconButton icon="upload" label="Upload leave" />);

    expect(screen.getByRole('button', { name: 'Upload leave' })).toBeTruthy();
    expect(screen.getByText('Upload leave')).toHaveClass('sp-icon-button__tip');
  });
});
