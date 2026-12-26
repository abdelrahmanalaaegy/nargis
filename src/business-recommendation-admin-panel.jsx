import React,{useEffect,useMemo,useState} from 'react';

const blank=()=>({id:null,source_subcategory_id:'',target_subcategory_id:'',relationship_type:'complementary',priority:100,is_active:true});
const relationLabel=value=>value==='similar'?'نشاط مشابه':'خدمة مكملة';
const categoryLabels={grocery:'بقالة واحتياجات يومية',food:'مطاعم ومأكولات',health:'صحة وطب',beauty:'تجميل وعناية',car_services:'خدمات السيارات',education:'تعليم',games:'رياضة وترفيه',home_services:'خدمات منزلية',homebiz:'مشروعات منزلية',shops:'متاجر',services:'خدمات',delivery:'توصيل'};

export default function BusinessRecommendationAdminPanel({ready}){
 const [data,setData]=useState({subcategories:[],relations:[]});
 const [state,setState]=useState('loading'),[attempt,setAttempt]=useState(0);
 const [form,setForm]=useState(null),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
 const [filter,setFilter]=useState('all'),[search,setSearch]=useState('');
 useEffect(()=>{
  if(!ready){setData({subcategories:[],relations:[]});setState('loading');return;}
  let live=true;const controller=new AbortController();setState('loading');
  window.nargisBusinessRecommendationAdminFeed({signal:controller.signal})
   .then(result=>{if(!live||controller.signal.aborted)return;setState(result.state||'error');if(result.state==='ready')setData({subcategories:result.subcategories,relations:result.relations});else setData({subcategories:[],relations:[]});})
   .catch(()=>{if(live&&!controller.signal.aborted){setData({subcategories:[],relations:[]});setState('error')}});
  const authChanged=()=>{setData({subcategories:[],relations:[]});setState('loading');setAttempt(x=>x+1);};
  window.addEventListener('nargis-auth-changed',authChanged);
  return()=>{live=false;controller.abort();window.removeEventListener('nargis-auth-changed',authChanged)};
 },[ready,attempt]);
 const options=useMemo(()=>data.subcategories.slice().sort((a,b)=>a.name.localeCompare(b.name,'ar')),[data.subcategories]);
 const groupedOptions=useMemo(()=>options.reduce((groups,row)=>{const key=row.category_id||'other';(groups[key]||(groups[key]=[])).push(row);return groups;},{}),[options]);
 const visible=useMemo(()=>data.relations.filter(row=>(filter==='all'||(filter==='active'?row.is_active:!row.is_active))&&(!search||[row.source_name,row.target_name].join(' ').toLowerCase().includes(search.toLowerCase()))),[data.relations,filter,search]);
 const patch=(key,value)=>setForm(old=>({...old,[key]:value}));
 const save=async event=>{
  event.preventDefault();if(busy)return;setBusy(true);setNotice('');
  try{
   const duplicate=data.relations.find(row=>row.is_active===true&&row.id!==form.id&&((row.source_subcategory_id===form.source_subcategory_id&&row.target_subcategory_id===form.target_subcategory_id)||(form.relationship_type==='similar'&&row.relationship_type==='similar'&&row.source_subcategory_id===form.target_subcategory_id&&row.target_subcategory_id===form.source_subcategory_id)));
   if(duplicate)throw Error('العلاقة بين التخصصين موجودة بالفعل. عدّل العلاقة المسجلة بدلًا من تكرارها.');
   await window.nargisBusinessRecommendationAdminSave(form);
   setForm(null);setNotice('تم حفظ العلاقة. ستُستخدم في الترشيحات الجديدة فورًا.');
   setAttempt(x=>x+1);
  }catch(error){setNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر حفظ العلاقة. راجع الاختيارات.')||'تعذر حفظ العلاقة. راجع الاختيارات.');}
  finally{setBusy(false);}
 };
 return <section className="panel business-recommendation-admin">
  <header><div><h2>علاقات الأنشطة والترشيحات الذكية</h2><p>حدد يدويًا التخصصات المتشابهة أو الخدمات المكملة. القرب الجغرافي وحده لا ينشئ علاقة.</p></div><button type="button" className="btn" onClick={()=>{setNotice('');setForm(blank())}}>إضافة علاقة</button></header>
  {notice?<p className="business-form-status" role="status">{notice}</p>:null}
  {state==='loading'?<p role="status">جاري تحميل التصنيفات والعلاقات…</p>:state==='signed-out'?<p>سجّل الدخول بحساب الإدارة.</p>:state==='unauthorized'?<p>هذه الإدارة متاحة للمسؤولين المعتمدين فقط.</p>:state==='error'?<button type="button" className="btn secondary" onClick={()=>setAttempt(x=>x+1)}>إعادة تحميل العلاقات</button>:<>
   <div className="business-recommendation-stats"><b>{data.relations.length} علاقة مسجلة</b><span>{data.relations.filter(x=>x.is_active).length} مفعلة</span><span>{options.filter(row=>row.enabled).length} تخصص متاح</span></div>
   {form?<form className="important-place-form" onSubmit={save}>
    <h3>{form.id?'تعديل علاقة':'إضافة علاقة جديدة'}</h3><p className="field-hint">العلاقة المشابهة تعمل في الاتجاهين تلقائيًا. الخدمة المكملة تعمل من النشاط الأساسي إلى النشاط المرشح.</p>
    <label className="field">النشاط الأساسي<select required value={form.source_subcategory_id} onChange={e=>patch('source_subcategory_id',e.target.value)}><option value="">اختار التخصص الأساسي</option>{Object.entries(groupedOptions).map(([category,rows])=><optgroup key={category} label={categoryLabels[category]||category}>{rows.map(row=><option key={row.id} value={row.id} disabled={!row.enabled&&row.id!==form.source_subcategory_id}>{row.name}{row.enabled?'':' (موقوف)'}</option>)}</optgroup>)}</select></label>
    <label className="field">النشاط المرشح<select required value={form.target_subcategory_id} onChange={e=>patch('target_subcategory_id',e.target.value)}><option value="">اختار التخصص المرشح</option>{Object.entries(groupedOptions).map(([category,rows])=><optgroup key={category} label={categoryLabels[category]||category}>{rows.filter(row=>row.id!==form.source_subcategory_id).map(row=><option key={row.id} value={row.id} disabled={!row.enabled&&row.id!==form.target_subcategory_id}>{row.name}{row.enabled?'':' (موقوف)'}</option>)}</optgroup>)}</select></label>
    <div className="important-place-form-grid">
     <label className="field">نوع العلاقة<select value={form.relationship_type} onChange={e=>patch('relationship_type',e.target.value)}><option value="similar">نشاط مشابه</option><option value="complementary">خدمة مكملة</option></select></label>
     <label className="field">الأولوية (1 أعلى أولوية)<input type="number" min="1" max="1000" step="1" required value={form.priority} onChange={e=>patch('priority',e.target.value)}/></label>
    </div>
    <label className="consent"><input type="checkbox" checked={form.is_active!==false} onChange={e=>patch('is_active',e.target.checked)}/> تفعيل العلاقة في الترشيحات</label>
    <div className="actions"><button className="btn" disabled={busy||!form.source_subcategory_id||!form.target_subcategory_id}>{busy?'جارٍ الحفظ…':'حفظ العلاقة'}</button><button type="button" className="btn secondary" disabled={busy} onClick={()=>setForm(null)}>إلغاء</button></div>
   </form>:null}
   <div className="business-recommendation-toolbar">
    <input aria-label="بحث في العلاقات" value={search} onChange={e=>setSearch(e.target.value)} placeholder="ابحث باسم التخصص"/>
    <select aria-label="تصفية العلاقات" value={filter} onChange={e=>setFilter(e.target.value)}><option value="all">كل العلاقات</option><option value="active">المفعلة فقط</option><option value="inactive">الموقوفة فقط</option></select>
   </div>
   {visible.length?<div className="business-recommendation-list">{visible.map(row=><article className="panel business-recommendation-row" key={row.id}>
    <div className="business-recommendation-pair"><b>{row.source_name}</b><span>←</span><b>{row.target_name}</b></div>
    <div className="business-recommendation-meta"><span>{relationLabel(row.relationship_type)}</span><span>الأولوية {row.priority}</span><span>{row.is_active?'مفعلة':'موقوفة'}</span></div>
    <button type="button" className="btn secondary" disabled={busy} onClick={()=>{setNotice('');setForm({...row})}}>تعديل</button>
   </article>)}</div>:<p>لا توجد علاقات مطابقة. أضف العلاقات التي تريد استخدامها في الترشيحات.</p>}
  </>}
 </section>;
}
