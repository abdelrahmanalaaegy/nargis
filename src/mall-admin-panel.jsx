import React,{useEffect,useState} from 'react';

const statuses=[['unknown','الحالة غير محددة'],['operating','يعمل حاليًا'],['under_construction','تحت الإنشاء'],['opening_soon','قريب الافتتاح'],['temporarily_closed','متوقف مؤقتًا'],['closed','مغلق'],['cancelled','ملغي']];
const statusLabel=value=>statuses.find(([id])=>id===value)?.[1]||statuses[0][1];
const blank=()=>({id:null,name:'',address:'',operational_status:'unknown',is_active:true,sort_order:100});

export default function MallAdminPanel({ready}){
 const [data,setData]=useState({venues:[],suggestions:[]}),[state,setState]=useState('loading'),[attempt,setAttempt]=useState(0);
 const [form,setForm]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState(''),[selectedVenue,setSelectedVenue]=useState(null);
 useEffect(()=>{if(!ready)return;let live=true;const controller=new AbortController();setState('loading');
  window.nargisMallAdminFeed({signal:controller.signal}).then(result=>{if(!live||controller.signal.aborted)return;setState(result.state||'error');if(result.state==='ready')setData({venues:result.venues,suggestions:result.suggestions});})
  .catch(()=>{if(live&&!controller.signal.aborted)setState('error')});return()=>{live=false;controller.abort()};
 },[ready,attempt]);
 const patch=(key,value)=>setForm(old=>({...old,[key]:value}));
 const save=async event=>{event.preventDefault();if(busy)return;setBusy(true);setNotice('');
  try{const row=await window.nargisMallAdminSave(form);setData(old=>({...old,venues:[row,...old.venues.filter(x=>x.id!==row.id)]}));setForm(null);setSelectedVenue(row);setNotice('تم حفظ المول وتحديث اختيارات التجار.');}
  catch(error){setNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر حفظ بيانات المول.')||'تعذر حفظ بيانات المول.');}finally{setBusy(false)}
 };
 const decide=async(row,decision)=>{if(busy)return;setBusy(true);setNotice('');
  try{const result=await window.nargisMallSuggestionDecision(row.id,decision,'unknown');if(result.state==='saved'){setData(old=>({...old,suggestions:old.suggestions.filter(x=>x.id!==row.id),venues:decision==='approve'?[{id:result.venue_id,name:row.name,address:row.address,operational_status:'unknown',is_active:true,is_approved:true},...old.venues]:old.venues}));setNotice(decision==='approve'?'تم اعتماد المول وإضافته لقائمة التجار.':'تم رفض الاقتراح.');}else setNotice('الاقتراح اتراجع أو اتعالج بالفعل. حدّث القائمة.');}
  catch(error){setNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر تسجيل قرار الاقتراح.')||'تعذر تسجيل قرار الاقتراح.');}finally{setBusy(false)}
 };
 return <section className="panel mall-admin-panel">
  <header><div><h2>دليل المولات والمجمعات التجارية</h2><p>القائمة دي مصدر الاختيارات المنسدلة عند التجار. إضافة مول أو تغيير حالته مش محتاج تحديث للتطبيق.</p></div>{!selectedVenue?<button type="button" className="btn" onClick={()=>{setNotice('');setForm(blank())}}>إضافة مول</button>:null}</header>
  {notice?<p className="business-form-status" role="status">{notice}</p>:null}
  {state==='loading'?<p role="status">جاري تحميل دليل المولات…</p>:state==='unauthorized'?<p>هذه الإدارة متاحة للمسؤولين المعتمدين فقط.</p>:state==='error'?<button type="button" className="btn secondary" onClick={()=>setAttempt(x=>x+1)}>إعادة تحميل دليل المولات</button>:<>
   {form?<form className="important-place-form" onSubmit={save}>
    <label className="field">اسم المول<input required minLength="2" maxLength="120" value={form.name} onChange={e=>patch('name',e.target.value)}/></label>
    <label className="field">العنوان أو الموقع <small>اختياري — لن نخترع عنوانًا غير مؤكد</small><input maxLength="240" value={form.address||''} onChange={e=>patch('address',e.target.value)} placeholder="أضف العنوان بعد التحقق منه"/></label>
    <label className="field">حالة المول<select value={form.operational_status||'unknown'} onChange={e=>patch('operational_status',e.target.value)}>{statuses.map(([id,label])=><option key={id} value={id}>{label}</option>)}</select></label>
    <label className="consent"><input type="checkbox" checked={form.is_active!==false} onChange={e=>patch('is_active',e.target.checked)}/> متاح للتجار في القائمة المنسدلة</label>
    <div className="actions"><button className="btn" disabled={busy}>{busy?'جارٍ الحفظ…':'حفظ المول'}</button><button type="button" className="btn secondary" disabled={busy} onClick={()=>setForm(null)}>إلغاء</button></div>
   </form>:null}
   <h3>المولات المسجلة ({data.venues.length})</h3>
   {selectedVenue?<section className="mall-admin-detail"><button type="button" className="important-place-category-back" onClick={()=>{setSelectedVenue(null);setForm(null)}}>‹ العودة إلى المولات</button><article className="panel important-place-admin-detail-card"><small>تفاصيل المول</small><h2>{selectedVenue.name}</h2><div className="important-place-admin-detail-field"><b>العنوان أو الموقع</b><span>{selectedVenue.address||'العنوان لم يُحدد بعد'}</span></div><div className="important-place-admin-detail-field"><b>حالة التشغيل</b><span>{statusLabel(selectedVenue.operational_status)}</span></div><div className="important-place-admin-detail-field"><b>الإتاحة للتجار</b><span>{selectedVenue.is_active?'متاح في القائمة المنسدلة':'موقوف عن الاختيار'}</span></div><button type="button" className="btn" onClick={()=>{setForm({...selectedVenue});setSelectedVenue(null)}}>تعديل بيانات المول</button></article></section>:<div className="important-place-admin-list">{data.venues.map(row=><button type="button" className="panel important-place-admin-row important-place-admin-row-button" key={row.id} onClick={()=>setSelectedVenue(row)}><span className="important-place-admin-row-icon">⌂</span><span className="important-place-admin-row-copy"><b>{row.name}</b><span>{row.address||'العنوان لم يُحدد بعد'}</span><em>{statusLabel(row.operational_status)} · {row.is_active?'متاح للتجار':'موقوف عن الاختيار'}</em></span><span aria-hidden="true">‹</span></button>)}</div>}
   {!selectedVenue?<><h3>اقتراحات التجار ({data.suggestions.length})</h3>
   {data.suggestions.length?data.suggestions.map(row=><article className="panel important-place-admin-row" key={row.id}><section><b>{row.name}</b><span>{row.address||'لم يحدد التاجر عنوانًا'}</span><small>{row.details}</small></section><button type="button" className="btn" disabled={busy} onClick={()=>decide(row,'approve')}>اعتماد</button><button type="button" className="btn secondary" disabled={busy} onClick={()=>decide(row,'reject')}>رفض</button></article>):<p>لا توجد اقتراحات معلقة حاليًا.</p>}</>:null}
  </>}
 </section>;
}
