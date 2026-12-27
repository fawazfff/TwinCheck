export function norm(s){return String(s||"").trim().toLowerCase().replace(/\s+/g," ")}
export function extractAddress(q){const m=String(q||"").match(/0x[a-fA-F0-9]{40}/);return m?m[0].toLowerCase():null}
export function groupTwins(list){
  const by=new Map();
  for(const c of list){const k=norm(c.name);if(!by.has(k))by.set(k,[]);by.get(k).push(c)}
  return [...by.entries()].map(([key,items])=>({key,name:items[0].name,items:sortTwins(items)})).sort((a,b)=>b.items.length-a.items.length||a.name.localeCompare(b.name));
}
export function sortTwins(items){return [...items].sort((a,b)=>(b.byMontra-a.byMontra)||(a.createdAt-b.createdAt)||((b.heldUsd||0)-(a.heldUsd||0)))}
export function verdict(items){
  if(!items.length)return null;
  const official=items.find(x=>x.byMontra);
  if(official)return{address:official.address,label:"Made by Montra",why:"Montra marks this one as its own. The others just use the name."};
  const sorted=sortTwins(items);const first=sorted[0];
  return{address:first.address,label:items.length>1?"The original":"Only one with this name",why:items.length>1?"It was created first. Later baskets copied the name, not the recipe.":"No twin found in the live catalogue."};
}
export function fingerprint(c){
  const recipe=(c.legs||[]).map(l=>l.address.toLowerCase()+":"+(l.weightBps||0)).sort().join("|");
  let h=5381;const s=c.address.toLowerCase()+"|"+recipe+"|"+(c.claimMask||"");
  for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;
  return h.toString(16).padStart(8,"0").toUpperCase();
}
export function searchGroups(groups,q,list){
  const addr=extractAddress(q);
  if(addr){const hit=list.find(c=>c.address.toLowerCase()===addr);if(hit)return groups.filter(g=>norm(g.name)===norm(hit.name));return[]}
  const n=norm(q);if(!n)return groups.filter(g=>g.items.length>1);
  return groups.filter(g=>norm(g.name).includes(n)||g.items.some(c=>norm(c.symbol).includes(n)));
}
