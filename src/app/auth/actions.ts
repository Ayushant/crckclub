'use server';
import { redirect } from 'next/navigation';
import { serverDb } from '@/lib/supabase/server';

export type SignInState = {
  status: 'idle' | 'success' | 'error';
  message: string;
};

export async function sendLink(_previousState: SignInState, form:FormData): Promise<SignInState> {
  const email=String(form.get('email')||'').trim().toLowerCase();

  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
    return {status:'error',message:'Enter a valid email address and try again.'};
  }

  const origin=process.env.NEXT_PUBLIC_SITE_URL;
  try {
    const db=await serverDb();
    if(!db||!origin) {
      return {status:'error',message:'Sign-in is not configured yet. Please try again later.'};
    }
    const callback=new URL('/auth/callback',origin);
    const {error}=await db.auth.signInWithOtp({
      email,
      options:{emailRedirectTo:callback.toString(),shouldCreateUser:true},
    });

    if(error) {
      console.error('[auth] Magic link request failed:',error.status,error.message);
      return {status:'error',message:'We could not send your sign-in link. Please try again in a few minutes.'};
    }

    return {status:'success',message:'If this address can receive sign-in links, one is on its way. Check your inbox and spam folder.'};
  } catch(error) {
    console.error('[auth] Magic link request failed:',error);
    return {status:'error',message:'We could not send your sign-in link. Please try again in a few minutes.'};
  }
}

export async function signOut(){const db=await serverDb();await db?.auth.signOut();redirect('/');}

export async function continueWithGoogle(): Promise<SignInState> {
  const origin = process.env.NEXT_PUBLIC_SITE_URL;
  let destination: string;
  try {
    const db = await serverDb();
    if (!db || !origin) return { status: 'error', message: 'Sign-in is not configured yet. Please try again later.' };
    const callback = new URL('/auth/callback', origin);
    const { data, error } = await db.auth.signInWithOAuth({
      provider: 'google',
      options: { redirectTo: callback.toString(), skipBrowserRedirect: true },
    });
    if (error || !data.url) return { status: 'error', message: "Google sign-in is not available right now. Please try again or continue with email." };
    destination = data.url;
  } catch {
    return { status: 'error', message: "Google sign-in is not available right now. Please try again or continue with email." };
  }
  redirect(destination);
}
