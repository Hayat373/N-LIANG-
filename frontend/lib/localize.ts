// Amharic for values that arrive from the backend's sample data in English
// (areas, contact notes, providers, case status). Unknown values fall through unchanged.
// Native speakers should review these along with i18n.ts.
const AM: Record<string, string> = {
  // areas
  Bole: "ቦሌ",
  Lideta: "ልደታ",
  "Lideta sub-city": "ልደታ ክፍለ ከተማ",
  "Telegram / phone": "ቴሌግራም / ስልክ",
  "city centre": "መሀል ከተማ",
  "every police station": "በሁሉም ፖሊስ ጣቢያ",
  "location shared only by a case worker": "አድራሻው በጉዳይ ሠራተኛ ብቻ ይነገራል",
  // contact
  "to be verified": "ገና ይረጋገጣል",
  "via case worker only": "በጉዳይ ሠራተኛ በኩል ብቻ",
  // providers
  "TVET college, Lideta (sample)": "ቴክኒክና ሙያ ኮሌጅ፣ ልደታ (ናሙና)",
  "Partner garment employer (sample)": "አጋር የልብስ ፋብሪካ (ናሙና)",
  "Microfinance partner (sample)": "አጋር ማይክሮፋይናንስ (ናሙና)",
  "TVET college (sample)": "ቴክኒክና ሙያ ኮሌጅ (ናሙና)",
  "Partner hotel (sample)": "አጋር ሆቴል (ናሙና)",
  "Beauty school partner (sample)": "አጋር የውበት ትምህርት ቤት (ናሙና)",
  "Community daycare (sample)": "የማህበረሰብ የሕፃናት ማቆያ (ናሙና)",
  "Women-focused bank programme (sample)": "ለሴቶች የተዘጋጀ የባንክ ፕሮግራም (ናሙና)",
  "Partner SME (sample)": "አጋር አነስተኛ ድርጅት (ናሙና)",
  "Tech hub partner (sample)": "አጋር የቴክኖሎጂ ማዕከል (ናሙና)",
  // cities
  "Addis Ababa": "አዲስ አበባ",
  Adama: "አዳማ",
  // skills
  bookkeeping: "ሂሳብ አያያዝ",
  childcare: "የሕፃናት እንክብካቤ",
  cleaning: "ጽዳት",
  computer: "ኮምፒውተር",
  cooking: "ምግብ ማብሰል",
  hairdressing: "ፀጉር ሥራ",
  selling: "ንግድ",
  sewing: "ስፌት",
  tailoring: "ልብስ ስፌት",
  // case status
  submitted: "ገብቷል",
  in_review: "እየታየ ነው",
  closed: "ተዘግቷል",
};

export function loc(value: string, lang: "am" | "en"): string {
  return lang === "am" ? (AM[value] ?? value) : value;
}
