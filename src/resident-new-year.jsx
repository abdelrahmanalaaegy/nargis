import React, { useEffect, useState } from 'react';
import './resident-new-year.css';

function isNewYearCelebrationActive(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  return (year === 2026 && month === 11 && day >= 28) ||
    (year === 2027 && month === 0 && day <= 3);
}

function isNewYearWelcomeEligible(account, now = new Date()) {
  const createdAt = Date.parse(account?.createdAt || '');
  const campaignStart = new Date(2026, 11, 28, 0, 0, 0, 0).getTime();
  const campaignEnd = new Date(2027, 0, 4, 0, 0, 0, 0).getTime();
  return Boolean(account?.id && Number.isFinite(createdAt) &&
    createdAt >= campaignStart && createdAt < campaignEnd &&
    isNewYearCelebrationActive(now));
}

export default function ResidentNewYearBanner() {
  const [active, setActive] = useState(() => isNewYearCelebrationActive());
  const [welcomeOpen, setWelcomeOpen] = useState(false);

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
        if (seenInMemory.has(account.id)) return;
        try {
          if (window.localStorage.getItem(key) === 'shown') {
            seenInMemory.add(account.id);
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
            className="resident-new-year-welcome"
            role="dialog"
            aria-modal="true"
            aria-labelledby="resident-new-year-welcome-title"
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

export { isNewYearCelebrationActive, isNewYearWelcomeEligible };
