import { render, screen } from '@testing-library/react';
import { AppProps } from 'next/app';
import MyApp from '../pages/_app';

const route = { pathname: '/pricing', asPath: '/pricing' };
jest.mock('next/router', () => ({
  __esModule: true,
  default: { events: { on: jest.fn(), off: jest.fn() } },
  useRouter: () => route,
}));

const Broken = () => {
  throw new Error('boom');
};
const Working = () => <p>About SparkPay</p>;
const app = (Component: AppProps['Component']) => (
  <MyApp {...({ Component, pageProps: {} } as unknown as AppProps)} />
);

it('a page that throws shows the crash page, and the next page works', async () => {
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
  global.fetch = jest.fn().mockResolvedValue({ json: async () => ({}) });

  const { rerender } = render(app(Broken));
  expect((await screen.findByRole('alert')).textContent).toContain(
    'This page did not load',
  );

  route.pathname = '/about';
  route.asPath = '/about';
  rerender(app(Working));
  expect(await screen.findByText('About SparkPay')).toBeTruthy();
});
