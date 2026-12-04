import { PublicHeader,PublicFooter } from '@/components/public-header';
import { LoginForm } from './login-form';

function safeNext(raw?:string) {
  return raw?.startsWith('/')&&!raw.startsWith('//')&&!raw.includes('\\')?raw:'/play';
}

export default async function Login({searchParams}:{searchParams:Promise<{next?:string;error?:string}>}) {
  const q=await searchParams;
  return <><PublicHeader/><main className="container"><div className="page-header"><span className="eyebrow">Your account</span><h1>Sign in to Atkind Play.</h1><p>We&apos;ll send a secure sign-in link to your email address.</p></div><section className="section divider">
    {q.error&&<p className="status error" role="alert">{q.error==='expired'?'That sign-in link has expired or was already used. Request a fresh link below.':'Sign-in could not be completed. Please request a new link.'}</p>}
    <LoginForm next={safeNext(q.next)}/>
  </section></main><PublicFooter/></>;
}
