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

it('refuses another kind of file by name', () => {
  render(<Box />);
  drop('offer.exe');
  expect(screen.getByRole('alert').textContent).toMatch(/offer\.exe cannot/);
  expect(screen.queryByRole('status')).toBeNull();

  drop('offer.pdf');
  expect(screen.getByRole('alert').textContent).toBe('');
});
