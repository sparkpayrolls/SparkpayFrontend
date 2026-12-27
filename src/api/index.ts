import axios, {
  AxiosError,
  AxiosHeaders,
  InternalAxiosRequestConfig,
} from 'axios';
import { stringify } from 'query-string';

import { config } from '../helpers/config';
import { isApprovalRefusal } from '../helpers/errors/translate-error';
import { AuthModule } from './modules/auth.module';
import { CompanyWalletModule } from './modules/company-wallet.module';
import { CompanyModule } from './modules/company.module';
import { CountryModule } from './modules/country.module';
import { DashboardModule } from './modules/dashboard.module';
import { EmployeeModule } from './modules/employee.module';
import { UserModule } from './modules/user.profile';
import { PayrollModule } from './modules/payroll.module';
import { PaymentModule } from './modules/payment.module';
import { AuditModule } from './modules/audit.module';
import { PayoutModule } from './modules/payout.module';
import { FileModule } from './modules/file.module';
import { Admin } from './modules/admin.module';
import { GroupModule } from './modules/group.module';
import { RolesModule } from './modules/roles.module';
import type { useAppDispatch } from 'src/redux/hooks';
import { logOut } from 'src/redux/slices/user/user.slice';
import { commitAministrator } from 'src/redux/slices/administrator/administrator.slice';
import { refreshCompanies } from 'src/redux/slices/companies/companies.slice';
import { AuthDetails } from './types';
import Cookies from 'js-cookie';
import moment from 'moment';
import { RemittanceModule } from './modules/remittance.module';
import { DemoBookingModule } from './modules/demo-booking.module';
import { DirectoryModule } from './modules/directory.module';
import { EmploymentProfileModule } from './modules/employment-profile.module';
import { ApprovalsModule } from './modules/approvals.module';
import { HrDocumentModule } from './modules/hr-document.module';
import { UploadRequestModule } from './modules/upload-request.module';
import { HrModulesModule } from './modules/hr-modules.module';
import { LetterModule } from './modules/letter.module';
import { ExitModule } from './modules/exit.module';
import { OnboardingModule } from './modules/onboarding.module';
import { ProfileModule } from './modules/profile.module';
import { SessionModule } from './modules/session.module';
import { SpeakUpModule } from './modules/speak-up.module';
import { StaffViewModule } from './modules/staff-view.module';
import { StaffLoanModule } from './modules/staff-loan.module';
import { TicketModule } from './modules/ticket.module';
import { ClaimModule } from './modules/claim.module';
import { LeaveModule } from './modules/leave.module';
import { TimeTrackingModule } from './modules/time-tracking.module';

let authToken: string;
let authDetails: AuthDetails;
let tokenInterceptor: (
  _cfg: InternalAxiosRequestConfig,
) => InternalAxiosRequestConfig | Promise<InternalAxiosRequestConfig>;
let authInterceptor: (_error: AxiosError) => Promise<never>;
// One refresh shared by every request that finds the token expired. A burst
// (bulk employee upload) used to fire one refresh per request, hit the rate
// limit, send the expired token and get logged out.
let refreshing: Promise<void> | null = null;
export class $api {
  static $axios = () => {
    const { apiUrl: baseURL } = config();
    const _$axios = axios.create({
      baseURL,
      paramsSerializer: (params) =>
        stringify(params, { arrayFormat: 'none', skipNull: true }),
    });

    _$axios.interceptors.request.use(tokenInterceptor);
    _$axios.interceptors.response.use((res) => res, authInterceptor);

    return _$axios;
  };

  static registerInterceptors(
    _authToken: string,
    dispatch: ReturnType<typeof useAppDispatch>,
  ) {
    authToken = _authToken;
    authDetails = JSON.parse(Cookies.get('auth_details') || '""');

    tokenInterceptor = async (_config: InternalAxiosRequestConfig) => {
      if (
        // gone after log out, when a session must not be renewed from memory
        Cookies.get('auth_details') &&
        moment(authDetails.accessTokenExpires).isBefore(moment()) &&
        moment(authDetails.refreshTokenExpires).isAfter(moment())
      ) {
        const { refreshToken } = authDetails;
        refreshing =
          refreshing ||
          // the refresh token goes in the body, keeping it out of URLs and logs
          axios({
            baseURL: config().apiUrl,
            url: '/auth/tokens',
            method: 'POST',
            data: { refreshToken },
          })
            .catch((error: AxiosError) =>
              // backends from before POST /auth/tokens only have the GET
              error.response?.status === 404
                ? axios({
                    baseURL: config().apiUrl,
                    url: '/auth/tokens',
                    params: { refreshToken },
                  })
                : Promise.reject(error),
            )
            .then((res) => {
              if (
                res?.data?.data &&
                // they may have logged out while this was on its way
                Cookies.get('auth_details')
              ) {
                authDetails = res.data.data;
                authToken = authDetails.accessToken;
                Cookies.set('auth_token', authToken);
                Cookies.set('auth_details', JSON.stringify(authDetails));
              }
            })
            .catch(() => {
              /** invalid token */
            })
            .finally(() => {
              refreshing = null;
            });
        await refreshing;
      }

      const headers = AxiosHeaders.from(_config.headers);
      headers.set('Authorization', `Bearer ${authToken}`);
      _config.headers = headers;

      return _config;
    };

    authInterceptor = (error: AxiosError) => {
      switch (error.response?.status) {
        case 401: {
          logOut(dispatch);
          break;
        }
        case 403: {
          const { message } = (error.response.data || {}) as {
            message?: string;
          };
          if (isApprovalRefusal(error.config?.url, message)) {
            break;
          }
          dispatch(commitAministrator(null));
          refreshCompanies(dispatch);
        }
      }

      return Promise.reject(error);
    };
  }

  static auth = new AuthModule($api.$axios);

  static country = new CountryModule($api.$axios);

  static user = new UserModule($api.$axios);

  static employee = new EmployeeModule($api.$axios);

  static company = new CompanyModule($api.$axios);

  static dashboard = new DashboardModule($api.$axios);

  static companyWallet = new CompanyWalletModule(this.$axios);

  static payroll = new PayrollModule(this.$axios);

  static payment = new PaymentModule(this.$axios);

  static payout = new PayoutModule(this.$axios);

  static audit = new AuditModule(this.$axios);

  static file = new FileModule(this.$axios);

  static admin = new Admin(this.$axios);

  static group = new GroupModule(this.$axios);

  static role = new RolesModule(this.$axios);

  static remittance = new RemittanceModule(this.$axios);

  static demoBooking = new DemoBookingModule(this.$axios);

  // F-03
  static employmentProfile = new EmploymentProfileModule(this.$axios);

  // M11-01
  static directory = new DirectoryModule(this.$axios);

  // L-03
  static session = new SessionModule(this.$axios);

  // F-04
  static approvals = new ApprovalsModule(this.$axios);

  // M06-03
  static hrDocument = new HrDocumentModule(this.$axios);

  static uploadRequest = new UploadRequestModule(this.$axios);

  // B-04
  static hrModules = new HrModulesModule(this.$axios);

  // L-05
  static staffView = new StaffViewModule(this.$axios);

  // M06-05
  static letter = new LetterModule(this.$axios);

  // M12-01
  static ticket = new TicketModule(this.$axios);
  static onboarding = new OnboardingModule(this.$axios);
  static profile = new ProfileModule(this.$axios);
  static exit = new ExitModule(this.$axios);
  static staffLoan = new StaffLoanModule(this.$axios);
  static speakUp = new SpeakUpModule(this.$axios);
  // M03-01
  static claims = new ClaimModule(this.$axios);
  static timeTracking = new TimeTrackingModule(this.$axios);

  // M04-01
  static leave = new LeaveModule(this.$axios);

  static async joinWaitList(email: string, name: string) {
    await $api.$axios().post('/join-wait-list', { email, name });
  }
}
