(() => {
 const SUPABASE_URL='https://rnpxwauhtymwcrypwtfs.supabase.co';
 const SUPABASE_KEY='sb_publishable_hxsUdnNW8XB1XnDUYeBFgQ_YRIOJIKV';
 const client=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
 window.dachwerkSupabase=client;
 const $=id=>document.getElementById(id);
 let registerMode=false, currentUser=null, currentProfile=null, successTransition=false, presenceChannel=null, onlineUsers={};let locationWatchId=null,locationHeartbeat=null,locationOptIn=false;
 function message(t){$('authMessage').textContent=t||''}
 async function showApp(user,profile){
   if(successTransition) return;
   if(currentUser && currentUser.id===user.id && !$('appShell').hidden) return;
   if(!$('loginScreen').hidden && !successTransition){successTransition=true;const burst=$('loginBurst');if(burst){burst.classList.remove('show');void burst.offsetWidth;burst.classList.add('show');await new Promise(resolve=>setTimeout(resolve,900));burst.classList.remove('show');}}
   currentUser=user;currentProfile=profile;window.dachwerkUser=user;window.dachwerkProfile=profile;startPresence(user,profile);startLiveLocation(user);
   if(window.initDachwerkCloud) await window.initDachwerkCloud();
   document.body.classList.add('authenticated');
   $('loginScreen').hidden=true;$('appShell').hidden=false;
   $('navUser').textContent=user.email+(profile.is_admin?' · ADMIN':'');
   document.querySelector('[data-view="freigaben"]').style.display=profile.is_admin?'':'none';
   const level=profile.is_admin?4:Number(profile.permission_level??1);
   document.querySelectorAll('.appnav .navbtn[data-view]').forEach(btn=>{const view=btn.dataset.view;const allowed=view==='meineaufgaben'||(view==='auftraege'&&level>=1)||(view==='auftrag'&&level>=2)||(view==='stammdaten'&&level>=1)||( ['buero','auswertung','tagesplan'].includes(view)&&level>=4)||(view==='freigaben'&&!!profile.is_admin);btn.style.display=allowed?'':'none'});
   const backupButton=[...document.querySelectorAll('.appnav .navbtn')].find(btn=>btn.textContent.includes('Backup erstellen'));if(backupButton)backupButton.style.display=level>=4?'':'none';
   document.querySelectorAll('#view-stammdaten .primary').forEach(btn=>btn.style.display=level>=3?'':'none');document.querySelectorAll('#view-stammdaten input').forEach(input=>input.readOnly=level<3);if(level<1&&typeof window.showView==='function')window.showView('meineaufgaben');
 }
 async function checkUser(user){
   if(!user){window.dachwerkUser=null;window.dachwerkProfile=null;document.body.classList.remove('authenticated');$('loginScreen').hidden=false;$('appShell').hidden=true;return}
   const {data:profile,error}=await client.from('profiles').select('id,email,approved,is_admin,permission_level').eq('id',user.id).maybeSingle();
   if(error){message('Profil konnte nicht geprüft werden: '+error.message);await client.auth.signOut();return}
   if(!profile||!profile.approved){document.body.classList.remove('authenticated');$('loginScreen').hidden=false;$('appShell').hidden=true;message('Zugang wartet auf Freigabe. Bitte den Administrator kontaktieren.');return}
   message('');await showApp(user,profile);
 }
 $('authForm').addEventListener('submit',async e=>{
   e.preventDefault();const email=$('authEmail').value.trim(),password=$('authPassword').value;
   $('loginSubmit').disabled=true;message(registerMode?'Konto wird erstellt …':'Anmeldung läuft …');
   try{
     if(registerMode){
       const {data,error}=await client.auth.signUp({email,password});
       if(error)throw error;
       if(data.session) await checkUser(data.user);
       else message('Registrierung eingereicht. Falls E-Mail-Bestätigung aktiviert ist, bestätige zuerst die E-Mail. Danach wartet dein Zugang auf Admin-Freigabe.');
     }else{
       const {data,error}=await client.auth.signInWithPassword({email,password});
       if(error)throw error;
       await checkUser(data.user);
     }
   }catch(err){const raw=String(err?.message||'');let friendly=raw;if(/Invalid login credentials/i.test(raw))friendly='E-Mail oder Passwort stimmt nicht. Prüfe die E-Mail in Supabase → Authentication → Users und setze bei Bedarf das Passwort zurück.';else if(/Email not confirmed/i.test(raw))friendly='Bitte bestätige zuerst die E-Mail-Adresse oder prüfe die E-Mail-Bestätigungseinstellung in Supabase.';else if(/Failed to fetch|NetworkError|fetch/i.test(raw))friendly='Supabase ist nicht erreichbar. Bitte Projekt-URL und Internetverbindung prüfen.';message(friendly||'Anmeldung fehlgeschlagen.')}finally{$('loginSubmit').disabled=false}
 });
 $('togglePassword').addEventListener('click',()=>{const input=$('authPassword');const reveal=input.type==='password';input.type=reveal?'text':'password';$('togglePassword').setAttribute('aria-label',reveal?'Passwort verbergen':'Passwort anzeigen');$('togglePassword').setAttribute('aria-pressed',String(reveal));$('togglePassword').innerHTML=reveal?'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 3l18 18M10.6 10.6a2 2 0 002.8 2.8M9.9 5.2A10.9 10.9 0 0112 5c6.4 0 10 7 10 7a16 16 0 01-3.2 3.9M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10.6 10.6 0 004-.8"/></svg>':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>';});
 $('registerBtn').addEventListener('click',()=>{

   registerMode=!registerMode;$('loginSubmit').innerHTML=registerMode?'Konto erstellen <span>›</span>':'Anmelden <span>›</span>';
   $('registerBtn').textContent=registerMode?'← Zurück zur Anmeldung':'＋ Konto erstellen';
   $('authPassword').autocomplete=registerMode?'new-password':'current-password';
   message(registerMode?'Erstelle ein Konto. Nach der Registrierung muss ein Administrator deinen Zugang freigeben.':'');
 });
 window.signOutDachwerk=async()=>{stopLiveLocation(true);if(presenceChannel){await presenceChannel.untrack();await client.removeChannel(presenceChannel);presenceChannel=null}onlineUsers={};await client.auth.signOut();currentUser=null;successTransition=false;currentProfile=null;window.dachwerkUser=null;window.dachwerkProfile=null;document.body.classList.remove('authenticated');$('appShell').hidden=true;$('loginScreen').hidden=false;message('Du wurdest abgemeldet.')};
 let refreshInFlight=null;
 async function refreshSessionOnce(){
   if(!refreshInFlight){
     refreshInFlight=(async()=>{
       const refreshed=await client.auth.refreshSession();
       if(refreshed.error||!refreshed.data?.session){
         const reason=refreshed.error?.message||'Refresh Token fehlt';
         await client.auth.signOut({scope:'local'}).catch(()=>{});
         return {session:null,error:new Error('Deine Anmeldung ist abgelaufen oder der Sitzungsschlüssel ist ungültig ('+reason+'). Bitte einmal abmelden und erneut anmelden.')};
       }
       return {session:refreshed.data.session,error:null};
     })().finally(()=>{refreshInFlight=null});
   }
   return refreshInFlight;
 }
 async function invokeWithFreshSession(functionName,body){
   let {data:{session},error}=await client.auth.getSession();
   if(error) return {data:null,error};
   if(!session) return {data:null,error:new Error('Keine aktive Anmeldung. Bitte erneut anmelden.')};
   if(session.expires_at && session.expires_at*1000<Date.now()+60000){
     const refreshed=await refreshSessionOnce();
     if(refreshed.error)return {data:null,error:refreshed.error};
     session=refreshed.session;
   }
   let result=await client.functions.invoke(functionName,{body,headers:{Authorization:'Bearer '+session.access_token}});
   const status=result.error?.context?.status??result.error?.status;
   if(status===401){
     const refreshed=await refreshSessionOnce();
     if(refreshed.error)return {data:null,error:refreshed.error};
     result=await client.functions.invoke(functionName,{body,headers:{Authorization:'Bearer '+refreshed.session.access_token}});
   }
   return result;
 }
 function renderAdminUsers(users){
   const box=$('pendingUsers');box.innerHTML='';
   const onlineCount=users.filter(u=>onlineUsers[u.id]).length;
   $('pendingMessage').textContent=users.length+' Benutzer · '+onlineCount+' aktuell online';
   if(!users.length){$('pendingMessage').textContent='Noch keine Benutzerkonten vorhanden.';return}
   users.forEach(u=>{
     const row=document.createElement('div');row.className='pending-user admin-user-row';
     const info=document.createElement('div');info.className='admin-user-info';
     const title=document.createElement('div');title.className='admin-user-title';
     const name=document.createElement('strong');name.textContent=u.email||'E-Mail unbekannt';
     const status=document.createElement('span');status.className='admin-user-status '+(onlineUsers[u.id]?'is-online':'is-offline');status.textContent=onlineUsers[u.id]?'● Aktuell angemeldet':'○ Offline';
     title.append(name,status);
     const meta=document.createElement('small');meta.textContent=(u.is_admin?'Administrator · ':'Stufe '+(u.permission_level??1)+' · ')+(u.approved?'Freigegeben':'Wartet auf Freigabe')+' · Registriert: '+(u.created_at?new Date(u.created_at).toLocaleDateString('de-DE'):'unbekannt')+' · Zuletzt angemeldet: '+(u.last_sign_in_at?new Date(u.last_sign_in_at).toLocaleString('de-DE'):'Noch keine Anmeldung');
     info.append(title,meta);const nl=document.createElement('label');nl.className='admin-last-name';nl.textContent='Nachname';const ni=document.createElement('input');ni.type='text';ni.maxLength=80;ni.placeholder='Nachname eintragen';ni.value=u.last_name||'';ni.setAttribute('aria-label','Nachname für '+(u.email||'Benutzer'));ni.addEventListener('change',async()=>{ni.disabled=true;const {data:result,error}=await invokeWithFreshSession('dachwerk-manage-users',{action:'set_last_name',userId:u.id,lastName:ni.value});if(error||!result?.success){$('pendingMessage').textContent='Nachname konnte nicht gespeichert werden: '+(result?.error||error?.message||'Unbekannter Fehler');ni.value=u.last_name||'';}else{u.last_name=result.last_name||'';$('pendingMessage').textContent='Nachname für '+u.email+' gespeichert.';}ni.disabled=false;});nl.append(ni);info.append(nl);row.append(info);
     const actions=document.createElement('div');actions.className='admin-user-actions';
     if(!u.approved){
       const approve=document.createElement('button');approve.className='primary';approve.textContent='Freigeben';
       approve.onclick=async()=>{approve.disabled=true;approve.textContent='Wird freigegeben …';const {data:result,error}=await invokeWithFreshSession('dachwerk-approve-user',{userId:u.id});if(error||!result?.success){approve.disabled=false;approve.textContent='Freigeben';$('pendingMessage').textContent='Freigabe fehlgeschlagen: '+(result?.error||error?.message||'Unbekannter Fehler');return}await loadPendingUsers()};
       actions.append(approve);
     }else if(u.id!==currentUser?.id){
       const remove=document.createElement('button');remove.className='danger';remove.textContent='Konto löschen';
       remove.onclick=async()=>{if(!confirm('Das Konto '+(u.email||'dieses Benutzers')+' dauerhaft löschen? Der Benutzer kann sich danach nicht mehr anmelden. Dieser Vorgang kann nicht rückgängig gemacht werden.'))return;remove.disabled=true;remove.textContent='Wird gelöscht …';const {data:result,error}=await invokeWithFreshSession('dachwerk-manage-users',{action:'delete',userId:u.id});if(error||!result?.success){remove.disabled=false;remove.textContent='Konto löschen';$('pendingMessage').textContent='Löschen fehlgeschlagen: '+(result?.error||error?.message||'Unbekannter Fehler');return}await loadPendingUsers()};
       actions.append(remove);
     }else{
       const self=document.createElement('small');self.textContent='Dein Administratorkonto';actions.append(self);
     }
     if(u.approved && !u.is_admin && u.id!==currentUser?.id){const wrap=document.createElement('label');wrap.className='admin-level-control';wrap.textContent='Berechtigungsstufe ';const select=document.createElement('select');select.setAttribute('aria-label','Berechtigungsstufe');[['0','0 – Eigene Aufträge'],['1','1 – Aufträge & Material ansehen'],['2','2 – Aufträge bearbeiten/zuweisen'],['3','3 – Materialverwaltung & Löschen'],['4','4 – Erweiterte Rechte']].forEach(([v,t])=>{const op=document.createElement('option');op.value=v;op.textContent=t;select.append(op)});select.value=String(u.permission_level??1);select.onchange=async()=>{const previous=String(u.permission_level??1);select.disabled=true;const {data:result,error}=await invokeWithFreshSession('dachwerk-manage-users',{action:'set_permission',userId:u.id,permissionLevel:Number(select.value)});if(error||!result?.success){select.value=previous;$('pendingMessage').textContent='Berechtigungsstufe konnte nicht gespeichert werden: '+(result?.error||error?.message||'Unbekannter Fehler')}else{u.permission_level=Number(select.value);$('pendingMessage').textContent='Berechtigungsstufe für '+u.email+' gespeichert.'}select.disabled=false};actions.append(wrap);wrap.append(select)}
      row.append(actions);box.append(row);
   });
 }
 function stopLiveLocation(remove=false){if(locationWatchId!==null&&navigator.geolocation){navigator.geolocation.clearWatch(locationWatchId);locationWatchId=null}if(locationHeartbeat){clearInterval(locationHeartbeat);locationHeartbeat=null}if(remove&&currentUser){client.from('dachwerk_live_locations').delete().eq('user_id',currentUser.id).then(({error})=>{if(error)console.warn('Standort konnte nicht entfernt werden',error)})}}
 function startLiveLocation(user){stopLiveLocation(false);locationOptIn=true;if(!navigator.geolocation){console.warn('Standort wird von diesem Gerät nicht unterstützt');return}const send=pos=>{if(!locationOptIn||!currentUser||currentUser.id!==user.id)return;const nav=$('navUser');if(nav)nav.textContent=user.email+(currentProfile?.is_admin?' · ADMIN':'')+' · 📍 Standort aktiv';client.from('dachwerk_live_locations').upsert({user_id:user.id,email:user.email,latitude:pos.coords.latitude,longitude:pos.coords.longitude,accuracy:pos.coords.accuracy,updated_at:new Date().toISOString()},{onConflict:'user_id'}).then(({error})=>{if(error)console.warn('Live-Standort konnte nicht übertragen werden',error)})};locationWatchId=navigator.geolocation.watchPosition(send,err=>{console.warn('Standortfreigabe nicht verfügbar',err.message);locationOptIn=false;const nav=$('navUser');if(nav)nav.textContent=user.email+(currentProfile?.is_admin?' · ADMIN':'')+' · Standort nicht freigegeben';stopLiveLocation(false)},{enableHighAccuracy:true,maximumAge:15000,timeout:20000});locationHeartbeat=setInterval(()=>{if(!locationOptIn)return;navigator.geolocation.getCurrentPosition(send,()=>{}, {enableHighAccuracy:true,maximumAge:15000,timeout:15000})},45000)}
 function startPresence(user,profile){
   if(presenceChannel){client.removeChannel(presenceChannel);presenceChannel=null}
   presenceChannel=client.channel('dachwerk-online-users',{config:{presence:{key:user.id}}});
   presenceChannel.on('presence',{event:'sync'},()=>{onlineUsers={};const state=presenceChannel.presenceState();Object.keys(state).forEach(id=>{const entries=state[id]||[];if(entries.length){onlineUsers[id]=entries[0]?.email||true}});if(currentProfile?.is_admin&&$('view-freigaben')&&!$('view-freigaben').hidden)loadPendingUsers()});
   presenceChannel.subscribe(async status=>{if(status==='SUBSCRIBED'){await presenceChannel.track({user_id:user.id,email:user.email,online_at:new Date().toISOString()})}});
 }
 window.loadPendingUsers=async()=>{
   if(!currentProfile?.is_admin){$('pendingMessage').textContent='Nur Administratoren können Benutzer verwalten.';return}
   $('pendingMessage').textContent='Lade Benutzer …';$('pendingUsers').innerHTML='';
   const {data,error}=await invokeWithFreshSession('dachwerk-manage-users',{action:'list'});
   if(error||!data?.success){$('pendingMessage').textContent='Benutzerliste konnte nicht geladen werden: '+(data?.error||error?.message||'Unbekannter Fehler');return}
   renderAdminUsers(data.users||[]);await loadManualEmployeeDirectory();
 };
 const createUserForm=$('adminCreateUserForm');
 if(createUserForm) createUserForm.addEventListener('submit',async e=>{
   e.preventDefault();
   const email=$('adminNewUserEmail').value.trim(),password=$('adminNewUserPassword').value,button=$('adminCreateUserButton');
   button.disabled=true;button.textContent='Konto wird angelegt …';
   try{
     const {data,error}=await invokeWithFreshSession('dachwerk-manage-users',{action:'create',email,password});
     if(error||!data?.success) throw new Error(data?.error||error?.message||'Unbekannter Fehler');
     createUserForm.reset();
     $('adminCreateUserMessage').textContent='Konto für '+email+' wurde erstellt und direkt freigegeben.';
     await loadPendingUsers();
   }catch(err){$('adminCreateUserMessage').textContent='Konto konnte nicht erstellt werden: '+err.message}
   finally{button.disabled=false;button.textContent='＋ Konto anlegen'}
 });
window.loadManualEmployeeDirectory=async()=>{const box=$('manualEmployeeList');if(!box)return;box.innerHTML='Lade Mitarbeiter …';const {data,error}=await client.from('dachwerk_employee_directory').select('id,name').order('name');if(error){box.textContent='Mitarbeiterliste konnte nicht geladen werden: '+error.message;return}box.innerHTML='';if(!data?.length){box.textContent='Noch keine zusätzlichen Mitarbeiter hinterlegt.';return}data.forEach(person=>{const row=document.createElement('div');row.className='manual-employee-row';const name=document.createElement('span');name.textContent=person.name;const del=document.createElement('button');del.type='button';del.textContent='× Entfernen';del.addEventListener('click',async()=>{if(!confirm(person.name+' aus der Mitarbeiterliste entfernen?'))return;del.disabled=true;const {error:removeError}=await client.from('dachwerk_employee_directory').delete().eq('id',person.id);if(removeError){del.disabled=false;$('manualEmployeeMessage').textContent='Löschen fehlgeschlagen: '+removeError.message;return}$('manualEmployeeMessage').textContent=person.name+' wurde entfernt.';await loadManualEmployeeDirectory()});row.append(name,del);box.append(row)})};
const manualForm=$('manualEmployeeForm');if(manualForm)manualForm.addEventListener('submit',async e=>{e.preventDefault();const field=$('manualEmployeeName'),name=field.value.trim().replace(/\s+/g,' ');if(!name)return;const {error}=await client.from('dachwerk_employee_directory').insert({name});if(error){$('manualEmployeeMessage').textContent=/duplicate|unique/i.test(error.message)?'Dieser Mitarbeiter ist bereits hinterlegt.':'Speichern fehlgeschlagen: '+error.message;return}field.value='';$('manualEmployeeMessage').textContent=name+' wurde zur Mitarbeiterliste hinzugefügt.';await loadManualEmployeeDirectory()});
 client.auth.onAuthStateChange((_event,session)=>{if(session?.user)checkUser(session.user);else{document.body.classList.remove('authenticated');$('loginScreen').hidden=false;$('appShell').hidden=true}});
 client.auth.getSession().then(({data})=>checkUser(data.session?.user||null));
})();