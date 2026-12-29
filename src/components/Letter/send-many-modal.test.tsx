import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { openDropdown, setField } from '../../../test/dropdown';
import { $api } from 'src/api';
import { LetterCounts } from 'src/api/types';
import { allActiveIds, signedLabel } from './letter-batch.helpers';
import { SendManyForm } from './send-many-modal.component';

const employeePages = (sizes: number[]) =>
  jest
    .spyOn($api.employee, 'getEmployees')
    .mockImplementation(async ({ page }) => ({
      message: '',
      data: Array.from({ length: sizes[page - 1] }, (_, i) => ({
        id: `${page}-${i}`,
      })) as never,
      meta: { hasNextPage: page < sizes.length } as never,
    }));

beforeEach(() => {
  jest.spyOn($api.letter, 'getForLetters').mockResolvedValue([
    { id: 'review', name: 'Pay review' },
  ] as never);
  jest
    .spyOn($api.letter, 'getSignatories')
    .mockResolvedValue([{ id: 'ngozi', firstname: 'Ngozi', lastname: 'Ade' }]);
});
afterEach(() => jest.restoreAllMocks());

const fill = async () => {
  openDropdown('Template');
  await screen.findByRole('option', { name: 'Pay review' });
  openDropdown('Who signs for the company?');
  await screen.findByRole('option', { name: 'Ngozi Ade' });
  setField('Template', 'review');
  setField('Who signs for the company?', 'ngozi');
  fireEvent.click(screen.getByLabelText('Every active employee'));
};

it('finds every active employee, however many pages there are', async () => {
  const get = employeePages([100, 100, 3]);
  expect(await allActiveIds()).toHaveLength(203);
  expect(get).toHaveBeenCalledTimes(3);
});

it('counts only people who were asked to sign', () => {
  const byStatus = { draft: 2, cancelled: 1, signed: 3, sent: 4 };
  expect(signedLabel({ total: 10, byStatus } as LetterCounts)).toBe(
    '3 of 7 signed',
  );
});

it('sends nothing until the form is complete', async () => {
  const send = jest.spyOn($api.letter, 'sendMany');
  render(<SendManyForm onDone={jest.fn()} />);
  openDropdown('Template');
  await screen.findByRole('option', { name: 'Pay review' });
  fireEvent.click(screen.getByText('Send'));

  expect(screen.getByText('Choose a template.')).toBeTruthy();
  expect(screen.getByText('Choose at least one employee.')).toBeTruthy();
  expect(screen.getByText('Choose who signs.')).toBeTruthy();
  expect(send).not.toHaveBeenCalled();

  // each message goes once its field is right
  employeePages([2]);
  await fill();
  await screen.findByText('Send 2 letters');
  expect(screen.queryByText(/^Choose .*\.$/)).toBeNull();
});

it('says how many it will send, and tries again with the same key', async () => {
  employeePages([45]);
  const batch = { id: 'batch' };
  const send = jest
    .spyOn($api.letter, 'sendMany')
    .mockRejectedValueOnce(new Error('no answer'))
    .mockResolvedValueOnce(batch as never);
  const onDone = jest.fn();
  render(<SendManyForm onDone={onDone} />);
  await fill();

  fireEvent.click(await screen.findByText('Send 45 letters'));
  expect(await screen.findByText('Letters not sent')).toBeTruthy();
  fireEvent.click(screen.getByText('Send 45 letters'));
  await waitFor(() => expect(onDone).toHaveBeenCalledWith(batch));

  const [[first], [second]] = send.mock.calls;
  expect(first.employeeIds).toHaveLength(45);
  expect(first.key).toMatch(/^[\w-]{8,64}$/);
  expect(second.key).toBe(first.key);
});

it('takes at most 200 people', async () => {
  employeePages([100, 101]);
  const send = jest.spyOn($api.letter, 'sendMany');
  render(<SendManyForm onDone={jest.fn()} />);
  await fill();
  fireEvent.click(await screen.findByText('Send 201 letters'));

  expect(
    screen.getByText('Choose up to 200 employees at a time.'),
  ).toBeTruthy();
  expect(send).not.toHaveBeenCalled();
});
