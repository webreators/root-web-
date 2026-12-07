export const LANGS = ["en", "ar"] as const;
export type Lang = (typeof LANGS)[number];
export const isLang = (l: string): l is Lang => (LANGS as readonly string[]).includes(l);

export const t = {
  en: { dir: "ltr", search: "Search Root Web", featured: "Featured article", updates: "Today's updates", none: "No updates yet.", contents: "Contents", refs: "References", confidence: "Confidence", disputed: "Disputed claims", otherSources: "Other sources say", related: "Related articles", report: "Report an error", send: "Send" },
  ar: { dir: "rtl", search: "ابحث في Root Web", featured: "مقال مميز", updates: "تحديثات اليوم", none: "لا توجد تحديثات بعد.", contents: "المحتويات", refs: "المراجع", confidence: "درجة الثقة", disputed: "ادعاءات متنازع عليها", otherSources: "تقول مصادر أخرى", related: "مقالات ذات صلة", report: "الإبلاغ عن خطأ", send: "إرسال" },
} as const;
