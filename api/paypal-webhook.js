'use strict';
const {HttpError,requireEnv,send,fail,jsonBody,db}=require('../server/common');
const {paypal,validId,refresh,persist,mode}=require('../server/paypal');
module.exports=async(req,res)=>{try{
 if(req.method!=='POST')throw new HttpError(405,'POST required.');
 requireEnv('PAYPAL_WEBHOOK_ID');
 const event=jsonBody(req), h=req.headers;
 const validation={auth_algo:h['paypal-auth-algo'],cert_url:h['paypal-cert-url'],transmission_id:h['paypal-transmission-id'],transmission_sig:h['paypal-transmission-sig'],transmission_time:h['paypal-transmission-time'],webhook_id:process.env.PAYPAL_WEBHOOK_ID,webhook_event:event};
 if(Object.values(validation).some(v=>!v)||!event.id)throw new HttpError(400,'Invalid webhook headers.');
 const v=await paypal('/v1/notifications/verify-webhook-signature','POST',validation);
 if(v.verification_status!=='SUCCESS')throw new HttpError(401,'Invalid webhook signature.');
 const resource=event.resource||{};
 const id=String(event.event_type||'').startsWith('BILLING.SUBSCRIPTION.')?resource.id:resource.billing_agreement_id;
 if(validId(id)){
   const rows=await db('skillstep_billing?subscription_id=eq.'+encodeURIComponent(id)+'&mode=eq.'+mode+'&select=*');
   if(rows?.[0]){let row=rows[0];if(['PAYMENT.SALE.REFUNDED','PAYMENT.SALE.REVERSED'].includes(event.event_type)){let ts=Date.parse(event.create_time||'');row={...row,revoked_at:Number.isFinite(ts)?new Date(Math.max(ts,Date.parse(row.revoked_at||'')||0)).toISOString():new Date().toISOString(),paid_until:null,updated_at:new Date().toISOString()};await persist(row);}await refresh(row);}
 }
 send(res,200,{received:true});
 }catch(e){fail(res,e)}};
