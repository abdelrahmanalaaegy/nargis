import React,{useEffect,useMemo,useState} from 'react';

export function createBusinessHome(shared) {
  const {useRoleHomeFeed,Icon,ContentSkeleton,ApprovedBusinessPhoto,businessState}=shared;
  return function BusinessHome({active,ready}) {
    const {feed,retry}=useRoleHomeFeed('business',active,ready);
    useEffect(()=>{if(!active||!ready||feed.state!=='profile-required')return;if(location.hash!=='#profile')location.replace('#profile');},[active,ready,feed.state]);
    const [businessFilter,setBusinessFilter]=useState('all');
    const login=<section className="role-home-message"><b>{feed.state==='unauthorized'?'الحساب غير مخوّل':'سجّل الدخول للمتابعة'}</b><p>{feed.state==='unauthorized'?'اطلب صلاحية الوصول من حسابك؛ يراجع المالك الطلب.':'استخدم حسابك للوصول إلى بياناتك المحفوظة.'}</p><a className="btn" href="#account">{feed.state==='unauthorized'?'طلب صلاحية الوصول':'تسجيل الدخول'}</a></section>;
    const businesses=feed.businesses||[];
    const duplicateRecords=useMemo(()=>{
      const normalize=value=>String(value||'').normalize('NFKC').replace(/[\u064B-\u065F\u0670]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[\s\-_.،,]+/g,'').toLowerCase();
      const groups=new Map();
      for(const business of businesses){
        const key=normalize(business.name);
        if(!key)continue;
        if(!groups.has(key))groups.set(key,[]);
        groups.get(key).push(business);
      }
      const records=new Map();
      for(const group of groups.values()){
        if(group.length<2)continue;
        const primary=group.find(item=>!item.deletedAt&&item.status==='approved')||group.find(item=>!item.deletedAt)||group[0];
        for(const item of group)records.set(item.id,{primary,isPrimary:item.id===primary.id});
      }
      return records;
    },[businesses]);
    const counts=useMemo(()=>businesses.reduce((total,b)=>{
      if(b.deletedAt){total.deleted++;return total;}
      if(b.status==='approved'&&!b.paused)total.approved++;
      if(b.status==='pending')total.pending++;
      if(b.status==='rejected')total.rejected++;
      if(b.paused)total.paused++;
      return total;
    },{approved:0,pending:0,rejected:0,paused:0,deleted:0}),[businesses]);
    const {approved,pending}=counts;
    const filters=useMemo(()=>[
      {id:'all',label:'الكل',count:businesses.length},
      {id:'approved',label:'منشورة',count:approved},
      {id:'pending',label:'قيد المراجعة',count:pending},
      {id:'rejected',label:'تحتاج تعديل',count:counts.rejected},
      {id:'paused',label:'متوقفة مؤقتًا',count:counts.paused},
      {id:'deleted',label:'محذوفة',count:counts.deleted}
    ],[businesses.length,approved,pending,counts]);
    const filteredBusinesses=useMemo(()=>businessFilter==='all'?businesses:businesses.filter(b=>{
      if(businessFilter==='deleted')return Boolean(b.deletedAt);
      if(b.deletedAt)return false;
      if(businessFilter==='paused')return Boolean(b.paused);
      return businessFilter==='approved'?b.status==='approved'&&!b.paused:b.status===businessFilter;
    }),[businesses,businessFilter]);
    if(!active)return null;
    return <div className="role-home business-home">
      <header className="merchant-page-heading">
        <div><small className="merchant-eyebrow">النرجس بيزنس</small><h1>أهلاً بيك 👋</h1><p>اختار نشاطك وكمّل شغلك من مكان واحد.</p></div>
      </header>
      {feed.state==='loading'?<div className="ux-owned-skeletons" role="status" aria-label="جاري تحميل البيانات">{[0,1,2].map(i=><ContentSkeleton key={i} kind="owned"/>)}</div>:null}
      {feed.state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل أنشطتك</b><p>{feed.message||'تحقق من الاتصال وحاول مرة أخرى.'}</p><button className="btn secondary" type="button" onClick={retry}>إعادة المحاولة</button></section>:null}
      {feed.state==='signed-out'||feed.state==='unauthorized'?login:null}
      
      {feed.state==='ready'&&(feed.submissions||[]).length?<>
        <section className="merchant-section-heading merchant-home-section-heading"><div><h2>طلباتك للمراجعة</h2><p>تابع حالة الطلبات وأسباب الرفض، وأعد إرسال الطلب بعد التصحيح.</p></div></section>
        <div className="owned-businesses merchant-home-businesses">{feed.submissions.map(row=><article className="panel merchant-submission-entry" key={row.id}>
          <div className="owned-business-copy"><small>{row.entityType==='businesses'?'نشاط':row.entityType==='offers'?'عرض':'منتج أو خدمة'} · محاولة {row.attemptNo}</small><b>{row.title}</b>
          <span className={`business-state state-${row.status}`}>{row.status==='pending'?'قيد المراجعة':'يحتاج تعديلًا'}</span>
          {row.rejectionReason?<p role="status">سبب الرفض: {row.rejectionReason}</p>:null}</div>
          {row.status==='rejected'?<a className="btn secondary" href={row.entityType==='businesses'?'#edit-submission/'+encodeURIComponent(row.id):'#submission/'+encodeURIComponent(row.id)}>تصحيح وإعادة الإرسال</a>:<small>سيظهر قرار الإدارة هنا.</small>}
        </article>)}</div>
      </>:null}
      {feed.state==='ready'?<>
        <section className="merchant-section-heading merchant-home-section-heading"><div><h2>أنشطتك</h2><p>{businesses.length?'اختار النشاط اللي عايز تشتغل عليه':'ابدأ بإضافة أول نشاط ليظهر هنا'}</p></div></section>
        {businesses.length?<>
          <div className="merchant-business-filters merchant-home-filters" role="group" aria-label="تصفية الأنشطة">
            {filters.map(filter=><button type="button" key={filter.id} className="merchant-filter-chip" aria-pressed={businessFilter===filter.id} onClick={()=>setBusinessFilter(filter.id)}>{filter.label}</button>)}
          </div>
          {filteredBusinesses.length?<div className="owned-businesses merchant-home-businesses">{filteredBusinesses.map((b,i)=>{
            const duplicate=duplicateRecords.get(b.id);
            return <div className="merchant-home-business-entry" key={b.id}>
              <a className="owned-business merchant-home-business" href={`#manage/${encodeURIComponent(b.id)}`} aria-label={`فتح نشاط ${b.name}`}>
                <ApprovedBusinessPhoto businessId={b.id} index={i} className="owned-business-photo"/>
                <div className="owned-business-copy"><small>{b.area} · {b.category}</small><b>{b.name}</b><span className={`business-state state-${b.deletedAt?'deleted':b.status}`}>{b.deletedAt?'مخفي من الدليل':businessState[b.status]||'الحالة قيد التحقق'}{!b.deletedAt&&b.paused?' · متوقف مؤقتًا':''}</span>
                {duplicate&&!duplicate.isPrimary?<small className="merchant-duplicate-guidance">اسم مشابه لنشاط آخر</small>:null}</div>
                <span className="merchant-home-open" aria-hidden="true"><Icon name="chevron-left" size={21}/></span>
              </a>
              {duplicate&&!duplicate.isPrimary&&!duplicate.primary.deletedAt&&<a className="merchant-duplicate-primary-link" href={`#manage/${encodeURIComponent(duplicate.primary.id)}`}>فتح النشاط الأساسي</a>}
            </div>;
          })}</div>:<section className="role-home-message merchant-filter-empty" role="status"><b>مفيش أنشطة بالحالة دي</b><p>جرّب حالة تانية أو اعرض كل أنشطتك.</p><button type="button" className="btn secondary" onClick={()=>setBusinessFilter('all')}>عرض كل الأنشطة</button></section>}
        </>:<section className="merchant-home-empty"><span><Icon name="shop" size={26}/></span><b>لسه ما أضفتش نشاطك الأول</b><p>ضيف نشاطك وخليه أقرب لجيرانك.</p><a className="btn" href="#business/new">إضافة أول نشاط</a></section>}
      </>:null}
    </div>;
  };
}
