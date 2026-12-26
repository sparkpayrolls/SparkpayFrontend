import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { $api } from 'src/api';
import { AskDocumentForm } from './ask-document-modal.component';
import {
  AskFormValues,
  checkAskForm,
  fullDay,
  MAX_PEOPLE,
} from './upload-request.helpers';

const ada = { id: 'ada', name: 'Ada Obi' };
const values: AskFormValues = {
  title: 'Guarantor form',
  note: '',
  people: [ada],
  dueDate: '2026-12-26',
};
const check = (change: Partial<AskFormValues>) =>
  checkAskForm({ ...values, ...change }, '2026-12-26');

describe('checkAskForm', () => {
  it('accepts a complete form that is due today', () => {
    expect(check({})).toEqual({});
  });

  it.each([
    ['title', { title: '  ' }],
    ['people', { people: [] }],
    ['people', { people: Array(MAX_PEOPLE + 1).fill(ada) }],
    ['dueDate', { dueDate: '' }],
    ['dueDate', { dueDate: '2026-12-25' }],
  ])('asks for a better %s', (field, change) => {
    expect(Object.keys(check(change))).toEqual([field]);
  });
});

it('writes dates in full', () => {
  expect(fullDay('2026-12-28')).toBe('December 28, 2026');
  expect(fullDay(null)).toBe('');
});

describe('AskDocumentForm', () => {
  afterEach(() => jest.restoreAllMocks());

  it('sends nothing until the form is complete, then one request', async () => {
    jest.spyOn($api.employee, 'getEmployees').mockResolvedValue({
      data: [{ id: 'ada', firstname: 'Ada', lastname: 'Obi' }],
    } as never);
    const create = jest
      .spyOn($api.uploadRequest, 'create')
      .mockResolvedValue(1);
    const onDone = jest.fn();
    render(<AskDocumentForm onDone={onDone} />);

    fireEvent.click(screen.getByText('Send request'));
    expect(screen.getByText('Choose at least one employee.')).toBeTruthy();
    expect(create).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText('Which document do you need?'), {
      target: { value: ' Guarantor form ' },
    });
    fireEvent.change(screen.getByLabelText('Upload by'), {
      target: { value: '2099-01-31' },
    });
    expect(screen.queryByText('Choose a due date.')).toBeNull();
    const search = screen.getByRole('combobox', {
      name: 'Who should upload it',
    });
    fireEvent.mouseDown(search);
    fireEvent.change(search, { target: { value: 'ada' } });
    fireEvent.click(await screen.findByText('Ada Obi'));
    fireEvent.click(screen.getByText('Send request'));

    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(create).toHaveBeenCalledTimes(1);
    expect(create).toHaveBeenCalledWith({
      employeeIds: ['ada'],
      title: 'Guarantor form',
      note: undefined,
      dueDate: '2099-01-31',
    });
  });
});
