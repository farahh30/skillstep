'use strict';
const {HttpError,requireEnv,request,db,billingRow,active}=require('./common');
const mode=process.env.PAYPAL_ENV==='live'?'live':'sandbox';
const endpoint=mode==='live'?'https://api-m.paypal.com':'https://api-m.sandbox.paypal.com';
let token,until=0;
async function auth(){
 requireEnv('PAYPAL_CLIENT_ID','PAYPAL_CLIENT_SECRET','PAYPAL_PLAN_ID');
 if(token&&until>Date.now())return token;
 const cred=Buffer.from(process.env.PAYPAL_CLIENT_ID+':'+process.env.PAYPAL_CLIENT_SECRET).toString('base64');
 const x=await request(endpoint+'/v1/oauth2/token',{method:'POST',headers:{Authorization:'Basic '+cred,'Content-Type':'application/x-www-form-urlencoded'},body:'grant_type=client_credentials'},'PayPal authentication failed.');
 token=x.access_token;until=Date.now()+Math.max(0,Number(x.expires_in)-60)*1000;return token;
}
async function paypal(path,method='GET',body,headers={}){let t=await auth();return request(endpoint+path,{method,headers:{Authorization:'Bearer '+t,'Content-Type':'application/json',...headers},...(body!==undefined?{body:JSON.stringify(body)}:{})},'PayPal request failed. Confirm your merchant setup.')}
async function validatePlan(){
 let p=await paypal('/v1/billing/plans/'+encodeURIComponent(process.env.PAYPAL_PLAN_ID));
 let c=p.billing_cycles||[];let r=c.filter(x=>x.tenure_type==='REGULAR');
 if(p.status!=='ACTIVE'||c.length!==1||r.length!==1||r[0].frequency?.interval_unit!=='MONTH'||Number(r[0].frequency?.interval_count)!==1||r[0].pricing_scheme?.fixed_price?.currency_code!=='USD'||Number(r[0].pricing_scheme?.fixed_price?.value)!==10||Number(r[0].total_cycles)!==0||Number(p.payment_preferences?.setup_fee?.value||0)!==0||Number(p.taxes?.percentage||0)!==0)
 throw new HttpError(503,'PayPal plan must be active, USD 10 every month, unlimited cycles, no setup fee, trial or taxes.');
}
async function persist(row){await db('skillstep_billing',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(row)})}
function validId(s){return typeof s==='string'&&/^I-[A-Za-z0-9]{6,30}$/.test(s)}
async function refresh(row){
 if(!row||!validId(row.subscription_id)||row.mode!==mode)return null;
 const sub=await paypal('/v1/billing/subscriptions/'+encodeURIComponent(row.subscription_id));
 if(sub.plan_id!==process.env.PAYPAL_PLAN_ID||sub.custom_id!==row.user_id||sub.id!==row.subscription_id||sub.plan_overridden)throw new HttpError(409,'Subscription details do not match this account.');
 const amount=sub.billing_info?.last_payment?.amount, paidAt=Date.parse(sub.billing_info?.last_payment?.time||''), next=Date.parse(sub.billing_info?.next_billing_time||'');
 const recent=Number.isFinite(paidAt)&&paidAt<=Date.now()+300000&&paidAt>=Date.now()-35*86400000;
 const nextValid=Number.isFinite(next)&&next>paidAt&&next<=paidAt+35*86400000;
 const paid=(!row.revoked_at||paidAt>Date.parse(row.revoked_at))&&sub.status==='ACTIVE'&&amount?.currency_code==='USD'&&Number(amount?.value)===10&&recent&&nextValid;
 const updated={user_id:row.user_id,subscription_id:row.subscription_id,mode,approval_url:row.approval_url||null,revoked_at:row.revoked_at||null,status:sub.status,paid_until:paid?new Date(next).toISOString():null,updated_at:new Date().toISOString()};
 await persist(updated);return {...row,...updated};
}
module.exports={paypal,mode,validatePlan,persist,refresh,validId};
