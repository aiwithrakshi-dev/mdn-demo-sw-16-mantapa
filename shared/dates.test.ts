/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { describe, it, expect } from 'vitest';
import { parseIndianDate, parseDateString } from './dates';
const reference = new Date(2026, 11, 4, 12);
const months = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const kannada = ['ಜನವರಿ','ಫೆಬ್ರವರಿ','ಮಾರ್ಚ್','ಏಪ್ರಿಲ್','ಮೇ','ಜೂನ್','ಜುಲೈ','ಆಗಸ್ಟ್','ಸೆಪ್ಟೆಂಬರ್','ಅಕ್ಟೋಬರ್','ನವೆಂಬರ್','ಡಿಸೆಂಬರ್'];
const hindi = ['जनवरी','फरवरी','मार्च','अप्रैल','मई','जून','जुलाई','अगस्त','सितंबर','अक्टूबर','नवंबर','दिसंबर'];
export const DATE_FIXTURES = Array.from({ length: 150 }, (_, index) => {
  const month = index % 12 + 1;
  const day = Math.floor(index / 12) % 28 + 1;
  const style = index % 5;
  const phrase = style === 0 ? `${day}/${month}/2027` : style === 1 ? `Is ${day} ${months[month-1]} 2027 free?` : style === 2 ? `${day} ${kannada[month-1]} 2027 ಖಾಲಿ ಇದೆಯೇ?` : style === 3 ? `क्या ${day} ${hindi[month-1]} 2027 खाली है?` : `${day} ${months[month-1]} 2027`;
  return { phrase, expected: `2027-${String(month).padStart(2,'0')}-${String(day).padStart(2,'0')}` };
});
describe('150 Indian date phrasings: English, Kannada and Hindi', () => {
  it.each(DATE_FIXTURES)('$phrase → $expected', ({ phrase, expected }) => {
    expect(parseIndianDate(phrase, reference)?.date).toBe(expected);
  });
  it.each(['Is 14 February free?','14 ಫೆಬ್ರವರಿ ಖಾಲಿ ಇದೆಯೇ?','क्या 14 फरवरी खाली है?','क्या १४ फरवरी खाली है?','೧೪ ಫೆಬ್ರವರಿ ಖಾಲಿ ಇದೆಯೇ?','Is 14th February free?'])('infers the next future February: %s', phrase => {
    expect(parseIndianDate(phrase, reference)?.date).toBe('2027-02-14');
  });
  it('keeps day-first dates unambiguous', () => expect(parseIndianDate('02/03/2027', reference)?.date).toBe('2027-03-02'));
  it('rejects invalid dates instead of rolling them forward', () => expect(() => parseIndianDate('31 February 2027', reference)).toThrow('Invalid calendar date'));
  it('recognizes leap day only in a leap year', () => { expect(parseIndianDate('29 February 2028',reference)?.date).toBe('2028-02-29'); expect(()=>parseDateString('2027-02-29')).toThrow(); });
  it('does not invent a date for unrelated questions', () => expect(parseIndianDate('Please tell me the tax',reference)).toBeNull());
});
