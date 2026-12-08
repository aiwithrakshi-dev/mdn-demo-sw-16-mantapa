# Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
from pathlib import Path
p = Path('client/src/pages/Workspace.tsx')
s = p.read_text()
if 'import { useCalendarRead }' not in s:
    s = s.replace('import { Calendar, occupancyForSlot }', 'import { useCalendarRead } from "../hooks/useCalendarRead";\nimport { Calendar, occupancyForSlot }')
i = s.index('function CalendarView')
end = s.index('function DaySheetHint', i)
chunk = s[i:end]
if 'const calendarRead = useCalendarRead' not in chunk:
    anchor = '  const filteredOccupancies = (data.occupancies || []).filter'
    chunk = chunk.replace(anchor, '''  const year = month.getFullYear();
  const calendarRead = useCalendarRead({ from: `${year}-01-01`, to: `${year}-12-31`, endpoint: data.offline ? false : "/api/v1/calendar" });
  const calendarData = calendarRead.status === "ready" ? calendarRead.data : null;
  const knownDates = calendarData?.knownDates || [];
  const calendarHalls = calendarData?.halls || data.halls || [];
  const calendarSlots = calendarData?.slots || data.slots || [];
  const filteredOccupancies = (calendarData?.occupancies || data.occupancies || []).filter''')
    chunk = chunk.replace('halls={data.halls || []} slots={data.slots || []}', 'halls={calendarHalls} slots={calendarSlots}')
    chunk = chunk.replace('holds={data.holds || []} month={month}', 'holds={data.holds || []} availabilityKnown={knownDates} calendarReadEndpoint={false} month={month}')
    chunk = chunk.replace('<WeekCalendar occupancies=', '<WeekCalendar knownDates={knownDates} occupancies=')
    chunk = chunk.replace('<YearCalendar occupancies=', '<YearCalendar knownDates={knownDates} occupancies=')
    chunk = chunk.replace('function WeekCalendar({ occupancies, halls, slots, month }: { occupancies: AnyRecord[];', 'function WeekCalendar({ occupancies, halls, slots, month, knownDates }: { knownDates: string[]; occupancies: AnyRecord[];')
    chunk = chunk.replace('const state = stateOf(record);', 'const state = record ? stateOf(record) : knownDates.includes(localKey(day)) ? "free" : "unknown";')
    chunk = chunk.replace('free: "Free" }[state] || "Free"', 'free: "Free", unknown: "Unknown" }[state] || "Unknown"')
    chunk = chunk.replace('function YearCalendar({ occupancies, halls, slots, month }: { occupancies: AnyRecord[];', 'function YearCalendar({ occupancies, halls, slots, month, knownDates }: { knownDates: string[]; occupancies: AnyRecord[];')
    chunk = chunk.replace('`${count} occupied slots` : "No occupancy"', '`${count} occupied slots` : knownDates.includes(localKey(date)) ? "No occupancy" : "Not queried"')
    s = s[:i] + chunk + s[end:]
s = s.replace('<Calendar compact occupancies=', '<Calendar compact calendarReadEndpoint="/api/v1/calendar" occupancies=')
p.write_text(s)
