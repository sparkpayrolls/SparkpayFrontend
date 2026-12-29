import { act, fireEvent, screen, waitFor } from '@testing-library/react';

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
  // what the choice loads lands inside act
  await act(async () => {});
};

/** The words the dropdown shows now, without its label. */
export const chosen = (label: string) => {
  const box = dropdown(label);

  return box.querySelector('span')?.textContent;
};

/**
 * Lets answers that are still on their way land inside act, so a test that
 * ends straight after a click does not warn about an update outside act.
 */
export const settle = () => act(async () => {});

const isDropdown = (element: HTMLElement) =>
  element.tagName === 'BUTTON' &&
  element.getAttribute('aria-haspopup') === 'listbox';

/** A field by its label: a shared Dropdown first, then any other field. */
const fieldFor = (field: HTMLElement | string | RegExp) => {
  if (field instanceof HTMLElement) return field;
  const found = screen.queryAllByRole('button').find((button) => {
    const labelId = button.getAttribute('aria-labelledby')?.split(' ')[0];
    const words = labelId && document.getElementById(labelId)?.textContent;

    return (
      isDropdown(button) &&
      !!words &&
      (typeof field === 'string' ? words === field : field.test(words))
    );
  });

  return found || screen.getByLabelText(field);
};

/**
 * Sets a field by its value: picks the option with that value in a shared
 * Dropdown, or types it into any other field. Takes the field or its label.
 */
export const setField = (
  field: HTMLElement | string | RegExp,
  value: string | number,
) => {
  const element = fieldFor(field);
  if (!isDropdown(element)) {
    fireEvent.change(element, { target: { value } });

    return;
  }
  if (element.getAttribute('aria-expanded') !== 'true') fireEvent.click(element);
  const menu = element.closest('.sp-dropdown');
  const option = Array.from(
    menu?.querySelectorAll<HTMLElement>('[role="option"]') ?? [],
  ).find((one) => one.dataset.value === String(value));
  if (!option) throw new Error(`No option with the value ${value}`);
  fireEvent.click(option);
};

/** Opens a shared Dropdown, so its options can be read. */
export const openDropdown = (field: HTMLElement | string | RegExp) => {
  const element = fieldFor(field);
  if (element.getAttribute('aria-expanded') !== 'true') fireEvent.click(element);

  return element;
};
