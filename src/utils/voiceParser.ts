import { Category, CreditCard, IncomeCategory, PaymentSourceType, TransactionType } from '../types';
import { LanguageCode } from '../i18n/translations';

export interface ParsedVoiceResult {
  amount: number;
  categoryId: string;
  type: TransactionType;
  sourceType: PaymentSourceType;
  creditCardId?: string;
  note: string;
  rawTranscript: string;
}

const TR_NUMBER_MAP: Record<string, number> = {
  'sıfır': 0,
  'yarım': 0.5,
  'buçuk': 0.5,
  'bir': 1,
  'iki': 2,
  'üç': 3,
  'dört': 4,
  'beş': 5,
  'altı': 6,
  'yedi': 7,
  'sekiz': 8,
  'dokuz': 9,
  'on': 10,
  'yirmi': 20,
  'otuz': 30,
  'kırk': 40,
  'elli': 50,
  'altmış': 60,
  'yetmiş': 70,
  'seksen': 80,
  'doksan': 90,
  'yüz': 100,
  'bin': 1000,
  'milyon': 1000000,
};

const EN_NUMBER_MAP: Record<string, number> = {
  'zero': 0,
  'one': 1,
  'two': 2,
  'three': 3,
  'four': 4,
  'five': 5,
  'six': 6,
  'seven': 7,
  'eight': 8,
  'nine': 9,
  'ten': 10,
  'twenty': 20,
  'thirty': 30,
  'forty': 40,
  'fifty': 50,
  'sixty': 60,
  'seventy': 70,
  'eighty': 80,
  'ninety': 90,
  'hundred': 100,
  'thousand': 1000,
};

// Turkish category keywords
const TR_CATEGORY_KEYWORDS: Record<string, string[]> = {
  'cat-food': [
    'yemek', 'restoran', 'lokanta', 'döner', 'kebap', 'pizza', 'burger', 'lahmacun',
    'öğle', 'akşam', 'kahvaltı', 'yemeksepeti', 'getir yemek', 'köfte', 'çorba', 'dürüm',
    'pide', 'tavuk', 'balık', 'makarna', 'fast food'
  ],
  'cat-groceries': [
    'market', 'bakkal', 'süpermarket', 'migros', 'a101', 'bim', 'şok', 'carrefour',
    'manav', 'kasap', 'gıda', 'ekmek', 'su', 'alışveriş', 'file', 'tarım kredi', 'deterjan',
    'peynir', 'süt', 'yumurta', 'manavdan'
  ],
  'cat-coffee': [
    'kahve', 'starbucks', 'tatlı', 'pasta', 'çay', 'latte', 'espresso', 'dondurma',
    'baklava', 'çikolata', 'fırın', 'pastane', 'kahvesi', 'waffle', 'kruvasan'
  ],
  'cat-transport': [
    'taksi', 'benzin', 'yakıt', 'mazot', 'otobüs', 'metro', 'akbil', 'martı', 'uber',
    'bilet', 'uçak', 'yol', 'otopark', 'hgs', 'ogs', 'shell', 'opet', 'petrol', 'bp',
    'dolmuş', 'minibüs', 'vapur', 'tren', 'ulaşım'
  ],
  'cat-bills': [
    'fatura', 'internet', 'netflix', 'spotify', 'youtube', 'elektrik', 'su faturası',
    'doğalgaz', 'telefon', 'turkcell', 'vodafone', 'türk telekom', 'aidat', 'kira',
    'abonelik', 'disney', 'icloud', 'digiturk', 'd-smart'
  ],
  'cat-entertainment': [
    'sinema', 'tiyatro', 'oyun', 'steam', 'eğlence', 'konser', 'bar', 'pub', 'gece',
    'kulüp', 'playstation', 'biletix', 'etkinlik', 'lunapark'
  ],
  'cat-tobacco': [
    'sigara', 'tütün', 'alkol', 'bira', 'şarap', 'tekel', 'rakı', 'viski', 'votka', 'puro'
  ],
  'cat-care': [
    'kuaför', 'berber', 'kozmetik', 'bakım', 'şampuan', 'eczane', 'ilaç', 'parfüm',
    'tıraş', 'makyaj', 'cilt', 'gratis', 'watsons', 'rossmann', 'sağlık'
  ],
  'cat-clothing': [
    'giyim', 'kıyafet', 'pantolon', 'tişört', 'ayakkabı', 'zara', 'lcw', 'mango',
    'elbise', 'mont', 'ceket', 'çanta', 'h&m', 'koton', 'boyner', 'sneaker'
  ],
  'cat-electronics': [
    'elektronik', 'telefon', 'bilgisayar', 'kulaklık', 'şarj', 'kablo', 'teknoloji',
    'mediamarkt', 'vatan', 'apple', 'tablet', 'monitör', 'klavye', 'mouse'
  ],
  'cat-gifts': [
    'hediye', 'çiçek', 'sürpriz', 'doğum günü', 'armağan'
  ],
  'cat-education': [
    'kurs', 'okul', 'kitap', 'eğitim', 'harç', 'vergi', 'ceza', 'noter', 'pasaport', 'ehliyet'
  ],
};

// Turkish Income Keywords
const TR_INCOME_KEYWORDS: Record<string, string[]> = {
  'inc-salary': ['maaş', 'avans', 'aylık', 'bordro', 'prim', 'şirket ödemesi'],
  'inc-cash': ['nakit geldi', 'harçlık', 'borç ödemesi', 'hediye para'],
  'inc-freelance': ['freelance', 'ek iş', 'proje', 'tasarım', 'yazılım işi', 'danışmanlık'],
  'inc-rent': ['kira geliri', 'kiracı', 'kira yattı', 'kira aldım'],
  'inc-dividends': ['temettü', 'faiz', 'kâr payı', 'borsa kazancı', 'kripto kazancı'],
};

// English Category Keywords
const EN_CATEGORY_KEYWORDS: Record<string, string[]> = {
  'cat-food': ['lunch', 'dinner', 'food', 'restaurant', 'meal', 'burger', 'pizza', 'breakfast'],
  'cat-groceries': ['grocery', 'groceries', 'supermarket', 'market', 'walmart', 'food shopping', 'bread', 'milk'],
  'cat-coffee': ['coffee', 'starbucks', 'cafe', 'dessert', 'cake', 'tea', 'latte', 'bakery'],
  'cat-transport': ['taxi', 'uber', 'gas', 'fuel', 'bus', 'subway', 'train', 'flight', 'parking'],
  'cat-bills': ['bill', 'internet', 'netflix', 'spotify', 'electricity', 'water bill', 'rent', 'subscription'],
  'cat-entertainment': ['movie', 'cinema', 'game', 'steam', 'concert', 'bar', 'club', 'party'],
  'cat-clothing': ['clothes', 'shirt', 'pants', 'shoes', 'jacket', 'shopping', 'dress'],
  'cat-care': ['pharmacy', 'medicine', 'haircut', 'barber', 'cosmetics', 'salon'],
};

// English income keywords
const EN_INCOME_KEYWORDS: Record<string, string[]> = {
  'inc-salary': ['salary', 'paycheck', 'wage', 'wages', 'bonus'],
  'inc-freelance': ['freelance', 'side job', 'consulting'],
  'inc-rent': ['rental income', 'tenant', 'rent received'],
  'inc-dividends': ['dividend', 'interest'],
  'inc-cash': ['cash gift', 'allowance'],
};

/** Whole words for English, so "barber" is not read as "bar". Turkish adds suffixes, so parts of words count. */
function mentions(text: string, keyword: string, lang: LanguageCode): boolean {
  return lang === 'tr' ? text.includes(keyword) : new RegExp(`\\b${keyword}s?\\b`).test(text);
}

/**
 * Extracts a numeric amount from spoken text.
 * Handles both digits ("250", "45.50", "25 bin") and word numbers ("yüz elli").
 */
function extractAmount(text: string): number {
  const clean = text.toLowerCase().trim().replace(/(\d)[.,](?=\d{3}(?!\d))/g, '$1'); // 1,200 and 1.200 are both 1200

  // 1. Check for "X bin" e.g. "45 bin", "2.5 bin"
  const binMatch = clean.match(/(\d+(?:[.,]\d+)?)\s*(?:bin|thousand|k\b)/i);
  if (binMatch) {
    const val = parseFloat(binMatch[1].replace(',', '.'));
    if (!isNaN(val)) return val * 1000;
  }

  // 2. Check for explicit numbers with optional currency: "250 lira", "45.50 tl", "$50"
  const digitMatch = clean.match(/(\d+(?:[.,]\d+)?)/);
  if (digitMatch) {
    const val = parseFloat(digitMatch[1].replace(',', '.'));
    if (!isNaN(val) && val > 0) return val;
  }

  // 3. Check for spoken Turkish number words
  const words = clean.split(/\s+/);
  let totalWordsValue = 0;
  let currentGroup = 0;
  let foundAnyNumber = false;

  for (const w of words) {
    const num = TR_NUMBER_MAP[w] ?? EN_NUMBER_MAP[w];
    if (num !== undefined) {
      foundAnyNumber = true;
      if (num === 1000 || num === 1000000) {
        if (currentGroup === 0) currentGroup = 1;
        totalWordsValue += currentGroup * num;
        currentGroup = 0;
      } else if (num === 100) {
        if (currentGroup === 0) currentGroup = 1;
        currentGroup = currentGroup * 100;
      } else {
        currentGroup += num;
      }
    }
  }
  totalWordsValue += currentGroup;

  if (foundAnyNumber && totalWordsValue > 0) {
    return totalWordsValue;
  }

  return 0;
}

/**
 * Parses user voice transcript and returns structured transaction data.
 */
export function parseVoiceExpense(
  transcript: string,
  categories: Category[],
  incomeCategories: IncomeCategory[],
  cards: CreditCard[],
  lang: LanguageCode = 'en'
): ParsedVoiceResult {
  const clean = transcript.toLowerCase().trim();
  const amount = extractAmount(clean);

  // 1. Detect Transaction Type (Income vs Expense)
  const isIncome =
    clean.includes('maaş') ||
    clean.includes('avans') ||
    clean.includes('gelir') ||
    clean.includes('yattı') ||
    clean.includes('geldi') ||
    clean.includes('tahsilat') ||
    clean.includes('kazandım') ||
    clean.includes('hesabıma geçti') ||
    ['income', 'deposit', 'deposited', 'received', 'earned', ...Object.values(EN_INCOME_KEYWORDS).flat()].some((kw) => mentions(clean, kw, 'en'));

  const type: TransactionType = isIncome ? 'income' : 'expense';

  // 2. Detect Payment Source (Credit Card vs Cash/Bank)
  let sourceType: PaymentSourceType = 'cash_bank';
  let matchedCardId: string | undefined = undefined;

  const cardKeywords = [
    'kart', 'kredi kartı', 'kartla', 'karttan', 'kredi kartından',
    'kredi kartımla', 'kartımla', 'pos', 'card', 'credit card', 'credit', 'visa', 'mastercard'
  ];

  const hasCardKeyword = cardKeywords.some((k) => mentions(clean, k, lang));

  // Also check if any registered credit card name was spoken (e.g. "Garanti", "Yapı Kredi", "Enpara", "Axess")
  let cardNameMatch = cards.find((c) =>
    clean.includes(c.name.toLowerCase().trim()) ||
    (c.last4 && clean.includes(c.last4))
  );

  if (hasCardKeyword || cardNameMatch) {
    sourceType = 'credit_card';
    matchedCardId = cardNameMatch?.id || cards[0]?.id;
  } else {
    sourceType = 'cash_bank';
  }

  // 3. Detect Category
  let categoryId = '';

  if (isIncome) {
    // Check income categories
    for (const [catId, keywords] of Object.entries(lang === 'tr' ? TR_INCOME_KEYWORDS : EN_INCOME_KEYWORDS)) {
      if (keywords.some((kw) => mentions(clean, kw, lang))) {
        categoryId = catId;
        break;
      }
    }
    // Check against user's actual income categories
    if (!categoryId) {
      const match = incomeCategories.find((ic) => clean.includes(ic.name.toLowerCase()));
      if (match) categoryId = match.id;
    }
    // Default income category
    if (!categoryId) {
      categoryId = incomeCategories[0]?.id || 'inc-salary';
    }
  } else {
    const keywordsDict = lang === 'tr' ? TR_CATEGORY_KEYWORDS : EN_CATEGORY_KEYWORDS;
    for (const [catId, keywords] of Object.entries(keywordsDict)) {
      if (keywords.some((kw) => mentions(clean, kw, lang))) {
        // Verify this category ID exists in active categories
        if (categories.some((c) => c.id === catId)) {
          categoryId = catId;
          break;
        }
      }
    }

    // Also check direct match with user category names
    if (!categoryId) {
      const directMatch = categories.find((c) =>
        clean.includes(c.name.toLowerCase().trim())
      );
      if (directMatch) {
        categoryId = directMatch.id;
      }
    }

    // Unknown expenses go to Other
    if (!categoryId) {
      categoryId = categories.find((c) => c.id === 'cat-other')?.id || categories[0]?.id || 'cat-other';
    }
  }

  // 4. Construct Clean Note
  // Remove numbers and currency keywords from raw text to create clean note
  let note = transcript
    .replace(/\b\d+(?:[.,]\d+)*\s*(?:tl|lira|bin|kuruş|thousand|k|bucks|dollars?|euros?|pounds?|€|\$|₺)?\b/gi, '')
    .replace(/\b(verdim|ödedim|harcadım|aldım|yaptım|tuttu|tutmuş|kartla|karttan|nakit|nakitle|kredi kartıyla|paid|spent|bought|by card|with card|in cash|cash|received|deposited)\b/gi, '')
    .replace(/[$€£₺]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:on|for|at) /i, '');

  // If note ended up too short or empty, use category name or original transcript
  if (!note || note.length < 2) {
    const matchedCategory = categories.find((c) => c.id === categoryId);
    note = matchedCategory?.name || transcript.slice(0, 30);
  } else {
    // Capitalize first letter
    note = note.charAt(0).toUpperCase() + note.slice(1);
  }

  return {
    amount,
    categoryId,
    type,
    sourceType,
    creditCardId: sourceType === 'credit_card' ? matchedCardId : undefined,
    note,
    rawTranscript: transcript,
  };
}

/**
 * Returns BCP-47 speech recognition language code based on app's selected language.
 */
export function getSpeechRecognitionLocale(lang: LanguageCode): string {
  switch (lang) {
    case 'tr':
      return 'tr-TR';
    case 'en':
      return 'en-US';
    case 'es':
      return 'es-ES';
    case 'fr':
      return 'fr-FR';
    case 'zh':
      return 'zh-CN';
    case 'hi':
      return 'hi-IN';
    default:
      return 'en-US';
  }
}
