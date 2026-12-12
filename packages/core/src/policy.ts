import type {App,TabInfo,Runtime} from "./types";
export const threshold=(a:App)=>(a.policy==="fast"?a.fastMinutes??5:a.smartMinutes??20)*60000;
export function eligibility(t:TabInfo,a:App,r:Runtime,now:number):{ok:true}|{ok:false;reason:string}{
 const reject=(reason:string)=>({ok:false as const,reason});
 if(t.active!==false)return reject("Active or unknown");if(t.audible!==false||now-(r.lastAudible[t.id]??-Infinity)<120000)return reject("Audio protected");
 if(t.discarded!==false)return reject("Already asleep or unknown");if(a.policy==="always")return reject("Always On");if(["communication","editor"].includes(a.category))return reject("Protected category");if(t.autoDiscardable!==true)return reject("Browser protected or unknown");if(t.pinned!==false)return reject("Pinned or unknown");if(!r.visited[t.id]||r.lastActive[t.id]===undefined)return reject("Unknown inactivity");if(now-(r.lastActive[t.id]??now)<threshold(a))return reject("Not idle long enough");return {ok:true};
}
