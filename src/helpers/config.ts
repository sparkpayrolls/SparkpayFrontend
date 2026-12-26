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
});

config.setEnv = (env: typeof _env) => (_env = env);
