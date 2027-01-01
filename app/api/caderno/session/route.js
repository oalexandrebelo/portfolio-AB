import {authorized,configured,database,denied,editorEmail,failure,logout,reply,useOtp,verify} from '@/lib/caderno-api';
import {bodyJSON,EditorialError} from '@/lib/caderno-input.mjs';
export const dynamic='force-dynamic';
const base={configured,login:'password',otp:useOtp};
export async function GET(req){
  if(!configured)return reply({...base,authenticated:false});
  try{
    const {user,session}=await authorized(req);
    return reply({...base,authenticated:true,email:user.email},200,session);
  }catch(err){
    if([401,403].includes(err.status))return reply({...base,authenticated:false},200,null);
    return failure(err);
  }
}
export async function POST(req){
  try{
    const {action,email,password,token}=await bodyJSON(req,8192);
    if(action==='logout')return await logout(req);
    const auth=database().auth;
    if(typeof email!=='string'||email.trim().toLowerCase()!==editorEmail)denied();
    let result;
    if(action==='login'&&typeof password==='string'&&password.length>0&&password.length<=1024){
      result=await auth.signInWithPassword({email:editorEmail,password});
    }else if(useOtp&&action==='otp'){
      result=await auth.signInWithOtp({email:editorEmail,options:{shouldCreateUser:false}});
      if(!result.error)return reply({sent:true});
    }else if(useOtp&&action==='verify'&&typeof token==='string'&&/^\d{6,10}$/.test(token)){
      result=await auth.verifyOtp({email:editorEmail,token,type:'email'});
    }else denied();
    if(result.error?.status===429)throw new EditorialError(429,'Aguarde alguns minutos antes de tentar outra vez.');
    if(result.error?.status>=500)throw Error('Auth indisponível');
    const {user,session}=result.data||{};
    if(result.error||!session||!user)denied();
    await verify(user,session.access_token);
    return reply({...base,authenticated:true,email:user.email},200,session);
  }catch(error){return failure(error)}
}
