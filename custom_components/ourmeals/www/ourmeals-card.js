(()=>{
"use strict";
if (customElements.get("ourmeals-card")) return;
const esc = v => String(v ?? "").replaceAll("&","&amp;").replaceAll("<","&lt;")
  .replaceAll(">","&gt;").replaceAll('"',"&quot;").replaceAll("'","&#39;");
const id = () => Array.from(crypto.getRandomValues(new Uint8Array(16)),
  n => n.toString(16).padStart(2,"0")).join("");
const dateAt = (date, offset) => new Date(Date.parse(date+"T12:00:00Z")+86400000*offset).toISOString().slice(0,10);
const weekday = date => new Date(date+"T12:00:00Z").getUTCDay() || 7;
const checked = b => b ? "checked" : "";
const opt = (v, text, sel) => `<option value="${esc(v)}" ${sel?"selected":""}>${esc(text)}</option>`;
const btn = (act, text, data="", cls="") =>
  `<button type="button" class="${cls}" data-act="${act}" data-key="${esc(data)}">${text}</button>`;
const css = `
:host{display:block;scroll-margin-top:70px;color:var(--primary-text-color);--sub:var(--secondary-text-color,#657681);
--line:var(--divider-color,#8884);--accent:var(--primary-color,#007baa);--wash:color-mix(in srgb,var(--accent) 12%,transparent)}
*{box-sizing:border-box;min-width:0;overflow-wrap:anywhere}
ha-card{display:block;padding:16px;container-type:inline-size}
h2,h3,p{margin:0}h2{font-size:21px;font-weight:500;line-height:1.3}
h3{font-size:16px;font-weight:500}small,.muted{color:var(--sub);font-size:13px}
button,input,select{font:inherit;color:inherit;min-height:42px}
button{border:0;border-radius:12px;padding:7px 11px;background:transparent;color:var(--accent);cursor:pointer}
button:hover,.soft{background:var(--wash)}button:disabled{opacity:.5;cursor:default}
.primary,.primary:hover{background:var(--accent);color:var(--text-primary-color,white)}
input:not([type=checkbox]),select{display:block;border:1px solid var(--line);border-radius:9px;
background:var(--card-background-color,#fff);padding:8px;width:100%;margin:4px 0;font-size:16px}
input[type=checkbox]{width:19px;height:19px;min-height:0;accent-color:var(--accent);margin:0}
label{display:block}.flex,.bar,.person,.check{display:flex;align-items:center;gap:7px;flex-wrap:wrap}
.check{min-height:42px}.bar,.person{justify-content:space-between}
.stack{display:grid;gap:12px}.bar{gap:4px}.line{padding:10px 0;border-bottom:1px solid var(--line)}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(158px,100%),1fr));gap:7px}
.day{display:grid;grid-template-columns:76px 1fr;gap:5px;border-top:1px solid var(--line);padding:10px 0}
.today{color:var(--accent);font-weight:600}.slot{padding:9px;background:var(--secondary-background-color,#8881);border-radius:12px}
.meal{display:block;margin-top:5px;background:var(--card-background-color,#fff);text-align:left;color:inherit;width:100%}
.meal small{display:block;margin-top:4px}.cancelled{text-decoration:line-through;color:var(--sub)}
.add{width:100%;text-align:left;padding:6px}.stars{display:inline-flex}
.stars button{font-size:26px;padding:0;width:40px;color:var(--sub)}.stars .lit{color:var(--warning-color,#cc8600)}
.box{padding:11px;border:1px solid var(--line);border-radius:14px}.warn{color:var(--error-color,#c44)}
.brand{width:34px;height:34px;border-radius:50%;flex:none}
textarea{resize:vertical;display:block;width:100%;margin:7px 0;font:inherit;font-size:16px;
  padding:10px;color:inherit;background:var(--card-background-color,#fff);border:1px solid var(--line);border-radius:9px}
.library .bar>div:first-child{flex:1 1 155px}
.library .bar{gap:4px}.library button{padding-inline:8px}
.library strong{display:block}.library [role=status]{font-weight:500}
.library .filters{justify-content:space-between}
.library .filters input[type=search]{flex:1 1 140px}
.library .line:last-child{border-bottom:0}
.chip{padding:3px 6px;background:var(--wash);border-radius:6px}.suggest{width:100%;text-align:left}
[hidden]{display:none!important}summary{cursor:pointer;padding:9px 0}details{border-bottom:1px solid var(--line)}
@container(max-width:480px){.day{grid-template-columns:1fr}.grid{grid-template-columns:1fr}
.slot{padding:8px}.day>strong{display:flex;gap:7px}button{min-height:44px}.stars button{width:42px}}
`;

class OurMeals extends HTMLElement {
  constructor(){
    super();
    this.attachShadow({mode:"open"});
    this.shadowRoot.innerHTML=`<style>${css}</style><ha-card><div role="alert" class="warn"></div><main></main></ha-card>`;
    this.main=this.shadowRoot.querySelector("main");
    this.main.addEventListener("click", e=>{
      const b=e.target.closest("button");
      if(b && !this.busy) this.act(b.dataset.act,b.dataset.key).then(()=>{
        if(["add","edit","stats","settings","suggest","back","eaten","planned","cancelled","accept","apply","library"].includes(b.dataset.act)
          && this.getBoundingClientRect().top<0) this.scrollIntoView({block:"start"});
      }).catch(err=>this.error(err));
    });
    this.main.addEventListener("input", e=>this.input(e.target));
    this.page="plan";
  }
  static getConfigElement(){return document.createElement("ourmeals-editor")}
  static getStubConfig(){return {title:"ourMeals"}}
  getCardSize(){return 10}
  setConfig(config){
    this.config=config;
    if(this.data && this.page==="plan") this.render();
  }
  set hass(hass){
    const changed=this._hass?.connection!==hass.connection;
    this._hass=hass;
    const entity=hass.states[this.config?.entity || "sensor.ourmeals"];
    const mark=entity?.last_updated;
    if(!this.data || changed || this.mark!==mark){
      this.mark=mark;
      if(this.isConnected && this.page==="plan" && !this.busy) this.load();
    }
  }
  connectedCallback(){
    if(this._hass && this.page==="plan") this.load();
    clearInterval(this.timer);
    this.timer=setInterval(()=>{if(this.page==="plan" && !this.busy && !document.hidden) this.load()},60000);
  }
  disconnectedCallback(){clearInterval(this.timer)}
  get de(){return (this.config?.language || this._hass?.language || "en").startsWith("de")}
  t(de,en){return this.de?de:en}
  get admin(){return !!this._hass.user?.is_admin}
  find(sel){return this.main.querySelector(sel)}
  all(sel){return [...this.main.querySelectorAll(sel)]}
  date(iso,long=false){
    return new Date(iso+"T12:00:00Z").toLocaleDateString(this.de?"de-DE":"en-GB",
      {weekday:long?"short":undefined,day:"2-digit",month:"short",timeZone:"UTC"});
  }
  score(n){return n==null?"—":n.toLocaleString(this.de?"de-DE":"en-GB",{minimumFractionDigits:1,maximumFractionDigits:1})+" ★"}
  dish(key){return this.data.dishes.find(d=>d.id===key)?.name || ""}
  getSlot(key){return this.data.slots.find(s=>s.id===key)}
  status(s){return {planned:this.t("Geplant","Planned"),eaten:this.t("Gegessen","Eaten"),
    cancelled:this.t("Ausgefallen","Cancelled")}[s]}
  async request(action, args={}){
    const command={action,revision:this.data?.revision,week:this.data?.week,...args};
    if(!command.week) delete command.week;
    return this._hass.callWS({type:"ourmeals/request",command});
  }
  error(err){
    const messages={
      conflict:this.t("Anderswo geändert. Zurückgehen und neu öffnen.","Changed elsewhere. Go back and reopen."),
      denied:this.t("Keine Berechtigung.","Permission denied."),
      duplicate:this.t("Name oder Gericht bereits vorhanden.","Duplicate name or dish."),
      archived:this.t("Gericht ist archiviert. Unter Gerichte → Archiv wiederherstellen.","Dish archived. Restore it under Dishes → Archive."),
      batch:this.t("Bitte 1 bis 1.000 Namen eintragen.","Enter between 1 and 1,000 names."),
      dish_name:this.t("Bitte pro Gericht 1 bis 100 Zeichen eingeben.","Enter 1 to 100 characters per dish."),
      future:this.t("Dieses Essen liegt in der Zukunft.","That meal is in the future."),
      invalid:this.t("Eingaben, Teilnehmer und verwendete Einträge prüfen.","Check fields, participants and entries in use."),
      offline:this.t("Integration nicht geladen.","Integration not loaded."),
      version:this.t("Unbekannte Datenversion.","Unsupported data version.")
    };
    this.shadowRoot.querySelector('[role=alert]').textContent=messages[err.code]||this.t("Aktion fehlgeschlagen. Bitte erneut versuchen.","Action failed. Please retry.");
    if(!this.data) this.main.innerHTML=btn("back",this.t("Neu laden","Reload"));
  }
  async load(week=this.data?.week){
    if(this.busy || !this._hass) return;
    this.busy=true;
    try{
      const data=await this.request("view",{week});
      if(this.page==="plan"){this.data=data;this.render()}
    }catch(err){this.error(err)}finally{this.busy=false}
  }
  async commit(action,args){
    this.busy=true;
    try{
      this.data=await this.request(action,args);
      this.page="plan";this.render();
    }finally{this.busy=false}
  }
  render(){
    this.shadowRoot.querySelector('[role=alert]').textContent="";
    const title={plan:this.config?.title||"ourMeals",edit:this.t("Mahlzeit","Meal"),
      settings:this.t("Einstellungen","Settings"),stats:this.t("Statistik","Statistics"),
      library:this.t("Gerichte","Dishes"),preview:this.t("Wochenvorschlag","Week suggestions")}[this.page];
    this.main.innerHTML=`<div class="stack"><div class="bar"><div class="flex">
      <img class="brand" alt="" src="/ourmeals-static/icon.png?v=0.1.1"><h2>${esc(title)}</h2></div>
      <div class="flex">${this.page==="plan"?btn("library",this.t("Gerichte","Dishes"))+btn("stats",this.t("Statistik","Statistics"))+
        (this.admin?btn("settings",this.t("Einstellungen","Settings")):""):btn("back",this.t("‹ Zurück","‹ Back"))}
      </div></div>${this[this.page]()}</div>`;
  }
  plan(){
    const {today,week,slots,meals,people}=this.data;
    const end=dateAt(week,6), dates=Array.from({length:7},(_,i)=>dateAt(week,i));
    const days=dates.map((iso,i)=>{
      const active=slots.filter(s=>s.days.includes(i+1)||meals.some(m=>m.slot===s.id&&m.date===iso))
        .sort((a,b)=>a.time.localeCompare(b.time));
      if(!active.length) return "";
      return `<div class="day"><strong class="${iso===today?"today":""}">${this.date(iso,true)}
        ${iso===today?this.t("Heute","Today"):""}</strong><div class="grid">${active.map(s=>{
        const list=meals.filter(m=>m.date===iso&&m.slot===s.id);
        return `<section class="slot"><div class="bar"><strong>${esc(s.name)}</strong><small>${s.time}</small></div>
          ${list.map(m=>{
            const names=people.filter(p=>p.id in m.votes).map(p=>p.name);
            const rated=Object.values(m.votes).filter(Boolean);
            const score=rated.length?this.score(rated.reduce((a,b)=>a+b)/rated.length):"";
            return btn("edit",`<strong class="${m.status}">${esc(this.dish(m.dish))}</strong>
              <small>${names.length===people.length?this.t("Alle","Everyone"):esc(names.join(", "))}</small>
              <small>${m.status==="eaten"?"✓ ":""}${this.status(m.status)} ${score}</small>`,m.id,"meal");
          }).join("")}
          ${s.days.includes(i+1)?btn("add","＋ "+this.t("Gericht","Dish"),iso+"|"+s.id,"add"):""}</section>`;
      }).join("")}</div></div>`;
    }).join("");
    return `<div class="bar">${btn("prev","‹ "+this.t("Zurück","Prev"))}<strong>${this.date(week)} – ${this.date(end)} ${end.slice(0,4)}</strong>
      ${btn("next",this.t("Weiter","Next")+" ›")}</div>
      <div class="bar">${btn("today",this.t("Diese Woche","This week"))}
      ${btn("suggest",this.t("Freie Mahlzeiten füllen","Suggest meals"),"","soft")}</div><div>${days}</div>`;
  }
  preview(){
    if(!this.picks.length) return `<p>${this.t("Keine passenden Gerichte. Prüfe freie Mahlzeiten, die Wiederholungspause und deinen Vorrat an Gerichten.","No matches. Check free slots, repeat interval and dish list.")}</p>`;
    return this.picks.map((p,i)=>`<label class="check box"><input type="checkbox" class="pick" value="${i}" checked>
      <span>${this.date(p.date,true)} · ${esc(this.getSlot(p.slot).name)}<br><strong>${esc(this.dish(p.dish))}</strong><br>
      <small>${this.t("Bewertung der Gruppe","Group rating")} ${this.score(p.average)} · ${p.last?this.t("Zuletzt","Last")+" "+p.last:this.t("Neu","New")}</small></span></label>`).join("")+
      `<div class="bar">${btn("suggest",this.t("Neu würfeln","Shuffle"))}${btn("accept",this.t("Auswahl einplanen","Apply selection"),"","primary")}</div>`;
  }
  edit(){
    const m=this.draft,s=this.getSlot(m.slot),locked=m.status==="eaten";
    const attrs=locked?"disabled":"";
    return `<div class="grid"><label>${this.t("Datum","Date")}<input type="date" id="date" value="${m.date}" ${attrs}></label>
      <label>${this.t("Mahlzeit","Meal")}<select id="slot" ${attrs}>${this.options(m.date,m.slot)}</select></label></div>
      <label>${this.t("Gericht","Dish")}<input id="name" maxlength="100" autocomplete="off" value="${esc(m.name)}" ${attrs}></label>
      <div id="matches" hidden></div>
      <h3>${this.t("Wer isst mit?","Who's eating?")}</h3>
      <div>${this.data.people.map(p=>{
        const active=p.id in m.votes;
        return `<div class="person line"><label class="check"><input type="checkbox" data-person="${p.id}" ${checked(active)}>${esc(p.name)}</label>
          <div class="stars" data-stars="${p.id}" ${!active||!s.rate||m.date>this.data.today?"hidden":""}>${this.stars(p.id)}</div></div>`;
      }).join("")}</div>
      <small>${this.t("Sterne sind freiwillig. Erneut tippen löscht eine Wertung. Nur gegessene Gerichte zählen.","Stars are optional. Tap again to clear. Only eaten dishes count.")}</small>
      <div class="flex">${btn("eaten",locked?this.t("Bewertungen speichern","Save ratings"):this.t("Als gegessen speichern","Mark eaten"),"","primary")}
      ${btn("planned",locked?this.t("Bestätigung zurücknehmen","Undo confirmation"):this.t("Plan speichern","Save plan"),"","soft")}
      ${m.id&&!locked&&m.status!=="cancelled"?btn("cancelled",this.t("Ausgefallen","Cancel meal")):""}</div>`;
  }
  options(date,slot){
    return this.data.slots.filter(s=>s.id===slot||s.days.includes(weekday(date))).map(s=>opt(s.id,s.name,s.id===slot)).join("");
  }
  stars(pid){
    const value=this.draft.votes[pid];
    return [1,2,3,4,5].map(k=>`<button type="button" aria-label="${k} ${this.t("von 5","of 5")}" aria-pressed="${k===value}"
      class="${k<=value?"lit":""}" data-act="star" data-key="${pid}|${k}">${k<=value?"★":"☆"}</button>`).join("");
  }
  library(){
    return `<section class="library stack">
      <div class="box">
        <label><strong>${this.t("Gerichte hinzufügen","Add dishes")}</strong>
          <small>${this.t("Ein Gericht pro Zeile. Bestehende Namen werden übersprungen.","One dish per line. Existing names are skipped.")}</small>
          <textarea id="dish-names" rows="3" placeholder="${this.t("Spaghetti Bolognese&#10;Kartoffelgratin","Spaghetti Bolognese&#10;Potato gratin")}">${esc(this.batch)}</textarea>
        </label>
        <div class="bar"><small id="batch-count">${this.batchCount()}</small>
          ${btn("dish-add",this.t("Hinzufügen","Add"),"","primary")}</div>
      </div>
      <div role="status" aria-live="polite">${esc(this.notice)}</div>
      <div class="flex filters"><input type="search" id="dish-search" aria-label="${this.t("Suchen","Search")}"
        placeholder="${this.t("Gericht suchen","Find dish")}" value="${esc(this.query)}">
        ${this.tab(false)}${this.tab(true)}</div>
      <div id="dish-list">${this.dishList()}</div>
    </section>`;
  }
  tab(archived){
    const active=this.archived===archived;
    const n=this.data.dishes.filter(d=>!!d.archived===archived).length;
    const title=archived?this.t("Archiv","Archive"):this.t("Aktiv","Active");
    return `<button type="button" class="${active?"soft":""}" aria-pressed="${active}"
      data-act="dish-tab" data-key="${archived?1:0}">${title} (${n})</button>`;
  }
  batchNames(){return this.batch.split(/\r?\n/).map(x=>x.trim()).filter(Boolean)}
  batchCount(){return this.batchNames().length+" "+this.t("eingetragen","entered")}
  dishList(){
    const term=this.query.trim().toLowerCase();
    const rows=this.data.dishes.filter(d=>!!d.archived===this.archived && d.name.toLowerCase().includes(term));
    rows.sort((a,b)=>a.name.localeCompare(b.name,this.de?"de":"en"));
    return rows.map(d=>{
      const stat=this.data.stats[d.id];
      if(this.renaming===d.id) return `<div class="line"><label>${this.t("Neuer Name für alle Wochen","New name for all weeks")}
        <input id="rename-name" maxlength="100" value="${esc(d.name)}"></label>
        <div class="flex">${btn("dish-save",this.t("Speichern","Save"),d.id,"primary")}
        ${btn("dish-cancel",this.t("Abbrechen","Cancel"))}</div></div>`;
      return `<div class="bar line"><div><strong>${esc(d.name)}</strong>
        <small>${stat.count?stat.count+"× · "+this.score(stat.average):this.t("Noch nicht gegessen","Not eaten yet")}</small></div>
        <div class="flex">${btn("dish-rename",this.t("Umbenennen","Rename"),d.id)}
        ${btn("dish-toggle",this.archived?this.t("Wiederherstellen","Restore"):this.t("Archivieren","Archive"),d.id)}</div></div>`;
    }).join("")||`<small>${this.t("Keine Gerichte gefunden.","No dishes found.")}</small>`;
  }
  async updateLibrary(action,args){
    this.busy=true;
    this.main.inert=true;
    try{
      this.data=await this.request(action,args);
      this.renaming=null;
      if(action==="add_dishes"){
        const {added,duplicate,archived}=this.data.report;
        this.notice=this.t(`${added} hinzugefügt · ${duplicate} doppelt · ${archived} bereits im Archiv`,
          `${added} added · ${duplicate} duplicates · ${archived} already archived`);
        this.batch="";this.query="";this.archived=false;
      }else if(action==="archive_dish"){
        this.notice=this.dish(args.id)+" · "+(args.archived?this.t("Archiviert","Archived"):this.t("Wiederhergestellt","Restored"));
      }else this.notice=this.t("Gespeichert","Saved")+" · "+this.dish(args.id);
      this.render();
    }finally{this.busy=false;this.main.inert=false}
  }
  stats(){
    const {dishes,stats,people}=this.data;
    const rows=[...dishes].sort((a,b)=>stats[b.id].average-stats[a.id].average || stats[b.id].count-stats[a.id].count);
    return `<small>${this.t("Alle Wochen · jede Person zählt gleich. Aufklappen für Einzelwertungen.","All weeks · equal weight per person. Expand for individual scores.")}</small>`+
      (rows.map(d=>{
        const r=stats[d.id];
        return `<details><summary><strong>${esc(d.name)}</strong> ${d.archived?this.t("(Archiv)","(Archived)"):""} · ${this.score(r.average)}
          <br><small>${r.count}× ${this.t("gegessen","eaten")} · ${this.t("Zuletzt","Last")} ${r.last||"—"}</small></summary>
          ${people.map(p=>{
            const v=r.people[p.id];
            return `<div class="bar line"><span>${esc(p.name)}</span><span>${v?.count||0}× · ${v?.rated||0} ${this.t("Wertungen","ratings")} · ${this.score(v?.average)}</span></div>`;
          }).join("")}</details>`;
      }).join("")||this.t("Noch keine Gerichte.","No dishes yet."));
  }
  settings(){
    const {people,slots,rules}=this.form;
    const days=this.de?["Mo","Di","Mi","Do","Fr","Sa","So"]:["Mo","Tu","We","Th","Fr","Sa","Su"];
    const toggle=(key,val,text)=>`<label class="check"><input type="checkbox" data-prop="${key}" ${checked(val)}><span>${esc(text)}</span></label>`;
    return `<h3>${this.t("Haushalt","Household")}</h3>
      ${people.map(p=>`<div class="grid"><input aria-label="Name" maxlength="100" data-name="${p.id}" value="${esc(p.name)}">
      ${btn("remove-person",this.t("Entfernen","Remove"),p.id)}</div>`).join("")}
      ${btn("new-person","＋ "+this.t("Person","Member"),"","soft")}
      <small>${this.t("Verwendete Personen und Mahlzeiten bleiben für die Historie erhalten. Entfernen ist nur ohne Einträge möglich.","Members and slots with history cannot be removed.")}</small>
      <h3>${this.t("Mahlzeiten","Meals")}</h3>
      ${slots.map(s=>`<section class="box stack" data-slot="${s.id}">
        <div class="grid"><label>Name<input maxlength="100" data-prop="name" value="${esc(s.name)}"></label>
        <label>${this.t("Zeit","Time")}<input type="time" data-prop="time" value="${s.time}"></label></div>
        <div class="flex">${days.map((d,i)=>toggle("day"+(i+1),s.days.includes(i+1),d)).join("")}</div>
        <div class="flex">${toggle("auto",s.auto,this.t("Zufallsplan","Suggestions"))}${toggle("rate",s.rate,this.t("Bewertungen","Ratings"))}</div>
        <small>${this.t("Standardteilnehmer · leer bedeutet alle","Default participants · empty means all")}</small>
        <div class="flex">${people.map(p=>toggle("p"+p.id,s.people.includes(p.id),p.name)).join("")}</div>
        ${btn("remove-slot",this.t("Mahlzeit entfernen","Remove meal slot"),s.id)}</section>`).join("")}
      ${btn("new-slot","＋ "+this.t("Mahlzeit","Meal slot"),"","soft")}
      <h3>${this.t("Zufallsplan","Suggestions")}</h3><div class="grid">
      ${Object.entries({taste:this.t("Gewicht Beliebtheit","Taste weight"),variety:this.t("Gewicht Abwechslung","Variety weight"),pause:this.t("Mindestabstand (Tage)","Minimum gap (days)")}).map(([k,l])=>
        `<label>${l}<input type="number" min="0" max="100" data-rule="${k}" value="${rules[k]}"></label>`).join("")}</div>
      ${btn("apply",this.t("Einstellungen speichern","Save settings"),"","primary")}
      <h3>${this.t("Datensicherung","Backup")}</h3>
      ${btn("export",this.t("Gespeicherte Daten exportieren","Export saved data"),"","soft")}
      <label>${this.t("Sicherung auswählen","Choose backup")}<input type="file" id="backup" accept=".json"></label>
      ${btn("import",this.t("Daten aus Sicherung ersetzen","Replace from backup"),"","warn")}`;
  }
  input(el){
    const d=el.dataset;
    if(el.id==="dish-names"){
      this.batch=el.value;
      this.find("#batch-count").textContent=this.batchCount();
      return;
    }
    if(el.id==="dish-search"){
      this.query=el.value;
      this.renaming=null;
      this.find("#dish-list").innerHTML=this.dishList();
      return;
    }
    if(el.id==="name"){
      const term=el.value.trim().toLowerCase(), matches=this.find("#matches");
      matches.innerHTML=this.data.dishes.filter(x=>!x.archived&&x.name.toLowerCase().includes(term)).slice(0,8)
        .map(x=>btn("pick",esc(x.name)+" · "+this.score(this.data.stats[x.id].average),x.id,"suggest")).join("");
      matches.hidden=!term||!matches.innerHTML;
    }else if(d.person){
      if(el.checked) this.draft.votes[d.person]=null;
      else delete this.draft.votes[d.person];
      const stars=this.find(`[data-stars="${d.person}"]`);
      stars.innerHTML=this.stars(d.person);
      stars.hidden=!el.checked||!this.getSlot(this.draft.slot).rate||this.draft.date>this.data.today;
    }else if(el.id==="date"||el.id==="slot"){
      if(!el.value)return;
      const m=this.draft;
      m.name=this.find("#name").value;
      m.date=this.find("#date").value;
      if(el.id==="date"){
        const current=this.getSlot(m.slot);
        if(!current.days.includes(weekday(m.date))){
          const next=this.data.slots.find(s=>s.days.includes(weekday(m.date)));
          if(!next){this.error({code:"invalid"});this.find("#date").value="";return}
          m.slot=next.id;
        }
      }else m.slot=el.value;
      this.render();
    }else if(d.name){
      this.form.people.find(p=>p.id===d.name).name=el.value;
      for(const field of this.all(`[data-prop="p${d.name}"]`))field.nextElementSibling.textContent=el.value;
    }else if(d.rule){
      this.form.rules[d.rule]=el.valueAsNumber;
    }else if(d.prop){
      const s=this.form.slots.find(x=>x.id===el.closest("[data-slot]").dataset.slot);
      const prop=d.prop;
      if(prop.startsWith("day")||prop.startsWith("p")){
        const isDay=prop.startsWith("day"), k=isDay?"days":"people", v=isDay?Number(prop.slice(3)):prop.slice(1);
        s[k]=el.checked?[...s[k],v]:s[k].filter(x=>x!==v);
      }else s[prop]=el.type==="checkbox"?el.checked:el.value;
    }
  }
  async act(a,k){
    if(a==="library"){
      this.query=this.batch=this.notice="";
      this.renaming=null;this.archived=false;this.page="library";
      this.render();return;
    }
    if(a==="dish-tab"){
      this.archived=k==="1";this.renaming=null;this.query="";this.notice="";
      this.render();return;
    }
    if(a==="dish-rename"||a==="dish-cancel"){
      this.renaming=a==="dish-rename"?k:null;
      this.find("#dish-list").innerHTML=this.dishList();
      this.find("#rename-name")?.select();
      return;
    }
    if(a==="dish-add"){
      const names=this.batchNames();
      if(!names.length||names.length>1000)throw {code:"batch"};
      if(names.some(n=>[...n.normalize("NFKC").replace(/\s+/g," ")].length>100))throw {code:"dish_name"};
      return this.updateLibrary("add_dishes",{names});
    }
    if(a==="dish-save"){
      const name=this.find("#rename-name").value.trim();
      if(!name)throw {code:"dish_name"};
      return this.updateLibrary("rename_dish",{id:k,name});
    }
    if(a==="dish-toggle")return this.updateLibrary("archive_dish",{id:k,archived:!this.archived});
    if(a==="back"){this.page="plan";return this.load()}
    if(a==="today") return this.load(null);
    if(a==="prev"||a==="next") return this.load(dateAt(this.data.week,a==="prev"?-7:7));
    if(a==="add"){
      const [date,slot]=k.split("|"), ids=this.getSlot(slot).people;
      const people=ids.length?ids:this.data.people.map(p=>p.id);
      this.draft={date,slot,status:"planned",name:"",votes:Object.fromEntries(people.map(p=>[p,null]))};
      this.page="edit";
    }else if(a==="edit"){
      const m=this.data.meals.find(x=>x.id===k);
      this.draft={...m,name:this.dish(m.dish),votes:{...m.votes}};
      this.page="edit";
    }else if(a==="pick"){
      this.find("#name").value=this.dish(k);this.find("#matches").hidden=true;return;
    }else if(a==="star"){
      const [p,n]=k.split("|"), votes=this.draft.votes;
      votes[p]=votes[p]===+n?null:+n;
      this.find(`[data-stars="${p}"]`).innerHTML=this.stars(p);
      return;
    }else if(["planned","eaten","cancelled"].includes(a)){
      const m=this.draft;
      if(a!=="eaten"&&Object.values(m.votes).some(Boolean)&&
         !confirm(this.t("Ohne Sterne speichern? Die Bewertungen dieses Eintrags werden entfernt.","Save without stars? This removes ratings for this meal.")))return;
      const votes=a==="eaten"?m.votes:Object.fromEntries(Object.keys(m.votes).map(p=>[p,null]));
      return this.commit("save",{id:m.id,date:this.find("#date").value,slot:this.find("#slot").value,
        name:this.find("#name").value,status:a,votes});
    }else if(a==="stats"){this.page="stats"}
    else if(a==="suggest"){
      this.busy=true;
      try{this.picks=await this.request("suggest");this.page="preview"}finally{this.busy=false}
    }else if(a==="accept"){
      const items=this.all(".pick:checked").map(el=>this.picks[+el.value]);
      if(items.length) return this.commit("accept",{items});
      return;
    }else if(a==="settings"){
      const {people,slots,rules}=this.data;
      this.form=JSON.parse(JSON.stringify({people,slots,rules}));
      this.page="settings";
    }else if(a==="new-person"){this.form.people.push({id:id(),name:""})}
    else if(a==="new-slot"){this.form.slots.push({id:id(),name:"",time:"12:00",days:[1,2,3,4,5,6,7],auto:true,rate:true,people:[]})}
    else if(a==="remove-person"){
      this.form.people=this.form.people.filter(p=>p.id!==k);
      for(const s of this.form.slots)s.people=s.people.filter(p=>p!==k);
    }else if(a==="remove-slot"){this.form.slots=this.form.slots.filter(s=>s.id!==k)}
    else if(a==="apply"){return this.commit("settings",this.form)}
    else if(a==="export"){
      const backup=await this.request("export");
      const link=document.createElement("a");
      link.href=URL.createObjectURL(new Blob([JSON.stringify(backup,null,2)],{type:"application/json"}));
      link.download="ourmeals-"+this.data.today+".json";link.click();
      setTimeout(()=>URL.revokeObjectURL(link.href),30000);return;
    }else if(a==="import"){
      const file=this.find("#backup").files[0];
      if(!file||file.size>5000000)throw {code:"invalid"};
      const backup=JSON.parse(await file.text());
      if(confirm(this.t("Alle Daten durch die Sicherung ersetzen? Bitte zuerst exportieren.","Replace all data with the backup? Export first.")))return this.commit("import",{backup});
      return;
    }
    this.render();
    if(a==="add")this.find("#name").focus();
  }
}
class Editor extends HTMLElement {
  constructor(){
    super();this.attachShadow({mode:"open"});
    this.shadowRoot.addEventListener("input",e=>{
      const key=e.target.name;
      if(!key)return;
      this.config={...this.config,[key]:e.target.value};
      this.dispatchEvent(new CustomEvent("config-changed",{detail:{config:this.config},bubbles:true,composed:true}));
    });
  }
  set hass(hass){
    const lang=hass.language;
    if(lang!==this.lang){this.lang=lang;this.draw()}
  }
  setConfig(config){
    this.config={...config};
    if(!this.shadowRoot.activeElement)this.draw();
  }
  draw(){
    const c=this.config;if(!c)return;
    const de=this.lang?.startsWith("de");
    this.shadowRoot.innerHTML=`<style>${css}</style><div class="stack">
    <label>${de?"Titel":"Title"}<input name="title" value="${esc(c.title||"ourMeals")}"></label>
    <label>${de?"Sprache":"Language"}<select name="language">
    ${opt("","Home Assistant",!c.language)}${opt("de","Deutsch",c.language==="de")}${opt("en","English",c.language==="en")}</select></label>
    <label>${de?"Sensor für Aktualisierungen":"Update sensor"}<input name="entity" value="${esc(c.entity||"sensor.ourmeals")}"></label></div>`;
  }
}
customElements.define("ourmeals-editor",Editor);
customElements.define("ourmeals-card",OurMeals);
window.customCards=window.customCards||[];
window.customCards.push({type:"ourmeals-card",name:"ourMeals",description:"Familien-Wochenplan · Family meal planner",preview:true});
})();
