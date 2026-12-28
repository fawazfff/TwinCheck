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
  if(official)return{address:official.address,label:"Made by Montra",why:items.length>1?items.length+" baskets use this exact name. The Montra team made this one, so this is the real one. The others only copied the name and hold a different recipe.":"Only one basket has this exact name, and the Montra team made it. No twin, so nobody is copying this name."};
  const sorted=sortTwins(items);const first=sorted[0];
  return{address:first.address,label:items.length>1?"The original":"Only one with this name",why:items.length>1?items.length+" baskets use this exact name and Montra made none of them. This one came first, so it is the original. The later ones copied the name, not the recipe.":"Only one basket has this exact name. No twin, so the name is not being copied. Still check the address before you buy."};
}
// Recipe print: tokens, weights and claim mask only. The basket address is
// deliberately NOT included, so two baskets with the exact same recipe
// share a print, and different prints really mean different insides.
export function fingerprint(c){
  const recipe=(c.legs||[]).map(l=>l.address.toLowerCase()+":"+(l.weightBps??"?")).sort().join("|");
  let h=5381;const s=recipe+"|"+(c.claimMask??"");
  for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;
  return h.toString(16).padStart(8,"0").toUpperCase();
}
export function searchGroups(groups,q,list){
  const addr=extractAddress(q);
  if(addr){const hit=list.find(c=>c.address.toLowerCase()===addr);if(hit)return groups.filter(g=>norm(g.name)===norm(hit.name));return[]}
  const n=norm(q);if(!n)return groups.filter(g=>g.items.length>1);
  const exact=groups.filter(g=>norm(g.name)===n||g.items.some(c=>norm(c.symbol)===n));
  if(exact.length)return exact;
  return groups.filter(g=>norm(g.name).includes(n)||g.items.some(c=>norm(c.symbol).includes(n)));
}
export function diffSummary(items){
  if(items.length<2)return null;
  const syms=items.map(c=>new Map((c.legs||[]).map(l=>[l.symbol,l.weightBps==null?null:Math.round(l.weightBps/100)])));
  const all=[...new Set(syms.flatMap(m=>[...m.keys()]))];
  const onlySome=all.filter(s=>syms.some(m=>!m.has(s)));
  const weightDiff=all.filter(s=>syms.every(m=>m.get(s)!=null)&&new Set(syms.map(m=>m.get(s))).size>1);
  const prints=new Set(items.map(fingerprint));
  const parts=[];
  if(onlySome.length)parts.push("Tokens not in every basket: "+onlySome.join(", ")+".");
  if(weightDiff.length)parts.push("Same token, different weight: "+weightDiff.join(", ")+".");
  if(!onlySome.length&&!weightDiff.length)parts.push("Same tokens and weights inside, so check creator and date.");
  if(prints.size===1)parts.push("All "+items.length+" share the same recipe print, so the insides match. The address and maker are what differ.");
  else parts.push(prints.size+" different recipe prints, so no two baskets here are the same inside.");
  return parts.join(" ");
}
