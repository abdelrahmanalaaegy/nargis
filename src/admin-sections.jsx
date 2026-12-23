import React,{useEffect,useState} from 'react';

const dateText=value=>{
  const date=new Date(value);
  return Number.isNaN(date.getTime())?'':date.toLocaleString('ar-EG');
};
const stageRefresh=callback=>typeof window.nargisStageRefresh==='function'?window.nargisStageRefresh(callback):callback();

export default function AdminSections({ready}){
  const [state,setState]=useState('loading');
  const [sections,setSections]=useState([]);
  const [hasLoaded,setHasLoaded]=useState(false);
  const [audit,setAudit]=useState([]);
  const [busy,setBusy]=useState('');
  const [notice,setNotice]=useState('');
  const [refreshRequired,setRefreshRequired]=useState(false);
  const [attempt,setAttempt]=useState(0);

  useEffect(()=>{
    if(!ready)return;
    if(typeof window.nargisAdminSectionsFeed!=='function'){setState('error');return;}
    const controller=new AbortController();
    const refreshTask=window.nargisRefreshTaskStarted?.();
    let timer;
    setState(current=>current==='ready'?'ready':'loading');
    const load=Promise.resolve().then(()=>window.nargisAdminSectionsFeed({signal:controller.signal}));
    const timeout=new Promise((_,reject)=>{timer=setTimeout(()=>{controller.abort();reject(new Error('ADMIN_READ_TIMEOUT'))},10000)});
    Promise.race([load,timeout]).then(data=>{
      if(controller.signal.aborted)return;
      if(data?.state!=='ready'){stageRefresh(()=>setState(data?.state||'error'));window.nargisRefreshError?.();return;}
      stageRefresh(()=>{setSections(Array.isArray(data.sections)?data.sections:[]);setAudit(Array.isArray(data.audit)?data.audit:[]);setHasLoaded(true);setRefreshRequired(false);setState('ready');});
    }).catch(error=>{if(error?.message==='ADMIN_READ_TIMEOUT'){setState('error');return;}if(!controller.signal.aborted&&error?.name!=='AbortError'&&error?.code!=='NARGIS_ABORTED'){stageRefresh(()=>setState('error'));window.nargisRefreshError?.();}}).finally(()=>{clearTimeout(timer);if(refreshTask)window.nargisRefreshTaskDone?.(refreshTask);});
    return()=>{clearTimeout(timer);controller.abort()};
  },[ready,attempt]);

  useEffect(()=>{if(!ready)return;const refresh=()=>setAttempt(value=>value+1);window.addEventListener('nargis-data-cache-invalidated',refresh);return()=>window.removeEventListener('nargis-data-cache-invalidated',refresh);},[ready]);

  const toggle=async section=>{
    if(busy)return;
    const nextEnabled=!section.is_enabled;
    setBusy(section.id);
    setNotice('');
    let saved;
    try{
      saved=await window.nargisSetSectionVisibility(section.id,nextEnabled,section.revision);
    }catch(error){
      setNotice(window.nargisSafeUiErrorMessage?.(error,'لم يتم حفظ التغيير. لم تتغير حالة القسم.')||'لم يتم حفظ التغيير. لم تتغير حالة القسم.');
      setAttempt(value=>value+1);
      setBusy('');
      return;
    }
    setSections(current=>current.map(row=>row.id===section.id?{...row,is_enabled:nextEnabled,revision:Number.isSafeInteger(Number(saved?.revision))?Number(saved.revision):row.revision}:row));
    setRefreshRequired(true);
    setNotice(nextEnabled?'تم حفظ إظهار القسم. جارٍ تحديث سجل التغييرات…':'تم حفظ إخفاء القسم مؤقتًا. جارٍ تحديث سجل التغييرات…');
    try{
      const data=await window.nargisAdminSectionsFeed();
      if(data?.state==='ready'){
        setSections(data.sections||[]);
        setAudit(data.audit||[]);
        setRefreshRequired(false);
        setNotice(nextEnabled?'تم إظهار القسم في التطبيقات وتحديث سجل التغييرات.':'تم إخفاء القسم مؤقتًا من التطبيقات وتحديث سجل التغييرات.');
      }else{
        setNotice(nextEnabled?'تم حفظ إظهار القسم، لكن تعذر تحديث سجل التغييرات.':'تم حفظ إخفاء القسم، لكن تعذر تحديث سجل التغييرات.');
      }
    }catch(error){
      setNotice(nextEnabled?'تم حفظ إظهار القسم، لكن تعذر تحديث سجل التغييرات.':'تم حفظ إخفاء القسم، لكن تعذر تحديث سجل التغييرات.');
    }finally{setBusy('');}
  };

  return <main className="admin-sections-page">
    <a className="form-back" href="#admin-center">‹ العودة إلى الإدارة</a>
    <header className="business-form-heading">
      <small>إدارة النرجس</small>
      <h1>إدارة أقسام التطبيق</h1>
      <p>تحكم من مكان واحد في ظهور الأدلة والقوائم في تطبيق السكان وتطبيق الأنشطة. الإخفاء مؤقت ولا يحذف أي بيانات أو ملفات أنشطة.</p>
    </header>
    {state==='loading'?<section className="role-home-message" role="status">جاري تحميل الأقسام…</section>:null}
    {state==='signed-out'?<section className="role-home-message"><b>سجّل الدخول</b><p>سجّل الدخول بحساب الإدارة لعرض إعدادات الأقسام.</p><a className="btn" href="#account">تسجيل الدخول</a></section>:null}
    {state==='unauthorized'?<section className="role-home-message"><b>لا توجد صلاحية إدارة</b><p>هذه الصفحة متاحة لأعضاء الإدارة المعتمدين فقط.</p></section>:null}
    {state==='error'?<section className="role-home-message" role="alert"><b>تعذر تحميل الأقسام</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={()=>setAttempt(value=>value+1)}>إعادة المحاولة</button></section>:null}
    {state==='error'&&hasLoaded?<p className="business-form-status" role="status">تعذر تحديث السجل؛ البيانات المعروضة محفوظة.</p>:null}
    {state==='ready'||hasLoaded?<>
      <section className="control-live-total"><b>{sections.length}</b><span>قسم ودليل متاح للتحكم المركزي</span></section>
      <div className="admin-section-list">
        {sections.map(section=><article className="panel admin-section-card" key={section.id}>
          <div className="admin-section-copy">
            <span className={section.is_enabled?'tag':'tag muted'}>{section.is_enabled?'ظاهر في التطبيقات':'مخفي مؤقتًا'}</span>
            <h2>{window.nargisSafeUiText?.(section.name)||section.name}</h2>
            <p>{window.nargisSafeUiText?.(section.description,'قسم من أقسام النرجس.')||'قسم من أقسام النرجس.'}</p>
          </div>
          <div className="admin-section-actions">
            <button type="button" className={section.is_enabled?'btn secondary':'btn'} aria-pressed={section.is_enabled} aria-busy={busy===section.id} aria-describedby={busy===section.id?'admin-section-save-status':undefined} disabled={!!busy||refreshRequired} onClick={()=>toggle(section)}>
              {busy===section.id?'جارٍ الحفظ والتحديث…':section.is_enabled?'إخفاء القسم':'إظهار القسم'}
            </button>
            {busy===section.id?<span className="admin-section-row-status" id="admin-section-save-status" role="status">جارٍ حفظ التغيير. لا تغلق الصفحة حتى تنتهي العملية.</span>:null}
          </div>
        </article>)}
      </div>
      <p className="business-form-status admin-section-feedback" role="status" aria-live="polite">{notice}</p>
      {refreshRequired&&!busy?<button type="button" className="btn secondary admin-section-refresh" onClick={()=>setAttempt(value=>value+1)}>تحديث حالة الأقسام وسجل التغييرات</button>:null}
      <section className="panel admin-section-audit">
        <div className="role-home-section-title"><div><small>التغييرات المسجلة</small><h2>سجل ظهور الأقسام</h2></div></div>
        {audit.length?audit.map(row=><article className="admin-section-audit-row" key={row.id}>
          <strong>{window.nargisSafeUiText?.(row.actor_name,'مسؤول الإدارة')||'مسؤول الإدارة'} غيّر حالة ظهور قسم {window.nargisSafeUiText?.(sections.find(section=>section.id===row.section_id)?.name,'قسم محذوف')||'قسم محذوف'}</strong>
          <span>من {row.previous_enabled?'ظاهر':'مخفي'} إلى {row.new_enabled?'ظاهر':'مخفي'}</span>
          <small>{dateText(row.created_at)}</small>
        </article>):<p className="muted">لا توجد تغييرات مسجلة حتى الآن.</p>}
      </section>
    </>:null}
  </main>;
}
