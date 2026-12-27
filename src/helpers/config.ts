let _env: Record<string, string | undefined> = {};

export const config = () => ({
  apiUrl: _env.NEXT_PUBLIC_API_URL,
  paystackKey: _env.NEXT_PUBLIC_PAYSTACK_KEY,
  collectKey: _env.NEXT_PUBLIC_COLLECT_KEY,
  isDev: _env.NODE_ENV !== 'production',
  jwtSecretKey: _env.NEXT_PUBLIC_JWT_KEY || 'temp-key',
  // F-03: off unless set to true (stand-in until F-02 feature switches)
  featureEmploymentProfiles:
    _env.NEXT_PUBLIC_FEATURE_EMPLOYMENT_PROFILES === 'true',
  // F-04: shows the Approvals menu item; the server's switch still decides
  featureApprovals: _env.NEXT_PUBLIC_FEATURE_APPROVALS === 'true',
  // M06-03: off unless set to true
  featureDocuments: _env.NEXT_PUBLIC_FEATURE_DOCUMENTS === 'true',
  // M12-01: shows Ask HR; the server's switch still decides
  featureAskHr: _env.NEXT_PUBLIC_FEATURE_ASK_HR === 'true',
  // M04-01: shows Leave policies; the server's switch still decides
  featureLeave: _env.NEXT_PUBLIC_FEATURE_LEAVE === 'true',
  // M12-02: shows Speak up; the server's switch still decides
  featureSpeakUp: _env.NEXT_PUBLIC_FEATURE_SPEAK_UP === 'true',
  // L-05: shows What employees see. Nothing changes until something is saved
  featureStaffView: _env.NEXT_PUBLIC_FEATURE_STAFF_VIEW === 'true',
  // M07-01: shows Onboarding; the server's switch still decides
  featureOnboarding: _env.NEXT_PUBLIC_FEATURE_ONBOARDING === 'true',
  featureProfiles: _env.NEXT_PUBLIC_FEATURE_PROFILES === 'true',
  // M07-03: shows Leaving; the server's onboarding switch still decides
  featureExits: _env.NEXT_PUBLIC_FEATURE_EXITS === 'true',
  // M05-07: shows Time tracking; the server's switch still decides
  featureTimeTracking: _env.NEXT_PUBLIC_FEATURE_TIME_TRACKING === 'true',
  // M03-01: shows Claims; the server's switch still decides
  featureClaims: _env.NEXT_PUBLIC_FEATURE_CLAIMS === 'true',
  // M11-01: hiding someone from the directory; the server's switch still decides
  featurePeople: _env.NEXT_PUBLIC_FEATURE_PEOPLE === 'true',
  // M16-05: shows Staff Loans; the server's switch still decides
  featureStaffLoans: _env.NEXT_PUBLIC_FEATURE_STAFF_LOANS === 'true',
  // L-03: one login page for employers and employees. Needs the address below
  // and the employee app's side (L-04); the server's switches still decide
  featureSharedLogin: _env.NEXT_PUBLIC_FEATURE_SHARED_LOGIN === 'true',
  employeeAppUrl: _env.NEXT_PUBLIC_EMPLOYEE_APP_URL,
  // V-10: the dashboard's new look, off until every page is done
  featureNewLook: _env.NEXT_PUBLIC_FEATURE_NEW_LOOK === 'true',
  // V-15: Legacy and Modern tabs for comparing the looks, staging only
  featureLookTabs: _env.NEXT_PUBLIC_FEATURE_LOOK_TABS === 'true',
  // T-02: Light, Dark or Same as device, chosen in Profile
  featureDarkTheme: _env.NEXT_PUBLIC_FEATURE_DARK_THEME === 'true',
});

config.setEnv = (env: typeof _env) => (_env = env);
