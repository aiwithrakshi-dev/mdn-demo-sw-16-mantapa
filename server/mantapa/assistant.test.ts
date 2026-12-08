/*!
 * Mantapa assistant tests · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { describe, expect, it } from "vitest";
import { buildAssistantFacts, detectAssistantIntent, parseAssistantDate } from "./assistant";

describe("Mantapa assistant pure intent and date behavior", () => {
  it.each([
    ["Is 14 February free?", "availability", "en"],
    ["14 ಫೆಬ್ರವರಿ ಖಾಲಿ ಇದೆಯೇ?", "availability", "kn"],
    ["क्या 14 फरवरी उपलब्ध है?", "availability", "hi"],
  ])("recognises the exact three availability questions without an LLM", (text, action) => {
    expect(detectAssistantIntent(text)).toBe(action);
  });

  it.each([
    ["What is the GST?", "tax"],
    ["Can a person call me?", "handoff"],
    ["Please pencil a hold", "hold"],
  ])("recognises a refusal or handoff intent deterministically", (text, action) => {
    expect(detectAssistantIntent(text)).toBe(action);
  });

  it("parses day-first native Indian dates and does not parse an extracted phrase absent from input", () => {
    expect(parseAssistantDate("Is 14/2/2027 free?", new Date("2026-12-04T12:00:00Z"))).toMatchObject({ date: "2027-02-14", confidence: "exact" });
    expect(parseAssistantDate("Please check the date", new Date("2026-12-04T12:00:00Z"), "14 February 2027")).toBeNull();
  });

  it("asks for clarification for weekday-only confidence", () => {
    expect(parseAssistantDate("next Sunday", new Date("2026-12-04T12:00:00Z"))).toMatchObject({ confidence: "weekday" });
  });

  it("uses interval overlap and ignores an expired hold while never inventing a rate band", () => {
    const facts = buildAssistantFacts({
      parsedDate: "2027-02-14",
      language: "en",
      action: "availability",
      halls: [
        { id: 1, name: "Main Hall", seated_capacity: 100, floating_capacity: 120 },
        { id: 2, name: "Mini Hall", seated_capacity: 40, floating_capacity: 50 },
      ],
      slots: [
        { id: 1, name: "Morning", starts_at: "06:00:00", ends_at: "14:00:00" },
        { id: 2, name: "Evening", starts_at: "17:00:00", ends_at: "23:00:00" },
      ],
      occupancies: [
        { hall_id: 1, slot_id: 1, kind: "booking", starts_at: "06:00:00", ends_at: "14:00:00" },
        { hall_id: 2, slot_id: 2, kind: "hold", holder_id: 7, expires_at: "2000-01-01 00:00:00", starts_at: "17:00:00", ends_at: "23:00:00" },
      ],
      rateBand: null,
      muhurtham: null,
    });
    expect(facts.availableHallsSlots.map(slot => `${slot.hallName}:${slot.slotName}`)).toEqual(["Main Hall:Evening", "Mini Hall:Morning", "Mini Hall:Evening"]);
    expect(facts.rateBand).toBeNull();
  });
});
