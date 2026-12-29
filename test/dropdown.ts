import { fireEvent, screen, waitFor } from '@testing-library/react';

/** The shared Dropdown's box, found by its label's exact words. */
export const dropdown = (label: string) => {
  const found = screen.getAllByRole('button').find((button) => {
    const labelId = button.getAttribute('aria-labelledby')?.split(' ')[0];

    return (
      !!labelId &&
      button.getAttribute('aria-haspopup') === 'listbox' &&
      document.getElementById(labelId)?.textContent === label
    );
  });
  if (!found) throw new Error(`No dropdown called ${label}`);

  return found;
};

/** Waits for the dropdown, opens it and picks one option. */
export const pick = async (label: string, option: string | RegExp) => {
  const box = await waitFor(() => dropdown(label));
  fireEvent.click(box);
  fireEvent.click(await screen.findByRole('option', { name: option }));
};

/** The words the dropdown shows now, without its label. */
export const chosen = (label: string) => {
  const box = dropdown(label);

  return box.querySelector('span')?.textContent;
};
