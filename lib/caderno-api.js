import {createClient} from '@supabase/supabase-js';
import {NextResponse} from 'next/server';
import {EditorialError} from './caderno-input.mjs';

const url=process.env.AB_CADERNO_URL?.trim();
const key=process.env.AB_CADERNO_PUBLISHABLE_KEY?.trim();
export const editorEmail=process.env.AB_CADERNO_EMAIL?.trim().toLowerCase();
export const configured=Boolean(url&&key&&editorEmail);
export const useOtp=process.env.AB_CADERNO_OTP==='1';
const prod=process.env.NODE_ENV==='production';
const prefix=prod?'__Host-ab-caderno-':'ab-caderno-';
const names=[prefix+'a',prefix+'r'];
const cookie={httpOnly:true,secure:prod,sameSite:'strict',path:'/'};
const headers={'Cache-Control':'private, no-store','X-Robots-Tag':'noindex, nofollow','Vary':'Cookie','X-Content-Type-Options':'nosniff'};

export function reply(body,status=200,session){
  const res=NextResponse.json(body,{status,headers});
  if(session!==undefined){
    for(const [i,name] of names.entries()){
      const value=(i?session?.refresh_token:session?.access_token)||'';
      res.cookies.set(name,value,{...cookie,maxAge:value?(i?604800:Math.min(86400,session.expires_in||3600)):0});
    }
  }
  return res;
}

export function failure(err,session){
  if(err instanceof EditorialError){
    return reply({error:err.message},err.status,[401,403].includes(err.status)?undefined:session);
  }
  return reply({error:'Não foi possível consultar o Caderno AB. Tente outra vez.'},503,session);
}

export function database(token){
  if(!configured)throw new EditorialError(503,'A conta de publicação ainda não está configurada.');
  return createClient(url,key,{
    global:{headers:token?{Authorization:'Bearer '+token}:{},
      fetch:(url,init)=>fetch(url,{...init,cache:'no-store',signal:AbortSignal.timeout(8500)})},
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}
  });
}

function expired(){throw new EditorialError(401,'Entre novamente para acessar o Caderno AB.')}
export function denied(){throw new EditorialError(403,'Não foi possível confirmar o acesso editorial.')}
export async function verify(user,token){
  if(!token||!user?.email_confirmed_at||!user.email||user.is_anonymous||
    user.email.toLowerCase()!==editorEmail)denied();
  const db=database(token);
  const {data,error}=await db.rpc('ab_caderno_allowed');
  if(error)throw Error('Acesso indisponível');
  if(data!==true)denied();
  return db;
}

export async function authorized(req){
  const access=req.cookies.get(names[0])?.value;
  const refresh=req.cookies.get(names[1])?.value;
  if(!access&&!refresh)expired();
  const auth=database().auth;
  let user,token=access,session;
  if(token){
    const {data,error}=await auth.getUser(token);
    if(error?.status>=500)throw Error('Auth indisponível');
    user=data?.user;
  }
  if(!user&&refresh){
    const {data,error}=await auth.refreshSession({refresh_token:refresh});
    if(error?.status>=500)throw Error('Auth indisponível');
    session=data?.session;
    token=session?.access_token;
    user=data?.user;
  }
  if(!token||!user)expired();
  return {db:await verify(user,token),user,session,token};
}

export async function logout(req){
  try{
    const {token}=await authorized(req);
    const res=await fetch(url+'/auth/v1/logout?scope=local',{method:'POST',headers:{apikey:key,Authorization:'Bearer '+token},cache:'no-store',signal:AbortSignal.timeout(6000)});
    if(!res.ok&&res.status!==401)throw Error('logout');
  }catch(error){
    if(![401,403].includes(error.status))return reply({error:'Os cookies locais foram removidos, mas não foi possível confirmar o encerramento remoto.'},503,null);
  }
  return reply({authenticated:false},200,null);
}
