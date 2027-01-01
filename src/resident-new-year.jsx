import React, { useEffect, useRef, useState } from 'react';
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

function isNewYearWelcomeEligible(account, now = new Date()) {
  const createdAt = Date.parse(account?.createdAt || '');
  const instant = now instanceof Date ? now.getTime() : new Date(now).getTime();
  return Boolean(account?.id && Number.isFinite(createdAt) &&
    createdAt >= NEW_YEAR_CAMPAIGN_START && createdAt < NEW_YEAR_CAMPAIGN_END &&
    instant >= NEW_YEAR_CAMPAIGN_START && instant < NEW_YEAR_CAMPAIGN_END);
}

function getWelcomeFocusables(dialog) {
  return Array.from(dialog?.querySelectorAll('button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])') || [])
    .filter(element => element.getAttribute('aria-hidden') !== 'true' && element.getClientRects().length > 0);
}

export default function ResidentNewYearBanner() {
  const [active, setActive] = useState(() => isNewYearCelebrationActive());
  const [welcomeOpen, setWelcomeOpen] = useState(false);
  const dialogRef = useRef(null);

  useEffect(() => {
    const refresh = () => setActive(isNewYearCelebrationActive());
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let cancelled = false;
    let checkSequence = 0;
    const seenInMemory = new Set();
    const checkWelcome = async () => {
      const sequence = ++checkSequence;
      if (!isNewYearCelebrationActive()) {
        setWelcomeOpen(false);
        return;
      }
      try {
        const account = await window.nargisResidentWelcomeAccount?.();
        if (cancelled || sequence !== checkSequence) return;
        if (!isNewYearWelcomeEligible(account)) {
          setWelcomeOpen(false);
          return;
        }
        const key = 'nargis-resident-new-year-welcome-v1:' + account.id;
        if (seenInMemory.has(account.id)) {
          setWelcomeOpen(false);
          return;
        }
        try {
          if (window.localStorage.getItem(key) === 'shown') {
            seenInMemory.add(account.id);
            setWelcomeOpen(false);
            return;
          }
          window.localStorage.setItem(key, 'shown');
        } catch {
          // Keep this session protected from repeated auth refresh events if storage is unavailable.
        }
        seenInMemory.add(account.id);
        setWelcomeOpen(true);
      } catch {
        // A welcome message must never block or interrupt the resident home experience.
      }
    };
    const refreshWelcome = () => { void checkWelcome(); };
    void checkWelcome();
    window.addEventListener('nargis-auth-session-updated', refreshWelcome);
    window.addEventListener('nargis-auth-changed', refreshWelcome);
    return () => {
      cancelled = true;
      window.removeEventListener('nargis-auth-session-updated', refreshWelcome);
      window.removeEventListener('nargis-auth-changed', refreshWelcome);
    };
  }, []);

  useEffect(() => {
    if (!welcomeOpen) return undefined;
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const dialog = dialogRef.current;
    const focusables = () => getWelcomeFocusables(dialog);
    focusables()[0]?.focus();

    const onKeyDown = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setWelcomeOpen(false);
        return;
      }
      if (event.key !== 'Tab') return;
      const items = focusables();
      if (!items.length) {
        event.preventDefault();
        dialog?.focus();
        return;
      }
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !dialog?.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !dialog?.contains(document.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus();
    };
  }, [welcomeOpen]);

  if (!active) return null;

  return (
    <>
      <section className="resident-new-year" aria-label="احتفالية العام الجديد 2027">
        <div className="resident-new-year__confetti" aria-hidden="true">
          {Array.from({ length: 12 }, (_, index) => <i key={index} />)}
        </div>
        <span className="resident-new-year__eyebrow">أهل النرجس.. سنة جديدة سعيدة</span>
        <div className="resident-new-year__content">
          <div className="resident-new-year__copy">
            <h2>نستقبل <strong>2027</strong><br />بفرحة تجمعنا ✨</h2>
            <p>كل سنة وأنتم طيبين.. وعام جديد مليان خير وبهجة على كل أهل النرجس.</p>
            <a href="#offers-ui">اكتشف عروض المنطقة <span aria-hidden="true">←</span></a>
          </div>
          <div className="resident-new-year__art" aria-hidden="true">
            <span className="resident-new-year__year">2027</span>
            <span className="resident-new-year__firework resident-new-year__firework--one">✦</span>
            <span className="resident-new-year__firework resident-new-year__firework--two">✺</span>
            <span className="resident-new-year__spark resident-new-year__spark--one">✧</span>
            <span className="resident-new-year__spark resident-new-year__spark--two">✦</span>
            <span className="resident-new-year__orb" />
          </div>
        </div>
        <span className="resident-new-year__wish" aria-hidden="true">عام سعيد 💜</span>
      </section>
      {welcomeOpen && active ? (
        <div className="resident-new-year-welcome-backdrop" onClick={() => setWelcomeOpen(false)}>
          <section
            ref={dialogRef}
            className="resident-new-year-welcome"
            role="dialog"
            aria-modal="true"
            aria-labelledby="resident-new-year-welcome-title"
            tabIndex={-1}
            onClick={event => event.stopPropagation()}
          >
            <button className="resident-new-year-welcome__close" type="button" aria-label="إغلاق نافذة الترحيب" onClick={() => setWelcomeOpen(false)}>×</button>
            <span className="resident-new-year-welcome__sparkles" aria-hidden="true">✦ ✧ ✨</span>
            <span className="resident-new-year-welcome__eyebrow">أهلًا بيك في النرجس</span>
            <h2 id="resident-new-year-welcome-title">سنة جديدة.. وبداية أجمل! 🎉</h2>
            <p>سعداء بانضمامك لينا. اكتشف محلات وخدمات وعروض منطقتك، وخليك دايمًا قريب من جيرانك.</p>
            <button className="resident-new-year-welcome__action" type="button" onClick={() => setWelcomeOpen(false)}>ابدأ الاستكشاف</button>
          </section>
        </div>
      ) : null}
    </>
  );
}

export { cairoDateKey, isNewYearCelebrationActive, isNewYearWelcomeEligible, NEW_YEAR_CAMPAIGN_START, NEW_YEAR_CAMPAIGN_END };
