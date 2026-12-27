import React, {useEffect, useState} from 'react';
import './merchant-terms.css';

function dateText(value) {
  if(!value)return '—';
  const date=new Date(value);
  return Number.isNaN(date.getTime())?'—':date.toLocaleString('ar-EG',{dateStyle:'medium',timeStyle:'short'});
}
function TermsList({terms=[]}) {
  return <ol className="merchant-terms-list">{terms.map((term,index)=><li key={index}>{term}</li>)}</ol>;
}
function Loading() {
  return <main className="merchant-terms-page" aria-busy="true"><span className="nargis-route-loading__flower" aria-hidden="true"/><p>جاري تحميل الشروط…</p></main>;
}
export function MerchantTermsGate({status,onAccepted,onRetry}) {
  const [checked,setChecked]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  useEffect(()=>{setChecked(false);setBusy(false);setError('');},[status?.version]);
  if(status?.state==='loading')return <Loading/>;
  if(status?.state==='error')return <main className="merchant-terms-page"><section className="merchant-terms-card"><h1>تعذر تحميل الشروط</h1><p>لا يمكن فتح مساحة التاجر قبل التحقق من نسخة الشروط الحالية.</p><button className="btn" type="button" onClick={onRetry}>إعادة المحاولة</button></section></main>;
  const accept=async()=>{
    if(!checked||busy)return;
    setBusy(true);setError('');
    try{
      const saved=await window.nargisAcceptMerchantTerms?.(status.version);
      if(saved?.state!=='accepted'||saved.version!==status.version)throw Error('لم يتم تأكيد تسجيل الموافقة.');
      const fresh=await window.nargisMerchantTermsStatus?.();
      if(fresh?.state!=='accepted'||fresh.version!==status.version)throw Error('لم يتم تأكيد الموافقة على النسخة الحالية.');
      onAccepted(fresh);
    }catch(e){setError(window.nargisSafeUiErrorMessage?.(e,'تعذر تسجيل الموافقة. حاول مرة أخرى.')||'تعذر تسجيل الموافقة. حاول مرة أخرى.');}
    finally{setBusy(false);}
  };
  return <main className="merchant-terms-page" aria-labelledby="merchant-terms-title">
    <section className="merchant-terms-card">
      <div className="merchant-terms-kicker">النرجس بيزنس</div>
      <h1 id="merchant-terms-title">شروط وأحكام التجار</h1>
      <p className="merchant-terms-intro">راجع الشروط التالية. يلزم تسجيل موافقتك على النسخة الحالية لمواصلة استخدام مساحة التاجر.</p>
      <TermsList terms={status?.terms}/>
      <p className="merchant-terms-grace">ستظل أنشطتك الحالية ظاهرة لمدة {Number.isInteger(status?.grace_period_days)&&status.grace_period_days>0?status.grace_period_days:14} يومًا من تاريخ بدء تطبيق الشروط. بعد انتهاء المهلة، قد تختفي مؤقتًا من دليل السكان إذا لم تسجل الموافقة، وتعود فور موافقتك.</p>
      <label className="merchant-terms-consent"><input type="checkbox" checked={checked} onChange={event=>setChecked(event.target.checked)}/><span>قرأت الشروط والأحكام وأوافق عليها.</span></label>
      {error&&<p className="merchant-terms-error" role="alert">{error}</p>}
      <button className="btn merchant-terms-submit" type="button" disabled={!checked||busy} onClick={accept}>{busy?'جاري تسجيل الموافقة…':'موافق ومتابعة'}</button>
      <p className="merchant-terms-version">نسخة الشروط: {status?.version||'—'}</p>
    </section>
  </main>;
}
export function MerchantTermsPage({ready}) {
  const [state,setState]=useState({state:'loading'});
  const [revision,setRevision]=useState(0);
  useEffect(()=>{
    if(!ready)return;
    let active=true;
    window.nargisMerchantTermsStatus?.().then(value=>{if(active)setState(value);}).catch(()=>{if(active)setState({state:'error'});});
    return()=>{active=false;};
  },[ready,revision]);
  if(state.state==='loading')return <Loading/>;
  if(state.state==='error')return <main className="merchant-terms-page"><section className="merchant-terms-card"><h1>تعذر تحميل الشروط</h1><button className="btn secondary" type="button" onClick={()=>{setState({state:'loading'});setRevision(x=>x+1);}}>إعادة المحاولة</button></section></main>;
  return <main className="merchant-terms-page">
    <section className="merchant-terms-card">
      <a className="merchant-terms-back" href="#account">‹ الحساب والإعدادات</a>
      <h1>شروط وأحكام التجار</h1>
      <TermsList terms={state.terms}/>
      <div className="merchant-terms-meta"><span>رقم النسخة: {state.version}</span><span>تاريخ بدء التطبيق: {dateText(state.effective_at)}</span><span>تاريخ موافقتك: {dateText(state.accepted_at)}</span></div>
    </section>
  </main>;
}
