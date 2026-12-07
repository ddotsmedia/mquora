// Landing pages for common Malayalam doubts. Each one targets a search phrase and points to the ask page.
// Answers on askvyo are member experience, so pages that touch rules say where to confirm official details.

export type DoubtPage = {
  slug: string;
  title: string; // Malayalam heading
  english: string; // English heading and search phrase
  description: string;
  intro: string[];
  examples: string[];
  faqs: Array<{ q: string; a: string }>;
};

export const DOUBT_PAGES: DoubtPage[] = [
  {
    slug: 'malayalam-questions',
    title: 'മലയാളത്തിൽ ചോദ്യം ചോദിക്കാം',
    english: 'Ask questions in Malayalam',
    description: 'Ask your question in Malayalam on askvyo and get answers from Kerala and Gulf Malayalis. Free to join.',
    intro: [
      'മലയാളത്തിൽ ചോദ്യം ചോദിക്കാൻ askvyo-യിൽ ചേർന്ന് നിങ്ങളുടെ സംശയം എഴുതുക. മലയാളം, ഇംഗ്ലീഷ് അല്ലെങ്കിൽ Manglish ഏതു ഭാഷയിലും എഴുതാം.',
      'Ask your doubt in Malayalam, English or Manglish. Members from Kerala and the Gulf read every question and answer in the language they are comfortable with.',
    ],
    examples: ['ആധാർ കാർഡിൽ പേര് മാറ്റുന്നത് എങ്ങനെ?', 'Best school for kids in Kochi?', 'Gulf-ൽ ആദ്യ ജോലി കണ്ടെത്താൻ എന്ത് ചെയ്യണം?'],
    faqs: [
      { q: 'Do I need to know English to ask?', a: 'No. Write in Malayalam script, English or Manglish. Choose whichever is easiest for you.' },
      { q: 'Is askvyo free?', a: 'Yes. Joining, asking and answering are free.' },
    ],
  },
  {
    slug: 'gulf-malayali-doubts',
    title: 'ഗൾഫ് മലയാളികളുടെ സംശയങ്ങൾ',
    english: 'Gulf Malayali questions and answers',
    description: 'Questions and answers for Malayalis in the UAE, Qatar, Saudi Arabia, Oman, Kuwait and Bahrain, in Malayalam.',
    intro: [
      'ഗൾഫിൽ ജീവിക്കുന്ന മലയാളികൾക്ക് വേണ്ടിയുള്ള ചോദ്യോത്തരങ്ങൾ. ജീവിതം, ജോലി, വീട്, ബാങ്ക്, നാട്ടിലേക്കുള്ള യാത്ര എന്നിവയെക്കുറിച്ചുള്ള സംശയങ്ങൾ ഇവിടെ ചോദിക്കാം.',
      'Questions from Malayalis living in the Gulf: life, work, housing, banking and travel home to Kerala.',
    ],
    examples: ['നാട്ടിലേക്ക് പണം അയക്കാൻ ഏറ്റവും നല്ല വഴി ഏത്?', 'Salary slip എങ്ങനെ വാങ്ങാം?', 'Tenancy contract-ൽ എന്തൊക്കെ ശ്രദ്ധിക്കണം?'],
    faqs: [
      { q: 'Which countries do members ask from?', a: 'Members from the UAE, Qatar, Saudi Arabia, Oman, Kuwait, Bahrain and Kerala all ask here.' },
      { q: 'Are the answers official advice?', a: 'Answers come from members and reflect their experience. For laws, visas or bank rules, confirm with the official authority or your employer.' },
    ],
  },
  {
    slug: 'uae-visa-doubts',
    title: 'UAE വിസ സംശയങ്ങൾ',
    english: 'UAE visa questions in Malayalam',
    description: 'Ask UAE visa questions in Malayalam and read answers from members who have done the process.',
    intro: [
      'വിസ പുതുക്കൽ, എൻട്രി പെർമിറ്റ്, എമിറേറ്റ്സ് ഐഡി, ഫാമിലി വിസ തുടങ്ങിയ സംശയങ്ങൾ മലയാളത്തിൽ ചോദിക്കാം.',
      'Ask about visa renewal, entry permits, Emirates ID and family visas. Members share what they went through.',
    ],
    examples: ['വിസ കാലാവധി കഴിഞ്ഞാൽ എന്ത് ചെയ്യണം?', 'Family visa-ക്ക് എന്തൊക്കെ രേഖകൾ വേണം?', 'Emirates ID renewal how long takes?'],
    faqs: [
      { q: 'Where do I confirm current visa rules?', a: 'Check the official UAE government portals and your sponsor or typing centre before you pay or travel. Rules can change.' },
      { q: 'Can I ask about a specific case?', a: 'Yes, but do not post personal document numbers or passport details. Describe the situation instead.' },
    ],
  },
  {
    slug: 'kerala-job-doubts',
    title: 'ജോലി സംബന്ധമായ സംശയങ്ങൾ',
    english: 'Kerala and Gulf job questions in Malayalam',
    description: 'Job, interview, CV and career questions in Malayalam for Kerala and Gulf job seekers.',
    intro: [
      'ജോലി അന്വേഷണം, ഇന്റർവ്യൂ, CV എഴുതൽ, ശമ്പളം, കരാർ എന്നിവയെക്കുറിച്ചുള്ള ചോദ്യങ്ങൾ ഇവിടെ ചോദിക്കാം.',
      'Job search, interviews, CV writing, salary and contracts, for jobs in Kerala and the Gulf.',
    ],
    examples: ['Gulf-ലേക്ക് interview-ക്ക് എങ്ങനെ തയ്യാറാകാം?', 'Fresher-ന് നല്ല CV എങ്ങനെ എഴുതാം?', 'Kochi-ൽ IT ജോലി കിട്ടാൻ എന്ത് കോഴ്സ് ചെയ്യണം?'],
    faqs: [
      { q: 'Can I post job openings here?', a: 'Ask questions here. Job posts follow the community guidelines, so check those first.' },
      { q: 'Are employment contracts checked?', a: 'Members share experiences, but read your contract carefully or get it reviewed before you sign.' },
    ],
  },
  {
    slug: 'ayurveda-doubts',
    title: 'ആയുർവേദ സംശയങ്ങൾ',
    english: 'Ayurveda questions in Malayalam',
    description: 'Ayurveda questions in Malayalam: remedies, diet, daily routine and general wellness, shared by the community.',
    intro: [
      'ആയുർവേദത്തെക്കുറിച്ചുള്ള സാധാരണ സംശയങ്ങൾ മലയാളത്തിൽ ചോദിക്കാം. ഭക്ഷണം, ദിനചര്യ, സാധാരണ ആരോഗ്യ കാര്യങ്ങൾ എന്നിവ.',
      'General Ayurveda questions on diet, daily routine and everyday wellness. Community answers are not medical advice.',
    ],
    examples: ['മഴക്കാലത്ത് എന്ത് ഭക്ഷണം കഴിക്കണം?', 'ത്രിഫല എപ്പോൾ കഴിക്കാം?', 'Ayurveda-യിൽ ദിനചര്യ എങ്ങനെ തുടങ്ങാം?'],
    faqs: [
      { q: 'Is this medical advice?', a: 'No. Answers are general experience. For a health condition, medicine or dosage, consult a qualified doctor or Ayurveda physician.' },
      { q: 'Should I stop my medicine after reading an answer?', a: 'Never change prescribed medicine based on a community answer. Talk to your doctor first.' },
    ],
  },
  {
    slug: 'manglish-questions',
    title: 'Manglish-ൽ ചോദ്യങ്ങൾ',
    english: 'Manglish questions and answers',
    description: 'Ask in Manglish (Malayalam written in English letters) and get answers from Malayalis across Kerala and the Gulf.',
    intro: [
      'മലയാളം ഇംഗ്ലീഷ് അക്ഷരങ്ങളിൽ എഴുതി (Manglish) ചോദ്യം ചോദിക്കാം. മലയാളം ടൈപ്പ് ചെയ്യാൻ അറിയില്ലെങ്കിലും പ്രശ്നമില്ല.',
      'Write your question in Manglish, Malayalam written with English letters. No need to type Malayalam script.',
    ],
    examples: ['Kochi-il nalla dentist evide?', 'Passport renewal ethra time edukkum?', 'Onam sadya recipe evide kittum?'],
    faqs: [
      { q: 'Is Manglish allowed?', a: 'Yes. Manglish is one of the four languages on askvyo, with Malayalam, English and mixed.' },
      { q: 'Will people understand my Manglish?', a: 'Most Malayalis read Manglish easily. Add a short English line if you want more people to answer.' },
    ],
  },
];

export const getDoubtPage = (slug: string) => DOUBT_PAGES.find((p) => p.slug === slug) ?? null;
