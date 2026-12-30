import React, { useEffect, useRef, useState } from 'react';

export default function SpecialtyPicker({Icon,items,value,onChange,disabled=false,label='التخصص',placeholder='كل التخصصات',emptyLabel='كل التخصصات'}) {
  const dialog=useRef(null),trigger=useRef(null);
  const [open,setOpen]=useState(false),[group,setGroup]=useState(''),[query,setQuery]=useState('');
  const groups=[...new Set(items.map(x=>x.group||'التخصصات'))];
  const selected=items.find(x=>x.id===value);
  const normalized=x=>String(x||'').normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').toLowerCase().trim();
  const matches=items.filter(x=>(!group||group===(x.group||'التخصصات'))&&(!query||normalized(x.name).includes(normalized(query))));
  const close=()=>{setOpen(false);trigger.current?.focus();};
  useEffect(()=>{const d=dialog.current;if(!d)return;if(open&&!d.open)d.showModal();else if(!open&&d.open)d.close();},[open]);
  const choose=id=>{onChange(id);close();};
  return <div className="directory-specialty ux-specialty"><span className="ux-specialty-label">{label}</span><button ref={trigger} type="button" className="ux-specialty-trigger" aria-label="اختيار تخصص النشاط" aria-haspopup="dialog" aria-expanded={open} disabled={disabled} onClick={()=>{setQuery('');setGroup(selected?.group||'');setOpen(true)}}><span><Icon name="search" size={19}/>{selected?.name||placeholder}</span><span aria-hidden="true">⌄</span></button>
    <dialog ref={dialog} className="ux-specialty-sheet" aria-label="اختيار التخصص" onCancel={e=>{e.preventDefault();close()}} onClick={e=>{if(e.target===e.currentTarget)close()}}>
      <div className="ux-specialty-body"><div className="ux-specialty-head"><div><h2>بتدور على إيه؟</h2><p>اختار قسم أو ابحث عن تخصص</p></div><button type="button" className="ux-sheet-close" aria-label="إغلاق" onClick={close}>×</button></div>
      <label className="ux-specialty-search"><Icon name="search" size={20}/><input type="search" aria-label="بحث التخصصات" placeholder="مثلاً صيدلية، جيم، حضانة" maxLength={80} value={query} onChange={e=>{setQuery(e.target.value);setGroup('')}}/></label>
      <button type="button" className="ux-specialty-all" onClick={()=>choose('')}>{emptyLabel}<span>←</span></button>
      {!group&&!query&&groups.length>1?<div className="ux-specialty-groups">{groups.map(g=><button type="button" key={g} onClick={()=>setGroup(g)}><span>{g}</span><span aria-hidden="true">‹</span></button>)}</div>:<><div className="ux-specialty-results-head">{group?<button type="button" onClick={()=>setGroup('')}>‹ الأقسام</button>:<span>نتائج البحث</span>}</div><div className="ux-specialty-options">{matches.map(x=><button type="button" key={x.id} aria-pressed={x.id===value} onClick={()=>choose(x.id)}><span>{x.name}{!group&&groups.length>1?<small>{x.group}</small>:null}</span><span aria-hidden="true">{x.id===value?'✓':'‹'}</span></button>)}{!matches.length&&<p role="status">مفيش تخصص مطابق، جرّب كلمة تانية.</p>}</div></>}
      </div>
    </dialog></div>;
}


const businessCategoryGuidance={
  beauty:{description:'صالون أو مركز تجميل أو منتجات عناية شخصية.',examples:'حلاقة رجالي · كوافير · عناية بالبشرة · مستحضرات'},
  grocery:{description:'محل أغذية أو بقالة أو منتجات طازجة.',examples:'سوبر ماركت · خضار وفاكهة · جزارة · دواجن · أسماك'},
  home_services:{description:'خدمة منزلية عامة، مش حرفة صيانة متخصصة.',examples:'تنظيف · مغاسل · مكافحة حشرات · تصوير · خدمات منزلية'},
  shops:{description:'بتبيع منتجات غير الأكل من محل أو مكان ثابت.',examples:'ملابس · أحذية · أدوات منزلية · إكسسوارات · زهور'},
  food:{description:'بتبيع أكل أو مشروبات جاهزة أو منزلية.',examples:'مطعم · كافيه · مخبوزات · حلويات · وجبات'},
  services:{description:'صنايعي أو فني بيصلّح أو ينفّذ شغل عند العميل.',examples:'سباكة · كهرباء · نجارة · تكييف · دهانات'},
  homebiz:{description:'بتصنع أو تجهز منتجات من البيت.',examples:'خياطة · هدايا · تطريز · مشغولات يدوية'},
  delivery:{description:'بتوصل طلبات أو بتنقل أشخاص وأغراض.',examples:'توصيل طلبات · نقل أغراض · مشاوير'},
  health:{description:'نشاط طبي أو صحي له تخصص واضح.',examples:'صيدلية · عيادة · تحاليل · علاج طبيعي'},
  education:{description:'بتقدم تعليم أو رعاية أو تدريب.',examples:'حضانة · دروس · تحفيظ · لغات · تدريب'},
  games:{description:'نشاط رياضي أو ترفيهي.',examples:'جيم · أكاديمية رياضية · ألعاب وترفيه'},
  car_services:{description:'بتبيع أو تصلح أو تخدم السيارات.',examples:'قطع غيار · ميكانيكا · كهرباء · غسيل سيارات'}
};
const businessCategoryOrder=['shops','grocery','food','beauty','services','home_services','homebiz','delivery','car_services','health','education','games'];

export function BusinessCategoryGuide({items=[],value,onChange,error=''}) {
  const dialog=useRef(null),trigger=useRef(null);
  const [open,setOpen]=useState(false),[query,setQuery]=useState('');
  const ordered=[...items].sort((a,b)=>{
    const ai=businessCategoryOrder.indexOf(a[0]),bi=businessCategoryOrder.indexOf(b[0]);
    return (ai<0?99:ai)-(bi<0?99:bi);
  });
  const selected=ordered.find(([id])=>id===value);
  const normalized=x=>String(x||'').normalize('NFKD').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').toLowerCase().trim();
  const matches=ordered.filter(([id,label])=>{
    const guide=businessCategoryGuidance[id]||{};
    return !query||normalized([label,guide.description,guide.examples].join(' ')).includes(normalized(query));
  });
  const close=()=>{setOpen(false);trigger.current?.focus();};
  useEffect(()=>{
    const node=dialog.current;
    if(!node)return;
    if(open&&!node.open)node.showModal();
    else if(!open&&node.open)node.close();
  },[open]);
  return <section className="business-category-guide" aria-labelledby="business-category-title">
    <div className="business-category-guide-heading"><h2 id="business-category-title">طبيعة نشاطك إيه؟</h2><p>اختار الوصف الأقرب لشغلك، مش مجرد اسم القسم.</p></div>
    <button ref={trigger} type="button" className="business-category-trigger" aria-haspopup="dialog" aria-expanded={open} aria-invalid={Boolean(error)} aria-describedby={error?'business-error-category':undefined} onClick={()=>{setQuery('');setOpen(true);}}>
      <span><b>{selected?.[1]||'اختار طبيعة النشاط'}</b><small>{selected?businessCategoryGuidance[selected[0]]?.description:'اضغط لاختيار القسم المناسب لنشاطك'}</small></span><span className="business-category-trigger-icon" aria-hidden="true">⌄</span>
    </button>
    {error?<small className="business-field-error" id="business-error-category" role="alert">{error}</small>:null}
    <dialog ref={dialog} className="business-category-sheet" aria-label="اختيار طبيعة النشاط" onCancel={event=>{event.preventDefault();close();}} onClick={event=>{if(event.target===event.currentTarget)close();}}>
      <div className="business-category-sheet-body">
        <div className="business-category-sheet-head"><div><h2>اختار طبيعة نشاطك</h2><p>ابحث أو اختار الوصف الأقرب لشغلك</p></div><button type="button" aria-label="إغلاق" onClick={close}>×</button></div>
        <label className="business-category-search"><span aria-hidden="true">⌕</span><input type="search" autoFocus placeholder="ابحث: مطعم، صيدلية، صيانة…" value={query} onChange={event=>setQuery(event.target.value)} /></label>
        <div className="business-category-sheet-list">
          {matches.map(([id,label])=>{
            const guide=businessCategoryGuidance[id]||{description:'اختار هذا القسم لوصف نشاطك الأقرب.',examples:'اختار التخصص الدقيق بعد ذلك'};
            return <button type="button" key={id} className="business-category-sheet-option" aria-pressed={value===id} onClick={()=>{onChange(id);close();}}>
              <span><b>{label}</b><small>{guide.description}</small><em>{guide.examples}</em></span><i aria-hidden="true">{value===id?'✓':'‹'}</i>
            </button>;
          })}
          {!matches.length?<p className="business-category-no-results" role="status">مفيش نوع مطابق. جرّب كلمة أبسط.</p>:null}
        </div>
      </div>
    </dialog>
  </section>;
}
