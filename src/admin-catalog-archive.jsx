import React,{useEffect,useMemo,useState} from 'react';
import './admin-catalog-archive.css';

const safeDecode=value=>{try{return decodeURIComponent(value||'');}catch{return value||'';}};
const dateText=value=>{const date=new Date(value);return Number.isNaN(date.getTime())?'':date.toLocaleString('ar-EG');};
const number=value=>new Intl.NumberFormat('ar-EG').format(Number(value)||0);
const statusText={pending:'قيد التقييم',approved:'مقبول',rejected:'مرفوض',suspended:'موقوف'};
const scopeText={active:'المنتجات النشطة',archived:'المنتجات المؤرشفة',all:'كل المنتجات'};

export default function AdminCatalogArchive({ready,routeHash='#catalog-archive'}){
  const routeParts=String(routeHash||'#catalog-archive').split('/');
  const detailId=routeParts[1]==='item'?safeDecode(routeParts[2]):'';
  const scopePart=routeParts[1]==='item'?routeParts[3]:routeParts[2];
  const queryPart=routeParts[1]==='item'?routeParts[4]:routeParts[3];
  const initialScope=['active','archived','all'].includes(scopePart)?scopePart:'active';
  const initialQuery=safeDecode(queryPart||'');
  const [state,setState]=useState('loading');
  const [scope,setScope]=useState(initialScope);
  const [query,setQuery]=useState(initialQuery);
  const [feed,setFeed]=useState({items:[],audit:[],counts:{active:0,archived:0}});
  const [selected,setSelected]=useState(null);
  const [reason,setReason]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [attempt,setAttempt]=useState(0);

  const load=async(signal)=>{
    if(typeof window.nargisAdminCatalogArchiveFeed!=='function'){setState('integration_pending');return;}
    setState('loading');
    try{
      const result=await window.nargisAdminCatalogArchiveFeed({scope,search:query.trim(),signal});
      if(signal?.aborted)return;
      if(result?.state!=='ready'){setState(result?.state==='signed-out'?'signedOut':result?.state==='unauthorized'?'unauthorized':'error');return;}
      const items=Array.isArray(result.items)?result.items:[];
      setFeed({items,audit:Array.isArray(result.audit)?result.audit:[],counts:result.counts||{active:0,archived:0}});
      setState('ready');
    }catch(error){
      if(!signal?.aborted&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setState(error?.status===401?'signedOut':error?.status===403?'unauthorized':'error');
    }
  };

  useEffect(()=>{
    if(!ready)return;
    const controller=new AbortController();
    load(controller.signal);
    return()=>controller.abort();
  },[ready,scope,query,attempt]);

  useEffect(()=>{
    if(!detailId){setSelected(null);return;}
    const item=feed.items.find(row=>String(row.id)===detailId);
    if(item){setSelected(item);setReason('');setNotice('');}
  },[detailId,feed.items]);

  const rows=useMemo(()=>feed.items,[feed.items]);
  const submit=async()=>{
    if(!selected||busy||reason.trim().length<5)return;
    const action=selected.admin_deleted_at?'restore':'archive';
    const prompt=action==='archive'?'تأكيد أرشفة المنتج؟ سيختفي من الظهور العام مع الاحتفاظ بالبلاغات وسجل المراجعة.':'تأكيد استعادة المنتج إلى حالته السابقة؟';
    if(typeof window.confirm==='function'&&!window.confirm(prompt))return;
    if(typeof window.nargisAdminCatalogArchiveDecision!=='function'){setNotice('خدمة الأرشفة غير متصلة؛ لم يتم تغيير أي بيانات.');return;}
    setBusy(true);setNotice('');
    try{
      const result=await window.nargisAdminCatalogArchiveDecision({
        catalog_item_id:selected.id,action,reason:reason.trim(),expected_revision:selected.review_revision
      });
      if(result?.state==='stale')throw new Error('تغيرت بيانات المنتج منذ فتحه. حدّث القائمة ثم أعد المحاولة.');
      if(result?.state==='already_archived')throw new Error('المنتج مؤرشف بالفعل.');
      if(result?.state==='not_archived')throw new Error('المنتج غير مؤرشف حاليًا.');
      if(result?.state!=='saved')throw new Error('لم يؤكد الخادم تسجيل الإجراء.');
      setNotice(action==='archive'?'تمت أرشفة المنتج مع الاحتفاظ بالبلاغات وسجل المراجعة.':'تمت استعادة المنتج إلى حالته السابقة.');
      setReason('');setSelected(null);
      await load();
    }catch(error){setNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر تنفيذ الإجراء. لم يتم تأكيد أي تغيير.')||'تعذر تنفيذ الإجراء. لم يتم تأكيد أي تغيير.');}
    finally{setBusy(false);}
  };

  return <main className="admin-catalog-archive">
    <a className="form-back" href={detailId?'#catalog-archive/list/'+scope+'/'+encodeURIComponent(query):"#admin-center"}>{detailId?"‹ العودة إلى قائمة المنتجات":"‹ العودة إلى الإدارة"}</a>
    {!detailId&&<header className="admin-catalog-archive-heading">
      <small>إدارة المحتوى وسجل الحفظ</small>
      <h1>أرشيف المنتجات</h1>
      <p>اختر المنتج لفتح شاشة مستقلة تعرض بياناته وتتيح أرشفته أو استعادته.</p>
    </header>}
    {detailId&&<header className="admin-catalog-archive-heading admin-catalog-archive-detail-heading"><small>مراجعة عنصر من الأرشيف</small><h1>تفاصيل المنتج</h1><p>راجع بيانات المنتج قبل تنفيذ قرار الأرشفة أو الاستعادة.</p></header>}
    {!detailId&&<section className="admin-catalog-archive-metrics">
      <button type="button" className={scope==='active'?'active':''} onClick={()=>{setScope('active');setSelected(null);setReason('');}}>
        <span>نشطة</span><strong>{state==='ready'?number(feed.counts.active):'—'}</strong>
      </button>
      <button type="button" className={scope==='archived'?'active':''} onClick={()=>{setScope('archived');setSelected(null);setReason('');}}>
        <span>مؤرشفة</span><strong>{state==='ready'?number(feed.counts.archived):'—'}</strong>
      </button>
      <button type="button" className={scope==='all'?'active':''} onClick={()=>{setScope('all');setSelected(null);setReason('');}}>
        <span>الكل</span><strong>{state==='ready'?number(feed.counts.active+feed.counts.archived):'—'}</strong>
      </button>
    </section>}
    {state==='loading'&&<section className="admin-catalog-archive-state" role="status">جاري تحميل المنتجات…</section>}
    {state==='signedOut'&&<section className="admin-catalog-archive-state"><b>تسجيل الدخول مطلوب</b><p>سجّل الدخول بحساب الإدارة للمتابعة.</p><a className="btn" href="#account">تسجيل الدخول</a></section>}
    {state==='unauthorized'&&<section className="admin-catalog-archive-state" role="alert">حسابك لا يملك صلاحية إدارة المنتجات.</section>}
    {state==='error'&&<section className="admin-catalog-archive-state" role="alert"><p>تعذر تحميل بيانات الأرشيف.</p><button className="btn secondary" type="button" onClick={()=>setAttempt(v=>v+1)}>إعادة المحاولة</button></section>}
    {state==='integration_pending'&&<section className="admin-catalog-archive-state">خدمة الأرشفة غير متصلة. لا توجد بيانات تجريبية أو إجراءات شكلية.</section>}
    {state==='ready'&&<>
      {!detailId&&<label className="admin-catalog-archive-search"><span>ابحث باسم المنتج أو النشاط</span><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="اكتب اسم المنتج أو النشاط…" /></label>}
      <div className={'admin-catalog-archive-layout'+(detailId?' detail-only':'')}>
        {!detailId&&<section className="admin-catalog-archive-list" aria-label={scopeText[scope]}>
          <div className="admin-catalog-archive-list-head"><b>{scopeText[scope]}</b><span>{number(rows.length)} نتيجة</span></div>
          {rows.map(item=><button type="button" key={item.id} className={'admin-catalog-archive-row'+(selected?.id===item.id?' selected':'')} onClick={()=>{window.location.hash='#catalog-archive/item/'+encodeURIComponent(item.id)+'/'+scope+'/'+encodeURIComponent(query);}}>
            <span className="admin-catalog-archive-row-title">{window.nargisSafeUiText?.(item.name)||item.name}</span>
            <span className="admin-catalog-archive-row-business">{window.nargisSafeUiText?.(item.business_name)||item.business_name}</span>
            <span className="admin-catalog-archive-row-meta">{statusText[item.status]||item.status} · {item.kind==='product'?'منتج':item.kind==='menu'?'صنف قائمة':'خدمة'}</span>
            <span className="admin-catalog-archive-row-meta">البلاغات المرتبطة: {number(item.report_count)}</span>
            {item.admin_deleted_at&&<span className="admin-catalog-archive-pill">مؤرشف</span>}
          </button>)}
          {!rows.length&&<p className="admin-catalog-archive-empty">لا توجد منتجات في هذه القائمة.</p>}
        </section>}
        {detailId&&<section className="admin-catalog-archive-detail">
          {!selected?<div className="admin-catalog-archive-empty">{state==='ready'?'تعذر العثور على المنتج في القائمة الحالية.':'جاري تحميل بيانات المنتج…'}<p><a className="btn secondary" href={'#catalog-archive/list/'+scope+'/'+encodeURIComponent(query)}>العودة إلى قائمة المنتجات</a></p></div>:<>
            <a className="form-back" href={'#catalog-archive/list/'+scope+'/'+encodeURIComponent(query)}>‹ العودة إلى قائمة المنتجات</a>
            <div className="admin-catalog-archive-detail-head"><small>{selected.admin_deleted_at?'منتج مؤرشف':'منتج نشط'}</small><h2>{window.nargisSafeUiText?.(selected.name)||selected.name}</h2><p>{window.nargisSafeUiText?.(selected.business_name)||selected.business_name}</p></div>
            <dl className="admin-catalog-archive-facts">
              <div><dt>حالة المراجعة</dt><dd>{statusText[selected.status]||selected.status}</dd></div>
              <div><dt>البلاغات المحفوظة</dt><dd>{number(selected.report_count)}</dd></div>
              <div><dt>قرارات المراجعة الآلية</dt><dd>{number(selected.auto_review_count)}</dd></div>
              <div><dt>تاريخ الإضافة</dt><dd>{dateText(selected.created_at)||'—'}</dd></div>
              {selected.admin_deleted_at&&<div><dt>تاريخ الأرشفة</dt><dd>{dateText(selected.admin_deleted_at)}</dd></div>}
              {selected.admin_deleted_reason&&<div className="wide"><dt>سبب الأرشفة السابق</dt><dd>{window.nargisSafeUiText?.(selected.admin_deleted_reason)||selected.admin_deleted_reason}</dd></div>}
              {selected.review_reason&&<div className="wide"><dt>سبب المراجعة</dt><dd>{window.nargisSafeUiText?.(selected.review_reason)||selected.review_reason}</dd></div>}
            </dl>
            <label className="admin-catalog-archive-reason"><span>{selected.admin_deleted_at?'سبب الاستعادة — مطلوب للتوثيق':'سبب الأرشفة — مطلوب للتوثيق'}</span><textarea rows={3} maxLength={500} value={reason} onChange={event=>setReason(event.target.value)} placeholder="اكتب سببًا واضحًا لا يقل عن 5 أحرف…" /></label>
            <button className={'btn admin-catalog-archive-submit'+(selected.admin_deleted_at?' restore':'')} type="button" disabled={busy||reason.trim().length<5} onClick={submit}>{busy?'جارٍ الحفظ…':selected.admin_deleted_at?'استعادة المنتج':'أرشفة المنتج'}</button>
          </>}
          <p className="admin-catalog-archive-notice" role="status" aria-live="polite">{notice}</p>
        </section>}
      </div>
      {!detailId&&<section className="admin-catalog-archive-audit"><div><small>سجل الأرشفة والاستعادة</small><h2>آخر الإجراءات الإدارية</h2></div>
        {feed.audit.length?feed.audit.map(row=><article key={row.id}><b>{row.action==='archive'?'أرشفة منتج':'استعادة منتج'}</b><small>{dateText(row.created_at)}</small><p>السبب: {window.nargisSafeUiText?.(row.reason)||row.reason}</p></article>):<p className="admin-catalog-archive-empty">لا توجد إجراءات مسجلة.</p>}
      </section>}
    </>}
  </main>;
}
