import type { Metadata } from 'next';
import { HomePage } from '@/components/home-page';

// The homepage is a client component, so its canonical and structured data are set here on the server page.
export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

export default function Page() {
  return (
    <>
      <HomePage />
    </>
  );
}
