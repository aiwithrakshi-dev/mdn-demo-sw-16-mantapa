/*!
 * Mantapa assistant · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import * as chrono from "chrono-node";
import { Router, Request, Response, RequestHandler } from "express";
import { z } from "zod";
import { formatLongDate, parseDateString, parseIndianDate, toDateString } from "../../shared/dates";

export type AssistantRow = Record<string, unknown>;
export type AssistantAuth = {
  userId?: number;
  name?: string;
  role?: string;
  venueId?: number | null;
  venue?: AssistantRow | null;
} & Record<string, unknown>;
export type AssistantResult = { insertId?: number | bigint; affectedRows?: number };
export type AssistantConnection = { query: (sql: string, params?: unknown[]) => Promise<[unknown, unknown]> };

export type AssistantDeps = {
  query: (sql: string, params?: unknown[]) => Promise<AssistantRow[]>;
  execute: (sql: string, params?: unknown[]) => Promise<AssistantResult>;
  tx: <T>(work: (connection: AssistantConnection) => Promise<T>) => Promise<T>;
  requireAuth?: RequestHandler;
  role?: (...roles: string[]) => RequestHandler;
  getAuth?: (req: Request) => AssistantAuth;
  requireVenue?: (req: Request, res: Response) => AssistantAuth | null;
  result: (res: Response, value: unknown, status?: number) => unknown;
  fail: (res: Response, status: number, code: string, message: string, fields?: unknown) => unknown;
  cleanRow: (row: AssistantRow) => Record<string, unknown>;
};

const DEFAULT_SLUG = "kaveri-convention-centre-demo";
const MODEL = "gemini-3.8-flash";
const MAX_TEXT = 1000;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT = 30;

const assistantInput = z.object({
  text: z.string().trim().min(1).max(MAX_TEXT),
  phone: z.string().trim().max(30).optional(),
  name: z.string().trim().max(180).optional(),
  slug: z.string().trim().max(180).optional(),
});
const replyInput = z.object({ text: z.string().trim().min(1).max(MAX_TEXT) });

export type AssistantLanguage = "en" | "kn" | "hi";
export type AssistantAction = "availability" | "hold" | "visit" | "handoff" | "tax" | "other";
export type AssistantIntent = { action: AssistantAction; datePhrase: string | null; language: AssistantLanguage };
export type AssistantDate = { date: string; confidence: "exact" | "inferred" | "weekday" };
export type AssistantFacts = {
  parsedDate: string | null;
  availableHallsSlots: Array<{
    hallId: number;
    hallName: string;
    slotId: number;
    slotName: string;
    startsAt: string;
    endsAt: string;
    capacity: { seated: number; floating: number };
  }>;
  rateBand: unknown | null;
  source: "live calendar";
  language: AssistantLanguage;
  muhurtham: { label: string; source: string; holdHours: number } | null;
  approvalRequired: boolean;
};

type Occupancy = { hall_id?: unknown; slot_id?: unknown; kind?: unknown; holder_id?: unknown; starts_at?: unknown; ends_at?: unknown; expires_at?: unknown };
type Hall = { id?: unknown; name?: unknown; seated_capacity?: unknown; floating_capacity?: unknown };
type Slot = { id?: unknown; name?: unknown; starts_at?: unknown; ends_at?: unknown };

const asObject = (value: unknown): AssistantRow => {
  if (value && typeof value === "object" && !Array.isArray(value)) return value as AssistantRow;
  if (typeof value === "string") {
    try {
      return asObject(JSON.parse(value));
    } catch {
      return {};
    }
  }
  return {};
};
const asNumber = (value: unknown, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};
const asString = (value: unknown, fallback = "") => value == null ? fallback : String(value);
const rowId = (row: AssistantRow | undefined) => row?.id == null ? 0 : asNumber(row.id);
const insertId = (value: AssistantResult) => asNumber(value.insertId);
const json = (value: unknown) => JSON.stringify(value ?? {});
const parseMessages = (value: unknown): AssistantRow[] => {
  const parsed = typeof value === "string" ? (() => { try { return JSON.parse(value); } catch { return []; } })() : value;
  return Array.isArray(parsed) ? parsed.filter(item => item && typeof item === "object") as AssistantRow[] : [];
};
const normaliseText = (value: string) => value.normalize("NFKC").toLocaleLowerCase("en-IN").replace(/\s+/g, " ").trim();
const phraseOccurs = (text: string, phrase: string) => normaliseText(text).includes(normaliseText(phrase));
const languageOf = (text: string): AssistantLanguage => /[\u0900-\u097F]/u.test(text) ? "hi" : /[\u0C80-\u0CFF]/u.test(text) ? "kn" : "en";

const actionWords: Record<AssistantAction, RegExp> = {
  availability: /(?:\b(?:free|available|availability|booked|open)\b|ಖಾಲಿ|ಲಭ್ಯ|ಬುಕ್|उपलब्ध|खाली|बुक)/i,
  hold: /(?:\b(?:hold|pencil|reserve)\b|ಪ್ರೊವಿಷನಲ್|ಹೋಲ್ಡ್|ಮುಂಗಡ|रोक|होल्ड|आरक्षित)/i,
  visit: /(?:\b(?:visit|site visit|tour)\b|देखना|मिलना|ಭೇಟಿ|ನೋಡಲು)/i,
  handoff: /(?:\b(?:person|human|agent|staff|desk|call me|talk)\b|ಮಾನವ|ವ್ಯಕ್ತಿ|ಸಿಬ್ಬಂದಿ|ಮನುಷ್ಯ|व्यक्ति|इंसान|स्टाफ)/i,
  tax: /(?:\b(?:tax|gst|igst|cgst|sgst)\b|ತೆರಿಗೆ|ಜಿಎಸ್ಟಿ|कर|जीएसटी)/i,
  other: /$a/i,
};

/** Pure, deterministic intent recognition. Unknown language is deliberately returned as null. */
export function detectAssistantIntent(text: string): AssistantAction | null {
  if (actionWords.tax.test(text)) return "tax";
  if (actionWords.handoff.test(text)) return "handoff";
  if (actionWords.hold.test(text)) return "hold";
  if (actionWords.visit.test(text)) return "visit";
  if (actionWords.availability.test(text)) return "availability";
  return null;
}

const MONTH_WORDS = "January|February|March|April|May|June|July|August|September|October|November|December|Jan|Feb|Mar|Apr|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec|ಜನವರಿ|ಫೆಬ್ರವರಿ|ಮಾರ್ಚ್|ಏಪ್ರಿಲ್|ಮೇ|ಜೂನ್|ಜುಲೈ|ಆಗಸ್ಟ್|ಸೆಪ್ಟೆಂಬರ್|ಅಕ್ಟೋಬರ್|ನವೆಂಬರ್|ಡಿಸೆಂಬರ್|जनवरी|फरवरी|फ़रवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|सितम्बर|अक्टूबर|नवंबर|दिसंबर";
const literalDatePattern = new RegExp(`(?:\\b\\d{4}-\\d{1,2}-\\d{1,2}\\b|\\b\\d{1,2}[/-]\\d{1,2}(?:[/-]\\d{2,4})?\\b|\\b\\d{1,2}(?:st|nd|rd|th)?\\s+(?:${MONTH_WORDS})(?:\\s+\\d{2,4})?\\b|\\b(?:next\\s+)?(?:Sunday|Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|ಭಾನುವಾರ|ಸೋಮವಾರ|ಮಂಗಳವಾರ|ಬುಧವಾರ|ಗುರುವಾರ|ಶುಕ್ರವಾರ|ಶನಿವಾರ|रविवार|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार)(?:\\s+in\\s+(?:${MONTH_WORDS}))?\\b)`, "iu");

/**
 * Parses only a date phrase that is present in the user's text. Chrono is intentionally
 * restricted to an explicit literal date candidate; it never receives a free-form guess.
 */
export function parseAssistantDate(text: string, now = new Date(), extractedPhrase?: string | null): AssistantDate | null {
  const candidate = extractedPhrase && phraseOccurs(text, extractedPhrase) ? extractedPhrase : literalDatePattern.exec(text)?.[0] ?? null;
  if (extractedPhrase && !phraseOccurs(text, extractedPhrase)) return null;
  const native = parseIndianDate(candidate ?? text, now);
  if (native) return { date: native.date, confidence: native.confidence };
  if (!candidate) return null;
  const chronoDate = chrono.parseDate(candidate, now, { forwardDate: true });
  if (!chronoDate || Number.isNaN(chronoDate.getTime())) return null;
  const date = toDateString(chronoDate);
  parseDateString(date);
  return { date, confidence: "exact" };
}

const parseGuestCount = (text: string): number | null => {
  const match = text.match(/\b(\d[\d,]*)\s*(?:guests?|people|persons?|members?|अतिथि|लोग|ಅತಿಥಿ|ಜನರು)\b/i);
  if (!match) return null;
  const count = Number(match[1].replace(/,/g, ""));
  return Number.isSafeInteger(count) && count > 0 ? count : null;
};

const timeMinutes = (value: unknown) => {
  const match = asString(value).match(/^(\d{1,2}):(\d{2})/);
  return match ? Number(match[1]) * 60 + Number(match[2]) : 0;
};
const overlaps = (aStart: unknown, aEnd: unknown, bStart: unknown, bEnd: unknown) => {
  const a = [timeMinutes(aStart), timeMinutes(aEnd)];
  const b = [timeMinutes(bStart), timeMinutes(bEnd)];
  return Math.max(a[0], b[0]) < Math.min(a[1], b[1]);
};
const isActiveOccupancy = (row: Occupancy) => {
  if (asString(row.kind) !== "hold") return true;
  const expires = row.expires_at == null ? NaN : new Date(String(row.expires_at)).getTime();
  return !Number.isFinite(expires) || expires > Date.now();
};

const findRateBand = (settings: AssistantRow): unknown | null => {
  const candidates = [
    settings.rateBand,
    settings.rateBands,
    settings.rateCard,
    settings.rates,
    asObject(settings.pricing).rateBand,
    asObject(settings.pricing).rateBands,
    asObject(settings.pricing).rates,
  ];
  for (const candidate of candidates) {
    if (candidate == null) continue;
    if (Array.isArray(candidate) && candidate.length === 0) continue;
    if (typeof candidate === "object" && Object.keys(candidate as object).length === 0) continue;
    return candidate;
  }
  return null;
};
const configuredRateText = (rate: unknown): string | null => {
  if (rate == null) return null;
  if (typeof rate === "string") return rate;
  const object = asObject(rate);
  const label = object.label ?? object.name ?? object.band;
  if (label) return String(label);
  const from = object.fromPaise ?? object.minimumPaise ?? object.minPaise;
  const to = object.toPaise ?? object.maximumPaise ?? object.maxPaise;
  if (from != null || to != null) return `configured ${from != null ? String(from) : ""}${from != null && to != null ? "–" : ""}${to != null ? String(to) : ""} paise`;
  return "configured rate band";
};

const modelSchema = {
  type: "object",
  properties: {
    action: { type: "string", enum: ["availability", "hold", "visit", "handoff", "tax", "other"] },
    datePhrase: { type: ["string", "null"] },
    language: { type: "string", enum: ["en", "kn", "hi"] },
  },
  required: ["action", "datePhrase", "language"],
  additionalProperties: false,
};
let modelListed: boolean | null = null;
let modelCheck: Promise<boolean> | null = null;
const apiBase = () => (process.env.MANUS_API_URL ?? "").replace(/\/$/, "");
const modelAvailable = async (): Promise<boolean> => {
  if (modelListed !== null) return modelListed;
  if (!apiBase() || !process.env.MANUS_API_KEY) return false;
  if (!modelCheck) {
    modelCheck = (async () => {
      try {
        const response = await fetch(`${apiBase()}/v1/models`, { headers: { authorization: `Bearer ${process.env.MANUS_API_KEY}` }, signal: AbortSignal.timeout(2500) });
        if (!response.ok) return false;
        const payload = await response.json() as { data?: Array<{ id?: string }> };
        return Array.isArray(payload.data) && payload.data.some(item => item.id === MODEL);
      } catch {
        return false;
      }
    })();
  }
  modelListed = await modelCheck;
  return modelListed;
};

const llmIntent = async (text: string, language: AssistantLanguage): Promise<AssistantIntent | null> => {
  if (!await modelAvailable()) return null;
  try {
    const response = await fetch(`${apiBase()}/v1/chat/completions`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.MANUS_API_KEY}`, "content-type": "application/json" },
      signal: AbortSignal.timeout(2500),
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: "Extract intent only. Never answer, invent dates, availability, prices, capacity, tax, people, or venue facts. Return the user's literal date phrase only if it appears verbatim in the user message. Use the requested language when clear." },
          { role: "user", content: text },
        ],
        reasoning: { effort: "low" },
        max_tokens: 800,
        response_format: { type: "json_schema", json_schema: { name: "intent", strict: true, schema: modelSchema } },
      }),
    });
    if (!response.ok) return null;
    const payload = await response.json() as { choices?: Array<{ message?: { content?: string } }> };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) return null;
    const parsed = JSON.parse(content) as Partial<AssistantIntent>;
    const action = parsed.action;
    const outputLanguage = parsed.language;
    if (!action || !["availability", "hold", "visit", "handoff", "tax", "other"].includes(action) || !outputLanguage || !["en", "kn", "hi"].includes(outputLanguage)) return null;
    const datePhrase = parsed.datePhrase == null ? null : String(parsed.datePhrase);
    return { action: action as AssistantAction, datePhrase: datePhrase && phraseOccurs(text, datePhrase) ? datePhrase : null, language: outputLanguage as AssistantLanguage };
  } catch {
    return null;
  }
};

const rateBuckets = new Map<string, number[]>();
const checkRateLimit = (key: string) => {
  const now = Date.now();
  const recent = (rateBuckets.get(key) ?? []).filter(at => now - at < RATE_WINDOW_MS);
  if (recent.length >= RATE_LIMIT) return false;
  recent.push(now);
  rateBuckets.set(key, recent);
  return true;
};

const optionalIdentity = (req: Request, deps: AssistantDeps): AssistantAuth | null => {
  if (!deps.getAuth) return null;
  try {
    const identity = deps.getAuth(req);
    return identity && typeof identity === "object" ? identity : null;
  } catch {
    return null;
  }
};
const message = (direction: "inbound" | "outbound", text: string, facts: AssistantFacts | null, action?: AssistantAction) => ({ at: new Date().toISOString(), direction, text, ...(action ? { action } : {}), facts });

export function buildAssistantFacts(input: {
  parsedDate: string | null;
  language: AssistantLanguage;
  action: AssistantAction;
  halls: Hall[];
  slots: Slot[];
  occupancies: Occupancy[];
  rateBand: unknown | null;
  muhurtham: { label: string; source: string; holdHours: number } | null;
  guestCount?: number | null;
}): AssistantFacts {
  const availableHallsSlots = input.parsedDate ? input.halls.flatMap(hall => input.slots.filter(slot => {
    const blocked = input.occupancies.some(occupancy => Number(occupancy.hall_id) === asNumber(hall.id) && isActiveOccupancy(occupancy) && overlaps(slot.starts_at, slot.ends_at, occupancy.starts_at, occupancy.ends_at));
    const capacity = input.guestCount == null || input.guestCount <= asNumber(hall.floating_capacity) || input.guestCount <= asNumber(hall.seated_capacity);
    return !blocked && capacity;
  }).map(slot => ({
    hallId: asNumber(hall.id), hallName: asString(hall.name), slotId: asNumber(slot.id), slotName: asString(slot.name), startsAt: asString(slot.starts_at), endsAt: asString(slot.ends_at),
    capacity: { seated: asNumber(hall.seated_capacity), floating: asNumber(hall.floating_capacity) },
  }))) : [];
  return {
    parsedDate: input.parsedDate,
    availableHallsSlots,
    rateBand: input.rateBand,
    source: "live calendar",
    language: input.language,
    muhurtham: input.muhurtham,
    approvalRequired: input.action === "hold",
  };
}

const replyFor = (action: AssistantAction, facts: AssistantFacts, date: AssistantDate | null): string => {
  const language = facts.language;
  if (action === "tax") {
    if (language === "hi") return "मैं GST या कर की सलाह नहीं दे सकता। कर की पुष्टि हमारे स्टाफ और अकाउंटेंट करेंगे।";
    if (language === "kn") return "ನಾನು GST ಅಥವಾ ತೆರಿಗೆ ಸಲಹೆ ನೀಡಲು ಸಾಧ್ಯವಿಲ್ಲ. ನಮ್ಮ ಸಿಬ್ಬಂದಿ ಮತ್ತು ಅಕೌಂಟೆಂಟ್ ದೃಢಪಡಿಸುತ್ತಾರೆ.";
    return "I can’t advise on GST or tax. Our venue staff and accountant will confirm the configured treatment.";
  }
  if (!date || date.confidence === "weekday") {
    if (language === "hi") return "मैं तारीख स्पष्ट रूप से समझ नहीं पाया। कृपया 14 फ़रवरी 2027 जैसी तारीख भेजें। हमारी टीम पुष्टि करेगी।";
    if (language === "kn") return "ದಿನಾಂಕ ಸ್ಪಷ್ಟವಾಗಿಲ್ಲ. ದಯವಿಟ್ಟು 14 ಫೆಬ್ರವರಿ 2027 ಎಂಬಂತೆ ದಿನಾಂಕ ಕಳುಹಿಸಿ. ನಮ್ಮ ತಂಡ ದೃಢಪಡಿಸುತ್ತದೆ.";
    return "I couldn’t identify the date confidently. Please send a date such as 14 February 2027. Our team will confirm.";
  }
  const dateText = formatLongDate(facts.parsedDate!);
  const muhurtham = facts.muhurtham ? (language === "hi" ? ` यह आयातित मुहूर्त दिन है: ${facts.muhurtham.label}.` : language === "kn" ? ` ಇದು ಆಮದು ಮಾಡಿದ ಮುಹೂರ್ತ ದಿನ: ${facts.muhurtham.label}.` : ` It is an imported muhurtham day: ${facts.muhurtham.label}.`) : "";
  const availability = facts.availableHallsSlots.length
    ? language === "hi" ? `उपलब्ध हॉल और स्लॉट: ${facts.availableHallsSlots.slice(0, 6).map(item => `${item.hallName} · ${item.slotName}`).join(", ")}.` : language === "kn" ? `ಲಭ್ಯವಿರುವ ಹಾಲ್ ಮತ್ತು ಸ್ಲಾಟ್‌ಗಳು: ${facts.availableHallsSlots.slice(0, 6).map(item => `${item.hallName} · ${item.slotName}`).join(", ")}.` : `Available halls and slots: ${facts.availableHallsSlots.slice(0, 6).map(item => `${item.hallName} · ${item.slotName}`).join(", ")}.`
    : language === "hi" ? "इस तारीख पर कोई उपलब्ध हॉल और स्लॉट नहीं मिला।" : language === "kn" ? "ಈ ದಿನಾಂಕಕ್ಕೆ ಯಾವುದೇ ಹಾಲ್ ಅಥವಾ ಸ್ಲಾಟ್ ಲಭ್ಯವಿಲ್ಲ." : "No hall and slot is currently available for this date.";
  const rate = configuredRateText(facts.rateBand);
  const pricing = rate ? (language === "hi" ? `कॉन्फ़िगर किया गया रेट बैंड: ${rate}.` : language === "kn" ? `ಕಾನ್ಫಿಗರ್ ಮಾಡಿದ ದರ ಶ್ರೇಣಿ: ${rate}.` : `Configured rate band: ${rate}.`) : language === "hi" ? "कीमत के लिए स्टाफ की पुष्टि चाहिए; कोई रेट बैंड कॉन्फ़िगर नहीं है।" : language === "kn" ? "ಬೆಲೆಗೆ ಸಿಬ್ಬಂದಿಯ ದೃಢೀಕರಣ ಬೇಕು; ಯಾವುದೇ ದರ ಶ್ರೇಣಿ ಕಾನ್ಫಿಗರ್ ಆಗಿಲ್ಲ." : "Price needs staff confirmation; no rate band is configured here.";
  if (action === "handoff") {
    if (language === "hi") return `${dateText}${muhurtham} मैंने इसे venue desk को भेज दिया है। हमारी टीम पुष्टि करेगी।`;
    if (language === "kn") return `${dateText}${muhurtham} ಇದನ್ನು venue desk ಗೆ ಕಳುಹಿಸಿದ್ದೇನೆ. ನಮ್ಮ ತಂಡ ದೃಢಪಡಿಸುತ್ತದೆ.`;
    return `${dateText}.${muhurtham} I’ve passed this to the venue desk. Our team will confirm.`;
  }
  const next = action === "hold"
    ? language === "hi" ? "होल्ड केवल स्टाफ की मंज़ूरी के बाद होगा।" : language === "kn" ? "ಹೋಲ್ಡ್ ಸಿಬ್ಬಂದಿಯ ಅನುಮತಿಯ ನಂತರ ಮಾತ್ರ ನಡೆಯುತ್ತದೆ." : "A hold can only be requested for staff approval; I have not placed one."
    : action === "visit"
      ? language === "hi" ? "मैं site visit का अनुरोध भेज सकता हूँ। हमारी टीम पुष्टि करेगी।" : language === "kn" ? "ನಾನು site visit ವಿನಂತಿಯನ್ನು ಕಳುಹಿಸಬಹುದು. ನಮ್ಮ ತಂಡ ದೃಢಪಡಿಸುತ್ತದೆ." : "I can send a site-visit request. Our team will confirm."
      : language === "hi" ? "आप pencil hold या site visit के लिए कह सकते हैं। हमारी टीम पुष्टि करेगी।" : language === "kn" ? "ನೀವು pencil hold ಅಥವಾ site visit ಕೇಳಬಹುದು. ನಮ್ಮ ತಂಡ ದೃಢಪಡಿಸುತ್ತದೆ." : "You can ask for a pencil hold or site visit. Our team will confirm.";
  if (language === "hi") return `${dateText}.${muhurtham} ${availability} ${pricing} ${next}`;
  if (language === "kn") return `${dateText}.${muhurtham} ${availability} ${pricing} ${next}`;
  return `${dateText}.${muhurtham} ${availability} ${pricing} ${next}`;
};

const safeEnquiryName = (name?: string) => name && name.trim() ? name.trim() : "Assistant enquiry";

export function registerAssistantRoutes(router: Router, deps: AssistantDeps): Router {
  router.post("/assistant", async (req, res) => {
    const parsedInput = assistantInput.safeParse(req.body);
    if (!parsedInput.success) return deps.fail(res, 400, "VALIDATION_ERROR", "text is required and must be at most 1000 characters", parsedInput.error.flatten().fieldErrors);
    const input = parsedInput.data;
    const identity = optionalIdentity(req, deps);
    if (identity?.role && identity.role !== "vendor" && identity.venueId == null) return deps.fail(res, 403, "VENUE_REQUIRED", "A venue workspace is required");
    const venue = (identity?.venueId != null
      ? await deps.query("SELECT * FROM mantapa_venues WHERE id=? LIMIT 1", [identity.venueId])
      : await deps.query("SELECT * FROM mantapa_venues WHERE slug=? LIMIT 1", [input.slug ?? DEFAULT_SLUG]))[0];
    if (!venue) return deps.fail(res, 404, "NOT_FOUND", "Venue not found");
    const rateKey = `${rowId(venue)}:${input.phone ?? req.ip ?? "anonymous"}`;
    if (!checkRateLimit(rateKey)) return deps.fail(res, 429, "RATE_LIMITED", "Please wait a few minutes before sending another message");

    const deterministic = detectAssistantIntent(input.text);
    const baseLanguage = languageOf(input.text);
    const intent: AssistantIntent = deterministic ? { action: deterministic, datePhrase: null, language: baseLanguage } : (await llmIntent(input.text, baseLanguage)) ?? { action: "other", datePhrase: null, language: baseLanguage };
    const date = parseAssistantDate(input.text, new Date(), intent.datePhrase);
    const clarificationDate = date?.confidence === "weekday";
    const dateForFacts = clarificationDate ? null : date?.date ?? null;
    const halls = dateForFacts ? await deps.query("SELECT id,name,seated_capacity,floating_capacity FROM mantapa_halls WHERE venue_id=? AND active=1 ORDER BY id", [venue.id]) as Hall[] : [];
    const slots = dateForFacts ? await deps.query("SELECT id,name,starts_at,ends_at FROM mantapa_slots WHERE venue_id=? AND active=1 ORDER BY id", [venue.id]) as Slot[] : [];
    const occupancies = dateForFacts ? await deps.query("SELECT o.hall_id,o.slot_id,o.kind,o.holder_id,o.event_date,s.starts_at,s.ends_at,h.expires_at FROM mantapa_occupancies o JOIN mantapa_slots s ON s.id=o.slot_id AND s.venue_id=o.venue_id LEFT JOIN mantapa_holds h ON h.id=o.holder_id AND h.venue_id=o.venue_id AND o.kind='hold' WHERE o.venue_id=? AND o.event_date=? AND o.status='active' AND (o.kind<>'hold' OR (h.id IS NOT NULL AND h.expires_at>NOW()))", [venue.id, dateForFacts]) as Occupancy[] : [];
    const muhurthamRows = dateForFacts ? await deps.query("SELECT label,source,hold_hours FROM mantapa_muhurtham_days WHERE venue_id=? AND event_date=? AND active=1 LIMIT 1", [venue.id, dateForFacts]) : [];
    const muhurtham = muhurthamRows[0] ? { label: asString(muhurthamRows[0].label), source: asString(muhurthamRows[0].source), holdHours: asNumber(muhurthamRows[0].hold_hours) } : null;
    const settings = asObject(venue.settings);
    const facts = buildAssistantFacts({ parsedDate: dateForFacts, language: intent.language, action: intent.action, halls, slots, occupancies, rateBand: findRateBand(settings), muhurtham, guestCount: parseGuestCount(input.text) });
    const reply = clarificationDate ? replyFor(intent.action, facts, { date: date?.date ?? "", confidence: "weekday" }) : date ? replyFor(intent.action, facts, date) : intent.action === "tax" ? replyFor(intent.action, facts, null) : (intent.action === "handoff" ? (intent.language === "hi" ? "मैंने इसे venue desk को भेज दिया है। हमारी टीम पुष्टि करेगी।" : intent.language === "kn" ? "ಇದನ್ನು venue desk ಗೆ ಕಳುಹಿಸಿದ್ದೇನೆ. ನಮ್ಮ ತಂಡ ದೃಢಪಡಿಸುತ್ತದೆ." : "I’ve passed this to the venue desk. Our team will confirm.") : intent.language === "hi" ? "कृपया तारीख और अपना सवाल भेजें। हमारी टीम पुष्टि करेगी।" : intent.language === "kn" ? "ದಯವಿಟ್ಟು ದಿನಾಂಕ ಮತ್ತು ನಿಮ್ಮ ಪ್ರಶ್ನೆಯನ್ನು ಕಳುಹಿಸಿ. ನಮ್ಮ ತಂಡ ದೃಢಪಡಿಸುತ್ತದೆ." : "Please send a date and your question. Our team will confirm.");

    const inbound = message("inbound", input.text, facts, intent.action);
    const outbound = message("outbound", reply, facts, intent.action);
    const existing = input.phone ? (await deps.query("SELECT id,messages FROM mantapa_threads WHERE venue_id=? AND phone=? ORDER BY id DESC LIMIT 1", [venue.id, input.phone]))[0] : undefined;
    const messages = [...parseMessages(existing?.messages), inbound, outbound];
    const threadId = existing ? rowId(existing) : insertId(await deps.execute("INSERT INTO mantapa_threads(venue_id,phone,name,messages) VALUES(?,?,?,?)", [venue.id, input.phone ?? null, input.name ?? null, json(messages)]));
    if (existing) await deps.execute("UPDATE mantapa_threads SET name=COALESCE(?,name),messages=?,updated_at=NOW() WHERE id=? AND venue_id=?", [input.name ?? null, json(messages), threadId, venue.id]);
    const enquiry = await deps.execute("INSERT INTO mantapa_enquiries(venue_id,name,phone,event_type,event_date,guest_count,source) VALUES(?,?,?,?,?,?,?)", [venue.id, safeEnquiryName(input.name), input.phone ?? null, "Unspecified", dateForFacts, parseGuestCount(input.text) ?? 0, "assistant"]);
    if (intent.action === "handoff" || intent.action === "hold") {
      await deps.execute("INSERT INTO mantapa_activity(venue_id,user_id,action,entity_type,entity_id,metadata) VALUES(?,?,?,?,?,?)", [venue.id, identity?.userId ?? null, intent.action === "hold" ? "assistant.hold_requested" : "assistant.handoff", "thread", threadId, json({ approvalRequired: true, action: intent.action })]);
    }
    return deps.result(res, { reply, facts, threadId, enquiryId: insertId(enquiry) });
  });

  if (deps.requireAuth && deps.role && deps.getAuth && deps.requireVenue) {
    router.post("/inbox/:id/reply", deps.requireAuth, deps.role("owner", "manager", "front desk"), async (req, res) => {
      const input = replyInput.safeParse(req.body);
      if (!input.success) return deps.fail(res, 400, "VALIDATION_ERROR", "text is required and must be at most 1000 characters", input.error.flatten().fieldErrors);
      const identity = deps.requireVenue!(req, res);
      if (!identity?.venueId) return;
      const threadId = Number(req.params.id);
      if (!Number.isSafeInteger(threadId) || threadId <= 0) return deps.fail(res, 400, "VALIDATION_ERROR", "thread id is invalid");
      const thread = (await deps.query("SELECT id,messages,phone FROM mantapa_threads WHERE id=? AND venue_id=? LIMIT 1", [threadId, identity.venueId]))[0];
      if (!thread) return deps.fail(res, 404, "NOT_FOUND", "Thread not found");
      const outbound = message("outbound", input.data.text, null, "handoff");
      const messages = [...parseMessages(thread.messages), outbound];
      await deps.execute("UPDATE mantapa_threads SET messages=?,updated_at=NOW() WHERE id=? AND venue_id=?", [json(messages), threadId, identity.venueId]);
      await deps.execute("INSERT INTO mantapa_activity(venue_id,user_id,action,entity_type,entity_id,metadata) VALUES(?,?,?,?,?,?)", [identity.venueId, identity.userId ?? null, "inbox.reply", "thread", threadId, json({ channel: "simulator", recipient: thread.phone ?? null })]);
      return deps.result(res, { threadId, message: outbound });
    });
  }
  return router;
}
