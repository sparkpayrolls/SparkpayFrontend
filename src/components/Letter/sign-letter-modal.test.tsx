import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { $api } from 'src/api';
import { HttpError } from 'src/api/repo/http.error';
import { eventLabel } from './letter.helpers';
import { SignLetterForm } from './sign-letter-modal.component';

const CONSENT = 'I agree to sign this electronically.';

beforeEach(() => {
  jest.spyOn($api.letter, 'sendSigningCode').mockResolvedValue({
    sentTo: 'n***@example.test',
    expiresAt: '2027-04-01T10:00:00.000Z',
    consent: CONSENT,
  });
});
afterEach(() => jest.restoreAllMocks());

const start = async (onDone = jest.fn()) => {
  render(<SignLetterForm letter={{ id: 'letter' }} onDone={onDone} />);
  fireEvent.click(screen.getByText('Email me a code'));
  await screen.findByText(/n\*\*\*@example\.test/);

  return onDone;
};
const fill = () => {
  fireEvent.change(screen.getByLabelText('Code from the email'), {
    target: { value: '012345' },
  });
  fireEvent.change(screen.getByLabelText('Your full name'), {
    target: { value: ' Ngozi Ade ' },
  });
  fireEvent.click(screen.getByLabelText(CONSENT));
};

it('signs with a name, consent and the code', async () => {
  const signed = { id: 'letter', status: 'sent' };
  const sign = jest
    .spyOn($api.letter, 'sign')
    .mockResolvedValue(signed as never);
  const onDone = await start();
  fill();
  fireEvent.click(screen.getByText('Sign letter'));

  await waitFor(() => expect(onDone).toHaveBeenCalledWith(signed));
  expect(sign).toHaveBeenCalledWith('letter', {
    name: 'Ngozi Ade',
    consent: true,
    code: '012345',
  });
});

it('sends nothing until the form is complete', async () => {
  const sign = jest.spyOn($api.letter, 'sign');
  await start();
  fireEvent.click(screen.getByText('Sign letter'));

  expect(screen.getByText('Type the 6 digits from the email.')).toBeTruthy();
  expect(screen.getByText('Type your full name.')).toBeTruthy();
  expect(screen.getByText('Tick the box to sign.')).toBeTruthy();
  fill();
  expect(screen.queryByText('Tick the box to sign.')).toBeNull();
  expect(sign).not.toHaveBeenCalled();
});

it('explains a wrong code and keeps what was typed', async () => {
  jest.spyOn($api.letter, 'sign').mockRejectedValue(
    HttpError.parse({
      isAxiosError: true,
      response: {
        status: 400,
        data: { message: 'that code is not right, check it and try again' },
      },
    }),
  );
  const onDone = await start();
  fill();
  fireEvent.click(screen.getByText('Sign letter'));

  expect(await screen.findByText('Letter not signed')).toBeTruthy();
  expect(
    screen.getByText('That code is not right. Check the email and try again.'),
  ).toBeTruthy();
  expect(screen.getByDisplayValue('012345')).toBeTruthy();
  expect(onDone).not.toHaveBeenCalled();
});

it('names who signed and who it went to', () => {
  const at = '2027-04-01T10:00:00.000Z';
  const event = { version: 1, at };
  expect(
    eventLabel({ ...event, type: 'sent', by: 'company', party: 'employee' }),
  ).toBe('Sent to the employee to sign');
  // from before M06-04
  expect(
    eventLabel({ ...event, type: 'sent', by: 'company', party: null }),
  ).toBe('Sent for signing');
  expect(
    eventLabel({ ...event, type: 'signed', by: 'employee', party: 'employee' }),
  ).toBe('Signed by the employee');
});
