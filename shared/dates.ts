/*!
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

export type ParsedIndianDate = { date: string; year: number; month: number; day: number; confidence: "exact" | "inferred" | "weekday" };

const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4, may: 5,
  jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8, sep: 9, sept: 9, september: 9,
  oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12,
  ಕನ್ನಡ: 1, ಜನವರಿ: 1, ಫೆಬ್ರವರಿ: 2, ಮಾರ್ಚ್: 3, ಏಪ್ರಿಲ್: 4, ಮೇ: 5, ಜೂನ್: 6, ಜುಲೈ: 7, ಆಗಸ್ಟ್: 8, ಸೆಪ್ಟೆಂಬರ್: 9, ಅಕ್ಟೋಬರ್: 10, ನವೆಂಬರ್: 11, ಡಿಸೆಂಬರ್: 12,
  जनवरी: 1, फरवरी: 2, फ़रवरी: 2, मार्च: 3, अप्रैल: 4, मई: 5, जून: 6, जुलाई: 7, अगस्त: 8, सितंबर: 9, अक्टूबर: 10, नवंबर: 11, दिसंबर: 12,
};
const WEEKDAYS: Record<string, number> = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6, ಭಾನುವಾರ: 0, ಸೋಮವಾರ: 1, ಮಂಗಳವಾರ: 2, ಬುಧವಾರ: 3, ಗುರುವಾರ: 4, ಶುಕ್ರವಾರ: 5, ಶನಿವಾರ: 6, रविवार: 0, सोमवार: 1, मंगलवार: 2, बुधवार: 3, गुरुवार: 4, शुक्रवार: 5, शनिवार: 6 };

const pad = (n: number) => String(n).padStart(2, "0");
export const toDateString = (date: Date): string => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
export const parseDateString = (value: string): Date => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new Error("Date must be YYYY-MM-DD");
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) throw new Error("Invalid calendar date");
  return date;
};

const normalise = (text: string) => text.trim().toLocaleLowerCase("en-IN").replace(/[,.]/g, " ").replace(/\s+/g, " ");
const resolveYear = (year: number | undefined, month: number, day: number, now: Date) => {
  if (year) return year < 100 ? 2000 + year : year;
  const candidate = new Date(now.getFullYear(), month - 1, day);
  return candidate < new Date(now.getFullYear(), now.getMonth(), now.getDate()) ? now.getFullYear() + 1 : now.getFullYear();
};
const valid = (year: number, month: number, day: number): ParsedIndianDate => {
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) throw new Error("Invalid calendar date");
  return { date: toDateString(date), year, month, day, confidence: "exact" };
};

/** Parses day-first Indian forms and English/Kannada/Hindi month names without locale ambiguity. */
export const parseIndianDate = (input: string, now = new Date()): ParsedIndianDate | null => {
  const text = normalise(input).replace(/[०-९೦-೯]/g, char => String(char.charCodeAt(0) - (char >= "೦" ? 0x0CE6 : 0x0966))).replace(/(\d)(st|nd|rd|th)\b/g, "$1");
  const explicit = text.match(/(?:^|\s)(\d{4})-(\d{2})-(\d{2})(?:$|\s)/);
  if (explicit) return valid(Number(explicit[1]), Number(explicit[2]), Number(explicit[3]));
  if (/^(?:today|ಇಂದು|आज)$/.test(text)) return { ...valid(now.getFullYear(), now.getMonth()+1, now.getDate()), confidence: "inferred" };
  if (/^(?:tomorrow|ನಾಳೆ|कल)$/.test(text)) { const tomorrow = new Date(now); tomorrow.setDate(tomorrow.getDate()+1); return { ...valid(tomorrow.getFullYear(), tomorrow.getMonth()+1, tomorrow.getDate()), confidence: "inferred" }; }
  const numeric = text.match(/(?:^|\s)(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{2,4}))?(?=$|\s|[?!])/);
  if (numeric) {
    const month = Number(numeric[2]);
    const year = resolveYear(numeric[3] ? Number(numeric[3]) : undefined, month, Number(numeric[1]), now);
    return valid(year, month, Number(numeric[1]));
  }
  const named = text.match(/(?:^|\s)(\d{1,2})\s+([^\s?!]+)(?:\s+(\d{2,4}))?(?=$|\s|[?!])/);
  if (named) {
    const month = MONTHS[named[2]];
    if (!month) return null;
    const year = resolveYear(named[3] ? Number(named[3]) : undefined, month, Number(named[1]), now);
    return valid(year, month, Number(named[1]));
  }
  const weekday = text.match(/^(?:next\s+)?([^\s]+)(?:\s+in\s+([^\s]+))?$/);
  if (weekday && WEEKDAYS[weekday[1]] !== undefined) {
    const wanted = WEEKDAYS[weekday[1]];
    if (weekday[2] && MONTHS[weekday[2]]) {
      const month = MONTHS[weekday[2]];
      const year = now.getFullYear() + (month <= now.getMonth() ? 1 : 0);
      const first = new Date(year, month - 1, 1);
      first.setDate(1 + ((wanted - first.getDay() + 7) % 7));
      return { ...valid(first.getFullYear(), first.getMonth() + 1, first.getDate()), confidence: "weekday" };
    }
    const result = new Date(now); result.setDate(result.getDate() + ((wanted - result.getDay() + 7) % 7 || 7));
    return { ...valid(result.getFullYear(), result.getMonth() + 1, result.getDate()), confidence: "weekday" };
  }
  return null;
};

export const formatLongDate = (date: string | Date): string => {
  const value = typeof date === "string" ? parseDateString(date) : date;
  return new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(value);
};
