export function calculateLastDay(startIso, noticeDays = 14) {
  const d = new Date(`${startIso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new Error('Invalid ISO date');
  const end = new Date(d.getTime() + Math.max(0, Number(noticeDays)) * 86400000);
  const dow = end.getUTCDay();
  const adjusted = new Date(end.getTime());
  if (dow === 6) adjusted.setUTCDate(adjusted.getUTCDate() - 1);
  if (dow === 0) adjusted.setUTCDate(adjusted.getUTCDate() + 1);
  return {
    noticeDate: startIso,
    exactEndDate: end.toISOString().slice(0, 10),
    businessLastDay: adjusted.toISOString().slice(0, 10),
    noticeDays: Number(noticeDays),
  };
}

export function buildNoticeLetter({ employeeName = 'Alex Rivera', managerName = 'Jordan', companyName = 'Acme Co', role = 'Product Manager', noticeDate = '2026-12-01', noticeDays = 14 } = {}) {
  const dates = calculateLastDay(noticeDate, noticeDays);
  const text = [
    `Dear ${managerName},`,
    '',
    `Please accept this letter as formal notice that I am resigning from my position as ${role} at ${companyName}. My last day of employment will be ${dates.businessLastDay}.`,
    '',
    'Over the next two weeks, I will focus on documenting my active projects and supporting a smooth handover.',
    '',
    'Thank you for the opportunities and support during my time on the team.',
    '',
    'Sincerely,',
    employeeName,
  ].join('\n');
  return { ...dates, wordCount: text.split(/\s+/).filter(Boolean).length, text };
}
