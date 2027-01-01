export function createControlHome(shared) {
  const {useRoleHomeFeed,Icon,ContentSkeleton,controlLinks}=shared;
  return function ControlHome({active,ready}) {
    const {feed,retry}=useRoleHomeFeed('control',active,ready);
    if(!active)return null;
    const queueCards=controlLinks.map(([href,label,icon,keys])=>({href,label,icon,count:keys.reduce((sum,key)=>sum+Number(feed.queue?.[key]||0),0)})).filter(item=>item.count>0);
    const login=<section className="role-home-message"><b>{feed.state==='unauthorized'?'الحساب غير مخوّل للإدارة':'سجّل الدخول للمتابعة'}</b><p>{feed.state==='unauthorized'?'قدّم طلب صلاحية الإدارة من حسابك؛ يراجع المالك الطلب.':'استخدم حسابك للوصول إلى بياناتك المحفوظة.'}</p><a className="btn" href="#account">{feed.state==='unauthorized'?'طلب صلاحية الإدارة':'تسجيل الدخول'}</a></section>;
    const shortcutGroups=[
      {title:'إدارة الحسابات والأنشطة',items:[
        ['#admin-accounts/0','إدارة الحسابات','user'],
        ['#admin-businesses-control/0','التحكم في الأنشطة','briefcase'],
        ['#merchant-terms-admin','موافقات التجار','shield-check'],
        ['#taxonomy','التصنيفات والتخصصات','list'],
        ['#business-quality','فحص سلامة بيانات الأنشطة','shield-check'],
        ['#admin-sections','إدارة أقسام التطبيق','settings'],
        ['#important-places-admin','إدارة أماكن تهمك','map-pin'],
        ['#business-recommendations-admin','علاقات الأنشطة والترشيحات','list']
      ]},
      {title:'جودة المحتوى',items:[
        ['#content-reviews-admin','مراجعة المحتوى الموحدة','clipboard-check'],
        ['#ratings-admin','تقييمات الأنشطة','star'],
        ['#admin-news-create','إنشاء خبر إداري','plus'],
        ['#moderate/community_posts/pending/0/news','مراجعة أخبار المنطقة','clipboard-list'],
        ['#listing-photo-review/0/approved','صور المنتجات والعروض','image'],
        ['#catalog-archive','أرشيف المنتجات','package']
      ]},
      {title:'الإعلانات والتواصل',items:[
        ['#growth-admin','مركز الإعلانات','megaphone'],
        ['#broadcast-admin','إرسال الإشعارات','bell']
      ]},
      {title:'المتابعة والحساب',items:[
        ['#admin-control-audit/0','سجل قرارات التحكم','clipboard-list'],
        ['#account','الحساب والإعدادات','settings']
      ]}
    ];
    return <div className="role-home control-home">
      <section className="role-home-hero"><span className="role-home-kicker">مركز الإشراف</span><h1>لوحة المراجعة</h1><p>راقب المحتوى المنشور والبلاغات واعتماد الأنشطة الجديدة من مكان واحد.</p></section>
      {feed.state==='loading'?<div className="ux-queue-skeletons" role="status" aria-label="جاري تحميل البيانات">{[0,1,2].map(i=><ContentSkeleton key={i} kind="queue"/>)}</div>:null}
      {feed.state==='error'?<section className="role-home-message" role="status"><b>تعذر تحميل البيانات</b><p>تحقق من الاتصال وحاول مرة أخرى.</p><button className="btn secondary" type="button" onClick={retry}>إعادة المحاولة</button></section>:null}
      {feed.state==='signed-out'||feed.state==='unauthorized'?login:null}
      {feed.state==='ready'?<>
        <section className="control-live-total"><b>{new Intl.NumberFormat('ar-EG').format(feed.total||0)}</b><span>سجل يحتاج إلى مراجعة حسب قوائم الإدارة</span></section>
        <form className="control-global-search" onSubmit={event=>{event.preventDefault();const value=String(event.currentTarget.elements.q.value||'').trim();if(value.length>=2)location.hash='#admin-search/'+encodeURIComponent(value);}}>
          <label htmlFor="control-global-search-input">ابحث في كل الإدارة</label>
          <div><input id="control-global-search-input" name="q" type="search" maxLength="80" minLength="2" placeholder="اسم نشاط، منتج، عرض، حساب أو بلاغ…" autoComplete="off"/><button className="btn" type="submit">بحث</button></div>
        </form>
        <div className="role-home-section-title"><div><small>أعداد فعلية من قاعدة البيانات</small><h2>مراجعة وإشراف</h2></div><a href="#audit-log">سجل القرارات</a></div>
        {queueCards.length?<div className="control-queue-grid">{queueCards.map(({href,label,icon,count},i)=><a href={href} key={href} className={`control-queue tone-${i%6+1}`}><span className="control-queue-icon"><Icon name={icon} size={22}/></span><b>{label}</b><strong>{new Intl.NumberFormat('ar-EG').format(count)}</strong><small className="control-queue-state">بانتظار المراجعة</small><span className="control-queue-open">فتح القائمة</span></a>)}</div>:<section className="control-queue-empty" role="status" aria-label="لا توجد سجلات معلّقة"><b>مفيش حاجة محتاجة إجراء دلوقتي</b><p>كل قوائم المراجعة الحالية خالية. هتظهر هنا تلقائيًا أول ما يوصل محتوى جديد.</p></section>}
        <div className="control-shortcut-groups" aria-label="أدوات الإدارة">
          {shortcutGroups.map((group,index)=><section className="control-shortcut-group" key={group.title} aria-labelledby={`control-shortcut-group-${index}`}>
            <h2 id={`control-shortcut-group-${index}`}>{group.title}</h2>
            <div className="role-home-shortcuts control-shortcuts">{group.items.map(([href,label,icon],i)=><a href={href} key={href} className={`control-shortcut tone-${i%6+1}`}><span className="control-shortcut-icon"><Icon name={icon} size={20}/></span><span className="control-shortcut-label">{label}</span></a>)}</div>
          </section>)}
        </div>
      </>:null}
    </div>;
  };
}
