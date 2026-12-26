import { HrDocument, HrDocumentPerson } from 'src/api/types';
import {
  checkShareForm,
  completionLabel,
  MAX_FILE_BYTES,
  openInNewTab,
  personStatus,
  ShareFormValues,
} from './hr-document.helpers';

const pdf = new File(['%PDF'], 'conduct.pdf', { type: 'application/pdf' });
const values: ShareFormValues = {
  kind: 'policy',
  title: 'Code of Conduct',
  employeeId: '',
  mustAcknowledge: true,
  dueDate: '',
  file: pdf,
};
const check = (change: Partial<ShareFormValues>) =>
  checkShareForm({ ...values, ...change }, '2026-12-26');

describe('checkShareForm', () => {
  it('accepts a complete form and a due date of today', () => {
    expect(check({})).toEqual({});
    expect(check({ dueDate: '2026-12-26' })).toEqual({});
  });

  it.each([
    ['title', { title: '  ' }],
    ['employeeId', { kind: 'letter' as const }],
    ['dueDate', { dueDate: '2026-12-25' }],
    ['file', { file: null }],
    [
      'file',
      { file: new File(['x'], 'a.docx', { type: 'application/msword' }) },
    ],
  ])('names the problem with %s', (field, change) => {
    expect(Object.keys(check(change))).toEqual([field]);
  });

  it('refuses a file over 10 MB', () => {
    const large = new File(['%PDF'], 'big.pdf', { type: 'application/pdf' });
    Object.defineProperty(large, 'size', { value: MAX_FILE_BYTES + 1 });
    expect(check({ file: large }).file).toMatch(/10 MB/);
  });

  it('ignores the due date when nobody has to confirm', () => {
    expect(check({ mustAcknowledge: false, dueDate: '2020-01-01' })).toEqual(
      {},
    );
  });
});

describe('labels', () => {
  it('shows completion only when people must confirm', () => {
    const document = {
      mustAcknowledge: true,
      completion: { total: 40, confirmed: 12 },
    } as HrDocument;
    expect(completionLabel(document)).toBe('12 of 40');
    expect(completionLabel({ ...document, mustAcknowledge: false })).toBe(
      'Not needed',
    );
  });

  it('tells not opened, opened and confirmed apart', () => {
    const person = { openedAt: null, acknowledgedAt: null } as HrDocumentPerson;
    const openedAt = '2026-03-02T12:00:00.000Z';
    expect(personStatus(person)).toBe('Not opened yet');
    expect(personStatus({ ...person, openedAt })).toBe(
      'Opened on 2 Mar 2026, not confirmed',
    );
    expect(
      personStatus({ ...person, openedAt, acknowledgedAt: openedAt }),
    ).toBe('Confirmed on 2 Mar 2026');
  });
});

describe('openInNewTab', () => {
  const tab = { opener: {}, location: { href: '' }, close: jest.fn() };
  beforeEach(() => {
    jest.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
  });
  afterEach(() => jest.restoreAllMocks());

  it('sends the new tab to the file, cut off from this page', async () => {
    await openInNewTab(async () => 'https://files.example.test/a.pdf');
    expect(tab.location.href).toBe('https://files.example.test/a.pdf');
    expect(tab.opener).toBeNull();
  });

  it('closes the blank tab when there is no link', async () => {
    const error = new Error('no link');
    await expect(openInNewTab(() => Promise.reject(error))).rejects.toBe(error);
    expect(tab.close).toHaveBeenCalled();
  });
});
