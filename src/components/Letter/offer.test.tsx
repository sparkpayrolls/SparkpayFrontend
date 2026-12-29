import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { openDropdown, setField } from '../../../test/dropdown';
import { $api } from 'src/api';
import { LetterDetails } from 'src/api/types';
import * as confirm from '../Modals/ConfirmationModal.component';
import { LetterProgress } from './letter-progress.component';
import { eventLabel, recipientName } from './letter.helpers';
import { OfferForm } from './offer-modal.component';

beforeEach(() => {
  jest.spyOn($api.letter, 'getTemplates').mockResolvedValue({
    data: [{ id: 'offer', name: 'Offer' }],
  } as never);
});
afterEach(() => jest.restoreAllMocks());

const type = (label: string, value: string) =>
  setField(label, value);

const offer = {
  firstname: 'Tobi',
  lastname: 'Ade',
  email: 'tobi@example.test',
  salary: 450000,
  canHire: true,
  hired: false,
};
const signed = {
  id: 'letter',
  status: 'signed',
  employee: null,
  candidate: { firstname: 'Tobi', lastname: 'Ade' },
  signers: [],
  actions: [],
  offer,
} as unknown as LetterDetails;

it('starts an offer with only what was filled in', async () => {
  const start = jest
    .spyOn($api.letter, 'startOffer')
    .mockResolvedValue({ id: 'new' } as never);
  const onDone = jest.fn();
  render(<OfferForm onDone={onDone} />);
  openDropdown('Template');
  await screen.findByRole('option', { name: 'Offer' });
  fireEvent.click(screen.getByText('Continue'));
  expect(screen.getByText('Enter a first name.')).toBeTruthy();
  expect(screen.getByText('Choose a template.')).toBeTruthy();
  expect(start).not.toHaveBeenCalled();

  type('First name', ' Tobi ');
  type('Last name', 'Ade');
  type('Email', 'tobi@example.test');
  type('Monthly salary', '450,000.50');
  type('Template', 'offer');
  fireEvent.click(screen.getByText('Continue'));
  await waitFor(() => expect(onDone).toHaveBeenCalledWith({ id: 'new' }));
  expect(start).toHaveBeenCalledWith({
    templateId: 'offer',
    candidate: {
      firstname: 'Tobi',
      lastname: 'Ade',
      email: 'tobi@example.test',
      salary: 450000.5,
    },
  });
});

it('changes the details of a draft without asking for a template', async () => {
  const save = jest
    .spyOn($api.letter, 'saveCandidate')
    .mockResolvedValue({ id: 'letter' } as never);
  const onDone = jest.fn();
  render(<OfferForm letter={{ id: 'letter', offer }} onDone={onDone} />);
  expect(screen.queryByLabelText('Template')).toBeNull();
  type('Job title (optional)', 'Sales lead');
  fireEvent.click(screen.getByText('Save'));
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(save.mock.calls[0][1]).toMatchObject({
    jobTitle: 'Sales lead',
    salary: 450000,
  });
});

it('adds the employee only after HR confirms', async () => {
  const hire = jest
    .spyOn($api.letter, 'hire')
    .mockResolvedValue({ ...signed, id: 'hired' });
  const ask = jest.spyOn(confirm, 'confirmation').mockResolvedValue(false);
  const onChange = jest.fn();
  render(<LetterProgress letter={signed} canWrite onChange={onChange} />);
  fireEvent.click(screen.getByText('Add as employee'));
  await waitFor(() => expect(ask).toHaveBeenCalledTimes(1));
  expect(hire).not.toHaveBeenCalled();

  ask.mockResolvedValue(true);
  fireEvent.click(screen.getByText('Add as employee'));
  await waitFor(() => expect(onChange).toHaveBeenCalled());
  expect(hire).toHaveBeenCalledWith('letter');
});

it('offers it only to someone who can add employees', () => {
  render(
    <LetterProgress letter={signed} canWrite={false} onChange={jest.fn()} />,
  );
  expect(screen.queryByText('Add as employee')).toBeNull();
});

it('calls them a candidate', () => {
  expect(recipientName(signed)).toBe('Tobi Ade');
  const event = {
    version: 1,
    at: '2027-04-01T10:00:00.000Z',
    type: 'signed' as const,
    by: 'employee' as const,
    party: 'employee' as const,
  };
  expect(eventLabel(event, 'candidate')).toBe('Signed by the candidate');
});
