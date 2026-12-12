import type {App,TabInfo,Runtime,Presence,Snapshot} from "./types";
import {matches} from "./match";
import {threshold,eligibility} from "./policy";
export const appState=(tabs:TabInfo[]):Presence=>!tabs.length?"closed":tabs.every(t=>t.discarded===true)?"asleep":tabs.some(t=>t.discarded===false)?"awake":"unknown";
export const appTabs=(app:App,tabs:TabInfo[])=>tabs.filter(t=>matches(app,t.url));
export function observePresence(apps:App[],tabs:TabInfo[],r:Runtime,now:number){
 for(const id of Object.keys(r.presence))if(!apps.some(a=>a.id===id))delete r.presence[id];
 for(const a of apps){const state=appState(appTabs(a,tabs)),old=r.presence[a.id];if(!old||old.state!==state){r.presence[a.id]={state,since:now};r.transitions.push({appId:a.id,state,at:now})}}
 r.transitions=r.transitions.filter(x=>x.at>=now-48*3600000).slice(-2000);
}
export function appStatus(app:App,s:Snapshot,now:number){
 const tabs=appTabs(app,s.tabs),state=appState(tabs),seen=s.runtime.presence?.[app.id],unread=s.runtime.unread[app.id],prefix=unread?.count?unread.count+" unread"+(unread.stale?" (last known)":"")+" · ":"";
 if(state==="closed")return {state,text:"not open",fraction:0};
 if(state==="asleep")return {state,text:prefix+"asleep"+(seen?.state==="asleep"?" "+Math.max(0,Math.floor((now-seen.since)/60000))+"m":""),fraction:0};
 if(state==="unknown")return {state,text:prefix+"state unknown",fraction:0};
 const awake=tabs.filter(t=>t.discarded===false),active=awake.some(t=>t.active===true);
 if(active)return {state,text:prefix+"active",fraction:0};
 const last=awake.map(t=>s.runtime.lastActive[t.id]).filter((v):v is number=>typeof v==="number");
 const idle=last.length===awake.length&&last.length?Math.max(0,now-Math.max(...last)):undefined;
 const protectedTab=awake.some(t=>{const e=eligibility(t,app,s.runtime,now);return !e.ok&&e.reason!=="Not idle long enough"})||s.config.apps.some(a=>a.id!==app.id&&awake.some(t=>matches(a,t.url))&&(a.policy==="always"||["communication","editor"].includes(a.category)));
 const deadline=Math.max(threshold(app),...s.config.apps.filter(a=>awake.some(t=>matches(a,t.url))).map(threshold));const fraction=idle!==undefined&&!protectedTab?Math.max(0,Math.min(1,1-idle/deadline)):0;
 return {state,text:prefix+(idle===undefined?"idle unknown":Math.floor(idle/60000)+"m idle")+(protectedTab?" · protected":""),fraction};
}
export function daySegments(events:Runtime["transitions"],appId:string,start:number,end:number){
 const sorted=events.filter(e=>e.appId===appId&&e.at<=end).sort((a,b)=>a.at-b.at);const out:{from:number;to:number;state:Presence}[]=[];
 for(let i=0;i<sorted.length;i++){const e=sorted[i]!;const from=Math.max(start,e.at),to=Math.min(end,sorted[i+1]?.at??end);if(to>from)out.push({from,to,state:e.state})}return out;
}
