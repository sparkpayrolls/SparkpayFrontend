import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { $api } from 'src/api';
import { LetterProof } from './letter-proof.component';

afterEach(() => jest.restoreAllMocks());

const choose = (name = 'letter.pdf') =>
  fireEvent.change(screen.getByLabelText('Check a copy of the letter'), {
    target: { files: [new File(['%PDF-1'], name, { type: 'application/pdf' })] },
  });

it('says whether a copy is the one that was signed', async () => {
  const check = jest
    .spyOn($api.letter, 'checkCopy')
    .mockResolvedValueOnce({ matches: true, sha256: 'a' })
    .mockResolvedValueOnce({ matches: false, sha256: 'b' });
  render(<LetterProof letterId="letter" />);
  choose();
  fireEvent.click(screen.getByText('Check copy'));
  expect(await screen.findByText(/This is the letter/)).toBeTruthy();
  expect(check.mock.calls[0][0]).toBe('letter');
  expect(check.mock.calls[0][1]).toMatch(/^data:application\/pdf;base64,/);

  // another file starts again, so an old answer never sits beside it
  fireEvent.click(screen.getByText('Remove'));
  expect(screen.queryByText(/This is the letter/)).toBeNull();
  choose('changed.pdf');
  fireEvent.click(screen.getByText('Check copy'));
  expect(await screen.findByText(/This is not the letter/)).toBeTruthy();
});

it('opens the certificate in a new tab', async () => {
  const tab = { opener: {}, location: { href: '' }, close: jest.fn() };
  jest.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
  jest
    .spyOn($api.letter, 'getCertificate')
    .mockResolvedValue(new Blob(['%PDF-1']));
  URL.createObjectURL = jest.fn(() => 'blob:certificate');
  render(<LetterProof letterId="letter" />);
  fireEvent.click(screen.getByText('Open certificate'));

  await waitFor(() => expect(tab.location.href).toBe('blob:certificate'));
});
