import React,{useMemo,useState} from 'react';

export function createBusinessHome(shared) {
  const {useRoleHomeFeed,Icon,ContentSkeleton,ApprovedBusinessPhoto,businessState}=shared;
  return function BusinessHome({active,ready}) {
    const {feed,retry}=useRoleHomeFeed('business',active,ready);
    const [businessFilter,setBusinessFilter]=useState('all');
    const [deleteTarget,setDeleteTarget]=useState(null);
    const [deleteName,setDeleteName]=useState('');
    const [deleteBusy,setDeleteBusy]=useState(false);
    const [deleteNotice,setDeleteNotice]=useState('');
    const login=<section className="role-home-message"><b>{feed.state==='unauthorized'?'الحساب غير مخوّل للإدارة':'سجّل الدخول للمتابعة'}</b><p>{feed.state==='unauthorized'?'قدّم طلب صلاحية الإدارة من حسابك؛ يراجع المالك الطلب.':'استخدم حسابك للوصول إلى بياناتك المحفوظة.'}</p><a className="btn" href="#account">{feed.state==='unauthorized'?'طلب صلاحية الإدارة':'تسجيل الدخول'}</a></section>;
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
        for(const item of group)records.set(item.id,{primary,isPrimary:item.id===primary.id,count:group.length});
      }
      return records;
    },[businesses]);
    const counts=useMemo(()=>businesses.reduce((total,b)=>{
      if(b.deletedAt){total.deleted++;return total;}
      if(b.status==='approved'&&!b.paused)total.approved++;
      if(b.status==='pending')total.pending++;
      if(b.status==='rejected')total.rejected++;
      if(b.paused)total.paused++;
      if(b.status==='rejected'||b.paused)total.needsAttention++;
      if(!b.paused&&!['approved','pending','rejected'].includes(b.status))total.other++;
      return total;
    },{approved:0,pending:0,rejected:0,paused:0,deleted:0,other:0,needsAttention:0}),[businesses]);
    const {approved,pending,needsAttention}=counts;
    const filters=useMemo(()=>[
      {id:'all',label:'الكل',count:businesses.length},
      {id:'approved',label:'منشورة',count:approved},
      {id:'pending',label:'قيد المراجعة',count:pending},
      {id:'rejected',label:'تحتاج تعديل',count:counts.rejected},
      {id:'paused',label:'متوقفة مؤقتًا',count:counts.paused},
      {id:'deleted',label:'محذوفة',count:counts.deleted},
      {id:'other',label:'حالات أخرى',count:counts.other}
    ],[businesses.length,approved,pending,counts]);
    const filteredBusinesses=useMemo(()=>businessFilter==='all'?businesses:businesses.filter(b=>{
      if(businessFilter==='deleted')return Boolean(b.deletedAt);
      if(b.deletedAt)return false;
      if(businessFilter==='paused')return Boolean(b.paused);
      if(businessFilter==='other')return !b.paused&&!['approved','pending','rejected'].includes(b.status);
      return businessFilter==='approved'?b.status==='approved'&&!b.paused:b.status===businessFilter;
    }),[businesses,businessFilter]);
    const confirmPermanentDelete=async()=>{
      if(!deleteTarget||deleteName.trim()!==deleteTarget.name||deleteBusy)return;
      setDeleteBusy(true);setDeleteNotice('');
      try{
        const result=await window.nargisDeleteBusinessPermanentlyV1?.({businessId:deleteTarget.id,confirmationName:deleteName.trim()});
        if(result?.state==='deleted'){setDeleteTarget(null);setDeleteName('');retry();return;}
        const messages={not_found:'النشاط لم يعد موجودًا. حدّث القائمة.',unauthorized:'لا تملك صلاحية حذف هذا النشاط.',name_mismatch:'اسم النشاط غير مطابق. راجعه واكتبه كما هو.',stale:'بيانات النشاط تغيرت. حدّث القائمة ثم أعد المحاولة.',protected_owner:'هذا النشاط تابع لحساب محمي ولا يمكن حذفه.',blocked_trial_award:'النشاط مرتبط بمكافأة قائمة؛ يلزم مراجعتها قبل الحذف.',blocked_pending_ads:'هناك طلب إعلان قيد المراجعة. احسمه أولًا.',blocked_pending_payment:'هناك دفعة إعلان غير محسومة. يلزم تسويتها أولًا.',blocked_linked_ad_request:'هناك طلب إعلاني مرتبط بحملة نشطة. يلزم إغلاقه أولًا.',blocked_pending_booking:'هناك حجز إعلاني لم يُحسم بعد. أغلقه أولًا.',blocked_dependency:'هناك ارتباط محفوظ يمنع الحذف الآمن. تواصل مع الإدارة.',reason_required:'يلزم إدخال سبب الحذف.'};
        setDeleteNotice(messages[result?.state]||'لم يؤكد النظام حذف النشاط. حدّث الصفحة وحاول مرة أخرى.');
      }catch(error){const message=String(error?.message||'');setDeleteNotice(message.includes('active user session required')?'انتهت جلسة الدخول. سجّل الدخول مرة أخرى.':message.includes('business admin access required')?'لا تملك صلاحية حذف هذا النشاط.':'تعذر حذف النشاط. تحقق من الاتصال والصلاحية ثم حاول مرة أخرى.');}
      finally{setDeleteBusy(false);}
    };
    if(!active)return null;
    return <div className="role-home business-home">
      <header className="merchant-page-heading">
        <div><small className="merchant-eyebrow">مساحة صاحب النشاط</small><h1>لوحة نشاطك</h1><p>إدارة نشاطك ومتابعة أنشطتك وحالتها من مكان واحد.</p></div>
        {businesses.length>0?<a href="#business/new">إضافة نشاط</a>:null}
      </header>
      {feed.state==='loading'?<div className="ux-owned-skeletons" role="status" aria-label="جاري تحميل البيانات">{[0,1,2].map(i=><ContentSkeleton key={i} kind="owned"/>)}</div>:null}
      {feed.state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل البيانات</b><p>{feed.message||'تحقق من الاتصال وحاول مرة أخرى.'}</p><button className="btn secondary" type="button" onClick={retry}>إعادة المحاولة</button></section>:null}
      {feed.state==='signed-out'||feed.state==='unauthorized'?login:null}
      {feed.state==='profile-required'?<section className="role-home-message"><b>كمّل بياناتك للبدء</b><p>سجّل اسمك ورقم تليفونك أولًا، ثم أضف نشاطك.</p><a className="btn" href="#account">استكمال البيانات</a></section>:null}
      {feed.state==='ready'?<>
        {/* Quality checks run in the background; never insert a transient banner that shifts the dashboard while scrolling. */}
        {feed.complianceError?<section className="merchant-compliance merchant-compliance-warning" role="status"><div><b>تعذر فحص جودة بيانات الأنشطة</b><p>لوحة نشاطك جاهزة، لكن فحص البيانات لم يكتمل. أعد الفحص للتأكد من حالة أنشطتك.</p><button type="button" className="btn secondary" onClick={retry}>إعادة الفحص</button></div></section>:null}
        {feed.complianceIssues?.length?<section className="merchant-compliance" aria-labelledby="merchant-compliance-title"><div><b id="merchant-compliance-title">فيه بيانات محتاجة تتظبط</b><p>راجع الأنشطة دي عشان تفضل ظاهرة بشكل صحيح في دليل السكان.</p></div><div className="merchant-compliance-list">{feed.complianceIssues.map(item=><article className="merchant-compliance-item" key={item.businessId}><div><b>{item.name}</b><small>{item.issues.includes('duplicate_name')?'الاسم متكرر؛ النشاط الأقدم بيحتفظ بالاسم، وده النشاط محتاج اسم مختلف. ':''}{item.issues.includes('name_too_long')?'اسم النشاط أطول من 40 حرف. ':''}{item.issues.includes('specialty_missing_or_inactive')?'التخصص محتاج تحديث عشان يظهر في الدليل المناسب. ':''}{item.issues.includes('category_inactive')?'القسم الحالي لم يعد متاحًا. ':''}{item.issues.includes('description_length_invalid')?'الوصف محتاج يتراجع؛ لازم يكون من 5 لـ500 حرف. ':''}{item.issues.includes('phone_invalid')?'رقم التواصل محتاج يتراجع. ':''}{item.issues.includes('area_invalid')?'حدد المنطقة الصحيحة. ':''}{item.issues.includes('directory_assignment_missing')?'نشاطك محتاج يتربط بالقسم الصحيح في الدليل.':''}</small></div><a href={`#edit/${encodeURIComponent(item.businessId)}`}>تعديل النشاط</a></article>)}</div></section>:null}
        <section className="merchant-stats" aria-label="ملخص أنشطتك">
          <article className="merchant-stat"><span className="merchant-stat-icon"><Icon name="shop" size={19}/></span><span className="merchant-stat-copy"><strong>{businesses.length.toLocaleString('ar-EG')}</strong><small>إجمالي الأنشطة</small></span></article>
          <article className="merchant-stat"><span className="merchant-stat-icon"><Icon name="check" size={19}/></span><span className="merchant-stat-copy"><strong>{approved.toLocaleString('ar-EG')}</strong><small>أنشطة منشورة</small></span></article>
          <article className="merchant-stat"><span className="merchant-stat-icon"><Icon name="clipboard-list" size={19}/></span><span className="merchant-stat-copy"><strong>{pending.toLocaleString('ar-EG')}</strong><small>قيد المراجعة</small></span></article>
          <article className="merchant-stat"><span className="merchant-stat-icon"><Icon name="flag" size={19}/></span><span className="merchant-stat-copy"><strong>{needsAttention.toLocaleString('ar-EG')}</strong><small>تحتاج متابعة</small></span></article>
        </section>
        <div className="merchant-section-heading"><div><h2>أنشطتك</h2><p>بيانات وحالات الأنشطة المسجلة على حسابك.</p></div></div>
        {businesses.length?<>
          <div className="merchant-business-filters" role="group" aria-label="تصفية الأنشطة حسب الحالة">{filters.map(filter=><button type="button" key={filter.id} className="merchant-filter-chip" aria-pressed={businessFilter===filter.id} onClick={()=>setBusinessFilter(filter.id)}>{filter.label}<span>{filter.count.toLocaleString('ar-EG')}</span></button>)}</div>
          {filteredBusinesses.length?<div className="owned-businesses">{filteredBusinesses.map((b,i)=><article className="owned-business" key={b.id}>
          <ApprovedBusinessPhoto businessId={b.id} index={i} className="owned-business-photo"/>
          <div className="owned-business-copy"><small>{b.area} · {b.category}</small><b>{b.name}</b><span className={`business-state state-${b.deletedAt?'deleted':b.status}`}>{b.deletedAt?'محذوف من دليل السكان':businessState[b.status]||'الحالة قيد التحقق'}{!b.deletedAt&&b.paused?' · متوقف مؤقتًا':''}</span>
          {duplicateRecords.has(b.id)?<small className="merchant-duplicate-guidance">{duplicateRecords.get(b.id).isPrimary?'النسخة الأساسية لهذا الاسم':'نسخة أخرى محفوظة من الاسم نفسه'} · {duplicateRecords.get(b.id).count} سجلات منفصلة</small>:null}</div>
          {duplicateRecords.has(b.id)&&!duplicateRecords.get(b.id).isPrimary?<a className="owned-business-action" href={`#manage/${encodeURIComponent(duplicateRecords.get(b.id).primary.id)}`}>إدارة النسخة الأساسية</a>:<a className="owned-business-action" href={`#manage/${encodeURIComponent(b.id)}`}>إدارة</a>}
          {b.status==='approved'&&!b.deletedAt?<a className="owned-business-quality" href={`#rating-feedback/${encodeURIComponent(b.id)}`}>التقييمات والجودة</a>:null}
          <button type="button" className="owned-business-delete" onClick={()=>{setDeleteTarget(b);setDeleteName('');setDeleteNotice('');}}>حذف النشاط نهائيًا</button>
          {b.status==='rejected'&&!b.deletedAt?<a className="owned-business-edit" href={`#edit/${encodeURIComponent(b.id)}`}>تعديل وإعادة التقديم</a>:null}
        </article>)}</div>:<section className="role-home-message merchant-filter-empty" role="status"><b>مفيش أنشطة بالحالة دي</b><p>جرّب حالة تانية أو اعرض كل أنشطتك.</p><button type="button" className="btn secondary" onClick={()=>setBusinessFilter('all')}>عرض كل الأنشطة</button></section>}
        </>:<section className="role-home-message"><b>لسه ما أضفتش نشاطًا</b><p>أضف محلًا أو خدمة أو مشروعًا منزليًا لبدء المراجعة.</p><a className="btn" href="#business/new">إضافة أول نشاط</a></section>}
      </>:null}
      {deleteTarget?<div className="merchant-hard-delete-backdrop" onKeyDown={event=>{if(event.key==='Escape'&&!deleteBusy){setDeleteTarget(null);setDeleteName('');setDeleteNotice('');}}}>
        <section className="merchant-hard-delete-dialog" role="dialog" aria-modal="true" aria-labelledby="merchant-hard-delete-title">
          <h2 id="merchant-hard-delete-title">حذف النشاط نهائيًا</h2>
          <p>الحذف نهائي ولا يمكن التراجع عنه. ستُحذف بيانات النشاط وصوره ومنتجاته وعروضه، مع الاحتفاظ فقط بالسجلات المالية أو التدقيقية التي يجب حفظها بعد إخفاء بيانات النشاط.</p>
          <label>اكتب اسم النشاط للتأكيد: <strong>{deleteTarget.name}</strong>
            <input autoFocus value={deleteName} onChange={event=>setDeleteName(event.target.value)} autoComplete="off" disabled={deleteBusy} />
          </label>
          <p className="merchant-hard-delete-warning" role="status" aria-live="polite">{deleteNotice}</p>
          <div className="merchant-hard-delete-actions">
            <button type="button" className="btn secondary" disabled={deleteBusy} onClick={()=>{setDeleteTarget(null);setDeleteName('');setDeleteNotice('');}}>إلغاء</button>
            <button type="button" className="btn danger" disabled={deleteBusy||deleteName.trim()!==deleteTarget.name} onClick={confirmPermanentDelete}>{deleteBusy?'جارٍ الحذف…':'تأكيد الحذف النهائي'}</button>
          </div>
        </section>
      </div>:null}
    </div>;
  };
}
