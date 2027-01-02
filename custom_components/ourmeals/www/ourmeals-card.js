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
.views{display:grid;grid-template-columns:1fr 1.95fr 1fr 1fr;gap:3px;padding:3px;border:1px solid var(--line);border-radius:14px}
.views button{min-height:36px;padding:4px;font-size:14px;border-radius:10px}
.views [aria-pressed=true]{background:var(--accent);color:var(--text-primary-color,white);font-weight:600}
.day{display:grid;grid-template-columns:76px 1fr;gap:5px;border-top:1px solid var(--line);padding:7px 0}
.today{color:var(--accent);font-weight:600}.slot{padding:4px 7px;background:var(--secondary-background-color,#8881);border-radius:12px}
.slot>.bar{flex-wrap:nowrap;min-height:34px}.slot>.bar strong{flex:1}
.slot .add{padding:0;min-height:36px;width:36px;flex:none;font-size:21px}
.meal{display:block;margin:2px 0 3px;padding:5px 7px;min-height:36px;line-height:1.55;
  background:var(--card-background-color,#fff);text-align:left;color:inherit;width:100%;border-radius:8px}
.meal:has(.grip){cursor:grab;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;
  display:flex;align-items:center;padding:0 7px 0 0}
.grip{flex:none;display:grid;place-items:center;touch-action:none;width:32px;min-height:40px;
  align-self:stretch;color:var(--sub);font-size:20px;line-height:1}
.dragging .slot[data-drop]{outline:1px dashed var(--accent)}
.dragging .slot.over{outline:2px solid var(--accent);background:var(--wash)}
.moving{opacity:.55}
.float-meal{position:fixed;inset:auto;margin:0;pointer-events:none;z-index:9999;max-width:min(82vw,330px);
  transform:translate(-50%,-100%);background:var(--card-background-color,#fff);color:var(--primary-text-color,#24282b);
  border:2px solid var(--accent);border-radius:12px;padding:8px 12px;box-shadow:0 4px 16px #0003;
  font:inherit;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.float-meal.remove{background:var(--error-color,#b3261e);color:white;border-color:transparent}
.delete-meal{color:var(--error-color,#c44)}
.meal .done{color:var(--success-color,#219653);font-weight:bold}
.meal .tag,.meal .ritual{padding:2px 4px;line-height:1.3;vertical-align:middle;margin-inline-start:3px}
.meal small{margin-inline-start:5px}.cancelled{text-decoration:line-through;color:var(--sub)}
.stars{display:inline-flex}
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
.tags{display:flex;flex-wrap:wrap;gap:5px;margin:5px 0}
.tag{display:inline-flex;align-items:center;gap:4px;padding:4px 8px;border-radius:8px;
  background:color-mix(in srgb,var(--tag) 12%,transparent);border-inline-start:3px solid var(--tag);font-size:13px}
.tag.check{cursor:pointer;min-height:40px}.tag:has(:checked){background:color-mix(in srgb,var(--tag) 23%,transparent)}
.catrow{display:grid;grid-template-columns:58px 1fr 54px auto;align-items:center;gap:6px}
.catrow input[type=color]{height:44px;padding:3px;cursor:pointer}
.goal{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;align-items:center;padding:6px 0}
.goal small{grid-column:1/-1}.goal b{font-weight:500;font-variant-numeric:tabular-nums}
.goals{padding:10px 12px;border:1px solid var(--line);border-radius:12px}
.goals summary{font-weight:500}.goals .goal+.goal{border-top:1px solid var(--line)}
.tagline{margin:4px 0}.recipe{color:var(--accent);display:inline-block;padding:6px 0}
.note{white-space:pre-wrap}.library [role=status]:empty{display:none}
.ritual{display:inline-flex;gap:4px;align-items:center;color:var(--accent);font-weight:500;
  padding:4px 8px;border-radius:8px;background:var(--wash);font-size:13px}
.sheet{overflow:auto;max-height:58vh;isolation:isolate;border-radius:12px;border:1px solid var(--line);
  --paper:var(--card-background-color,var(--ha-card-background,#fff))}
.sheet table{width:100%;border-spacing:0;font-variant-numeric:tabular-nums}
.sheet th,.sheet td{background:var(--paper);padding:3px;text-align:center;border-bottom:1px solid var(--line)}
.sheet th{font-weight:500;position:sticky;z-index:1}
.sheet thead th{top:0;background:color-mix(in srgb,var(--accent) 10%,var(--paper))}
.sheet tr>th:first-child{left:0;min-width:clamp(112px,38cqw,208px);max-width:208px;
  border-inline-end:1px solid var(--line);text-align:left;padding-inline:7px}
.sheet thead th:first-child{z-index:2}
.sheet th button{color:inherit;min-width:44px;padding:4px;line-height:1.2}
.sheet thead button{font-size:13px;min-width:58px}
.sheet .emoji{display:block;font-size:18px;border-bottom:2px solid var(--tag);padding:2px}
.sheet .mark{display:flex;align-items:center;justify-content:center;min-height:44px;min-width:44px;cursor:pointer}
.sheet .namecell{display:flex;align-items:center;gap:6px;min-height:44px;cursor:pointer;font-weight:500}
.sheet .namecell input{flex:none}
.sheet td:has(:checked),.sheet tr:has(.row-select:checked) th{background:color-mix(in srgb,var(--accent) 9%,var(--paper))}
.sheet td input:not([type=checkbox]){min-width:92px;margin:0}
.sheet td input.wide,.sheet td textarea{min-width:205px;margin:0}
.sheet tbody tr:last-child>*{border-bottom:0}
.sheet input:disabled{opacity:.5}
.sheet .score{white-space:nowrap;padding:8px}
.library .tools select{flex:1 1 124px;width:auto;margin:0}
.library .tools button{padding-inline:7px}
.library .bulk{background:var(--wash);padding:6px;border-radius:10px}
.library .bulk select{width:auto;flex:1 1 120px}
.library .save-note{font-size:13px;color:var(--sub)}
.compact .day{grid-template-columns:1fr;gap:6px;padding-block:8px}
.compact .day:first-child{border-top:none;padding-top:0}
.compact .day:last-child{padding-bottom:0}
.compact .day>strong{display:flex;gap:8px;align-items:baseline}
.compact .day>strong small{font-weight:400}
@container(max-width:420px){.catrow{grid-template-columns:52px 1fr 48px}.catrow button{grid-column:1/-1;justify-self:end}}
.chip{padding:3px 6px;background:var(--wash);border-radius:6px}.suggest{width:100%;text-align:left}
[hidden]{display:none!important}summary{cursor:pointer;padding:9px 0}details{border-bottom:1px solid var(--line)}
@container(max-width:480px){.day{grid-template-columns:1fr}.grid{grid-template-columns:1fr}
.day>strong{display:flex;gap:7px}button{min-height:44px}.stars button{width:42px}}
/* Use the actual card width so a sidebar card keeps the phone layout. */
.week-nav{display:grid;gap:12px}
@container(max-width:335px){.views{grid-template-columns:1fr 1fr}}
.rolling-nav{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px}
@container(min-width:880px){
  .week-board{grid-template-columns:1fr minmax(348px,35%) auto;gap:6px 12px;align-items:center}
  .week-board>.bar{display:contents}
  .week-board>.bar>.flex:first-child{flex-wrap:nowrap}
  .week-board>.bar>.flex:last-child{grid-area:1/3;justify-content:flex-end;gap:0}
  .week-board>.views{grid-area:1/2}
  .week-board>.week-nav,.week-board>.week-days,.week-board>.goals{grid-column:1/-1}
  .week-board>.week-nav{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px}
  .week-board .week-nav>.bar{gap:12px}
  .week-board .week-days{display:grid;gap:5px}
  .week-board .day{grid-template-columns:104px minmax(0,1fr);gap:8px;
    min-height:56px;border:0;padding:0;line-height:1.35}
  .week-board .day>strong{display:flex;flex-direction:column;justify-content:center;padding-left:6px}
  .week-board .day:has(.today){background:var(--wash);border-radius:12px;box-shadow:inset 3px 0 var(--accent)}
  .week-board .today span{font-size:12px}
  .week-board .grid{grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:6px}
  .week-board .slot{display:grid;grid-template-columns:clamp(94px,9cqw,136px) minmax(0,1fr) 42px;
    grid-template-rows:1fr 1fr;align-items:center;padding:4px 5px 4px 10px;column-gap:5px}
  .week-board .slot>.bar{display:contents}
  .week-board .slot>.bar strong{grid-area:1/1;align-self:end}
  .week-board .slot>.bar small{grid-area:2/1;align-self:start;font-variant-numeric:tabular-nums}
  .week-board .slot .add{grid-area:1/3/3/4;width:42px;min-height:44px}
  .week-board .dishes{grid-area:1/2/3/3;display:flex;flex-wrap:wrap;gap:4px;align-items:center}
  .week-board .meal{flex:1 1 auto;width:auto;max-width:100%;margin:0;min-height:44px;line-height:1.35}
  .week-board .grip{width:36px;min-height:44px}
  .week-board .meal small{display:inline}
  .week-board>.goals{padding-block:0}
}
@container(min-width:1080px){
  .week-board{grid-template-columns:1fr 380px 1fr}
  .week-board .week-days:is(.rolling,:has(.day:nth-child(7))){min-height:clamp(430px,calc(100dvh - 235px),680px)}
}
/* Keep the plan and the source list independently usable in a narrow card. */
.with-picker{display:grid;grid-column:1/-1;align-items:start;gap:12px}
.picker{border:1px solid var(--line);border-radius:14px;padding:10px;display:flex;
  flex-direction:column;gap:6px;max-height:min(480px,54dvh);overflow:auto;background:var(--card-background-color,#fff)}
.picker>*{flex:none}
.picker summary{padding:5px 0;font-size:14px}
.picker .tags{max-height:150px;overflow:auto}
.picker select,.picker input[type=search]{margin:0;min-height:36px;font-size:14px}
.picker .bar button{padding:4px 7px;min-height:32px}
.picker-list{flex:1 1 auto;min-height:120px;overflow:auto;overscroll-behavior:contain}
.pick-source{display:flex;align-items:center;width:100%;text-align:left;color:inherit;cursor:grab;
  padding:4px 5px 4px 0;border-radius:8px;line-height:1.35;user-select:none;-webkit-user-select:none}
.pick-source+.pick-source{border-top:1px solid var(--line)}
.pick-source small{display:block;margin-top:3px;font-variant-numeric:tabular-nums}
.pick-source .tag{padding:1px 3px;margin-inline-start:3px}
.pick-source[aria-pressed=true],.picker-toggle[aria-expanded=true]{background:var(--wash);box-shadow:inset 0 0 0 1px var(--accent)}
.choosing [data-drop]{outline:1px dashed var(--accent);cursor:pointer}
.choosing [data-drop]:hover{background:var(--wash)}
@container(min-width:740px){
  .with-picker{grid-template-columns:minmax(0,1fr) clamp(260px,25cqw,345px)}
  .picker{grid-area:1/2;position:sticky;top:68px;max-height:calc(100dvh - 110px)}
  .with-picker>.week-days,.with-picker>.compact{grid-area:1/1}
}
@container(min-width:880px){
  .week-board:has(.picker-toggle)>.bar>.flex:last-child button{padding-inline:7px}
}
`;

class OurMeals extends HTMLElement {
  constructor(){
    super();
    this.attachShadow({mode:"open"});
    this.shadowRoot.innerHTML=`<style>${css}</style><ha-card><div role="alert" class="warn"></div><main></main></ha-card>`;
    this.main=this.shadowRoot.querySelector("main");
    this.main.addEventListener("pointerdown",e=>this.startDrag(e));
    this.main.addEventListener("pointermove",e=>this.moveDrag(e));
    this.main.addEventListener("pointerup",e=>this.endDrag(e).catch(err=>this.error(err)));
    for(const event of ["pointercancel","lostpointercapture"]){
      this.main.addEventListener(event,e=>{if(this.drag?.pointer===e.pointerId)this.cancelDrag()});
    }
    this.desktop=matchMedia("(hover: hover) and (pointer: fine)");
    this.onDevice=()=>{if(this.page==="plan"&&this.data)this.render()};
    this.pickerState={query:"",sort:"weight",slot:"",categories:[],expanded:false};
    this.onEscape=e=>{
      if(e.key!=="Escape")return;
      this.cancelDrag();
      if(this.choice)this.chooseDish(null);
    };
    this.onBlur=()=>this.cancelDrag();
    this.main.addEventListener("click", e=>{
      if(e.detail&&this.suppressClick){this.suppressClick=false;return}
      const b=e.target.closest("button");
      const target=e.target.closest("[data-drop]");
      if(this.choice&&target&&!this.busy&&(!b||b.dataset.act==="add")){
        this.addFromPicker(this.choice,target.dataset.drop).catch(err=>this.error(err));
        return;
      }
      if(b && !this.busy) this.act(b.dataset.act,b.dataset.key).then(()=>{
        if(["add","edit","stats","settings","suggest","back","eaten","planned","cancelled","accept","apply","library","category-page","save-categories"].includes(b.dataset.act)
          && this.getBoundingClientRect().top<0) this.scrollIntoView({block:"start"});
      }).catch(err=>this.error(err));
    });
    this.main.addEventListener("change",e=>{
      const el=e.target;
      if(el.dataset.field)this.saveCell(el);
      if(el.id==="sheet-mode"||el.id==="ritual-slot")this.changeSheet(el);
    });
    this.main.addEventListener("keydown",e=>{
      if(e.key==="Enter"&&e.target.matches("input[data-field]"))e.target.blur();
    });
    this.main.addEventListener("input", e=>{
      if(e.target.closest(".picker"))this.filterPicker();
      else this.input(e.target);
    });
    this.page="plan";
  }
  static getConfigElement(){return document.createElement("ourmeals-editor")}
  static getStubConfig(){return {title:"ourMeals"}}
  get mode(){return this.selectedView || (["today","today_tomorrow","five_days"].includes(this.config?.view)?this.config.view:"week")}
  getCardSize(){return {week:10,five_days:8,today_tomorrow:6,today:4}[this.mode]}
  setConfig(config){
    const previous=this.mode;
    if(config.view!==this.config?.view)this.selectedView=null;
    this.config=config;
    if(previous!==this.mode){
      this.browseWeek=null;
      this.page="plan";
      if(this.isConnected && this._hass)this.load();
      return;
    }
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
    this.desktop.addEventListener("change",this.onDevice);
    window.addEventListener("keydown",this.onEscape);
    window.addEventListener("blur",this.onBlur);
    if(this._hass && this.page==="plan") this.load();
    clearInterval(this.timer);
    this.timer=setInterval(()=>{if(this.page==="plan" && !this.busy && !document.hidden) this.load()},60000);
  }
  disconnectedCallback(){
    this.desktop.removeEventListener("change",this.onDevice);
    this.cancelDrag();clearInterval(this.timer);
    window.removeEventListener("keydown",this.onEscape);
    window.removeEventListener("blur",this.onBlur);
  }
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
    const command={action,revision:this.data?.revision,view:this.mode,week:this.browseWeek,...args};
    if(action==="suggest"||action==="accept")command.start=this.mode==="week"?this.data.week:this.data.today;
    if(!command.week) delete command.week;
    return this._hass.callWS({type:"ourmeals/request",command});
  }
  error(err){
    const messages={
      conflict:this.t("Anderswo geändert. Zurückgehen und neu öffnen.","Changed elsewhere. Go back and reopen."),
      denied:this.t("Keine Berechtigung.","Permission denied."),
      duplicate:this.t("Name oder Gericht bereits vorhanden.","Duplicate name or dish."),
      reference:this.t("Diese Auswahl wird noch in Gerichten oder Regeln verwendet.","This item is still assigned to dishes or rules."),
      recipe:this.t("Bitte einen vollständigen http- oder https-Link angeben.","Enter a full http or https link."),
      number:this.t("Bitte Minuten und Kosten prüfen.","Check minutes and cost."),
      weekdays:this.t("Wähle mindestens einen Wochentag pro Regel.","Select at least one weekday per rule."),
      ritual:this.t("Prüfe die festen Termine. Entferne vor einer Änderung der Wochentage betroffene Rituale unter Gerichte → Rituale.","Check recurring meals. Remove affected rituals under Dishes → Rituals before changing available weekdays."),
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
  async load(){
    if(this.busy || this.drag || !this._hass) return;
    this.busy=true;
    const mode=this.mode;
    try{
      const data=await this.request("view");
      if(this.page==="plan"&&mode===this.mode){this.data=data;this.render()}
    }catch(err){this.error(err)}finally{
      this.busy=false;
      if(mode!==this.mode&&this.isConnected&&this.page==="plan")this.load();
    }
  }
  async commit(action,args,destination="plan"){
    this.busy=true;
    try{
      this.data=await this.request(action,args);
      this.page=destination;this.render();
    }finally{this.busy=false}
  }
  render(){
    this.cancelDrag();
    this.choice=null;
    const search=this.find("#picker-search"),focused=search&&this.shadowRoot.activeElement===search;
    const cursor=focused?search.selectionStart:0;
    const prevScroll=this.find(".picker-list")?.scrollTop||0;
    if(this.find(".picker details"))this.pickerState.expanded=this.find(".picker details").open;
    this.shadowRoot.querySelector('[role=alert]').textContent="";
    const title={plan:this.config?.title||"ourMeals",edit:this.t("Mahlzeit","Meal"),
      settings:this.t("Einstellungen","Settings"),stats:this.t("Statistik","Statistics"),
      categoryPage:this.t("Kategorien & Regeln","Categories & rules"),
      library:this.t("Gerichte","Dishes"),suggestionsPage:this.t("Vorschläge","Suggestions")+" · "+this.views[this.mode]}[this.page];
    const board=this.page==="plan"&&["week","five_days"].includes(this.mode)&&this.config?.compact_week!==false;
    this.main.innerHTML=`<div class="stack${board?" week-board":""}"><div class="bar"><div class="flex">
      <img class="brand" alt="" src="/ourmeals-static/icon.png?v=0.8.0"><h2>${esc(title)}</h2></div>
      <div class="flex">${this.page==="plan"?this.pickerToggle()+btn("library",this.t("Gerichte","Dishes"))+btn("stats",this.t("Statistik","Statistics"))+
        (this.admin?btn("settings",this.t("Einstellungen","Settings")):""):btn("back",this.t("‹ Zurück","‹ Back"))}
      </div></div>${this[this.page]()}</div>`;
    if(this.find(".picker")){
      this.drawPicker();
      this.find(".picker-list").scrollTop=prevScroll;
      if(focused){
        const next=this.find("#picker-search");
        next.focus({preventScroll:true});next.setSelectionRange(cursor,cursor);
      }
    }
  }
  get pickerEnabled(){
    return this.config?.dish_sidebar==="always"||(this.config?.dish_sidebar!=="never"&&this.desktop.matches);
  }
  pickerToggle(){
    if(!this.pickerEnabled)return "";
    return `<button type="button" class="picker-toggle" data-act="drawer" aria-expanded="${!!this.drawer}">☰ ${this.t("Auswahl","Pick dishes")}</button>`;
  }
  planArea(days,cls){
    const body=`<div class="${cls}">${days}</div>`;
    if(!this.pickerEnabled||!this.drawer)return body;
    const t=this.t.bind(this),state=this.pickerState;
    state.categories=state.categories.filter(k=>this.category(k));
    if(!this.getSlot(state.slot))state.slot="";
    const sorts={weight:t("Gewichtung","Weight"),name:"A–Z",rating:t("Bewertung","Rating"),last:t("Am längsten her","Least recent")};
    const hint=t("Gericht ziehen oder anklicken und mit ＋ einplanen.","Drag a dish or select it and press ＋ to plan.");
    return `<div class="with-picker"><aside class="picker" aria-label="${t("Gerichteauswahl","Dish picker")}">
      <div class="bar"><strong>${t("Gerichteauswahl","Dish picker")}</strong>${btn("drawer",t("Schließen","Close"))}</div>
      <small class="picker-hint">${hint}</small>
      <input type="search" id="picker-search" value="${esc(state.query)}" aria-label="${t("Gericht suchen","Search dishes")}" placeholder="${t("Gericht suchen","Search dishes")}">
      <select id="picker-sort" aria-label="${t("Sortieren","Sort")}">${Object.entries(sorts).map(([v,name])=>opt(v,name,v===state.sort)).join("")}</select>
      <select id="picker-slot" aria-label="${t("Geeignet für","Suitable for")}">${opt("",t("Alle Mahlzeiten","All meals"),!state.slot)}${this.data.slots.map(s=>opt(s.id,s.name,state.slot===s.id)).join("")}</select>
      ${this.data.categories.length?`<details ${state.expanded?"open":""}><summary>${t("Kategorien","Categories")} <span id="picker-tags">${state.categories.length||""}</span></summary>
        ${this.tagOptions("picker-tag",state.categories)}</details>`:""}
      <div class="bar"><small id="picker-count" role="status"></small>${btn("picker-reset",t("Zurücksetzen","Reset"))}</div>
      <div class="picker-list"></div></aside>${body}</div>`;
  }
  filterPicker(){
    const state=this.pickerState;
    state.query=this.find("#picker-search").value;
    state.sort=this.find("#picker-sort").value;
    state.slot=this.find("#picker-slot").value;
    state.categories=this.all(".picker-tag:checked").map(el=>el.value);
    this.chooseDish(null);
    this.drawPicker();
  }
  drawPicker(){
    const {query,sort,slot,categories}=this.pickerState,{stats,weights,dishes}=this.data;
    const term=query.trim().toLowerCase();
    const rows=dishes.filter(d=>!d.archived&&d.name.toLowerCase().includes(term)
      &&(!slot||!d.slots?.length||d.slots.includes(slot))
      &&categories.every(k=>d.categories?.includes(k)));
    const value=d=>sort==="weight"?weights[d.id]:sort==="rating"?(stats[d.id].average??-1):0;
    rows.sort((a,b)=>(sort==="last"?(stats[a.id].last||"").localeCompare(stats[b.id].last||""):value(b)-value(a))
      ||a.name.localeCompare(b.name,this.de?"de":"en",{numeric:true}));
    this.find("#picker-count").textContent=rows.length+" "+this.t("Gerichte","dishes");
    if(this.find("#picker-tags"))this.find("#picker-tags").textContent=categories.length||"";
    this.find(".picker-list").innerHTML=rows.map(d=>{
      const r=stats[d.id],last=r.last?this.date(r.last)+" "+r.last.slice(0,4):this.t("Noch nie","Never");
      const points=sort==="weight"?Math.round(weights[d.id])+this.t(" Pkt. · "," pts · "):"";
      return `<button type="button" class="pick-source" data-act="choose" data-key="${d.id}" aria-pressed="false">
        <span class="grip" aria-hidden="true">⠿</span><span><strong>${esc(d.name)}</strong>${this.icons(d.id,d.categories||[])}
        <small>${points}${this.score(r.average)} · ${last}</small></span></button>`;
    }).join("")||`<small>${this.t("Keine passenden Gerichte","No matching dishes")}</small>`;
    this.find(".picker-list").scrollTop=0;
  }
  chooseDish(key){
    this.choice=key;
    this.find(".with-picker")?.classList.toggle("choosing",!!key);
    for(const el of this.all(".pick-source"))el.setAttribute("aria-pressed",String(key===el.dataset.key));
  }
  async addFromPicker(key,target){
    const [date,slot]=target.split("|"),ids=this.getSlot(slot).people;
    const people=ids.length?ids:this.data.people.map(p=>p.id);
    await this.commit("save",{date,slot,name:this.dish(key),votes:Object.fromEntries(people.map(id=>[id,null])),status:"planned"});
  }
  get views(){
    return {today:this.t("Heute","Today"),today_tomorrow:this.t("Heute + Morgen","Today + tomorrow"),five_days:this.t("5 Tage","5 days"),week:this.t("Woche","Week")};
  }
  plan(){
    const {today,week,slots,meals,people}=this.data;
    const switcher=`<div class="views" role="group" aria-label="${this.t("Ansicht","View")}">${
      Object.entries(this.views).map(([key,label])=>`<button type="button" data-act="view" data-key="${key}"
        aria-pressed="${this.mode===key}">${label}</button>`).join("")}</div>`;
    const length={today:1,today_tomorrow:2,five_days:5,week:7}[this.mode];
    const compact=length<=2, start=this.mode==="week"?week:today;
    const end=dateAt(start,length-1), dates=Array.from({length},(_,i)=>dateAt(start,i));
    const days=dates.map((iso,i)=>{
      const dow=weekday(iso);
      const active=slots.filter(s=>s.days.includes(dow)||meals.some(m=>m.slot===s.id&&m.date===iso))
        .sort((a,b)=>a.time.localeCompare(b.time));
      if(!active.length&&this.mode==="week") return "";
      const relative=iso===today?this.t("Heute","Today"):this.t("Morgen","Tomorrow");
      const heading=compact?`${relative} <small>${this.date(iso,true)}</small>`:
        this.date(iso,true)+(iso===today?` <span>${relative}</span>`:"");
      return `<div class="day" data-date="${iso}"><strong class="${iso===today?"today":""}">${heading}</strong>
        <div class="grid">${!active.length?`<small>${this.t("Keine Mahlzeiten eingerichtet","No meal slots configured")}</small>`:""}${active.map(s=>{
        const list=meals.filter(m=>m.date===iso&&m.slot===s.id);
        const addLabel=esc(this.t("Gericht hinzufügen","Add dish")+" · "+s.name+" · "+this.date(iso,true));
        return `<section class="slot" ${s.days.includes(dow)?`data-drop="${iso}|${s.id}"`:""}><div class="bar"><strong>${esc(s.name)}</strong><small>${s.time}</small>
          ${s.days.includes(dow)?`<button type="button" class="add" data-act="add" data-key="${iso}|${s.id}"
            aria-label="${addLabel}" title="${addLabel}">＋</button>`:""}</div>
          <div class="dishes">${list.map(m=>{
            const names=people.filter(p=>p.id in m.votes).map(p=>p.name);
            const done=m.status==="eaten"?`<span class="done" role="img" aria-label="${this.status(m.status)}">✓</span>&nbsp;`:"";
            const ritual=this.t("Ritual","Weekly");
            const repeat=m.ritual?`<span class="ritual" role="img" title="${ritual}" aria-label="${ritual}">↻</span>`:"";
            const group=names.length===people.length?"":`<small>${esc(names.join(", "))}</small>`;
            const hint=this.t("Ziehen zum Verschieben, schütteln zum Löschen","Drag to move, shake to delete");
            const grip=m.status==="planned"?`<span class="grip" aria-hidden="true" title="${hint}">⠿</span>`:"";
            return btn("edit",`${grip}<span>${done}<strong class="${m.status}" title="${this.status(m.status)}">${esc(this.dish(m.dish))}</strong>${repeat}${this.icons(m.dish)}${group}</span>`,m.id,"meal");
          }).join("")}</div></section>`;
      }).join("")}</div></div>`;
    }).join("");
    if(compact)return switcher+this.planArea(days,"compact")+btn("suggest",
      length===1?this.t("Für heute vorschlagen","Suggest for today"):this.t("Für beide Tage vorschlagen","Suggest for both days"),"","soft");
    if(this.mode==="five_days")return switcher+`<div class="week-nav rolling-nav">
      <strong>${this.date(start)} – ${this.date(end)} ${end.slice(0,4)}</strong>
      ${btn("suggest",this.t("Für 5 Tage vorschlagen","Suggest for 5 days"),"","soft")}</div>
      ${this.planArea(days,"week-days rolling")}`;
    return switcher+`<div class="week-nav"><div class="bar">${btn("prev","‹ "+this.t("Zurück","Prev"))}<strong>${this.date(week)} – ${this.date(end)} ${end.slice(0,4)}</strong>
      ${btn("next",this.t("Weiter","Next")+" ›")}</div>
      <div class="bar">${btn("today",this.t("Diese Woche","This week"))}
      ${btn("suggest",this.t("Freie Mahlzeiten füllen","Suggest meals"),"","soft")}</div></div>${this.planArea(days,"week-days")}
      ${this.config?.show_goals===false?"":this.goals()}`;
  }
  deleteMeal(m){
    const summary=[this.dish(m.dish),this.date(m.date,true),this.getSlot(m.slot).name].join(" · ");
    const warning=m.status==="eaten"?this.t("Die Bewertungen dieses Termins werden ebenfalls gelöscht.","This also deletes ratings for this occurrence."):
      this.t("Das Gericht und andere Termine bleiben erhalten.","The dish and other dates are kept.");
    if(confirm(summary+"\n\n"+this.t("Diesen Eintrag aus dem Plan löschen?","Delete this entry from the plan?")+"\n"+warning))
      return this.commit("delete",{id:m.id,date:m.date});
  }
  startDrag(e){
    if(!e.isPrimary||e.button!==0||this.drag)return;
    this.suppressClick=false;
    const source=e.target.closest(".meal,.pick-source");
    if(!source||this.busy||!source.querySelector(".grip"))return;
    // Keep ordinary touch scrolling available outside the handle.
    if(e.pointerType!=="mouse"&&!e.target.closest(".grip"))return;
    const fromPicker=source.classList.contains("pick-source");
    const meal=fromPicker?{dish:source.dataset.key}:this.data.meals.find(m=>m.id===source.dataset.key);
    source.setPointerCapture(e.pointerId);
    this.drag={source,meal,fromPicker,pointer:e.pointerId,x:e.clientX,y:e.clientY,
      edge:e.clientX,direction:0,turns:[],remove:false};
  }
  moveDrag(e){
    const d=this.drag;
    if(!d||d.pointer!==e.pointerId)return;
    if(!d.ghost){
      if(Math.hypot(e.clientX-d.x,e.clientY-d.y)<7)return;
      this.suppressClick=true;
      d.source.classList.add("moving");
      this.main.classList.add("dragging");
      d.ghost=document.createElement("div");
      d.ghost.className="float-meal";
      this.shadowRoot.append(d.ghost);
      if(d.ghost.showPopover){d.ghost.popover="manual";d.ghost.showPopover()}
      // HA may scroll inside its own shadow host instead of the window.
      for(let node=this;node;node=node.parentElement||node.getRootNode().host){
        if(node.scrollHeight>node.clientHeight&&/auto|scroll/.test(getComputedStyle(node).overflowY)){
          d.scroller=node;break;
        }
      }
      d.frame=requestAnimationFrame(()=>this.dragScroll(d));
    }
    d.x=e.clientX;d.y=e.clientY;
    const dx=d.x-d.edge,sign=Math.sign(dx);
    if(sign===d.direction)d.edge=d.x;
    else if(Math.abs(dx)>=32){
      if(d.direction)d.turns.push(e.timeStamp);
      d.edge=d.x;d.direction=sign;
      d.turns=d.turns.filter(t=>e.timeStamp-t<=950);
      if(!d.fromPicker&&d.turns.length>=3)d.remove=true;
    }
    this.dragTarget(d);
  }
  dragTarget(d){
    const hit=this.shadowRoot.elementFromPoint(d.x,d.y)?.closest("[data-drop]");
    const target=!d.remove&&hit&&hit.dataset.drop!==d.meal.date+"|"+d.meal.slot?hit:null;
    if(d.target!==target){
      d.target?.classList.remove("over");d.target=target;target?.classList.add("over");
    }
    d.ghost.classList.toggle("remove",d.remove);
    d.ghost.textContent=d.remove?this.t("Loslassen zum Löschen …","Release to delete …"):this.dish(d.meal.dish);
    const half=d.ghost.offsetWidth/2+4;
    d.ghost.style.left=Math.max(half,Math.min(innerWidth-half,d.x))+"px";
    d.ghost.style.top=(d.y<70?d.y+65:d.y-14)+"px";
  }
  dragScroll(d){
    if(this.drag!==d)return;
    const box=d.scroller?.getBoundingClientRect();
    const top=Math.max(0,box?.top||0),bottom=Math.min(innerHeight,box?.bottom??innerHeight);
    const speed=d.y<top+50?-10:d.y>bottom-50?10:0;
    if(speed&&!d.remove){
      (d.scroller||window).scrollBy({top:speed,behavior:"instant"});
      this.dragTarget(d);
    }
    d.frame=requestAnimationFrame(()=>this.dragScroll(d));
  }
  cancelDrag(){
    const d=this.drag;
    if(!d)return;
    this.drag=null;
    cancelAnimationFrame(d.frame);
    d.ghost?.remove();d.target?.classList.remove("over");
    this.main.classList.remove("dragging");d.source.classList.remove("moving");
    if(d.source.hasPointerCapture(d.pointer))d.source.releasePointerCapture(d.pointer);
  }
  async endDrag(e){
    const d=this.drag;
    if(!d||d.pointer!==e.pointerId)return;
    if(d.ghost){d.x=e.clientX;d.y=e.clientY;this.dragTarget(d)}
    this.cancelDrag();
    const m=d.meal;
    if(d.remove)return this.deleteMeal(m);
    if(!d.target)return;
    if(d.fromPicker)return this.addFromPicker(m.dish,d.target.dataset.drop);
    const [date,slot]=d.target.dataset.drop.split("|");
    await this.commit("save",{id:m.id,original_date:m.date,date,slot,name:this.dish(m.dish),
      votes:m.votes,status:"planned"});
  }
  suggestionsPage(){
    if(!this.picks.length) return `<p>${this.t("Keine passenden Gerichte. Prüfe freie Mahlzeiten, Eignung, Wochenlimits und Wiederholungspause.","No matches. Check free slots, dish suitability, weekly limits and repeat interval.")}</p>${this.previewGoals([])}`;
    return this.picks.map((p,i)=>`<label class="check box"><input type="checkbox" class="pick" value="${i}" checked>
      <span>${this.date(p.date,true)} · ${esc(this.getSlot(p.slot).name)}<br><strong>${esc(this.dish(p.dish))}</strong><br>
      ${this.tags(p.dish)}${this.dishInfo(p.dish)}
      <small>${this.t("Bewertung der Gruppe","Group rating")} ${this.score(p.average)} · ${p.last?this.t("Zuletzt","Last")+" "+p.last:this.t("Neu","New")}</small>
      ${this.reasons(p)}</span></label>`).join("")+
      `<div id="preview-goals" aria-live="polite">${this.previewGoals(this.picks)}</div>`+
      `<div class="bar">${btn("suggest",this.t("Neu würfeln","Shuffle"))}${btn("accept",this.t("Auswahl einplanen","Apply selection"),"","primary")}</div>`;
  }
  edit(){
    const m=this.draft,s=this.getSlot(m.slot),locked=m.status==="eaten";
    const attrs=locked?"disabled":"";
    return `${m.ritual?`<div class="box"><strong>↻ ${this.t("Wöchentliches Ritual","Weekly ritual")}</strong>
      <p>${this.t("Änderungen und Ausfälle gelten nur für diesen Termin. Die Wiederholung änderst du unter Gerichte → Details.","Changes or cancellations apply only to this date. Edit repeats under Dishes → Details.")}</p></div>`:""}
      <div class="grid"><label>${this.t("Datum","Date")}<input type="date" id="date" value="${m.date}" ${attrs}></label>
      <label>${this.t("Mahlzeit","Meal")}<select id="slot" ${attrs}>${this.options(m.date,m.slot)}</select></label></div>
      <label>${this.t("Gericht","Dish")}<input id="name" maxlength="100" autocomplete="off" value="${esc(m.name)}" ${attrs}></label>
      <div id="matches" hidden></div>
      <div id="dish-info">${this.byName(m.name)}</div>
      <h3>${this.t("Wer isst mit?","Who's eating?")}</h3>
      <div>${this.data.people.map(p=>{
        const active=p.id in m.votes;
        return `<div class="person line"><label class="check"><input type="checkbox" data-person="${p.id}" ${checked(active)}>${esc(p.name)}</label>
          <div class="stars" data-stars="${p.id}" ${!active||!s.rate||m.date>this.data.today?"hidden":""}>${this.stars(p.id)}</div></div>`;
      }).join("")}</div>
      <small>${this.t("Sterne sind freiwillig. Erneut tippen löscht eine Wertung. Nur gegessene Gerichte zählen.","Stars are optional. Tap again to clear. Only eaten dishes count.")}</small>
      <div class="flex">${m.date>this.data.today?"":btn("eaten",locked?this.t("Bewertungen speichern","Save ratings"):this.t("Als gegessen speichern","Mark eaten"),"","primary")}
      ${btn("planned",locked?this.t("Bestätigung zurücknehmen","Undo confirmation"):this.t("Plan speichern","Save plan"),"","soft")}
      ${m.id?btn("delete-meal",this.t("Aus Plan löschen","Delete from plan"),m.id,"delete-meal"):""}
      ${m.id&&!locked&&m.status!=="cancelled"?btn("cancelled",m.ritual?this.t("Diesmal auslassen","Skip this time"):this.t("Ausgefallen","Cancel meal")):""}</div>`;
  }
  options(date,slot){
    return this.data.slots.filter(s=>s.id===slot||s.days.includes(weekday(date))).map(s=>opt(s.id,s.name,s.id===slot)).join("");
  }
  stars(pid){
    const value=this.draft.votes[pid];
    return [1,2,3,4,5].map(k=>`<button type="button" aria-label="${k} ${this.t("von 5","of 5")}" aria-pressed="${k===value}"
      class="${k<=value?"lit":""}" data-act="star" data-key="${pid}|${k}">${k<=value?"★":"☆"}</button>`).join("");
  }
  category(key){return this.data.categories.find(c=>c.id===key)}
  dishRow(key){return this.data.dishes.find(d=>d.id===key)}
  tag(c){
    return `<span class="tag" style="--tag:${esc(c.color)}">${esc(c.icon)} ${esc(c.name)}</span>`;
  }
  icons(key,ids=this.dishRow(key)?.categories||[]){
    return ids.map(i=>{
      const c=this.category(i),name=esc(c.name);
      return `<span class="tag" role="img" style="--tag:${esc(c.color)}" title="${name}" aria-label="${name}">${esc(c.icon.trim()||"🏷️")}</span>`;
    }).join("");
  }
  tags(key){
    const ids=this.dishRow(key)?.categories||[];
    return ids.length?`<span class="tags">${ids.map(i=>this.tag(this.category(i))).join("")}</span>`:"";
  }
  tagOptions(cls,selected){
    return `<div class="tags">${this.data.categories.map(c=>`<label class="tag check" style="--tag:${esc(c.color)}">
      <input type="checkbox" class="${cls}" value="${c.id}" ${checked(selected.includes(c.id))}>
      ${esc(c.icon)} ${esc(c.name)}</label>`).join("")}</div>`;
  }
  slotOptions(cls,selected){
    return `<div class="flex">${this.data.slots.map(s=>`<label class="check">
      <input type="checkbox" class="${cls}" value="${s.id}" ${checked(selected.includes(s.id))}>${esc(s.name)}</label>`).join("")}</div>`;
  }
  dishInfo(key){
    const d=this.dishRow(key),parts=[];
    if(d.minutes)parts.push(d.minutes+" min");
    if(d.cents!=null)parts.push((d.cents/100).toLocaleString(this.de?"de-DE":"en-IE",{style:"currency",currency:"EUR"}));
    if(d.auto===false&&!d.rituals?.length)parts.push(this.t("Nur manuell","Manual only"));
    return parts.length?`<small>${parts.join(" · ")}</small><br>`:"";
  }
  byName(name){
    const d=this.data.dishes.find(row=>row.name.toLowerCase()===name.trim().toLowerCase());
    if(!d)return "";
    const link=/^https?:\/\//i.test(d.recipe||"")?`<a class="recipe" href="${esc(d.recipe)}" target="_blank" rel="noopener noreferrer">${this.t("Rezept öffnen ↗","Open recipe ↗")}</a>`:"";
    return this.tags(d.id)+this.dishInfo(d.id)+link+(d.notes?`<p class="note">${esc(d.notes)}</p>`:"");
  }
  get weekdays(){return this.de?["Mo","Di","Mi","Do","Fr","Sa","So"]:["Mo","Tu","We","Th","Fr","Sa","Su"]}
  reasons(p){
    const names=ids=>ids.map(k=>esc(this.category(k).name)).join(", ");
    const out=[];
    if(p.helps.length)out.push(this.t("Wochenziel","Weekly goal")+" · "+names(p.helps.map(i=>this.data.weekly[i].category)));
    if(p.preferred.length)out.push(this.t("Heute bevorzugt","Preferred today")+" · "+names(p.preferred.map(i=>this.data.weekly[i].category)));
    if(p.repeated.length)out.push(this.t("Kürzlich geplant, geringer gewichtet","Recently planned, lower weight")+" · "+names(p.repeated));
    return out.map(line=>`<br><small>${line}</small>`).join("");
  }
  previewGoals(picks){
    const {week,counts,next_counts}=this.data;
    if(!next_counts)return this.goals(picks);
    const next=dateAt(week,7);
    return this.goals(picks.filter(p=>p.date<next),counts,week)+
      this.goals(picks.filter(p=>p.date>=next),next_counts,next);
  }
  goals(picks=[],counts=this.data.counts,week=null){
    const {weekly}=this.data;
    if(!weekly.length)return "";
    const rows=weekly.map((r,i)=>{
      const num=counts[i]+picks.filter(p=>r.days.includes(weekday(p.date))&&(!r.slots.length||r.slots.includes(p.slot))
        &&this.dishRow(p.dish).categories?.includes(r.category)).length;
      const scope=[r.days.length===7?this.t("Mo–So","Mo–Su"):r.days.map(d=>this.weekdays[d-1]).join(" "),
        r.slots.length?r.slots.map(k=>esc(this.getSlot(k).name)).join(", "):this.t("Alle Mahlzeiten","All meals")].join(" · ");
      const target=r.kind==="prefer"?this.t("bevorzugt","preferred"):(r.kind==="min"?"≥ ":"≤ ")+r.target+"×";
      const miss=r.target-num;
      let note="",tone="";
      if(r.kind==="max"&&miss<0){tone="warn";note=this.t(`${-miss} über dem Limit`,`${-miss} over limit`)}
      else if(r.kind==="min"&&miss>0){tone="today";note=this.t(`Noch ${miss} offen`,`${miss} remaining`)}
      else if(r.kind!=="prefer")note="✓ "+this.t("Erfüllt","Met");
      return `<div class="goal"><div>${this.tag(this.category(r.category))}</div><b>${num}× / ${target}</b>
        <small>${scope} ${note?`· <span class="${tone}">${note}</span>`:""}</small></div>`;
    }).join("");
    const range=week?` · ${this.date(week)} – ${this.date(dateAt(week,6))}`:"";
    return `<details class="goals" open><summary>${this.t("Wochenziele","Weekly goals")}${range}</summary>${rows}</details>`;
  }
  categoryPage(){
    const {categories,weekly,sources}=this.cats;
    const kinds={min:this.t("Mindestens","At least"),max:this.t("Höchstens","At most"),prefer:this.t("Bevorzugen","Prefer")};
    return `<small>${this.t("Emoji, Name und Farbe sind frei wählbar. Die Zuordnung erfolgt unter Gerichte → Details.","Choose an emoji, a name and a color. Assign them in Dishes → Details.")}</small>
      <div>${categories.map(c=>`<div class="catrow line" data-id="${c.id}">
        <input aria-label="Emoji" class="cat-icon" maxlength="16" value="${esc(c.icon)}">
        <input aria-label="Name" class="cat-name" data-id="${c.id}" maxlength="100" value="${esc(c.name)}">
        <input type="color" aria-label="${this.t("Farbe","Color")}" class="cat-color" value="${esc(c.color)}">
        ${btn("cat-delete",this.t("Entfernen","Remove"),c.id)}</div>`).join("")}</div>
      ${btn("cat-new","＋ "+this.t("Kategorie","Category"),"","soft")}
      <h3>${this.t("Wochenregeln","Weekly rules")}</h3>
      <small>${this.t("Pro Mahlzeit zählt jede Kategorie einmal. Der Zufallsplan hält Obergrenzen ein und versucht, Mindestziele zu erreichen. Manuelle Einträge bleiben stehen.","Each category counts once per slot. Suggestions respect caps and aim for minimums. Manual entries are preserved.")}</small>
      ${weekly.map((r,i)=>`<section class="rule-row box stack"><div class="grid">
        <label>${this.t("Kategorie","Category")}<select class="category-select">${categories.map(c=>opt(c.id,c.name,c.id===r.category)).join("")}</select></label>
        <label>${this.t("Regel","Rule")}<select class="kind">${Object.entries(kinds).map(([v,n])=>opt(v,n,r.kind===v)).join("")}</select></label>
        <label class="target-label" ${r.kind==="prefer"?"hidden":""}>${this.t("Anzahl","Target")}<input class="target" type="number" min="0" max="999" step="1" value="${esc(r.target)}"></label></div>
        <div class="flex">${this.weekdays.map((day,j)=>`<label class="check"><input type="checkbox" class="rule-day" value="${j+1}" ${checked(r.days.includes(j+1))}>${day}</label>`).join("")}</div>
        <div><small>${this.t("Gilt für · leer bedeutet alle Mahlzeiten","Applies to · empty means all slots")}</small>
          ${this.slotOptions("rule-slot",r.slots)}</div>
        ${btn("cat-unrule",this.t("Regel entfernen","Remove rule"),i)}
        </section>`).join("")}
      ${categories.length?btn("cat-rule","＋ "+this.t("Regel","Rule"),"","soft"):""}
      <section class="box"><h3>${this.t("Abwechslung","Variety")}</h3>
        <small>${this.t("Kategorien aus diesen Mahlzeiten erhalten am selben Tag danach und am Folgetag weniger Gewicht. Ohne Auswahl ist die Funktion aus.","Reduce the weight of categories from these slots later that day and the following day. Leave empty to disable.")}</small>
        ${this.slotOptions("source-slot",sources)}</section>
      ${btn("save-categories",this.t("Kategorien und Regeln speichern","Save categories and rules"),"","primary")}`;
  }
  categoryAction(action,key){
    const categories=this.all(".catrow").map(row=>({id:row.dataset.id,
      name:row.querySelector(".cat-name").value.trim(),icon:row.querySelector(".cat-icon").value.trim(),
      color:row.querySelector(".cat-color").value}));
    const weekly=this.all(".rule-row").map(row=>({
      category:row.querySelector(".category-select").value,kind:row.querySelector(".kind").value,
      target:row.querySelector(".target").valueAsNumber,
      days:[...row.querySelectorAll(".rule-day:checked")].map(e=>+e.value),
      slots:[...row.querySelectorAll(".rule-slot:checked")].map(e=>e.value)
    }));
    const sources=this.all(".source-slot:checked").map(e=>e.value);
    this.cats={categories,weekly,sources};
    if(action==="cat-new")categories.push({id:id(),name:"",icon:"🍽️",color:"#008680"});
    if(action==="cat-delete"){
      const count=this.data.dishes.filter(d=>d.categories?.includes(key)).length;
      if((count||weekly.some(r=>r.category===key))&&!confirm(this.t(
        `Kategorie aus ${count} Gerichten und zugehörige Regeln beim Speichern entfernen?`,
        `Remove this category from ${count} dishes and delete its rules on save?`)))return;
      this.cats.categories=categories.filter(c=>c.id!==key);
      this.cats.weekly=weekly.filter(r=>r.category!==key);
    }
    if(action==="cat-rule")weekly.push({category:categories[0].id,kind:"min",target:1,days:[1,2,3,4,5,6,7],slots:[]});
    if(action==="cat-unrule")weekly.splice(+key,1);
    if(action==="save-categories"){
      if(weekly.some(r=>!r.days.length))throw {code:"weekdays"};
      for(const r of weekly)if(r.kind==="prefer")r.target=0;
      if(categories.some(c=>!c.name)||weekly.some(r=>!Number.isInteger(r.target)||r.target<0||r.target>999))throw {code:"invalid"};
      this.filter.clear();this.selected.clear();
      this.notice=this.t("Kategorien und Regeln gespeichert","Categories and rules saved");
      return this.commit("categories",this.cats,"library");
    }
    this.render();
    if(action==="cat-new")this.all(".cat-name").at(-1).focus();
    if(action==="cat-rule")this.all(".category-select").at(-1).focus();
  }
  library(){
    return `<section class="library stack">
      <div class="flex tools"><select id="sheet-mode" aria-label="${this.t("Tabelle","Table")}">
        ${Object.entries(this.sheetNames).map(([v,label])=>opt(v,label,v===this.sheet)).join("")}</select>
      ${this.admin?btn("category-page",this.t("Kategorien & Regeln","Categories & rules"),"","soft"):""}</div>
      <details class="batch" ${this.batch?"open":""}><summary>＋ ${this.t("Gerichte hinzufügen","Add dishes")}</summary>
        <label>
          <small>${this.t("Ein Gericht pro Zeile. Bestehende Namen werden übersprungen.","One dish per line. Existing names are skipped.")}</small>
          <textarea id="dish-names" rows="3" placeholder="${this.t("Spaghetti Bolognese&#10;Kartoffelgratin","Spaghetti Bolognese&#10;Potato gratin")}">${esc(this.batch)}</textarea>
        </label>
        <div class="bar"><small id="batch-count">${this.batchCount()}</small>
          ${btn("dish-add",this.t("Hinzufügen","Add"),"","primary")}</div>
      </details>
      <div class="flex filters"><input type="search" id="dish-search" aria-label="${this.t("Suchen","Search")}"
        placeholder="${this.t("Gericht suchen","Find dish")}" value="${esc(this.query)}">
        ${this.tab(false)}${this.tab(true)}</div>
      ${this.data.categories.length?`<details ${this.filter.size?"open":""}><summary>${this.t("Nach Kategorien filtern","Filter by categories")}</summary>
      <small>${this.t("Alle ausgewählten Kategorien müssen passen.","Match all selected categories.")}</small>
      ${this.tagOptions("filter-tag",[...this.filter])}</details>`:""}
      <div class="save-note" role="status" aria-live="polite">${esc(this.notice)}</div>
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
  get sheetNames(){
    return {categories:this.t("Kategorien","Categories"),slots:this.t("Mahlzeiten","Meals"),
      rituals:this.t("Rituale","Rituals"),properties:this.t("Eigenschaften","Properties"),ratings:this.t("Bewertungen","Ratings")};
  }
  columns(){
    const t=this.t.bind(this),{stats,people,categories,slots}=this.data;
    const field=(key,label)=>({key,label,read:d=>d[key]});
    switch(this.sheet){
      case "categories":return categories.map(c=>({key:c.id,label:c.name,icon:c.icon||"🏷️",color:c.color,
        read:d=>!!d.categories?.includes(c.id)}));
      case "slots":return [{key:"auto",label:t("Zufall","Random"),read:d=>!d.rituals?.length&&d.auto!==false},
        ...slots.map(s=>({key:s.id,label:s.name,read:d=>!!d.slots?.includes(s.id)}))];
      case "rituals":return this.weekdays.map((label,i)=>({key:String(i+1),label,
        disabled:!this.getSlot(this.slotKey).days.includes(i+1),
        read:d=>!!d.rituals?.some(r=>r.day===i+1&&r.slot===this.slotKey)}));
      case "properties":return [field("minutes","Min."),field("cents",t("Kosten €","Cost €")),
        field("recipe",t("Rezeptlink","Recipe URL")),field("notes",t("Notizen","Notes"))];
      case "ratings":return [{key:"average",label:"Ø ★",read:d=>stats[d.id].average},
        {key:"count",label:t("Gegessen","Eaten"),read:d=>stats[d.id].count},
        ...people.map(p=>({key:p.id,label:p.name,read:d=>stats[d.id].people[p.id]?.average}))];
    }
  }
  cell(d,col){
    const val=col.read(d),key=col.key,label=esc(d.name+" · "+col.label);
    if(this.sheet==="ratings")return `<span class="score">${key==="count"?val:this.score(val)}</span>`;
    if(this.sheet==="properties"){
      const attrs=`data-field="${key}" aria-label="${label}"`;
      if(key==="notes")return `<textarea ${attrs} rows="2" maxlength="2000">${esc(val)}</textarea>`;
      const fmt=key==="cents"&&val!=null?(val/100).toFixed(2).replace(".",this.de?",":"."):val;
      return `<input ${attrs} value="${esc(fmt)}" ${key==="recipe"?'type="url" class="wide" maxlength="2048" placeholder="https://"':
        key==="minutes"?'inputmode="numeric"':'inputmode="decimal"'}>`;
    }
    if(col.disabled)return "—";
    if(key==="auto"&&d.rituals?.length)return `<span class="ritual" title="${this.sheetNames.rituals}">↻</span>`;
    return `<label class="mark" title="${label}"><input type="checkbox" aria-label="${label}"
      data-field="${key==="auto"?"auto":this.sheet}" value="${key}" ${checked(val)}></label>`;
  }
  dishList(){
    const term=this.query.trim().toLowerCase(),cols=this.columns(),t=this.t.bind(this);
    const rows=this.data.dishes.filter(d=>!!d.archived===this.archived && d.name.toLowerCase().includes(term)
      && [...this.filter].every(key=>d.categories?.includes(key)));
    const byName=(a,b)=>a.name.localeCompare(b.name,this.de?"de":"en",{numeric:true});
    const sort=cols.find(c=>c.key===this.sortKey);
    rows.sort((a,b)=>{
      if(!sort)return this.direction*byName(a,b);
      const x=sort.read(a),y=sort.read(b);
      if(x==null||y==null)return (x==null)-(y==null)||byName(a,b);
      return this.direction*(typeof x==="string"?x.localeCompare(y):x-y)||byName(a,b);
    });
    const head=(key,label,icon,color)=>`<th scope="col" aria-sort="${key!==this.sortKey?"none":this.direction===1?"ascending":"descending"}">
      <button type="button" data-act="sort" data-key="${key}" title="${esc(label)}">${icon?`<span class="emoji" style="--tag:${esc(color)}">${esc(icon)}</span>`:""}${esc(label)}${key===this.sortKey?(this.direction===1?" ↑":" ↓"):""}</button></th>`;
    const props=this.sheet==="properties",cats=this.sheet==="categories"&&cols.length>0;
    const help={
      categories:t("Gerichte links für Sammeländerungen markieren.","Select dishes on the left for bulk changes."),
      slots:t("Ohne Mahlzeit gilt das Gericht für alle. ↻ Rituale sind vom Zufall ausgenommen.","No slot selected means all slots. ↻ Rituals are excluded from suggestions."),
      rituals:t("Feste Termine ab heute. Ein Strich bedeutet, dass die Mahlzeit an dem Tag entfällt.","Repeat from today. Dashes mark unavailable weekdays."),
      properties:t("Felder speichern beim Verlassen.","Fields save when you leave them."),
      ratings:t("Alle Wochen · Bewertungen im Plan ändern.","All weeks · Edit ratings in the plan.")};
    const tools=this.sheet==="rituals"?`<select id="ritual-slot" aria-label="${t("Mahlzeit","Meal")}">${this.data.slots.map(s=>opt(s.id,s.name,s.id===this.slotKey)).join("")}</select>`:"";
    const bulk=cats?`<div class="bulk flex" hidden><small id="selection"></small><select id="bulk-category" aria-label="${t("Kategorie","Category")}">${cols.map(c=>opt(c.key,c.icon+" "+c.label,false)).join("")}</select>
      ${btn("bulk",t("Zuweisen","Assign"),"add") }${btn("bulk",t("Entfernen","Remove"),"remove")}${btn("clear",t("Abwählen","Clear"))}</div>`:"";
    return `<div class="stack">${tools}<small>${help[this.sheet]}</small>${bulk}
      ${!rows.length?`<p>${t("Keine passenden Gerichte","No matching dishes")}</p>`:`<div class="sheet" tabindex="0">
      <table aria-label="${this.sheetNames[this.sheet]}"><thead><tr>${head("name",t("Gericht","Dish"))}${cols.map(c=>head(c.key,c.label,c.icon,c.color)).join("")}
      ${props?`<th>${t("Archiv","Archive")}</th>`:""}</tr></thead><tbody>
      ${rows.map(d=>`<tr data-row="${d.id}"><th scope="row">${props?`<input data-field="name" maxlength="100" aria-label="${t("Gericht","Dish")}" value="${esc(d.name)}">`:
        cats?`<label class="namecell"><input class="row-select" type="checkbox" value="${d.id}" ${checked(this.selected.has(d.id))}>${esc(d.name)}</label>`:esc(d.name)}</th>
        ${cols.map(c=>`<td>${this.cell(d,c)}</td>`).join("")}
        ${props?`<td>${btn("dish-toggle",this.archived?t("Wiederherstellen","Restore"):t("Archivieren","Archive"),d.id)}</td>`:""}</tr>`).join("")}
      </tbody></table></div>`}</div>`;
  }
  selection(){
    const bar=this.find(".bulk");
    if(!bar)return;
    bar.hidden=!this.selected.size;
    this.find("#selection").textContent=this.selected.size+" "+this.t("markiert","selected");
  }
  redraw(keep=false){
    const old=this.find(".sheet");
    const x=old?.scrollLeft,y=old?.scrollTop;
    this.find("#dish-list").innerHTML=this.dishList();
    const sheet=this.find(".sheet");
    if(keep&&sheet&&old)sheet.scrollTo(x,y);
    this.selection();
  }
  async changeSheet(el){
    const value=el.value;
    if(!await this.settled()){
      el.value=el.id==="sheet-mode"?this.sheet:this.slotKey;
      return;
    }
    if(el.id==="sheet-mode")this.sheet=value;else this.slotKey=value;
    this.selected.clear();this.sortKey="name";this.direction=1;
    this.redraw();
  }
  async settled(){
    while(this.saving)if(!await this.saving)return false;
    return true;
  }
  saveCell(el){
    const field=el.dataset.field,id=el.closest("tr").dataset.row;
    const args={ids:[id],field,value:el.type==="checkbox"?el.checked:el.value};
    if(field==="categories"||field==="slots")args.key=el.value;
    if(field==="rituals"){args.key=this.slotKey;args.day=Number(el.value)}
    this.enqueue(async()=>{
      if(field==="name"){
        this.data=await this.request("rename_dish",{id,name:args.value.trim()});
        if(el.value===args.value)el.value=this.dish(id);
        return;
      }
      if(field==="minutes"||field==="cents"){
        const raw=args.value.trim().replace(",",".");
        if(raw&&!(field==="minutes"?/^\d+$/:/^\d+(\.\d{1,2})?$/).test(raw))throw {code:"number"};
        args.value=raw?Math.round(Number(raw)*(field==="minutes"?1:100)):null;
        if(raw&&!Number.isSafeInteger(args.value))throw {code:"number"};
      }
      if(field==="recipe")args.value=args.value.trim();
      this.data=await this.request("dish_cells",args);
    });
  }
  enqueue(write){
    const status=this.find(".save-note");
    status.textContent=this.t("Speichert …","Saving …");
    // Use the revision returned by the previous edit, even for rapid taps.
    const prior=this.saving;
    const task=(async()=>{
      if(prior&&!await prior)return false;
      await write();
      return true;
    })().catch(err=>{
      this.selected.clear();this.redraw(true);
      this.error(err);
      return false;
    });
    this.saving=task;
    task.then(ok=>{
      if(this.saving!==task)return;
      this.saving=null;
      this.notice=ok?this.t("Gespeichert","Saved"):this.t("Nicht gespeichert. Eingaben prüfen.","Not saved. Check entries.");
      status.textContent=this.notice;
      if(ok){
        this.shadowRoot.querySelector("[role=alert]").textContent="";
        if(this.sheet==="categories"&&this.filter.size){
          this.selected.clear();this.redraw(true);
        }
      }
    });
  }
  async updateLibrary(action,args){
    this.busy=true;
    this.main.inert=true;
    try{
      this.data=await this.request(action,args);
      this.selected.clear();
      if(action==="add_dishes"){
        const {added,duplicate,archived}=this.data.report;
        this.notice=this.t(`${added} hinzugefügt · ${duplicate} doppelt · ${archived} bereits im Archiv`,
          `${added} added · ${duplicate} duplicates · ${archived} already archived`);
        this.batch="";this.query="";this.archived=false;this.filter.clear();
      }else if(action==="dish_cells"){
        this.notice=this.t("Gespeichert","Saved")+" · "+args.ids.length;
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
    if(el.classList.contains("pick")){
      const selected=this.all(".pick:checked").map(node=>this.picks[+node.value]);
      this.find("#preview-goals").innerHTML=this.previewGoals(selected);
      this.find('[data-act="accept"]').disabled=!selected.length;
      return;
    }
    if(el.classList.contains("row-select")){
      if(el.checked)this.selected.add(el.value);else this.selected.delete(el.value);
      this.selection();return;
    }
    if(el.classList.contains("filter-tag")){
      if(el.checked)this.filter.add(el.value);else this.filter.delete(el.value);
      this.selected.clear();this.settled().then(()=>this.redraw());return;
    }
    if(el.classList.contains("kind")){
      el.closest(".rule-row").querySelector(".target-label").hidden=el.value==="prefer";return;
    }
    if(el.classList.contains("cat-name")){
      for(const option of this.all(".category-select option"))if(option.value===el.dataset.id)option.textContent=el.value;
      return;
    }
    if(el.id==="dish-names"){
      this.batch=el.value;
      this.find("#batch-count").textContent=this.batchCount();
      return;
    }
    if(el.id==="dish-search"){
      this.query=el.value;
      this.selected.clear();this.settled().then(()=>this.redraw());
      return;
    }
    if(el.id==="name"){
      this.find("#dish-info").innerHTML=this.byName(el.value);
      const term=el.value.trim().toLowerCase(), matches=this.find("#matches");
      matches.innerHTML=this.data.dishes.filter(x=>!x.archived&&x.name.toLowerCase().includes(term)).slice(0,8)
        .map(x=>btn("pick",esc(x.name)+" · "+this.score(this.data.stats[x.id].average)+this.tags(x.id),x.id,"suggest")).join("");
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
    if(a==="drawer"){
      this.drawer=!this.drawer;this.render();
      if(!this.drawer||this.desktop.matches)this.find(this.drawer?"#picker-search":".picker-toggle")?.focus({preventScroll:true});
      return;
    }
    if(a==="choose"){this.chooseDish(this.choice===k?null:k);return}
    if(a==="picker-reset"){
      Object.assign(this.pickerState,{query:"",slot:"",categories:[],sort:"weight"});
      this.render();return;
    }
    if(this.page==="library"&&!await this.settled())return;
    if(a==="sort"){
      this.direction=k===this.sortKey?-this.direction:k==="name"?1:-1;this.sortKey=k;
      this.redraw(true);this.find(".save-note").textContent=this.columns().find(c=>c.key===k)?.label||this.t("Gericht","Dish");return;
    }
    if(a==="clear"){this.selected.clear();this.redraw(true);return}
    if(a==="bulk"){
      const ids=[...this.selected],key=this.find("#bulk-category").value;
      if(ids.length)return this.updateLibrary("dish_cells",{ids,key,field:"categories",value:k==="add"});
      return;
    }
    if(a==="library"){
      this.filter=new Set();
      this.query=this.batch=this.notice="";
      this.selected=new Set();this.sheet="categories";this.sortKey="name";this.direction=1;
      this.slotKey=this.data.slots.at(-1).id;this.archived=false;this.page="library";
      this.render();return;
    }
    if(a==="dish-tab"){
      this.archived=k==="1";this.selected.clear();this.query="";this.notice="";
      this.render();return;
    }
    if(a==="dish-add"){
      const names=this.batchNames();
      if(!names.length||names.length>1000)throw {code:"batch"};
      if(names.some(n=>[...n.normalize("NFKC").replace(/\s+/g," ")].length>100))throw {code:"dish_name"};
      return this.updateLibrary("add_dishes",{names});
    }
    if(a==="dish-toggle")return this.updateLibrary("archive_dish",{id:k,archived:!this.archived});
    if(a==="category-page"){
      const {categories,weekly,sources}=this.data;
      this.cats=JSON.parse(JSON.stringify({categories,weekly,sources}));
      this.page="categoryPage";this.render();return;
    }
    if(a.startsWith("cat-")||a==="save-categories")return this.categoryAction(a,k);
    if(a==="back"&&this.page==="categoryPage"){this.page="library";this.render();return}
    if(a==="back"){this.page="plan";return this.load()}
    if(a==="view"){
      if(k===this.mode)return;
      this.busy=true;
      try{
        const data=await this.request("view",{view:k,week:null});
        this.selectedView=k;this.browseWeek=null;this.data=data;this.render();
        this.find(`.views [data-key="${k}"]`).focus({preventScroll:true});
      }finally{this.busy=false}
      return;
    }
    if(["today","prev","next"].includes(a)){
      this.browseWeek=a==="today"?null:dateAt(this.data.week,a==="prev"?-7:7);
      return this.load();
    }
    if(a==="delete-meal")return this.deleteMeal(this.data.meals.find(m=>m.id===k));
    if(a==="add"){
      const [date,slot]=k.split("|"), ids=this.getSlot(slot).people;
      const people=ids.length?ids:this.data.people.map(p=>p.id);
      this.draft={date,slot,status:"planned",name:"",votes:Object.fromEntries(people.map(p=>[p,null]))};
      this.page="edit";
    }else if(a==="edit"){
      const m=this.data.meals.find(x=>x.id===k);
      this.draft={...m,original_date:m.date,name:this.dish(m.dish),votes:{...m.votes}};
      this.page="edit";
    }else if(a==="pick"){
      this.find("#dish-info").innerHTML=this.byName(this.dish(k));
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
      return this.commit("save",{id:m.id,original_date:m.original_date,date:this.find("#date").value,slot:this.find("#slot").value,
        name:this.find("#name").value,status:a,votes});
    }else if(a==="stats"){this.page="stats"}
    else if(a==="suggest"){
      this.busy=true;
      try{this.picks=await this.request("suggest");this.page="suggestionsPage"}finally{this.busy=false}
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
      this.config={...this.config,[key]:e.target.type==="checkbox"?e.target.checked:e.target.value};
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
    <label>${de?"Startansicht":"Default view"}<select name="view">
    ${opt("week",de?"Eine Woche":"One week",!c.view||c.view==="week")}
    ${opt("five_days",de?"5 Tage ab heute":"5 days from today",c.view==="five_days")}
    ${opt("today_tomorrow",de?"Heute + Morgen":"Today + tomorrow",c.view==="today_tomorrow")}
    ${opt("today",de?"Nur heute":"Today only",c.view==="today")}</select></label>
    <label>${de?"Gerichteauswahl neben dem Plan":"Dish sidebar"}<select name="dish_sidebar">
    ${opt("auto",de?"Automatisch (Maus oder Trackpad)":"Auto (mouse or trackpad)",!c.dish_sidebar||c.dish_sidebar==="auto")}
    ${opt("always",de?"Immer":"Always",c.dish_sidebar==="always")}
    ${opt("never",de?"Nie":"Never",c.dish_sidebar==="never")}</select></label>
    <label>${de?"Sprache":"Language"}<select name="language">
    ${opt("","Home Assistant",!c.language)}${opt("de","Deutsch",c.language==="de")}${opt("en","English",c.language==="en")}</select></label>
    <label>${de?"Sensor für Aktualisierungen":"Update sensor"}<input name="entity" value="${esc(c.entity||"sensor.ourmeals")}"></label>
    <label class="check"><input type="checkbox" name="compact_week" ${checked(c.compact_week!==false)}>${de?"5 Tage und Woche auf breiten Karten kompakt anzeigen":"Compact 5-day and week views on wide cards"}</label>
    <label class="check"><input type="checkbox" name="show_goals" ${checked(c.show_goals!==false)}>${de?"Wochenziele in der Wochenansicht anzeigen":"Show goals in week view"}</label></div>`;
  }
}
customElements.define("ourmeals-editor",Editor);
customElements.define("ourmeals-card",OurMeals);
window.customCards=window.customCards||[];
window.customCards.push({type:"ourmeals-card",name:"ourMeals",description:"Familien-Wochenplan · Family meal planner",preview:true});
})();
