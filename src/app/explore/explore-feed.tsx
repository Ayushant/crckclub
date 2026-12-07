'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';

type IconName = 'home'|'explore'|'progress'|'profile'|'stories'|'clips'|'learn'|'memes'|'polls'|'discuss'|'save'|'heart'|'more'|'external'|'chevron'|'send'|'close'|'ball'|'flag'|'bell'|'bolt';
const paths: Record<IconName, ReactNode> = {
  home: <><path d="m3 10 9-7 9 7v10h-6v-7H9v7H3z"/></>,
  explore: <><circle cx="12" cy="12" r="9"/><path d="m16 8-3 5-5 3 3-5z"/></>,
  progress: <path d="M4 20v-5m5 5v-9m5 9V7m5 13V3"/>,
  profile: <><circle cx="12" cy="7.5" r="3.5"/><path d="M4 21v-2a8 8 0 0 1 16 0v2"/></>,
  stories: <><path d="M12 5c-3-2-6-2-10-1v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-4-1-7-1-10 1v15"/></>,
  clips: <path d="m7 4 14 8-14 8z"/>, learn: <><path d="m2 9 10-5 10 5-10 5zM6 11v6q6 5 12 0v-6M22 9v7"/></>,
  memes: <><circle cx="12" cy="12" r="9"/><path d="M8 14q4 5 8 0M9 9h.01M15 9h.01"/></>,
  polls: <><rect x="3" y="12" width="4" height="9" rx="1"/><rect x="10" y="7" width="4" height="14" rx="1"/><rect x="17" y="3" width="4" height="18" rx="1"/></>,
  discuss: <path d="M21 11a8 8 0 0 1-8 8H9l-6 3 1.7-5A8 8 0 1 1 21 11Z"/>,
  save: <path d="M6 3h12v18l-6-4-6 4z"/>, heart: <path d="M20.8 4.8a5.5 5.5 0 0 0-7.8 0l-1 1-1-1a5.5 5.5 0 0 0-7.8 7.8L12 22l8.8-9.4a5.5 5.5 0 0 0 0-7.8Z"/>,
  more: <><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></>,
  external: <><path d="M13 4h7v7m0-7L10 14M10 4H4v16h16v-6"/></>, chevron: <path d="m6 9 6 6 6-6"/>, send: <path d="m3 3 18 9-18 9 4-9zm4 9h14"/>, close: <path d="m6 6 12 12M18 6 6 18"/>,
  bell: <><path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 9h18c0-1-3-2-3-9M10 21h4M12 2v-1"/></>, bolt: <path d="m13 2-9 12h7l-1 8 10-13h-7l1-7Z" fill="currentColor" stroke="none"/>,
  ball: <><circle cx="12" cy="12" r="9"/><path d="M5 6q10 0 13 13M3 9q10 0 12 12"/></>, flag: <path d="M5 22V3q4-3 8 0t7 0v12q-3 3-7 0t-8 0"/>,
};
function Icon({ name, className = '' }: {name: IconName;className?: string}) {return <svg className={`ex-icon ${className}`} width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;}

const categories = [
  {key:'all', label:'All'}, {key:'news',label:'Stories',icon:'stories'}, {key:'watch',label:'Clips',icon:'clips'}, {key:'learn',label:'Learn',icon:'learn'}, {key:'memes',label:'Memes',icon:'memes'}, {key:'polls',label:'Polls',icon:'polls'}, {key:'community',label:'Discuss',icon:'discuss'},
] as const;
type Category = typeof categories[number]['key'];
type Post = {id:string;title:string;summary:string;category:string;language:string;source_name:string;source_url:string;rights_label:string;published_at:string;image_url?:string|null;image_alt?:string|null;author_name?:string;is_official?:boolean;liked?:boolean;saved?:boolean;like_count?:number;reply_count?:number;poll?:{options:{id:string;label:string;votes?:number}[];my_vote?:string|null}};
type Reply = {id:string;author_name:string;body:string;created_at:string};
type Capabilities = {interact:boolean;post:boolean;polls:boolean;memes:boolean};
type Feed = {posts:Post[];page:number;hasMore:boolean;capabilities?:Partial<Capabilities>};
const noCapabilities:Capabilities={interact:false,post:false,polls:false,memes:false};
const nav = [{href:'/play',label:'Home',icon:'home'},{href:'/explore',label:"Find",icon:'explore'},{href:'/progress',label:"My progress",icon:'progress'},{href:'/profile',label:"Me",icon:'profile'}] as const;
const signIn='/?next=%2Fexplore';
function safeUrl(value?:string|null){if(!value)return null;try{const u=new URL(value);return u.protocol==='https:'?u.href:null;}catch{return null;}}
function mediaUrl(value?:string|null){if(value&&/^\/images\/explore-v2\/[a-zA-Z0-9_./-]+$/.test(value)&&!value.includes('..'))return value;return null;}
function ageLabel(value:string){const date=new Date(value);if(!Number.isFinite(date.getTime()))return '';const mins=Math.max(0,Math.floor((Date.now()-date.getTime())/60000));if(mins<1)return 'Just now';if(mins<60)return `${mins}m ago`;if(mins<1440)return `${Math.floor(mins/60)}h ago`;return new Intl.DateTimeFormat('en-IN',{day:'numeric',month:'short',year:'numeric'}).format(date);}
async function request<T>(path:string,init?:RequestInit):Promise<T>{const res=await fetch(path,{cache:'no-store',...init});const data=await res.json().catch(()=>({}));if(!res.ok)throw new Error(typeof data.error==='string'?data.error:'Could not complete this action.');return data as T;}
function postJson<T>(path:string,body:object){return request<T>(path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)});}
function postCategory(post:Post){return categories.find(c=>c.key===post.category&&c.key!=='all');}

function Navigation({mobile=false}:{mobile?:boolean}){return <nav className={mobile?'ex-bottom':'ex-nav'} aria-label="Atkind Play navigation">{nav.map(item=><a key={item.href} href={item.href} aria-current={item.href==='/explore'?'page':undefined}><span className="ex-nav-icon"><Icon name={item.icon}/></span><span>{item.label}</span></a>)}</nav>;}
function Brand(){return <a className="ex-brand" href="/play" aria-label="Atkind Play Home"><span className="ex-mark" aria-hidden="true"/><span><strong>Atkind</strong> Play</span></a>;}
function Avatar({initial,official=false}:{initial:string;official?:boolean}){return <span className={`ex-avatar${official?' ex-official':''}`} aria-hidden="true">{official?'A':initial}</span>;}
function Action({icon,label,pressed,disabled,onClick,count}:{icon:IconName;label:string;pressed?:boolean;disabled?:boolean;onClick:()=>void;count?:number}){return <button type="button" className="ex-action" aria-label={label} aria-pressed={pressed} disabled={disabled} onClick={onClick}><Icon name={icon}/><span>{label}{typeof count==='number'&&count>0?` ${count}`:''}</span></button>;}

function PostCard({post,signedIn,cap,busy,onAction,onReply,onVote,onReport}:{post:Post;signedIn:boolean;cap:Capabilities;busy:boolean;onAction:(action:'like'|'save',post:Post)=>void;onReply:(post:Post)=>void;onVote:(post:Post,id:string)=>void;onReport:(post:Post)=>void}){
  const cat=postCategory(post), source=safeUrl(post.source_url),image=mediaUrl(post.image_url),author=post.author_name||post.source_name||'Cricket story';
  const enabled=signedIn&&cap.interact;
  return <article className="ex-post" aria-labelledby={`ex-post-${post.id}`}>
    <header className="ex-post-head"><Avatar initial={author.slice(0,1).toUpperCase()} official={post.is_official}/><div className="ex-post-by"><strong>{author}{post.is_official&&<span className="ex-verified" aria-label="Official Atkind account">✓</span>}</strong><time dateTime={post.published_at}>{ageLabel(post.published_at)}</time></div><span className={`ex-kind ex-kind-${post.category}`}><Icon name={cat&&'icon' in cat?cat.icon:'stories'}/>{post.category==='news'?'Story':cat?.label||'Post'}</span>{enabled&&<button type="button" className="ex-icon-button ex-report" aria-label="Report post" title="Report post" disabled={busy} onClick={()=>onReport(post)}><Icon name="more"/></button>}</header>
    {image&&<div className="ex-media" role="img" aria-label={post.image_alt||post.title} style={{backgroundImage:`url(${JSON.stringify(image)})`}}/>}
    <div className="ex-post-copy"><h2 id={`ex-post-${post.id}`}>{post.title}</h2>{post.summary&&<p>{post.summary}</p>}</div>
    {post.poll&&<fieldset className="ex-poll"><legend className="ex-sr">Vote in this poll</legend>{post.poll.options.map(option=><button type="button" key={option.id} className="ex-option" aria-pressed={post.poll?.my_vote===option.id} disabled={!enabled||!cap.polls||busy||Boolean(post.poll?.my_vote)} onClick={()=>onVote(post,option.id)}><span className="ex-radio"/><span>{option.label}</span>{post.poll?.my_vote&&typeof option.votes==='number'&&<small>{option.votes} votes</small>}</button>)}</fieldset>}
    <footer className="ex-post-footer">{enabled?<div className="ex-actions"><Action icon="heart" label={post.liked?'Liked':'Like'} pressed={Boolean(post.liked)} count={post.like_count} disabled={busy} onClick={()=>onAction('like',post)}/><Action icon="discuss" label="Reply" count={post.reply_count} disabled={busy} onClick={()=>onReply(post)}/><Action icon="save" label={post.saved?'Saved':'Save'} pressed={Boolean(post.saved)} disabled={busy} onClick={()=>onAction('save',post)}/></div>:<span className="ex-source">{post.source_name||'Original post'}{post.language==='hi'?' · Hindi':''}</span>}{source&&<a className="ex-read" href={source} target="_blank" rel="noopener noreferrer">Read source <Icon name="external"/></a>}</footer>
    {post.rights_label&&<small className="ex-rights">{post.rights_label}</small>}
  </article>;
}

export default function ExploreFeed({signedIn=false,initial='A'}:{signedIn?:boolean;initial?:string}){
  const [category,setCategory]=useState<Category>('all');const [posts,setPosts]=useState<Post[]>([]);const [cap,setCap]=useState<Capabilities>(noCapabilities);const [page,setPage]=useState(1);const [hasMore,setHasMore]=useState(false);const [loading,setLoading]=useState(true);const [error,setError]=useState('');const [notice,setNotice]=useState('');const [retry,setRetry]=useState(0);const [savedOnly,setSavedOnly]=useState(false);const [draft,setDraft]=useState('');const [busy,setBusy]=useState(false);const [replyPost,setReplyPost]=useState<Post|null>(null);const [replies,setReplies]=useState<Reply[]>([]);const [replyText,setReplyText]=useState('');const [reportPost,setReportPost]=useState<Post|null>(null);const [reportReason,setReportReason]=useState('');const dialog=useRef<HTMLDialogElement>(null);
  const supported=category!=='memes'&&category!=='polls'||(category==='memes'?cap.memes:cap.polls);
  const viewingSaved=savedOnly&&signedIn&&cap.interact;
  useEffect(()=>{const controller=new AbortController();const id=window.setTimeout(async()=>{setLoading(true);setError('');try{if(!supported){setPosts([]);setHasMore(false);return;}const params=new URLSearchParams({page:String(page)});if(category!=='all')params.set('category',category);if(viewingSaved)params.set('saved','1');const result=await request<Feed>(`/api/v1/explore/feed?${params}`,{signal:controller.signal});if(controller.signal.aborted)return;setCap({...noCapabilities,...result.capabilities});setPosts(prev=>page===1?result.posts:[...prev,...result.posts.filter(p=>!prev.some(old=>old.id===p.id))]);setHasMore(result.hasMore);}catch(cause){if(!controller.signal.aborted)setError(cause instanceof Error?cause.message:'Could not load Explore.');}finally{if(!controller.signal.aborted)setLoading(false);}},0);return()=>{window.clearTimeout(id);controller.abort();};},[category,page,retry,supported,viewingSaved]);
  useEffect(()=>{if(replyPost||reportPost){if(dialog.current&&!dialog.current.open)dialog.current.showModal();}else{dialog.current?.close();}},[replyPost,reportPost]);
  function select(key:Category){if(key===category&&!viewingSaved){if(key==='all')return;key='all';}setPosts([]);setLoading(true);setCategory(key);setPage(1);setSavedOnly(false);setNotice('');}
  function refresh(){setPage(1);setRetry(n=>n+1);}
  async function run(task:()=>Promise<void>){setBusy(true);setNotice('');try{await task();}catch(cause){setNotice(cause instanceof Error?cause.message:'Could not complete this action.');}finally{setBusy(false);}}
  function replacePost(post:Post){setPosts(prev=>prev.map(p=>p.id===post.id?post:p).filter(p=>!viewingSaved||p.saved));}
  function action(kind:'like'|'save',post:Post){void run(async()=>{const result=await postJson<{post:Post}>(`/api/v1/explore/posts/${encodeURIComponent(post.id)}/${kind}`,{active:kind==='like'?!post.liked:!post.saved});replacePost(result.post);});}
  function vote(post:Post,id:string){void run(async()=>{const result=await postJson<{post:Post}>(`/api/v1/explore/posts/${encodeURIComponent(post.id)}/vote`,{optionId:id});replacePost(result.post);});}
  function openReplies(post:Post){void run(async()=>{const result=await request<{replies:Reply[]}>(`/api/v1/explore/posts/${encodeURIComponent(post.id)}/replies`);setReplies(result.replies);setReplyText('');setReplyPost(post);});}
  function submitReply(e:FormEvent){e.preventDefault();if(!replyPost||!replyText.trim())return;void run(async()=>{const result=await postJson<{reply:Reply;post:Post}>(`/api/v1/explore/posts/${encodeURIComponent(replyPost.id)}/replies`,{body:replyText.trim()});setReplies(prev=>[...prev,result.reply]);replacePost(result.post);setReplyText('');});}
  function submitDiscussion(e:FormEvent){e.preventDefault();if(!signedIn||!cap.post||!draft.trim())return;void run(async()=>{await postJson('/api/v1/explore/posts',{body:draft.trim()});setDraft('');setNotice('Discussion submitted for moderation.');refresh();});}
  function submitReport(e:FormEvent){e.preventDefault();if(!reportPost||!reportReason.trim())return;void run(async()=>{await postJson(`/api/v1/explore/posts/${encodeURIComponent(reportPost.id)}/report`,{reason:reportReason.trim()});setReportPost(null);setReportReason('');setNotice('Report submitted. Thank you.');});}
  function closeDialog(){setReplyPost(null);setReportPost(null);}
  const canCompose=signedIn&&cap.post;
  const visible=posts;
  const savedButton=signedIn&&cap.interact?<button className={`ex-icon-button ex-saved-top${viewingSaved?' is-active':''}`} type="button" aria-label={viewingSaved?'Show all posts':'Saved posts'} aria-pressed={viewingSaved} onClick={()=>{setPosts([]);setLoading(true);setPage(1);setCategory('all');setSavedOnly(v=>!v);}}><Icon name="save"/></button>:null;
  const account=signedIn?<a className="ex-account" href="/profile" aria-label="Your profile"><Avatar initial={initial}/></a>:<Link className="ex-signin" href={signIn}>Log in</Link>;
  const bell=<a className="ex-icon-button ex-bell" href={signedIn?'/account/notifications':'/?next=%2Faccount%2Fnotifications'} aria-label="Updates"><Icon name="bell"/></a>;
  return <div className="ex-page"><aside className="ex-rail"><Brand/><Navigation/><div className="ex-rail-art" aria-hidden="true"/></aside><div className="ex-main"><header className="ex-mobile-head"><Brand/><div className="ex-head-actions">{savedButton}{bell}{account}</div></header><main className="ex-column" aria-labelledby="explore-title"><div className="ex-heading"><div className="ex-heading-copy"><span className="ex-kicker"><Icon name="bolt"/>The Practice Ground</span><h1 id="explore-title">Find</h1><p>Stories, skills, clips and conversations from the cricket world.</p></div><div className="ex-hero-art" aria-hidden="true"/><div className="ex-desktop-actions ex-head-actions">{savedButton}{bell}{account}</div></div>
    <div className="ex-filter" role="group" aria-label="Filter posts">{categories.filter(c=>c.key!=='all').map(c=><button className={`ex-tile ex-tile-${c.key}`} key={c.key} type="button" aria-pressed={!viewingSaved&&category===c.key} onClick={()=>select(c.key)}><span className="ex-tile-art" aria-hidden="true"/><span>{c.label}</span></button>)}</div>{category!=='all'&&<div className="ex-filter-reset"><button type="button" onClick={()=>select('all')}>← All posts</button></div>}
    <form className="ex-composer" onSubmit={submitDiscussion}><Avatar initial={signedIn?initial:'A'}/>{canCompose?<><label className="ex-sr" htmlFor="ex-draft">Start a cricket discussion</label><input id="ex-draft" maxLength={500} placeholder="Start a discussion about cricket…" value={draft} onChange={e=>setDraft(e.target.value)}/><button className="ex-primary ex-post-button" disabled={busy||!draft.trim()} type="submit">Post</button></>:<div className="ex-composer-hint">{signedIn?'Discussions are not available yet.':'Join the cricket conversation.'}{!signedIn&&<Link href={signIn}>Log in</Link>}</div>}</form>
    {notice&&<p className="ex-notice" role="status">{notice}</p>}{viewingSaved&&<h2 className="ex-section-title">Saved posts</h2>}
    <section className="ex-feed" aria-label="Cricket feed" aria-busy={loading}>{visible.map(post=><PostCard key={post.id} post={post} signedIn={signedIn} cap={cap} busy={busy} onAction={action} onReply={openReplies} onVote={vote} onReport={p=>{setReportReason('');setReportPost(p);}}/>)}
    {error?<div className="ex-empty" role="alert"><h2>Could not load posts</h2><p>{error}</p><button className="ex-primary" onClick={refresh}>Try again</button></div>:loading?<div className="ex-loading" role="status"><span/> Loading cricket posts…</div>:visible.length===0?<div className="ex-empty"><div className="ex-empty-art"><Icon name={viewingSaved?'save':'ball'}/></div><h2>{viewingSaved?'Your saved posts go here':!supported?`${category==='polls'?'Polls':'Memes'} are coming soon`:'Nothing here just yet'}</h2><p>{viewingSaved?'Save a post to read it again.':'New cricket stories and conversations will appear here as they are published.'}</p>{category!=='all'&&<button className="ex-primary" onClick={()=>select('all')}>See all posts</button>}</div>:hasMore?<button className="ex-load-more" onClick={()=>setPage(p=>p+1)}>Load more posts <Icon name="chevron"/></button>:<p className="ex-end">You have seen all the posts.</p>}</section>
    </main></div><Navigation mobile/>
    <dialog className="ex-dialog" ref={dialog} onClose={closeDialog} onCancel={closeDialog}><header><h2>{replyPost?'Replies':'Report post'}</h2><button className="ex-icon-button" aria-label="Close" type="button" onClick={closeDialog}><Icon name="close"/></button></header>{replyPost?<><div className="ex-replies">{replies.length?replies.map(r=><article key={r.id}><strong>{r.author_name}</strong><p>{r.body}</p></article>):<p>No replies yet.</p>}</div><form onSubmit={submitReply}><label htmlFor="ex-reply">Your reply</label><textarea id="ex-reply" value={replyText} onChange={e=>setReplyText(e.target.value)} maxLength={500} required/><button className="ex-primary" disabled={busy||!replyText.trim()}>Send reply</button></form></>:reportPost?<form onSubmit={submitReport}><label htmlFor="ex-report">Why are you reporting this post?</label><textarea id="ex-report" value={reportReason} onChange={e=>setReportReason(e.target.value)} maxLength={500} required/><button className="ex-primary" disabled={busy||!reportReason.trim()}>Submit report</button></form>:null}{notice&&<p role="status">{notice}</p>}</dialog>
  </div>;
}
