import React,{useEffect,useMemo,useState} from 'react';
import './taxonomy-review.css';

const safeDecode=value=>{try{return decodeURIComponent(value||'');}catch{return value||'';}};
const dateText=value=>{const d=new Date(value);return Number.isNaN(d.getTime())?'':d.toLocaleString('ar-EG');};
const number=value=>new Intl.NumberFormat('ar-EG').format(Number(value)||0);
const decisionVerbs={approve:'اعتمد',reject:'رفض',defer:'أجّل',request_info:'طلب معلومات إضافية عن',refresh:'أعاد فحص'};
const statusText={loading:'جاري تحميل قوائم المراجعة…',signedOut:'سجّل الدخول بحساب الإدارة للمتابعة.',unauthorized:'حسابك لا يملك صلاحية مراجعة التصنيفات.',error:'تعذر تحميل بيانات المراجعة. حاول مرة أخرى.'};

export default function TaxonomyReview({ready,routeHash='#taxonomy'}){
  const routeParts=String(routeHash||'#taxonomy').split('/');
  const detailId=routeParts[1]==='item'?safeDecode(routeParts[2]):'';
  const queuePart=routeParts[1]==='item'?routeParts[3]:routeParts[2];
  const queryPart=routeParts[1]==='item'?routeParts[4]:routeParts[3];
  const initialQueue=['missing_specialty','category_mismatch'].includes(queuePart)?queuePart:'missing_specialty';
  const initialQuery=safeDecode(queryPart||'');
  const [state,setState]=useState('loading');
  const [feed,setFeed]=useState({items:[],audit:[],counts:{missing_specialty:0,category_mismatch:0}});
  const [taxonomyOptions,setTaxonomyOptions]=useState({categories:[],specialties:[]});
  const [optionsState,setOptionsState]=useState('idle');
  const [queue,setQueue]=useState(initialQueue);
  const [query,setQuery]=useState(initialQuery);
  const [selected,setSelected]=useState(null);
  const [decision,setDecision]=useState('approve');
  const [reason,setReason]=useState('');
  const [manualReason,setManualReason]=useState('');
  const [selectedCategoryId,setSelectedCategoryId]=useState('');
  const [selectedSpecialtyId,setSelectedSpecialtyId]=useState('');
  const [manualSaved,setManualSaved]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [attempt,setAttempt]=useState(0);

  const load=async(signal)=>{
    if(typeof window.nargisTaxonomyReviewFeed!=='function'){
      setState('integration_pending');
      return;
    }
    setState('loading');
    try{
      const result=await window.nargisTaxonomyReviewFeed({signal});
      if(signal?.aborted)return;
      if(result?.state!=='ready'){setState(result?.state==='signed-out'?'signedOut':result?.state||'error');return;}
      if(detailId){
        setOptionsState('loading');
        try{
          if(typeof window.nargisTaxonomyOptions!=='function')throw new Error('TAXONOMY_OPTIONS_UNAVAILABLE');
          const options=await window.nargisTaxonomyOptions({signal});
          if(signal?.aborted)return;
          if(options?.state!=='ready'||!Array.isArray(options.categories)||!Array.isArray(options.specialties))throw new Error('TAXONOMY_OPTIONS_UNAVAILABLE');
          setTaxonomyOptions({categories:options.categories,specialties:options.specialties});setOptionsState('ready');
        }catch(error){if(signal?.aborted)return;setOptionsState('error');}
      }
      setFeed({items:Array.isArray(result.items)?result.items:[],audit:Array.isArray(result.audit)?result.audit:[],counts:result.counts||{}});
      setState('ready');
    }catch(error){if(!signal?.aborted&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED')setState(error?.status===401?'signedOut':error?.status===403?'unauthorized':'error');}
  };

  useEffect(()=>{
    if(!ready)return;
    const controller=new AbortController();
    load(controller.signal);
    return()=>controller.abort();
  },[ready,attempt]);

  useEffect(()=>{
    if(!detailId){setSelected(null);return;}
    const item=feed.items.find(row=>String(row.review_id)===detailId);
    if(item){setSelected(item);setDecision(item.is_stale?'refresh':'approve');setReason('');setManualReason('');setSelectedCategoryId(String(item.current_category_id||''));setSelectedSpecialtyId(String(item.current_specialty_id||''));setManualSaved(false);}
  },[detailId,feed.items]);

  const rows=useMemo(()=>feed.items.filter(item=>
    item.issue_type===queue &&
    (!query.trim()||[item.business_name,item.description,item.current_category_name,item.current_specialty_name,item.suggested_category_name,item.suggested_specialty_name].some(v=>String(v||'').toLocaleLowerCase('ar').includes(query.trim().toLocaleLowerCase('ar'))))
  ),[feed.items,queue,query]);

  const saveManualTaxonomy=async()=>{
    if(!selected||busy||selected.is_stale||!selectedCategoryId||manualReason.trim().length<5)return;
    if(typeof window.nargisTaxonomyManualUpdate!=='function'){setNotice('خدمة تعديل التخصص غير متصلة؛ لم يتم تغيير أي بيانات.');return;}
    setBusy(true);setNotice('');
    try{
      const result=await window.nargisTaxonomyManualUpdate({
        review_id:selected.review_id,business_id:selected.business_id,category_id:selectedCategoryId,
        specialty_id:selectedSpecialtyId||null,reason:manualReason.trim(),expected_revision:selected.review_revision
      });
      if(result?.state==='unchanged'){setNotice('التصنيف والتخصص المختاران هما المسجلان بالفعل. لم يحدث تغيير.');return;}
      if(result?.state!=='saved')throw new Error('لم يؤكد الخادم حفظ التخصص.');
      const category=taxonomyOptions.categories.find(row=>String(row.id)===selectedCategoryId);
      const specialty=taxonomyOptions.specialties.find(row=>String(row.id)===selectedSpecialtyId);
      setSelected(current=>({...current,current_category_id:selectedCategoryId,current_category_name:category?.name||current.current_category_name,current_specialty_id:selectedSpecialtyId||null,current_specialty_name:specialty?.name||null,review_revision:result.review_revision,is_stale:false}));
      setFeed(current=>({...current,items:current.items.filter(row=>row.review_id!==selected.review_id),counts:{...current.counts,[selected.issue_type]:Math.max(0,Number(current.counts?.[selected.issue_type]||0)-1)}}));
      setManualSaved(true);setManualReason('');
      setNotice('تم تغيير تصنيف النشاط وتخصصه، وتوثيق التعديل وإغلاق طلب المراجعة.');
    }catch(error){setNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر حفظ التخصص. لم يتم تأكيد أي تغيير.')||'تعذر حفظ التخصص. لم يتم تأكيد أي تغيير.');}
    finally{setBusy(false);}
  };

  const submit=async()=>{
    if(!selected||busy||!reason.trim())return;
    if(typeof window.nargisTaxonomyReviewDecision!=='function'){
      setNotice('خدمة حفظ القرارات غير متصلة؛ لم يتم تغيير أي بيانات.');
      return;
    }
    setBusy(true);setNotice('');
    try{
      const result=await window.nargisTaxonomyReviewDecision({
        review_id:selected.review_id,
        business_id:selected.business_id,
        decision,
        reason:reason.trim(),
        expected_revision:selected.review_revision
      });
      if(result?.state!=='saved')throw new Error('لم يتم تأكيد حفظ القرار. لم يتم تغيير أي بيانات.');
      setNotice('تم تسجيل القرار وتحديث بيانات المراجعة.');
      setReason('');setSelected(null);
      window.location.hash='#taxonomy/list/'+queue+'/'+encodeURIComponent(query);
    }catch(error){setNotice(window.nargisSafeUiErrorMessage?.(error,'تعذر حفظ القرار. لم يتم تأكيد أي تغيير.')||'تعذر حفظ القرار. لم يتم تأكيد أي تغيير.');}
    finally{setBusy(false);}
  };

  return <main className="taxonomy-review-page">
    <a className="form-back" href={detailId?'#taxonomy/list/'+queue+'/'+encodeURIComponent(query):"#admin-center"}>{detailId?"‹ العودة إلى قائمة الأنشطة":"‹ العودة إلى الإدارة"}</a>
    {!detailId&&<header className="taxonomy-review-heading">
      <small>مركز جودة بيانات الأنشطة</small>
      <h1>مراجعة التصنيفات والتخصصات</h1>
      <p>اختر النشاط لفتح شاشة مستقلة لمراجعة بياناته وتغيير تخصصه أو توثيق قرارك.</p>
    </header>}

    {!detailId&&<section className="taxonomy-review-metrics" aria-label="ملخص قوائم المراجعة">
      <button type="button" className={queue==='missing_specialty'?'active':''} onClick={()=>{setQueue('missing_specialty');setSelected(null);}}>
        <span>أنشطة بلا تخصص</span><strong>{state==='ready'?number(feed.counts.missing_specialty):'—'}</strong>
      </button>
      <button type="button" className={queue==='category_mismatch'?'active':''} onClick={()=>{setQueue('category_mismatch');setSelected(null);}}>
        <span>تصنيف يحتاج مراجعة</span><strong>{state==='ready'?number(feed.counts.category_mismatch):'—'}</strong>
      </button>
    </section>}

    {state==='loading'&&<section className="taxonomy-review-state" role="status">{statusText.loading}</section>}
    {state==='signedOut'&&<section className="taxonomy-review-state"><b>تسجيل الدخول مطلوب</b><p>{statusText.signedOut}</p><a className="btn" href="#account">تسجيل الدخول</a></section>}
    {state==='unauthorized'&&<section className="taxonomy-review-state" role="alert">{statusText.unauthorized}</section>}
    {state==='error'&&<section className="taxonomy-review-state" role="alert"><p>{statusText.error}</p><button className="btn secondary" type="button" onClick={()=>setAttempt(v=>v+1)}>إعادة المحاولة</button></section>}
    {state==='integration_pending'&&<section className="taxonomy-review-state" role="status"><b>واجهة المراجعة جاهزة للربط</b><p>لم يتم توصيل خدمة البيانات الآمنة بعد. لن نعرض بيانات تجريبية أو نسمح بتسجيل قرارات غير محفوظة.</p></section>}

    {state==='ready'&&<>
      {!detailId&&<label className="taxonomy-review-search"><span>بحث داخل القائمة</span><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="اسم النشاط أو وصفه أو التصنيف…" /></label>}
      <div className={'taxonomy-review-workspace'+(detailId?' detail-only':'')}>
        {!detailId&&<section className="taxonomy-review-list" aria-label="الأنشطة المطلوب مراجعتها">
          <div className="taxonomy-review-list-head"><b>{queue==='missing_specialty'?'التخصصات غير المحددة':'التصنيفات المقترحة'}</b><span>{number(rows.length)} نتيجة</span></div>
          {rows.map(item=><button type="button" key={item.review_id} className={'taxonomy-review-row'+(selected?.review_id===item.review_id?' selected':'')} onClick={()=>{window.location.hash='#taxonomy/item/'+encodeURIComponent(item.review_id)+'/'+queue+'/'+encodeURIComponent(query);}}>
            <span className="taxonomy-review-row-title">{window.nargisSafeUiText?.(item.business_name)||item.business_name}</span>
            <span className="taxonomy-review-row-meta">{item.current_category_name||'بدون تصنيف'} · {item.current_specialty_name||'بدون تخصص'}</span>
            <span className="taxonomy-review-row-suggestion">المقترح: {item.suggested_category_name||'—'} / {item.suggested_specialty_name||'—'}</span>
            <span className={'taxonomy-confidence confidence-'+(item.confidence||'low')}>{item.confidence_label||'يحتاج مراجعة'}</span>
          </button>)}
          {!rows.length&&<p className="taxonomy-review-empty">لا توجد أنشطة في هذه القائمة حسب البيانات الحالية.</p>}
        </section>}
        {detailId&&<section className="taxonomy-review-detail">
          {!selected?<div className="taxonomy-review-empty">{state==='ready'?'تعذر العثور على النشاط في قائمة المراجعة الحالية.':'جاري تحميل بيانات النشاط…'}<p><a className="btn secondary" href={'#taxonomy/list/'+queue+'/'+encodeURIComponent(query)}>العودة إلى قائمة الأنشطة</a></p></div>:<>
            <a className="form-back" href={'#taxonomy/list/'+queue+'/'+encodeURIComponent(query)}>‹ العودة إلى قائمة الأنشطة</a>
            <div className="taxonomy-review-detail-title"><small>تفاصيل النشاط</small><h2>{window.nargisSafeUiText?.(selected.business_name)||selected.business_name}</h2><p>{window.nargisSafeUiText?.(selected.description,'لا يوجد وصف مسجل.')||'لا يوجد وصف مسجل.'}</p></div>
            <div className="taxonomy-review-comparison">
              <div><small>التصنيف الحالي</small><b>{selected.current_category_name||'غير محدد'}</b><span>{selected.current_specialty_name||'بدون تخصص'}</span></div>
              <div><small>التصنيف المقترح</small><b>{selected.suggested_category_name||'لا تغيير'}</b><span>{selected.suggested_specialty_name||'بدون تخصص'}</span></div>
            </div>
            <div className="taxonomy-review-evidence"><b>سبب الاقتراح</b><p>{window.nargisSafeUiText?.(selected.rationale,'لا توجد ملاحظة إضافية.')||'لا توجد ملاحظة إضافية.'}</p><small>درجة الثقة: {selected.confidence_label||'غير محددة'}</small></div>
            <section className="taxonomy-review-manual">
              <div><small>تعديل يدوي موثّق</small><h3>تغيير القسم والتخصص</h3><p>اختر التصنيف الصحيح من القوائم المعتمدة. لن يتغير النشاط قبل الحفظ.</p></div>
              {optionsState==='loading'&&<p className="taxonomy-review-manual-state">جاري تحميل التصنيفات والتخصصات…</p>}
              {optionsState==='error'&&<div className="taxonomy-review-manual-state" role="alert"><p>تعذر تحميل خيارات التصنيف.</p><button className="btn secondary" type="button" onClick={()=>setAttempt(value=>value+1)}>إعادة تحميل الخيارات</button></div>}
              {optionsState==='ready'&&!manualSaved&&<>
                <label className="taxonomy-review-field"><span>القسم</span><select value={selectedCategoryId} onChange={event=>{setSelectedCategoryId(event.target.value);setSelectedSpecialtyId('');}}><option value="">اختر القسم</option>{taxonomyOptions.categories.map(category=><option key={category.id} value={category.id}>{category.name}</option>)}</select></label>
                <label className="taxonomy-review-field"><span>التخصص</span><select value={selectedSpecialtyId} onChange={event=>setSelectedSpecialtyId(event.target.value)}><option value="">بدون تخصص</option>{taxonomyOptions.specialties.filter(specialty=>String(specialty.category_id)===selectedCategoryId).map(specialty=><option key={specialty.id} value={specialty.id}>{specialty.name}</option>)}</select></label>
                <label className="taxonomy-review-field"><span>سبب تغيير التصنيف — مطلوب للتوثيق</span><textarea value={manualReason} onChange={event=>setManualReason(event.target.value)} rows={3} maxLength={500} placeholder="اكتب سبب اختيار القسم والتخصص الجديد…" /></label>
                <button className="btn taxonomy-review-manual-submit" type="button" disabled={busy||selected.is_stale||!selectedCategoryId||manualReason.trim().length<5||(selectedCategoryId===String(selected.current_category_id||'')&&selectedSpecialtyId===String(selected.current_specialty_id||''))} onClick={saveManualTaxonomy}>{busy?'جارٍ حفظ التعديل…':'حفظ القسم والتخصص الجديد'}</button>
              </>}
              {manualSaved&&<p className="taxonomy-review-manual-success" role="status">تم الحفظ بنجاح. التخصص الحالي الآن: {selected.current_specialty_name||'بدون تخصص'}.</p>}
            </section>
            {selected.is_stale&&<div className="taxonomy-review-state" role="alert">بيانات النشاط اتغيرت بعد إنشاء الاقتراح. حدّث القائمة قبل تسجيل أي قرار.</div>}
            {!selected.suggested_category_id&&!selected.suggested_specialty_id&&<div className="taxonomy-review-state">لا يوجد اقتراح تصنيف آمن لهذا النشاط حاليًا. استخدم التأجيل أو طلب معلومات إضافية، ولا تعتمد تغييرًا غير مدعوم.</div>}
            {!manualSaved&&<><label className="taxonomy-review-field"><span>الإجراء</span><select value={decision} onChange={e=>setDecision(e.target.value)}>{selected.is_stale&&<option value="refresh">إعادة فحص الاقتراح بعد تحديث البيانات</option>}<option value="approve">اعتماد الاقتراح</option><option value="reject">رفض الاقتراح</option><option value="defer">تأجيل المراجعة</option><option value="request_info">طلب معلومات إضافية</option></select></label>
            <label className="taxonomy-review-field"><span>سبب القرار — مطلوب للتوثيق</span><textarea value={reason} onChange={e=>setReason(e.target.value)} rows={3} maxLength={500} placeholder="اكتب سبب القرار أو المعلومة المطلوبة…" /></label>
            <button className="btn taxonomy-review-submit" type="button" disabled={busy||!reason.trim()||(selected.is_stale&&decision!=='refresh')||(decision==='approve'&&!selected.suggested_category_id&&!selected.suggested_specialty_id)} onClick={submit}>{busy?'جارٍ تسجيل القرار…':'تسجيل قرار الاقتراح'}</button></>}
          </>}
          <p className="taxonomy-review-notice" role="status" aria-live="polite">{notice}</p>
        </section>}
      </div>
      {!detailId&&<section className="taxonomy-review-audit"><div><small>سجل القرارات</small><h2>آخر القرارات المسجلة</h2></div>
        {feed.audit.length?feed.audit.map(row=>{const name=window.nargisSafeUiText?.(row.business_name,'نشاط محذوف')||'نشاط محذوف',reviewer=window.nargisSafeUiText?.(row.reviewer_label,'مراجع الإدارة')||'مراجع الإدارة',verb=decisionVerbs[row.decision]||'اتخذ قرارًا بشأن';return <article key={row.id}><b>{reviewer} {verb} نشاط {name}</b><small>{dateText(row.created_at)}</small><p>السبب: {window.nargisSafeUiText?.(row.reason)||row.reason||'لا يوجد سبب مسجل'}</p></article>}):<p className="taxonomy-review-empty">لا توجد قرارات مسجلة بعد.</p>}
      </section>}
    </>}
  </main>;
}
