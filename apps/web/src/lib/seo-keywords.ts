// Search keywords by topic, taken from the askvyo keyword list (Semrush India data, Dec 2026).
// Meta keywords are a weak signal; the same terms are also used in titles and descriptions.

export const BRAND_KEYWORDS = [
  'quora malayalam', 'malayalam quora', 'malayalam q&a', 'malayalam questions and answers', 'ask questions in malayalam',
  'malayalam question answer website', 'malayalam community', 'kerala q&a', 'malayali q&a platform', 'askvyo',
  'ചോദ്യോത്തരം', 'മലയാളം ചോദ്യോത്തരം', 'മലയാളം ചോദ്യങ്ങൾ', 'ചോദ്യങ്ങളും ഉത്തരങ്ങളും', 'മലയാളത്തിൽ ചോദിക്കാം',
  'സംശയങ്ങൾ ചോദിക്കാം', 'മലയാളം ക്വോറ', 'മലയാളി കൂട്ടായ്മ',
];

const TOPICS: { test: RegExp; keywords: string[] }[] = [
  {
    test: /norka|nri|gulf|pravasi|uae|dubai|visa|iqama|job|ജോലി|പ്രവാസി|ഗൾഫ്|നോർക്ക/i,
    keywords: [
      'norka id card', 'norka registration', 'norka roots id card apply online', 'norka pravasi id card benefits', 'norka insurance',
      'നോർക്ക രജിസ്ട്രേഷൻ', 'നോർക്ക ഐഡി കാർഡ്', 'പ്രവാസി ക്ഷേമനിധി', 'പ്രവാസി ബിസിനസ് ആശയങ്ങൾ', 'ഗൾഫ് ജോലി', 'gulf job kerala',
      'nursing jobs abroad kerala', 'nri banking kerala', 'nri home loan kerala', 'uae visa malayalam', 'uae golden visa malayalam',
      'uae driving license for malayalis', 'saudi iqama malayalam', 'gratuity calculation uae malayalam',
    ],
  },
  {
    test: /ration|licen[cs]e|land|govt|government|scheme|certificate|റേഷൻ|സർക്കാർ|ഭൂ/i,
    keywords: [
      'kerala ration card', 'kerala ration card online apply', 'റേഷൻ കാർഡ്', 'kerala driving license', 'kerala land registration',
      'land tax online payment kerala', 'ഭൂനികുതി ഓൺലൈൻ', 'kerala govt schemes', 'ലൈഫ് മിഷൻ', 'kerala birth certificate online',
      'kerala marriage registration online',
    ],
  },
  {
    test: /psc|exam|\bgk\b|general knowledge|പിഎസ്|പരീക്ഷ/i,
    keywords: [
      'kerala psc questions', 'kerala psc malayalam', 'kerala psc preparation', 'പിഎസ്‌സി ചോദ്യങ്ങൾ', 'പിഎസ്‌സി പരീക്ഷ തയ്യാറെടുപ്പ്',
      'psc previous year question papers', 'malayalam general knowledge',
    ],
  },
  {
    test: /educat|study|histor|grammar|student|school|college|ചരിത്ര|വ്യാകരണ|പഠന|വിദ്യാഭ്യാസ/i,
    keywords: [
      'kerala history', 'കേരള ചരിത്രം', 'malayalam grammar', 'മലയാളം വ്യാകരണം', 'study in germany from kerala', 'kerala students abroad',
    ],
  },
  {
    test: /health|ayurved|diabet|hair|ആരോഗ്യ|ആയുർവേദ|പ്രമേഹ/i,
    keywords: [
      'ayurveda treatment kerala', 'ആയുർവേദ ചികിത്സ', 'ayurvedic remedies malayalam', 'kerala health insurance',
      'health insurance for parents in kerala', 'malayalam health tips', 'ആരോഗ്യ ടിപ്പുകൾ', 'പ്രമേഹം ഭക്ഷണക്രമം', 'മുടി കൊഴിച്ചിൽ പരിഹാരം',
    ],
  },
  {
    test: /business|money|financ|loan|invest|insur|ബിസിനസ്|വായ്പ|നിക്ഷേപ|ലോൺ/i,
    keywords: [
      'kerala business ideas', 'small business ideas malayalam', 'ബിസിനസ് ആശയങ്ങൾ', 'വീട് ലോൺ', 'മ്യൂച്വൽ ഫണ്ട് മലയാളം', 'നിക്ഷേപം എങ്ങനെ തുടങ്ങാം',
    ],
  },
  {
    test: /nurs|nursing|recruit|agency|നഴ്സ്/i,
    keywords: [
      'nursing jobs abroad kerala', 'nurse jobs in gulf', 'dha prometric malayalam', 'haad moh nurse license', 'overseas nursing recruitment kerala',
      'നഴ്സിംഗ് ജോലി വിദേശത്ത്', 'ഗൾഫ് നഴ്സ് ജോലി', 'recruitment agency fraud kerala',
    ],
  },
  {
    test: /gratuity|labou?r|contract|salary|end of service|ഗ്രാറ്റുവിറ്റി|ശമ്പളം/i,
    keywords: [
      'uae gratuity calculator', 'end of service benefits uae', 'uae labour law malayalam', 'uae notice period resignation', 'uae employment contract',
      'ഗ്രാറ്റുവിറ്റി കണക്കാക്കുന്നത് എങ്ങനെ', 'യുഎഇ തൊഴിൽ നിയമം', 'ശമ്പളം വൈകിയാൽ പരാതി',
    ],
  },
  {
    test: /banking|nre|nro|remit|transfer|money|ബാങ്ക്|പണം/i,
    keywords: [
      'nre vs nro account', 'nre account benefits', 'send money to kerala from uae', 'cheapest way to send money to india', 'nri fixed deposit kerala',
      'nri bank account malayalam', 'പണം നാട്ടിലേക്ക് അയക്കാൻ', 'എൻആർഇ അക്കൗണ്ട്',
    ],
  },
  {
    test: /driving|licen[cs]e|ലൈസൻസ്/i,
    keywords: [
      'uae driving licence for indians', 'convert indian licence to uae', 'uae driving test tips', 'dubai driving school malayalam',
      'യുഎഇ ഡ്രൈവിംഗ് ലൈസൻസ്', 'ഇന്ത്യൻ ലൈസൻസ് യുഎഇയിൽ',
    ],
  },
  {
    test: /land|property|mutation|registration|tax|ഭൂമി|വസ്തു|പോക്കുവരവ്/i,
    keywords: [
      'kerala land tax online', 'kerala land mutation', 'pokkuvaravu online', 'kerala property registration', 'kerala land records online',
      'ഭൂമി രജിസ്ട്രേഷൻ', 'പോക്കുവരവ്', 'വസ്തു രേഖകൾ',
    ],
  },
  {
    test: /insur|ഇൻഷുറൻസ്/i,
    keywords: [
      'health insurance for parents kerala', 'best health insurance kerala', 'health insurance waiting period', 'claim rejected health insurance',
      'ഹെൽത്ത് ഇൻഷുറൻസ്', 'ഇൻഷുറൻസ് ക്ലെയിം',
    ],
  },
  {
    test: /farm|agri|കൃഷി/i,
    keywords: ['kerala farming', 'കൃഷി രീതികൾ', 'ജൈവകൃഷി', 'തെങ്ങ് കൃഷി'],
  },
  {
    test: /food|cook|recipe|വിഭവ|പാചക/i,
    keywords: ['malayalam cooking', 'kerala recipes malayalam', 'നാടൻ വിഭവങ്ങൾ'],
  },
  {
    test: /travel|tour|trip|യാത്ര/i,
    keywords: ['kerala travel tips', 'കേരളത്തിലെ സ്ഥലങ്ങൾ കാണാൻ'],
  },
];

/** Keywords for a topic page: the brand set plus the groups that match the topic's slug or name. */
export function keywordsForTopic(slug: string, name: string): string[] {
  const text = `${slug} ${name}`;
  const out = new Set<string>([name, `${name} Malayalam`, `${name} questions`, ...BRAND_KEYWORDS.slice(0, 8)]);
  for (const g of TOPICS) if (g.test.test(text)) g.keywords.forEach((k) => out.add(k));
  return [...out].slice(0, 30);
}

/** Every site-level keyword, for the root layout. */
export const ALL_TOPIC_KEYWORDS: string[] = [...new Set([...BRAND_KEYWORDS, ...TOPICS.flatMap((g) => g.keywords)])];
