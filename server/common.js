'use strict';
const URL_DB=process.env.SUPABASE_URL;
const PUB=process.env.SUPABASE_PUBLISHABLE_KEY;
const SERVICE=process.env.SUPABASE_SERVICE_ROLE_KEY;
class HttpError extends Error {constructor(status,message){super(message);this.status=status}}
function requireEnv(...keys){if(keys.some(k=>!process.env[k]))throw new HttpError(503,'Service setup is incomplete.')}
function send(res,status,body){res.setHeader('Cache-Control','no-store');res.status(status).json(body)}
function fail(res,e){console.error('SkillStep API:',e.status||500,e.status?e.message:'Unexpected server error');send(res,e.status||500,{error:e.status?e.message:'An unexpected server error occurred.'})}
function jsonBody(req){let b=req.body;if(typeof b==='string'){try{b=JSON.parse(b)}catch{throw new HttpError(400,'Invalid JSON.')}}return b&&typeof b==='object'&&!Array.isArray(b)?b:{}}
async function request(url,opts={},error='Upstream service unavailable.'){
 let r;try{r=await fetch(url,{...opts,signal:AbortSignal.timeout(55000)})}catch{throw new HttpError(502,error)}
 const text=await r.text();let data=null;try{data=text?JSON.parse(text):null}catch{}
 if(!r.ok){console.error('Upstream status',r.status,new URL(url).hostname);throw new HttpError(502,error)}
 return data;
}
async function userFor(req){
 requireEnv('SUPABASE_URL','SUPABASE_PUBLISHABLE_KEY');
 const token=String(req.headers.authorization||'').match(/^Bearer ([A-Za-z0-9._-]+)$/i)?.[1];if(!token)throw new HttpError(401,'Sign in first.');
 let r;try{r=await fetch(URL_DB+'/auth/v1/user',{headers:{apikey:PUB,Authorization:'Bearer '+token},signal:AbortSignal.timeout(10000)})}catch{throw new HttpError(503,'Auth service unavailable.')}
 if(!r.ok)throw new HttpError(401,'Session expired. Sign in again.');const u=await r.json();if(!u.id||!/^[0-9a-f-]{36}$/i.test(u.id))throw new HttpError(401,'Invalid session.');return u;
}
async function db(path,opts={}){requireEnv('SUPABASE_URL','SUPABASE_SERVICE_ROLE_KEY');return request(URL_DB+'/rest/v1/'+path,{...opts,headers:{apikey:SERVICE,Authorization:'Bearer '+SERVICE,'Content-Type':'application/json',...(opts.headers||{})}},'Database setup or access failed.')}
async function billingRow(id){let rows=await db('skillstep_billing?user_id=eq.'+encodeURIComponent(id)+'&select=*');return rows?.[0]||null}
function active(row){return !!(row&&row.status==='ACTIVE'&&row.mode==='live'&&row.paid_until&&Date.parse(row.paid_until)>Date.now())}
async function claimAi(id){const row=await billingRow(id);let limit=active(row)?25:3;const result=await db('rpc/skillstep_claim_ai',{method:'POST',body:JSON.stringify({p_user:id,p_limit:limit})});if(result!==true)throw new HttpError(429,'Daily AI request limit reached.');return limit}
module.exports={HttpError,requireEnv,send,fail,jsonBody,request,userFor,db,billingRow,active,claimAi};
