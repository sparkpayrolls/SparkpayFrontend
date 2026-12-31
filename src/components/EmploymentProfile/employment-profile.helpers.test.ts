import {
  EMPLOYMENT_TYPE_OPTIONS,
  IMPORT_TEMPLATE_HEADERS,
  employmentTypeLabel,
  importSummary,
  personName,
  toProfilePayload,
} from './employment-profile.helpers';

describe('employment profile helpers (F-03)', () => {
  it('labels every employment type', () => {
    expect(EMPLOYMENT_TYPE_OPTIONS.map((o) => o.value)).toEqual([
      'full_time',
      'part_time',
      'contract',
      'intern',
      'temporary',
    ]);
    expect(employmentTypeLabel('part_time')).toBe('Part time');
    expect(employmentTypeLabel(null)).toBe('');
  });

  it('names a person, or nothing', () => {
    expect(personName({ id: '1', firstname: 'Ada', lastname: 'Obi' })).toBe(
      'Ada Obi',
    );
    expect(personName(null)).toBe('');
  });

  it('the import template uses the columns the API reads', () => {
    expect(IMPORT_TEMPLATE_HEADERS).toEqual([
      'employeeEmail',
      'jobTitle',
      'department',
      'managerEmail',
      'location',
      'startDate',
      'employmentType',
      'staffNumber',
    ]);
  });

  it('sends empty text as empty and an empty manager as null on edit', () => {
    expect(
      toProfilePayload({
        jobTitle: ' Lead ',
        department: '',
        managerEmployeeId: '',
        location: 'Lagos',
        startDate: '',
        employmentType: '',
      }),
    ).toEqual({
      jobTitle: 'Lead',
      department: '',
      managerEmployeeId: null,
      location: 'Lagos',
    });
  });

  it('keeps a chosen manager, date and type', () => {
    expect(
      toProfilePayload({
        jobTitle: '',
        department: '',
        managerEmployeeId: 'm1',
        location: '',
        startDate: '2023-06-01',
        employmentType: 'contract',
      }),
    ).toMatchObject({
      managerEmployeeId: 'm1',
      startDate: '2023-06-01',
      employmentType: 'contract',
    });
  });

  it('summarises an import report in plain words', () => {
    const base = { total: 3, created: 2, updated: 1, errors: [] };
    expect(importSummary({ ...base, applied: true, dryRun: false })).toBe(
      'Imported 3 rows: 2 new, 1 updated.',
    );
    expect(importSummary({ ...base, applied: false, dryRun: true })).toBe(
      'The file is ready: 2 new, 1 updated. Nothing has been saved yet.',
    );
    expect(
      importSummary({
        ...base,
        applied: false,
        dryRun: false,
        errors: [
          { row: 2, message: 'x' },
          { row: 2, message: 'y' },
          { row: 4, message: 'z' },
        ],
      }),
    ).toBe('Nothing was imported. Fix the 2 rows listed below and try again.');
  });
});
