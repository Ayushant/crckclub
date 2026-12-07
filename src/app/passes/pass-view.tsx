import Link from 'next/link';
import type { ReactNode } from 'react';
import './play-pass-v2.css';

type IconName = 'home'|'explore'|'progress'|'profile'|'bell'|'arrow'|'check'|'shield'|'bolt'|'target'|'crown'|'dumbbell'|'brain'|'run'|'trophy'|'info';
const paths:Record<IconName,ReactNode>={
 home:<path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z"/>,
 explore:<><circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5z"/></>,
 progress:<path d="M4 20v-5m5 5v-9m5 9V7m5 13V3"/>,
 profile:<><circle cx="12" cy="7.5" r="3.5"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
 bell:<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9M10 21h4"/>,
 arrow:<path d="M4 12h15m-6-6 6 6-6 6"/>, check:<path d="m5 12 4 4L19 6"/>,
 shield:<><path d="M12 22s8-4 8-12V5l-8-3-8 3v5c0 8 8 12 8 12Z"/><path d="m8 12 3 3 5-6"/></>,
 bolt:<path d="m13 2-9 12h7l-1 8 10-13h-7z"/>,
 target:<><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><path d="m12 12 9-9"/></>,
 crown:<path d="m3 6 5 5 4-8 4 8 5-5-2 12H5z"/>,
 dumbbell:<path d="M6 9v6M3 10v4m18-4v4m-3-5v6M6 12h12M3 10h3m-3 4h3m12-4h3m-3 4h3"/>,
 brain:<><path d="M12 20V4M9 4a3 3 0 0 0-5 3 4 4 0 0 0-1 7 4 4 0 0 0 6 4m6-14a3 3 0 0 1 5 3 4 4 0 0 1 1 7 4 4 0 0 1-6 4M6 10l3 2m9-2-3 2"/></>,
 run:<><circle cx="15" cy="4" r="2"/><path d="m5 12 4-5 4 1 4 4 4-1m-8-3-3 6 5 3-2 5m-3-8-4 5H2"/></>,
 trophy:<><path d="M7 3h10v6a5 5 0 0 1-10 0zM7 5H3v3a4 4 0 0 0 4 4m10-7h4v3a4 4 0 0 1-4 4m-5 2v6m-4 1h8"/></>,
 info:<><circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-8v.1"/></>,
};
function Icon({name}:{name:IconName}){return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>}
const nav=[{name:'Home',href:'/play',icon:'home'},{name:'Explore',href:'/explore',icon:'explore'},{name:'Progress',href:'/progress',icon:'progress'},{name:'Profile',href:'/profile',icon:'profile'}] as const;
function Brand(){return <Link className="apass-brand" href="/play" aria-label="Atkind Play Home"><span aria-hidden="true" className="apass-brand-mark"/><span><b>Atkind</b> Play</span></Link>}
function Nav({mobile=false}:{mobile?:boolean}){return <nav className={mobile?'apass-bottom':'apass-nav'} aria-label="Atkind Play navigation">{nav.map(n=><Link href={n.href} key={n.href} className={n.name==='Profile'?'apass-selected':undefined}><Icon name={n.icon}/><span>{n.name}</span></Link>)}</nav>}
const benefits=[{icon:'dumbbell',label:'Cricket practice'},{icon:'brain',label:'Game IQ'},{icon:'run',label:'Build fitness'},{icon:'progress',label:'Track activity'}] as const;
const plans=[
 {key:'weekly',name:'Weekly',subtitle:'Try it for 7 days.',price:'29',term:'7 days',daily:'4.14',art:'popcorn',comparison:'A ₹30 movie snack',comparisonDetail:'One week of useful routines.',features:['7-day pass','Planned premium tool access']},
 {key:'monthly',name:'Monthly',subtitle:'Build a 30-day routine.',price:'229',term:'30 days',daily:'7.63',art:'chai',comparison:'Less than a ₹10 chai',comparisonDetail:'A small daily cost equivalent.',features:[]},
 {key:'yearly',name:'Yearly',subtitle:'A full year, one payment.',price:'799',term:'365 days',daily:'2.19',art:'tablet',comparison:'Less than a ₹100/month app',comparisonDetail:'₹1,200 over 12 months, for comparison.',features:['365-day pass','Planned premium tool access','Lowest equivalent daily cost']},
] as const;
export type PlayPassProps={currentTier:'free'|'plus'|'pro';credits:number;statusAvailable:boolean;signedIn:boolean};
export default function PlayPassView({currentTier,credits,statusAvailable,signedIn}:PlayPassProps){
 const currentLabel=currentTier[0].toUpperCase()+currentTier.slice(1)+' Pass';
 return <div className="apass-shell"><aside className="apass-rail"><Brand/><Nav/></aside><main className="apass-main" aria-labelledby="apass-title">
 <header className="apass-top"><div className="apass-mobile-brand"><Brand/></div><div className="apass-actions">{signedIn?<><Link href="/account/notifications" className="apass-round" aria-label="Updates"><Icon name="bell"/></Link><Link href="/profile" className="apass-round apass-avatar" aria-label="Your profile"><Icon name="profile"/></Link></>:<Link className="apass-signin" href="/login?next=/passes">Log in</Link>}</div></header>
 <section className="apass-hero"><div className="apass-hero-copy"><h1 id="apass-title">Play Pass <span className="apass-crown"><Icon name="crown"/></span></h1><p>One pass for practice, fitness &amp; learning.</p><div className="apass-chips"><span><Icon name="bolt"/>Premium tools</span><span><Icon name="progress"/>Track activity</span><span><Icon name="target"/>Personal plans</span></div></div><div className="apass-hero-art" aria-hidden="true"/></section>
 <div className="apass-preview" role="status"><Icon name="info"/><div><strong>New pass preview · Checkout not available right now</strong><span>These prices and pass lengths are planned. Access and credit limits are not set up yet.</span></div><div className="apass-current">{statusAvailable?<><b>{currentLabel}</b><span>{credits} text AI credits remaining</span></>:signedIn?"Pass status not working right now":'Sign in to view your pass'}</div></div>
 <section className="apass-value"><div className="apass-snacks" aria-hidden="true"/><div><strong>Small everyday extras can add up.</strong><p>Consider putting <b>about ₹8/day</b> toward your child’s practice, fitness and learning.</p></div></section>
 <div className="apass-grid">{plans.map(plan=><section key={plan.key} className={'apass-card apass-'+plan.key} aria-labelledby={'apass-'+plan.key+'-title'}>{plan.key==='monthly'&&<div className="apass-recommend"><Icon name="crown"/>Recommended</div>}<div className="apass-card-head"><h2 id={'apass-'+plan.key+'-title'}>{plan.name}</h2><p>{plan.subtitle}</p></div><div className="apass-price"><b>₹{plan.price}</b><span>/ {plan.term}</span></div><div className="apass-compare"><span className={'apass-compare-art apass-art-'+plan.art} aria-hidden="true"/><div><strong className="apass-daily">₹{plan.daily}/day <small>equivalent</small></strong><span>{plan.comparison}</span><span>{plan.comparisonDetail}</span></div></div>{plan.key==='monthly'?<div className="apass-benefits" aria-label="Planned premium benefits">{benefits.map(benefit=><div key={benefit.icon}><Icon name={benefit.icon}/><span>{benefit.label}</span></div>)}</div>:<ul className="apass-list">{plan.features.map(feature=><li key={feature}><span className="apass-check"><Icon name="check"/></span>{feature}</li>)}</ul>}<div className="apass-cta-wrap"><button type="button" disabled className="apass-cta" aria-label={'Choose '+plan.name+' - checkout unavailable'}>Choose {plan.name}<Icon name="arrow"/></button><small>Checkout not available right now</small></div></section>)}</div>
 <div className="apass-trust"><div><Icon name="shield"/><span><b>Clear pricing</b><small>Full pass amount shown</small></span></div><div><Icon name="bolt"/><span><b>Pay once</b><small>No planned auto-renewal</small></span></div><div><Icon name="trophy"/><span><b>Build good habits</b><small>Skills · Fitness · Learning</small></span></div></div>
 <footer className="apass-footer"><p>Illustrative everyday-spending examples, not claims about actual household spending or market prices. Daily equivalents are not daily billing. No payments are enabled.</p><details><summary>Existing pass terms</summary><p>Existing Free, Plus and Pro access is unchanged. Under the existing 30-day pass terms, Plus-to-Pro mid-cycle upgrades cost ₹200 for 20 additional text AI credits, with the same end date date. Existing checkout remains not available right now.</p></details><nav aria-label="Pass policies"><Link href="/policies/refunds">Draft refund policy</Link><Link href="/policies/terms">Draft terms</Link><Link href="/policies/privacy">Privacy</Link></nav></footer>
 </main><Nav mobile/></div>;
}
