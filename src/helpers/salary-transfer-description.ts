export const DEFAULT_SALARY_TRANSFER_DESCRIPTION =
  'Salary payment by {{companyName}} for the month of {{proRateMonth}}';

export const renderSalaryTransferDescription = (
  template: string | undefined,
  companyName: string,
  proRateMonth: string,
) => {
  const source = template?.trim() || DEFAULT_SALARY_TRANSFER_DESCRIPTION;

  return source
    .replace(/\{\{\s*companyName\s*\}\}/g, companyName)
    .replace(/\{\{\s*proRateMonth\s*\}\}/g, proRateMonth);
};
