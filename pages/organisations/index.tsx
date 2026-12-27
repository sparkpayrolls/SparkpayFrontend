import type { NextPage } from 'next';
import { useRouter } from 'next/router';
import { useAppSelector } from 'src/redux/hooks';
import { OrganisationPage } from '@/components/Organization/organisations-page';
import { OrganisationDetail } from '@/components/Organization/single-organisation-page';

const Organisations: NextPage = () => {
  const administrator = useAppSelector((state) => state.administrator);
  const { query } = useRouter();
  // The link in an invite email opens this tab, which accepts or declines it.
  // Someone who already runs a company must get it too, not their company.
  const showList = !administrator || query.tab === 'invitations';

  return showList ? <OrganisationPage /> : <OrganisationDetail />;
};

export default Organisations;
