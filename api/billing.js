'use strict';
const {HttpError,requireEnv,send,fail,jsonBody,userFor,billingRow,active}=require('../server/common');
const {paypal,mode,validatePlan,persist,refresh}=require('../server/paypal');
module.exports=async(req,res)=>{try{
 if(req.method!=='POST')throw new HttpError(405,'POST required.');
 const u=await userFor(req),b=jsonBody(req);let row=await billingRow(u.id);
 if(b.action==='status'){
  if(row?.subscription_id)row=await refresh(row);
  return send(res,200,{pro:active(row),status:row?.status||'NONE',mode,paidUntil:row?.paid_until||null});
 }
 if(b.action==='cancel'){
   if(!row||row.mode!==mode||!row.subscription_id)throw new HttpError(404,'No subscription found.');
   row=await refresh(row);
   if(!['ACTIVE','SUSPENDED','APPROVED'].includes(row.status))throw new HttpError(409,'No active subscription to cancel.');
   await paypal('/v1/billing/subscriptions/'+encodeURIComponent(row.subscription_id)+'/cancel','POST',{reason:'Cancelled by the customer'});
   await persist({user_id:u.id,subscription_id:row.subscription_id,mode,approval_url:row.approval_url||null,revoked_at:row.revoked_at||null,status:'CANCELLED',paid_until:null,updated_at:new Date().toISOString()});
   return send(res,200,{status:'CANCELLED',pro:false});
 }
 if(b.action!=='create')throw new HttpError(400,'Invalid action.');
 if(row?.subscription_id&&row.mode===mode){row=await refresh(row);if(['ACTIVE','APPROVED','SUSPENDED'].includes(row.status))throw new HttpError(409,'An existing subscription is already associated with this account.');
  if(row.status==='APPROVAL_PENDING'&&row.approval_url)return send(res,200,{approvalUrl:row.approval_url,mode});}
 await validatePlan();requireEnv('SITE_URL');const site=new URL(process.env.SITE_URL);if(site.protocol!=='https:')throw new HttpError(503,'Production HTTPS required.');
 const sub=await paypal('/v1/billing/subscriptions','POST',{plan_id:process.env.PAYPAL_PLAN_ID,custom_id:u.id,application_context:{brand_name:'SkillStep',user_action:'SUBSCRIBE_NOW',shipping_preference:'NO_SHIPPING',return_url:new URL('/?paypal=return',site).href,cancel_url:new URL('/?paypal=cancel',site).href}},{'PayPal-Request-Id':'skillstep-'+u.id+'-'+Math.floor(Date.now()/1800000)});
 const link=sub.links?.find(x=>x.rel==='approve')?.href;const dest=link?new URL(link):null;if(!dest||dest.protocol!=='https:'||!['www.paypal.com','www.sandbox.paypal.com'].includes(dest.hostname)||!sub.id)throw new HttpError(502,'PayPal did not return a valid approval link.');
 await persist({user_id:u.id,subscription_id:sub.id,mode,status:sub.status||'APPROVAL_PENDING',approval_url:link,revoked_at:null,paid_until:null,updated_at:new Date().toISOString()});
 send(res,200,{approvalUrl:link,mode});
 }catch(e){fail(res,e)}};
