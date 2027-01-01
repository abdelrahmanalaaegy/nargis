import React from 'react';
import {createRoot} from 'react-dom/client';
import ResidentNewYearFireworks from '../../src/resident-new-year.jsx';
function PreviewHome() {
  return <main className="resident-new-year-preview-home">
    <section className="preview-section"><h1>الصفحة الرئيسية</h1><h2>أنشطة قريبة منك</h2>
      <a data-activity-card href="#activity-one"><b>نشاط تجريبي</b><span>اضغط لفتح النشاط</span></a>
    </section>
    <section className="preview-section"><h2>خدمات المنطقة</h2><a href="#service-one">خدمة تجريبية</a></section>
    <ResidentNewYearFireworks />
  </main>;
}
createRoot(document.getElementById('root')).render(<PreviewHome/>);
