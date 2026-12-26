import { TableEmptyState } from '../EmptyState/table-emptystate.component';

/** Shown in place of a page whose feature is switched off. */
export const FeatureOff = () => (
  <TableEmptyState text="This page is not available yet." />
);
