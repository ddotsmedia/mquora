import type { Metadata } from 'next';
import Link from 'next/link';
import { StaticPage } from '@/components/static-page';
import { siteOrigin } from '@/lib/site';

const FAQS = [
  {
    q: 'What is askvyo?',
    a: 'askvyo is a question and answer community for Malayalam speakers in Kerala and the Gulf. Members ask, answer and vote in Malayalam, English or Manglish.',
  },
  {
    q: 'Which languages can I use?',
    a: 'Malayalam script, English, Manglish (Malayalam written in English letters) and mixed text. Choose the language that is easiest for you.',
  },
  {
    q: 'Is askvyo free to use?',
    a: 'Yes. Joining, asking, answering and voting are free.',
  },
  {
    q: 'How do I ask a question?',
    a: 'Sign in, open Ask, write your question with a clear title, and choose a community or topic so the right members see it.',
  },
  {
    q: 'How are answers ranked?',
    a: 'Members vote on answers. The most helpful answers rise to the top, and the person who asked can mark one answer as accepted.',
  },
  {
    q: 'Who can see my questions and answers?',
    a: 'Published questions and answers are public and can be found by search engines and AI assistants. Do not post private information such as ID numbers, bank details or passwords.',
  },
  {
    q: 'Can I get official advice on visas, law, money or medicine here?',
    a: 'Answers come from members and reflect their experience. For official rules, legal steps, financial decisions or medical treatment, confirm with the authority, a qualified professional or your doctor.',
  },
];

export const metadata: Metadata = {
  title: 'FAQ — askvyo',
  description: 'Answers to common questions about askvyo: what it is, which languages to use, how to ask, how answers are ranked and how your content is shown.',
  alternates: { canonical: '/faq' },
  openGraph: { title: 'askvyo FAQ', description: 'Common questions about the askvyo Malayalam Q&A community.', type: 'website', url: '/faq', siteName: 'askvyo' },
};

export default function FaqPage() {
  const origin = siteOrigin();
  const faqLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${origin}/faq#faq`,
    mainEntity: FAQS.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqLd).replace(/</g, '\\u003c') }} />
      <StaticPage title="Frequently asked questions" subtitle="About askvyo, in short.">
        {FAQS.map((f) => (
          <div key={f.q}>
            <h2>{f.q}</h2>
            <p>{f.a}</p>
          </div>
        ))}
        <p>
          Still stuck? <Link href="/ask" className="text-[var(--primary)] hover:underline">Ask a question</Link> or read the{' '}
          <Link href="/guidelines" className="text-[var(--primary)] hover:underline">community guidelines</Link>.
        </p>
      </StaticPage>
    </>
  );
}
