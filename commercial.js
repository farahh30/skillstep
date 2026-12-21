/* SkillStep AI and billing interface. Authentication tokens go only to same-origin API endpoints. */
(()=>{
 let busy=false,billing=null,billingUser=null;
 async function call(route,body){
   const token=await window.SkillStepCloud?.accessToken?.();
   if(!token){loginModal('email');throw new Error(T('سجّل الدخول أولاً.','Sign in first.'));}
   const res=await fetch('/api/'+route,{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify(body),cache:'no-store'});
   let j;try{j=await res.json()}catch{throw new Error(T('الخدمة غير متاحة. تأكد من نشر ملفات API.','API unavailable. Ensure functions are deployed.'));}
   if(!res.ok)throw new Error(String(j.error||'Request failed.'));
   return j;
 }
 function notifyError(e){toast(String(e.message||e).slice(0,240),String(e.message||e).slice(0,240))}
 const manualCreate=createPath, oldCreate=create, oldTutor=tutor, oldReview=review, oldPath=path, demoSend=sendChat;
 function pdfData(f){return new Promise((resolve,reject)=>{let r=new FileReader();r.onload=()=>{let data=String(r.result);const mime=/\.pdf$/i.test(f.name)?'application/pdf':/\.docx$/i.test(f.name)?'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'application/vnd.openxmlformats-officedocument.presentationml.presentation';resolve(data.replace(/^data:[^;]*;base64,/, 'data:'+mime+';base64,'))};r.onerror=reject;r.readAsDataURL(f)})}
 create=function(){
   let ui=oldCreate();
   ui=ui.replace('<div class="note">'+T('نسخة تجريبية: تقسيم الخطة يعتمد على وقت الدراسة والملاحظات والملفات النصية. لا يتم تحليل PDF أو الفيديو أو الروابط بالذكاء الاصطناعي فعلياً، ولا رفع الملفات إلى خادم.','Prototype: plans use study time, notes and text files. PDFs, videos and links are not analyzed by live AI; files are not uploaded to a server.')+'</div>',`<div class="field"><label>${T('طريقة إنشاء الخطة','Plan generation')}</label><select name="aiMode"><option value="ai">${T('ذكاء اصطناعي — StepBot','AI-powered — StepBot')}</option><option value="manual">${T('تقسيم يدوي مجاني','Manual free plan')}</option></select></div><div class="note">${T('يدعم StepBot محتوى النصوص وملف PDF أو DOCX أو PPTX واحد حتى 2 MB. للفيديو وروابط YouTube والمواقع، الصقي النص أو التفريغ هنا؛ لا تتم قراءة الروابط والفيديو الخام. عند استخدام AI يُرسل المحتوى إلى مزود الذكاء الاصطناعي المفعّل (Claude أو OpenAI) لمعالجته. لا تحمّلي ملفات حساسة.','StepBot supports text and one PDF, DOCX or PPTX up to 2 MB. For video, YouTube and sites, paste the transcript or text; raw video and URLs are not read. AI sends the selected material to the configured AI provider (Claude or OpenAI) for processing. Do not upload sensitive files.')}</div><label class="row aiConsent"><input type="checkbox" name="aiConsent"> ${T('أسمح بإرسال المواد المحددة إلى مزود الذكاء الاصطناعي المفعّل (Claude أو OpenAI) عند اختيار إنشاء الخطة بالذكاء الاصطناعي.','I agree to send selected material to the configured AI provider (Claude or OpenAI) when generating an AI plan.')}</label><p id="aiStatus" class="muted" aria-live="polite"></p>`);
   return ui;
 };
 createPath=async function(e){
   e.preventDefault();
   let form=e.target, data=new FormData(form);
   if(data.get('aiMode')!=='ai')return manualCreate(e);
   if(busy)return;
   if(!data.get('aiConsent')){toast('حددي الموافقة على تحليل المحتوى أولاً','Please consent to AI processing first');return}
   const idUser=window.SkillStepCloud?.user?.id;
   if(!idUser){loginModal('email');return}
   const btn=form.querySelector('button[type=submit]'), status=document.querySelector('#aiStatus');
   busy=true;btn.disabled=true;status.textContent=T('جارٍ تحليل المحتوى وإعداد الخطة…','Analyzing your material…');
   try{
     const title=String(data.get('title')).trim(),minutes=Number(data.get('minutes')),days=data.get('mode')==='manual'?Number(data.get('days')):Math.min(180,Math.ceil(Number(data.get('hours'))*60/minutes));
     let notes=String(data.get('topics')||'').trim();const doc=files.filter(f=>/\.(pdf|docx|pptx)$/i.test(f.name));if(doc.length>1)throw new Error(T('اختاري ملف مستند واحد فقط.','Choose only one document.'));
     for(let f of files.filter(f=>/\.(txt|md)$/i.test(f.name))){if(f.size>1000000)throw new Error(T('الملف النصي كبير جداً.','Text file is too large.'));notes+='\n'+(await f.text())}
     if((files.some(f=>!/\.(pdf|docx|pptx|txt|md)$/i.test(f.name))||String(data.get('links')||'').trim())&&!notes.trim())throw new Error(T('أضيفي تفريغ الفيديو أو نص الموقع أولاً.','Paste the video transcript or website text first.'));
     if(doc[0]?.size>2000000)throw new Error(T('الحد الأقصى للملف 2 MB.','File limit is 2 MB.'));
     let payload={mode:'plan',title,lang:state.lang,notes:notes.slice(0,24000),days,minutes};
     if(doc[0])payload.file={name:doc[0].name,data:await pdfData(doc[0])};
     const plan=await call('ai',payload);
     if(window.SkillStepCloud.user?.id!==idUser)return;
     const original=plan.topics,topics=Array.from({length:days},(_,i)=>{const j=Math.floor(i*original.length/days),k=Math.max(j+1,Math.floor((i+1)*original.length/days));return (i&&j===Math.floor((i-1)*original.length/days)?T('مراجعة وتطبيق: ','Practice & review: '):'')+original.slice(j,k).join(' · ')});
     const id='p'+Date.now(),c={id,title,subtitle:T('خطة تعلم بالذكاء الاصطناعي','AI learning plan'),cover:title.slice(0,2),color:'#DDF4E8',ink:'#087C57',days,minutes,progress:0,public:data.get('privacy')==='public',topics,source:T('محتوى محلل بالذكاء الاصطناعي','AI-analyzed content'),aiSummary:plan.summary,aiQuiz:plan.quiz};
     if(c.public){if(!confirm(T('نشر عنوان المسار وموضوعاته للمستخدمين المسجلين؟','Publish the path title and topics to signed-in users?')))c.public=false;else c.public=await window.SkillStepCloud.publish(c)}
     state.courses.push(c);files=[];selected=id;save();toast('تم إنشاء الخطة الذكية','AI plan created');navTo('path');
   }catch(err){status.textContent=String(err.message||err);notifyError(err)}
   finally{busy=false;btn.disabled=false;}
 };
 tutor=function(){return oldTutor().replace(T('مساعد تجريبي بخيارات جاهزة','Demo assistant with preset guidance'),T('مساعد StepBot الذكي','StepBot AI assistant')).replace(T('مرحباً! أنا StepBot. يمكنني مساعدتك في تنظيم وقت الدراسة أو اقتراح أسئلة للمراجعة في هذه النسخة التجريبية.','Hi! I’m StepBot. In this demo I can help you plan your study time or suggest review prompts.'),T('مرحباً! اسألني أي سؤال عام أو تعليمي، أو اطلب تبسيط مفهوم. يتطلب الذكاء الاصطناعي تسجيل الدخول. تُرسل رسائلك الأخيرة والسياق التعليمي إلى مزود الذكاء الاصطناعي المفعّل (Claude أو OpenAI) عند الإرسال.','Hi! Ask a general or study question, or get a concept explained. AI requires sign-in. Your recent messages and lesson context are sent to the configured AI provider (Claude or OpenAI) when you submit.'))};
 sendChat=async function(type,q){
   if(!window.SkillStepCloud?.user){loginModal('email');return}
   if(busy)return;busy=true;const idUser=window.SkillStepCloud.user.id,c=active(),question=type==='plan'?T('كيف أنظم وقتي؟','How can I plan my time?'):type==='review'?T('اقترح أسئلة للمراجعة','Suggest review questions'):String(q||'').trim();
   if(!question){busy=false;return}
   const history=state.chat.slice(-6).map(m=>({role:m.mine?'user':'assistant',content:String(m.text||'').slice(0,2000)}));
   state.chat.push({mine:true,text:question});render();save();toast('جاري تجهيز الإجابة…','Preparing response…');
   try{
    const result=await call('ai',{mode:'tutor',lang:state.lang,question,history,context:[c?.title,c?.aiSummary,...(c?.topics||[]).slice(0,30)].filter(Boolean).join('\n')});
    if(window.SkillStepCloud.user?.id===idUser){state.chat.push({mine:false,text:result.answer});save();render();$('.chatlog')?.scrollTo(0,999999)}
   }catch(err){if(window.SkillStepCloud.user?.id===idUser)notifyError(err)}finally{busy=false}
 };
 path=function(){const c=active();return oldPath()+(c?.aiSummary?`<div class="card" style="margin-top:18px"><h2>${T('ملخص AI','AI summary')}</h2><p style="white-space:pre-wrap;margin-top:12px">${esc(c.aiSummary)}</p></div>`:'')};
 review=function(){const c=active();return oldReview()+(c?.aiQuiz?.length?`<div class="card" style="margin-top:18px"><h2>${T('أسئلة المراجعة المولّدة بالذكاء الاصطناعي','AI-generated revision questions')}</h2>${c.aiQuiz.map(q=>`<details style="padding:15px 0;border-block-end:1px solid #ddd"><summary style="cursor:pointer;font-weight:600">${esc(q.question)}</summary><p style="margin-top:10px">${esc(q.answer)}</p></details>`).join('')}</div>`:'')};
 function currentBilling(){let u=window.SkillStepCloud?.user?.id;if(u!==billingUser){billing=null;billingUser=u}return billing}
 async function refreshBilling(){try{const requestedUser=window.SkillStepCloud?.user?.id;let result=await call('billing',{action:'status'});if(window.SkillStepCloud?.user?.id===requestedUser){billingUser=requestedUser;billing=result;render();}}catch(e){notifyError(e)}}
 async function startBilling(){if(busy)return;if(!window.SkillStepCloud?.user){loginModal('email');return}if(!confirm(T('الاشتراك 10 دولارات أمريكية شهرياً ومتجدد تلقائياً. ستنتقل إلى PayPal للموافقة.','Subscription is USD 10 monthly, auto-renewing. Continue to PayPal for approval?')))return;busy=true;try{let result=await call('billing',{action:'create'});let u=new URL(result.approvalUrl);if(u.protocol!=='https:'||!['www.paypal.com','www.sandbox.paypal.com'].includes(u.hostname))throw new Error('Invalid PayPal redirect.');location.assign(u.href)}catch(e){notifyError(e)}finally{busy=false}}
 async function cancelBilling(){if(busy)return;if(!confirm(T('سيُلغى التجديد ويفقد حسابك مزايا Pro فوراً. تابع؟','Cancel renewal and immediately remove Pro access? Continue?')))return;busy=true;try{await call('billing',{action:'cancel'});await refreshBilling();toast('تم إلغاء الاشتراك','Subscription cancelled')}catch(e){notifyError(e)}finally{busy=false}}
 pricing=function(){
   let info=currentBilling(),pro=info?.pro===true,subscribed=info&&['ACTIVE','APPROVED','SUSPENDED'].includes(info.status);
   return heading('اشتراكات SkillStep','SkillStep plans','تعلم بذكاء بخطة تناسبك','Choose your learning experience')+`<div class="cards"><div class="card courseCard"><h2>Free</h2><h1>$0</h1><p>${T('مسارات ومهام يومية و3 طلبات AI يومياً للحساب المسجل.','Learning paths, tasks and 3 AI requests/day for registered users.')}</p><span class="badge">${!pro?T('باقة مجانية','Free plan'):T('الخطة الأساسية','Basic plan')}</span></div><div class="card courseCard" style="border:2px solid #047857"><span class="pill">${icon('tutor',16)} Pro</span><h1>$10 <span class="muted">/ ${T('شهر','month')}</span></h1><p>${T('25 طلب AI يومياً مع مسارات ومراجعات. الاشتراك متجدد تلقائياً عبر PayPal.','25 AI requests/day plus learning paths and reviews. Automatically renews through PayPal.')}</p>${pro?'<span class="badge">'+T('اشتراك مدفوع نشط','Active paid subscription')+'</span>':subscribed?'<p class="note">'+T('اشتراك موجود، جارٍ انتظار أو فحص الدفع.','Subscription exists; payment is pending or under verification.')+'</p>':button('اشترك عبر PayPal','Subscribe with PayPal','SkillStepCommercial.startBilling()')}</div></div><div class="card" style="margin-top:18px"><p>${info?T('حالة الاشتراك: ','Subscription status: ')+esc(info.status)+(info.mode==='sandbox'?' — Sandbox':''):T('تحقق من حالة اشتراكك بعد الدفع.','Verify your subscription after payment.')}</p><div class="row" style="margin-top:12px">${button('تحقق من الدفع','Verify payment','SkillStepCommercial.refreshBilling()','secondary')}${subscribed?button('إلغاء الاشتراك','Cancel subscription','SkillStepCommercial.cancelBilling()','outline'):''}</div><p class="muted">${T('لا يتم تفعيل Pro قبل تأكيد الدفع من الخادم. وضع Sandbox لا يفعّل Pro الحقيقي.','Pro activates only after server-verified payment. Sandbox does not unlock live Pro.')}</p></div>`
 };
 window.SkillStepCommercial={startBilling,refreshBilling,cancelBilling};
 const query=new URLSearchParams(location.search);if(query.get('paypal')==='return'){page='pricing';render();toast('بعد الموافقة اضغطي تحقق من الدفع.','After approval, click Verify payment.')}else if(query.get('paypal')==='cancel'){toast('لم يتم إكمال الدفع.','Payment approval was not completed.')}
 render();
})();
