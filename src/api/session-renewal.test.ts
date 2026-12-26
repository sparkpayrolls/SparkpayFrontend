import axios from 'axios';
import Cookies from 'js-cookie';
import moment from 'moment';
import { $api } from '.';

/** The refresh token stays in memory until the page is reloaded. */
describe('renewing a session after log out', () => {
  const details = {
    accessToken: 'old',
    refreshToken: 'refresh',
    accessTokenExpires: moment().subtract(1, 'minute').toISOString(),
    refreshTokenExpires: moment().add(1, 'day').toISOString(),
  };
  const fresh = { ...details, accessToken: 'new' };
  let renewals: number;
  let onRenew: () => void;

  beforeEach(() => {
    renewals = 0;
    onRenew = () => undefined;
    axios.defaults.adapter = async (config) => {
      if (config.url === '/auth/tokens') {
        renewals += 1;
        onRenew();
      }
      return {
        data: { data: fresh },
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      };
    };
    Cookies.set('auth_token', 'old');
    Cookies.set('auth_details', JSON.stringify(details));
    $api.registerInterceptors('old', jest.fn() as never);
  });

  const logOut = () => {
    Cookies.remove('auth_token');
    Cookies.remove('auth_details');
  };

  it('renews while logged in', async () => {
    await $api.user.getProfile();
    expect(renewals).toBe(1);
    expect(Cookies.get('auth_token')).toBe('new');
  });

  it('does not renew once logged out', async () => {
    logOut();
    await $api.user.getProfile();
    expect(renewals).toBe(0);
    expect(Cookies.get('auth_token')).toBeUndefined();
  });

  it('drops a renewal that finishes after log out', async () => {
    onRenew = logOut;
    await $api.user.getProfile();
    expect(renewals).toBe(1);
    expect(Cookies.get('auth_token')).toBeUndefined();
  });
});
