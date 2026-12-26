import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { FileField } from './file-field.component';

const Box = () => {
  const [file, setFile] = useState<File | null>(null);
  return (
    <FileField
      id="file"
      label="Letter"
      accept=".pdf"
      hint="a PDF, up to 10 MB"
      file={file}
      status="not sent yet"
      onChange={setFile}
    />
  );
};
const drop = (name: string) =>
  fireEvent.drop(screen.getByLabelText('Letter').parentElement!, {
    dataTransfer: { files: [new File(['x'], name)] },
  });

it('takes a dropped file, says what is happening to it, and removes it', () => {
  render(<Box />);
  drop('Offer.PDF');
  expect(screen.getByRole('status').textContent).toBe('1 KB, not sent yet');

  fireEvent.click(screen.getByRole('button', { name: 'Remove Offer.PDF' }));
  expect(screen.getByLabelText('Letter')).toBeTruthy();
});

it('keeps the wrong kind of file in sight, and says so', () => {
  render(<Box />);
  drop('offer.exe');
  expect(screen.getByText('offer.exe')).toBeTruthy();
  expect(screen.getByRole('alert').textContent).toBe(
    'This file cannot be used. Choose a PDF, up to 10 MB.',
  );
  expect(screen.getByRole('status').textContent).toBe('1 KB');

  fireEvent.click(screen.getByRole('button', { name: 'Remove offer.exe' }));
  drop('offer.pdf');
  expect(screen.getByRole('alert').textContent).toBe('');
});
