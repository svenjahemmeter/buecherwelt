const STORAGE_KEY = "mpb-books-v1";
let data = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{"books":[],"collections":[]}');
const $ = (s) => document.querySelector(s);
const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
data.books.forEach(b => b.id ||= newId());
let editId = null;
data.settings ||= {name:"",mode:"dark",accent:"violet"};
const save = () => { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch { return false; } render(); return true; };

function showView(view) {
  document.querySelectorAll(".view").forEach(el => el.classList.add("hidden"));
  $(`#${view}-view`).classList.remove("hidden");
  document.querySelectorAll(".nav-item").forEach(el => el.classList.toggle("active", el.dataset.view === view));
  const titles = {home:"Willkommen in deiner Bücherwelt",library:"Meine Bibliothek",wishlist:"Meine Wunschliste",profile:"Mein Bereich",stats:"Meine Statistik",sub:"Mein SuB",collections:"Deine Sammlungen"};
  $("#page-title").textContent = titles[view];
}
document.querySelectorAll("[data-view]").forEach(el => el.addEventListener("click", () => showView(el.dataset.view)));

const SHOPS={thalia:["Thalia","https://www.thalia.de/suche?sq="],amazon:["Amazon","https://www.amazon.de/s?k="]};
function shopLink(book){
  const place=(book.foundAt||"").toLowerCase();
  const key=place.includes("amazon")?"amazon":place.includes("thalia")?"thalia":data.settings.shop;
  const a=document.createElement("a"), [shop,base]=SHOPS[key]||SHOPS.thalia;
  const own=/^https?:\/\//i.test(book.shopLink||"")?book.shopLink:"";
  let host=""; try { host=own?new URL(own).hostname.replace(/^www\./,""):""; } catch {}
  a.href=own||base+encodeURIComponent([book.title,book.author].filter(Boolean).join(" "));
  a.textContent=host?`Kaufen bei ${host}`:`Bei ${shop} suchen`;
  a.className="shop-link"; a.target="_blank"; a.rel="noopener noreferrer";
  a.addEventListener("click",e=>e.stopPropagation());
  return a;
}
function bookCard(book) {
  const card = document.createElement("article");
  card.className = "book-card";
  const cover = document.createElement("div"); cover.className = "book-cover"; if (book.cover) { const img=document.createElement("img"); img.src=book.cover; img.alt=book.title; cover.append(img); } else { cover.textContent = "✧"; cover.dataset.title=book.title; }
  const title = document.createElement("h3"); title.textContent = book.title;
  const author = document.createElement("p"); author.textContent = book.author || "Autor/in nicht angegeben";
  const tag = document.createElement("div"); tag.className = "tag";
  tag.textContent = [book.format, book.status, book.edges === "yes" ? "Farbschnitt" : ""].filter(Boolean).join(" · ");
  card.append(cover,title,author);
  if (book.series) { const s=document.createElement("p"); s.textContent=book.series+(book.volume?`, Band ${book.volume}`:""); card.append(s); }
  if (book.rating) { const r=document.createElement("p"); r.textContent="★".repeat(Number(book.rating)); card.append(r); }
  const heat=[book.spice?"🌶️".repeat(Number(book.spice)):"", book.tears?"💧".repeat(Number(book.tears)):""].filter(Boolean);
  heat.forEach(t=>{const p=document.createElement("p");p.textContent=t;card.append(p);});
  if (book.tropes) { const p=document.createElement("p");p.textContent=book.tropes;card.append(p); }
  if (Number(book.page)>0 && Number(book.pages)>0) { const bar=document.createElement("progress"); bar.max=Number(book.pages); bar.value=Math.min(Number(book.page),bar.max); const p=document.createElement("p"); p.textContent=`Seite ${book.page} von ${book.pages}`; card.append(bar,p); }
  card.title=book.title;
  if (book.foundAt) { const p=document.createElement("p"); p.textContent=`📍 ${book.foundAt}`; card.append(p); }
  if (book.shelf==="wishlist") card.append(shopLink(book));
  card.append(tag); card.tabIndex=0;
  card.addEventListener("click",()=>openBook(book.shelf,book));
  card.addEventListener("keydown",e=>{if(e.key==="Enter"&&e.target===card){e.preventDefault();openBook(book.shelf,book);}});
  return card;
}
const VIEWS=[["cards","Karten"],["shelf","Regal"],["list","Liste"]];
const viewOf=key=>data.settings.views?.[key] || (key==="library"&&data.settings.shelfView?"shelf":"cards");
const openCollections=new Set();
function viewSwitch(key){
  const box=document.createElement("div"); box.className="view-switch"; box.setAttribute("role","group"); box.setAttribute("aria-label","Ansicht");
  VIEWS.forEach(([id,label])=>{ const b=document.createElement("button"); b.type="button"; b.textContent=label; b.setAttribute("aria-pressed",String(viewOf(key)===id)); b.addEventListener("click",()=>{(data.settings.views ||= {})[key]=id; save();}); box.append(b); });
  return box;
}
function fillBooks(target, books, emptyTitle, emptyText, key) {
  const el = typeof target==="string"?$(target):target; el.replaceChildren(); el.classList.remove("shelf","list");
  if (books.length && key && viewOf(key)!=="cards") el.classList.add(viewOf(key));
  if (!books.length) { el.classList.add("empty-state"); const icon=document.createElement("div");icon.className="empty-icon";icon.textContent="✧";const h=document.createElement("h3");h.textContent=emptyTitle;const p=document.createElement("p");p.textContent=emptyText;el.append(icon,h,p);return; }
  el.classList.remove("empty-state"); books.slice().reverse().forEach(b=>el.append(bookCard(b)));
}
const collectionsOf=v=>(v||"").split("\n").filter(Boolean);
const same=(a,b)=>a.toLowerCase()===b.toLowerCase();
function fillCollections(){
  const field=$("#book-form").elements.collection, chosen=collectionsOf(field.value);
  const names=data.collections.map(c=>c.name);
  chosen.forEach(n=>{ if(!names.some(x=>same(x,n))) names.push(n); });
  const count=()=>{ const n=collectionsOf(field.value).length; $("#collection-count").textContent=n?`(${n} gewählt)`:""; };
  const box=$("#collection-picker");
  box.replaceChildren(...names.map(name=>{
    const label=document.createElement("label"), c=document.createElement("input");
    c.type="checkbox"; c.checked=chosen.some(x=>same(x,name));
    c.addEventListener("change",()=>{ const now=collectionsOf(field.value).filter(x=>!same(x,name)); if(c.checked) now.push(name); field.value=now.join("\n"); count(); });
    label.append(c,name); return label;
  }));
  if(!names.length) box.textContent="Lege zuerst unter „Sammlungen“ eine an.";
  count();
}
const today=()=>{ const d=new Date(); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`; };
let statYear=String(new Date().getFullYear());
const make=(tag,text,cls)=>{ const e=document.createElement(tag); if(text!==undefined) e.textContent=text; if(cls) e.className=cls; return e; };
function meter(label,done,target){
  const box=make("div",undefined,"meter"), bar=make("progress"); bar.max=target; bar.value=Math.min(done,target);
  box.append(make("p",`${label}: ${done} von ${target}${done>=target?" 🏆":""}`),bar); return box;
}
const SUGGESTIONS=[["12 Bücher vom SuB befreien",12],["5 Mafia-Romane",5],["3 Enemies-to-Lovers-Geschichten",3],["Eine Reihe komplett lesen",1],["3 Bücher mit Farbschnitt",3],["2 neue Autorinnen oder Autoren entdecken",2],["3 Hörbücher hören",3],["Ein Buch mit über 600 Seiten",1],["Jeden Monat ein Buch von der Wunschliste",12],["Ein Genre außerhalb der Komfortzone",1]];
const suggestions=()=>(data.suggestions ||= SUGGESTIONS.map(([title,target])=>({title,target})));
function editRow(item){
  const row=make("div",undefined,"challenge-row"), name=make("input"), goal=make("input");
  name.value=item.title; name.setAttribute("aria-label","Name der Challenge");
  goal.type="number"; goal.min="1"; goal.value=item.target; goal.setAttribute("aria-label",`Zielzahl für ${item.title}`);
  name.addEventListener("change",()=>{ const v=name.value.trim(); if(v){ item.title=v; save(); } else name.value=item.title; });
  goal.addEventListener("change",()=>{ const v=Number(goal.value); if(v>0){ item.target=v; save(); } else goal.value=item.target; });
  row.append(name,goal); return row;
}
function renderStats(){
  data.goals ||= {}; data.challenges ||= [];
  const now=new Date().getFullYear(), yearOf=b=>(b.finished||"").slice(0,4);
  const years=[...new Set([String(now),String(now-1),statYear,...data.books.map(yearOf),...data.challenges.map(c=>c.year),...Object.keys(data.goals)].filter(Boolean))].sort().reverse();
  $("#stat-year").replaceChildren(...years.map(y=>new Option(y,y))); $("#stat-year").value=statYear;
  const read=data.books.filter(b=>b.status==="Gelesen"&&yearOf(b)===statYear);
  const pages=read.reduce((s,b)=>s+(Number(b.pages)||0),0), goal=data.goals[statYear]||{};
  $("#goal-books").value=goal.books||"";
  const progress=$("#goal-progress"); progress.replaceChildren();
  if(Number(goal.books)>0) progress.append(meter("Bücher",read.length,Number(goal.books)));
  const mine=data.challenges.filter(c=>c.year===statYear), list=$("#challenge-list"); list.replaceChildren();
  if(!mine.length) list.append(make("p",`Noch keine Challenge für ${statYear}.`));
  mine.forEach(c=>{
    const card=make("article",undefined,"collection-card"), row=make("div",undefined,"scan");
    const step=(text,n)=>{ const b=make("button",text,"secondary-btn"); b.type="button"; b.addEventListener("click",()=>{ c.done=Math.max(0,c.done+n); save(); }); return b; };
    const del=make("button","Löschen","text-btn"); del.type="button";
    del.addEventListener("click",()=>{ if(del.dataset.sure){ data.challenges=data.challenges.filter(x=>x!==c); save(); } else { del.dataset.sure="1"; del.textContent="Wirklich löschen?"; } });
    row.append(step("−1",-1),step("+1",1),del); card.append(editRow(c),meter("Stand",c.done,c.target),row); list.append(card);
  });
  $("#suggestion-list").replaceChildren(...suggestions().map(t=>{
    const row=editRow(t), take=make("button","Übernehmen","text-btn"), del=make("button","Löschen","text-btn");
    take.type=del.type="button";
    const active=mine.some(c=>c.title===t.title); if(active){ take.textContent="✓ Dabei"; take.disabled=true; }
    take.addEventListener("click",()=>{ data.challenges.push({id:newId(),year:statYear,title:t.title,target:t.target,done:0}); save(); });
    del.addEventListener("click",()=>{ data.suggestions=suggestions().filter(x=>x!==t); save(); });
    row.append(take,del); return row;
  }));
  const sum=$("#year-summary"); sum.replaceChildren();
  const avg=key=>{ const v=read.map(b=>Number(b[key])).filter(Boolean); return v.length?(v.reduce((a,b)=>a+b,0)/v.length).toFixed(1).replace(".",","):"–"; };
  const top=values=>{ const n={}; values.filter(Boolean).forEach(v=>n[v]=(n[v]||0)+1); return Object.entries(n).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,v])=>`${k} (${v})`).join(", ")||"–"; };
  const grid=make("div",undefined,"stats");
  [["Gelesene Bücher",read.length],["Gelesene Seiten",pages],["Ø Sterne",avg("rating")],["Ø Spice 🌶️",avg("spice")],["Ø Tränen 💧",avg("tears")]].forEach(([l,v])=>{ const c=make("article",undefined,"stat-card"); c.append(make("span",l),make("strong",v)); grid.append(c); });
  sum.append(grid,
    make("p",`Lieblings-Autoren: ${top(read.map(b=>b.author))}`),
    make("p",`Häufigste Tropes: ${top(read.flatMap(b=>(b.tropes||"").split(",").map(t=>t.trim())))}`),
    make("p",`Formate: ${top(read.map(b=>b.format))}`));
  const months=["Jan","Feb","Mär","Apr","Mai","Jun","Jul","Aug","Sep","Okt","Nov","Dez"], counts=months.map((_,i)=>read.filter(b=>Number(b.finished.slice(5,7))===i+1).length), max=Math.max(1,...counts);
  const chart=make("div",undefined,"months");
  months.forEach((m,i)=>{ const col=make("div"), bar=make("i"); bar.style.height=`${counts[i]/max*80}px`; col.append(make("span",counts[i]||""),bar,make("small",m)); chart.append(col); });
  sum.append(chart);
  const titles=make("ul"); [...read].sort((a,b)=>a.finished.localeCompare(b.finished)).forEach(b=>titles.append(make("li",`${b.title}${b.author?" von "+b.author:""}`)));
  sum.append(read.length?titles:make("p",`Für ${statYear} ist noch kein Buch als gelesen eingetragen.`));
  const undated=data.books.filter(b=>b.status==="Gelesen"&&!b.finished).length;
  if(undated) sum.append(make("p",`${undated} gelesene Bücher haben noch kein Datum. Trag „Gelesen am“ ein, damit sie mitzählen.`));
}
const subBooks=()=>data.books.filter(b=>b.shelf==="library"&&b.status!=="Gelesen"&&collectionsOf(b.collection).some(n=>same(n,"SuB")));
function renderSub(){
  const books=subBooks(), filter=$("#sub-filter"), current=filter.value;
  filter.replaceChildren(new Option("Aus dem ganzen SuB",""),...data.collections.filter(c=>!same(c.name,"SuB")).map(c=>new Option(`Nur ${c.name}`,c.name)));
  filter.value=[...filter.options].some(o=>o.value===current)?current:"";
  $("#sub-count").textContent=`${books.length} ${books.length===1?"Buch wartet":"Bücher warten"} auf dich.`;
  $("#sub-result").replaceChildren();
  fillBooks("#sub-books",books,"Dein SuB ist leer","Tippe ein Buch aus deiner Bibliothek an und setz unter „Sammlungen“ den Haken bei „SuB“.","sub");
}
function render() {
  renderSub();
  renderStats();
  showTropeSettings();
  const owned = data.books.filter(b=>b.shelf==="library"), wishes=data.books.filter(b=>b.shelf==="wishlist");
  $("#owned-count").textContent=owned.length; $("#wish-count").textContent=wishes.length;
  $("#read-count").textContent=owned.filter(b=>b.status==="Gelesen").length;
  fillBooks("#recent-books",owned.slice(-4),"Dein Regal wartet auf Geschichten","Füge dein erstes Buch hinzu und beginne, deine persönliche Sammlung aufzubauen.","home");
  const match=(b,q)=>[b.title,b.author,b.series,b.tropes,b.isbn].join(" ").toLowerCase().includes(q.trim().toLowerCase());
  const q=$("#q-library").value, st=$("#f-status").value, ed=$("#f-edges").value, wq=$("#q-wishlist").value;
  const shown=owned.filter(b=>match(b,q)&&(!st||b.status===st)&&(!ed||b.edges===ed));
  const filtered=q||st||ed;
  fillBooks("#library-books",shown,filtered?"Kein Buch passt dazu":"Noch ist dein Regal leer",filtered?"Ändere die Suche oder die Filter.":"Hier erscheinen alle Bücher, die du besitzt.","library");
  fillBooks("#wishlist-books",wishes.filter(b=>match(b,wq)),wq?"Kein Wunsch passt dazu":"Platz für deine nächsten Obsessionen",wq?"Ändere die Suche.":"Merke dir Bücher, die bald bei dir einziehen sollen.","wishlist");
  document.querySelectorAll("[data-view-key]").forEach(el=>el.replaceChildren(viewSwitch(el.dataset.viewKey)));
  const list=$("#collection-list"); list.replaceChildren();
  if (!data.collections.length) { const p=document.createElement("p");p.style.color="var(--muted)";p.textContent="Erstelle deine erste Sammlung – zum Beispiel Dark Romance, Thriller oder Lieblingsbücher.";list.append(p); }
  data.collections.forEach(c=>{
    const mine=data.books.filter(b=>collectionsOf(b.collection).some(n=>same(n,c.name)));
    const el=document.createElement("details"); el.className="collection-card"; el.open=openCollections.has(c.name);
    const head=document.createElement("summary"); const h=document.createElement("h3"); h.textContent=c.name; const n=document.createElement("span"); n.textContent=`${mine.length} ${mine.length===1?"Buch":"Bücher"}`; head.append(h,n);
    const p=document.createElement("p"); p.textContent=c.description||"Deine persönliche Auswahl.";
    const grid=document.createElement("div"); grid.className="book-grid";
    const fill=()=>{ if(el.open) fillBooks(grid,mine,"Noch keine Bücher","Setz bei einem Buch unter „Sammlungen“ den Haken.","collections"); };
    el.addEventListener("toggle",()=>{ el.open?openCollections.add(c.name):openCollections.delete(c.name); fill(); });
    const del=document.createElement("button");del.className="text-btn";del.textContent="Sammlung löschen";
    del.addEventListener("click",()=>{if(confirm(`Sammlung „${c.name}“ löschen? Die Bücher bleiben erhalten.`)){data.collections=data.collections.filter(x=>x!==c);save();}});
    el.append(head,p,grid,del); list.append(el); fill(); });
  fillCollections();
}
const bookDialog=$("#book-dialog");
function openBook(shelf="library", book=null){
  const form=$("#book-form"); form.reset(); form.elements.cover.value=""; form.elements.tropes.value=""; $("#scan-status").textContent=""; editId=book?.id||null;
  form.elements.shelf.value=shelf; form.elements.collection.value=book?.collection||""; fillCollections(); $("#collection-box").open=false;
  if (book) Object.entries(book).forEach(([k,v])=>{ if(form.elements.namedItem(k)) form.elements.namedItem(k).value=v??""; });
  $("#dialog-title").textContent=book?"Buch bearbeiten":shelf==="wishlist"?"Wunsch hinzufügen":"Buch hinzufügen";
  $("#delete-book").classList.toggle("hidden",!book); showCover(); showTropes(); $(".tropes").open=false; bookDialog.showModal();
}
["#hero-add","#add-book-library"].forEach(s=>$(s).addEventListener("click",()=>openBook("library")));
$("#add-wish").addEventListener("click",()=>openBook("wishlist"));
$("#book-form").addEventListener("submit",e=>{
  e.preventDefault();
  const book=Object.fromEntries(new FormData(e.target));
  for (const k in book) book[k]=book[k].trim();
  book.id=editId||newId();
  const before=[...data.books];
  const i=data.books.findIndex(b=>b.id===book.id);
  if (i<0) data.books.push(book); else data.books[i]=book;
  if (save()) bookDialog.close(); else { data.books=before; $("#scan-status").textContent="Der Speicher ist voll. Entferne ein eigenes Cover und versuch es noch einmal."; $("#scan-status").scrollIntoView(); }
});
$("#delete-book").addEventListener("click",()=>{ if(confirm("Dieses Buch wirklich löschen?")){data.books=data.books.filter(b=>b.id!==editId);bookDialog.close();save();} });
document.querySelectorAll("[data-close]").forEach(el=>el.addEventListener("click",()=>el.closest("dialog").close()));
$("#export-data").addEventListener("click",()=>{
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:"application/json"}));
  a.download=`buecherwelt-sicherung-${new Date().toISOString().slice(0,10)}.json`; a.click();
});
$("#import-data").addEventListener("change",async e=>{
  const file=e.target.files[0]; if(!file) return;
  try {
    const next=JSON.parse(await file.text());
    if(!Array.isArray(next.books)||!Array.isArray(next.collections)) throw new Error();
    if(confirm("Die aktuellen Daten durch die Sicherung ersetzen?")){data=next; data.settings ||= {name:"",mode:"dark",accent:"violet"}; if(save()){ applySettings(); alert("Sicherung geladen."); } else alert("Der Speicher reicht nicht aus.");}
  } catch { alert("Diese Datei ist keine gültige Sicherung."); }
  e.target.value="";
});
const importKey=t=>String(t||"").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/\(.*?\)/g,"").replace(/\s*:\s*roman\b/g,"").replace(/[^a-z0-9]+/g,"");
const sameBook=(a,b)=>{ if(importKey(a.title)!==importKey(b.title)) return false; const x=importKey(a.author),y=importKey(b.author); const last=v=>importKey(String(v||"").split(",")[0].trim().split(/\s+/).pop()); return !x||!y||x.includes(last(b.author))||y.includes(last(a.author)); };
function mergeBooks(incoming){
  const next=JSON.parse(JSON.stringify(data)); let added=0,moved=0,skipped=0;
  for(const b of incoming){
    if(!b||!String(b.title||"").trim()) continue;
    const owned=next.books.find(o=>o.shelf==="library"&&sameBook(o,b));
    if(owned){skipped++;continue;}
    const wish=next.books.find(o=>o.shelf==="wishlist"&&sameBook(o,b));
    if(wish){
      for(const [k,v] of Object.entries(b)) if(v&&!wish[k]) wish[k]=v;
      wish.shelf="library"; wish.status=b.status;
      wish.collection=[...new Set([...collectionsOf(wish.collection),...collectionsOf(b.collection)])].join("\n");
      moved++;
    } else { next.books.push({...b,id:newId(),shelf:"library"}); added++; }
    for(const name of collectionsOf(b.collection)) if(!next.collections.some(c=>c.name===name)) next.collections.push({name,description:""});
  }
  return {next,added,moved,skipped};
}
$("#import-books").addEventListener("change",async e=>{
  const file=e.target.files[0]; if(!file) return;
  try {
    const list=JSON.parse(await file.text());
    if(list.mpbImport!==1||!Array.isArray(list.books)) throw new Error();
    const {next,added,moved,skipped}=mergeBooks(list.books);
    if(!added&&!moved) alert("Nichts zu tun: Alle Bücher sind schon in deiner Bibliothek.");
    else if(confirm(`${added} Bücher neu hinzufügen, ${moved} von der Wunschliste in die Bibliothek verschieben, ${skipped} schon vorhandene überspringen?`)){
      const old=data; data=next;
      if(save()) alert("Fertig. Deine Bücher wurden hinzugefügt."); else { data=old; render(); alert("Der Speicher reicht nicht aus. Es wurde nichts geändert."); }
    }
  } catch { alert("Diese Datei ist keine Bücherliste."); }
  e.target.value="";
});
const collectionDialog=$("#collection-dialog");
$("#add-collection").addEventListener("click",()=>{$("#collection-form").reset();collectionDialog.showModal();});
$("#collection-form").addEventListener("submit",e=>{e.preventDefault();const f=new FormData(e.target);data.collections.push({name:f.get("name").trim(),description:f.get("description").trim()});collectionDialog.close();save();});
const DEFAULT_TROPES=["Age Gap","Alphaheld","Anti-Held","Arranged Marriage","Badboy","Best Friend's Brother","Billionaire","Bodyguard","Boss und Angestellte","Brother's Best Friend","Bully Romance","Captive Romance","College Romance","Cult","Dad's Best Friend","Enemies to Lovers","Fake Dating","Forbidden Love","Forced Marriage","Forced Proximity","Friends to Lovers","Gothic Romance","Grumpy x Sunshine","He Falls First","Hidden Identity","Kidnapping","Mafia","Masked Man","Monster Romance","Morally Grey","MC Romance","Obsession","One Bed","Possessive Hero","Psychological Thriller","Rache","Reverse Harem","Royal Romance","Second Chance","Secret Society","Serienkiller","Slow Burn","Sports Romance","Stalker","Stepsiblings","Stockholm-Syndrom","Taboo","Touch Her and Die","Vampire","Villain Gets the Girl","Who Did This to You","Why Choose"];
const TROPE_INFO={"Age Gap": "Zwischen den beiden liegt ein großer Altersunterschied.", "Alphaheld": "Ein sehr dominanter, selbstbewusster Held, der gern die Führung übernimmt.", "Anti-Held": "Die Hauptfigur handelt oft eigennützig oder skrupellos, statt klassisch heldenhaft zu sein.", "Arranged Marriage": "Die Ehe wird von Familien oder anderen arrangiert, meist aus Macht, Geld oder Frieden.", "Badboy": "Rebellisch, verrufen und eigentlich keine gute Wahl, aber sehr anziehend.", "Best Friend's Brother": "Liebe zum Bruder der besten Freundin.", "Billionaire": "Eine der Hauptfiguren ist extrem reich, oft mit viel Macht.", "Bodyguard": "Eine Figur soll die andere beschützen und sie kommen sich dabei näher.", "Boss und Angestellte": "Beziehung am Arbeitsplatz mit Machtgefälle.", "Brother's Best Friend": "Liebe zum besten Freund des Bruders.", "Bully Romance": "Eine Figur schikaniert die andere, und daraus entwickelt sich eine Anziehung.", "Captive Romance": "Eine Figur wird gefangen gehalten, und zwischen ihr und der anderen entsteht eine Bindung.", "College Romance": "Die Geschichte spielt an einer Universität.", "Cult": "Eine Sekte mit strengen Regeln und Kontrolle spielt eine zentrale Rolle.", "Dad's Best Friend": "Liebe zum besten Freund des Vaters, meist unter Erwachsenen mit großem Altersunterschied.", "Enemies to Lovers": "Aus Feinden werden Liebende.", "Fake Dating": "Zwei spielen ein Paar, und die Gefühle werden echt.", "Forbidden Love": "Die Beziehung ist verboten, etwa durch Regeln, Familie oder Stellung.", "Forced Marriage": "Mindestens eine Figur wird gegen ihren Willen zur Ehe gezwungen.", "Forced Proximity": "Die beiden müssen auf engem Raum zusammen sein und können sich nicht aus dem Weg gehen.", "Friends to Lovers": "Aus Freundschaft wird Liebe.", "Gothic Romance": "Düstere Liebesgeschichte mit alten Gemäuern, Geheimnissen und unheimlicher Stimmung.", "Grumpy x Sunshine": "Eine Figur ist mürrisch, die andere fröhlich und offen.", "He Falls First": "Er verliebt sich zuerst.", "Hidden Identity": "Eine Figur verheimlicht, wer sie wirklich ist.", "Kidnapping": "Eine Entführung setzt die Geschichte in Gang oder prägt sie.", "Mafia": "Die Geschichte spielt in der Welt des organisierten Verbrechens.", "Masked Man": "Eine geheimnisvolle Figur trägt eine Maske.", "Monster Romance": "Liebe zu einem nicht menschlichen Wesen.", "Morally Grey": "Die Figur ist weder eindeutig gut noch böse und überschreitet Grenzen.", "MC Romance": "MC steht für Motorcycle Club: Liebe im Umfeld eines Motorradclubs.", "Obsession": "Eine Figur ist geradezu besessen von der anderen.", "One Bed": "Es gibt nur ein Bett, und beide müssen es sich teilen.", "Possessive Hero": "Er ist sehr besitzergreifend und eifersüchtig.", "Psychological Thriller": "Spannung durch Manipulation, Täuschung und seelische Abgründe.", "Rache": "Ein Racheplan treibt die Handlung an.", "Reverse Harem": "Eine Frau hat Beziehungen mit mehreren Männern.", "Royal Romance": "Liebe an einem Königshof oder mit Adligen.", "Second Chance": "Ein früheres Paar bekommt eine zweite Chance.", "Secret Society": "Ein Geheimbund steht im Mittelpunkt.", "Serienkiller": "Eine wichtige Figur ist ein Serienmörder.", "Slow Burn": "Die Beziehung entwickelt sich sehr langsam.", "Sports Romance": "Mindestens eine Figur ist im Leistungssport.", "Stalker": "Eine Figur verfolgt und beobachtet die andere heimlich.", "Stepsiblings": "Liebe zwischen Stiefgeschwistern, die nicht blutsverwandt sind.", "Stockholm-Syndrom": "Eine gefangene Figur entwickelt Zuneigung zu dem, der sie festhält.", "Taboo": "Die Beziehung bricht ein gesellschaftliches Tabu.", "Touch Her and Die": "Wer ihr etwas antut, bekommt es mit ihm zu tun: extremer Beschützerinstinkt.", "Vampire": "Vampire spielen eine zentrale Rolle.", "Villain Gets the Girl": "Am Ende bekommt der Bösewicht die Frau, nicht der Held.", "Who Did This to You": "Er sieht, dass sie verletzt wurde, und will wissen, wer es war.", "Why Choose": "Die Hauptfigur muss sich nicht entscheiden und bleibt mit mehreren zusammen."};
const tropeInfo=t=>(data.settings.tropeInfo||{})[t] ?? TROPE_INFO[t] ?? "";
const setInfo=(t,v)=>(data.settings.tropeInfo ||= {})[t]=v;
const openInfo=new Set();
const tropeList=()=>(data.settings.tropes ||= [...DEFAULT_TROPES]);
const split=v=>(v||"").split(",").map(t=>t.trim()).filter(Boolean);
const clean=v=>v.replace(/,/g," ").trim();
function showTropes(){
  const field=$("#book-form").elements.tropes, chosen=split(field.value), box=$("#trope-picker");
  const all=[...new Set([...tropeList(),...chosen])].sort((a,b)=>a.localeCompare(b,"de"));
  box.replaceChildren(...all.map(t=>{
    const label=document.createElement("label"), c=document.createElement("input");
    c.type="checkbox"; c.checked=chosen.includes(t);
    c.addEventListener("change",()=>{ const now=split(field.value).filter(x=>x!==t); if(c.checked) now.push(t); field.value=now.join(", "); $("#trope-count").textContent=now.length?`(${now.length} gewählt)`:""; });
    label.append(c,t); return label;
  }));
  $("#trope-count").textContent=chosen.length?`(${chosen.length} gewählt)`:"";
}
function showTropeSettings(){
  const list=$("#trope-list"), scroll=list.scrollTop, q=$("#trope-search").value.trim().toLowerCase();
  $("#trope-total").textContent=`(${tropeList().length})`;
  list.replaceChildren(...tropeList().filter(t=>t.toLowerCase().includes(q)).sort((a,b)=>a.localeCompare(b,"de")).map(old=>{
    const row=document.createElement("div"), input=document.createElement("input"), del=document.createElement("button");
    row.className="trope-row"; input.value=old; input.setAttribute("aria-label",`Trope ${old} umbenennen`);
    del.type="button"; del.className="text-btn"; del.textContent="Löschen";
    input.addEventListener("change",()=>{
      const next=clean(input.value);
      if(!next) { input.value=old; return; }
      setInfo(next,tropeInfo(next)||tropeInfo(old));
      if(openInfo.delete(old)) openInfo.add(next);
      data.settings.tropes=[...new Set(tropeList().map(t=>t===old?next:t))];
      data.books.forEach(b=>{ if(split(b.tropes).includes(old)) b.tropes=[...new Set(split(b.tropes).map(t=>t===old?next:t))].join(", "); });
      save();
    });
    del.addEventListener("click",()=>{ data.settings.tropes=tropeList().filter(t=>t!==old); save(); });
    const info=document.createElement("button"), text=document.createElement("textarea"), item=document.createElement("div");
    info.type="button"; info.className="info-btn"; info.textContent="i"; info.setAttribute("aria-label",`Beschreibung zu ${old}`); info.setAttribute("aria-expanded",openInfo.has(old));
    text.value=tropeInfo(old); text.rows=3; text.placeholder="Noch keine Beschreibung. Hier kannst du eine eintragen."; text.setAttribute("aria-label",`Beschreibung von ${old}`); text.className=openInfo.has(old)?"":"hidden";
    info.addEventListener("click",()=>{ const open=!openInfo.delete(old); if(open) openInfo.add(old); text.classList.toggle("hidden",!open); info.setAttribute("aria-expanded",open); });
    text.addEventListener("change",()=>{ setInfo(old,text.value.trim()); save(); });
    row.append(input,del,info); item.append(row,text); return item;
  }));
  list.scrollTop=scroll;
}
$("#trope-search").addEventListener("input",showTropeSettings);
$("#trope-form").addEventListener("submit",e=>{
  e.preventDefault(); const name=clean($("#trope-new").value); if(!name) return;
  if(!tropeList().some(t=>t.toLowerCase()===name.toLowerCase())) tropeList().push(name);
  $("#trope-new").value=""; save();
});
data.settings ||= {name:"",mode:"dark",accent:"violet"};
function applySettings(){
  Object.entries(data.images||{}).forEach(([n,src])=>document.documentElement.style.setProperty(`--${n}`,`url("${src}")`));
  const s=data.settings ||= {name:"",mode:"dark",accent:"violet"};
  document.documentElement.dataset.mode=s.mode; document.documentElement.dataset.accent=s.accent;
  document.documentElement.dataset.motif=s.motif||="skull"; $("#set-motif").value=s.motif;
  document.documentElement.dataset.bg=s.bg||="night"; $("#set-bg").value=s.bg;
  $("#set-shop").value=s.shop||="thalia"; $("#set-name").value=s.name; $("#set-mode").value=s.mode; $("#set-accent").value=s.accent;
  document.querySelector(".eyebrow").textContent=s.name?`${s.name.toUpperCase()}S LESE-REFUGIUM`:"DEIN PRIVATES LESE-REFUGIUM";
}
["name","mode","accent","bg","motif","shop"].forEach(k=>$(`#set-${k}`).addEventListener("change",e=>{data.settings[k]=e.target.value.trim();save();applySettings();}));
applySettings();
const quotes=["Manche Geschichten erwachen erst bei Mondschein.","Nur noch ein Kapitel, flüsterte die Nacht.","Zwischen Dornen blühen die schönsten Geschichten.","Wer liest, hat keine Angst vor der Dunkelheit.","Mein Herz gehört den Schurken mit guter Hintergrundgeschichte.","Der Stapel ungelesener Bücher ist unsterblich."];
$("#quote").textContent=quotes[Math.floor(Math.random()*quotes.length)];

const status=t=>$("#scan-status").textContent=t;
async function lookup(){
  const f=$("#book-form").elements, isbn=f.isbn.value.replace(/[^0-9Xx]/g,"");
  if(isbn.length!==10&&isbn.length!==13) return status("Bitte eine ISBN mit 10 oder 13 Stellen eingeben.");
  status("Suche Buchdaten …"); let found=null, failed=0;
  const person=n=>n.replace(/\[.*?\]/g,"").trim().split(", ").reverse().join(" ");
  const tidy=t=>t.replace(/[\u0098\u009c]/g,"").split(" / ")[0].split(" : ")[0].trim();
  // 1. Deutsche Nationalbibliothek
  try {
    const r=await fetch(`https://services.dnb.de/sru/dnb?version=1.1&operation=searchRetrieve&query=num%3D${isbn}&recordSchema=oai_dc`); if(!r.ok) throw 0;
    const xml=new DOMParser().parseFromString(await r.text(),"text/xml");
    const get=n=>[...xml.getElementsByTagName("record")[0]?.getElementsByTagName("dc:"+n)||[]].map(e=>e.textContent);
    const title=get("title")[0];
    if(title){
      const people=get("creator"), authors=people.filter(p=>p.includes("[Verfasser"));
      found={title:tidy(title),author:(authors.length?authors:people).map(person).join(", "),pages:get("format").join(" ").match(/(\d+)\s*(Seiten|S\.)/)?.[1]||""};
    }
  } catch { failed++; }
  // 2. Open Library als Ersatz
  if(!found) try {
    const r=await fetch(`https://openlibrary.org/api/books?bibkeys=ISBN:${isbn}&format=json&jscmd=data`); if(!r.ok) throw 0;
    const v=(await r.json())[`ISBN:${isbn}`];
    if(v) found={title:v.title,author:v.authors?.map(a=>a.name).join(", "),pages:v.number_of_pages||""};
  } catch { failed++; }
  if(!found) return status(failed?"Abruf nicht möglich. Prüfe deine Verbindung oder versuch es später.":"Zu dieser ISBN wurde nichts gefunden. Bitte trag die Daten selbst ein.");
  // Cover, falls Open Library eines hat
  const url=`https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`;
  if(await new Promise(res=>{const i=new Image();i.onload=()=>res(true);i.onerror=()=>res(false);i.src=url;})) found.cover=url;
  for(const k in found) if(found[k] && !(k==="cover" && f.cover.value.startsWith("data:"))) f[k].value=found[k];
  showCover();
  status(f.cover.value?"Daten übernommen. Bitte kurz prüfen und speichern.":"Daten übernommen. Kein Cover gefunden, du kannst es selbst fotografieren.");
}
$("#lookup-btn").addEventListener("click",lookup);
let stream=null;
function stopScan(){ stream?.getTracks().forEach(t=>t.stop()); stream=null; $("#scan-video").classList.add("hidden"); }
bookDialog.addEventListener("close",stopScan);
$("#scan-btn").addEventListener("click",async()=>{
  if(stream) return;
  if(!("BarcodeDetector" in window)) return status("Dieser Browser kann nicht scannen. Tippe die ISBN ein oder nutze Chrome auf dem Handy.");
  try {
    const detector=new BarcodeDetector({formats:["ean_13"]}), video=$("#scan-video");
    const s=await navigator.mediaDevices.getUserMedia({video:{facingMode:"environment"}});
    if(!bookDialog.open||stream) return s.getTracks().forEach(t=>t.stop());
    stream=s; video.srcObject=s; video.classList.remove("hidden"); await video.play();
    status("Halte den Strichcode auf der Rückseite vor die Kamera.");
    while(stream===s){
      const hit=(await detector.detect(video)).find(c=>/^97[89]/.test(c.rawValue));
      if(hit){ $("#book-form").elements.isbn.value=hit.rawValue; stopScan(); return lookup(); }
      await new Promise(r=>setTimeout(r,250));
    }
  } catch { stopScan(); status("Die Kamera konnte nicht genutzt werden. Erlaube den Zugriff oder tippe die ISBN ein."); }
});
function showCover(){ const src=$("#book-form").elements.cover.value, img=$("#cover-preview"); img.classList.toggle("hidden",!src); $("#remove-cover").classList.toggle("hidden",!src); if(src) img.src=src; }
$("#remove-cover").addEventListener("click",()=>{ $("#book-form").elements.cover.value=""; showCover(); });
document.querySelectorAll(".photo").forEach(input=>input.addEventListener("change",async()=>{
  const file=input.files[0]; input.value=""; if(!file) return;
  try {
    const bmp=await createImageBitmap(file), scale=Math.min(1,480/Math.max(bmp.width,bmp.height));
    const c=document.createElement("canvas"); c.width=Math.round(bmp.width*scale); c.height=Math.round(bmp.height*scale);
    c.getContext("2d").drawImage(bmp,0,0,c.width,c.height);
    $("#book-form").elements.cover.value=c.toDataURL("image/jpeg",0.75); showCover();
  } catch { $("#scan-status").textContent="Dieses Bild konnte nicht gelesen werden. Bitte wähle ein anderes."; }
}));
["#q-library","#q-wishlist","#f-status","#f-edges"].forEach(s=>$(s).addEventListener("input",render));
[["#owned-count","library",""],["#wish-count","wishlist",""],["#read-count","library","Gelesen"]].forEach(([id,view,st])=>{
  const card=$(id).closest(".stat-card"); card.tabIndex=0; card.setAttribute("role","button");
  const go=()=>{ $("#q-library").value=""; $("#q-wishlist").value=""; $("#f-status").value=st; $("#f-edges").value=""; render(); showView(view); window.scrollTo(0,0); };
  card.addEventListener("click",go);
  card.addEventListener("keydown",e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); go(); } });
});
// Klick neben ein Fenster schließt es
document.querySelectorAll("dialog").forEach(d=>{
  const outside=e=>{ const r=d.getBoundingClientRect(); return e.target===d && (e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom); };
  let startedOutside=false;
  d.addEventListener("pointerdown",e=>startedOutside=outside(e));
  d.addEventListener("click",e=>{ if(startedOutside&&outside(e)) d.close(); startedOutside=false; });
});
$("#book-form").elements.status.addEventListener("change",e=>{ const f=$("#book-form").elements.finished; if(e.target.value==="Gelesen"&&!f.value) f.value=today(); });
$("#stat-year").addEventListener("change",e=>{ statYear=e.target.value; renderStats(); });
$("#goal-books").addEventListener("change",e=>{ (data.goals[statYear]||={}).books=Number(e.target.value)||0; save(); });
$("#challenge-form").addEventListener("submit",e=>{
  e.preventDefault(); const title=$("#challenge-title").value.trim(), target=Number($("#challenge-target").value);
  if(!title||!(target>0)) return;
  data.challenges.push({id:newId(),year:statYear,title,target,done:0}); e.target.reset(); save();
});
// Sammlung „SuB“ einmalig anlegen
if(!data.subCreated){ if(!data.collections.some(c=>same(c.name,"SuB"))) data.collections.push({name:"SuB",description:"Mein Stapel ungelesener Bücher."}); data.subCreated=true; save(); }
$("#sub-random").addEventListener("click",()=>{
  const pick=$("#sub-filter").value, out=$("#sub-result");
  const pool=subBooks().filter(b=>!pick||collectionsOf(b.collection).some(n=>same(n,pick)));
  if(!pool.length) return out.replaceChildren(make("p",pick?`In deinem SuB ist kein Buch aus „${pick}“.`:"Dein SuB ist leer."));
  const last=out.dataset.last, choices=pool.length>1?pool.filter(b=>b.id!==last):pool;
  const book=choices[Math.floor(Math.random()*choices.length)]; out.dataset.last=book.id;
  const card=bookCard(book); card.classList.add("picked");
  out.replaceChildren(make("p","Das Schicksal hat gewählt:"),card);
});
if ("serviceWorker" in navigator && location.protocol.startsWith("http")) navigator.serviceWorker.register("./sw.js").catch(()=>{});
render();
