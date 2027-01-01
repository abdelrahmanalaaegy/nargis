import React from 'react';
import './resident-new-year.css';

const NEW_YEAR_CAMPAIGN_START = Date.parse('2026-12-27T22:00:00.000Z'); // Dec 28, 00:00 in Cairo
const NEW_YEAR_CAMPAIGN_END = Date.parse('2027-01-03T22:00:00.000Z'); // Jan 4, 00:00 in Cairo

const CAIRO_DATE_FORMATTER = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Africa/Cairo', year: 'numeric', month: '2-digit', day: '2-digit'
});

function cairoDateKey(value = new Date()) {
  const parts = CAIRO_DATE_FORMATTER.formatToParts(value);
  const part = type => parts.find(item => item.type === type)?.value || '';
  return part('year') + '-' + part('month') + '-' + part('day');
}

function isNewYearCelebrationActive(now = new Date()) {
  const date = cairoDateKey(now);
  return date >= '2026-12-28' && date < '2027-01-04';
}

export default function ResidentNewYearFireworks({ active = isNewYearCelebrationActive() }) {
  if (!active) return null;
  return (
    <div className="resident-new-year-fireworks" aria-hidden="true">
      {Array.from({ length: 9 }, (_, index) => (
        <span className={`resident-new-year-firework resident-new-year-firework--${index + 1}`} key={index} />
      ))}
    </div>
  );
}

export { cairoDateKey, isNewYearCelebrationActive, NEW_YEAR_CAMPAIGN_START, NEW_YEAR_CAMPAIGN_END };
