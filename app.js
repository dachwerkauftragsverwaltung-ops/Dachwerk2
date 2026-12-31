let photos=[], currentOrderId=null, deletedOrderStats=[]; const ORDERS_KEY='dw_preview_orders_v3', MAT_KEY='dw_preview_materials_v3', SET_KEY='dw_preview_setup_v3';
const $=id=>document.getElementById(id), uid=()=> (window.crypto&&crypto.randomUUID?crypto.randomUUID():'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const r=Math.random()*16|0;return(c==='x'?r:(r&3|8)).toString(16)}));
let cloudBusy=false, cloudInitialized=false, cloudChannel=null, cloudRefreshPending=false;let dachwerkTasks=[],taskUsers=[],manualEmployeeNames=[];
function sb(){return window.dachwerkSupabase||null}
function isCloudUser(){return !!(sb()&&window.dachwerkUser&&window.dachwerkProfile&&window.dachwerkProfile.approved)}
function permissionLevel(){return window.dachwerkProfile?.is_admin?4:Number(window.dachwerkProfile?.permission_level??1)}
function canEditOrders(){return permissionLevel()>=2}
function canEditSpecificOrder(id){return canEditOrders()||dachwerkTasks.some(t=>t.order_id===id&&t.assigned_to===window.dachwerkUser?.id)}
function canManageMaterials(){return permissionLevel()>=3}
function cloudError(err,where){console.error('DACHWERK Supabase '+where,err);alert(where+' fehlgeschlagen: '+(err?.message||'Unbekannter Fehler'));}
function read(k,f){try{return JSON.parse(localStorage.getItem(k)||'null')??f}catch{return f}} function write(k,v){localStorage.setItem(k,JSON.stringify(v))}
const defaultM=[['02 ATTIKA ABDECKUNG Aluminium','m'],['02 Alublech 0,7mm','m²'],['02 Alublech Anthrazit 0,7 mm','m²'],['02 Kehldichtstreifen','m'],['02 Kehlabdeckung Zinkblech','m'],['02 Zinkblech 0,7 mm','m²'],['03 Fallrohr Waschbär Abwehrschutz','Stück'],['03 Standrohr LORO X mit Klappe 1000 mm','Stück'],['03 Standrohr LORO X mit Klappe 2000 mm','Stück'],['03-LORO-X Rohrschelle','Stück'],['03 Zink Dachrinne 6-teilig','m'],['03 Zink Dachrinne komplett','m'],['03 Zink Dachrinneneisen','Stück'],['03 Zink Dachrinnenzubehör','Stück'],['03 Zink Fallrohr 100er','m'],['03 Zink Fallrohrschellen 100er','Stück'],['04 Kemperol 1K Flüssigkunststoff','kg'],['04 Kemperol 1K Grundierung','kg'],['04 Kemperol Notpflaster','Stück'],['04 Kemperol Vlies','m²'],['05 ALWITRA VGSK Evalon KS Bahnen','m²'],['05 ALWITRA Verbundblech Evalon','m'],['05 ALWITRA Wandanschlüsse','m'],['06 Allwetter Dichtmasse','Stück'],['06 Bitu-Dicht Spezial 310 ml Kartusche','Stück'],['06 Bornit Kaltspachtel','kg'],['06 Acryl','Stück'],['06 EPDM Notpflaster','Stück'],['06 IWETEC Alles Dicht','Stück'],['06 Wand-Kaminanschluss Band','m'],['07 Alu Wandanschlussschiene','m'],['07 Dachausstiegfenster','Stück'],['07 Fugendichtmasse','Stück'],['07 Kaminkopfabdeckung','Stück'],['07 Kaminsanierung komplett','Stück'],['07 Wand-Kaminanschlüsse erneuern','m'],['08 Antennenziegel Blei','Stück'],['08 Dachtritte aus verzinktem Stahl','m'],['08 Eternit Wabenziegel','Stück'],['08 Frankfurter Pfanne','Stück'],['08 Greaton Ziegel Harmonie','Stück'],['08 Jakobi Hohlpfanne','Stück'],['08 Lüftungsrohr auf Frankfurter Pfanne','Stück'],['08 Schiefer Schindeln','Stück'],['09 DACH Laubfang Gully 100er Edelstahl','Stück'],['09 DACH Laubfangkorb','Stück'],['09 DACH Laubstopp Dachrinnenschutz','Stück'],['09 Walz Blei','kg'],['10 Bitumen Voranstrich','Liter'],['10 Bitumenschweißbahn VEDAC PYE PV 200 S 5 EN','m²'],['11 Dachlatten F/T','m'],['11 Edelstahl Spengler Schrauben','Stück'],['12 ABS Dachsicherungshaken','Stück'],['12 Dachsicherungshaken','Stück']];
const defaultS=[['12 Hubsteiger Stunden','Stunden'],['12 Gerüst - Leihdauer 4 Wochen','m²'],['12 Rollgerüst','Stück'],['12 Bockgerüst','Stück'],['12 Dachbockgerüst','Stück']];
let materials=read(MAT_KEY,defaultM.map(x=>({id:uid(),name:x[0],unit:x[1]}))), setups=read(SET_KEY,defaultS.map(x=>({id:uid(),name:x[0],unit:x[1]}))), orders=read(ORDERS_KEY,[]);
function showView(n){if(n==='auftraege'&&permissionLevel()<1){alert('Die Auftragsübersicht ist erst ab Berechtigungsstufe 1 freigegeben.');return}if(n==='freigaben'&&!window.dachwerkProfile?.is_admin){alert('Benutzerfreigaben sind ausschließlich Administratoren vorbehalten.');return}if(n==='auftrag'&&!canEditOrders()&&!(currentOrderId&&canEditSpecificOrder(currentOrderId))){alert('Deine Berechtigungsstufe erlaubt keine Auftragsbearbeitung.');return}if(n==='stammdaten'&&permissionLevel()<1){alert('Für diesen Bereich fehlt die Berechtigung.');return}if(['buero','auswertung','tagesplan'].includes(n)&&permissionLevel()<4&&!window.dachwerkProfile?.is_admin){alert('Dieser Bereich ist erst ab Berechtigungsstufe 4 freigegeben.');return}document.querySelectorAll('.appview').forEach(v=>v.hidden=true);let v=$('view-'+n);if(!v)return;v.hidden=false;document.querySelectorAll('.navbtn').forEach(b=>b.classList.toggle('active',b.dataset.view===n));if(n==='auftraege')renderOrders();if(n==='meineaufgaben'){loadDachwerkTasks();renderMyTasks();}if(n==='buero')renderOffice();if(n==='auswertung')renderAuswertung();if(n==='stammdaten')renderMasters()}
function nextNo(dateValue){let d=dateValue||new Date().toISOString().slice(0,10);let nums=orders.map(o=>String(o.auftragsnr||'')).filter(x=>x.startsWith(d+'-')).map(x=>parseInt(x.split('-').pop(),10)||0);return d+'-'+(Math.max(0,...nums)+1)}
async function newOrder(){if(!canEditOrders()){alert('Du darfst keine Aufträge erstellen.');return}currentOrderId=null;showView('auftrag');resetForm();$('auftragsnr').value=nextNo($('datum').value);updateLabel()}
function toggleCustomerConfirmation(){const card=$('customerConfirmationCard');const button=$('customerConfirmationOverlay')?.querySelector('button');if(!card)return;window.noCustomerConfirmation=!window.noCustomerConfirmation;card.classList.toggle('no-customer-confirmation',window.noCustomerConfirmation);if(button)button.textContent=window.noCustomerConfirmation?'Kundenbestätigung wieder anzeigen':'Ohne Kundenbestätigung weiterarbeiten'}
function resetForm(){window.noCustomerConfirmation=false;$('customerConfirmationCard')?.classList.remove('no-customer-confirmation');const confirmationButton=$('customerConfirmationOverlay')?.querySelector('button');if(confirmationButton)confirmationButton.textContent='Ohne Kundenbestätigung weiterarbeiten';['angebotsnr','kunde','kontakt','objekt','montageHinweis','arbeiten','signOrt'].forEach(i=>$(i).value='');let d=new Date().toISOString().slice(0,10);$('datum').value=d;$('auftragsnr').value=nextNo(d);$('montageDatum').value=d;$('montageZeit').value='08:00';$('signDatum').value=d;$('status').value='offen';$('addressStatus').textContent='';photos=[];renderPhotos();$('employeeRows').innerHTML='';addEmployeeRow();$('fahrtkostenRows').innerHTML='';addFahrtkosten({datum:d,betrag:'49.00'});$('material').innerHTML='';addMaterial();$('baustellenkosten').innerHTML='';addSetupRow();clearSig('sigKunde');clearSig('sigFirma');updateLabel()}
function addFahrtkosten(d={}){const box=$('fahrtkostenRows');const row=document.createElement('div');row.className='travel-row';const date=input('Datum',d.datum||$('datum').value,'travel-date');date.type='date';const amount=input('Betrag (€)',d.betrag??'49.00','travel-amount');amount.type='number';amount.min='0';amount.step='0.01';amount.addEventListener('input',updateFahrtkostenSum);const km=input('Kilometer',d.km??'','travel-km');km.type='number';km.min='0';km.step='0.1';const del=document.createElement('button');del.type='button';del.textContent='×';del.title='Fahrtkosten entfernen';del.onclick=()=>{row.remove();updateFahrtkostenSum()};row.append(date,amount,km,del);box.appendChild(row);updateFahrtkostenSum()}
function getFahrtkosten(){return [...document.querySelectorAll('#fahrtkostenRows .travel-row')].map(r=>({datum:r.querySelector('.travel-date').value,betrag:r.querySelector('.travel-amount').value,km:r.querySelector('.travel-km').value})).filter(x=>x.datum||x.betrag||x.km)}
function updateFahrtkostenSum(){const total=getFahrtkosten().reduce((a,x)=>a+(parseFloat(String(x.betrag||'0').replace(',','.'))||0),0);const el=$('fahrtkostenSum');if(el)el.textContent='Summe Fahrtkosten: '+total.toFixed(2).replace('.',',')+' €'}
function updateLabel(){let o=orders.find(x=>x.id===currentOrderId);$('currentOrderLabel').textContent=o?(o.auftragsnr+' · '+(o.kunde||o.objekt||'Auftrag')):'Neuer Auftrag'}
function input(ph,val,cls=''){let i=document.createElement('input');i.placeholder=ph;i.value=val||'';i.className=cls;if(cls==='qty'){i.readOnly=true;i.setAttribute('aria-label','Verbrauch bearbeiten');i.title='Tippen, um Verbrauch groß zu bearbeiten';i.addEventListener('click',()=>openConsumptionEditor(i));}return i}
let consumptionTarget=null;
function openConsumptionEditor(target){consumptionTarget=target;const modal=$('consumptionModal');$('consumptionText').value=target.value||'';modal.hidden=false;document.body.classList.add('modal-open');setTimeout(()=>$('consumptionText').focus(),50)}
function closeConsumptionEditor(save){if(save&&consumptionTarget){consumptionTarget.value=$('consumptionText').value;consumptionTarget.dispatchEvent(new Event('input',{bubbles:true}));} $('consumptionModal').hidden=true;document.body.classList.remove('modal-open');consumptionTarget=null}
function voiceConsumption(){if(!('webkitSpeechRecognition'in window||'SpeechRecognition'in window)){alert('Spracheingabe wird von diesem Browser nicht unterstützt.');return}const R=window.SpeechRecognition||window.webkitSpeechRecognition,r=new R();r.lang='de-DE';r.interimResults=false;r.continuous=false;r.onresult=e=>{const text=e.results[0][0].transcript;const box=$('consumptionText');box.value+=(box.value.trim()?' ':'')+text};r.onerror=()=>alert('Die Spracheingabe konnte nicht gestartet werden. Bitte Mikrofonfreigabe prüfen.');r.start()}
function updateEmployeeSummary(){
  let total=0;
  document.querySelectorAll('#employeeRows .hours').forEach(x=>{
    const n=parseFloat(String(x.value||'').replace(',','.'));
    if(Number.isFinite(n)) total+=n;
  });
  const box=$('employeeSummary');
  if(box) box.textContent='Summe Arbeitsstunden: '+total.toFixed(2).replace('.',',')+' h';
}
function renderEmployeeDirectory(){const box=$('employeeDirectory');if(!box)return;box.innerHTML='';const people=[...taskUsers.filter(u=>u.last_name&&u.last_name.trim()).map(u=>({name:u.last_name.trim()})),...manualEmployeeNames.map(x=>({name:x.name}))].filter((x,i,arr)=>arr.findIndex(y=>y.name.toLocaleLowerCase('de')===x.name.toLocaleLowerCase('de'))===i);if(!people.length){box.hidden=true;return}box.hidden=false;const hint=document.createElement('small');hint.textContent='Mitarbeiter antippen oder auf ein Namensfeld ziehen:';box.append(hint);people.forEach(person=>{const chip=document.createElement('button');chip.type='button';chip.className='employee-name-chip';chip.textContent=person.name;chip.draggable=true;chip.addEventListener('click',()=>{const target=[...document.querySelectorAll('#employeeRows .ename')].find(x=>!x.value.trim())||document.querySelector('#employeeRows .ename');if(target){target.value=person.name;target.dispatchEvent(new Event('input',{bubbles:true}));target.focus();}});chip.addEventListener('dragstart',e=>{e.dataTransfer.setData('text/plain',person.name);e.dataTransfer.effectAllowed='copy';});box.append(chip);});}function addEmployeeRow(d={}){
  let r=document.createElement('div');
  r.className='employee-row';
  r.innerHTML='<label class="emp-field emp-date"><span>Arbeitstag</span><input type="date" class="workdate" aria-label="Arbeitstag" title="Arbeitstag"></label><label class="emp-field emp-name"><span>Mitarbeiter</span><input placeholder="Name" class="ename" aria-label="Mitarbeiter"></label><label class="emp-field"><span>Beginn</span><input type="time" class="beg" aria-label="Beginn"></label><label class="emp-field"><span>Ende</span><input type="time" class="end" aria-label="Ende"></label><label class="emp-field"><span>Pause (Min.)</span><input type="number" min="0" class="pause" placeholder="0" aria-label="Pause in Minuten"></label><label class="emp-field"><span>Arbeitsstunden</span><input class="hours" readonly aria-label="Arbeitsstunden"></label><button type="button" aria-label="Mitarbeiter entfernen">×</button>';
  r.querySelector('.workdate').value=d.date||d.datum||$('datum').value||new Date().toISOString().slice(0,10);
  const employeeName=r.querySelector('.ename');employeeName.value=d.name||'';employeeName.addEventListener('dragover',e=>{e.preventDefault();e.dataTransfer.dropEffect='copy';});employeeName.addEventListener('drop',e=>{e.preventDefault();const name=e.dataTransfer.getData('text/plain');if(name){employeeName.value=name;employeeName.dispatchEvent(new Event('input',{bubbles:true}));}});
  r.querySelector('.beg').value=d.beg||'';
  r.querySelector('.end').value=d.end||'';
  r.querySelector('.pause').value=d.pause??'';
  let calc=()=>{
    let a=r.querySelector('.beg').value,b=r.querySelector('.end').value,p=Number(r.querySelector('.pause').value)||0;
    if(a&&b){
      let [ah,am]=a.split(':').map(Number),[bh,bm]=b.split(':').map(Number);
      let mins=(bh*60+bm)-(ah*60+am)-p;
      if(mins<0) mins+=1440;
      r.querySelector('.hours').value=(Math.max(0,mins)/60).toFixed(2).replace('.',',');
    } else r.querySelector('.hours').value='';
    updateEmployeeSummary();
  };
  r.querySelectorAll('input').forEach(x=>x.addEventListener('input',calc));
  r.querySelector('button').onclick=()=>{r.remove();updateEmployeeSummary()};
  $('employeeRows').appendChild(r);
  calc();
}
function addMaterial(d={}){let r=document.createElement('div');r.className='matrow';let sel=document.createElement('select');sel.innerHTML='<option value="">Material auswählen …</option>'+materials.map(m=>`<option value="${m.id}">${m.name}</option>`).join('');sel.value=d.id||'';let q=input('Verbrauch',d.qty,'qty'),u=input('Einheit',d.unit,'unit');u.readOnly=true;sel.onchange=()=>{let m=materials.find(x=>x.id===sel.value);u.value=m?.unit||''};let b=document.createElement('button');b.type='button';b.textContent='×';b.onclick=()=>r.remove();r.append(sel,q,u,b);$('material').appendChild(r);if(d.id)sel.onchange()}
function addSetupRow(d={}){let r=document.createElement('div');r.className='setuprow';let sel=document.createElement('select');sel.innerHTML='<option value="">Position auswählen …</option>'+setups.map(m=>`<option value="${m.id}">${m.name}</option>`).join('');sel.value=d.id||'';let q=input('Verbrauch',d.qty,'qty'),u=input('Einheit',d.unit,'unit');u.readOnly=true;sel.onchange=()=>{let m=setups.find(x=>x.id===sel.value);u.value=m?.unit||''};let b=document.createElement('button');b.type='button';b.textContent='×';b.onclick=()=>r.remove();r.append(sel,q,u,b);$('baustellenkosten').appendChild(r);if(d.id)sel.onchange()}
async function addMaterialMaster(){if(!canManageMaterials()){alert('Materialverwaltung ist erst ab Stufe 3 freigegeben.');return}materials.push({id:uid(),name:'',unit:'Stück'});write(MAT_KEY,materials);renderMasters();await saveMasterRows('dachwerk_materials',materials)}
async function addSetupMaster(){if(!canManageMaterials()){alert('Materialverwaltung ist erst ab Stufe 3 freigegeben.');return}setups.push({id:uid(),name:'',unit:'Stück'});write(SET_KEY,setups);renderMasters();await saveMasterRows('dachwerk_setup_items',setups)}
async function saveMasterRows(table,rows){if(!canManageMaterials()){alert('Materialverwaltung ist erst ab Stufe 3 freigegeben.');return}if(!isCloudUser())return;const payload=rows.filter(x=>x.name?.trim()).map(x=>table==='dachwerk_materials'?{id:x.id,material:x.name.trim(),einheit:x.unit||''}:{id:x.id,bezeichnung:x.name.trim(),einheit:x.unit||''});if(!payload.length)return;const {error}=await sb().from(table).upsert(payload,{onConflict:'id'});if(error)cloudError(error,'Stammdaten speichern')}
async function deleteMasterRow(table,id){if(!canManageMaterials()){alert('Materialverwaltung ist erst ab Stufe 3 freigegeben.');return}if(!isCloudUser())return;const {error}=await sb().from(table).delete().eq('id',id);if(error)cloudError(error,'Stammdaten löschen')}
function renderMasters(){let mbox=$('materialMaster');mbox.innerHTML='';materials.forEach((m,i)=>{let r=document.createElement('div');r.className='masterrow';r.innerHTML='<input class="mname"><input class="munit"><button>×</button>';r.querySelector('.mname').value=m.name;r.querySelector('.munit').value=m.unit;let save=()=>{m.name=r.querySelector('.mname').value;m.unit=r.querySelector('.munit').value;write(MAT_KEY,materials)};r.querySelectorAll('input').forEach(x=>{x.oninput=save;x.onchange=()=>{save();saveMasterRows('dachwerk_materials',[m])}});r.querySelector('button').onclick=async()=>{materials.splice(i,1);write(MAT_KEY,materials);renderMasters();await deleteMasterRow('dachwerk_materials',m.id)};mbox.appendChild(r)});let sbox=$('setupMaster');sbox.innerHTML='';setups.forEach((m,i)=>{let r=document.createElement('div');r.className='masterrow';r.innerHTML='<input class="mname"><input class="munit"><button>×</button>';r.querySelector('.mname').value=m.name;r.querySelector('.munit').value=m.unit;let save=()=>{m.name=r.querySelector('.mname').value;m.unit=r.querySelector('.munit').value;write(SET_KEY,setups)};r.querySelectorAll('input').forEach(x=>{x.oninput=save;x.onchange=()=>{save();saveMasterRows('dachwerk_setup_items',[m])}});r.querySelector('button').onclick=async()=>{setups.splice(i,1);write(SET_KEY,setups);renderMasters();await deleteMasterRow('dachwerk_setup_items',m.id)};sbox.appendChild(r)})}
function collect(){return{id:currentOrderId||uid(),auftragsnr:$('auftragsnr').value,angebotsnr:$('angebotsnr').value,kunde:$('kunde').value,kontakt:$('kontakt').value,datum:$('datum').value,objekt:$('objekt').value,status:$('status').value,arbeiten:$('arbeiten').value,signOrt:$('signOrt').value,signDatum:$('signDatum').value,withoutCustomerConfirmation:!!window.noCustomerConfirmation,signatures:{customer:window.noCustomerConfirmation?'':sigData('sigKunde'),employee:sigData('sigFirma')},montage:{art:$('terminArt').value||'Montagetermin',datum:$('montageDatum').value,zeit:$('montageZeit').value,hinweis:$('montageHinweis').value},fahrtkosten:getFahrtkosten(),updatedAt:new Date().toISOString(),materials:[...document.querySelectorAll('#material .matrow')].map(r=>({id:r.querySelector('select').value,qty:r.querySelector('.qty').value,unit:r.querySelector('.unit').value})).filter(x=>x.id||x.qty.trim()),setup:[...document.querySelectorAll('#baustellenkosten .setuprow')].map(r=>({id:r.querySelector('select').value,qty:r.querySelector('.qty').value,unit:r.querySelector('.unit').value})).filter(x=>x.id||x.qty.trim()),employees:[...document.querySelectorAll('.employee-row')].map(r=>({date:r.querySelector('.workdate').value,name:r.querySelector('.ename').value,beg:r.querySelector('.beg').value,end:r.querySelector('.end').value,pause:r.querySelector('.pause').value,hours:r.querySelector('.hours').value})).filter(x=>x.name),photos:photos.map(p=>({...p}))}}
function dataUrlBlob(dataUrl){const parts=dataUrl.split(',');const mime=(parts[0].match(/:(.*?);/)||[])[1]||'image/jpeg';const raw=atob(parts[1]);const arr=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)arr[i]=raw.charCodeAt(i);return new Blob([arr],{type:mime})}
async function uploadOrderPhotos(d){const client=sb(),old=orders.find(o=>o.id===d.id),oldPaths=new Set((old?.photos||[]).map(p=>p.path).filter(Boolean));for(let i=0;i<d.photos.length;i++){const p=d.photos[i];if(p.src&&p.src.startsWith('data:image/')){const path=p.path||`orders/${d.id}/${uid()}.jpg`;const {error}=await client.storage.from('dachwerk-photos').upload(path,dataUrlBlob(p.src),{contentType:'image/jpeg',upsert:true});if(error)throw error;p.path=path;p.size=p.size||0;oldPaths.delete(path)}else if(p.path){oldPaths.delete(p.path)}else if(p.src&&p.src.startsWith('http')){const match=p.src.match(/dachwerk-photos\/(.+?)(?:\?|$)/);if(match)p.path=decodeURIComponent(match[1])}}
 if(oldPaths.size){const {error}=await client.storage.from('dachwerk-photos').remove([...oldPaths]);if(error)throw error}return d}
async function saveOrder(){if(!canEditSpecificOrder(currentOrderId)){alert('Du darfst diesen Auftrag nicht bearbeiten.');return}let d=collect();const prior=currentOrderId?orders.find(x=>x.id===currentOrderId):null;const wasDone=prior&&['erledigt','abgeschlossen'].includes(String(prior.status||'').toLowerCase());const isDone=['erledigt','abgeschlossen'].includes(String(d.status||'').toLowerCase());d.erstellt_am=prior?.erstellt_am||prior?.createdAt||new Date().toISOString();if(isDone){d.erledigt_am=(wasDone&&prior.erledigt_am)||new Date().toISOString().slice(0,10)}else{d.erledigt_am=null}if(!d.kunde&&!d.objekt){alert('Bitte Auftraggeber oder Objektadresse eintragen.');return}if(!isCloudUser()){alert('Bitte zuerst anmelden und auf die Benutzerfreigabe warten.');return}const button=document.querySelector('#view-auftrag .actions .primary');if(button){button.disabled=true;button.textContent='Wird gespeichert …'}try{cloudBusy=true;if(!prior){const {data:number,error:numberError}=await sb().rpc('dachwerk_next_order_number',{target_date:d.datum});if(numberError)throw numberError;if(!number)throw new Error('Keine Auftragsnummer vom Server erhalten.');d.auftragsnr=number;$('auftragsnr').value=number;updateLabel()}d=await uploadOrderPhotos(d);const stored={...d,photos:d.photos.map(({src,...p})=>p)};const payload={id:d.id,order_number:d.auftragsnr,data:stored,created_by:prior?.created_by||window.dachwerkUser.id,updated_at:new Date().toISOString()};const result=prior?await sb().from('dachwerk_orders').update({order_number:d.auftragsnr,data:stored,updated_at:payload.updated_at}).eq('id',d.id):await sb().from('dachwerk_orders').insert(payload);if(result.error)throw result.error;let i=orders.findIndex(x=>x.id===d.id);if(i<0)orders.push(d);else orders[i]=d;currentOrderId=d.id;write(ORDERS_KEY,orders);updateLabel();renderOrders();renderOffice();updateStorage();alert('Auftrag zentral in Supabase gespeichert. Andere freigegebene Benutzer sehen ihn nach dem Laden bzw. per Live-Sync.')}catch(e){cloudError(e,'Auftrag/Fotos speichern')}finally{cloudBusy=false;if(button){button.disabled=false;button.textContent='Auftrag speichern'}}}
async function deleteOrder(id){if(permissionLevel()<3){alert('Du darfst keine Aufträge löschen.');return}if(!confirm('Auftrag und Baustellenfotos löschen? Die Auftragsanzahl bleibt in der Auswertung erhalten.'))return;if(!isCloudUser()){alert('Bitte zuerst anmelden.');return}const order=orders.find(x=>x.id===id);if(!order)return;try{const stats={id:order.id,order_number:order.auftragsnr,data:{datum:order.datum||'',erstellt_am:order.erstellt_am||order.createdAt||order.datum||'',status:order.status||'offen',erledigt_am:order.erledigt_am||null,materials:Array.isArray(order.materials)?order.materials.map(m=>({id:m.id||'',qty:m.qty||'',unit:m.unit||''})):[],employees:Array.isArray(order.employees)?order.employees.map(e=>({date:e.date||order.datum||'',name:e.name||'',hours:e.hours||'0'})):[],deleted:true},created_by:window.dachwerkUser.id,updated_at:new Date().toISOString(),is_deleted:true};const {error}=await sb().from('dachwerk_orders').upsert(stats,{onConflict:'id'});if(error)throw error;const paths=(order.photos||[]).map(p=>p.path).filter(Boolean);if(paths.length){const {error:storageError}=await sb().storage.from('dachwerk-photos').remove(paths);if(storageError)console.warn('Fotos konnten nicht vollständig entfernt werden',storageError)}deletedOrderStats.push({datum:order.datum||'',erstellt_am:order.erstellt_am||order.createdAt||order.datum||'',status:order.status||'offen',erledigt_am:order.erledigt_am||null,materials:Array.isArray(order.materials)?order.materials.map(m=>({id:m.id||'',qty:m.qty||'',unit:m.unit||''})):[],employees:Array.isArray(order.employees)?order.employees.map(e=>({date:e.date||order.datum||'',name:e.name||'',hours:e.hours||'0'})):[]});orders=orders.filter(x=>x.id!==id);write(ORDERS_KEY,orders);renderOrders();renderOffice();renderAuswertung();updateStorage();alert('Auftrag und Fotos gelöscht. Die Auftragsanzahl bleibt in der Auswertung erhalten.')}catch(e){cloudError(e,'Auftrag löschen')}}
function openOrder(id){if(!canEditSpecificOrder(id)){alert('Du darfst diesen Auftrag nur ansehen.');return}let d=orders.find(x=>x.id===id);if(!d)return;currentOrderId=id;window.noCustomerConfirmation=!!d.withoutCustomerConfirmation;$('customerConfirmationCard')?.classList.toggle('no-customer-confirmation',window.noCustomerConfirmation);const confirmationButton=$('customerConfirmationOverlay')?.querySelector('button');if(confirmationButton)confirmationButton.textContent=window.noCustomerConfirmation?'Kundenbestätigung wieder anzeigen':'Ohne Kundenbestätigung weiterarbeiten';showView('auftrag');['auftragsnr','angebotsnr','kunde','kontakt','datum','objekt','arbeiten','status'].forEach(k=>$(k).value=d[k]||'');$('signOrt').value=d.signOrt||'';$('signDatum').value=d.signDatum||d.datum||'';loadSignature('sigKunde',d.signatures?.customer);loadSignature('sigFirma',d.signatures?.employee);$('terminArt').value=d.montage?.art||'Montagetermin';$('montageDatum').value=d.montage?.datum||'';$('montageZeit').value=d.montage?.zeit||'';$('montageHinweis').value=d.montage?.hinweis||'';$('fahrtkostenRows').innerHTML='';let fk=d.fahrtkosten||((d.fahrt?.kosten||d.fahrt?.km||d.fahrt?.hinweis)?[{datum:d.datum||'',betrag:d.fahrt?.kosten||'49.00'}]:[{datum:d.datum||'',betrag:'49.00'}]);fk.forEach(addFahrtkosten);if(!fk.length)addFahrtkosten({datum:d.datum||'',betrag:'49.00'});$('employeeRows').innerHTML='';(d.employees||[]).forEach(addEmployeeRow);$('material').innerHTML='';(d.materials||[]).forEach(addMaterial);$('baustellenkosten').innerHTML='';(d.setup||[]).forEach(addSetupRow);photos=(d.photos||[]).map(x=>({...x}));renderPhotos();updateLabel()}
async function loadDachwerkTasks(){if(!isCloudUser())return;const {data,error}=await sb().from('dachwerk_tasks').select('id,order_id,title,description,assigned_to,status,due_date,appointment_time,office_note,created_at').order('created_at',{ascending:false});if(error){console.warn('Aufgaben konnten nicht geladen werden',error);return}dachwerkTasks=data||[];const {data:users,error:userError}=await sb().from('profiles').select('id,email,last_name,permission_level').eq('approved',true).order('last_name');if(!userError)taskUsers=users||[];const {data:manualNames,error:manualError}=await sb().from('dachwerk_employee_directory').select('id,name').order('name');if(!manualError)manualEmployeeNames=manualNames||[];renderEmployeeDirectory();renderOrders();if(!$('view-meineaufgaben')?.hidden)renderMyTasks()}
async function createDachwerkTask(orderId,title,description,assignedTo,dueDate,appointmentTime){if(permissionLevel()<4){alert('Nur Administratoren und Benutzer ab Stufe 4 dürfen Aufgaben zuweisen.');return}if(!title.trim()||!assignedTo){alert('Bitte Aufgabentitel und Mitarbeiter auswählen.');return}const {error}=await sb().from('dachwerk_tasks').insert({order_id:orderId,title:title.trim(),description:description.trim()||null,assigned_to:assignedTo,due_date:dueDate||null,appointment_time:appointmentTime||null,created_by:window.dachwerkUser.id});if(error){cloudError(error,'Aufgabe zuweisen');return}await loadDachwerkTasks()}
async function setTaskStatus(id,status,officeNote=''){const task=dachwerkTasks.find(t=>t.id===id);if(!task)return;const {error}=await sb().from('dachwerk_tasks').update({status,office_note:officeNote.trim()||null,updated_at:new Date().toISOString()}).eq('id',id);if(error){cloudError(error,'Aufgabenstatus ändern');return}if(status==='erledigt'){let order=orders.find(o=>o.id===task.order_id);const {data:row,error:orderError}=await sb().from('dachwerk_orders').select('id,data,order_number,updated_at').eq('id',task.order_id).maybeSingle();if(orderError){cloudError(orderError,'Auftragsstatus prüfen');return}if(row){const fresh={...row.data,id:row.id,auftragsnr:row.order_number,updatedAt:row.updated_at||row.data?.updatedAt||''};if(order){Object.assign(order,fresh)}else{orders.push(fresh)}write(ORDERS_KEY,orders);renderOrders();renderOffice()}await loadDachwerkTasks();showView(freshStatusIsDone(row)?'buero':'auftraege');return}await loadDachwerkTasks()}function freshStatusIsDone(row){return row?.data?.status==='erledigt'}
async function deleteDachwerkTask(id){if(permissionLevel()<4){alert('Nur das Büro darf Zuweisungen dauerhaft löschen.');return}const task=dachwerkTasks.find(t=>t.id===id);if(!task)return;if(!confirm('Diese Zuweisung wirklich dauerhaft löschen? Sie kann nicht wiederhergestellt werden.'))return;const {error}=await sb().from('dachwerk_tasks').delete().eq('id',id);if(error){cloudError(error,'Zuweisung löschen');return}await loadDachwerkTasks()}
let myTasksWeekOffset=0;
function taskDateKey(date){if(!date)return'';return String(date).slice(0,10)}
function getMyTasksWeek(offset=0){const now=new Date();const day=(now.getDay()+6)%7;const monday=new Date(now.getFullYear(),now.getMonth(),now.getDate()-day+offset*7);const sunday=new Date(monday);sunday.setDate(monday.getDate()+6);const key=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');const jan4=new Date(monday.getFullYear(),0,4);const week1=new Date(jan4);week1.setDate(jan4.getDate()-((jan4.getDay()+6)%7));const kw=Math.floor((monday-week1)/604800000)+1;return{monday,sunday,start:key(monday),end:key(sunday),kw,year:monday.getFullYear()}}
function shiftMyTasksWeek(offset){myTasksWeekOffset=offset;renderMyTasks()}
function renderMyTasks(){const box=$('myTasksList');if(!box)return;box.innerHTML='';const mine=dachwerkTasks.filter(t=>t.assigned_to===window.dachwerkUser?.id&&t.status!=='erledigt');const week=getMyTasksWeek(myTasksWeekOffset);const fmt=d=>d.toLocaleDateString('de-DE',{day:'2-digit',month:'2-digit'});const header=document.createElement('div');header.className='mytasks-weekbar';header.style.cssText='display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:12px 0 18px';const prev=document.createElement('button');prev.textContent='‹ Vorherige';prev.onclick=()=>shiftMyTasksWeek(myTasksWeekOffset-1);const label=document.createElement('strong');label.textContent='KW '+week.kw+' / '+week.year+' · '+fmt(week.monday)+'–'+fmt(week.sunday);label.style.cssText='font-size:1.05em;text-align:center';const next=document.createElement('button');next.textContent='Nächste ›';next.onclick=()=>shiftMyTasksWeek(myTasksWeekOffset+1);const current=document.createElement('button');current.textContent='Aktuelle Woche';current.onclick=()=>shiftMyTasksWeek(0);header.append(prev,label,next,current);box.append(header);const dayNames=['Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag','Sonntag'];const cardFor=t=>{const o=orders.find(x=>x.id===t.order_id);const card=document.createElement('article');card.className='order-card';const main=document.createElement('div');main.className='order-main';const info=document.createElement('div');const title=document.createElement('h3');title.textContent=t.title;const detail=document.createElement('p');detail.textContent=(o?(o.auftragsnr+' · '+(o.kunde||o.objekt||'Auftrag')):'Auftrag')+(t.appointment_time?' · '+String(t.appointment_time).slice(0,5)+' Uhr':'');const desc=document.createElement('p');desc.textContent=t.description||'';info.append(title,detail,desc);const officeLabel=document.createElement('label');officeLabel.textContent='Info an Büro (optional)';officeLabel.style.cssText='display:block;margin:10px 0 5px;font-weight:650';const officeNote=document.createElement('textarea');officeNote.placeholder='z. B. Bitte nächste Woche noch einmal kontrollieren …';officeNote.value=t.office_note||'';officeNote.setAttribute('aria-label','Info an Büro');officeNote.style.cssText='display:block;width:100%;min-height:76px;box-sizing:border-box;margin-bottom:10px';info.append(officeLabel,officeNote);const action=document.createElement('div');action.className='order-actions';if(o){const open=document.createElement('button');open.className='primary';open.textContent='Auftrag öffnen und bearbeiten';open.onclick=()=>openOrder(o.id);action.append(open);if(o.objekt){const nav=document.createElement('button');nav.className='primary';nav.textContent='🧭 Ab zur Baustelle';nav.onclick=()=>navigateTo(o.objekt);action.append(nav)}}const done=document.createElement('button');done.className='primary';done.textContent='✓ Erledigt';done.onclick=()=>setTaskStatus(t.id,'erledigt',officeNote.value);action.append(done);main.append(info,action);card.append(main);return card};let count=0;for(let i=0;i<7;i++){const date=new Date(week.monday);date.setDate(date.getDate()+i);const key=taskDateKey(date.toLocaleDateString('en-CA'));const section=document.createElement('section');section.className='mytasks-day';section.style.cssText='margin:12px 0;padding:12px;border:1px solid #d5e4db;border-radius:14px';const heading=document.createElement('h3');heading.textContent=dayNames[i]+' · '+fmt(date);section.append(heading);const dayTasks=mine.filter(t=>taskDateKey(t.due_date)===key).sort((a,b)=>(a.appointment_time||'').localeCompare(b.appointment_time||''));if(dayTasks.length){dayTasks.forEach(t=>section.append(cardFor(t)));count+=dayTasks.length}else{const empty=document.createElement('p');empty.className='subtext';empty.textContent='Keine zugewiesenen Aufträge';section.append(empty)}box.append(section)}const undated=mine.filter(t=>!t.due_date);if(undated.length){const section=document.createElement('section');section.className='mytasks-day';section.style.cssText='margin:12px 0;padding:12px;border:1px dashed #b7cfc2;border-radius:14px';const heading=document.createElement('h3');heading.textContent='Ohne Termin';section.append(heading);undated.forEach(t=>section.append(cardFor(t)));box.append(section);count+=undated.length}if(!count)box.insertAdjacentHTML('beforeend','<p class="empty-state">Für diese Kalenderwoche sind keine Aufträge zugewiesen.</p>')}
function taskPanel(o){const panel=document.createElement('div');panel.className='order-task-panel';const heading=document.createElement('strong');heading.textContent='Aufgaben zu diesem Auftrag';panel.append(heading);const related=dachwerkTasks.filter(t=>t.order_id===o.id);if(!related.length){const empty=document.createElement('p');empty.className='subtext';empty.textContent='Noch keine Aufgaben zugewiesen.';panel.append(empty)}related.forEach(t=>{const line=document.createElement('div');line.className='order-task-line';const label=document.createElement('span');const user=taskUsers.find(u=>u.id===t.assigned_to);label.textContent=(t.status==='erledigt'?'✓ ':'• ')+t.title+' — '+(user?.last_name||user?.email||'Mitarbeiter')+(t.due_date?' · '+new Date(t.due_date+'T12:00').toLocaleDateString('de-DE'):'')+(t.appointment_time?' · '+String(t.appointment_time).slice(0,5)+' Uhr':'');line.append(label);if(permissionLevel()>=4){const del=document.createElement('button');del.type='button';del.textContent='×';del.title='Zuweisung dauerhaft löschen';del.setAttribute('aria-label','Zuweisung dauerhaft löschen');del.style.cssText='margin-left:auto;flex:0 0 auto;color:#c62828;border:1px solid #e6b7b7;border-radius:8px;background:#fff;padding:3px 10px;font-size:20px;line-height:1.2';del.onclick=()=>deleteDachwerkTask(t.id);line.append(del)}if(t.office_note){const note=document.createElement('p');note.className='task-office-note';note.textContent='Info an Büro: '+t.office_note;line.append(note)}panel.append(line)});if(permissionLevel()>=4){const toggle=document.createElement('button');toggle.type='button';toggle.className='task-assign-toggle';toggle.textContent='＋ Auftrag zuordnen';const form=document.createElement('div');form.className='task-create-form';form.hidden=true;toggle.onclick=()=>{form.hidden=!form.hidden;toggle.textContent=form.hidden?'＋ Auftrag zuordnen':'− Zuweisung schließen'};const title=document.createElement('input');title.placeholder='Neue Aufgabe, z. B. Material abholen';title.setAttribute('aria-label','Aufgabentitel');const description=document.createElement('input');description.placeholder='Hinweis (optional)';description.setAttribute('aria-label','Aufgabenhinweis');const user=document.createElement('select');user.setAttribute('aria-label','Mitarbeiter auswählen');const first=document.createElement('option');first.value='';first.textContent='Mitarbeiter auswählen';user.append(first);taskUsers.forEach(u=>{const op=document.createElement('option');op.value=u.id;op.textContent=u.last_name||u.email;user.append(op)});const date=document.createElement('input');date.type='date';date.setAttribute('aria-label','Kundentermin – Datum');date.value=o.montage?.datum||'';const time=document.createElement('input');time.type='time';time.setAttribute('aria-label','Kundentermin – Uhrzeit');time.value=o.montage?.zeit||'';const add=document.createElement('button');add.className='primary';add.textContent='+ Aufgabe zuweisen';add.onclick=()=>createDachwerkTask(o.id,title.value,description.value,user.value,date.value,time.value);form.append(title,description,user,date,time,add);panel.append(toggle,form)}return panel}
function orderCard(o){let d=document.createElement('article');d.className='order-card';let m=o.montage||{};let statusLabel={offen:'Offen',bearbeitung:'In Bearbeitung',erledigt:'Erledigt',abgeschlossen:'Ohne Terminvergabe',ohne_terminvergabe:'Ohne Terminvergabe'}[o.status]||o.status||'Offen';let dueHtml='';if(m.datum){let today=new Date();today.setHours(0,0,0,0);let due=new Date(m.datum+'T00:00:00');due.setHours(0,0,0,0);let diff=Math.round((due-today)/86400000);if(o.status==='erledigt'){dueHtml='<p class="order-due order-due-done">✓ Auftrag erledigt</p>';}else if(diff<0){dueHtml=`<p class="order-due order-due-overdue">Überfällig seit ${Math.abs(diff)} ${Math.abs(diff)===1?'Tag':'Tagen'}</p>`;}else if(diff===0){dueHtml='<p class="order-due order-due-today">Heute fällig</p>';}else{dueHtml=`<p class="order-due order-due-soon">Fällig in ${diff} ${diff===1?'Tag':'Tagen'}</p>`;}}d.innerHTML=`<div class="order-main"><div><span class="eyebrow">${statusLabel}</span><h3>${o.auftragsnr||''} · ${o.kunde||'Ohne Auftraggeber'}</h3><p>📅 <b>${m.art||'Montagetermin'}:</b> ${m.datum?new Date(m.datum+'T12:00').toLocaleDateString('de-DE'): 'nicht geplant'} ${m.zeit?'· '+m.zeit+' Uhr':''}</p>${dueHtml}<p class="order-address">📍 ${o.objekt||'Keine Adresse hinterlegt'}</p>${o.angebotsnr?`<p>🏷️ Angebot: ${o.angebotsnr}</p>`:''}</div><div class="order-actions"><button onclick="openOrder('${o.id}')">Öffnen</button><button onclick="navigateTo('${encodeURIComponent(o.objekt||'')}')">🧭 Ab zur Baustelle</button><button onclick="addOrderToCalendar('${o.id}')">📅 Kalender</button><button class="danger" onclick="deleteOrder('${o.id}')">🗑 Löschen</button></div></div>`;d.append(taskPanel(o));return d}
function renderOrders(){let box=$('orderList');box.innerHTML='';let query=($('orderSearch')?.value||'').trim().toLocaleLowerCase('de-DE');let sortMode=$('montageSort')?.value||'newest';let active=orders.filter(o=>['offen','bearbeitung','abgeschlossen','ohne_terminvergabe'].includes(o.status||'offen')).filter(o=>!query||[o.kunde,o.auftragsnr,o.objekt,o.angebotsnr,o.kontakt,o.arbeiten].some(v=>String(v||'').toLocaleLowerCase('de-DE').includes(query)));const byMontageDate=(a,b)=>{let da=String(a.montage?.datum||''),db=String(b.montage?.datum||'');if(!da&&!db)return String(b.updatedAt||'').localeCompare(String(a.updatedAt||''));if(!da)return 1;if(!db)return -1;let cmp=da.localeCompare(db);return sortMode==='newest'?cmp:-cmp};active.sort(byMontageDate);if(!active.length){box.innerHTML='<p class="empty-state">'+(query?'Keine passenden Aufträge gefunden.':'Keine offenen, bearbeiteten oder Aufträge ohne Terminvergabe vorhanden.')+'</p>';return}let open=active.filter(o=>(o.status||'offen')==='offen'),work=active.filter(o=>o.status==='bearbeitung'),noAppointment=active.filter(o=>['abgeschlossen','ohne_terminvergabe'].includes(o.status));[{title:'Offene Aufträge',items:open},{title:'In Bearbeitung',items:work},{title:'Ohne Terminvergabe',items:noAppointment}].forEach(g=>{let sec=document.createElement('section');sec.className='order-group';sec.innerHTML=`<div class="order-group-title"><h3>${g.title}</h3><span>${g.items.length}</span></div>`;if(!g.items.length){let e=document.createElement('p');e.className='empty-state group-empty';e.textContent='Keine Aufträge in diesem Bereich.';sec.appendChild(e)}else g.items.forEach(o=>sec.appendChild(orderCard(o)));box.appendChild(sec)})}
function renderOffice(){let box=$('officeList');if(!box)return;box.innerHTML='';let office=orders.filter(o=>o.status==='erledigt').sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));if(!office.length){box.innerHTML='<p class="empty-state">Noch keine erledigten Aufträge.</p>';return}let sec=document.createElement('section');sec.className='order-group';sec.innerHTML=`<div class="order-group-title"><h3>Erledigt</h3><span>${office.length}</span></div>`;office.forEach(o=>sec.appendChild(orderCard(o)));box.appendChild(sec)}
function navigateTo(addr){if(!addr){alert('Keine Objektadresse hinterlegt.');return}window.open('https://www.google.com/maps/search/?api=1&query='+addr,'_blank')}
function addOrderToCalendar(id){let o=orders.find(x=>x.id===id);if(!o)return;downloadICS(o)}
function addToCalendar(){let d=collect();if(!d.montage.datum||!d.montage.zeit){alert('Bitte Montagetermin mit Datum und Uhrzeit eintragen.');return}downloadICS(d)}
function downloadICS(o){let dt=o.montage?.datum, tm=o.montage?.zeit||'08:00';if(!dt)return;let [y,m,day]=dt.split('-'),[hh,mm]=tm.split(':');let start=`${y}${m}${day}T${hh}${mm}00`;let endMin=(Number(hh)*60+Number(mm)+120)%1440, ey=y,em=m,ed=day;if(Number(hh)*60+Number(mm)+120>=1440){let x=new Date(dt+'T'+tm);x.setMinutes(x.getMinutes()+120);ey=x.getFullYear();em=String(x.getMonth()+1).padStart(2,'0');ed=String(x.getDate()).padStart(2,'0')}let end=`${ey}${em}${ed}T${String(Math.floor(endMin/60)).padStart(2,'0')}${String(endMin%60).padStart(2,'0')}00`;let esc=s=>String(s||'').replace(/[\\;,]/g,c=>'\\'+c).replace(/\n/g,'\\n');let ics=`BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//DACHWERK//DE\r\nBEGIN:VEVENT\r\nUID:${o.id}@dachwerk\r\nDTSTART:${start}\r\nDTEND:${end}\r\nSUMMARY:${esc('DACHWERK '+(o.montage?.art||'Montagetermin')+' – '+(o.kunde||o.objekt))}\r\nLOCATION:${esc(o.objekt)}\r\nDESCRIPTION:${esc('Auftrag '+o.auftragsnr+(o.angebotsnr?' | Angebot '+o.angebotsnr:'')+(o.montage?.hinweis?' | '+o.montage.hinweis:''))}\r\nEND:VEVENT\r\nEND:VCALENDAR`;let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([ics],{type:'text/calendar'}));a.download=(o.auftragsnr||'DACHWERK')+'_'+(o.montage?.art||'Montagetermin').replace(/\s+/g,'_')+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function checkAddress(){let raw=$('objekt').value.trim(), st=$('addressStatus');if(!raw){st.textContent='⚠ Adresse fehlt';return}st.textContent='Prüfe Adresse …';try{let r=await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=1&countrycodes=de&q='+encodeURIComponent(raw),{headers:{'Accept':'application/json'}});let a=await r.json();if(a.length){let x=a[0].address||{};let street=[x.road,x.house_number].filter(Boolean).join(' ');let city=x.city||x.town||x.village||x.municipality||'';let short=[street,[x.postcode,city].filter(Boolean).join(' ')].filter(Boolean).join(', ');$('objekt').value=short||raw;st.textContent='✓ Adresse gefunden'}else{st.textContent='⚠ Adresse nicht gefunden – bitte prüfen'}}catch(e){st.textContent='ℹ Prüfung gerade nicht erreichbar'}}
function compress(file){return new Promise(res=>{let img=new Image();img.onload=()=>{let max=1800,s=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);c.getContext('2d').drawImage(img,0,0,c.width,c.height);c.toBlob(b=>{let rd=new FileReader();rd.onload=()=>res({src:rd.result,size:b.size,name:file.name});rd.readAsDataURL(b)},'image/jpeg',.78)};img.src=URL.createObjectURL(file)})}
async function addPhotos(e){let existing=new Set(photos.map(p=>p.name+'|'+p.size));for(const f of [...e.target.files]){let key=f.name+'|'+f.size;if(existing.has(key))continue;let p=await compress(f);photos.push(p);existing.add(key)}e.target.value='';renderPhotos();updateStorage()}
function renderPhotos(){let box=$('photoPreview');box.innerHTML='';photos.forEach((p,i)=>{let d=document.createElement('div');d.className='photoitem';d.innerHTML=`<img src="${p.src}" alt="${p.name}"><button class="mark-btn" type="button" onclick="openPhotoEditor(${i})">🔴 Markieren</button><button type="button" onclick="photos.splice(${i},1);renderPhotos();updateStorage()">×</button><small>${p.name}</small></div>`;box.appendChild(d)})}
let photoEditIndex=-1,photoEditOriginal='';
function openPhotoEditor(i){photoEditIndex=i;let p=photos[i];if(!p)return;photoEditOriginal=p.origSrc||p.src;let img=new Image();img.onload=()=>{let c=$('photoCanvas'),max=1000,scale=Math.min(1,max/img.width,max/img.height);c.width=Math.max(1,Math.round(img.width*scale));c.height=Math.max(1,Math.round(img.height*scale));let ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);ctx.strokeStyle='#d40000';ctx.lineWidth=Math.max(5,c.width/120);ctx.lineCap='round';ctx.lineJoin='round';bindPhotoDrawing(c,ctx);$('photoEditor').hidden=false;$('photoEditor').setAttribute('aria-hidden','false')};img.src=p.src}
function bindPhotoDrawing(c,ctx){if(c._bound){c.removeEventListener('pointerdown',c._pd);c.removeEventListener('pointermove',c._pm);c.removeEventListener('pointerup',c._pu);c.removeEventListener('pointercancel',c._pu)}let drawing=false,last=null;const point=e=>{let r=c.getBoundingClientRect();return[(e.clientX-r.left)*(c.width/r.width),(e.clientY-r.top)*(c.height/r.height)]};c._pd=e=>{e.preventDefault();drawing=true;try{c.setPointerCapture(e.pointerId)}catch(_){}last=point(e);ctx.beginPath();ctx.arc(last[0],last[1],Math.max(3,c.width/180),0,Math.PI*2);ctx.fillStyle='#d40000';ctx.fill()};c._pm=e=>{if(!drawing)return;e.preventDefault();let q=point(e);ctx.beginPath();ctx.moveTo(last[0],last[1]);ctx.lineTo(q[0],q[1]);ctx.strokeStyle='#d40000';ctx.lineWidth=Math.max(7,c.width/100);ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke();last=q};c._pu=()=>{drawing=false;last=null};c.addEventListener('pointerdown',c._pd);c.addEventListener('pointermove',c._pm);c.addEventListener('pointerup',c._pu);c.addEventListener('pointercancel',c._pu);c._bound=true}
function resetPhotoMarking(){let p=photos[photoEditIndex];if(!p)return;let img=new Image();img.onload=()=>{let c=$('photoCanvas'),ctx=c.getContext('2d');ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height)};img.src=photoEditOriginal}
function savePhotoMarking(){if(photoEditIndex<0)return;let c=$('photoCanvas');photos[photoEditIndex].src=c.toDataURL('image/jpeg',.82);photos[photoEditIndex].size=Math.round(photos[photoEditIndex].src.length*.75);renderPhotos();updateStorage();closePhotoEditor()}
function closePhotoEditor(){photoEditIndex=-1;$('photoEditor').hidden=true;$('photoEditor').setAttribute('aria-hidden','true')}
async function updateStorage(){
  const text=$('storageText'),bar=$('storageBar');if(!text||!bar)return;
  if(isCloudUser()){
    text.textContent='Speicher wird geladen …';
    try{
      const bucket=sb().storage.from('dachwerk-photos');let bytes=0,count=0;
      async function walk(prefix=''){
        let offset=0;const limit=100;
        while(true){
          const {data,error}=await bucket.list(prefix,{limit,offset,sortBy:{column:'name',order:'asc'}});
          if(error)throw error;
          const items=data||[];
          for(const item of items){
            const path=prefix?prefix+'/'+item.name:item.name;
            if(item.id==null || item.metadata==null){await walk(path)}
            else {const size=Number(item.metadata?.size??item.metadata?.contentLength??0);bytes+=Number.isFinite(size)?size:0;count++}
          }
          if(items.length<limit)break;offset+=items.length;
        }
      }
      await walk('');
      const mb=bytes/1048576;
      text.textContent=`${mb.toFixed(2)} MB belegt · ${count} Datei${count===1?'':'en'} · Supabase Storage`;
      // Der Balken ist nur eine Orientierung bezogen auf 500 MB, kein vom Anbieter gemeldetes Kontingent.
      bar.style.width=Math.min(100,bytes/(500*1048576)*100)+'%';
      bar.title='Orientierungsbalken bezogen auf 500 MB; kein Nachweis des tatsächlichen Tariflimits';
      return;
    }catch(e){
      console.warn('Supabase-Fotospeicher konnte nicht gelesen werden',e);
      text.textContent='Speicherstand nicht abrufbar – Bucket-/List-Berechtigung prüfen';
      bar.style.width='0%';bar.title=e?.message||'Storage-Lesefehler';return;
    }
  }
  const bytes=orders.reduce((s,o)=>s+(o.photos||[]).reduce((a,p)=>a+(Number(p.size)||0),0),0)+photos.filter(p=>!p.path).reduce((s,p)=>s+(Number(p.size)||0),0);
  const mb=bytes/1048576;text.textContent=`${mb.toFixed(2)} MB · lokale Vorschau (nicht hochgeladen)`;bar.style.width=Math.min(100,bytes/(500*1048576)*100)+'%';bar.title='Lokale Vorschau, kein echter Supabase-Speicherstand';
}
async function refreshDemo(){if(!isCloudUser()){alert('Bitte anmelden und freigeschaltet sein.');return}await loadCloudData(true)}
async function loadCloudData(showMessage=false){
 if(!isCloudUser()||cloudBusy)return;
 cloudBusy=true;
 const timeout=(promise,label)=>Promise.race([promise,new Promise((_,reject)=>setTimeout(()=>reject(new Error(label+" dauert zu lange")),15000))]);
 try{
  const client=sb();
  // Aufträge zuerst laden und sofort anzeigen; Material-/Foto-Abfragen dürfen die Liste nicht blockieren.
  const or=await timeout(client.from('dachwerk_orders').select('id,order_number,data,updated_at,is_deleted').order('updated_at',{ascending:false}),'Auftragsladen');
  if(or.error)throw or.error;
  const allOrderRows=or.data||[];
  deletedOrderStats=allOrderRows.filter(r=>r.is_deleted||r.data?.deleted).map(r=>({datum:r.data?.datum||'',erstellt_am:r.data?.erstellt_am||r.data?.datum||'',status:r.data?.status||'offen',erledigt_am:r.data?.erledigt_am||null,materials:Array.isArray(r.data?.materials)?r.data.materials:[],employees:Array.isArray(r.data?.employees)?r.data.employees:[]}));
  orders=allOrderRows.filter(r=>!(r.is_deleted||r.data?.deleted)).map(r=>({...r.data,id:r.id,auftragsnr:r.order_number,updatedAt:r.updated_at||r.data?.updatedAt||''}));
  write(ORDERS_KEY,orders);renderOrders();renderOffice();renderAuswertung();updateStorage();
  const [ma,se]=await timeout(Promise.all([
   client.from('dachwerk_materials').select('id,material,einheit').order('material'),
   client.from('dachwerk_setup_items').select('id,bezeichnung,einheit').order('bezeichnung')
  ]),'Stammdaten laden');
  if(ma.error)throw ma.error;if(se.error)throw se.error;
  materials=(ma.data||[]).map(x=>({id:x.id,name:x.material,unit:x.einheit||''}));
  setups=(se.data||[]).map(x=>({id:x.id,name:x.bezeichnung,unit:x.einheit||''}));
  write(MAT_KEY,materials);write(SET_KEY,setups);renderMasters();renderOrders();renderOffice();renderAuswertung();updateStorage();
  if(currentOrderId){const o=orders.find(x=>x.id===currentOrderId);if(o){photos=(o.photos||[]).map(x=>({...x}));renderPhotos()}}
  if(showMessage)alert('Supabase aktualisiert. '+orders.length+' Aufträge wurden geladen.');
  // Signierte Foto-URLs nur im Hintergrund nachladen.
  const photoJobs=orders.flatMap(o=>(o.photos||[]).filter(p=>p.path).map(async p=>{try{const {data,error}=await client.storage.from('dachwerk-photos').createSignedUrl(p.path,3600);if(!error&&data?.signedUrl)p.src=data.signedUrl}catch(e){console.warn('Foto konnte nicht geladen werden',p.path,e)}}));
  Promise.allSettled(photoJobs).then(()=>{write(ORDERS_KEY,orders);renderOrders();renderOffice()});
 }catch(e){cloudError(e,'Daten aktualisieren');renderOrders();renderOffice()}
 finally{cloudBusy=false}
}
function validUuid(v){return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(v||'')}
function scheduleCloudRefresh(){
  const active=document.activeElement;
  if(active && active.matches('#materialMaster input, #setupMaster input')){cloudRefreshPending=true;return;}
  loadCloudData(false);
}
['materialMaster','setupMaster'].forEach(id=>{
  document.addEventListener('focusout',e=>{
    if(e.target && e.target.matches('#'+id+' input')){
      setTimeout(()=>{if(cloudRefreshPending){cloudRefreshPending=false;loadCloudData(false)}},250);
    }
  },true);
});
window.initDachwerkCloud=async function(){if(cloudInitialized||!isCloudUser())return;cloudInitialized=true;loadCloudData(false);loadDachwerkTasks();if(cloudChannel)sb().removeChannel(cloudChannel);cloudChannel=sb().channel('dachwerk-live-sync').on('postgres_changes',{event:'*',schema:'public',table:'dachwerk_orders'},scheduleCloudRefresh).on('postgres_changes',{event:'*',schema:'public',table:'dachwerk_materials'},scheduleCloudRefresh).on('postgres_changes',{event:'*',schema:'public',table:'dachwerk_setup_items'},scheduleCloudRefresh).on('postgres_changes',{event:'*',schema:'public',table:'dachwerk_tasks'},()=>loadDachwerkTasks()).subscribe();};
function voiceInput(){if(!('webkitSpeechRecognition'in window||'SpeechRecognition'in window)){alert('Spracheingabe wird von diesem Browser nicht unterstützt.');return}let R=window.SpeechRecognition||window.webkitSpeechRecognition,r=new R();r.lang='de-DE';r.interimResults=false;r.onresult=e=>{$('arbeiten').value+=($('arbeiten').value?'\n':'')+e.results[0][0].transcript};r.start()}
let activeSignatureId=null,signatureModalCanvas=null,signatureModalCtx=null,signatureDrawing=false;
function drawSignaturePreview(id){
 const c=$(id);if(!c)return;
 c.style.pointerEvents='none';
 c.removeAttribute('role');c.removeAttribute('tabindex');
}
function canvasSetup(id){
 const c=$(id);if(!c)return;
 c.width=1200;c.height=260;
 c.style.touchAction='manipulation';
 drawSignaturePreview(id);
}
function openSignatureEditor(id){
 activeSignatureId=id;signatureModalCanvas=$('signatureModalCanvas');
 if(!signatureModalCanvas)return;
 const modal=$('signatureModal');modal.hidden=false;document.body.classList.add('signature-modal-open');
 requestAnimationFrame(()=>{
  const rect=signatureModalCanvas.getBoundingClientRect(),d=Math.min(window.devicePixelRatio||1,2);
  signatureModalCanvas.width=Math.max(1,Math.round(rect.width*d));
  signatureModalCanvas.height=Math.max(1,Math.round(rect.height*d));
  signatureModalCtx=signatureModalCanvas.getContext('2d');
  signatureModalCtx.setTransform(d,0,0,d,0,0);
  signatureModalCtx.lineWidth=2.8;signatureModalCtx.strokeStyle='#174a83';
  signatureModalCtx.lineCap='round';signatureModalCtx.lineJoin='round';
  const src=sigData(id);
  if(src){const img=new Image();img.onload=()=>{signatureModalCtx.drawImage(img,0,0,rect.width,rect.height)};img.src=src}
  bindLargeSignatureDrawing();
 });
}
function bindLargeSignatureDrawing(){
 const c=signatureModalCanvas;if(c.__sigBound)return;c.__sigBound=true;
 const point=e=>{const r=c.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
 c.style.touchAction='none';c.style.userSelect='none';c.addEventListener('pointerdown',e=>{if(!activeSignatureId)return;e.preventDefault();e.stopPropagation();signatureDrawing=true;c.setPointerCapture(e.pointerId);const [x,y]=point(e);signatureModalCtx.beginPath();signatureModalCtx.moveTo(x,y)});
 c.addEventListener('pointermove',e=>{if(!signatureDrawing)return;e.preventDefault();e.stopPropagation();const [x,y]=point(e);signatureModalCtx.lineTo(x,y);signatureModalCtx.stroke()});
 ['pointerup','pointercancel','lostpointercapture'].forEach(ev=>c.addEventListener(ev,()=>signatureDrawing=false));
}
function clearLargeSignature(){if(!signatureModalCtx||!signatureModalCanvas)return;signatureModalCtx.clearRect(0,0,signatureModalCanvas.width,signatureModalCanvas.height)}
function cancelSignatureEditor(){const m=$('signatureModal');if(m)m.hidden=true;document.body.classList.remove('signature-modal-open');activeSignatureId=null;signatureDrawing=false}
function saveSignatureEditor(){
 if(!activeSignatureId||!signatureModalCanvas)return;
 const target=$(activeSignatureId),srcCanvas=signatureModalCanvas;
 const w=srcCanvas.width,h=srcCanvas.height,ctx=srcCanvas.getContext('2d');
 const pixels=ctx.getImageData(0,0,w,h).data;let minX=w,minY=h,maxX=-1,maxY=-1;
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){const alpha=pixels[(y*w+x)*4+3];if(alpha>12){if(x<minX)minX=x;if(x>maxX)maxX=x;if(y<minY)minY=y;if(y>maxY)maxY=y}}
 if(maxX<0){alert('Bitte zuerst unterschreiben.');return}
 const pad=Math.max(12,Math.round(Math.max(maxX-minX+1,maxY-minY+1)*.07));
 minX=Math.max(0,minX-pad);minY=Math.max(0,minY-pad);maxX=Math.min(w-1,maxX+pad);maxY=Math.min(h-1,maxY+pad);
 const crop=document.createElement('canvas');crop.width=maxX-minX+1;crop.height=maxY-minY+1;
 crop.getContext('2d').drawImage(srcCanvas,minX,minY,crop.width,crop.height,0,0,crop.width,crop.height);
 const src=crop.toDataURL('image/png'),img=new Image();
 img.onload=()=>{const out=target.getContext('2d');out.setTransform(1,0,0,1,0,0);out.clearRect(0,0,target.width,target.height);const scale=Math.min((target.width*.82)/img.width,(target.height*.78)/img.height);const dw=img.width*scale,dh=img.height*scale;out.drawImage(img,(target.width-dw)/2,(target.height-dh)/2,dw,dh);target.__signatureSource=src;target.__signatureDirty=false;target.__signatureLoaded=true;cancelSignatureEditor()};
 img.src=src;
}
function clearSig(id){let c=$(id),ctx=c.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,c.width,c.height);ctx.setTransform(c.__dpr||1,0,0,c.__dpr||1,0,0);c.__signatureSource=null;c.__signatureDirty=false}
function loadSignature(id,data){const c=$(id);clearSig(id);if(!data)return;c.__signatureSource=data;c.__signatureDirty=false;const img=new Image();img.onload=()=>{if(c.__signatureSource!==data||c.__signatureDirty)return;const ctx=c.getContext('2d');ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);ctx.setTransform(c.__dpr||1,0,0,c.__dpr||1,0,0);c.__signatureLoaded=true};img.onerror=()=>{console.warn('Unterschrift konnte nicht geladen werden:',id)};img.src=data}
function escPdf(v){return String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
function fmtDate(v){if(!v)return '';let p=v.split('-');return p.length===3?p[2]+'.'+p[1]+'.'+p[0]:v}
function sigData(id){let c=$(id);if(!c)return '';if(c.__signatureSource&&!c.__signatureDirty)return c.__signatureSource;try{return c.toDataURL('image/png')}catch(e){return ''}}
function pdfRows(items, names){
  return items.length ? items.map(x=>'<tr>'+names.map(n=>'<td>'+escPdf(x[n]||'')+'</td>').join('')+'</tr>').join('') : '<tr><td colspan="'+names.length+'" class="pdf-empty">Keine Positionen eingetragen.</td></tr>';
}
async function createAndSendPDF(){
  const button=document.querySelector('[onclick="createAndSendPDF()"]');
  const setButton=(txt,disabled=true)=>{if(button){button.textContent=txt;button.disabled=disabled}};
  if(typeof window.html2canvas!=='function'||!window.jspdf?.jsPDF){
    alert('Die PDF-Komponenten konnten nicht geladen werden. Bitte Internetverbindung prüfen und erneut versuchen.');return;
  }
  const d=collect(), t=$('pdfTemplate');
  if(!t){alert('Die PDF-Vorlage fehlt. Bitte Seite neu laden.');return}
  let restore=null;
  try{
    const sheet=t.querySelector('.pdf-sheet');
    if(!sheet)throw new Error('Die PDF-Berichtsvorlage wurde nicht gefunden.');
    const materialCount=(d.materials||[]).length, setupCount=(d.setup||[]).length;
    const employeeCount=(d.employees||[]).length, travelCount=(d.fahrtkosten||[]).length;
    const contentLength=String(d.arbeiten||'').length;
    sheet.classList.remove('pdf-dense','pdf-very-dense');
    if(materialCount+setupCount>=14 || contentLength>700 || employeeCount+travelCount+materialCount+setupCount>=25) sheet.classList.add('pdf-very-dense');
    else if(materialCount+setupCount>=8 || contentLength>350 || employeeCount+travelCount+materialCount+setupCount>=16) sheet.classList.add('pdf-dense');

    t.querySelector('[data-p="auftragsnr"]').textContent=d.auftragsnr||'';
    t.querySelector('[data-p="angebotsnr"]').textContent=d.angebotsnr||'';
    t.querySelector('[data-p="kunde"]').textContent=d.kunde||'';
    t.querySelector('[data-p="datum"]').textContent=fmtDate(d.datum);
    t.querySelector('[data-p="kontakt"]').textContent=d.kontakt||'';
    t.querySelector('[data-p="objekt"]').textContent=d.objekt||'';
    t.querySelector('[data-p="arbeiten"]').innerHTML=escPdf(d.arbeiten||'').replace(/\n/g,'<br>');
    const erows=d.employees||[];
    $('pdfEmployees').innerHTML=erows.length?erows.map(x=>'<tr><td>'+escPdf(fmtDate(x.date||d.datum))+'</td><td>'+escPdf(x.name||'')+'</td><td>'+escPdf(x.beg||'')+'</td><td>'+escPdf(x.end||'')+'</td><td>'+escPdf(x.pause||'')+'</td><td>'+escPdf(x.hours||'')+'</td></tr>').join(''):'<tr><td colspan="6" class="pdf-empty">Keine Mitarbeiterzeiten eingetragen.</td></tr>';
    $('pdfEmployeeSum').textContent=erows.reduce((a,x)=>a+(parseFloat(String(x.hours||'0').replace(',','.'))||0),0).toFixed(2).replace('.',',')+' h';
    const travelRows=d.fahrtkosten||[];
    $('pdfFahrtRows').innerHTML=travelRows.length?travelRows.map(x=>'<tr><td colspan="5">'+escPdf(fmtDate(x.datum))+'</td><td>'+escPdf(x.betrag!==''&&x.betrag!=null?Number(x.betrag).toFixed(2).replace('.',',')+' €':'')+'</td></tr>').join(''):'<tr><td colspan="6" class="pdf-empty">Keine Fahrtkosten eingetragen.</td></tr>';
    $('pdfFahrtSum').textContent=travelRows.reduce((a,x)=>a+(parseFloat(String(x.betrag||'0').replace(',','.'))||0),0).toFixed(2).replace('.',',')+' €';
    $('pdfSetup').innerHTML=pdfRows((d.setup||[]).map(x=>{const m=setups.find(z=>z.id===x.id);return {name:m?.name||(x.qty?'Freitext':''),qty:x.qty,unit:x.unit}}),['name','qty','unit']);
    $('pdfMaterial').innerHTML=pdfRows((d.materials||[]).map(x=>{const m=materials.find(z=>z.id===x.id);return {name:m?.name||(x.qty?'Freitext':''),qty:x.qty,unit:x.unit}}),['name','qty','unit']);
    $('pdfOrt').textContent=$('signOrt').value||'';
    $('pdfDatum2').textContent=fmtDate($('signDatum').value||d.datum);
    $('pdfSigKunde').src=d.withoutCustomerConfirmation?'':(sigData('sigKunde')||'');
    $('pdfSigFirma').src=sigData('sigFirma')||'';

    // Photo pages are created as independent A4 pages. No cloned report/iframe is used.
    const pp=$('pdfPhotoPages');pp.innerHTML='';
    const pdfPhotos=Array.isArray(d.photos)?d.photos:[];
    for(let start=0;start<pdfPhotos.length;start+=4){
      const page=document.createElement('div');page.className='pdf-photo-page';
      const pageNo=Math.floor(start/4)+1,pageCount=Math.ceil(pdfPhotos.length/4);
      page.innerHTML='<div class="pdf-photo-head"><img src="dachwerk-logo.jpg"><div><b>DACHWERK – BAUSTELLENFOTOS</b><br>Auftragsnummer: '+escPdf(d.auftragsnr||'')+'</div><div class="pdf-photo-count">Seite '+pageNo+' / '+pageCount+'</div></div><div class="pdf-photo-grid"></div>';
      const grid=page.querySelector('.pdf-photo-grid');
      pdfPhotos.slice(start,start+4).forEach((ph,offset)=>{
        const item=document.createElement('div');item.className='pdf-photo-item';
        const img=document.createElement('img');img.src=ph.src||'';img.alt='Baustellenfoto '+(start+offset+1);
        const cap=document.createElement('div');cap.className='pdf-photo-caption';cap.textContent='Foto '+(start+offset+1);
        item.append(img,cap);grid.appendChild(item);
      });
      pp.appendChild(page);
    }

    const photoPagesParent=pp.parentNode,photoPagesNext=pp.nextSibling;
    t.appendChild(pp);
    const pages=[sheet,...Array.from(pp.querySelectorAll('.pdf-photo-page'))];
    const original={display:t.style.display,position:t.style.position,left:t.style.left,top:t.style.top,width:t.style.width,zIndex:t.style.zIndex,background:t.style.background};
    const parent=t.parentNode,next=t.nextSibling;
    restore=()=>{
      if(photoPagesParent){if(photoPagesNext&&photoPagesNext.parentNode===photoPagesParent)photoPagesParent.insertBefore(pp,photoPagesNext);else photoPagesParent.appendChild(pp)}
      Object.assign(t.style,original);t.setAttribute('aria-hidden','true');
      pages.forEach(el=>['display','boxSizing','width','minWidth','maxWidth','height','minHeight','maxHeight','margin','overflow','background'].forEach(k=>el.style[k]=''));
      if(parent&&t.parentNode!==parent){if(next&&next.parentNode===parent)parent.insertBefore(t,next);else parent.appendChild(t)}
    };
    Object.assign(t.style,{display:'block',position:'fixed',left:'0',top:'0',width:'794px',zIndex:'999999',background:'#fff'});
    t.setAttribute('aria-hidden','false');
    pages.forEach(el=>Object.assign(el.style,{display:'block',boxSizing:'border-box',width:'734px',minWidth:'734px',maxWidth:'734px',height:'1123px',minHeight:'1123px',maxHeight:'1123px',margin:'0 auto',overflow:'hidden',background:'#fff'}));

    const images=Array.from(t.querySelectorAll('img')).filter(img=>img.getAttribute('src'));
    await Promise.all(images.map(async img=>{
      if(img.complete&&img.naturalWidth>0)return;
      if(typeof img.decode==='function'){try{await img.decode();return}catch(e){}}
      await new Promise(resolve=>{const done=()=>resolve();img.addEventListener('load',done,{once:true});img.addEventListener('error',done,{once:true});setTimeout(done,8000)});
      if(!img.complete||img.naturalWidth===0)throw new Error('Ein Foto oder Logo konnte nicht geladen werden: '+(img.alt||'Bild'));
    }));
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));

    const {jsPDF}=window.jspdf,limit=2*1024*1024;
    let finalBlob=null,finalQuality=0,finalScale=0;
    const attempts=[{scale:1.25,q:.70},{scale:1.08,q:.62},{scale:.95,q:.54},{scale:.82,q:.46},{scale:.72,q:.38},{scale:.62,q:.32},{scale:.52,q:.26}];
    for(let a=0;a<attempts.length;a++){
      const cfg=attempts[a];setButton('PDF wird komprimiert … '+(a+1)+'/'+attempts.length);
      const pdf=new jsPDF({orientation:'portrait',unit:'mm',format:'a4',compress:true,putOnlyUsedFonts:true});
      for(let i=0;i<pages.length;i++){
        setButton('Seite '+(i+1)+'/'+pages.length+' wird erstellt …');
        const canvas=await window.html2canvas(pages[i],{scale:cfg.scale,backgroundColor:'#ffffff',useCORS:true,allowTaint:false,logging:false,width:734,height:1123,windowWidth:794,windowHeight:1123,scrollX:0,scrollY:0});
        const data=canvas.toDataURL('image/jpeg',cfg.q);
        if(i>0)pdf.addPage('a4','portrait');
        pdf.addImage(data,'JPEG',8,0,194,297,undefined,'FAST');
        canvas.width=1;canvas.height=1;
      }
      finalBlob=pdf.output('blob');finalQuality=cfg.q;finalScale=cfg.scale;
      if(finalBlob.size<=limit)break;
    }
    restore();restore=null;
    if(!finalBlob||finalBlob.size>limit){
      const mb=(finalBlob?.size/1024/1024||0).toFixed(2);
      throw new Error('Die PDF ist trotz Komprimierung noch '+mb+' MB groß. Bitte weniger Fotos verwenden.');
    }
    const safePart=value=>String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9_-]+/gi,'_').replace(/^_+|_+$/g,'').slice(0,60);
    const fileName=(safePart(d.kunde)||'Kunde')+'_'+(safePart(d.auftragsnr)||'Ohne_Auftragsnummer')+'_Servicebericht.pdf';
    const file=new File([finalBlob],fileName,{type:'application/pdf'});
    const sizeMB=(finalBlob.size/1024/1024).toFixed(2);
    window.dachwerkPendingPdf={file,fileName,sizeMB,orderNumber:d.auftragsnr||''};
    showPdfReadyDialog();
    console.info('DACHWERK PDF erstellt:',{size:finalBlob.size,quality:finalQuality,scale:finalScale,pages:pages.length});
  }catch(err){
    if(restore){try{restore()}catch(restoreErr){console.warn('PDF-Ansicht konnte nicht zurückgesetzt werden',restoreErr)}}
    if(err?.name==='AbortError')console.info('DACHWERK: Teilen vom Benutzer abgebrochen.');
    else{console.error('PDF-Erstellung fehlgeschlagen',err);alert('PDF konnte nicht erstellt werden: '+(err?.message||'Unbekannter Fehler')+'\\nBitte erneut versuchen.')}
  }finally{setButton('PDF erstellen und senden',false)}
}
function showPdfReadyDialog(){
  document.getElementById('dachwerkPdfReadyDialog')?.remove();
  const p=window.dachwerkPendingPdf;if(!p)return;
  const overlay=document.createElement('div');overlay.id='dachwerkPdfReadyDialog';
  Object.assign(overlay.style,{position:'fixed',inset:'0',zIndex:'1000000',background:'rgba(0,0,0,.62)',display:'flex',alignItems:'center',justifyContent:'center',padding:'20px'});
  const panel=document.createElement('div');
  Object.assign(panel.style,{width:'min(440px,100%)',background:'#fff',color:'#17212b',borderRadius:'16px',padding:'24px',boxShadow:'0 12px 40px rgba(0,0,0,.3)',fontFamily:'Arial,sans-serif'});
  panel.innerHTML='<h2 style="margin:0 0 10px;font-size:22px">PDF ist fertig</h2><p style="margin:0 0 8px">Der Servicebericht wurde erstellt.</p><p style="margin:0 0 20px;font-size:14px;color:#52606d"></p><button id="dachwerkPdfShareBtn" style="width:100%;padding:14px;border:0;border-radius:9px;background:#087443;color:white;font-size:17px;font-weight:700">PDF jetzt teilen</button><button id="dachwerkPdfDownloadBtn" style="width:100%;padding:12px;margin-top:9px;border:1px solid #aab4bd;border-radius:9px;background:#f4f6f7;color:#17212b;font-size:16px">PDF herunterladen</button><button id="dachwerkPdfCloseBtn" style="display:block;margin:14px auto 0;border:0;background:transparent;color:#52606d;font-size:15px">Schließen</button>';
  panel.querySelector('p:nth-of-type(2)').textContent=p.fileName+' · '+p.sizeMB+' MB';
  overlay.appendChild(panel);document.body.appendChild(overlay);
  panel.querySelector('#dachwerkPdfShareBtn').addEventListener('click',sharePendingDachwerkPDF);
  panel.querySelector('#dachwerkPdfDownloadBtn').addEventListener('click',downloadPendingDachwerkPDF);
  panel.querySelector('#dachwerkPdfCloseBtn').addEventListener('click',()=>overlay.remove());
}
async function sharePendingDachwerkPDF(){
  const p=window.dachwerkPendingPdf;if(!p)return;
  try{
    if(navigator.share&&navigator.canShare&&navigator.canShare({files:[p.file]})){
      const sharing=navigator.share({files:[p.file],title:'DACHWERK Servicebericht',text:'Servicebericht '+p.orderNumber+' · '+p.sizeMB+' MB'});
      document.getElementById('dachwerkPdfReadyDialog')?.remove();
      await sharing;
    }else downloadPendingDachwerkPDF();
  }catch(err){
    if(err?.name!=='AbortError')alert('Teilen nicht möglich: '+(err?.message||'Bitte PDF herunterladen.'));
  }
}
function downloadPendingDachwerkPDF(){
  const p=window.dachwerkPendingPdf;if(!p)return;
  const url=URL.createObjectURL(p.file),a=document.createElement('a');a.href=url;a.download=p.fileName;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  document.getElementById('dachwerkPdfReadyDialog')?.remove();
  alert('PDF wurde erstellt ('+p.sizeMB+' MB) und zum Herunterladen bereitgestellt.');
}
async function createBackup(){
  if(!isCloudUser()){alert('Bitte zuerst anmelden und auf die Benutzerfreigabe warten. Für ein vollständiges Backup muss Dachwerk mit Supabase verbunden sein.');return}
  if(typeof JSZip==='undefined'){alert('Die ZIP-Bibliothek konnte nicht geladen werden. Bitte Internetverbindung prüfen und erneut versuchen.');return}
  const button=[...document.querySelectorAll('.navbtn')].find(b=>b.textContent.trim()==='Backup erstellen');
  if(button){button.disabled=true;button.textContent='Backup wird erstellt …'}
  try{
    const client=sb();
    const [or,ma,se]=await Promise.all([
      client.from('dachwerk_orders').select('id,order_number,data,created_by,updated_at').order('updated_at',{ascending:false}),
      client.from('dachwerk_materials').select('*').order('material'),
      client.from('dachwerk_setup_items').select('*').order('bezeichnung')
    ]);
    for(const r of [or,ma,se])if(r.error)throw r.error;
    const zip=new JSZip();
    const backupOrders=[];
    for(const row of (or.data||[])){
      const data={...(row.data||{}),id:row.id,auftragsnr:row.order_number||row.data?.auftragsnr||''};
      data.photos=[];
      for(let i=0;i<(row.data?.photos||[]).length;i++){
        const photo={...(row.data.photos[i])};
        if(photo.path){
          const {data:urlData,error:urlError}=await client.storage.from('dachwerk-photos').createSignedUrl(photo.path,300);
          if(!urlError&&urlData?.signedUrl){
            try{const response=await fetch(urlData.signedUrl);if(response.ok){const blob=await response.blob();const ext=(blob.type||'image/jpeg').includes('png')?'png':'jpg';const fileName=`fotos/${row.id}/${String(i+1).padStart(2,'0')}-${(photo.name||'foto').replace(/[^a-z0-9._-]/gi,'_')}.${ext}`;zip.file(fileName,blob);photo.backupFile=fileName;}}
            catch(photoErr){console.warn('Foto konnte nicht ins Backup aufgenommen werden',photo.path,photoErr);}
          }
        } else if(photo.src&&photo.src.startsWith('data:image/')){
          const match=photo.src.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/);
          if(match){const ext=match[1]==='png'?'png':'jpg';const fileName=`fotos/${row.id}/${String(i+1).padStart(2,'0')}-${(photo.name||'foto').replace(/[^a-z0-9._-]/gi,'_')}.${ext}`;zip.file(fileName,match[2],{base64:true});photo.backupFile=fileName;}
        }
        delete photo.src;data.photos.push(photo);
      }
      backupOrders.push({id:row.id,order_number:row.order_number,created_by:row.created_by,updated_at:row.updated_at,data});
    }
    const manifest={format:'DACHWERK_BACKUP',version:1,createdAt:new Date().toISOString(),note:'JSON enthält Aufträge inklusive Unterschriften und Auftragsdaten. Fotos sind im Ordner fotos/ enthalten, sofern sie heruntergeladen werden konnten.',orders:backupOrders,materials:ma.data||[],setupItems:se.data||[]};
    zip.file('dachwerk-backup.json',JSON.stringify(manifest,null,2));
    zip.file('README.txt','DACHWERK Backup\n\nEnthält Aufträge, Unterschriften, Materialliste, Baustelleneinrichtung und herunterladbare Fotos.\nBewahre diese Datei sicher auf: Sie kann Kundendaten und Unterschriften enthalten.\nDieses Backup ist eine Datensicherung zur Aufbewahrung; ein automatischer Wiederherstellungsimport ist in dieser Funktion noch nicht enthalten.\n');
    const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE',compressionOptions:{level:5}});
    const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=`DACHWERK_Backup_${new Date().toISOString().slice(0,10)}.zip`;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
    alert(`Backup erstellt. ${backupOrders.length} Aufträge, ${ma.data?.length||0} Materialien und ${se.data?.length||0} Baustelleneinrichtungen wurden exportiert. Bitte die ZIP-Datei sicher auf deinem Computer speichern.`);
  }catch(e){console.error('DACHWERK Backup fehlgeschlagen',e);alert('Backup fehlgeschlagen: '+(e?.message||'Unbekannter Fehler'));}
  finally{if(button){button.disabled=false;button.textContent='Backup erstellen'}}
}

function analyticsHours(o){return (o.employees||[]).reduce((sum,e)=>sum+(parseFloat(String(e.hours||'0').replace(',','.'))||0),0)}
function renderAuswertung(){
 const box=$('analyticsContent');if(!box)return;
 try{
  const monthInput=$('analyticsMonth'), mode=$('analyticsMode');
  const now=new Date(), defaultMonth=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  if(monthInput&&!monthInput.value)monthInput.value=defaultMonth;
  const yearInput=$('analyticsYear'), fromInput=$('analyticsFrom'), toInput=$('analyticsTo');
  if(yearInput&&!yearInput.value)yearInput.value=String(now.getFullYear());
  if(fromInput&&!fromInput.value)fromInput.value=now.getFullYear()+'-01-01'; if(toInput&&!toInput.value)toInput.value=now.getFullYear()+'-12-31';
  const viewMode=mode?.value||'month';
  for(const [id,show] of [['analyticsMonthWrap',viewMode==='month'],['analyticsYearWrap',viewMode==='year'],['analyticsFromWrap',viewMode==='period'],['analyticsToWrap',viewMode==='period']]){const el=$(id);if(el)el.hidden=!show;}
  let start='',end='',periodLabel=''; if(viewMode==='month'){start=(monthInput?.value||defaultMonth)+'-01';const dt=new Date(start);dt.setMonth(dt.getMonth()+1);end=dt.toISOString().slice(0,10);periodLabel=monthInput?.value||defaultMonth;}else if(viewMode==='year'){const y=yearInput?.value||String(now.getFullYear());start=y+'-01-01';end=(Number(y)+1)+'-01-01';periodLabel=y;}else{start=fromInput?.value||'';end=toInput?.value||'';periodLabel=(start&&end)?start+' bis '+end:'Zeitraum';}
  const safeOrders=Array.isArray(orders)?orders:[];
  const normStatus=o=>String(o?.status||'offen').toLowerCase().trim();
  const hours=o=>(Array.isArray(o?.employees)?o.employees:[]).reduce((sum,e)=>sum+(Number(String(e?.hours??'0').replace(',','.'))||0),0);
  const completed=[...safeOrders,...deletedOrderStats].filter(o=>['erledigt','abgeschlossen'].includes(normStatus(o)));
  const completedTotals=completed.map(hours).filter(h=>h>0);const avg=completedTotals.length?completedTotals.reduce((a,b)=>a+b,0)/completedTotals.length:0;
  const open=safeOrders.filter(o=>['offen','bearbeitung','in bearbeitung'].includes(normStatus(o)));
  const openWorked=open.reduce((sum,o)=>sum+hours(o),0);const openPlan=avg*open.length;const remaining=Math.max(0,openPlan-openWorked);
  const people={};[...safeOrders,...deletedOrderStats].forEach(o=>(Array.isArray(o?.employees)?o.employees:[]).forEach(e=>{if(!e?.name)return;const d=String(e.date||o.datum||'');if(start&&d<start)return;if(end&&d>=end)return;const h=Number(String(e.hours??'0').replace(',','.'))||0;if(h>0){const base=String(e.name).trim().split(/\s+/)[0].replace(/[-–—].*$/,'').trim();if(base)people[base]=(people[base]||0)+h;}}));
  const esc=s=>typeof escapeTagesplan==='function'?escapeTagesplan(s):String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=n=>Number(n||0).toFixed(2).replace('.',',');
  const rows=Object.entries(people).sort((a,b)=>b[1]-a[1]).map(([n,h])=>`<div class="analytics-person"><span>${esc(n)}</span><b>${fmt(h)} Std.</b></div>`).join('');
  const chartYear=viewMode==='month'?(monthInput?.value||defaultMonth).slice(0,4):viewMode==='year'?(yearInput?.value||String(now.getFullYear())):(start?start.slice(0,4):String(now.getFullYear()));
  const monthNames=['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
  const monthCounts=Array(12).fill(0),doneCounts=Array(12).fill(0);const monthOf=raw=>{const str=String(raw||'');const d=str.match(/(\d{4})[-./](\d{1,2})[-./](\d{1,2})/)||str.match(/(\d{1,2})[-./](\d{1,2})[-./](\d{4})/);if(!d)return null;return d[1].length===4?{y:Number(d[1]),m:Number(d[2])}:{y:Number(d[3]),m:Number(d[2])}};safeOrders.forEach(o=>{const created=monthOf(o.erstellt_am||o.createdAt||o.datum);if(created&&created.y===Number(chartYear)&&created.m>=1&&created.m<=12)monthCounts[created.m-1]++;if(['erledigt','abgeschlossen'].includes(normStatus(o))){const completion=monthOf(o.erledigt_am||o.completedAt);if(completion&&completion.y===Number(chartYear)&&completion.m>=1&&completion.m<=12)doneCounts[completion.m-1]++}});deletedOrderStats.forEach(o=>{const created=monthOf(o.erstellt_am||o.datum);if(created&&created.y===Number(chartYear)&&created.m>=1&&created.m<=12)monthCounts[created.m-1]++;if(['erledigt','abgeschlossen'].includes(String(o.status||'').toLowerCase())){const completion=monthOf(o.erledigt_am);if(completion&&completion.y===Number(chartYear)&&completion.m>=1&&completion.m<=12)doneCounts[completion.m-1]++}});
  const chartW=760,chartH=270,padL=42,padR=18,padT=18,padB=38,maxVal=Math.max(1,...monthCounts),scaleMax=Math.ceil(maxVal/5)*5||maxVal,plotH=chartH-padT-padB,plotW=chartW-padL-padR;
  const points=monthCounts.map((v,i)=>({x:padL+i*(plotW/11),y:padT+plotH-(v/scaleMax)*plotH,v})),donePoints=doneCounts.map((v,i)=>({x:padL+i*(plotW/11),y:padT+plotH-(v/scaleMax)*plotH,v}));
  const grid=Array.from({length:5},(_,i)=>{const v=Math.round(scaleMax*i/4),y=padT+plotH-(v/scaleMax)*plotH;return `<line x1="${padL}" y1="${y}" x2="${chartW-padR}" y2="${y}" class="chart-grid"/><text x="${padL-8}" y="${y+4}" text-anchor="end" class="chart-label">${v}</text>`}).join('');
  const poly=points.map(p=>`${p.x},${p.y}`).join(' '),donePoly=donePoints.map(p=>`${p.x},${p.y}`).join(' ');const dots=points.map((p,i)=>`<circle cx="${p.x}" cy="${p.y}" r="4" class="chart-dot"/><text x="${p.x}" y="${chartH-10}" text-anchor="middle" class="chart-label">${monthNames[i]}</text><text x="${p.x}" y="${p.y-10}" text-anchor="middle" class="chart-value">${p.v}</text>`).join(''),doneDots=donePoints.map(p=>`<circle cx="${p.x}" cy="${p.y}" r="3.5" class="chart-done-dot"><title>${monthNames[donePoints.indexOf(p)]}: ${p.v} erledigt</title></circle>`).join('');
  const chart=`<section class="analytics-section analytics-chart-section"><div class="analytics-chart-head"><div><h3>Auftragsentwicklung · ${chartYear}</h3><small>Erfasste Aufträge pro Monat</small></div><span class="analytics-chart-total">${monthCounts.reduce((a,b)=>a+b,0)} <small>Aufträge</small></span></div><div class="analytics-chart-wrap"><svg class="analytics-chart" viewBox="0 0 ${chartW} ${chartH}" role="img" aria-label="Auftragsentwicklung ${chartYear}">${grid}<polyline points="${poly}" class="chart-line"/><polyline points="${donePoly}" class="chart-done-line"/>${dots}${doneDots}</svg><div class="analytics-chart-legend"><span><i class="legend-created"></i>Erfasst</span><span><i class="legend-done"></i>Erledigt</span></div></div></section>`;
  // Material consumption grouped for the selected analytics period.
  const materialTotals={};[...safeOrders,...deletedOrderStats].forEach(o=>{const d=String(o.datum||o.createdAt||o.updatedAt||'');if(start&&d<start)return;if(end&&d>=end)return;(o.materials||[]).forEach(m=>{const master=materials.find(x=>x.id===m.id);const name=master?.name||'Unbekanntes Material';const qty=Number(String(m.qty||'0').replace(',','.'))||0;if(qty<=0)return;const unit=m.unit||master?.unit||'';const key=name+'|'+unit;materialTotals[key]??={name,unit,qty:0};materialTotals[key].qty+=qty;});});
  const materialRows=Object.values(materialTotals).sort((a,b)=>b.qty-a.qty);const materialSum=materialRows.reduce((a,b)=>a+b.qty,0);
  const colors=['#1f8051','#58a77b','#9bc9ae','#326a8d','#7b8795','#c1a56a','#a67c9d','#6b8e23'];
  let materialPie='';if(materialRows.length&&materialSum>0){let angle=-90;const slices=materialRows.map((m,i)=>{const a=m.qty/materialSum*360;const startA=angle;angle+=a;const rad=x=>x*Math.PI/180;const x1=150+110*Math.cos(rad(startA)),y1=150+110*Math.sin(rad(startA)),x2=150+110*Math.cos(rad(startA+a)),y2=150+110*Math.sin(rad(startA+a));const path=`M 150 150 L ${x1.toFixed(2)} ${y1.toFixed(2)} A 110 110 0 ${a>180?1:0} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;return `<path d="${path}" fill="${colors[i%colors.length]}" stroke="var(--analytics-bg,#fff)" stroke-width="2"><title>${esc(m.name)}: ${fmt(m.qty)} ${esc(m.unit)}</title></path>`}).join('');materialPie=`<div class="analytics-material-layout"><svg class="analytics-pie" viewBox="0 0 300 300" role="img" aria-label="Materialverbrauch"><circle cx="150" cy="150" r="110" fill="#e8edf0"/>${slices}<circle cx="150" cy="150" r="58" fill="var(--analytics-bg,#fff)"/><text x="150" y="145" text-anchor="middle" class="analytics-pie-total">${materialRows.length}</text><text x="150" y="168" text-anchor="middle" class="analytics-pie-sub">Materialien</text></svg><div class="analytics-material-legend">${materialRows.map((m,i)=>`<div class="analytics-material-row"><i style="background:${colors[i%colors.length]}"></i><span>${esc(m.name)} <small>${esc(m.unit)}</small></span><b>${fmt(m.qty)} ${esc(m.unit)}</b></div>`).join('')}</div></div><p class="analytics-note">Materialmengen mit unterschiedlichen Einheiten werden getrennt ausgewiesen; Prozentanteile sind deshalb nur innerhalb gleicher Einheiten sinnvoll.</p>`}else materialPie='<p class="empty-state">Für diesen Zeitraum sind keine Materialverbräuche hinterlegt.</p>';
  box.innerHTML=`<div class="analytics-cards"><div class="analytics-kpi"><small>Ø Stunden je Auftrag</small><strong>${fmt(avg)} h</strong><small>aus ${completedTotals.length} erledigten Aufträgen mit Stunden</small></div><div class="analytics-kpi"><small>Offene Aufträge</small><strong>${open.length}</strong><small>Offen / in Bearbeitung</small></div><div class="analytics-kpi"><small>Planstunden gesamt</small><strong>${fmt(openPlan)} h</strong><small>Ø ${fmt(avg)} h × ${open.length} Aufträge</small></div><div class="analytics-kpi"><small>Reststunden geschätzt</small><strong>${fmt(remaining)} h</strong><small>${fmt(openWorked)} h bereits erfasst</small></div></div>${chart}<section class="analytics-section"><h3>Materialverbrauch${periodLabel?' · '+esc(periodLabel):''}</h3>${materialPie}</section><section class="analytics-section"><h3>Mitarbeiterstunden${periodLabel?' · '+esc(periodLabel):''}</h3>${rows||'<p class="empty-state">Für diesen Zeitraum sind keine Mitarbeiterstunden hinterlegt.</p>'}</section>`;
 }catch(err){console.error('DACHWERK Auswertung Fehler:',err);box.innerHTML='<div class="empty-state">Die Auswertung konnte nicht berechnet werden. Bitte aktualisieren oder die Auftragsdaten prüfen.</div>'}
}

window.addEventListener('load',()=>{canvasSetup('sigKunde');canvasSetup('sigFirma');resetForm();renderOrders();renderOffice();renderMasters();updateStorage()});

/* Tagesplan: responsive map view. Orders remain in Supabase; visibility preferences are device-local. */
let tagesplanMap=null,tagesplanMarkers=[],tagesplanRouteLine=null,tagesplanLocations=[],tagesplanSelected=[];
let tagesplanEmployeeMarkers=new Map(),tagesplanEmployeeTimer=null;
async function refreshTagesplanEmployeeLocations(){if(!window.dachwerkProfile?.is_admin||!sb()||!tagesplanMap)return;const {data,error}=await sb().from('dachwerk_live_locations').select('user_id,email,latitude,longitude,accuracy,updated_at');if(error){console.warn('Live-Standorte konnten nicht geladen werden',error);return}const active=new Set();(data||[]).forEach(p=>{if(Date.now()-new Date(p.updated_at).getTime()>180000)return;active.add(p.user_id);let marker=tagesplanEmployeeMarkers.get(p.user_id);const icon=L.divIcon({className:'dw-live-location-icon',html:'<span></span>',iconSize:[18,18],iconAnchor:[9,9]});if(!marker){marker=L.marker([p.latitude,p.longitude],{icon,zIndexOffset:1000}).addTo(tagesplanMap);tagesplanEmployeeMarkers.set(p.user_id,marker)}else marker.setLatLng([p.latitude,p.longitude]);marker.bindPopup('<b style="color:#d92332">'+escapeTagesplan(p.email)+'</b><br>Live-Standort<br>Aktualisiert: '+new Date(p.updated_at).toLocaleTimeString('de-DE'))});for(const [id,m] of tagesplanEmployeeMarkers){if(!active.has(id)){tagesplanMap.removeLayer(m);tagesplanEmployeeMarkers.delete(id)}}}
function startTagesplanEmployeeRefresh(){if(tagesplanEmployeeTimer)clearInterval(tagesplanEmployeeTimer);refreshTagesplanEmployeeLocations();tagesplanEmployeeTimer=setInterval(refreshTagesplanEmployeeLocations,30000)}
const TAGESPLAN_GEO_KEY='dw_tagesplan_geocodes_v2',TAGESPLAN_HIDDEN_KEY='dw_tagesplan_hidden_orders_v1';
function tagesplanHidden(){try{return JSON.parse(localStorage.getItem(TAGESPLAN_HIDDEN_KEY)||'[]')}catch{return []}}
function saveTagesplanHidden(ids){try{localStorage.setItem(TAGESPLAN_HIDDEN_KEY,JSON.stringify(ids))}catch(e){console.warn('Sichtbarkeit konnte nicht gespeichert werden',e)}}
function initTagesplan(){
 const date=$('tagesplanDate'),mapEl=$('tagesplanMap'),msg=$('tagesplanMessage');
 if(date&&!date.value)date.value=new Date().toISOString().slice(0,10);
 if(!mapEl)return;
 if(!window.L){if(msg)msg.textContent='Die Kartenbibliothek wurde nicht geladen. Prüfe die Internetverbindung und lade die App neu. Falls du die App als Home-Bildschirm-App nutzt, öffne sie einmal direkt im Browser.';return}
 mapEl.style.display='block';mapEl.style.width='100%';mapEl.style.height=window.innerWidth<700?'55vh':'min(62vh, 620px)';mapEl.style.minHeight='320px';
 if(!tagesplanMap){
  try{tagesplanMap=L.map(mapEl,{preferCanvas:true,zoomControl:true}).setView([51.1,9.1],8);
   L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap-Mitwirkende',crossOrigin:true}).addTo(tagesplanMap)
    .on('tileerror',()=>{if(msg)msg.textContent='Die Karte ist gestartet, aber Kartenkacheln konnten nicht geladen werden. Prüfe Internetverbindung, Inhaltsblocker oder VPN.'});
  }catch(e){console.error('Tagesplan-Karte konnte nicht initialisiert werden',e);if(msg)msg.textContent='Karte konnte nicht gestartet werden: '+(e.message||'unbekannter Fehler');return}
 }
 const refreshSize=()=>{if(tagesplanMap){tagesplanMap.invalidateSize({pan:false});if(tagesplanMarkers.length){try{const visible=tagesplanLocations.filter(x=>x.marker&&tagesplanMap.hasLayer(x.marker));if(visible.length)tagesplanMap.fitBounds(L.featureGroup(visible.map(x=>x.marker)).getBounds().pad(.12),{maxZoom:13})}catch(e){}}}};
 requestAnimationFrame(refreshSize);setTimeout(refreshSize,250);setTimeout(refreshSize,800);renderTagesplanStops();if(window.dachwerkProfile?.is_admin)startTagesplanEmployeeRefresh();
}
async function assignTagesplanOrder(id){if(permissionLevel()<4){alert('Nur Büro und Administrator dürfen Aufträge zuweisen.');return}const item=tagesplanLocations.find(x=>x.id===id);if(!item)return;if(!taskUsers.length)await loadDachwerkTasks();if(!taskUsers.length){alert('Keine freigegebenen Mitarbeiter gefunden.');return}const choices=taskUsers.map((u,i)=>(i+1)+': '+u.email).join('\n');const pick=prompt('Mitarbeiter auswählen – Nummer eingeben:\n'+choices);if(pick===null)return;const user=taskUsers[Number(pick)-1];if(!user){alert('Ungültige Auswahl.');return}await createDachwerkTask(item.order.id,'Baustellenauftrag bearbeiten','Bitte Auftrag vollständig bearbeiten und Status aktualisieren.',user.id,item.order.montage?.datum||'',item.order.montage?.zeit||'');alert('Auftrag '+(item.order.auftragsnr||'')+' wurde '+user.email+' zugewiesen.');}
function tagesplanAddress(o){return String(o.objekt||'').trim()}
function tagesplanOrderLabel(o){return (o.auftragsnr||'Auftrag')+' · '+(o.kunde||'Ohne Auftraggeber')}
function tagesplanGeocodes(){try{return JSON.parse(localStorage.getItem(TAGESPLAN_GEO_KEY)||'{}')}catch{return {}}}
function tagesplanDistance(a,b){const rad=x=>x*Math.PI/180,R=6371,dLat=rad(b.lat-a.lat),dLon=rad(b.lng-a.lng),x=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLon/2)**2;return 2*R*Math.asin(Math.sqrt(x))}
async function loadTagesplanLocations(){
 initTagesplan();if(!window.L||!tagesplanMap)return;
 const btn=$('tagesplanLoadBtn');if(btn){btn.disabled=true;btn.textContent='Aufträge werden geladen …'}
 // Use the complete mirrored orders array, regardless of status; only records without an address cannot be pinned.
 const eligible=orders.filter(o=>tagesplanAddress(o)),geo=tagesplanGeocodes(),hidden=new Set(tagesplanHidden());tagesplanLocations=[];tagesplanSelected=[];
 tagesplanMarkers.forEach(m=>{try{tagesplanMap.removeLayer(m)}catch(e){}});tagesplanMarkers=[];
 if(tagesplanRouteLine){tagesplanMap.removeLayer(tagesplanRouteLine);tagesplanRouteLine=null}
 let hits=0,misses=0;
 try{
  for(let i=0;i<eligible.length;i++){
   const o=eligible[i],addr=tagesplanAddress(o);let point=geo[addr];
   if(!point){const msg=$('tagesplanMessage');if(msg)msg.textContent='Suche Kartenposition '+(i+1)+' von '+eligible.length+' …';
    try{const url='https://photon.komoot.io/api/?limit=1&q='+encodeURIComponent(addr+(addr.toLowerCase().includes('deutschland')?'':', Deutschland'));const res=await fetch(url);if(res.ok){const j=await res.json(),f=j.features&&j.features[0];if(f){point={lat:f.geometry.coordinates[1],lng:f.geometry.coordinates[0],label:f.properties.name||addr};geo[addr]=point;try{localStorage.setItem(TAGESPLAN_GEO_KEY,JSON.stringify(geo))}catch(e){}}}}catch(e){console.warn('Geocoding fehlgeschlagen',addr,e)}
    await new Promise(resolve=>setTimeout(resolve,1050));
   }
   if(point&&Number.isFinite(Number(point.lat))&&Number.isFinite(Number(point.lng))){
    const item={id:String(o.id||o.auftragsnr||addr),order:o,lat:Number(point.lat),lng:Number(point.lng),address:addr,hidden:hidden.has(String(o.id||o.auftragsnr||addr)),marker:null};tagesplanLocations.push(item);
    const popup='<b>'+escapeTagesplan(tagesplanOrderLabel(o))+'</b><br>'+escapeTagesplan(addr)+'<br>'+(o.montage?.datum?escapeTagesplan(o.montage.datum):'Kein Termin')+'<br><button type="button" onclick="addTagesplanStop(&quot;'+escapeTagesplan(item.id)+'&quot;)">Stopp hinzufügen</button>'+(permissionLevel()>=4?'<br><button type="button" onclick="assignTagesplanOrder(&quot;'+escapeTagesplan(item.id)+'&quot;)">Mitarbeiter zuweisen</button>':'');
    item.marker=L.marker([item.lat,item.lng]).bindPopup(popup);if(!item.hidden)item.marker.addTo(tagesplanMap);tagesplanMarkers.push(item.marker);hits++;
   }else{misses++;tagesplanLocations.push({id:String(o.id||o.auftragsnr||addr),order:o,address:addr,hidden:hidden.has(String(o.id||o.auftragsnr||addr)),missing:true})}
  }
  const visible=tagesplanLocations.filter(x=>!x.hidden&&!x.missing&&x.marker);
  if(visible.length){tagesplanMap.fitBounds(L.featureGroup(visible.map(x=>x.marker)).getBounds().pad(.12),{maxZoom:13})}else{tagesplanMap.setView([51.1,9.1],8)}
  const msg=$('tagesplanMessage');if(msg)msg.textContent='Aufträge mit Adresse: '+eligible.length+' · Kartenpositionen gefunden: '+hits+' · Ohne Kartenposition: '+misses+'. Alle Status werden berücksichtigt. Sichtbarkeit wird auf diesem Gerät gespeichert. Entfernungen sind Luftlinie.';
  renderTagesplanStops();
 }finally{if(btn){btn.disabled=false;btn.textContent='Baustellen laden'}}
}
function escapeTagesplan(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function toggleTagesplanOrder(id,checked){const x=tagesplanLocations.find(v=>v.id===id);if(!x)return;x.hidden=!checked;const hidden=new Set(tagesplanHidden());if(checked)hidden.delete(id);else hidden.add(id);saveTagesplanHidden([...hidden]);if(x.marker&&tagesplanMap){if(checked)x.marker.addTo(tagesplanMap);else tagesplanMap.removeLayer(x.marker)}renderTagesplanStops();}
function setTagesplanAllVisible(visible){const hidden=new Set(tagesplanHidden());tagesplanLocations.forEach(x=>{x.hidden=!visible;if(visible)hidden.delete(x.id);else hidden.add(x.id);if(x.marker&&tagesplanMap){if(visible)x.marker.addTo(tagesplanMap);else tagesplanMap.removeLayer(x.marker)}});saveTagesplanHidden([...hidden]);if(visible){const shown=tagesplanLocations.filter(x=>!x.missing&&x.marker);if(shown.length)tagesplanMap.fitBounds(L.featureGroup(shown.map(x=>x.marker)).getBounds().pad(.12),{maxZoom:13})}renderTagesplanStops()}
function addTagesplanStop(id){if(!tagesplanSelected.includes(id)){tagesplanSelected.push(id);renderTagesplanStops()}if(tagesplanMap){const x=tagesplanLocations.find(v=>v.id===id);if(x&&!x.missing)tagesplanMap.setView([x.lat,x.lng],Math.max(tagesplanMap.getZoom(),12))}}
function removeTagesplanStop(id){tagesplanSelected=tagesplanSelected.filter(x=>x!==id);renderTagesplanStops()}
function clearTagesplanRoute(){tagesplanSelected=[];renderTagesplanStops()}
function renderTagesplanStops(){
 const box=$('tagesplanStops'),dist=$('tagesplanDistances');if(!box||!dist)return;box.innerHTML='';
 const query=String($('tagesplanSearch')?.value||'').trim().toLowerCase();const filtered=tagesplanLocations.filter(x=>!query||[tagesplanOrderLabel(x.order),x.address].join(' ').toLowerCase().includes(query));
 const count=$('tagesplanCount');if(count)count.textContent=filtered.length+' von '+tagesplanLocations.length+' Aufträgen · '+tagesplanLocations.filter(x=>!x.hidden&&!x.missing).length+' sichtbar auf der Karte';
 if(!tagesplanLocations.length)box.innerHTML='<p class="subtext">Noch keine Baustellen geladen. Tippe auf „Baustellen laden“.</p>';
 else filtered.forEach(x=>{const chosen=tagesplanSelected.includes(x.id),row=document.createElement('div');row.className='tagesplan-stop';row.innerHTML='<label class="tagesplan-visible"><input type="checkbox" '+(!x.hidden?'checked':'')+' onchange="toggleTagesplanOrder(&quot;'+escapeTagesplan(x.id)+'&quot;,this.checked)" '+(x.missing?'disabled':'')+'><span>Karte</span></label><div class="stop-info"><b>'+escapeTagesplan(tagesplanOrderLabel(x.order))+'</b><small>'+escapeTagesplan(x.address)+(x.missing?' · <b>Keine Kartenposition gefunden</b>':'')+'</small></div><div class="tagesplan-stop-actions">'+(chosen?'<button onclick="removeTagesplanStop(&quot;'+escapeTagesplan(x.id)+'&quot;)">Aus Route entfernen</button>':'<button '+(x.missing?'disabled':'')+' onclick="addTagesplanStop(&quot;'+escapeTagesplan(x.id)+'&quot;)">Stopp hinzufügen</button>')+'</div>';box.appendChild(row)});
 if(tagesplanRouteLine&&tagesplanMap){tagesplanMap.removeLayer(tagesplanRouteLine);tagesplanRouteLine=null}
 const selected=tagesplanSelected.map(id=>tagesplanLocations.find(x=>x.id===id)).filter(x=>x&&!x.missing&&!x.hidden);
 if(selected.length<2){dist.textContent=selected.length?'Wähle mindestens einen weiteren sichtbaren Stopp.':'Noch keine Stopps ausgewählt.';return}
 let lines=[],coords=[],total=0;for(let i=0;i<selected.length;i++){coords.push([selected[i].lat,selected[i].lng]);if(i>0){const km=tagesplanDistance(selected[i-1],selected[i]);total+=km;lines.push(i+'. '+tagesplanOrderLabel(selected[i-1].order)+' → '+tagesplanOrderLabel(selected[i].order)+': ca. '+km.toFixed(1).replace('.',',')+' km (Luftlinie)')}}
 if(tagesplanMap)tagesplanRouteLine=L.polyline(coords,{color:'#19734a',weight:4,dashArray:'8 7'}).addTo(tagesplanMap);dist.textContent=lines.join('\n')+'\n\nGesamte Luftlinie: ca. '+total.toFixed(1).replace('.',',')+' km';
}

