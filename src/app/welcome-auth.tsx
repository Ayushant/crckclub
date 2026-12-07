'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { sendLink, continueWithGoogle, type SignInState } from './auth/actions';
import styles from './welcome-v2.module.css';

const initialState: SignInState = { status: 'idle', message: '' };

export default function WelcomeAuth({ next, error, focusAuth }: { next: string; error?: string; focusAuth: boolean }) {
  const [emailOpen, setEmailOpen] = useState(false);
  const [emailState, emailAction, emailPending] = useActionState(sendLink, initialState);
  const [googleState, googleAction, googlePending] = useActionState(continueWithGoogle, initialState);
  const section = useRef<HTMLElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (focusAuth) section.current?.focus();
  }, [focusAuth]);
  useEffect(() => {
    if (emailOpen) emailInput.current?.focus();
  }, [emailOpen]);

  return <section id="auth" ref={section} tabIndex={-1} className={styles.actions} aria-label="Continue to Atkind Play">
    {error && <p className={styles.authMessage} role="alert">{error === 'expired' ? 'That sign-in link has expired or was already used. Request a fresh link below.' : 'Sign-in could not be completed. Please try again.'}</p>}
    <form action={googleAction} className={styles.authForm}>
      <input type="hidden" name="next" value={next} />
      <button className={styles.primary} type="submit" disabled={googlePending || emailPending}>{googlePending ? 'Connecting…' : "Use Google"}</button>
      {googleState.message && <p className={styles.authMessage} role="alert">{googleState.message}</p>}
    </form>
    <button type="button" className={styles.secondary} aria-expanded={emailOpen} aria-controls="welcome-email" onClick={() => setEmailOpen(!emailOpen)} disabled={googlePending || emailPending}>Use email</button>
    {emailOpen && <form id="welcome-email" action={emailAction} className={styles.authForm}>
      <input type="hidden" name="next" value={next} />
      <label className={styles.emailLabel} htmlFor="welcome-email-address">Email</label>
      <input ref={emailInput} className={styles.emailInput} id="welcome-email-address" type="email" name="email" required autoComplete="email" placeholder="you@example.com" disabled={emailPending || googlePending} />
      <button className={styles.primary} type="submit" disabled={emailPending || googlePending}>{emailPending ? 'Sending link…' : "Send login link"}</button>
      <div aria-live="polite" aria-atomic="true">{emailState.message && <p className={styles.authMessage} role={emailState.status === 'error' ? 'alert' : 'status'}>{emailState.message}</p>}</div>
    </form>}
  </section>;
}
