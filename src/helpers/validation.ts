import * as Yup from 'yup';

export const format = {
  email: Yup.string()
    .email('Please enter valid Email')
    .required('Email is Required'),
  password: Yup.string().required('Password is Required'),
  firstname: Yup.string().required('Firstname is Required'),
  lastname: Yup.string().required('Lastname is Required'),
  country: Yup.string().required('Country is Required'),
  phonenumber: Yup.string().required('Phone Number is Required'),
};

export const loginValidationSchema = Yup.object().shape({
  email: format.email,
  password: format.password,
});

export const signupValidationSchema = Yup.object().shape({
  firstname: format.firstname,
  lastname: format.lastname,
  country: format.country,
  email: format.email,
  password: format.password,
});

export const bookDemoValidationSchema = Yup.object().shape({
  firstname: format.firstname,
  lastname: format.lastname,
  email: format.email,
  phonenumber: format.phonenumber,
  company: Yup.string().required('Company name is required'),
  employeeSize: Yup.string()
    .oneOf(['0 - 10', '11 - 50', '51 and above'])
    .required('Employee size is required'),
});

export const forgotPasswordValidationSchema = Yup.object().shape({
  email: format.email,
});

export const resetPasswordValidationSchema = Yup.object().shape({
  password: format.password,
  confirmPassword: Yup.string().required('enter password again'),
});

export const singleEmployeeUploadValidationSchema = Yup.object().shape({
  email: Yup.string().email().optional(),
  firstname: format.firstname,
  lastname: format.lastname,
  salary: Yup.string().required('Salary is Required'),
  phoneNumber: Yup.string(),
  yearlyRentAmount: Yup.string().optional(),
});

export const bulkEmployeeFileUploadValidationSchema = Yup.object().shape({
  file: Yup.string().required('upload an xlsx file'),
  payoutMethod: Yup.string().required('select a payout method to proceed'),
});

export const createOrganizationValidationSchema = Yup.object().shape({
  email: format.email,
  name: Yup.string().required('Company name is required'),
  phonenumber: format.phonenumber,
  country: Yup.string().required('Country is required'),
});

export const EditOrganisationDetailsValidationSchema = Yup.object().shape({
  email: format.email,
  name: Yup.string().required('Company name is required'),
  phonenumber: format.phonenumber,
  logo: Yup.string().optional(),
  rcNumber: Yup.string().optional(),
});

export const userChangePasswordValidationSchema = Yup.object().shape({
  oldPassword: Yup.string().required('Old password is required'),
  newPassword: Yup.string().required('New password is required'),
  confirmPassword: Yup.string().required('Enter new password again'),
});

export const fundWalletValidationSchema = Yup.object().shape({
  amount: Yup.string().required('amount is required'),
  // channel: Yup.string().required('select payment method'),
});

/** Spaces are ignored, because people paste "222 1234 5678". */
export const withoutSpaces = (value = '') => value.replace(/\s/g, '');

const exactDigits = (what: string, length: number) =>
  Yup.string().test('exact-digits', function (value) {
    const digits = withoutSpaces(value);
    if (!digits || new RegExp(`^\\d{${length}}$`).test(digits)) {
      return true;
    }

    return this.createError({
      message: /^\d+$/.test(digits)
        ? `${what} has ${length} digits. You entered ${digits.length}.`
        : `${what} has numbers only.`,
    });
  });

export const directDebitSetupValidationSchema = Yup.object().shape({
  bankId: Yup.string().required('bank is required'),
  accountNumber: exactDigits('An account number', 10).required(
    'Enter the account number',
  ),
});

export const ngMoreInfoValidation = Yup.object().shape({
  accountNumber: exactDigits('An account number', 10).required(
    'Enter your account number',
  ),
  bank: Yup.string().required('Choose your bank'),
  bvn: exactDigits('A BVN', 11).required('Enter your BVN'),
  bvnName: Yup.string().trim().required('Enter the name on your BVN'),
});

export const savePayrollValidationSchema = Yup.object().shape({
  payDate: Yup.string().required('pay date is required'),
  proRateMonth: Yup.string().required('select a prorate month'),
  year: Yup.number().required('select a prorate month'),
});
export const EmployeeOnboardingValidationSchema = Yup.object().shape({
  country: format.country,
  payoutMethod: Yup.string().required('Payout Method is required'),
  payoutMethodMeta: Yup.mixed().required(),
});

export const bankPayoutMethodMetaValidationSchema = Yup.object().shape({
  bankId: Yup.string().required('Bank name is required'),
  accountNumber: Yup.string()
    .min(6, 'Account number should be at least 6 digits long')
    .required('Account number is required'),
});

export const UserProfileValidationSchema = Yup.object().shape({
  firstname: format.firstname,
  lastname: format.lastname,
  phonenumber: format.phonenumber.optional(),
});

export const TaxInformationValidationSchema = Yup.object().shape({
  taxId: Yup.string(),
  state: Yup.string(),
  taxOfficeNumber: Yup.string(),
});

export const BulkEmployeeAddValidation = Yup.array().of(
  Yup.object()
    .shape({
      firstname: Yup.string().required('First Name is required'),
      lastname: Yup.string().required('Last Name is required'),
      email: Yup.string().email('enter a valid email').optional(),
      phoneNumber: Yup.string().optional(),
      salary: Yup.string().required('Salary is required'),
      yearlyRentAmount: Yup.string().optional(),
    })
    .required(),
);

export const EmployeeGroupValidation = Yup.object()
  .shape({
    name: Yup.string().required('Group name is required'),
    description: Yup.string(),
    commonSalary: Yup.string(),
  })
  .required();

export const EmployeeTaxGroupValidation = Yup.object()
  .shape({
    name: Yup.string().required('Group name is required'),
    description: Yup.string(),
    meta: Yup.object().shape({
      salaryBreakdown: Yup.array().of(
        Yup.object().shape({
          name: Yup.string().required('Name is required'),
          value: Yup.string().required('Value is required'),
        }),
      ),
      customTaxRelief: Yup.array().of(
        Yup.object().shape({
          amount: Yup.string().required(),
          name: Yup.string().required(),
        }),
      ),
    }),
  })
  .required();

export const SalaryAddonValidation = Yup.object().shape({
  name: Yup.string().required('Addon name is required'),
  description: Yup.string(),
  type: Yup.string().required('Addon type is required'),
  amount: Yup.string().when(
    ['type'],
    (
      type: string,
      schema: Yup.StringSchema<
        string | undefined,
        Record<string, any>,
        string | undefined
      >,
    ) => {
      if (type === 'prorate') return schema;

      return schema.required('Amount is required');
    },
  ),
  frequency: Yup.string().required('Frequency is required'),
  startYear: Yup.string().when(
    ['frequency'],
    (
      frequency: string,
      schema: Yup.StringSchema<
        string | undefined,
        Record<string, any>,
        string | undefined
      >,
    ) => {
      if (frequency !== 'recurring') return schema;

      return schema.required('Start year is required');
    },
  ),
  dates: Yup.array()
    .of(
      Yup.object().shape({
        month: Yup.string().required(),
        year: Yup.number(),
        days: Yup.lazy((value) => {
          if (value === undefined) return Yup.mixed();
          if (
            (Array.isArray(value) ? value : [value]).some(
              (v: string) => typeof v !== 'string',
            )
          ) {
            return Yup.object().required();
          }
          return Yup.array();
        }),
      }),
    )
    .required()
    .min(1),
});

export const PayrollEmployeeAddonValidation = Yup.object().shape({
  type: Yup.string().required('Addon type is required'),
  amount: Yup.string().when(
    ['type'],
    (
      type: string,
      schema: Yup.StringSchema<
        string | undefined,
        Record<string, any>,
        string | undefined
      >,
    ) => {
      if (type === 'Prorate') return schema;

      return schema.required('Amount is required');
    },
  ),
  name: Yup.string().when(
    ['type'],
    (
      type: string,
      schema: Yup.StringSchema<
        string | undefined,
        Record<string, any>,
        string | undefined
      >,
    ) => {
      if (type === 'Prorate') return schema;

      return schema.required('Addon name is required');
    },
  ),
});

export const CreateAdministratorValidation = Yup.object().shape({
  // an administrator with no role is locked out of every route by the
  // permission guard, so the api rejects this anyway
  role: Yup.string().required('Role is required'),
  user: Yup.string(),
  email: Yup.string().email().required('Email is required'),
  name: Yup.string().required('Name is required'),
});

export const CreatePayrollApproverValidation = Yup.object().shape({
  id: Yup.string().required('Select an administrator'),
  payrollApproverIndex: Yup.string().required('Select an index'),
});

export const CreateRoleValidation = Yup.object().shape({
  name: Yup.string().required('Name is required'),
  description: Yup.string().max(
    160,
    'Keep the description under 160 characters',
  ),
  permissions: Yup.array()
    .of(Yup.string())
    .min(1, 'Give this role access to at least one area'),
});

export const RequestAccessValidation = Yup.object().shape({
  name: Yup.string().required('Full name is required'),
  email: Yup.string().email().required('Email is required'),
});

export const UpdateSalaryValidation = Yup.object().shape({
  salary: Yup.number().min(10).required('a salary is required'),
  netSalary: Yup.number().min(10).required('a net salary is required'),
});
