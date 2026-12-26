const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
$('#year').textContent = new Date().getFullYear();
const menuToggle = $('.menu-toggle');
function setMenuOpen(open) {
  $('#nav').classList.toggle('open', open);
  menuToggle.setAttribute('aria-expanded', String(open));
}
menuToggle.addEventListener('click', () => setMenuOpen(menuToggle.getAttribute('aria-expanded') !== 'true'));
$$('#nav a').forEach(a => a.addEventListener('click', () => setMenuOpen(false)));
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    setMenuOpen(false);
    if (modal.classList.contains('open')) hideModal();
  }
});

$('#contact-form').addEventListener('submit', async (e) => {
  e.preventDefault(); const form = e.currentTarget; const status = $('#contact-status'); status.textContent = 'Sending…';
  const data = Object.fromEntries(new FormData(form).entries());
  try { const r = await fetch('/api/contact', { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(data) }); const j = await r.json(); if(!r.ok) throw new Error(j.error || 'Unable to send message.'); status.textContent = j.message; form.reset(); }
  catch(err) { status.textContent = err.message; }
});

let token = sessionStorage.getItem('portfolioToken') || '';
const modal = $('#admin-modal');
function showModal(){modal.classList.add('open');modal.setAttribute('aria-hidden','false');const firstField=modal.querySelector('input');if(firstField)firstField.focus();}
function hideModal(){modal.classList.remove('open');modal.setAttribute('aria-hidden','true');$('#admin-open').focus();}
$('#admin-open').addEventListener('click', () => {showModal(); token ? showDashboard() : showLogin();});
$('#admin-close').addEventListener('click', hideModal);
modal.addEventListener('click', e => {if(e.target === modal) hideModal();});
function showLogin(){ $('#login-view').hidden=false; $('#dashboard-view').hidden=true; }
function showDashboard(){ $('#login-view').hidden=true; $('#dashboard-view').hidden=false; loadProjects(); loadMessages(); }
async function api(url, opts={}) { const headers={...(opts.headers||{}), ...(token?{Authorization:`Bearer ${token}`}:{})}; return fetch(url,{...opts,headers}); }
$('#login-form').addEventListener('submit', async e => { e.preventDefault(); const form=e.currentTarget; const status=$('#login-status'); status.textContent='Signing in…'; const body=Object.fromEntries(new FormData(form).entries()); try{const r=await fetch('/api/admin/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw new Error(j.error||'Login failed');token=j.token;sessionStorage.setItem('portfolioToken',token);showDashboard();}catch(err){status.textContent=err.message;} });
$$('.admin-tabs button').forEach(b=>b.addEventListener('click',()=>{$$('.admin-tabs button').forEach(x=>x.classList.remove('active'));b.classList.add('active');$$('.admin-tab').forEach(x=>x.hidden=true);$('#tab-'+b.dataset.tab).hidden=false;}));
$('#logout').addEventListener('click',()=>{token='';sessionStorage.removeItem('portfolioToken');showLogin();$('#login-status').textContent='Signed out.';});
$('#upload-form').addEventListener('submit',async e=>{
  e.preventDefault();
  const form=e.currentTarget; const status=$('#upload-status'); const submit=form.querySelector('button[type=submit]');
  status.textContent='Uploading…'; if(submit) submit.disabled=true;
  const fd=new FormData(form);
  try {
    const r=await api('/api/admin/upload',{method:'POST',body:fd});
    const j=await r.json(); if(!r.ok) throw new Error(j.error||'Upload failed');
    status.textContent=`Upload successful: ${j.filename}`;
    const item=document.createElement('div'); item.className='admin-item';
    const name=document.createElement('b'); name.textContent=j.filename;
    const br=document.createElement('br'); const link=document.createElement('a'); link.href=j.url; link.target='_blank'; link.rel='noreferrer'; link.textContent=j.url;
    item.append(name,br,link); $('#uploaded-list').prepend(item);
    if(j.mimetype && j.mimetype.startsWith('video/')) {
      const isOffensive = j.project === 'offensiveParryVideo';
      const player = isOffensive ? $('#offensive-gameplay-player') : $('#gameplay-player');
      const placeholder = isOffensive ? $('#offensive-video-placeholder') : $('#video-placeholder');
      const section = isOffensive ? $('#offensive-gameplay-video') : $('#gameplay-video');
      const indicator = isOffensive ? $('#offensive-video-upload-indicator') : $('#video-upload-indicator');
      setShowcaseVideo(player, placeholder, indicator, j.url);
      section.scrollIntoView({behavior:'smooth',block:'center'});
    }
    form.reset();
  } catch(err) { status.textContent=`Upload failed: ${err.message}`; }
  finally { if(submit) submit.disabled=false; }
});
$('#project-form').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget;const body=Object.fromEntries(new FormData(form).entries());try{const r=await api('/api/admin/projects',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const j=await r.json();if(!r.ok)throw new Error(j.error||'Could not add project');form.reset();loadProjects();}catch(err){alert(err.message);}});
async function loadProjects(){try{const r=await api('/api/admin/projects');const j=await r.json();$('#project-list').innerHTML=j.map(p=>`<div class="admin-item"><b>${escapeHtml(p.title)}</b> · ${escapeHtml(p.slug)} <button data-delete-project="${p.id}" style="float:right;background:#6d1e29;color:white;border:0;padding:4px 8px;cursor:pointer">DELETE</button></div>`).join('')||'<p>No extra projects yet.</p>';$$('[data-delete-project]').forEach(b=>b.addEventListener('click',async()=>{if(!confirm('Delete this project?'))return;await api('/api/admin/projects/'+b.dataset.deleteProject,{method:'DELETE'});loadProjects();}));}catch{}}
async function loadMessages(){try{const r=await api('/api/admin/messages');if(!r.ok)throw 0;const j=await r.json();$('#message-list').innerHTML=j.map(m=>`<div class="admin-item"><b>${escapeHtml(m.name)}</b> · ${escapeHtml(m.email)}<br><small>${new Date(m.createdAt).toLocaleString()}</small><p>${escapeHtml(m.message)}</p><button data-read="${m.id}">${m.read?'MARK UNREAD':'MARK READ'}</button> <button data-delete-message="${m.id}">DELETE</button></div>`).join('')||'<p>No messages yet.</p>';$$('[data-read]').forEach(b=>b.addEventListener('click',async()=>{const msg=j.find(x=>x.id===b.dataset.read);await api('/api/admin/messages/'+msg.id,{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({read:!msg.read})});loadMessages();}));$$('[data-delete-message]').forEach(b=>b.addEventListener('click',async()=>{await api('/api/admin/messages/'+b.dataset.deleteMessage,{method:'DELETE'});loadMessages();}));}catch{$('#message-list').textContent='Unable to load messages.';}}
function escapeHtml(s=''){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

function setShowcaseVideo(player, placeholder, indicator, url) {
  if (!url) {
    player.pause(); player.removeAttribute('src'); player.load();
    player.hidden = true; placeholder.hidden = false;
    indicator.textContent = 'VIDEO SLOT / READY';
    return;
  }
  player.onerror = () => {
    player.pause(); player.removeAttribute('src'); player.load();
    player.hidden = true; placeholder.hidden = false;
    indicator.textContent = 'VIDEO UNAVAILABLE';
  };
  player.onloadedmetadata = () => {
    player.hidden = false; placeholder.hidden = true;
    indicator.textContent = 'GAMEPLAY VIDEO / AVAILABLE';
  };
  // Hide the placeholder only after the browser confirms that the media can be read.
  player.hidden = true; placeholder.hidden = false;
  player.src = url; player.load();
}

(async function loadSavedGameplayVideos(){
  const rhythmPlayer=$('#gameplay-player'), rhythmPlaceholder=$('#video-placeholder'), rhythmIndicator=$('#video-upload-indicator');
  const offensivePlayer=$('#offensive-gameplay-player'), offensivePlaceholder=$('#offensive-video-placeholder'), offensiveIndicator=$('#offensive-video-upload-indicator');
  setShowcaseVideo(rhythmPlayer,rhythmPlaceholder,rhythmIndicator,'');
  setShowcaseVideo(offensivePlayer,offensivePlaceholder,offensiveIndicator,'');
  try {
    const r=await fetch('/api/settings'); if(!r.ok) throw new Error('Settings unavailable');
    const settings=await r.json();
    setShowcaseVideo(rhythmPlayer,rhythmPlaceholder,rhythmIndicator,settings.rhythmParryVideo || '');
    setShowcaseVideo(offensivePlayer,offensivePlaceholder,offensiveIndicator,settings.offensiveParryVideo || '');
  } catch {
    setShowcaseVideo(rhythmPlayer,rhythmPlaceholder,rhythmIndicator,'');
    setShowcaseVideo(offensivePlayer,offensivePlaceholder,offensiveIndicator,'');
  }
})();
