import {
  EDUCATION_LEVEL_LABELS,
  educationRows,
  MARITAL_STATUS_LABELS,
  personalRows,
} from './personal-details.helpers';

const base = { address: null, nextOfKin: [], emergencyContact: null };

describe('personal details for HR (M06-11)', () => {
  it('has a plain label for every level and marital status in the spec', () => {
    expect(Object.keys(EDUCATION_LEVEL_LABELS)).toEqual([
      'secondary',
      'ond_nce',
      'degree_hnd',
      'masters',
      'doctorate',
      'professional',
      'other',
    ]);
    expect(Object.keys(MARITAL_STATUS_LABELS)).toEqual([
      'single',
      'married',
      'divorced',
      'widowed',
    ]);
  });

  it('reads the date of birth as a calendar day, in any time zone', () => {
    expect(personalRows({ ...base, dateOfBirth: '2000-01-01' })).toEqual([
      { title: 'Date of birth', value: 'January 1, 2000' },
    ]);
  });

  it('says "Not added" for a bad date rather than showing it', () => {
    expect(personalRows({ ...base, dateOfBirth: 'not a day' })).toEqual([
      { title: 'Date of birth', value: 'Not added' },
    ]);
  });

  it('shows a level it does not know as Other', () => {
    const rows = educationRows({
      ...base,
      education: {
        level: 'new_level' as never,
        school: ' ',
        course: null,
        finishedOn: null,
      },
    });

    expect(rows[0]).toEqual({ title: 'Highest education', value: 'Other' });
    expect(rows[1]).toEqual({ title: 'School', value: 'Not added' });
  });

  it('leaves out every field an older server does not send', () => {
    expect(personalRows(base)).toEqual([]);
    expect(educationRows(base)).toEqual([]);
  });

  it('marks the personal email as wide, and nothing else', () => {
    const rows = personalRows({
      ...base,
      nationality: 'Nigerian',
      personalEmail: 'ada@example.com',
    });

    expect(rows).toEqual([
      { title: 'Nationality', value: 'Nigerian' },
      { title: 'Personal email', value: 'ada@example.com', wide: true },
    ]);
  });
});
