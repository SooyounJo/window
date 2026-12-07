import Head from 'next/head';
import '@/styles/globals.css';
import '@/styles/phone.css';

export default function App({ Component, pageProps }) {
  return (
    <>
      <Head>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" key="viewport" />
        <title>창문 하나 · LED 알림</title>
      </Head>
      <Component {...pageProps} />
    </>
  );
}
