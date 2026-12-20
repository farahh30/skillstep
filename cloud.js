/* SkillStep: public client configuration. Never place secret/service-role keys here. */
(() => {
  const project = 'https://hfwijbsudwrowoksxxdy.supabase.co';
  const publishable = 'sb_publishable_TzO_9iYSZOFBdLyeg49SrA_dqUS5Nyr';
  const production = 'https://skillstep-pwa-vercel.vercel.app/';
  const db = window.supabase?.createClient(project, publishable, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType:'pkce' }
  });
  let user = null, ready = false, status = db ? 'loading' : 'unavailable', generation = 0, queue = Promise.resolve(), publicPaths = [];
  const fresh = () => ({
    lang:'ar',dark:false,name:'متعلم',xp:0,streakDates:[],courses:seed.slice(0,2).map(c=>({...c,progress:0,public:false})),done:{},role:'learner',plan:'Free',chat:[],reviews:{}
  });
  function privateState(raw) {
    const base=fresh(), v=raw && typeof raw==='object' ? raw : {};
    for (const k of ['lang','dark','name','xp','streakDates','courses','done','chat','reviews']) if (Object.hasOwn(v,k)) base[k]=v[k];
    base.lang=base.lang==='en'?'en':'ar';
    base.name=String(base.name||'متعلم').slice(0,70);
    base.xp=Math.max(0,Math.min(100000000,Number(base.xp)||0));
    base.courses=Array.isArray(base.courses)?base.courses.filter(x=>x&&typeof x.id==='string'&&/^[a-zA-Z0-9_-]{1,90}$/.test(x.id)&&Array.isArray(x.topics)).map(c=>({
      id:c.id,title:String(c.title||'Path').slice(0,140),subtitle:String(c.subtitle||'').slice(0,200),
      color:'#DDF4E8',ink:'#087C57',cover:'',days:Math.max(1,Math.min(180,Number(c.days)||1)),minutes:Math.max(5,Math.min(180,Number(c.minutes)||30)),
      progress:Math.max(0,Math.min(180,Number(c.progress)||0)),topics:c.topics.map(x=>String(x).slice(0,500)).filter(Boolean).slice(0,180),
      public:!!c.public,source:String(c.source||'').slice(0,1500),aiSummary:String(c.aiSummary||'').slice(0,4000),aiQuiz:Array.isArray(c.aiQuiz)?c.aiQuiz.slice(0,8).map(q=>({question:String(q?.question||'').slice(0,500),answer:String(q?.answer||'').slice(0,1200)})):[],
      sharedId:typeof c.sharedId==='string'&&/^[0-9a-f-]{36}$/i.test(c.sharedId)?c.sharedId:undefined
    })).filter(c=>c.topics.length):[];
    if(!Array.isArray(base.streakDates))base.streakDates=[];
    if(!base.done||typeof base.done!=='object')base.done={};
    if(!Array.isArray(base.chat))base.chat=[];
    if(!base.reviews||typeof base.reviews!=='object')base.reviews={};
    return base;
  }
  const errText = e => String(e?.message || e || 'Unknown error');
  function statusUI() {
    document.querySelectorAll('[data-cloud-status]').forEach(el=>{
      el.textContent = status==='saved'?T('تمت المزامنة','Synced'):status==='saving'?T('يحفظ…','Saving…'):status==='loading'?T('جارٍ الاتصال…','Connecting…'):status==='error'?T('تعذر الحفظ — أعد المحاولة','Sync error — retry'):status==='unavailable'?T('غير متصل','Offline'):T('ضيف','Guest');
      el.dataset.state=status;
    });
  }
  const refresh = () => {render();statusUI();};
  function showError(e){status='error';statusUI();toast('تعذر الاتصال أو الحفظ. تحقق من الإعدادات.','Connection or save failed. Check configuration.');console.warn('SkillStep sync:',errText(e))}
  async function loadPublic() {
    if (!db || !user) {publicPaths=[];return}
    const {data,error}=await db.from('skillstep_shared_paths').select('id,owner_id,title,description,path_data').eq('is_public',true).limit(100);
    if(error){console.warn('Public paths unavailable:',error.message);return}
    publicPaths=(data||[]).filter(r=>r&&/^[0-9a-f-]{36}$/i.test(r.id)).map(r=>{
      const d=r.path_data||{};const topics=Array.isArray(d.topics)?d.topics.map(t=>String(t).slice(0,500)).filter(Boolean).slice(0,180):[];
      return {id:'shared_'+r.id,title:String(r.title||'Path').slice(0,140),subtitle:String(r.description||'').slice(0,200),days:Math.max(1,Math.min(180,Number(d.days)||1)),minutes:Math.max(5,Math.min(180,Number(d.minutes)||30)),topics:topics.length?topics:[T('مراجعة المحتوى','Review content')],color:'#DDF4E8',ink:'#087C57',cover:'',progress:0,public:true,source:T('مسار من المكتبة','Library path'),sharedId:r.id}
    });
  }
  async function onSession(session){
    const next=session?.user||null;
    if(next?.id===user?.id && user && ready)return;
    if(!next && !user && status==='guest')return;
    const token=++generation;
    ready=false;
    user=next;
    publicPaths=[];
    if(!next){
      try{state={...fresh(),...JSON.parse(localStorage.getItem('skillstep-v2')||'null')}}catch{state=fresh()}
      status='guest';page='home';selected=state.courses[0]?.id||'vibe';refresh();return;
    }
    state=fresh();state.name=String(user.user_metadata?.display_name||user.user_metadata?.full_name||user.email?.split('@')[0]||'متعلم').slice(0,70);
    status='loading';page='home';selected=state.courses[0]?.id||'vibe';refresh();
    try{
      const {data,error}=await db.from('skillstep_user_state').select('learning_data').eq('user_id',next.id).maybeSingle();
      if(token!==generation)return;
      if(error)throw error;
      if(data?.learning_data)state=privateState(data.learning_data);
      ready=true;status='saved';selected=state.courses[0]?.id||'vibe';
      await loadPublic();
      if(token===generation){refresh();if(!data)saveState(state);}
    }catch(e){if(token===generation){showError(e);refresh()}}
  }
  function saveState(snapshot) {
    if (!db || !user) return;
    if (!ready) {showError('Not ready');return;}
    const id=user.id,g=generation, payload=privateState(JSON.parse(JSON.stringify(snapshot)));
    status='saving';statusUI();
    queue=queue.catch(()=>{}).then(async ()=>{
      if(g!==generation || user?.id!==id)return;
      const {error}=await db.from('skillstep_user_state').upsert({user_id:id,learning_data:payload,updated_at:new Date().toISOString()},{onConflict:'user_id'});
      if(error)throw error;
      const {error:profileError}=await db.from('skillstep_profiles').upsert({user_id:id,display_name:payload.name,language:payload.lang},{onConflict:'user_id'});
      if(profileError)throw profileError;
      if(g===generation){status='saved';statusUI();}
    }).catch(e=>{if(g===generation)showError(e)});
  }
  async function publish(c) {
    if(!db||!user||!ready) return false;
    // Publish learning topics/title only, never source file names, URLs or personal progress.
    const id=c.sharedId||crypto.randomUUID();
    const {error}=await db.from('skillstep_shared_paths').upsert({id,owner_id:user.id,title:String(c.title).slice(0,140),description:String(c.subtitle||'').slice(0,200),is_public:true,path_data:{days:c.days,minutes:c.minutes,topics:c.topics.map(x=>String(x).slice(0,500)).slice(0,180)}},{onConflict:'id'});
    if(error){showError(error);return false}
    c.sharedId=id;await loadPublic();return true;
  }
  async function unpublish(c) {
    if(!db||!user||!c.sharedId)return true;
    const {error}=await db.from('skillstep_shared_paths').update({is_public:false}).eq('id',c.sharedId).eq('owner_id',user.id);
    if(error){showError(error);return false}
    await loadPublic();return true;
  }
  function modalAuth(mode='signin'){
    if(!db){toast('الاتصال غير متاح الآن.','Connection unavailable.');return}
    if(mode==='google'){google();return}
    document.querySelector('#modal').innerHTML=`<div class="modal" onclick="if(event.target===this)closeModal()"><div class="card auth-modal"><div class="row between"><h2>${T(mode==='signup'?'إنشاء حساب':'تسجيل الدخول',mode==='signup'?'Create account':'Sign in')}</h2><button onclick="closeModal()" aria-label="Close">${icon('close')}</button></div><p class="muted">${T('احفظ خطواتك التعليمية في حساب مستقل على جميع أجهزتك.','Keep your learning progress in your own account across devices.')}</p>
    <form class="form" onsubmit="event.preventDefault();SkillStepCloud.authSubmit(this,'${mode}')">${mode==='signup'?`<div class="field"><label>${T('الاسم','Name')}</label><input name="displayName" autocomplete="name" required maxlength="70"></div>`:''}<div class="field"><label>${T('البريد الإلكتروني','Email')}</label><input type="email" name="email" required autocomplete="email" dir="ltr"></div><div class="field"><label>${T('كلمة المرور','Password')}</label><input type="password" name="password" minlength="6" required autocomplete="${mode==='signup'?'new-password':'current-password'}" dir="ltr"></div><div id="authError" class="muted" role="status"></div><button type="submit" class="primary">${T(mode==='signup'?'إنشاء حساب':'دخول',mode==='signup'?'Create account':'Sign in')}</button></form>
    <button class="outline" onclick="SkillStepCloud.open('${mode==='signup'?'signin':'signup'}')">${T(mode==='signup'?'لديّ حساب بالفعل':'ليس لديك حساب؟ سجّل',mode==='signup'?'Already have an account?':'Create an account')}</button><button class="outline" onclick="SkillStepCloud.open('google')">Google</button></div></div>`;
  }
  async function authSubmit(form,mode){
    const b=form.querySelector('button[type=submit]'), msg=form.querySelector('#authError');b.disabled=true;msg.textContent=T('انتظر…','Please wait…');
    const creds={email:form.email.value.trim(),password:form.password.value};
    try{
      const result=mode==='signup'?await db.auth.signUp({...creds,options:{data:{display_name:form.displayName.value.trim()},emailRedirectTo:production}}):await db.auth.signInWithPassword(creds);
      if(result.error)throw result.error;
      if(mode==='signup'&&!result.data.session){msg.textContent=T('تحقق من بريدك الإلكتروني لتأكيد الحساب قبل تسجيل الدخول.','Check your inbox to confirm your account before signing in.');return}
      closeModal();
    }catch(e){msg.textContent=T('تعذر تسجيل الدخول أو إنشاء الحساب: ','Authentication failed: ')+errText(e)}
    finally{b.disabled=false;}
  }
  async function google(){
    const {error}=await db.auth.signInWithOAuth({provider:'google',options:{redirectTo:production}});
    if(error)toast('تعذر تسجيل Google: تأكدي من تفعيل مزود Google في Supabase.','Google sign-in unavailable: enable the Google provider in Supabase.');
  }
  async function signOut(){
    if(!db)return;
    await queue.catch(()=>{});
    const {error}=await db.auth.signOut({scope:'local'});
    if(error)showError(error);else closeModal();
  }
  window.SkillStepCloud={ get user(){return user},get ready(){return ready},get status(){return status},get publicPaths(){return publicPaths},save:saveState,publish,unpublish,open:modalAuth,authSubmit,signOut,loadPublic,retry:async()=>{if(!db)return;const {data}=await db.auth.getSession();if(ready&&user)saveState(state);else await onSession(data.session)},statusUI,accessToken:async()=>{if(!db||!user)return null;const {data}=await db.auth.getSession();return data.session?.user?.id===user.id?data.session.access_token:null} };
  if(db){
    db.auth.onAuthStateChange((event,session)=>{setTimeout(()=>onSession(session),0)});
    db.auth.getSession().then(({data,error})=>{if(error)showError(error);else onSession(data.session)}).catch(showError);
  }else{status='unavailable';statusUI()}
})();
