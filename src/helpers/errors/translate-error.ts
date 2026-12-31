/**
 * Turns anything the API, axios or the browser throws into words a client can
 * act on. Only wording listed here is ever shown: text we do not recognise is
 * replaced, never passed through.
 */

export type ErrorKind =
  | 'offline'
  | 'timeout'
  | 'cancelled'
  | 'session'
  | 'access'
  | 'throttled'
  | 'validation'
  | 'server'
  | 'request'
  | 'pending-money';

export interface ErrorDetails {
  status: number;
  rawMessage?: string;
  /** axios error code, such as ERR_NETWORK or ECONNABORTED */
  networkCode?: string;
  /** stable code sent by the API, when there is one */
  apiCode?: string;
  requestId?: string;
  url?: string;
  method?: string;
}

export interface TranslatedError {
  kind: ErrorKind;
  message: string;
  /** replaces the caller's title when the action no longer matters */
  title?: string;
}

export const ERROR_TEXT = {
  offline:
    'We could not reach SparkPay. Check your connection and try again.',
  timeout: 'This is taking longer than usual. Please try again.',
  session: 'Your session has ended.',
  sessionTitle: 'Please log in again',
  access: 'You do not have access to do this. Ask your administrator.',
  throttled: 'Please wait a minute and try again.',
  validation: 'Some details need fixing. Check the form and try again.',
  server: 'Something went wrong on our side. Try again in a few minutes.',
  request: 'We could not complete this. Check the details and try again.',
  notFound: 'We could not find this. It may have been removed.',
  login: 'The email or password is not correct.',
  forgotPassword:
    'We could not send the reset link. Check the email address and try again.',
  bankDetails:
    'We could not confirm these details. Check the BVN, the name on it and the account number.',
  bvn:
    'We could not confirm this BVN. Check the number and the name on it, then try again.',
  ourSetup:
    'We could not check your details because of a problem on our side. Your details are safe. Try again later or contact support.',
  accountDetails:
    'We could not confirm these details. Check the bank and the account number.',
  accountNotConfirmed:
    'We could not confirm this account. Check the bank and the account number. If they are right, try again in a few minutes.',
  bankingPartnerDown:
    'Our banking partner is not responding. Your details are safe. Try again in a few minutes.',
  pendingMoney:
    'We did not get a clear answer, so we are checking. Please do not do this again yet. Refresh the page in a few minutes to see the result.',
  field: 'Check this and try again.',
} as const;

/** Requests that can start or release a payment. */
const MONEY_ACTIONS: { method: string; path: RegExp }[] = [
  { method: 'post', path: /^\/?payrolls\/?$/ },
  { method: 'put', path: /^\/?payrolls\/[^/]+\/(resume|approve-or-reject)$/ },
];

/**
 * A 403 here means this admin may not decide this request, not that they have
 * lost access to the company.
 */
const APPROVAL_DECISION = /^\/?hr\/approvals\/[^/]+\/(approve|reject)$/;

const APPROVAL_REFUSALS: [RegExp, string][] = [
  [
    /^someone else must decide this step/,
    'You decided an earlier step of this request. Another admin has to decide this one.',
  ],
  [
    /^you cannot decide your own request$/,
    'You cannot decide your own request. Ask another admin to decide it.',
  ],
  [
    /^this step is waiting for another administrator$/,
    'This step is waiting for another admin.',
  ],
  [
    /^you are the named approver of a later step/,
    'You are the approver of a later step of this request. Another admin has to decide this one.',
  ],
  // M04-13: a manager further up is asked only once the one before decides
  [
    /^this request is not waiting for you$/,
    'This request is not waiting for you yet. An earlier step has to be decided first.',
  ],
  // deciding twice, or after someone else did
  [
    /^this request has already been decided$/,
    'Someone has already decided this request. Refresh the page to see what was decided.',
  ],
];

const approvalRefusal = (path: string, rawMessage = '') => {
  if (!APPROVAL_DECISION.test(path)) {
    return undefined;
  }
  const text = rawMessage.trim().toLowerCase();
  const refusal = APPROVAL_REFUSALS.find(([pattern]) => pattern.test(text));

  return refusal && refusal[1];
};

/** Whether a 403 is about one approval, so the page should stay as it is. */
export const isApprovalRefusal = (url = '', rawMessage = '') =>
  !!approvalRefusal(pathOf(url), rawMessage);

const BVN_ENDPOINTS = /^\/?payments\/generate-dva$/;
/** Creates the account a company funds its wallet with. Checks the BVN. */
const WALLET_ACCOUNT_ENDPOINT =
  /^\/?company-wallets\/transactions\/accounts$/;
const ACCOUNT_ENDPOINTS = /^\/?(payouts\/validate|payments\/resolve-account|employees\/onboard\/validate-payout)$/;

/** API messages we know, matched whole and without regard to case. */
const KNOWN_MESSAGES: [RegExp, string][] = [
  [
    /^someone is answering this request right now\. try again in a minute\.$/,
    'Someone at SparkPay is answering your request right now. Try again in a minute.',
  ],
  [
    /^.{1,200} (is|are) already switched on for you\.$/,
    'Some of these features are already switched on. Refresh the page to see them.',
  ],
  [/^invalid bank selected$/, 'Choose a bank from the list.'],
  [/^invalid bvn$/, ERROR_TEXT.bankDetails],
  [
    /^account and bvn name do not match$/,
    'The name on the BVN does not match the name on the account.',
  ],
  [
    /^(invalid (bank|account) details( provided)?|error resolving bank.*)$/,
    ERROR_TEXT.accountDetails,
  ],
  [/^please use another bank$/, 'This bank is not available. Use another bank.'],
  [
    /^account number must be at least 6 digits in length$/,
    'Enter the full account number.',
  ],
  [
    /^account number, bank and bvn are required$/,
    'Enter the account number, bank and BVN.',
  ],
  [
    /^bvn already in use by another organization$/,
    'This BVN is already used by another organisation.',
  ],
  [
    /^accountnumber already in use by another organization$/,
    'This account number is already used by another organisation.',
  ],
  [
    /^insufficient wallet balance$/,
    'Your wallet balance is too low. Fund your wallet and try again.',
  ],
  [
    /^invalid payout method$/,
    'This payment method is not available. Choose another one.',
  ],
  [
    /^(invalid (invite|onboarding) code|invite not found)$/,
    'This invitation is no longer valid. Ask for a new one.',
  ],
  [
    /^invitation was sent a moment ago$/,
    'This invitation was sent a moment ago. Try again in five minutes.',
  ],
  [
    /^this invite is for another account$/,
    'This invitation is for a different account. Sign in with the email it was sent to.',
  ],
  [
    /^open the link in the invitation email to accept or decline it\.$/,
    'Open the link in the invitation email to accept or decline it.',
  ],
  [
    /^(reset token expired|invalid auth token)$/,
    'This link has expired. Request a new one.',
  ],
  [
    /^email already taken$/,
    'This email already has an account. Log in or use another email.',
  ],
  [
    /^you already have a project with this name for this client$/,
    'You already have a project with this name for this client. It may be archived.',
  ],
  [
    /^the reminder must come before the timer stops$/,
    'The reminder must come before the timer is stopped.',
  ],
  [
    /^choose groups from the list$/,
    'A group has changed since you opened this page. Refresh the page and try again.',
  ],
  // L-05
  [
    /^group not found$/,
    'A group has changed since you opened this page. Refresh the page and try again.',
  ],
  [
    /^the last day is before the first day$/,
    'The last day must not be before the first day.',
  ],
  [/^choose up to 3 months at a time$/, 'Choose up to 3 months at a time.'],
  // M03-01 claims
  [
    /^a claim type with this name exists$/,
    'You already have a claim type with this name.',
  ],
  [
    /^an expense category with this name exists$/,
    'You already have an expense category with this name.',
  ],
  [
    /^set the monthly hours first$/,
    'To pay by the hour, first set the monthly hours in Settings.',
  ],
  [
    /^bring this back before changing it$/,
    'This was archived since you opened the page. Bring it back before you change it.',
  ],
  [
    /^a holiday already exists on that day$/,
    'You already have a public holiday on that day.',
  ],
  [
    /^this change can no longer be cancelled$/,
    'This change can no longer be stopped. Check the account on the employee\'s page.',
  ],
  [
    /^only an approved week can be reopened$/,
    'This week is not approved any more. Refresh the page to see where it stands.',
  ],
  // M06-11: the staff number HR typed is someone else's
  [
    /^another employee in this company already has this staff number$/,
    'Another employee in this company already has this staff number.',
  ],
  // M06-09
  [
    /^this document has already been uploaded$/,
    'This document has already been uploaded. Refresh the page to open it.',
  ],
  [/^invalid country$/, 'Choose a country from the list.'],
  [/^invalid phonumber$/, 'Enter a valid phone number.'],
  [/^old password not correct$/, 'Your current password is not correct.'],
  [
    /^new password cannot be the same as old password$/,
    'Choose a password you have not used before.',
  ],
  [
    /^your previous request was received$/,
    'We already have your request. We will be in touch soon.',
  ],
  [
    /^user is already an administrator$/,
    'This person is already an administrator.',
  ],
  [
    /^invitation already sent to user$/,
    'This person already has an invitation.',
  ],
  [
    /^select a user or provide details to invite$/,
    'Choose a person or enter their details.',
  ],
  [
    /^role is required\. please create a role and select it\.$/,
    'Create a role, then select it.',
  ],
  [
    /^only owner can delete company$/,
    'Only the owner can delete this organisation.',
  ],
  [
    /^you are not an approver for this payroll$/,
    'You are not an approver for this payroll.',
  ],
  [
    /^pay date has to be at least today$/,
    'Choose a pay date that is today or later.',
  ],
  [
    /^there are no employees in payroll$/,
    'Add at least one employee to this payroll.',
  ],
  [
    /^cannot (delete|pause|resume) an? [a-z-]+ payroll$/,
    'This payroll has changed since you opened it. Refresh the page and try again.',
  ],
  [/^select at ?least one .*payroll/, 'Select at least one payroll.'],
  [
    /^(select at ?least one employee|at least one employee)/,
    'Select at least one employee.',
  ],
  [
    /^(employee\(s\) not found|employee not found|employee with email does not exist)/,
    'We could not find this employee. They may have been removed.',
  ],
  [
    /^payroll not found$/,
    'We could not find this payroll. It may have been deleted.',
  ],
  [
    /^sum of salary breakdown has to be hundred percent$/,
    'The salary breakdown must add up to 100%.',
  ],
  [
    /^error uploading file$/,
    'We could not upload the file. Try again, or use a different file.',
  ],
  [
    /^that time slot (was just taken|is not available)$/,
    'That time is no longer available. Choose another one.',
  ],
  [/^invalid start time$/, 'Choose a time from the list.'],
  [/^booking is cancelled$/, 'This booking was cancelled.'],
  [
    /^this person cannot answer this request$/,
    'This person cannot see or answer this request. Choose someone else.',
  ],
  [
    /^choose administrators who can manage employees$/,
    'Choose people whose role lets them change employees.',
  ],
  [
    /^the independent contact cannot be the account owner or handle grievances$/,
    'Choose someone who does not handle grievances, so they can be independent.',
  ],
  // signing a letter
  [
    /^that code is not right, check it and try again$/,
    'That code is not right. Check the email and try again.',
  ],
  [
    /^that code no longer works, ask for a new one$/,
    'That code no longer works. Send a new one.',
  ],
  [
    /^we sent you a code a moment ago, /,
    'We sent you a code a moment ago. Check your email, or wait a minute and send a new one.',
  ],
  [
    /^type your full name as it is on your record$/,
    'Type your own full name, as it is on your account.',
  ],
  [
    /^only the person named to sign for the company can sign this letter$/,
    'Only the person named to sign for the company can sign this letter.',
  ],
  [
    /^this letter does not match the one that was sent, /,
    'This PDF is not the one that was sent. Replace the letter and send it again.',
  ],
  [
    /^this letter (is .*, so that cannot be done|was changed a moment ago, open it again)$/,
    'This letter has changed. Refresh the page to see where it is now.',
  ],
  [
    /^this letter was made by sparkpay for something else, /,
    'This letter belongs to another page, such as a loan. Cancel it here, then send it again from there.',
  ],
  [
    /^an employee with this email already exists, /,
    'An employee with this email already exists. Send them a letter instead.',
  ],
  [
    /^this person is being added now, /,
    'This person is being added now. Refresh the page in a minute.',
  ],
  [
    /^choose someone else to sign for the company, not the candidate$/,
    'Choose someone else to sign for the company, not the candidate.',
  ],
  // probation
  [
    /^this probation was already decided$/,
    'Someone has already decided this. Close this form to see the list again.',
  ],
  [
    /^someone else must decide your probation$/,
    'Someone else must decide your own probation.',
  ],
  [/^letters are not switched on$/, 'Letters are not switched on for you yet.'],
  [
    /^extend by up to 12 months at a time$/,
    'Choose a review date within 12 months of the current one.',
  ],
  // onboarding
  [
    /^this employee already has an onboarding checklist$/,
    'This person already has a checklist. Open it from the list.',
  ],
  [
    /^steps to upload, sign or read need documents, /,
    'Steps to upload, sign or read need Documents, which is not switched on for your company.',
  ],
  [
    /^the letter template for .* was not found, choose another one$/,
    'One of the letter templates was removed. Choose another one in the onboarding template.',
  ],
  [
    /^the policy for .* was not found, choose another one$/,
    'One of the policies was removed. Choose another one in the onboarding template.',
  ],
  [
    /^a new hire cannot be their own buddy$/,
    'Choose someone other than the new hire.',
  ],
  [
    /^their first 30 days are already over$/,
    'Their first 30 days are over, so they no longer need a buddy.',
  ],
  // final pay (G-09, M07-04)
  [
    /^the pay has changed since you looked\. check the new figures$/,
    'Their pay has changed since you looked. Work out final pay again.',
  ],
  [
    /^payroll for the month of the last day has already been created, or that month is over$/,
    'Payroll for that month was already created, or the month is over, so final pay cannot be changed.',
  ],
  [
    /^this company pays a month in more than one part, /,
    'Your company pays a month in more than one part, so final pay cannot be added here yet.',
  ],
  [
    /^this employee already has a part month in that payroll\. remove it first$/,
    'They already have a part month in that payroll. Remove it first.',
  ],
  [
    /^this employee is not active, so payroll would not pay them\. /,
    'They are not active, so payroll would not pay them. Activate them until the final payroll is paid.',
  ],
  [
    /^payroll was created at the same moment, /,
    'Payroll was created at the same moment, so it may not hold every line. Check the lines below.',
  ],
  [
    /^there is nothing to add: payroll already pays the whole month$/,
    'There is nothing to add. Payroll already pays the whole month.',
  ],
  [/^this leaves nothing to pay$/, 'This leaves nothing to pay.'],
  [
    /^final pay was already added with other figures\. take it out first$/,
    'Final pay was already added with other figures. Take it out first.',
  ],
  [
    /^this final pay was being taken out\. take it out again to finish$/,
    'This final pay was being taken out. Take it out again to finish.',
  ],
  [
    /^someone else is changing this final pay\. try again in a few minutes$/,
    'Someone else is changing this final pay. Try again in a few minutes.',
  ],
  [
    /^(the last day or the reason has changed\. start again|a line could not be added\. try again)$/,
    'Something changed while this was being added. Work it out again.',
  ],
  [
    /^severance above ₦50 million needs tax advice, so pay it outside sparkpay$/,
    'Severance above ₦ 50,000,000 needs tax advice. Pay it outside SparkPay.',
  ],
  [
    /^confirm that the contract allows taking notice from pay$/,
    'Confirm that the contract allows this.',
  ],
  [/^use whole or half days$/, 'Use whole or half days.'],
  [
    /^their final pay is in payroll\. take it out first$/,
    'Their final pay is in payroll. Take it out first.',
  ],
  [
    /^payroll has not paid this final pay yet, /,
    'Payroll has not paid this yet, so there is nothing to state.',
  ],
  [
    /^signing is not switched on$/,
    'Signing is not switched on for you yet, so this cannot be sent.',
  ],
  [
    /^this is already being sent to sign, try again in a minute$/,
    'This is already being sent. Try again in a minute.',
  ],
  // reference letter
  [
    /^the leaver already has this letter\. take it back first$/,
    'They already have this letter. Take it back first.',
  ],
  [
    /^fill in what is missing first: /,
    'Something is missing from their record. Add it there, or type it into the letter.',
  ],
  // M06-02
  [
    /^request not found$/,
    'We could not find this request. It may have been removed.',
  ],
  // exits
  [
    /^this employee already has an exit checklist$/,
    'This person already has an exit checklist. Open it from the list.',
  ],
  // M04-14: leave activity filters
  [
    /^person not found$/,
    'We could not find this person. They may have been removed.',
  ],
  [
    /^from must be on or before to$/,
    'Choose a start date on or before the end date.',
  ],
  // M04-13: who approves leave
  [
    /^administrator not found$/,
    'That administrator is no longer in your organisation. Choose another one.',
  ],
  [
    /^more manager levels are for leave only$/,
    'More than one manager can approve leave only. Other requests keep one manager.',
  ],
  [
    /^choose an administrator of this organisation$/,
    'Choose an administrator of your organisation.',
  ],
  [
    /^choose an administrator who can see employees$/,
    'Someone named on a step can no longer see employees. Choose another person.',
  ],
  [
    /^this employee has no line manager who can confirm it$/,
    'This person has no line manager on SparkPay. Choose someone else.',
  ],
  [
    /^an administrator cannot confirm steps for their own exit$/,
    'This is the person who is leaving. Choose someone else.',
  ],
  [
    /^only the person named on this step can confirm it$/,
    'Only the person named on this step can confirm it.',
  ],
  [
    /^the person leaving cannot confirm that their access is closed$/,
    'The person leaving cannot confirm this. Choose someone else.',
  ],
  [/^this step is already done$/, 'This step is already done.'],
  // staff loans
  [
    /^the [a-z]+ \d{4} payroll has already been created/,
    'The payroll for this month has already been created, so it can no longer be changed.',
  ],
  [
    /^a repayment for this loan is already in a payroll/,
    'A repayment for this loan is already in a payroll. Write the loan off after that payroll is paid, or reject the payroll first.',
  ],
  [
    /^this is more than is owed/,
    'This is more than is left to repay. Check the amount.',
  ],
  [
    /of this loan is already in a payroll\. record up to/,
    'Part of this loan is already in a payroll. Record a smaller amount, or wait until that payroll is paid.',
  ],
  [
    /^this repayment is more than the share of pay that can be deducted\.$/,
    'This is more than the share of their pay that can be deducted. Enter a smaller amount.',
  ],
  [
    /^(this loan changed\. refresh and try again\.|this month is not skipped\.|only a running loan can .*|a [a-z ]+ loan cannot be moved to .*)$/,
    'This loan has changed since you opened it. Refresh the page and try again.',
  ],
  [
    /^(this request|this loan) (has already been decided|has nothing to sign)\.?$/,
    'This loan has changed since you opened it. Refresh the page and try again.',
  ],
  [
    /^this loan needs a second approver\. switch on approvals first\.$/,
    'A loan this large needs two people to approve it. Ask us to switch on Approvals for your company, or lower the amount.',
  ],
  [
    /^the terms of this request have changed\./,
    'The terms changed after you opened this page. Read them again, then decide.',
  ],
  [
    /^this loan now needs a second approver, so it has to be approved again/,
    'This loan now needs two people to approve it, so the approvals start again.',
  ],
  [
    /^signing is not switched on$/,
    'Signing is not switched on for your company yet.',
  ],
  [
    /^you cannot decide your own request$/,
    'You cannot decide your own request. Ask another administrator.',
  ],
  [
    /^the payment date cannot be in the future$/,
    'The payment date cannot be in the future.',
  ],
  [
    /^this report cannot take more messages$/,
    'This report has reached its limit.',
  ],
  [
    /^this request is full, please start a new one$/,
    'This request has reached its limit. Ask the employee to start a new one.',
  ],
  [
    /^a holiday already exists on that day$/,
    'There is already a holiday on that day.',
  ],
  // M04-01 leave policies
  [
    /^a leave policy with this name exists$/,
    'There is already a leave policy with this name.',
  ],
  [
    /^restore this policy before changing it$/,
    'Restore this policy before you change it.',
  ],
  [
    /^this policy has been used, so archive it instead$/,
    'This policy has been used, so archive it instead.',
  ],
  [/^unpaid leave cannot be paid$/, 'Unpaid leave cannot be paid.'],
  [
    /^choose at least one department, location or employment type$/,
    'Choose at least one department, location or employment type.',
  ],
  [/^choose at least one employee$/, 'Choose at least one employee.'],
  [
    /^carryover\.maxdays cannot be more than daysperyear$/,
    'Days carried over cannot be more than the days per year.',
  ],
  [
    /^maxconsecutivedays cannot be more than daysperyear$/,
    'The longest single request cannot be more than the days per year.',
  ],
  [
    /^leave policy not found$/,
    'We could not find this leave policy. It may have been removed.',
  ],
  // M04-07 to M04-11 leave rebuild
  [
    /^set how many days below zero are allowed$/,
    'Set how many days below zero are allowed.',
  ],
  [
    /^belowzerolimit must be whole or half days$/,
    'Days below zero must be whole or half days.',
  ],
  [/^the leave rules must be a pdf$/, 'The leave rules must be a PDF.'],
  [
    /^the file must be 5 mb or smaller$/,
    'The file must be 5 MB or smaller.',
  ],
  [
    /^there are no leave rules to take down$/,
    'There are no leave rules to take down.',
  ],
  [/^each file must be 5 mb or smaller$/, 'Each file must be 5 MB or smaller.'],
  [/^add at most 5 files$/, 'Add at most 5 files.'],
  [/^the file is empty$/, 'The file is empty.'],
  [
    /^the file must be a pdf, png or jpg$/,
    'The file must be a PDF, PNG or JPG.',
  ],
  [/^choose who will cover for you$/, 'Choose who will cover.'],
  [
    /^this leave does not ask for cover$/,
    'This leave does not ask for a cover person.',
  ],
  [
    /^colleague not found$/,
    'We could not find this colleague. They may have left.',
  ],
  [
    /^this leave needs the document when you ask$/,
    'This leave needs the document now.',
  ],
  [
    /^add the document, or turn on i do not have it yet$/,
    'Add the document, or turn on "They do not have it yet".',
  ],
  [/^add the document$/, 'Add the document.'],
  [
    /^this goes more than [\d.]+ days? below zero$/,
    'This goes further below zero than this leave allows.',
  ],
  [
    /^there are not enough days left for this leave$/,
    'There are not enough days left for this leave.',
  ],
  [
    /^only hr can open this document$/,
    'Only HR can open this document.',
  ],
  [
    /^a reminder was already sent today$/,
    'A reminder was already sent today. You can send another tomorrow.',
  ],
  [/^say why the request is declined$/, 'Say why the request is declined.'],
  [/^choose a status or a phase$/, 'Choose one status.'],
  [
    /^the file could not be read\. use the template$/,
    'The file could not be read. Use the template.',
  ],
  [
    /^upload at most 500 rows at a time$/,
    'Upload at most 500 rows at a time.',
  ],
  [
    /^nothing was saved; fix the rows listed and try again$/,
    'Nothing was saved. Fix the rows listed and try again.',
  ],
  [
    /^add the missing columns\. use the template$/,
    'Some columns are missing. Use the template.',
  ],
  [
    /^to change unpaid leave, cancel it and record it again$/,
    'To change unpaid leave, cancel it and record it again.',
  ],
  [
    /^a document can only be removed while the request waits$/,
    'A document can only be removed while the request is waiting.',
  ],
  [
    /^this request is not missing a document$/,
    'This request is not missing a document.',
  ],
  [/^choose at most 366 days$/, 'Choose at most 366 days.'],
  [
    /^keep the reason to 200 characters$/,
    'Keep the reason to 200 characters.',
  ],
  [
    /^only a line manager can choose a stand-in$/,
    'Only a line manager can have a stand-in.',
  ],
  [
    /^the last day must be on or after the first day$/,
    'The last day must be on or after the first day.',
  ],
  [/^choose days from today on$/, 'Choose days from today on.'],
  [
    /^this manager already has a stand-in on some of these days$/,
    'This manager already has a stand-in on some of these days.',
  ],
];

/**
 * Codes the API sends with a bank or BVN check that failed (E-05). They come
 * before the text, which no longer says what the provider answered.
 * BANK_DETAILS_REFUSED is left to the rules for each request below.
 */
const BANK_CODES: Record<string, { kind: ErrorKind; message: string }> = {
  BANK_PARTNER_UNAVAILABLE: {
    kind: 'server',
    message: ERROR_TEXT.bankingPartnerDown,
  },
  BANK_DETAILS_NOT_CHECKED: { kind: 'server', message: ERROR_TEXT.ourSetup },
  BANK_ACCOUNT_NOT_CONFIRMED: {
    kind: 'request',
    message: ERROR_TEXT.accountNotConfirmed,
  },
  ACCOUNT_REFUSED: { kind: 'request', message: ERROR_TEXT.accountDetails },
  BVN_REFUSED: { kind: 'request', message: ERROR_TEXT.bankDetails },
  BVN_NAME_MISMATCH: {
    kind: 'request',
    message: 'The name on the BVN does not match the name on the account.',
  },
  BANK_NOT_SUPPORTED: {
    kind: 'request',
    message: 'This bank is not available. Use another bank.',
  },
  BANK_INVALID: { kind: 'request', message: 'Choose a bank from the list.' },
  ACCOUNT_NUMBER_TOO_SHORT: {
    kind: 'request',
    message: 'Enter the full account number.',
  },
};

const pathOf = (url = '') =>
  url
    .replace(/^https?:\/\/[^/]+/, '')
    .split(/[?#]/)[0]
    .replace(/^(?!\/)/, '/');

const isMoneyAction = (path: string, method: string) =>
  MONEY_ACTIONS.some((a) => a.method === method && a.path.test(path));

const TIMEOUT_CODES = ['ECONNABORTED', 'ETIMEDOUT'];
const TIMEOUT_STATUSES = [408, 504];

/**
 * M04-12: leave allowance answers are already written for people. Each one
 * is matched whole, so anything else still gets our own words.
 */
const ALLOWANCE_SENTENCES = [
  'Enter the fixed amount.',
  'Choose the month it is paid in.',
  'This person is not on an annual leave policy.',
  'This person has had leave allowance this year.',
  'This person has leave allowance in pay already.',
  'A payroll may still pay the allowance already in pay. Try again after it is paid.',
  'No basic pay is set for this person, so a percent of basic cannot be worked out.',
  'This person is not active, so payroll would not pay it.',
  'Your company pays a month in more than one part, so SparkPay cannot add it to pay. Pay it by hand.',
  'It was in pay for a month whose payroll has gone without paying it.',
  'It could not be added to pay yet. SparkPay tries again.',
  'This is being changed at the moment. Try again in a minute.',
];

/** Answers with a number or a year in them, said again with it. */
const COUNTED_MESSAGES: [RegExp, (_found: RegExpMatchArray) => string][] = [
  [
    /^(1 person has|(\d+) people have) no basic pay set, so choose a fixed amount, or set their basic pay first\.?$/,
    (found) =>
      `${
        found[2] ? `${found[2]} people have` : '1 person has'
      } no basic pay set, so choose a fixed amount, or set their basic pay first.`,
  ],
  [
    /^you can pay or skip leave allowance for (\d{4}) from 1 november \d{4} to 31 december \d{4}\.?$/,
    ([, year]) =>
      `You can pay or skip leave allowance for ${year} from 1 November ${year} to 31 December ${year}.`,
  ],
  [
    /^the percent (must be more than 0|can be at most 100|can have up to two decimals)$/,
    () => 'Enter a percent from 0.01 to 100, with up to two decimals.',
  ],
  [
    /^the fixed amount (must be in whole kobo|must be at least ₦ 1|is too large)$/,
    () => 'Enter a fixed amount from ₦ 1 to ₦ 100,000,000.',
  ],
  [
    /^the working days (must be a whole number|must be at least 1|can be at most 60)$/,
    () => 'Enter a whole number of working days from 1 to 60.',
  ],
];

const knownMessage = (rawMessage = '') => {
  const text = rawMessage.trim().toLowerCase();
  const known = KNOWN_MESSAGES.find(([pattern]) => pattern.test(text));
  if (known) return known[1];
  const sentence = ALLOWANCE_SENTENCES.find(
    (one) => one.toLowerCase() === text,
  );
  if (sentence) return sentence;
  for (const [pattern, say] of COUNTED_MESSAGES) {
    const found = text.match(pattern);
    if (found) return say(found);
  }

  return undefined;
};

/**
 * For bank checks the API answers 400 whatever went wrong, and only its text
 * holds what the provider said. A provider that refuses our own key (401) or
 * is down must not be blamed on the client's BVN.
 */
const providerProblem = (rawMessage = '') => {
  const text = rawMessage.trim().toLowerCase();
  const status = Number(
    (/^request failed with status code (\d{3})$/.exec(text) || [])[1],
  );

  if ([401, 403].includes(status)) {
    return ERROR_TEXT.ourSetup;
  }

  return status === 429 ||
    status >= 500 ||
    /^(network error|timeout of |connect |read |getaddrinfo |socket hang up|wallet account details were not returned)/.test(
      text,
    )
    ? ERROR_TEXT.bankingPartnerDown
    : undefined;
};

const REFERENCE = /^[\w-]{4,64}$/;
const withReference = (message: string, requestId?: string) =>
  requestId && REFERENCE.test(requestId)
    ? `${message} Reference ${requestId}.`
    : message;

export const translateError = (details: ErrorDetails): TranslatedError => {
  const { status, rawMessage, networkCode, requestId } = details;
  const path = pathOf(details.url);
  const method = (details.method || 'get').toLowerCase();

  if (networkCode === 'ERR_CANCELED') {
    return { kind: 'cancelled', message: ERROR_TEXT.request };
  }

  const timedOut =
    TIMEOUT_CODES.includes(networkCode || '') ||
    TIMEOUT_STATUSES.includes(status);

  // No answer, or an answer from a server that broke half way: the payment may
  // have gone through, so never call it a failure or invite a second try.
  if (
    isMoneyAction(path, method) &&
    (timedOut || status === 0 || status >= 500)
  ) {
    return {
      kind: 'pending-money',
      title: 'We are checking this',
      message: withReference(ERROR_TEXT.pendingMoney, requestId),
    };
  }

  if (timedOut) {
    return { kind: 'timeout', message: ERROR_TEXT.timeout };
  }

  if (status === 0) {
    return { kind: 'offline', message: ERROR_TEXT.offline };
  }

  // Log-in answers are the same whatever went wrong with the details, so they
  // never reveal whether an email has an account.
  if (path === '/auth/login' && status < 500 && status !== 429) {
    return { kind: 'request', message: ERROR_TEXT.login };
  }

  if (path === '/auth/forgot-password' && status < 500 && status !== 429) {
    return { kind: 'request', message: ERROR_TEXT.forgotPassword };
  }

  if (status === 401) {
    return {
      kind: 'session',
      title: ERROR_TEXT.sessionTitle,
      message: ERROR_TEXT.session,
    };
  }

  if (status === 403) {
    return {
      kind: 'access',
      message: approvalRefusal(path, rawMessage) || ERROR_TEXT.access,
    };
  }

  if (status === 429) {
    return { kind: 'throttled', message: ERROR_TEXT.throttled };
  }

  // a decision that came too late is about the request, not a loan
  const lateDecision = status === 409 && approvalRefusal(path, rawMessage);
  if (lateDecision) {
    return { kind: 'request', message: lateDecision };
  }

  const isBankCheck =
    BVN_ENDPOINTS.test(path) ||
    WALLET_ACCOUNT_ENDPOINT.test(path) ||
    ACCOUNT_ENDPOINTS.test(path);

  if (status >= 500) {
    return {
      kind: 'server',
      message: withReference(
        isBankCheck && [502, 503].includes(status)
          ? ERROR_TEXT.bankingPartnerDown
          : ERROR_TEXT.server,
        requestId,
      ),
    };
  }

  const coded = BANK_CODES[details.apiCode || ''];
  if (coded) {
    return {
      kind: coded.kind,
      message:
        coded.kind === 'server'
          ? withReference(coded.message, requestId)
          : coded.message,
    };
  }

  if (details.apiCode === 'BANK_DETAILS_REFUSED' && !isBankCheck) {
    return { kind: 'request', message: ERROR_TEXT.accountDetails };
  }

  const known = knownMessage(rawMessage);
  if (known) {
    return { kind: 'request', message: known };
  }

  if (status === 422) {
    return { kind: 'validation', message: ERROR_TEXT.validation };
  }

  if (isBankCheck) {
    const problem = providerProblem(rawMessage);
    if (problem) {
      return { kind: 'server', message: withReference(problem, requestId) };
    }

    if (WALLET_ACCOUNT_ENDPOINT.test(path)) {
      return { kind: 'request', message: ERROR_TEXT.bvn };
    }

    return {
      kind: 'request',
      message: BVN_ENDPOINTS.test(path)
        ? ERROR_TEXT.bankDetails
        : ERROR_TEXT.accountDetails,
    };
  }

  if (status === 404) {
    return { kind: 'request', message: ERROR_TEXT.notFound };
  }

  return { kind: 'request', message: ERROR_TEXT.request };
};

/** Field checks written by the API's validator, matched anywhere in the text. */
const FIELD_RULES: [RegExp, string][] = [
  [/must be an email/, 'Enter a valid email address.'],
  [/phone ?number/, 'Enter a valid phone number.'],
  [/should not be (empty|null or undefined)/, 'This is required.'],
  [/must be a (valid )?date|yyyy-mm-dd|iso 8601/, 'Enter a valid date.'],
  [/must be a number|must be an integer/, 'Enter a number.'],
  [
    /must not be less than|must be a positive|must not be greater than/,
    'Enter an amount in the allowed range.',
  ],
  [/must be longer than/, 'This is too short.'],
  [/must be shorter than/, 'This is too long.'],
  [
    /must be one of|must be a mongodb id|must be a valid enum/,
    'Choose an option from the list.',
  ],
];

type FieldErrors = { [field: string]: string | FieldErrors };

const translateField = (raw: string) => {
  const known = knownMessage(raw);
  if (known) {
    return known;
  }

  const text = raw.toLowerCase();
  const rule = FIELD_RULES.find(([pattern]) => pattern.test(text));

  return rule ? rule[1] : ERROR_TEXT.field;
};

/** Keeps the shape of the errors, which can be nested, and rewords each one. */
export const translateFieldErrors = (errors: unknown): FieldErrors => {
  if (!errors || typeof errors !== 'object') {
    return {};
  }

  return Object.entries(errors as Record<string, unknown>).reduce(
    (translated, [field, value]) => ({
      ...translated,
      [field]:
        value && typeof value === 'object' && !Array.isArray(value)
          ? translateFieldErrors(value)
          : translateField(String(value ?? '')),
    }),
    {} as FieldErrors,
  );
};
