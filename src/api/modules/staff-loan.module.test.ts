import { StaffLoanModule } from './staff-loan.module';

describe('What a loan decision sends (M16-04)', () => {
  const post = jest.fn();
  const loans = new StaffLoanModule(() => ({ post } as never));
  const sent = () => JSON.parse(JSON.stringify(post.mock.calls[0].slice(0, 2)));
  const url = '/hr/staff-loans/loan-1/decision';

  beforeEach(() => post.mockReset().mockResolvedValue({ data: { data: {} } }));

  it('approves the version of the terms that was read', async () => {
    await loans.approve('loan-1', 3);

    expect(sent()).toEqual([url, { approve: true, termsVersion: 3 }]);
  });

  it('leaves the version out for a server that gave none', async () => {
    await loans.approve('loan-1', undefined);

    // that server answers 422 to a field it does not know
    expect(sent()).toEqual([url, { approve: true }]);
  });

  it('declines with the reason', async () => {
    await loans.decline('loan-1', 'Ask in June');

    expect(sent()).toEqual([url, { approve: false, comment: 'Ask in June' }]);
  });
});
