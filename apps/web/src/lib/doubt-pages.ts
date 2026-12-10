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
  {
    slug: 'kerala-education-doubts',
    title: 'പഠനവും വിദ്യാഭ്യാസ സംശയങ്ങളും',
    english: 'Kerala education and admission questions in Malayalam',
    description: 'Course, school, entrance exam and admission questions in Malayalam, answered by parents and students from Kerala and the Gulf.',
    intro: [
      'പ്ലസ് ടു കഴിഞ്ഞുള്ള കോഴ്സ്, സ്കൂൾ തിരഞ്ഞെടുപ്പ്, പ്രവേശന പരീക്ഷ, പഠന രീതി എന്നിവയെക്കുറിച്ചുള്ള സംശയങ്ങൾ മലയാളത്തിൽ ചോദിക്കാം.',
      'Questions on courses after Plus Two, choosing a school, entrance exams and study methods, from students and parents in Kerala and the Gulf.',
    ],
    examples: ['പ്ലസ് ടു കഴിഞ്ഞ് ഏത് കോഴ്സ് തിരഞ്ഞെടുക്കണം?', 'Entrance exam-ന് എങ്ങനെ തയ്യാറെടുക്കാം?', 'Gulf-ൽ നിന്ന് നാട്ടിലെ കോളേജിൽ അഡ്മിഷൻ എടുക്കുന്നത് എങ്ങനെ?'],
    faqs: [
      { q: 'Are the answers from official sources?', a: 'Answers come from members and reflect their experience. For admission dates, fees and eligibility, check the college or the official board website.' },
      { q: 'Can parents ask too?', a: 'Yes. Parents and students are both welcome to ask.' },
    ],
  },
  {
    slug: 'kerala-money-doubts',
    title: 'പണവും ബിസിനസ് സംശയങ്ങളും',
    english: 'Money and business questions in Malayalam',
    description: 'Questions about small business, savings, GST registration and everyday money matters in Malayalam, shared by the community.',
    intro: [
      'ചെറിയ ബിസിനസ് തുടങ്ങൽ, സമ്പാദ്യം, നിക്ഷേപം, GST രജിസ്ട്രേഷൻ തുടങ്ങിയ സംശയങ്ങൾ മലയാളത്തിൽ ചോദിക്കാം.',
      'Questions on starting a small business, saving, investing, GST registration and everyday money matters.',
    ],
    examples: ['ചെറിയ ബിസിനസ് തുടങ്ങാൻ എന്തൊക്കെ ലൈസൻസ് വേണം?', 'SIP-ഉം FD-ഉം തമ്മിലുള്ള വ്യത്യാസം എന്ത്?', 'GST രജിസ്ട്രേഷൻ എങ്ങനെ ചെയ്യാം?'],
    faqs: [
      { q: 'Is this financial advice?', a: 'No. Answers are general experience. For investments, tax or legal steps, speak with a qualified financial advisor or accountant.' },
      { q: 'Will tax or licence rules change?', a: 'Yes. Rules change often, so confirm current requirements on the official government portal.' },
    ],
  },
  {
    slug: 'malayalam-recipe-doubts',
    title: 'പാചക സംശയങ്ങൾ',
    english: 'Malayalam recipe and cooking questions',
    description: 'Kerala recipes, Onam sadya, and cooking tips in Malayalam, shared by home cooks in Kerala and the Gulf.',
    intro: [
      'കേരളീയ വിഭവങ്ങൾ, ഓണസദ്യ, പായസം, അച്ചാർ, സൂക്ഷിക്കുന്ന രീതി എന്നിവയെക്കുറിച്ചുള്ള ചോദ്യങ്ങൾ മലയാളത്തിൽ ചോദിക്കാം.',
      'Questions about Kerala dishes, Onam sadya, payasam, pickles and how to store food, from home cooks in Kerala and the Gulf.',
    ],
    examples: ['ഓണസദ്യയിൽ എന്തൊക്കെ വിഭവങ്ങൾ വേണം?', 'പായസം കട്ടി ആവാതിരിക്കാൻ എന്ത് ചെയ്യണം?', 'മീൻ കറി ഫ്രിഡ്ജിൽ എത്ര ദിവസം വയ്ക്കാം?'],
    faqs: [
      { q: 'Are cooking times and quantities exact?', a: 'Members share what works for them. Adjust salt, spice and time to your own taste and kitchen.' },
      { q: 'Can I ask about food allergies?', a: 'Please talk to a doctor for allergy or medical diet advice. Community answers are for everyday cooking only.' },
    ],
  },
  {
    slug: 'kerala-travel-doubts',
    title: 'യാത്രാ സംശയങ്ങൾ',
    english: 'Kerala travel questions in Malayalam',
    description: 'Travel questions in Malayalam about Kerala destinations, buses and trains, and trips home from the Gulf.',
    intro: [
      'കേരളത്തിലെ യാത്രാ സ്ഥലങ്ങൾ, ബസ്, ട്രെയിൻ ബുക്കിംഗ്, നാട്ടിലേക്കുള്ള ടിക്കറ്റ് എന്നിവയെക്കുറിച്ചുള്ള ചോദ്യങ്ങൾ ഇവിടെ ചോദിക്കാം.',
      'Questions on Kerala destinations, bus and train booking, and flight tickets home from the Gulf.',
    ],
    examples: ['മൂന്നാറിലേക്ക് എപ്പോൾ പോകുന്നതാണ് നല്ലത്?', 'KSRTC ബസ് ടിക്കറ്റ് ഓൺലൈനായി എങ്ങനെ ബുക്ക് ചെയ്യാം?', 'നാട്ടിലേക്ക് ടിക്കറ്റ് എത്ര നേരത്തെ എടുക്കണം?'],
    faqs: [
      { q: 'Are fares and timings current?', a: 'Fares and timetables change. Check the official operator website or app before you travel.' },
      { q: 'Can I share travel tips for my district?', a: 'Yes. Local tips help other travellers, so please share them in Malayalam or Manglish.' },
    ],
  },
  {
    slug: 'tech-doubts-malayalam',
    title: 'സാങ്കേതിക സംശയങ്ങൾ',
    english: 'Phone and technology questions in Malayalam',
    description: 'Phone, WhatsApp, laptop and internet questions in Malayalam, answered in simple language.',
    intro: [
      'ഫോൺ, WhatsApp, ലാപ്ടോപ്പ്, ഇന്റർനെറ്റ് എന്നിവയെക്കുറിച്ചുള്ള സംശയങ്ങൾ മലയാളത്തിൽ ലളിതമായി ചോദിക്കാം.',
      'Questions about phones, WhatsApp, laptops and the internet, answered in simple Malayalam.',
    ],
    examples: ['ഫോണിൽ മലയാളം ടൈപ്പ് ചെയ്യുന്നത് എങ്ങനെ?', 'WhatsApp ചാറ്റ് ബാക്കപ്പ് എങ്ങനെ എടുക്കാം?', 'പുതിയ ലാപ്ടോപ്പ് വാങ്ങുമ്പോൾ ഏത് നോക്കണം?'],
    faqs: [
      { q: 'Should I share my passwords or OTPs?', a: 'Never. Do not post passwords, OTPs or bank details in a question.' },
      { q: 'Will answers fit my phone model?', a: 'Settings differ by model. Mention your phone brand and Android or iOS version to get a more accurate answer.' },
    ],
  },
  {
    slug: 'parenting-doubts',
    title: 'കുട്ടികളും കുടുംബവും',
    english: 'Parenting and family questions in Malayalam',
    description: 'Parenting, child care and family questions in Malayalam, shared by parents in Kerala and the Gulf.',
    intro: [
      'കുട്ടികളുടെ ഭക്ഷണം, ഉറക്കം, പഠനം, സ്ക്രീൻ സമയം, കുടുംബ ജീവിതം എന്നിവയെക്കുറിച്ചുള്ള ചോദ്യങ്ങൾ മലയാളത്തിൽ ചോദിക്കാം.',
      'Questions on children\'s food, sleep, study, screen time and family life, from parents in Kerala and the Gulf.',
    ],
    examples: ['രണ്ട് വയസ്സുള്ള കുട്ടിയുടെ ഭക്ഷണം എങ്ങനെ?', 'കുട്ടികളുടെ മൊബൈൽ സ്ക്രീൻ സമയം എങ്ങനെ നിയന്ത്രിക്കാം?', 'Gulf-ൽ കുടുംബത്തോടൊപ്പം താമസിക്കാൻ എന്ത് അറിയണം?'],
    faqs: [
      { q: 'Is this medical advice for my child?', a: 'No. For a child\'s illness, growth concern or medicine, consult a paediatrician.' },
      { q: 'Can I share what worked for my family?', a: 'Yes. Share your experience and say that it is what worked for you.' },
    ],
  },
  {
    slug: 'kerala-govt-schemes-doubts',
    title: 'സർക്കാർ സേവന സംശയങ്ങൾ',
    english: 'Kerala government services questions in Malayalam',
    description: 'Questions about ration cards, pensions, certificates and government services in Kerala, in Malayalam.',
    intro: [
      'റേഷൻ കാർഡ്, പെൻഷൻ, സർട്ടിഫിക്കറ്റ്, സർക്കാർ പദ്ധതികൾ എന്നിവയെക്കുറിച്ചുള്ള സംശയങ്ങൾ മലയാളത്തിൽ ചോദിക്കാം.',
      'Questions about ration cards, pensions, certificates and government schemes in Kerala.',
    ],
    examples: ['റേഷൻ കാർഡിൽ പേര് ചേർക്കുന്നത് എങ്ങനെ?', 'വാർധക്യ പെൻഷന് അപേക്ഷിക്കാൻ എന്ത് രേഖകൾ വേണം?', 'ജനന സർട്ടിഫിക്കറ്റ് ഓൺലൈനായി എങ്ങനെ എടുക്കാം?'],
    faqs: [
      { q: 'Where do I confirm the current process?', a: 'Check the official Kerala government service portal or your local office. Procedures and documents can change.' },
      { q: 'Should I share my ID numbers?', a: 'No. Do not post Aadhaar, ration card or other ID numbers. Describe the problem instead.' },
    ],
  },
];

export const getDoubtPage = (slug: string) => DOUBT_PAGES.find((p) => p.slug === slug) ?? null;
