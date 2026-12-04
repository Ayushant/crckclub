'use client';

import { useActionState } from 'react';
import { sendLink, type SignInState } from './actions';

const initialState: SignInState = {status:'idle',message:''};

export function LoginForm({next}:{next:string}) {
  const [state,formAction,pending]=useActionState(sendLink,initialState);

  return (
    <form className="form" action={formAction}>
      <input type="hidden" name="next" value={next}/>
      <label htmlFor="login-email">Email address
        <input id="login-email" type="email" name="email" required autoComplete="email"/>
      </label>
      <button className="button" type="submit" disabled={pending}>
        {pending?'Sending link…':'Send sign-in link'}
      </button>
      <div aria-live="polite" aria-atomic="true">
        {state.message&&<p className={`status${state.status==='error'?' error':''}`} role={state.status==='error'?'alert':'status'}>{state.message}</p>}
      </div>
    </form>
  );
}
