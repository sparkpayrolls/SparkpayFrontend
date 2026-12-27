import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { ReferenceLetter } from 'src/api/types';
import { confirmation } from '../Modals/ConfirmationModal.component';
import { ReferenceLetterCard } from './reference-letter-card.component';

jest.mock('../Modals/ConfirmationModal.component', () => ({
  confirmation: jest.fn(),
}));

const blocks = [{ type: 'paragraph' as const, text: 'Efe worked here.' }];
const none: ReferenceLetter = {
  state: 'none',
  blocks: [],
  content: null,
  stepsLeft: 2,
  releasedAt: null,
  templates: [{ id: null, name: 'Reference letter', blocks }],
  fields: [],
};
const written = (
  state: ReferenceLetter['state'],
  missing: { field: string; label: string }[] = [],
): ReferenceLetter => ({
  ...none,
  state,
  blocks,
  content: {
    blocks: [
      {
        type: 'paragraph',
        lines: [[{ text: 'Efe worked here.', bold: false, missing: false }]],
      },
    ],
    missing,
    unknownFields: [],
  },
});
const show = (letter: ReferenceLetter, canWrite = true) => {
  jest.spyOn($api.exit, 'getReference').mockResolvedValue(letter);
  return render(
    <ReferenceLetterCard exitId="exit-1" stepsDone={0} canWrite={canWrite} />,
  );
};

beforeEach(() => (confirmation as jest.Mock).mockResolvedValue(true));
afterEach(() => jest.restoreAllMocks());

it('saves a draft first, then goes out only when approved', async () => {
  const save = jest
    .spyOn($api.exit, 'saveReference')
    .mockResolvedValueOnce(written('draft'))
    .mockResolvedValueOnce(written('waiting'));
  show(none);
  fireEvent.click(await screen.findByText('Write letter'));
  expect(screen.getByText(/The reason they left is not in/)).toBeTruthy();
  fireEvent.click(screen.getByText('Save draft'));
  fireEvent.click(await screen.findByText('Approve'));

  expect(
    await screen.findByText(
      'Approved. They get it when the last 2 steps are done.',
    ),
  ).toBeTruthy();
  expect(save.mock.calls).toEqual([
    ['exit-1', blocks, false],
    ['exit-1', blocks, true],
  ]);
});

it('cannot be approved while something is missing', async () => {
  show(written('draft', [{ field: 'job_title', label: 'Job title' }]));
  expect(await screen.findByText(/Missing from their record/)).toBeTruthy();
  expect(screen.getByText('Approve').closest('button')?.disabled).toBe(true);
});

it('keeps unsaved wording when a step is confirmed', async () => {
  const { rerender } = show(none);
  fireEvent.click(await screen.findByText('Write letter'));
  rerender(<ReferenceLetterCard exitId="exit-1" stepsDone={1} canWrite />);
  await waitFor(() => expect($api.exit.getReference).toHaveBeenCalledTimes(2));
  expect(screen.getByText('Save draft')).toBeTruthy();
});

it('takes a released letter back', async () => {
  const withdraw = jest
    .spyOn($api.exit, 'withdrawReference')
    .mockResolvedValue();
  show({
    ...none,
    state: 'released',
    stepsLeft: 0,
    releasedAt: '2026-07-31T10:00:00.000Z',
  });
  fireEvent.click(await screen.findByText('Take back'));
  await waitFor(() => expect(withdraw).toHaveBeenCalledWith('exit-1'));
  expect(screen.queryByText('Edit')).toBeNull();
});

it('offers nothing to change without write access', async () => {
  show(none, false);
  expect(await screen.findByText('Not written')).toBeTruthy();
  expect(screen.queryByText('Write letter')).toBeNull();
});

it('is not there while it is switched off', async () => {
  const get = jest.spyOn($api.exit, 'getReference').mockRejectedValue(
    HttpError.parse({
      isAxiosError: true,
      response: { status: 404, data: { message: 'exit not found' } },
    }),
  );
  const { container } = render(
    <ReferenceLetterCard exitId="exit-1" stepsDone={0} canWrite />,
  );
  await waitFor(() => expect(get).toHaveBeenCalled());
  await waitFor(() => expect(container.innerHTML).toBe(''));
});
