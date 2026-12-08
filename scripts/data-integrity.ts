/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import mysql from 'mysql2/promise';
import fs from 'node:fs/promises';
const pool=mysql.createPool(process.env.DATABASE_URL!);
const checks:Record<string,unknown>={measuredAt:new Date().toISOString()};
try {
  if(process.argv.includes('--repair-seed-holds')) {
    const [result]=await pool.query(`UPDATE mantapa_occupancies o JOIN mantapa_holds h ON h.venue_id=o.venue_id AND h.hall_id=o.hall_id AND h.slot_id=o.slot_id AND h.event_date=o.event_date AND h.status='active' JOIN mantapa_venues v ON v.id=o.venue_id SET o.holder_id=h.id WHERE o.kind='hold' AND o.status='active' AND v.slug IN ('kaveri-convention-centre-demo','gokula-kalyana-mantapa-demo') AND o.holder_id<>h.id`);
    checks.narrowSeedLinkRepair=result;
  }
  const queries:Record<string,string>={counts:`SELECT (SELECT COUNT(*) FROM mantapa_bookings) bookings,(SELECT COUNT(*) FROM mantapa_holds) holds,(SELECT COUNT(*) FROM mantapa_documents) documents,(SELECT COUNT(*) FROM mantapa_jobs) jobs`,duplicateActiveOccupancy:`SELECT venue_id,hall_id,slot_id,event_date,COUNT(*) count FROM mantapa_occupancies WHERE status='active' AND active_key IS NOT NULL GROUP BY venue_id,hall_id,slot_id,event_date HAVING COUNT(*)>1`,orphanedActiveHoldOccupancy:`SELECT o.id,o.holder_id FROM mantapa_occupancies o LEFT JOIN mantapa_holds h ON h.id=o.holder_id AND h.venue_id=o.venue_id WHERE o.kind='hold' AND o.status='active' AND h.id IS NULL`,duplicateBookingsPerQuote:`SELECT venue_id,quote_id,COUNT(*) count FROM mantapa_bookings WHERE quote_id IS NOT NULL GROUP BY venue_id,quote_id HAVING COUNT(*)>1`,paymentDocumentCoverage:`SELECT COUNT(*) verifiedPaymentsWithoutReceipt FROM mantapa_payments p WHERE p.status='verified' AND p.amount_paise>0 AND NOT EXISTS(SELECT 1 FROM mantapa_documents d WHERE d.payment_id=p.id AND d.type='receipt_voucher')`};
  for(const [key,sql] of Object.entries(queries)){const [rows]=await pool.query(sql);checks[key]=rows;}
  await fs.writeFile('docs/DATA_INTEGRITY.json',JSON.stringify(checks,null,2));console.log(JSON.stringify(checks,null,2));
} finally {await pool.end();}
