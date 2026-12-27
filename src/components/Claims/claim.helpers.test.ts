import {
  appliesToLabel,
  naira,
  nairaText,
  rateLabel,
  toDecimal,
  toKobo,
  toList,
} from './claim.helpers';

describe('claim helpers', () => {
  it('shows kobo as naira', () => {
    expect(naira(3_000_000)).toBe('₦30,000');
    expect(naira(18_750)).toBe('₦187.50');
    expect(nairaText(300_050)).toBe('3000.5');
    expect(nairaText(null)).toBe('');
  });

  it('reads typed naira without losing a kobo', () => {
    expect(toKobo('3,000')).toBe(300_000);
    expect(toKobo('₦ 1,234.5')).toBe(123_450);
    // 1.15 * 100 is 114.99999999999999
    expect(toKobo('1.15')).toBe(115);
    expect(['', '-1', '1.234', 'abc', '1.'].map(toKobo)).toEqual([
      null,
      null,
      null,
      null,
      null,
    ]);
  });

  it('reads a number with up to two decimals', () => {
    expect(toDecimal('1.25')).toBe(1.25);
    expect(toDecimal('1.255')).toBeNull();
    expect(toDecimal('')).toBeNull();
  });

  it('says what a type pays, and to whom', () => {
    expect(rateLabel({ basis: 'hourly', multiplier: 2, rateKobo: null })).toBe(
      '2 times the hourly rate',
    );
    expect(
      rateLabel({ basis: 'per_night', multiplier: null, rateKobo: 300_000 }),
    ).toBe('₦3,000 a night');
    const nobody = {
      departments: [],
      locations: [],
      employmentTypes: [],
      employeeIds: [],
    };
    expect(appliesToLabel({ ...nobody, scope: 'all' })).toBe('Everyone');
    expect(
      appliesToLabel({ ...nobody, scope: 'named', employeeIds: ['1', '2'] }),
    ).toBe('2 people');
    expect(
      appliesToLabel({
        ...nobody,
        scope: 'groups',
        departments: toList('Sales, , Field '),
        employmentTypes: ['contract'],
      }),
    ).toBe('Sales, Field, By employment type');
  });
});
