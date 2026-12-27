import { $api } from 'src/api';
import { openInNewTab } from '../HrDocument/hr-document.helpers';

const PDF_LINK_MS = 60_000;

/** Opens one of a leaver's papers in a new tab. */
export const openPaper = (
  exitId: string,
  paper: 'final-pay/statement' | 'reference-letter',
) =>
  openInNewTab(async () => {
    const url = URL.createObjectURL(await $api.exit.getPaper(exitId, paper));
    setTimeout(() => URL.revokeObjectURL(url), PDF_LINK_MS);

    return url;
  });
