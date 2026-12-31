import React, { useEffect, useState } from 'react';
import './resident-new-year.css';

function isNewYearCelebrationActive(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  return (year === 2026 && month === 11 && day >= 28) ||
    (year === 2027 && month === 0 && day <= 3);
}

export default function ResidentNewYearBanner() {
  const [active, setActive] = useState(() => isNewYearCelebrationActive());

  useEffect(() => {
    const refresh = () => setActive(isNewYearCelebrationActive());
    const timer = window.setInterval(refresh, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  if (!active) return null;

  return (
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
  );
}

export { isNewYearCelebrationActive };
