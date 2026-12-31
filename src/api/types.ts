export type PaginationMeta = {
  total: number;
  perPage: number;
  pageCount: number;
  page: number;
  pagingCounter: number;
  hasPrevPage: boolean;
  hasNextPage: boolean;
  previousPage: null | number;
  nextPage: null | number;
};

export type Response<T> = {
  code?: string;

  message: string;

  data: T;

  meta?: PaginationMeta;
};

export type Document = {
  id: string;

  updatedAt: string;

  createdAt: string;

  deleted: boolean;
};

export type Country = Document & {
  name: string;

  currency: string;

  currencySymbol: string;

  code: string;

  iso2: string;

  flag: string;
};

export type User = Document & {
  firstname: string;

  lastname: string;

  email: string;

  country: Country;

  emailVerified: boolean;

  avatar?: string;

  phonenumber?: string;
};

export type LoggedInUser = {
  user: User;

  accessToken: string;

  refreshToken: string;

  accessTokenExpires: string;

  refreshTokenExpires: string;
};

export type AuthDetails = Pick<
  LoggedInUser,
  'accessToken' | 'refreshToken' | 'accessTokenExpires' | 'refreshTokenExpires'
>;

export type SignupDTO = {
  firstname: string;

  lastname: string;

  email: string;

  password: string;

  country: string;

  subcribeToMailList?: boolean;

  inviteCode?: string;
};

export type PaginateParams = {
  limit?: number;

  page?: number;

  all?: boolean;

  search?: string;
};

export enum PayoutMethodNameEnum {
  'Bank Transfer' = 'Bank Transfer',
}

export type PayoutMethodName =
  PayoutMethodNameEnum | keyof typeof PayoutMethodNameEnum;

export type PayoutMethod = Document & {
  name: PayoutMethodName;
  provider: string;
  country: string | Country;
};

export enum EmployeeStatusEnum {
  active = 'active',
  deactivated = 'deactivated',
}

export type EmployeeStatus =
  EmployeeStatusEnum | keyof typeof EmployeeStatusEnum;

export const EmployeeStatuses: EmployeeStatus[] =
  Object.values(EmployeeStatusEnum);

export type Employee = Document & {
  company: string;
  firstname: string;
  lastname: string;
  salary: number;
  email: string;
  country: string | Country;
  payoutMethod?: string | PayoutMethod;
  payoutMethodMeta: unknown;
  salaryAddOns: unknown[];
  groups: EmployeeGroup[];
  status: EmployeeStatus;
  phoneNumber?: string;
  taxId?: string;
  nhfId?: string;
  nsitfId?: string;
  nhisId?: string;
  taxState?: string;
  bvn?: string;
  statutoryDeductions?: Record<string, StatutoryDeduction>;
  voluntaryPensionContribution?: number;
  pensionId?: string;
  pfa?: string;
  yearlyRentAmount?: number;
};

export enum GroupTypeEnum {
  employee = 'employee',
  tax = 'tax',
  pension = 'pension',
  NHF = 'NHF',
  NSITF = 'NSITF',
  NHIS = 'NHIS',
}

export type GroupType = keyof typeof GroupTypeEnum;

export enum GroupStatusEnum {
  active = 'active',
  disabled = 'disabled',
}

export type GroupStatus = keyof typeof GroupStatusEnum;

export type Group<T extends Record<string, any> = {}> = Document & {
  name: string;
  type: GroupType;
  description?: string;
  status: GroupStatus;
  company: string | Company;
  meta: T;
  employees?: EmployeeGroup[];
};

export type EmployeeGroup = Document & {
  group: string | Group;
  employee: string | Employee;
};

export type StatutoryDeduction = {
  enabled: boolean;
  addToCharge: boolean;
} & Record<string, unknown>;

export type Company = Document & {
  name: string;
  email: string;
  phonenumber: string;
  country: string | Country;
  logo?: string;
  salaryBreakdown?: SalaryBreakdown[];
  accountNumber?: string;
  bank?: string;
  bvn?: string;
  bvnName?: string;
  rcNumber: string;
  statutoryDeductions?: Record<string, StatutoryDeduction>;
  salaryBreakdownKeyedByCountry?: Record<string, SalaryBreakdown[]>;
  statutoryDeductionsKeyedByCountry?: Record<
    string,
    Record<string, StatutoryDeduction>
  >;
};

export enum PermissionGroupEnum {
  Company = 'Company',
  Employee = 'Employee',
  Transaction = 'Transaction',
  Payroll = 'Payroll',
  AuditTrail = 'AuditTrail',
  Remittance = 'Remittance',
  Administrator = 'Administrator',
  Overview = 'Overview',
}

export enum PermissionLevelEnum {
  read = 'read',
  write = 'write',
}

export type PermissionGroup =
  PermissionGroupEnum | keyof typeof PermissionGroupEnum;
export type PermissionLevel =
  PermissionLevelEnum | keyof typeof PermissionLevelEnum;

export type Permission = Document & {
  group: PermissionGroup;
  level: PermissionLevel;
  description: string;
};

export type Role = Document & {
  name: string;
  company: string | Company;
  permissions: string[] | Permission[];
  description: string;
  userCount?: number;
};

export type Administrator = Document & {
  user: string | User;
  role?: string | Role;
  isRoot: boolean;
  selected: boolean;
  company: Company;
  payrollApproverIndex?: number;
};

export enum PayrollStatusEnum {
  pending = 'pending',
  processing = 'processing',
  completed = 'completed',
  paused = 'paused',
  PendingApproval = 'pending-approval',
  rejected = 'rejected',
}

export type PayrollStatus = PayrollStatusEnum | keyof typeof PayrollStatusEnum;

export type RecentPayroll = {
  status: PayrollStatus;
  payDate: string;
  company: {
    country: {
      currencySymbol: string;
      id: string;
    };
    name: string;
    id: string;
    logo?: string;
  };
  totalAmount: number;
  id: string;
  size: number;
};

export type UserDashboardData = {
  totalNumberOfEmployees: number;
  recentPayrolls: RecentPayroll[];
  totalNumberOfPayrolls: number;
  totalNumberOfCompanies: number;
};

export type RecentTransaction = {
  amount: number;
  transactionMethod: string;
  date: string;
  meta: { description: string };
  id: string;
};

export type OrganisationDashboardData = {
  totalNumberOfPayrolls: number;
  totalNumberOfEmployees: number;
  totalPayrollBurden: number;
  recentTransactions: RecentTransaction[];
};

export type DirectDebitBank = {
  id: string;
  name: string;
  code: string;
};

export type DirectDebitAuthorization = Document & {
  bank: string;
  accountNumber: string;
  accountName?: string;
  bankCode: string;
  debitType: 'variable' | 'fixed';
  status:
    'pending' | 'active' | 'suspended' | 'deactivated' | 'expired' | 'failed';
  startDate: string;
  endDate: string;
  description?: string;
  activationInstruction?: string;
};

export type CompanyWallet = Document & {
  company: string | Company;
  balance: number;
  account?: {
    accountName: string;
    accountNumber: string;
    bankName: string;
  };
};

export type WalletTransactionStatus = 'successful' | 'failed';

export type WalletTransaction = Document & {
  wallet: string | CompanyWallet;
  status: WalletTransactionStatus;
  amount: number;
  transactionMethod: string;
  balance: number;
  date: string;
  meta?: Record<string, unknown>;
  reference: string;
};

export enum ProRateMonthEnum {
  January = 'January',
  February = 'February',
  March = 'March',
  April = 'April',
  May = 'May',
  June = 'June',
  July = 'July',
  August = 'August',
  September = 'September',
  October = 'October',
  November = 'November',
  December = 'December',
}

export enum PayrollApprovalAction {
  Approve = 'approve',
  Reject = 'reject',
}

export const ProRateMonths = Object.values(ProRateMonthEnum);

export type ProRateMonth = ProRateMonthEnum | keyof typeof ProRateMonthEnum;

export type Payroll = Document & {
  proRateMonth: ProRateMonth;
  company: string | Company;
  status?: PayrollStatus;
  totalAmount: number;
  fee: number;
  payDate: string;
  employees?: unknown[];
  size?: number;
  totalSalary?: number;
  totalNetSalary?: number;
  totalBonus?: number;
  totalDeductions?: number;
  totalPension?: number;
  totalNHF?: number;
  totalNSITF?: number;
  totalNHIS?: number;
  totalTax?: number;
  totalPayrollPension?: number;
  totalPayrollNHF?: number;
  totalPayrollNSITF?: number;
  totalPayrollNHIS?: number;
  totalPayrollTax?: number;
  approvers?: {
    firstname: string;
    lastname: string;
    userId: string;
    adminId: string;
    action: PayrollApprovalAction;
    date: string;
    avatar: string;
  }[];
};

export type PaymentMethodName = 'Bank Transfer' | 'Card';

export type PaymentMethod = Document & {
  provider: string;
  name: PaymentMethodName;
  country: string | Country;
};

export enum AuditActionEnum {
  CREATE = 'CREATE',
  EDIT = 'EDIT',
  LOGIN = 'LOGIN',
  DELETE = 'DELETE',
}

export type AuditAction = AuditActionEnum | keyof typeof AuditActionEnum;

export type Audit = Document & {
  company: string | Company;
  actionBy: string | User;
  action: AuditAction;
  description: string;
  role: string;
  meta?: Record<string, unknown>;
};

export enum PayrollEmployeePayoutStatusEnum {
  pending = 'pending',
  processing = 'processing',
  failed = 'failed',
  successful = 'successful',
}

export enum SalaryAddOnTypeEnum {
  deduction = 'deduction',
  bonus = 'bonus',
  prorate = 'prorate',
  /** Posted by leave (M04-05), never by hand */
  unpaid_leave = 'unpaid_leave',
}

export enum SalaryAddOnStatusEnum {
  active = 'active',
  disabled = 'disabled',
}

export enum SalaryAddOnFrequencyEnum {
  recurring = 'recurring',
  once = 'once',
}

export type SalaryAddOnFrequency =
  SalaryAddOnFrequencyEnum | keyof typeof SalaryAddOnFrequencyEnum;

export type SalaryAddOnStatus =
  SalaryAddOnStatusEnum | keyof typeof SalaryAddOnStatusEnum;

export type SalaryAddOnType =
  SalaryAddOnTypeEnum | keyof typeof SalaryAddOnTypeEnum;

export type PayrollEmployeePayoutStatus =
  | PayrollEmployeePayoutStatusEnum
  | keyof typeof PayrollEmployeePayoutStatusEnum;

export type SalaryAddonDate = {
  month: string;
  year?: number;
  days?: string[];
  startDate?: Date;
  endDate?: Date;
};

export type SalaryAddOn = Document & {
  name: string;
  description?: string;
  entity?: string | Employee | Group;
  type: SalaryAddOnType;
  status?: SalaryAddOnStatus;
  amount: number;
  meta?: unknown;
  frequency: SalaryAddOnFrequency;
  dates: SalaryAddonDate[];
  startYear?: number;
  isNotTaxable?: boolean;
};

export type Addon = {
  addonId: string | SalaryAddOn;
  name: string;
  description: string;
  amount: number;
  type: string;
  meta?: unknown;
  id: string;
  dates: {
    days: [string?, string?];
    month: string;
    year: number;
  }[];
  customAddonIndex?: number;
  entity?: string;
};

export type Remittance = {
  name: string;
  amount: number;
  meta?: unknown;
  groupId?: string;
};

export type PayrollEmployeeRemittance = {
  name: string;
  amount: number;
  meta: unknown;
} & Record<string, unknown>;

export type PayrollEmployee = Document & {
  salary: number;
  employee: string | Employee;
  payroll: string | Payroll;
  netSalary: number;
  transfer?: string;
  payoutStatus?: PayrollEmployeePayoutStatus;
  deductions?: Addon[];
  bonuses?: Addon[];
  remittances?: Remittance[];
  remark?: string;
  totalBonus?: number;
  totalDeductions?: number;
  proratedSalary?: number;
  prorateDays?: number;
  pension?: PayrollEmployeeRemittance;
  nhf?: PayrollEmployeeRemittance;
  nsitf?: PayrollEmployeeRemittance;
  nhis?: PayrollEmployeeRemittance;
  tax?: PayrollEmployeeRemittance;
};

export type ProcessPayrollPayload = {
  employeeIds?: string[] | null;
  excludedEmployeeIds?: string[] | null;
  proRateMonth: string;
  year?: number;
  cycles?: number;
  currentCycle?: number;
};

export type PayrollSummary = {
  fee: number;
  totalNetSalaries: number;
  totalSalaries: number;
  items: { name: string; value: number }[];
  payrollSize: number;
  totalAmount: number;
};

export type Bank = Document & {
  name: string;
  meta?: unknown;
  country: string | Country;
};

export type UpdateUserPayload = {
  firstname?: string;
  lastname?: string;
  phonenumber?: string;
  avatarFile?: {
    filename: string;
    data: string;
  };
};

export enum TaxStatusEnum {
  Disabled = 'Disabled',
  Calculate = 'Calculate',
  Deduct = 'Deduct',
  Remit = 'Remit',
}

export type TaxStatus = keyof typeof TaxStatusEnum;

export enum TaxTypeEnum {
  PAYE = 'PAYE',
  WITHHOLDING = 'WITHHOLDING',
}

export type TaxType = keyof typeof TaxTypeEnum;

export type State = Document & {
  country: string | Country;
  name: string;
  code?: string;
  meta?: Record<string, unknown>;
};

export type PensionFundAdministrator = Document & {
  country: string | Country;
  name: string;
  meta?: Record<string, unknown>;
};

export type SalaryBreakdown = {
  name: string;
  value: number;
};

export type CustomTaxRelief = {
  name: string;
  amount: number;
};

export type NigerianTaxSettings = {
  status: TaxStatus;
  type: TaxType;
  whTaxRate: number;
  taxId: string;
  taxOffice: string;
  taxState: State;
  company: {
    id: string;
    salaryBreakdown: SalaryBreakdown[];
  };
  customTaxRelief: CustomTaxRelief[];
  id: string;
};

export type SetupTaxPayload = Partial<Omit<NigerianTaxSettings, 'company'>>;

export type EmployeeTaxDetail = Document & {
  employee: string | Employee;
  taxId?: string;
  taxState?: string | State;
  taxGroup?: string;
  company: string | Company;
  lastAdded?: string;
  companyTaxDetails?: NigerianTaxSettings;
};

export type EmployeeTaxDetailPayload = Pick<
  EmployeeTaxDetail,
  'employee' | 'taxId' | 'taxState'
> &
  Record<string, unknown>;

export type AddEmployeeToNigerianTaxPayload = {
  employeeDetails: EmployeeTaxDetailPayload[];
};

export type FileUploadPayload = {
  filename: string;
  data: string;
};

export type File = Document & {
  mime: string;
  filename: string;
  url: string;
  provider: string;
};

export enum InviteTypeStatusEnum {
  Accepted = 'Accepted',
  Rejected = 'Rejected',
  Pending = 'Pending',
  Withdrawn = 'Withdrawn',
}

export type InviteTypeStatus = keyof typeof InviteTypeStatusEnum;

export type Invite = Document & {
  email?: string;
  name?: string;
  company: string | Company;
  status?: InviteTypeStatus;
  user?: string | User;
  role?: string | Role;
  token: string;
};

export type CompanyChartData = {
  barChart: {
    labels: string[];
    datasets: {
      label: string;
      data: number[];
      backgroundColor: string;
      borderWidth: number;
      borderRadius: number;
      borderSkipped: boolean;
    }[];
  };
  pieChart: {
    labels: string[];
    datasets: {
      label: string;
      data: number[];
      backgroundColor: string[];
    }[];
  };
};

export type EmployeeGroupPayload = {
  name: string;
  description?: string;
  commonSalary?: string | number;
};

export type EnabledRemittance = {
  name: string;
  hasGroupsFeature: boolean;
  groups: { id: string; name: string }[];
};

export type ProcessPayrollResponse = {
  cycle: number;
  year: number;
  payrollEmployees: PayrollEmployee[];
  proRateMonth: string;
  enabledRemittances: EnabledRemittance[];
};

export type NigerianTaxGroupMeta = {
  taxId?: string;
  taxState?: string;
  salaryBreakdown?: SalaryBreakdown[];
  customTaxRelief?: CustomTaxRelief[];
  taxOffice?: string;
  payrollFrequency?: number;
  status?: TaxStatus;
  type?: TaxType;
  whTaxRate?: number;
};

export type ICreatePayrollPayload = {
  payDate: string;
} & ProcessPayrollPayload &
  Record<string, unknown>;

export type PayrollUpdateResponse = {
  message: string;
  actions: string[];
};

export type ParseSavedEmployeeUploadXlsxResponseEmployee = Pick<
  Employee,
  | 'firstname'
  | 'lastname'
  | 'email'
  | 'salary'
  | 'phoneNumber'
  | 'payoutMethod'
  | 'payoutMethodMeta'
> & { error: string };

export type ParseSavedEmployeeUploadXlsxResponse = {
  headerRow: string[];
  data: ParseSavedEmployeeUploadXlsxResponseEmployee[];
  payoutMethod: string;
};

export type EmployeePayrollHistory = {
  id: string;
  netSalary: number;
  payoutStatus:
    | PayrollEmployeePayoutStatusEnum
    | keyof typeof PayrollEmployeePayoutStatusEnum;
  payroll: Pick<Payroll, 'id' | 'payDate' | 'proRateMonth'>;
  salary: number;
};

export type RemittancePayment = {
  id: string;
  totalAmount: number;
  createdAt: string;
  status: string;
  receipts: string[];
  payrolls: { year: string; proRateMonth: string }[];
};

// F-03: employment profiles
export type EmploymentType =
  'full_time' | 'part_time' | 'contract' | 'intern' | 'temporary';

export type ProfilePerson = {
  id: string;
  firstname: string;
  lastname: string;
};

export type EmploymentProfile = {
  id: string;
  employee: ProfilePerson & { email: string | null };
  jobTitle: string | null;
  department: string | null;
  manager: ProfilePerson | null;
  location: string | null;
  /** YYYY-MM-DD */
  startDate: string | null;
  employmentType: EmploymentType | null;
  /** M04-07: only on the single profile, only HR sees it */
  gender?: Gender | null;
  /** M06-10: set by HR, unique in the company. An older server leaves it out. */
  staffNumber?: string | null;
};

export type EmploymentProfileInput = {
  jobTitle?: string;
  department?: string;
  /** null removes the line manager */
  managerEmployeeId?: string | null;
  location?: string;
  startDate?: string;
  employmentType?: EmploymentType;
  /** null clears it */
  gender?: Gender | null;
  /** M06-10: up to 30 characters; null or "" clears it */
  staffNumber?: string | null;
};

export type EmploymentProfileImportError = {
  /** Row 1 is the header row */
  row: number;
  column?: string;
  message: string;
};

export type EmploymentProfileImportReport = {
  applied: boolean;
  dryRun: boolean;
  total: number;
  created: number;
  updated: number;
  errors: EmploymentProfileImportError[];
};

// F-04 approvals
export type ApprovalType =
  | 'leave'
  | 'claim'
  | 'profile_change'
  | 'bank_change'
  | 'shift_swap'
  | 'timesheet'
  | 'advance'
  | 'staff_loan';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

export type ApprovalStepKind = 'manager' | 'hr' | 'administrator';

export type ApprovalPerson = {
  id: string;
  firstname: string | null;
  lastname: string | null;
};

/** M04-14: what happened, as the activity filter and each line name it. */
export type LeaveActivityAction =
  | 'asked'
  | 'recorded'
  | 'approved'
  | 'not_approved'
  | 'dates_changed'
  | 'cancelled'
  | 'reminded'
  | 'document_added'
  | 'document_removed'
  | 'document_opened'
  | 'adjusted'
  | 'uploaded'
  | 'policy_changed'
  | 'setting_changed'
  | 'stand_in';

/** One line of the leave activity: words only, never raw data. */
export type LeaveActivityLine = {
  at: string;
  /** "6 January 2027, 10:00", Lagos time */
  when: string;
  sentence: string;
  action: LeaveActivityAction;
  actor: { name: string; kind: 'administrator' | 'employee' | 'sparkpay' };
  employee: { name: string } | null;
  leaveType: string | null;
  dates: { from: string; to: string } | null;
  requestId: string | null;
};

export type LeaveActivityQuery = {
  page?: number;
  limit?: number;
  employeeId?: string;
  /** an administrator or employee id, or "sparkpay" */
  actorId?: string;
  action?: LeaveActivityAction;
  /** YYYY-MM-DD, Lagos, inclusive */
  from?: string;
  to?: string;
};

export type LeaveActivityFilters = {
  actions: { key: LeaveActivityAction; label: string }[];
  actors: { id: string; name: string }[];
};

/** M04-13: how many managers approve leave, and the step after HR. */
export type LeaveManagerLevels = 1 | 2 | 3;

/** The extra step after HR: a second HR admin, one named admin, or none. */
export type LeaveSecondStep = 'hr' | 'administrator' | null;

export type LeaveApprovalSettings = {
  managerLevels: LeaveManagerLevels;
  secondStep: LeaveSecondStep;
  secondStepAdministrator: ApprovalPerson | null;
};

/** What is sent: always the whole form. */
export type LeaveApprovalSettingsInput = {
  managerLevels: LeaveManagerLevels;
  secondStep: LeaveSecondStep;
  administratorId?: string;
};

export type ApprovalStep = {
  kind: ApprovalStepKind;
  status: 'pending' | 'approved' | 'rejected' | 'skipped' | 'cancelled';
  approver: (ApprovalPerson & { kind: 'employee' | 'administrator' }) | null;
  decidedBy:
    | (ApprovalPerson & {
        kind: string;
        /** M04-11: the line manager a stand-in decided for */
        forPerson?: ApprovalPerson | null;
      })
    | null;
  decidedAt: string | null;
  comment: string | null;
  /** Why the step was skipped, as a code such as no_line_manager */
  note: string | null;
};

export type ApprovalRequest = {
  id: string;
  type: ApprovalType;
  subjectId: string;
  status: ApprovalStatus;
  waitingOn: ApprovalStepKind | null;
  employee: ApprovalPerson | null;
  steps: ApprovalStep[];
  createdAt: string;
  updatedAt: string;
};

/** The bank and last four digits, which is all the server sends */
export type MaskedAccount = { bank: string | null; ending: string | null };

/** An employee's request to be paid into another account (M01-06) */
export type BankChange = {
  id: string;
  status: 'pending' | 'approved' | 'applied' | 'rejected' | 'cancelled';
  from: MaskedAccount;
  to: MaskedAccount;
  requestedAt: string;
  /** When pay moves to the new account, once it is approved */
  appliesAt: string | null;
  closedAt: string | null;
  reason: string | null;
  /** The name the bank gave for the new account */
  accountName: string | null;
  /** When their name on SparkPay last changed, if that was recent */
  nameChangedAt: string | null;
  /** False while no email about the approval went out. Pay waits for it. */
  employeeTold: boolean;
};

/** Someone an employee named, on their own profile (M06-01) */
export type ContactPerson = {
  name: string;
  relationship: string;
  phone: string;
};

export type MaritalStatus = 'single' | 'married' | 'divorced' | 'widowed';

export type EducationLevel =
  | 'secondary'
  | 'ond_nce'
  | 'degree_hnd'
  | 'masters'
  | 'doctorate'
  | 'professional'
  | 'other';

/** The employee's highest education, one record (M06-10) */
export type Education = {
  level: EducationLevel;
  school: string | null;
  course: string | null;
  /** YYYY-MM */
  finishedOn: string | null;
};

export type PersonalDetails = {
  address: string | null;
  nextOfKin: ContactPerson[];
  emergencyContact: ContactPerson | null;
  // M06-10: only HR and the employee see these. An older server leaves
  // them out, and then they are not shown at all.
  /** YYYY-MM-DD */
  dateOfBirth?: string | null;
  maritalStatus?: MaritalStatus | null;
  nationality?: string | null;
  stateOfResidence?: string | null;
  personalEmail?: string | null;
  education?: Education | null;
};

/** What an employee asked HR to change on their record (M06-02) */
export type ProfileChange = {
  id: string;
  status: 'pending' | 'approved' | 'rejected' | 'cancelled' | 'failed';
  /** in full while it has to be decided, masked after */
  changes: { field: string; from: string | null; to: string }[];
  comment: string | null;
  createdAt: string;
  decidedAt: string | null;
};

/** Letters and policies (M06-03) */
export type HrDocumentKind = 'policy' | 'letter';

export type HrDocument = {
  id: string;
  kind: HrDocumentKind;
  title: string;
  mustAcknowledge: boolean;
  /** YYYY-MM-DD */
  dueDate: string | null;
  sharedAt: string;
  /** Who a letter is for; null for a policy, which is for everyone */
  employee: ProfilePerson | null;
  completion: { total: number; confirmed: number };
};

export type HrDocumentDetails = HrDocument & {
  teams: { department: string | null; total: number; confirmed: number }[];
};

export type HrDocumentPerson = ProfilePerson & {
  department: string | null;
  openedAt: string | null;
  acknowledgedAt: string | null;
};

export type ShareHrDocumentInput = {
  kind: HrDocumentKind;
  title: string;
  employeeId?: string;
  mustAcknowledge: boolean;
  /** YYYY-MM-DD */
  dueDate?: string;
  filename: string;
  /** The file as a data URI */
  data: string;
};

/** Documents HR has asked employees to upload (M06-09) */
export type UploadRequestState = 'waiting' | 'overdue' | 'uploaded';

export type UploadRequest = {
  id: string;
  title: string;
  note: string | null;
  /** YYYY-MM-DD */
  dueDate: string;
  state: UploadRequestState;
  requestedAt: string;
  uploadedAt: string | null;
  employee: ProfilePerson | null;
};

export type CreateUploadRequestsInput = {
  employeeIds: string[];
  title: string;
  note?: string;
  /** YYYY-MM-DD */
  dueDate: string;
};

/** Letter templates and letters (M06-05) */
export type LetterBlock = {
  type: 'heading' | 'paragraph' | 'list';
  /** A heading or paragraph */
  text?: string;
  /** A list */
  items?: string[];
};

export type LetterTemplateKind =
  | 'offer'
  | 'contract'
  | 'confirmation'
  | 'promotion'
  // sent only from the exit checklist (M07-04)
  | 'reference'
  | 'other';

export type LetterTemplateInput = {
  kind: LetterTemplateKind;
  name: string;
  blocks: LetterBlock[];
};

export type LetterTemplate = LetterTemplateInput & {
  id: string;
  updatedAt: string;
};

export type LetterField = { field: string; label: string };

export type LetterTemplateOptions = {
  fields: LetterField[];
  starters: LetterTemplateInput[];
  /** Whether offers can be sent to people outside the company (M07-05) */
  offers?: boolean;
};

export type LetterStatus =
  | 'draft'
  | 'awaiting_company'
  | 'sent'
  | 'viewed'
  | 'signed'
  | 'declined'
  | 'cancelled'
  | 'expired';

export type LetterAction = 'send' | 'remind' | 'cancel' | 'replace';

export type LetterOrder = 'company_first' | 'employee_first';

export type Letter = {
  id: string;
  title: string;
  status: LetterStatus;
  source: 'written' | 'upload';
  employee: ProfilePerson | null;
  /** Who an offer is for; they may not be an employee yet (M07-05) */
  candidate?: Pick<ProfilePerson, 'firstname' | 'lastname'> | null;
  version: number;
  /** YYYY-MM-DD, the last day to sign */
  signBy: string | null;
  /** The last email about it did not go out */
  emailFailed: boolean;
  /** Why a letter sent with many others did not go out (M06-08) */
  notSentReason: string | null;
  createdAt: string;
  updatedAt: string;
};

export type LetterContent = {
  blocks: {
    type: LetterBlock['type'];
    lines: { text: string; bold: boolean; missing: boolean }[][];
  }[];
  missing: LetterField[];
  unknownFields: string[];
};

export type LetterDetails = Letter & {
  blocks: LetterBlock[];
  content: LetterContent;
  /** False while something is missing */
  ready: boolean;
  /** What can be done next (M06-06) */
  actions: LetterAction[];
  signatory: LetterPerson | null;
  order: LetterOrder | null;
  sentAt: string | null;
  viewedAt: string | null;
  /** YYYY-MM-DD */
  remindedOn: string | null;
  declineReason: string | null;
  signers: { party: LetterParty; signedAt: string | null }[];
  /** You are the one who signs it for the company now (M06-04) */
  canSign: boolean;
  offer?: Offer | null;
};

export type LetterParty = 'company' | 'employee';

/** Where the one-time code went, and what the signer agrees to */
export type SigningCode = {
  sentTo: string;
  expiresAt: string;
  consent: string;
};

export type LetterSignature = { name: string; consent: boolean; code: string };

/** Whether a copy is, byte for byte, the letter everyone signed (M06-07) */
export type FingerprintCheck = { matches: boolean; sha256: string };

/** What an offer says about the candidate. The new hire is made from it. */
export type OfferCandidate = {
  firstname: string;
  lastname: string;
  email: string;
  /** Naira a month */
  salary: number;
  jobTitle?: string;
  department?: string;
  location?: string;
  employmentType?: EmploymentType;
  /** YYYY-MM-DD */
  startDate?: string;
};

export type Offer = OfferCandidate & {
  /** Signed by both, and nobody has been added from it yet */
  canHire: boolean;
  hired: boolean;
};

/** From a template, or a finished PDF with a title */
export type StartOfferInput = {
  candidate: OfferCandidate;
  templateId?: string;
  title?: string;
  filename?: string;
  data?: string;
};

export type LetterPerson = { id: string; firstname: string; lastname: string };

export type SendLetterInput = {
  signatoryId: string;
  order: LetterOrder;
  /** YYYY-MM-DD */
  signBy: string;
};

export type SendManyInput = SendLetterInput & {
  templateId: string;
  employeeIds: string[];
  key: string;
};

/** Counted from the letters themselves (M06-08) */
export type LetterCounts = {
  total: number;
  byStatus: Record<LetterStatus, number>;
  notSent: number;
};

export type LetterBatch = LetterCounts & {
  id: string;
  title: string;
  order: LetterOrder;
  /** YYYY-MM-DD */
  signBy: string;
  createdAt: string;
  /** Letters are still going out */
  working: boolean;
};

export type LetterHistory = {
  versions: {
    id: string;
    version: number;
    status: LetterStatus;
    createdAt: string;
  }[];
  events: {
    version: number;
    type:
      | 'sent'
      | 'viewed'
      | 'code_verified'
      | 'signed'
      | 'declined'
      | 'cancelled'
      | 'replaced'
      | 'expired';
    by: 'company' | 'employee' | 'system';
    /** Who it was sent to, or whose code or signature it is */
    party: LetterParty | null;
    at: string;
  }[];
};

export type UploadLetterInput = {
  employeeId: string;
  title: string;
  filename: string;
  /** The PDF as a data URI */
  data: string;
};

// M12-01: Ask HR
export type TicketTopic = 'pay' | 'leave' | 'documents' | 'grievance' | 'other';
export type TicketStatus =
  'new' | 'in_progress' | 'waiting_for_you' | 'answered';
export type TicketReplyStatus = Exclude<TicketStatus, 'new'>;
export type GrievanceStage =
  'received' | 'under_review' | 'hearing' | 'decision';

export type Ticket = {
  id: string;
  topic: TicketTopic;
  subject: string;
  status: TicketStatus;
  /** A grievance only */
  stage: GrievanceStage | null;
  createdAt: string;
  lastMessageAt: string;
  dueAt: string;
  firstRespondedAt: string | null;
  helpful: boolean | null;
  overdue: boolean;
  employee: ProfilePerson | null;
  assignedTo: { id: string; name: string } | null;
};

export type TicketMessage = {
  id: string;
  from: 'employee' | 'hr';
  /** First name of the administrator who wrote it */
  author: string | null;
  body: string;
  /** A private note the employee never sees */
  note: boolean;
  file: { id: string; filename: string } | null;
  at: string;
};

export type TicketDetails = Ticket & { messages: TicketMessage[] };

/** Everything about one request, for a legal review. Names are full names. */
export type TicketExport = Omit<TicketDetails, 'assignedTo'> & {
  company: string;
  assignedTo: string | null;
  /** A grievance only, oldest first */
  stages: { stage: GrievanceStage; by: string | null; at: string }[];
  exportedAt: string;
  exportedBy: string | null;
};

export type TicketFigures = {
  open: number;
  overdue: number;
  last30Days: {
    received: number;
    medianFirstResponseHours: number | null;
    rated: number;
    helpful: number;
  };
};

export type TimeProjectInput = {
  name: string;
  /** Empty when the work is not for a client */
  client: string;
  billable: boolean;
};

export type TimeProject = TimeProjectInput & { id: string; archived: boolean };

/** What a group of staff uses to record time */
export type TimeMode = 'clock_in' | 'tracker' | 'both';

type TimeSettingsBase = {
  reminderHours: number;
  stopHours: number;
  requireName: boolean;
  requireProject: boolean;
  tags: string[];
};

export type TimeSettings = TimeSettingsBase & {
  groups: { id: string; name: string; mode: TimeMode }[];
};

export type TimeSettingsInput = TimeSettingsBase & {
  groupModes: { group: string; mode: TimeMode }[];
};

export type TimesheetStatus =
  'open' | 'submitted' | 'approved' | 'returned' | 'reopened';

export type TimesheetWeek = {
  /** Its Monday, YYYY-MM-DD */
  week: string;
  timesheets: {
    /** null until it is handed in for the first time */
    id: string | null;
    employee: ApprovalPerson;
    status: TimesheetStatus;
    submittedAt: string | null;
    totalSeconds: number;
  }[];
};

export type TimesheetEntry = {
  id: string;
  name: string;
  project: { name: string; client: string } | null;
  tags: string[];
  startedAt: string;
  endedAt: string | null;
  clockOff: boolean;
  edits: {
    at: string;
    change: 'added' | 'changed' | 'split';
    reason: string;
  }[];
};

export type EmployeeTimesheet = {
  id: string;
  employee: ApprovalPerson;
  week: string;
  status: TimesheetStatus;
  /** From whoever decided it, or why it was reopened */
  comment: string | null;
  totalSeconds: number;
  days: { date: string; seconds: number }[];
  entries: TimesheetEntry[];
};

export type LiveTimers = {
  timers: {
    employee: ApprovalPerson;
    name: string;
    project: { name: string; client: string } | null;
    status: 'running' | 'paused';
    startedAt: string;
    workedSeconds: number;
  }[];
};

export type TimeReport = {
  from: string;
  to: string;
  totalSeconds: number;
  billableSeconds: number;
  /** From timers left on, until the employee says when they finished */
  unconfirmedSeconds: number;
  byEmployee: {
    employee: ApprovalPerson;
    seconds: number;
    billableSeconds: number;
  }[];
  byProject: { project: TimeReportProject | null; seconds: number }[];
  /** null is time for no client */
  byClient: {
    client: string | null;
    seconds: number;
    billableSeconds: number;
  }[];
  /** Weeks that have ended and were not handed in */
  missing: {
    employee: ApprovalPerson;
    week: string;
    status: TimesheetStatus;
    seconds: number;
  }[];
};

type TimeReportProject = Omit<TimeProject, 'archived'>;

/** M03-01: what one unit of a claim is, and so how it is priced. */
export type ClaimBasis = 'hourly' | 'per_day' | 'per_night' | 'per_km';
/** The dates a claim type can be used on. */
export type ClaimDayRule = 'any' | 'working_day' | 'rest_day' | 'public_holiday';

/** Who can use a claim type. */
export type ClaimAppliesTo = {
  scope: 'all' | 'groups' | 'named';
  departments: string[];
  locations: string[];
  employmentTypes: EmploymentType[];
  employeeIds: string[];
};

export type ClaimTypeInput = {
  name: string;
  /** hourly only: 2 is twice the hourly rate */
  multiplier?: number;
  /** every other basis */
  rateKobo?: number;
  days: ClaimDayRule;
  taxable: boolean;
  monthlyCapKobo: number | null;
  appliesTo: ClaimAppliesTo;
};

export type ClaimType = Required<
  Omit<ClaimTypeInput, 'multiplier' | 'rateKobo'>
> & {
  id: string;
  basis: ClaimBasis;
  multiplier: number | null;
  rateKobo: number | null;
  status: 'active' | 'archived';
  /** the people named in `appliesTo` */
  people: { id: string; firstname: string | null; lastname: string | null }[];
};

/** M03-02: something staff can claim back. Never taxable. */
export type ExpenseCategoryInput = {
  name: string;
  claimLimitKobo: number | null;
  /** for one person */
  monthlyLimitKobo: number | null;
  /** above this a receipt is needed; 0 is always */
  receiptAboveKobo: number;
};

export type ExpenseCategory = ExpenseCategoryInput & {
  id: string;
  status: 'active' | 'archived';
};

/** M03-04 */
export type ClaimState = 'submitted' | 'approved' | 'rejected' | 'withdrawn';

/** What whoever decides must look at. */
export type ClaimFlag =
  | 'over_monthly_limit'
  | 'over_claim_limit'
  | 'duplicate_receipt'
  | 'duplicate_details';

/** M03-05: where an approved claim is on its way to pay. */
export type ClaimPay =
  | { state: 'waiting'; month: null; year: null }
  /** `month` in words: December */
  | { state: 'posted' | 'paid'; month: string; year: number };

type ClaimTotals = {
  people: number;
  workKobo: number;
  expensesKobo: number;
  paidKobo: number;
};

/** Approved claims of one month, by department (M03-05). */
export type ClaimReport = ClaimTotals & {
  /** YYYY-MM */
  month: string;
  departments: (ClaimTotals & { department: string | null })[];
};

/** One claim an employee sent, priced on that day. */
export type EmployeeClaim = {
  id: string;
  kind: 'work' | 'expense';
  /** of the claim type or the expense category */
  name: string;
  /** null for an expense */
  basis: ClaimBasis | null;
  lines: {
    /** YYYY-MM-DD */
    date: string;
    quantity: number;
    amountKobo: number;
    holiday: string | null;
  }[];
  amountKobo: number;
  /** one hour before the multiplier */
  hourlyRateKobo: number | null;
  multiplier: number | null;
  rateKobo: number | null;
  note: string;
  file: { id: string; filename: string } | null;
  /** sent without a receipt, with their word for it */
  declared: boolean;
  flags: ClaimFlag[];
  status: ClaimState;
  createdAt: string;
  decidedAt: string | null;
  comment: string | null;
  employee: ApprovalPerson | null;
  taxable: boolean;
  monthlyLimitKobo: number | null;
  claimLimitKobo: number | null;
  /** null until it is approved */
  pay: ClaimPay | null;
};

export type EmployeeClaimDetails = EmployeeClaim & {
  waitingOn: ApprovalStepKind | null;
  /** the line manager who sent it for them */
  sentBy: ApprovalPerson | null;
  /** the claims the duplicate flags are about */
  duplicates: EmployeeClaim[];
};

export type ClaimSettings = {
  /** null until the employer sets it */
  monthlyHours: number | null;
};

/** A company holiday (F-08b). */
export type CompanyHoliday = { id: string; date: string; name: string };

export type TicketSettings = {
  /** Working days */
  responseDays: number;
  /** Administrator ids */
  grievanceHandlers: string[];
};

/** Anonymous reports (M12-02). Days only: there is never a time or a name. */
export type SpeakUpConcern =
  'conduct' | 'harassment' | 'fraud' | 'safety' | 'other';
export type SpeakUpReplyStatus = 'in_progress' | 'waiting_for_you' | 'closed';
export type SpeakUpStatus = 'new' | SpeakUpReplyStatus;

export type SpeakUpReport = {
  id: string;
  concern: SpeakUpConcern;
  status: SpeakUpStatus;
  receivedOn: string;
  lastMessageOn: string;
  /** Sent to the independent contact, so nobody else sees it. */
  toContact: boolean;
};

export type SpeakUpReportDetails = SpeakUpReport & {
  messages: {
    from: 'reporter' | 'hr';
    author: string | null;
    body: string;
    note: boolean;
    on: string;
  }[];
};

export type SpeakUpReplyInput = {
  message: string;
  status: SpeakUpReplyStatus;
};

export type SpeakUpSettings = {
  /** Administrator id */
  contact: string | null;
};

export type TicketReplyInput = {
  message: string;
  status: TicketReplyStatus;
  /** The file as a data URI */
  file?: { filename: string; data: string };
};

// M04-01 leave policies

export type LeaveType =
  | 'annual'
  | 'sick'
  | 'maternity'
  | 'paternity'
  | 'compassionate'
  | 'study'
  | 'unpaid'
  | 'custom';

export type LeavePolicyRules = {
  name: string;
  type: LeaveType;
  paid: boolean;
  /** Whole or half days */
  daysPerYear: number;
  /** How the days are earned; the sums are done by balances (M04-02) */
  earning: 'upfront' | 'monthly';
  newJoiners: 'prorate' | 'full';
  carryOver: { maxDays: number; expiresAfterMonths: number | null };
  countDays: 'working' | 'calendar';
  minNoticeDays: number;
  /** Null means no limit */
  maxConsecutiveDays: number | null;
  halfDays: boolean;
  needsApproval: boolean;
  minServiceMonths: number;
  appliesTo: {
    scope: 'all' | 'groups' | 'named';
    departments: string[];
    locations: string[];
    employmentTypes: EmploymentType[];
    employeeIds: string[];
  };
  /** M04-07: optional, so policies saved before it still read */
  whoGender?: WhoGender;
  askCover?: CoverAsk;
  document?: DocumentRule;
  /** null: no reminder */
  remindAfterHours?: number | null;
  allowBelowZero?: boolean;
  /** Days below zero allowed; set when allowBelowZero is on */
  belowZeroLimit?: number | null;
};

// M04-07 leave rebuild: who can take it, cover and documents
export type WhoGender = 'everyone' | 'women' | 'men';
export type CoverAsk = 'no' | 'optional' | 'required';
export type DocumentNeed = 'optional' | 'required';
export type Gender = 'female' | 'male';

export type DocumentRule = {
  need: DocumentNeed;
  /** Required only when the leave is longer than this; 0 means always */
  afterDays: number;
  /** "I do not have it yet" is allowed */
  allowLater: boolean;
  /** Work days after the day they are back that a later document is due */
  laterWorkDays: number;
};

/** Short words for the policies table, written by the server. */
export type PolicyListWords = {
  days: string;
  who: string;
  carryOver: string;
  asksFor: string;
};

export type MissingGenderPerson = ApprovalPerson & {
  /** null when they have no employment profile yet */
  profileId: string | null;
};

export type LeaveRulesFile = {
  id: string;
  filename: string;
  size: number;
  uploadedAt: string;
  uploadedBy: ApprovalPerson | null;
  replacedAt: string | null;
};

export type LeaveRules = {
  current: LeaveRulesFile | null;
  /** Newest first, the current one left out */
  history: LeaveRulesFile[];
};

export type LeaveFileLink = {
  id: string;
  kind: string;
  filename: string;
  mime: string;
  size: number;
  createdAt: string;
  url: string;
  expiresAt: string;
};

export type UploadFile = { filename: string; data: string };

/** A leave policy in plain words, as employees read it (M04-06). */
export type LeavePolicyDescription = {
  /** What the leave is for; null when its name says it */
  about: string | null;
  rules: string[];
};

/** A suggested policy, with its plain words */
export type LeavePolicySuggestion = LeavePolicyRules & {
  description?: LeavePolicyDescription;
};

/** Where leave from a first day uses up the days left (M04-06) */
export type LeaveEnd = {
  /** null when no days are left */
  lastDay: string | null;
  days: number;
  endsMidday: boolean;
  notCounted: string[];
  available: number;
  limit: 'available' | 'longest';
};

export type LeavePolicy = LeavePolicyRules & {
  id: string;
  description?: LeavePolicyDescription;
  status: 'active' | 'archived';
  /** Used by a balance: it can be archived but not deleted */
  inUse: boolean;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /** M04-07 */
  listWords?: PolicyListWords;
  /** Staff the other rules match whose gender is empty */
  peopleWithoutGender?: number;
};

export type LeavePolicyStatusFilter = 'active' | 'archived' | 'all';

export type LeavePolicyEmployee = {
  id: string;
  firstname: string;
  lastname: string;
  eligibility: {
    minServiceMonths: number;
    eligibleFrom: string | null;
    startDateMissing: boolean;
  };
};

// M04-02 to M04-04 leave requests, balances and the calendar

export type LeaveDates = {
  /** YYYY-MM-DD, both included */
  from: string;
  to: string;
  /** Only the afternoon of the first day */
  startsMidday: boolean;
  /** Only the morning of the last day */
  endsMidday: boolean;
};

export type LeaveRequestStatus =
  'pending' | 'approved' | 'rejected' | 'cancelled';

export type UnpaidLeaveMonth = {
  /** Such as 2027-04 */
  month: string;
  days: number;
  daysInMonth: number;
  amountKobo: number;
};

/** Worked out from the status and the dates, never saved (M04-09) */
export type LeavePhase =
  | 'waiting'
  | 'approved'
  | 'away_now'
  | 'finished'
  | 'not_approved'
  | 'cancelled';

export type LeaveFileView = {
  id: string;
  filename: string;
  mime: string;
  size: number;
  createdAt: string;
  /** False for a viewer who may only see that it was added */
  canOpen: boolean;
};

export type LeaveDocumentView = {
  need: DocumentNeed;
  required: boolean;
  status: 'added' | 'not_added' | 'late';
  later: boolean;
  dueOn: string | null;
  /** null for someone who may only see the status */
  files: LeaveFileView[] | null;
  count: number;
  canAdd: boolean;
  canRemind: boolean;
  remindedOn: string | null;
  words: {
    label: string;
    who: string;
    statusText: string;
    dueText: string | null;
    approveHint?: string | null;
  };
};

export type LeaveProgressStep = {
  kind: 'sent' | 'manager' | 'hr' | 'administrator' | 'outcome';
  status:
    | 'done'
    | 'approved'
    | 'rejected'
    | 'skipped'
    | 'waiting'
    | 'to_come'
    | 'cancelled';
  label: string;
  role: string | null;
  hint: string | null;
  at: string | null;
  person: ApprovalPerson | null;
  forPerson: ApprovalPerson | null;
  comment: string | null;
};

export type LeaveWaitingFor = {
  kind: 'manager' | 'hr' | 'administrator';
  person: ApprovalPerson | null;
  you: boolean;
  text: string;
} | null;

export type LeaveLeftAfter = {
  days: number;
  of: number;
  year: number;
  text: string;
};

export type LeaveCoverView = {
  person: ApprovalPerson;
  atWork: boolean;
  text: string;
} | null;

export type LeaveOtherAway = {
  person: ApprovalPerson;
  department: string | null;
  from: string;
  to: string;
  text: string;
};

export type LeaveManagerAway = { manager: ApprovalPerson; until: string } | null;

/** M04-12: the leave allowance that comes with one request. */
export type LeaveAllowanceOnRequest = {
  state: 'expected' | 'waiting' | 'posted' | 'paid';
  amountKobo: number | null;
  month: string | null;
  year: number | null;
  /** for the employee: "your" */
  words: string;
  /** the same sentence for HR: "their". Older servers leave it out. */
  hrWords?: string;
};

export type LeaveAllowanceAmountType = 'percent' | 'fixed';
export type LeaveAllowanceTrigger = 'leave' | 'month';
export type LeaveAllowanceProbation = 'not_paid' | 'after_confirmation';

export type LeaveAllowanceSettings = {
  enabled: boolean;
  amountType: LeaveAllowanceAmountType;
  percent: number;
  fixedAmountKobo: number | null;
  trigger: LeaveAllowanceTrigger;
  minWorkingDays: number;
  month: number | null;
  probation: LeaveAllowanceProbation;
  /** How many on annual leave have no basic pay set */
  peopleWithoutBasic: number;
  words: {
    tax: string;
    statutory: string;
    pensionContracts: string;
    noBasic: string;
  };
};

export type LeaveAllowanceSettingsInput = {
  enabled: boolean;
  amountType: LeaveAllowanceAmountType;
  percent?: number;
  fixedAmountKobo?: number;
  trigger: LeaveAllowanceTrigger;
  minWorkingDays?: number;
  month?: number;
  probation: LeaveAllowanceProbation;
};

export type LeaveAllowanceState =
  | 'none'
  | 'waiting'
  | 'posted'
  | 'paid'
  | 'skipped'
  | string;

export type LeaveAllowanceDuePerson = {
  employee: ApprovalPerson;
  state: LeaveAllowanceState;
  /** months worked in the year, out of 12 */
  months: number;
  amountKobo: number | null;
  problem: string | null;
  problemText: string | null;
};

export type LeaveAllowanceDue = {
  year: number;
  /** 1 November to 31 December of the year */
  canDecide: boolean;
  /** YYYY-11-01 */
  opensOn: string;
  people: LeaveAllowanceDuePerson[];
};

export type LeaveAllowanceDecision = {
  employee: ApprovalPerson;
  year: number;
  state: LeaveAllowanceState;
  amountKobo: number | null;
  month: string | null;
  payYear: number | null;
  problem: string | null;
  problemText: string | null;
};

export type LeaveRecordedBy = { name: string; role: 'hr' | 'manager' };

export type LeaveRequest = LeaveDates & {
  id: string;
  policyId: string;
  policyName: string;
  type: LeaveType;
  paid: boolean;
  days: number;
  note: string | null;
  status: LeaveRequestStatus;
  onBehalf: boolean;
  /**
   * chore-leave-polish: who recorded it for the employee; null when they
   * sent it themselves. Older servers leave it out.
   */
  recordedBy?: LeaveRecordedBy | null;
  comment: string | null;
  decidedAt: string | null;
  createdAt: string;
  employee: (ApprovalPerson & { department?: string | null }) | null;
  /** M04-09: the server fills these; older answers may leave them out */
  phase?: LeavePhase;
  approvalId?: string | null;
  backOn?: string;
  backMidday?: boolean;
  lengthText?: string;
  /** HR may change the dates now */
  canChangeDates?: boolean;
  backText?: string;
  cover?: ApprovalPerson | null;
  document?: LeaveDocumentView;
  waitingFor?: LeaveWaitingFor;
  approvedSteps?: number;
  totalSteps?: number;
  canDecide?: boolean;
  reminder?: { lastOn: string | null; sentToday: boolean };
  managerAway?: LeaveManagerAway;
  /** Detail only */
  progress?: LeaveProgressStep[];
  leftAfter?: LeaveLeftAfter | null;
  allowance?: {
    yearly: number;
    carriedOver: number;
    adjusted: number;
    year: number;
    text: string;
  };
  /** M04-12: only when the viewer can see pay */
  leaveAllowance?: LeaveAllowanceOnRequest | null;
  coverView?: LeaveCoverView;
  othersAway?: LeaveOtherAway[];
  othersAwayText?: string | null;
  /** Unpaid leave that SparkPay takes off pay, or null (M04-05) */
  pay?: {
    months: UnpaidLeaveMonth[];
    /** What is in pay now */
    takenKobo: number;
    problem: LeavePayProblem | null;
  } | null;
};

export type LeavePayProblem =
  | 'payroll_started'
  | 'payroll_waiting'
  | 'in_two_payrolls'
  | 'left_out'
  | 'paid_in_parts'
  | 'not_all_taken'
  | 'below_zero'
  | 'outside_paid_days'
  | 'not_saved';

/** Unpaid leave that needs HR before a payroll is made */
export type LeavePayWarning = {
  requestId: string;
  employee: ApprovalPerson | null;
  problem: LeavePayProblem;
};

export type RecordLeavePayload = LeaveDates & {
  employeeId: string;
  policyId: string;
  note?: string;
  /** M04-09 */
  coverEmployeeId?: string;
  documents?: UploadFile[];
  documentLater?: boolean;
  /** Counting new dates for this request: its own days are left out */
  requestId?: string;
};

export type LeaveRequestSummary = {
  waiting: number;
  awayToday: number;
  startingSoon: number;
};

export type LeaveColleague = ApprovalPerson & { atWork: boolean };

/** What an upload would save, or saved (M04-09, M04-10). */
export type LeaveUploadCheck = {
  kind: 'leave' | 'balances';
  applied: boolean;
  total: number;
  ready: number;
  skipped: { row: number; reason: string }[];
  errors: { row: number; column?: string; message: string }[];
  rows: {
    row: number;
    employee: ApprovalPerson;
    policyName: string;
    from?: string;
    to?: string;
    days?: number;
    year?: number;
    daysLeft?: number;
    change?: number;
  }[];
  created?: number;
};

export type LeaveUploadKind = 'leave' | 'balances';

/** M04-11 */
export type LeaveStandIn = {
  id: string;
  manager: ApprovalPerson;
  standIn: ApprovalPerson;
  from: string;
  to: string;
  setBy: 'manager' | 'hr';
  leaveRequestId: string | null;
  text: string;
};

export type LeaveManagerAwayRow = {
  manager: ApprovalPerson;
  until: string;
  waiting: number;
};

export type LeaveBalanceChange = {
  at: string;
  policyId: string;
  policyName: string;
  year: number;
  kind:
    | 'adjustment'
    | 'upload'
    | 'leave_booked'
    | 'leave_approved'
    | 'leave_released'
    | 'carried_over'
    | 'lapsed';
  days: number;
  reason: string | null;
  by:
    | ApprovalPerson
    | { kind: 'administrator'; id: string; name: string | null }
    | null;
  requestId: string | null;
  text: string;
};

export type LeaveBalanceSummary = {
  annualUnused: number;
  peopleWithManyLeft: number;
  manyDaysLeft: number;
  /** Only for administrators who can see pay */
  unusedValueKobo?: number;
};

export type LeaveRequestPreview = {
  days: number;
  holidays: { date: string; name: string }[];
  available: number;
  /** Why it cannot be saved, or null */
  problem: string | null;
  teammatesAway: number;
  /** Unpaid leave only */
  pay: {
    months: UnpaidLeaveMonth[];
    totalKobo: number;
    /** False: you take it off by hand */
    comesOffPay: boolean;
  } | null;
  /** M04-08 and M04-09; older answers leave them out */
  askCover?: CoverAsk;
  cover?: LeaveCoverView;
  document?: {
    need: DocumentNeed;
    required: boolean;
    allowLater: boolean;
    dueOnIfLater: string | null;
    words: {
      label: string;
      who: string;
      hint: string | null;
      later: string | null;
    };
  };
  route?: { text: string };
  words?: { length: string; back: string };
  leftAfter?: LeaveLeftAfter | null;
};

export type LeaveBalance = {
  policyId: string;
  name: string;
  type: LeaveType;
  paid: boolean;
  year: number;
  yearly: number;
  earned: number;
  carriedOver: number;
  carryExpiresOn: string | null;
  lapsed: number;
  adjusted: number;
  approved: number;
  pending: number;
  available: number;
  /** M04-10 */
  total?: number;
  used?: number;
  movesToNextYear?: { days: number; useBy: string | null } | null;
  allowBelowZero?: boolean;
  belowZeroLimit?: number | null;
};

/**
 * M04-10: the shapes the redrawn calendar and balances read, asked for with
 * view=people (calendar) and view=rows (balances). Without view the routes
 * keep their older answers.
 */
export type LeavePersonWithDepartment = ApprovalPerson & {
  id: string;
  department?: string | null;
};
export type LeaveCalendarDay = {
  date: string;
  /** The holiday's name */
  holiday?: string;
  workDay: boolean;
  /** Everyone in the filter with approved leave that day, not only this page */
  awayApproved: number;
};
export type LeaveCalendarEntry = LeaveDates & {
  id: string;
  status: 'pending' | 'approved';
  /** The leave's name, such as "Annual leave" */
  label: string;
};
export type LeaveCalendarPerson = {
  employee: LeavePersonWithDepartment;
  entries: LeaveCalendarEntry[];
};
export type LeaveCalendarPage = {
  days: LeaveCalendarDay[];
  /** Only people with leave in the range; waiting first, then by first day */
  people: LeaveCalendarPerson[];
  /** People, not entries */
  total: number;
};
export type LeaveBalanceRow = {
  employee: LeavePersonWithDepartment;
  left: number;
  total: number;
  used: number;
  booked: number;
  carriedOver: number;
  /** Kobo. Annual only, and only for administrators who can see pay */
  value?: number;
};
export type LeaveTypeBalance = {
  policy: { id: string; name: string; type: LeaveType };
  left: number;
  total: number;
  used: number;
  booked: number;
  carriedOver: number;
};

/** Onboarding (M07-01) */
export type OnboardingTaskKind =
  'bank' | 'ids' | 'upload' | 'sign' | 'read' | 'todo';
export type OnboardingOwner = 'employee' | 'company';
export type OnboardingFirstDay = {
  place: string | null;
  /** HH:MM */
  time: string | null;
  askFor: string | null;
  bring: string | null;
};
export type OnboardingTemplateTask = {
  id: string;
  kind: OnboardingTaskKind;
  title: string;
  note: string | null;
  /** days from the start date; before it is negative */
  dueDays: number;
  owner: OnboardingOwner;
  /** the letter template to sign, or the policy to read */
  source: string | null;
};
export type OnboardingTemplate = {
  id: string;
  name: string;
  tasks: OnboardingTemplateTask[];
  firstDay: OnboardingFirstDay;
  updatedAt: string;
};
export type OnboardingTemplateInput = {
  name: string;
  tasks: {
    kind: OnboardingTaskKind;
    title: string;
    note?: string;
    dueDays: number;
    owner: OnboardingOwner;
    source?: string;
  }[];
  firstDay: Partial<OnboardingFirstDay>;
};
export type OnboardingTask = {
  id: string;
  kind: OnboardingTaskKind;
  title: string;
  note: string | null;
  /** YYYY-MM-DD */
  dueDate: string;
  owner: OnboardingOwner;
  state: 'waiting' | 'overdue' | 'done';
  waitingFor: OnboardingOwner | null;
  letterId: string | null;
  doneAt: string | null;
};
export type Onboarding = {
  id: string;
  employee: ProfilePerson | null;
  templateName: string;
  /** YYYY-MM-DD */
  startDate: string;
  firstDay: OnboardingFirstDay;
  /** the colleague who helps them settle in (M07-02) */
  buddy: (ProfilePerson & { active: boolean }) | null;
  tasks: OnboardingTask[];
  progress: { done: number; total: number; overdue: number };
};

/** Check-ins at 30, 60 and 90 days (M07-07) */
export type CheckInSettings = {
  days: number[];
  employeeQuestions: string[];
  managerQuestions: string[];
};
export type CheckInSide = {
  questions: string[];
  /** in the order of the questions; null until they are sent */
  answers: string[] | null;
  answeredAt: string | null;
};
export type OnboardingCheckIns = {
  hasManager: boolean;
  sent: {
    id: string;
    day: number;
    /** YYYY-MM-DD */
    dueOn: string;
    employee: CheckInSide;
    manager: CheckInSide & { by: ProfilePerson | null };
    nextSteps: string | null;
  }[];
  upcoming: { day: number; dueOn: string }[];
};

/** What HR has to chase, for onboarding and for exits (M07-12) */
export type ChecklistOverview<Waiting> = {
  /** people with a step still to do */
  people: number;
  /** of those, who starts or leaves in the next 30 days */
  soon: number;
  latePeople: number;
  /** all of them; the list holds the 100 oldest */
  lateSteps: number;
  late: {
    checklistId: string;
    name: string;
    title: string;
    /** YYYY-MM-DD */
    dueDate: string;
    waitingFor: Waiting;
  }[];
};

/** Probation reviews (M07-08) */
export type ProbationOutcome = 'confirm' | 'extend' | 'end';
export type ProbationSettings = { months: number | null };
export type Probation = {
  id: string;
  person: ProfilePerson | null;
  manager: ProfilePerson | null;
  /** YYYY-MM-DD, the review date */
  endsOn: string;
  status: 'active' | 'confirmed' | 'ended';
  extensions: { from: string; to: string; reason: string }[];
  recommendation: {
    outcome: ProbationOutcome;
    extendTo: string | null;
    note: string | null;
    by: ProfilePerson | null;
    at: string;
  } | null;
  decidedAt: string | null;
  letter: { id: string; status: string } | null;
  /** false on your own probation */
  canDecide: boolean;
};
export type DecideProbationInput = {
  outcome: ProbationOutcome;
  extendTo?: string;
  reason?: string;
  templateId?: string;
};

/** Exit checklists (M07-03) */
export type ExitReason =
  'resignation' | 'termination' | 'end_of_contract' | 'other';
export type ExitOwnerKind = 'leaver' | 'manager' | 'administrator';
/** 'access' is an account or pass to close (M07-09) */
export type ExitTaskKind = 'step' | 'access';
export type ExitTemplate = {
  id: string;
  name: string;
  tasks: {
    id: string;
    kind: ExitTaskKind;
    /** HH:MM, for access */
    dueTime: string | null;
    title: string;
    note: string | null;
    /** days from the last day; before it is negative */
    dueDays: number;
    owner: ExitOwnerKind;
    administrator: string | null;
  }[];
  updatedAt: string;
};
export type ExitOwnerInput = {
  owner: ExitOwnerKind;
  administratorId?: string;
};
export type ExitTemplateInput = {
  name: string;
  tasks: (ExitOwnerInput & {
    kind: ExitTaskKind;
    dueTime?: string;
    title: string;
    note?: string;
    dueDays: number;
  })[];
};
export type ExitTask = {
  id: string;
  kind: ExitTaskKind;
  /** HH:MM, for access */
  dueTime: string | null;
  title: string;
  note: string | null;
  /** YYYY-MM-DD */
  dueDate: string;
  owner: { kind: ExitOwnerKind; name: string };
  /** the signed-in administrator confirms it */
  mine: boolean;
  state: 'waiting' | 'overdue' | 'done';
  doneAt: string | null;
};
export type Exit = {
  id: string;
  employee: { id: string; name: string };
  reason: ExitReason;
  templateName: string;
  /** YYYY-MM-DD */
  lastDay: string;
  tasks: ExitTask[];
  progress: { done: number; total: number; overdue: number };
};
export type ExitPerson = { id: string; name: string };

/** Final pay (G-09). Every amount is in kobo. */
export type FinalPayLine = {
  kind:
    'part_month' | 'unused_leave' | 'notice_paid' | 'severance' | 'notice_owed';
  days: number | null;
  amountKobo: number;
  /** before the one third limit */
  fullAmountKobo: number;
  /** the days of the month, for part_month */
  monthDays?: { from: number; to: number };
  /** not in payroll, so not paid */
  missed?: boolean;
};
export type FinalPayBlock =
  'payroll_started' | 'payroll_cycles' | 'part_month_exists' | 'not_active';
export type FinalPayNote =
  | 'one_off_taxed_monthly'
  | 'low_salary_no_tax'
  | 'pay_changed'
  | 'over_limit'
  | 'lines_missed';
export type FinalPay = {
  status: 'draft' | 'posting' | 'confirmed' | 'removing' | 'paid';
  period: { month: string; year: number };
  /** YYYY-MM-DD */
  lastDay: string;
  dailyRateKobo: number;
  lines: FinalPayLine[];
  totals: {
    salaryKobo: number;
    extrasKobo: number;
    taxKobo: number;
    otherStatutoryKobo: number;
    deductionsKobo: number;
    netKobo: number;
    limitKobo: number;
  } | null;
  blocked: FinalPayBlock | null;
  notes: FinalPayNote[];
  paidAt: string | null;
  /** M04-12: whether leave allowance was paid this year, to read only */
  leaveAllowance?: {
    year: number;
    state: string;
    paid: boolean;
    inPay: boolean;
    amountKobo: number | null;
    month: string | null;
    text: string;
  } | null;
};
export type FinalPayInput = {
  unusedLeaveDays?: number;
  noticeDaysPaid?: number;
  noticeDaysOwed?: number;
  contractAllowsNotice?: boolean;
  severanceKobo?: number;
};

/** What payroll paid a leaver, to be signed (M07-04). */
export type StatementLine = {
  label: string;
  detail: string | null;
  amountKobo: number;
};
export type FinalPayStatement = {
  state:
    | 'not_confirmed'
    | 'waiting_for_payroll'
    | 'signing_off'
    | 'ready'
    | 'sent';
  figures: {
    payments: {
      payDate: string | null;
      lines: StatementLine[];
      netKobo: number;
    }[];
    netKobo: number;
    /** confirmed, and in no payroll */
    notPaid: StatementLine[];
  } | null;
  request: {
    letterId: string;
    status: LetterStatus;
    /** YYYY-MM-DD */
    signBy: string | null;
    companySignedAt: string | null;
    leaverSignedAt: string | null;
  } | null;
};

export type ReferenceLetter = {
  state: 'none' | 'draft' | 'waiting' | 'released';
  blocks: LetterBlock[];
  content: LetterContent | null;
  /** it is released when this is 0 */
  stepsLeft: number;
  releasedAt: string | null;
  templates: { id: string | null; name: string; blocks: LetterBlock[] }[];
  fields: LetterField[];
};

/** Staff loans (M16). Every amount is in kobo. */
export type StaffLoanStatus =
  | 'requested'
  | 'approved'
  | 'signed'
  | 'active'
  | 'paused'
  | 'closed'
  | 'written_off'
  | 'declined'
  | 'cancelled';
/** A payroll month: { month: 'April', year: 2027 } */
export type LoanPeriod = { month: string; year: number };
export type LoanScheduleLine = {
  number: number;
  period: LoanPeriod;
  amountKobo: number;
  balanceAfterKobo: number;
};
export type StaffLoan = {
  id: string;
  employeeId: string;
  employee: ProfilePerson;
  status: StaffLoanStatus;
  origin: 'request' | 'hr' | 'import';
  principalKobo: number;
  instalmentKobo: number;
  startPeriod: LoanPeriod;
  /** changes with the terms of a request; missing on an older server */
  termsVersion?: number;
  /** null when nothing is left to repay */
  expectedEndPeriod: LoanPeriod | null;
  reason: string | null;
  imported: { originalKobo: number; startedOn: string } | null;
  /** waiting for the employee's signature */
  proposedTerms: {
    id: string;
    instalmentKobo: number;
    months: number;
    note: string | null;
  } | null;
  balanceKobo: number;
  paidOutKobo: number;
  repaidKobo: number;
  repaymentsMade: number;
  nextRepayment: LoanScheduleLine | null;
  createdAt: string;
};
export type StaffLoanDetails = StaffLoan & {
  schedule: { planned: LoanScheduleLine[]; remaining: LoanScheduleLine[] };
  /** null when nothing waits for a signature */
  agreement: StaffLoanAgreement | null;
};
export type StaffLoanAgreement = {
  /** false while signing is off for the company */
  available: boolean;
  /** the letter to sign; null until it is sent */
  requestId: string | null;
  status: string | null;
  signBy: string | null;
  companySigned: boolean;
};
export type StaffLoanTerms = {
  principalKobo: number;
  instalmentKobo: number;
  startMonth: string;
  startYear: number;
};
/** What HR sees beside a request. */
export type StaffLoanReview = {
  usualNetPayKobo: number | null;
  otherDeductionsKobo: number;
  limitKobo: number;
  shareOfPay: number | null;
  problems: string[];
  warnings: string[];
  earlierLoans: {
    id: string;
    status: StaffLoanStatus;
    principalKobo: number;
  }[];
  needsSecondApprover: boolean;
  approval: ApprovalRequest | null;
};
export type StaffLoanPolicy = {
  maxPrincipalKobo: number | null;
  minTermMonths: number;
  maxTermMonths: number;
  deductionLimit: { numerator: number; denominator: number };
  minServiceMonths: number;
  oneOpenLoanPerEmployee: boolean;
  secondApproverAboveKobo: number | null;
};
export type StaffLoanPayout = {
  payout: {
    method: 'next_payroll' | 'outside' | 'wallet';
    state:
      | 'waiting'
      | 'pending'
      | 'releasing'
      | 'paid'
      | 'cancelled'
      | 'released';
    period: LoanPeriod | null;
    endedReason: string | null;
  } | null;
  /** why it is not paid yet */
  waiting: string | null;
  /** loans are paid from the SparkPay wallet, the only way to offer */
  paysFromWallet?: boolean;
  /** SparkPay's charge on top: for this payout, or for the next one */
  feeKobo?: number;
  /** what to add to the wallet first, when that is known */
  shortKobo?: number | null;
  /** of a big loan sent in parts: what arrived, and what was refused */
  partPaidKobo?: number;
  partRefusedKobo?: number;
  paidOut?: boolean;
};
export type StaffLoanEntry = {
  id: string;
  type: 'payout' | 'repayment' | 'early_repayment' | 'adjustment' | 'write_off';
  /** negative when it lowers the balance */
  deltaKobo: number;
  balanceAfterKobo: number;
  period: LoanPeriod | null;
  note: string | null;
  occurredAt: string;
};
export type StaffLoanSummary = {
  period: LoanPeriod;
  runningLoans: number;
  outstandingKobo: number;
  dueThisMonthKobo: number;
  takenThisMonthKobo: number;
  missed: {
    months: number;
    amountKobo: number;
    latest: {
      loanId: string;
      employee: ProfilePerson;
      period: LoanPeriod;
      amountKobo: number;
      reason: string | null;
    }[];
  };
};
/** What happened to one payroll month. */
export type StaffLoanMonth = {
  period: LoanPeriod;
  state:
    | 'posting'
    | 'posted'
    | 'held'
    | 'releasing'
    | 'released'
    | 'taken'
    | 'missed'
    | 'skipped';
  amountKobo: number;
  wantedKobo: number;
  takenKobo: number | null;
  overtakenKobo: number;
  takenMoreThanOnce: boolean;
  reason: string | null;
};
export type StaffLoanChange = {
  loan: StaffLoan;
  /** payrolls that already hold a repayment, so it will be taken */
  stillInPayroll: LoanPeriod[];
};
export type StaffLoanImportRow = {
  email?: string;
  employeeId?: string;
  originalKobo: number;
  balanceKobo: number;
  instalmentKobo: number;
  startMonth: string;
  startYear: number;
  /** YYYY-MM-DD */
  startedOn: string;
};
export type StaffLoanImportResult = {
  row: number;
  ok: boolean;
  loanId: string | null;
  problems: string[];
  warnings: string[];
};
export type StaffLoanOutstanding = {
  totalKobo: number;
  inPayrollKobo: number;
  loans: { loanId: string; balanceKobo: number }[];
};

/** What a person can open after logging in. */
export type Workspaces = {
  employer: {
    id: string;
    selected: boolean;
    company: { id: string; name: string };
  }[];
  employee: {
    id: string;
    status: string;
    company: { id: string; name: string };
  }[];
};

/** B-04: the HR modules a plan can open. */
export type HrModuleKey =
  | 'approvals'
  | 'askHr'
  | 'documents'
  | 'loans'
  | 'leave'
  | 'onboarding'
  | 'speakUp'
  | 'timeTracker'
  | 'claims';

/** True for the modules this company can open. */
export type HrModules = Partial<Record<HrModuleKey, boolean>>;

/** L-05: which staff see a feature. `off` is nobody. */
export type FeatureAudience = 'everyone' | 'groups' | 'off';

export type StaffFeature = {
  feature: string;
  audience: FeatureAudience;
  groups: { id: string; name: string }[];
};

/** What the company asked SparkPay for, while that waits for an answer. */
export type HrSuiteRequest = {
  requestedAt: string | null;
  /** Left out by a server that can only be asked for the whole HR Suite. */
  features?: string[];
  /** The price agreed for each feature the company added. */
  prices?: {
    feature: string;
    priceLabel: string;
    /** A new price that has not started. Left out by an older server. */
    next?: { priceLabel: string; from: string } | null;
  }[];
};

/** B-03: one month of HR, in whole kobo. */
export type HrBill = {
  id: string;
  /** YYYY-MM */
  month: string;
  activeEmployees: number;
  lines: {
    kind: 'plan' | 'addon';
    name: string;
    feature: string | null;
    priceModel: 'per_employee' | 'flat';
    amountKobo: number;
    days: number;
    daysInMonth: number;
    totalKobo: number;
  }[];
  totalKobo: number;
  status: 'due' | 'charging' | 'paid' | 'cancelled';
  paidOn: string | null;
  // the next three are missing from a server that cannot charge a wallet
  paidFrom?: 'wallet' | 'manual' | null;
  /** The day it is taken from the wallet. null: not by itself. */
  chargeOn?: string | null;
  problem?: 'wallet_short' | 'payroll_first' | null;
  createdAt: string;
};
