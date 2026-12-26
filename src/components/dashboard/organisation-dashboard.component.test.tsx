import { fireEvent, render, screen } from '@testing-library/react';
import { $api } from 'src/api';
import { OrganisationDashboard } from './organisation-dashboard.component';

jest.mock('src/api', () => ({
  $api: { dashboard: { getCompanyChartData: jest.fn() } },
}));
jest.mock('../Chart/organizationdashoard-chart', () => ({
  OrganizationDashboardBarChart: () => <p>trend chart</p>,
  OrganizationDashboardPieChart: () => <p>pie chart</p>,
}));
jest.mock('../Table/organisation-dashboard-table.component', () => ({
  OrganisationDashboardTable: () => null,
}));
jest.mock('src/helpers/HOC/withPermission', () => () => () => null);
jest.mock('../Input/select.component', () => ({
  Select: Object.assign(
    ({ onChange }: { onChange: (_value: string) => void }) => (
      <button onClick={() => onChange('years')}>Yearly</button>
    ),
    { Option: () => null },
  ),
}));

const load = $api.dashboard.getCompanyChartData as jest.Mock;
const answer = (data: number[]) => ({
  barChart: { labels: ['Nov', 'Dec'], datasets: [{ data }] },
  pieChart: { labels: [], datasets: [{ data: [], backgroundColor: [] }] },
});
const props = {
  administrator: { company: { country: { currencySymbol: '₦' } } },
  getData: jest.fn(),
  loading: false,
  data: {},
} as unknown as Parameters<typeof OrganisationDashboard>[0];

it('keeps Payroll trend and its choice when there is no payroll', async () => {
  load.mockResolvedValue(answer([0, 0]));
  render(<OrganisationDashboard {...props} />);

  expect(
    await screen.findByText('No payroll in the last 12 months'),
  ).toBeTruthy();
  expect(screen.getByText('Payroll trend')).toBeTruthy();
  expect(screen.queryByText('trend chart')).toBeNull();

  fireEvent.click(screen.getByText('Yearly'));
  expect(
    await screen.findByText('No payroll in the last 12 years'),
  ).toBeTruthy();
});

it('draws the charts when there is a payroll', async () => {
  load.mockResolvedValue(answer([0, 5]));
  render(<OrganisationDashboard {...props} />);

  expect(await screen.findByText('trend chart')).toBeTruthy();
  expect(screen.getByText('pie chart')).toBeTruthy();
  expect(screen.queryByText(/No payroll/)).toBeNull();
});
