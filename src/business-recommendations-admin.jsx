import React from 'react';
import './important-places.css';
import BusinessRecommendationAdminPanel from './business-recommendation-admin-panel.jsx';

export default function BusinessRecommendationsAdmin({ready}){
  return <main className="important-places-admin">
    <a className="form-back" href="#admin-center">‹ العودة إلى الإدارة</a>
    <header className="business-form-heading">
      <small>إدارة النرجس</small>
      <h1>علاقات الأنشطة والترشيحات الذكية</h1>
      <p>إدارة العلاقات بين التخصصات من مكان مستقل. محرك الترشيحات يعمل تلقائيًا في الخلفية، والعلاقات اليدوية تضبط الأنشطة المتشابهة والخدمات المكملة.</p>
    </header>
    <BusinessRecommendationAdminPanel ready={ready}/>
  </main>;
}
