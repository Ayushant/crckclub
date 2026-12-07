import {simpleEnglish} from '@/lib/simple-english';
import Link from 'next/link';
import type { ReactNode } from 'react';
import './profile-v2.css';

type IconName = 'home'|'explore'|'progress'|'profile'|'bell'|'arrow'|'pass'|'shield'|'logout';
const paths:Record<IconName,ReactNode>={
 home:<path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z"/>,
 explore:<><circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5z"/></>,
 progress:<path d="M4 20v-5m5 5v-9m5 9V7m5 13V3"/>,
 profile:<><circle cx="12" cy="7.5" r="3.5"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
 bell:<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9M10 21h4"/>,
 arrow:<path d="M4 12h15m-6-6 6 6-6 6"/>,
 pass:<path d="m7 3-5 6 10 12L22 9l-5-6z"/>,
 shield:<path d="M12 22s8-4 8-12V5l-8-3-8 3v5c0 8 8 12 8 12Z"/>,
 logout:<path d="M10 4H4v16h6m5-13 5 5-5 5m-6-5h11"/>,
};
function Icon({name}:{name:IconName}){return <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>}
const navigation=[{name:'Home',href:'/play',icon:'home'},{name:'Explore',href:'/explore',icon:'explore'},{name:'Progress',href:'/progress',icon:'progress'},{name:'Profile',href:'/profile',icon:'profile'}] as const;
function Brand(){return <Link className="appf-brand" href="/play" aria-label="Atkind Play Home"><span className="appf-brand-mark" aria-hidden="true"/><span><strong>Atkind</strong> Play</span></Link>}
function Nav({mobile=false}:{mobile?:boolean}){return <nav className={mobile?'appf-bottom':'appf-nav'} aria-label="Atkind Play navigation">{navigation.map(n=><Link key={n.href} href={n.href} aria-current={n.name==='Profile'?'page':undefined}><Icon name={n.icon}/><span>{simpleEnglish(n.name)}</span></Link>)}</nav>}
function CardTitle({icon,title}:{icon:IconName;title:string}){return <h2 className="appf-card-title"><span className="appf-card-icon"><Icon name={icon}/></span>{title}</h2>}
function Detail({label,value}:{label:string;value:string|number}){return <div className="appf-detail"><dt>{label}</dt><dd>{value}</dd></div>}
function Action({href,children,light=false}:{href:string;children:ReactNode;light?:boolean}){return <Link className={`appf-action${light?' appf-light':''}`} href={href}>{children}<Icon name="arrow"/></Link>}
type Props={displayName:string;email:string;adult:boolean;tier:string;credits:number;expiry:string;unavailable:boolean;signOut:()=>void|Promise<void>};
export default function ProfileView({displayName,email,adult,tier,credits,expiry,unavailable,signOut}:Props){
 return <div className="appf-shell"><aside className="appf-rail"><Brand/><Nav/></aside><main className="appf-main" aria-labelledby="appf-title">
 <header className="appf-top"><div className="appf-mobile-brand"><Brand/></div><div className="appf-top-actions"><Link className="appf-round" href="/account/notifications" aria-label="Updates"><Icon name="bell"/></Link><Link className="appf-round appf-avatar" href="/profile" aria-label="Your profile"><Icon name="profile"/></Link></div></header>
 <section className="appf-hero"><div className="appf-hero-copy"><h1 id="appf-title">Me</h1><p>Your details, pass and activities.</p></div><div className="appf-hero-art" aria-hidden="true"/></section>
 {unavailable?<section role="alert" className="appf-unavailable"><strong>We cannot show your account details right now.</strong><p>Please try again soon.</p></section>:<div className="appf-grid appf-account-grid">
 <section className="appf-card appf-account"><CardTitle icon="profile" title="Account"/><dl><Detail label="Name" value={displayName||'Not added'}/><Detail label="Email" value={email||'Unavailable'}/><Detail label="Age details" value={adult?'Recorded':'Not provided'}/></dl></section>
 <section className="appf-card appf-pass"><CardTitle icon="pass" title="Atkind Play Pass"/><div className="appf-pass-content"><dl><Detail label="Current level" value={tier}/><Detail label="Text AI credits" value={credits}/>{expiry&&<Detail label="Valid until" value={`${expiry} IST`}/>}</dl><p>Paid passes last 30 days. We will not renew or charge you again on our own.</p><Action href="/passes" light>Compare passes</Action></div><div className="appf-art appf-pass-art" aria-hidden="true"/></section>
 </div>}
 <div className="appf-grid appf-links-grid"><section className="appf-card appf-activity"><CardTitle icon="progress" title="Your activity"/><p>See your tool activity and progress.</p><Action href="/progress">View progress</Action><div className="appf-art appf-activity-art" aria-hidden="true"/></section><section className="appf-card appf-support"><CardTitle icon="shield" title="Help and my data"/><p>Get support or learn how we keep your data safe.</p><Action href="/support">Ask for help</Action><div className="appf-art appf-support-art" aria-hidden="true"/></section></div>
 <form action={signOut} className="appf-signout-form"><button type="submit" className="appf-signout"><Icon name="logout"/>Log out</button></form>
 </main><Nav mobile/></div>;
}
