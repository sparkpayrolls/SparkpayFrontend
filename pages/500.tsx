import { CrashPage } from '@/components/CrashPage/crash-page.component';
import Head from 'next/head';

const ServerErrorPage = () => (
  <>
    <Head>
      <title>This page did not load | SparkPay</title>
    </Head>
    <CrashPage />
  </>
);

export default ServerErrorPage;
