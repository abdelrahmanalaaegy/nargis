import React,{useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import '../../style.css';
import '../../src/styles.css';
import '../../src/role-experiences-v2.css';
import '../../src/visual-lock.css';
import '../../src/visual-lock-inner.css';
import '../../src/control-experiences-v2.css';

const longName='مركز الخدمات المجتمعية والأنشطة المتخصصة بمنطقة النرجس الجديدة';
const longDescription='وصف تفصيلي تجريبي طويل لاختبار التفاف النص العربي داخل بطاقات الإشراف، والتأكد من عدم اختفاء الحروف الأولى أو الأخيرة أو تداخل المعلومات مع أزرار الإجراءات في الشاشات الضيقة.';
function AccountCard({id,role='مدير',name=longName}){
 return <article className="panel account-card18">
  <div className="account-card18__identity"><div><h2>{name}</h2><p dir="ltr" className="account-email18">long.account.name.for.visual.testing@example-nargis-community.test</p></div><span className="account-role-badge18 is-admin">{role}</span></div>
  <p className="account-state18">الحالة: نشط · آخر تحديث منذ فترة قصيرة · صلاحية الإدارة مفعّلة</p>
  <p className="account-reason18">{longDescription}</p>
  <div className="account-card18__footer"><a className="btn secondary" href="#admin-control-audit/0/account/fixture">سجل قرارات الحساب</a><button type="button" className="btn account-actions-open18" data-open-account-actions={id}>إجراءات الحساب</button></div>
  <dialog className="account-action-sheet18" aria-label="إجراءات الحساب"><div className="account-action-sheet18__head"><h3>إجراءات الحساب والصلاحيات الإدارية</h3><button type="button" className="btn secondary" data-close-account-actions>إغلاق</button></div>
   <section className="account-action-group18"><h4>حالة الحساب</h4><form className="account-action18 panel"><label className="field">سبب القرار<textarea name="reason" rows="3">{longDescription}</textarea></label><button className="btn">إيقاف إجراءات الحساب</button><p role="status"></p></form></section>
   <section className="account-action-group18"><h4>صلاحيات الإدارة</h4><form className="account-action18 panel"><label className="field">سبب تغيير صلاحيات الإدارة<textarea name="reason" rows="3">{longDescription}</textarea></label><button className="btn secondary">سحب صلاحية المدير</button><p role="status"></p></form></section>
  </dialog>
 </article>
}
function ModerationCard({id,status='بانتظار المراجعة'}){
 return <article className="panel moderation-row07">
  <div className="moderation-row07-head"><div><h2>{longName}</h2><p className="moderation-row07-status status-pending">{status}</p><time className="moderation-row07-time" dateTime="2026-12-21T10:30:00Z">٢١ ديسمبر ٢٠٢٦، ١٢:٣٠ م</time></div><span className="moderation-row07-type">طلبات توثيق الأنشطة التجارية</span></div>
  <button type="button" className="btn secondary" data-open-reason>فتح نموذج سبب القرار</button>\n  <details className="moderation-details07"><summary>تفاصيل المحتوى والبيانات المقدمة</summary><p>{longDescription}</p><p>العنوان: منطقة النرجس، التجمع الخامس، القاهرة الجديدة.</p><p>معلومات إضافية: {longDescription}</p></details>
  <dialog className="moderation-reason-sheet07" aria-label="سبب قرار المراجعة"><label className="reason14">سبب القرار<textarea data-reason14 rows="4">{longDescription}</textarea></label><div className="actions"><button type="button" className="btn" data-save-reason07>حفظ السبب والمتابعة</button><button type="button" className="btn secondary" data-cancel-reason07>إلغاء</button></div></dialog>
  <details className="moderation-details07 moderation-actions07"><summary>إجراءات المراجعة</summary><div className="actions"><button className="btn secondary" data-mod-id={id} data-mod-status="approved">نشر واعتماد النشاط</button><button className="btn secondary" data-mod-id={id} data-mod-status="rejected">رفض الطلب</button><button className="btn secondary" data-mod-id={id} data-mod-status="suspended">إيقاف النشاط مؤقتًا</button></div></details>
  <p role="status" className="muted mod-note"></p>
 </article>
}
function Preview(){
 useEffect(()=>{
  document.querySelectorAll('.account-action-sheet18').forEach(dialog=>{
   const card=dialog.closest('.account-card18');
   card.querySelector('[data-open-account-actions]').onclick=()=>dialog.showModal();
   dialog.querySelector('[data-close-account-actions]').onclick=()=>dialog.close();
  });
  document.querySelectorAll('.moderation-reason-sheet07').forEach(dialog=>{
   const card=dialog.closest('.moderation-row07');
   card.querySelector('[data-open-reason]').onclick=()=>dialog.showModal();
   dialog.querySelector('[data-cancel-reason07]').onclick=()=>dialog.close();
  });
 },[]);
 return <main className="admin-records-preview">
  <header className="business-form-heading"><small>إدارة النرجس · اختبار بصري معزول</small><h1>الحسابات والإشراف</h1><p>{longDescription}</p></header>
  <section aria-label="بطاقات الحسابات"><h2>إدارة الحسابات</h2><AccountCard id="one"/><AccountCard id="two" role="مستخدم"/></section>
  <section aria-label="قوائم الإشراف"><h2>طلبات المراجعة</h2><ModerationCard id="business-one"/><ModerationCard id="business-two" status="قيد الفحص"/></section>
 </main>
}
createRoot(document.getElementById('root')).render(<Preview/>);
