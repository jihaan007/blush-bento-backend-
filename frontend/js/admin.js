const $=s=>document.querySelector(s), esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const store={get(k,d){try{const v=localStorage.getItem(k);return v?JSON.parse(v):d}catch(e){return d}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};
const today=new Date().toISOString().slice(0,10), cap=s=>s?s[0].toUpperCase()+s.slice(1):'';
const fmt=(d,t)=>{if(!d)return '—';try{return new Date(d+'T'+(t||'00:00')).toLocaleString('en-IN',{day:'numeric',month:'short',year:'numeric',...(t?{hour:'numeric',minute:'2-digit'}:{})})}catch(e){return esc(d)+' '+esc(t||'')}};
let area=store.get('bb_area','salon'), tab=store.get('bb_tab','bookings'), me=null, F={status:'',date:''}, ST={range:'week',anchor:today}, CO={cat:''};
const toast=m=>{const t=$('#toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.t);toast.t=setTimeout(()=>t.classList.remove('on'),2600)};
const TOKEN_KEY='bb_token';
const apiUrl=u=>((window.BLUSH_CONFIG&&window.BLUSH_CONFIG.API_BASE)||'').replace(/\/+$/,'')+'/api/'+u;
const getToken=()=>{try{return sessionStorage.getItem(TOKEN_KEY)||''}catch(e){return ''}};
const setToken=t=>{try{if(t)sessionStorage.setItem(TOKEN_KEY,t);else sessionStorage.removeItem(TOKEN_KEY)}catch(e){}};
async function api(method,url,data){
  const tk=getToken();
  const r=await fetch(apiUrl(url),{method,credentials:'include',headers:{'Content-Type':'application/json',...(tk?{Authorization:'Bearer '+tk}:{})},body:data?JSON.stringify(data):undefined});
  if(r.status===401&&url!=='login'&&url!=='me'){setToken('');showLogin('Session expired — please sign in again.');throw new Error('auth')}
  const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'Request failed');return j;
}
const guard=fn=>async(...a)=>{try{await fn(...a)}catch(e){if(e.message!=='auth')toast(e.message)}};
const pw=(id,ph='')=>`<div class="pwbox"><input id="${id}" name="${id}" type="password" placeholder="${ph}" autocomplete="new-password" minlength="8" required/><button type="button" class="eye" data-eye>SHOW</button></div>`;
document.addEventListener('click',e=>{const b=e.target.closest('[data-eye]');if(!b)return;const i=b.previousElementSibling;i.type=i.type==='password'?'text':'password';b.textContent=i.type==='password'?'SHOW':'HIDE'});

/* ---- auth ---- */
function showLogin(msg){$('#app').classList.add('hidden');$('#login').classList.remove('hidden');$('#err').textContent=msg||''}
async function start(user){if(user.role==='customer'){setToken('');showLogin('Customer accounts use the My Bookings page (account.html).');return}me=user;$('#login').classList.add('hidden');$('#app').classList.remove('hidden');$('#who').textContent=user.name+' ('+user.role+')';$('#staffBtn').classList.toggle('hidden',user.role!=='admin');setSection(area,true)}
$('#loginForm').addEventListener('submit',async e=>{e.preventDefault();try{const j=await api('POST','login',{user:$('#u').value.trim(),pass:$('#p').value});$('#p').value='';if(j.token)setToken(j.token);start(j.user)}catch(err){$('#err').textContent=err.message}});
$('#logout').onclick=async()=>{try{await api('POST','logout')}catch(e){}setToken('');location.reload()};
$('#pwBtn').onclick=()=>{tab='account';drawTabs();draw()};
$('#staffBtn').onclick=()=>{tab='staff';drawTabs();draw()};
api('GET','me').then(j=>start(j.user)).catch(()=>{});

/* ---- section + tabs ---- */
const TABS=()=>[['bookings',area==='salon'?'Appointments':'Reservations'],['messages','Messages'],['waitlist','Waitlist'],['blackout','Blackout dates'],['feedback','Feedback'],['stats','Stats'],['catalog',area==='salon'?'Services & prices':'Menu']];
function setSection(a,first){area=a;store.set('bb_area',a);document.body.dataset.section=a;document.querySelectorAll('.tab').forEach(t=>t.setAttribute('aria-selected',t.dataset.go===a));
  $('#eyebrow').textContent=a==='salon'?'Section 1':'Section 2';$('#title').textContent=a==='salon'?'BLUSH Salon':'Bento Brew Café';
  $('#ropeHint').textContent=a==='salon'?'PULL FOR CAFÉ':'PULL FOR SALON';document.title=(a==='salon'?'Salon':'Café')+' | Admin';
  if(['staff','account'].includes(tab)&&!first)tab='bookings';if(!first){F={status:'',date:''}}
  drawTabs();draw();const v=$('#view');v.style.animation='none';v.offsetHeight;v.style.animation=''}
document.querySelectorAll('.tab').forEach(t=>t.onclick=()=>setSection(t.dataset.go));
const toggle=()=>setSection(area==='salon'?'cafe':'salon');
let counts={};
function drawTabs(){$('#subtabs').innerHTML=TABS().map(([k,l])=>`<button class="sub" role="tab" data-tab="${k}" aria-selected="${k===tab}">${l}${k==='messages'&&counts.newMessages?`<span class="badge">${counts.newMessages}</span>`:''}${k==='waitlist'&&counts.waiting?`<span class="badge">${counts.waiting}</span>`:''}${k==='bookings'&&counts.pending?`<span class="badge">${counts.pending}</span>`:''}</button>`).join('')}
$('#subtabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(!b)return;tab=b.dataset.tab;store.set('bb_tab',tab);drawTabs();draw()};

/* ---- rope ---- */
(function(){const rope=$('#rope'),h=$('#ropeHandle'),BASE=64,TRIG=36,MAX=70;let sy=0,dy=0,drag=false,moved=false;const set=px=>rope.style.setProperty('--len',px+'px');
h.addEventListener('pointerdown',e=>{drag=true;moved=false;sy=e.clientY;dy=0;rope.classList.add('drag');h.setPointerCapture(e.pointerId)});
h.addEventListener('pointermove',e=>{if(!drag)return;dy=Math.max(0,Math.min(MAX,e.clientY-sy));if(dy>4)moved=true;set(BASE+dy)});
h.addEventListener('pointerup',()=>{if(!drag)return;drag=false;rope.classList.remove('drag');if(dy>=TRIG||!moved)toggle();set(BASE)});
h.addEventListener('pointercancel',()=>{drag=false;rope.classList.remove('drag');set(BASE)});
h.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();set(BASE+50);setTimeout(()=>{set(BASE);toggle()},180)}});set(BASE)})();

/* ---- views ---- */
const q=o=>Object.entries(o).filter(([,v])=>v).map(([k,v])=>k+'='+encodeURIComponent(v)).join('&');
const isAdmin=()=>me&&me.role==='admin';
const delBtn=(res,id)=>isAdmin()?`<button class="x" data-act="del" data-res="${res}" data-id="${id}">Delete</button>`:'';
const stat=(n,l)=>`<div class="stat"><b>${n}</b><span>${l}</span></div>`;
const V={
async bookings(){
  const l=await api('GET','admin/bookings?'+q({area,status:F.status,date:F.date})), cafe=area==='cafe';
  const opts=['pending','confirmed','completed','cancelled'];
  return `<div class="card"><h3>${cafe?'Table reservations':'Appointments'}</h3>
  <form class="form" data-form="booking"><label class="field"><span>Name</span><input name="name" required/></label><label class="field"><span>Phone</span><input name="phone" required/></label><label class="field"><span>Email</span><input name="email" type="email"/></label>
  ${cafe?'<label class="field"><span>Guests</span><input name="guests" type="number" min="1" max="30" value="2"/></label>':'<label class="field"><span>Service</span><select name="service" id="svcSel"></select></label>'}
  <label class="field"><span>Date</span><input name="date" type="date" required/></label><label class="field"><span>Time</span><input name="time" type="time" required/></label><button class="btn" type="submit">ADD</button></form>
  <div class="bar"><label class="field"><span>Status</span><select data-filter="status"><option value="">All</option>${opts.map(s=>`<option value="${s}" ${F.status===s?'selected':''}>${cap(s)}</option>`).join('')}</select></label>
  <label class="field"><span>Date</span><input type="date" data-filter="date" value="${F.date}"/></label>
  <button class="btn sm ghost" data-act="today">Today</button><button class="btn sm ghost" data-act="clear">Clear</button><button class="btn sm ghost" data-act="print">Print</button></div>
  <div class="tablewrap"><table><thead><tr><th>Customer</th><th>${cafe?'Party':'Service'}</th><th>When</th><th>Status</th><th>Payment / Invoice</th><th>Email customer</th><th></th></tr></thead><tbody>
  ${l.length?l.map(b=>`<tr><td class="who"><b>${esc(b.name)}</b><br><small>${esc(b.phone)}${b.email?' · '+esc(b.email):''}</small></td>
  <td>${cafe?esc(b.guests||''):esc(b.service||'')}${b.occasion?'<br><small>'+esc(b.occasion)+'</small>':''}${b.message?'<br><small>'+esc(b.message)+'</small>':''}</td><td>${fmt(b.date,b.time)}</td>
  <td><select class="mini" data-status data-res="bookings" data-id="${b.id}">${opts.map(s=>`<option value="${s}" ${b.status===s?'selected':''}>${cap(s)}</option>`).join('')}</select></td>
  <td><small>${esc(b.invoiceNumber||'')}</small><br><input type="number" min="0" style="width:74px;padding:4px 6px;font-size:.76rem" value="${Number(b.amount)||0}" data-pay="amount" data-id="${b.id}" title="Amount (₹)"/> <select class="mini" data-pay="paymentStatus" data-id="${b.id}">${['unpaid','paid','refunded'].map(p=>`<option value="${p}" ${(b.paymentStatus||'unpaid')===p?'selected':''}>${cap(p)}</option>`).join('')}</select> <select class="mini" data-pay="paymentMethod" data-id="${b.id}">${['','Cash','UPI','Card','Online'].map(m=>`<option value="${m}" ${(b.paymentMethod||'')===m?'selected':''}>${m||'Method…'}</option>`).join('')}</select></td>
  <td><select class="mini" data-email data-id="${b.id}" ${b.email?'':'disabled title="No email on file"'}><option value="">Send…</option><option value="confirmed">Confirmation</option><option value="cancelled">Cancellation</option><option value="reminder">Reminder${b.reminderSent?' ✓':''}</option><option value="feedback-request">Feedback request${b.feedbackRequestSent?' ✓':''}</option></select></td>
  <td>${delBtn('bookings',b.id)}</td></tr>`).join(''):'<tr><td colspan="7" class="empty">Nothing here yet.</td></tr>'}</tbody></table></div></div>`},
async messages(){const l=await api('GET','admin/messages?area='+area);
  return `<div class="card"><h3>Messages from the website</h3>${l.length?l.map(m=>`<div class="msg"><div class="row"><h4>${esc(m.subject)}</h4><span class="pill">${cap(m.status)}</span></div><small>${esc(m.name)} · ${esc(m.email)}${m.phone?' · '+esc(m.phone):''} · ${fmt(m.createdAt.slice(0,10))}</small><p>${esc(m.message)}</p>
  ${m.reply?`<p style="border-left:3px solid var(--gold);padding-left:10px"><small>Your reply:</small><br>${esc(m.reply)}</p>`:''}
  <textarea id="r-${m.id}" placeholder="Write a reply — it is emailed to ${esc(m.email)}"></textarea>
  <div class="row"><button class="btn sm" data-act="reply" data-id="${m.id}">Send reply</button>${m.status==='new'?`<button class="btn sm ghost" data-act="read" data-id="${m.id}">Mark read</button>`:''}${delBtn('messages',m.id)}</div></div>`).join(''):'<div class="empty">No messages yet.</div>'}</div>`},
async waitlist(){const l=await api('GET','admin/waitlist?area='+area);
  return `<div class="card"><h3>Waitlist</h3><p class="note" style="margin:0 0 12px">People who wanted a blocked or full date. "Notify" emails them that a spot opened up.</p><div class="tablewrap"><table><thead><tr><th>Customer</th><th>Wanted</th><th>Status</th><th></th></tr></thead><tbody>
  ${l.length?l.map(w=>`<tr><td class="who"><b>${esc(w.name)}</b><br><small>${esc(w.phone)}${w.email?' · '+esc(w.email):''}</small></td><td>${fmt(w.date,w.time)}${w.guests?' · '+esc(w.guests)+' guests':''}${w.note?'<br><small>'+esc(w.note)+'</small>':''}</td>
  <td><select class="mini" data-status data-res="waitlist" data-id="${w.id}">${['waiting','notified','converted','expired'].map(s=>`<option value="${s}" ${w.status===s?'selected':''}>${cap(s)}</option>`).join('')}</select></td>
  <td class="row"><button class="btn sm" data-act="notify" data-id="${w.id}" ${w.email?'':'disabled'}>Notify — spot open</button>${delBtn('waitlist',w.id)}</td></tr>`).join(''):'<tr><td colspan="4" class="empty">Waitlist is empty.</td></tr>'}</tbody></table></div></div>`},
async blackout(){const l=await api('GET','admin/blackouts?area='+area);
  return `<div class="card"><h3>Blackout dates</h3><p class="note" style="margin:0 0 12px">Blocked dates are refused on the website form, and the customer is offered the waitlist.</p>
  <form class="form" data-form="blackout"><label class="field"><span>Date</span><input name="date" type="date" min="${today}" required/></label><label class="field"><span>Reason</span><input name="reason" placeholder="e.g. Diwali — closed"/></label>
  <label class="field"><span>Applies to</span><select name="area"><option value="${area}">${area==='salon'?'Salon only':'Café only'}</option><option value="all">Both (Salon + Café)</option></select></label><button class="btn" type="submit">BLOCK DATE</button></form>
  <div class="tablewrap"><table><thead><tr><th>Date</th><th>Reason</th><th>Applies to</th><th></th></tr></thead><tbody>${l.length?l.map(b=>`<tr><td>${fmt(b.date)}</td><td>${esc(b.reason)||'—'}</td><td>${b.area==='all'?'Both':cap(b.area)}</td><td><button class="x" data-act="del" data-res="blackouts" data-id="${b.id}">Remove</button></td></tr>`).join(''):'<tr><td colspan="4" class="empty">No blocked dates.</td></tr>'}</tbody></table></div></div>`},
async feedback(){const l=await api('GET','admin/feedback?area='+area);
  return `<div class="card"><h3>Customer feedback</h3>${l.length?l.map(f=>`<div class="msg"><div class="row"><span class="stars">${'★'.repeat(f.rating)}${'☆'.repeat(5-f.rating)}</span><b>${esc(f.name)}</b><small>${esc(f.email)}</small></div>${f.comment?`<p>${esc(f.comment)}</p>`:''}<div class="row"><label class="row" style="font-size:.78rem"><span class="switch"><input type="checkbox" data-feat data-id="${f.id}" ${f.isFeatured?'checked':''}/><i></i></span> Featured testimonial</label>${delBtn('feedback',f.id)}</div></div>`).join(''):'<div class="empty">No feedback yet. Send a "Feedback request" email from a completed booking.</div>'}</div>`},
async stats(){const s=await api('GET','admin/stats?'+q({area,range:ST.range,anchor:ST.anchor})), cafe=area==='cafe';
  return `<div class="card"><h3>Stats</h3><div class="bar"><label class="field"><span>Range</span><select data-strange>${['day','week','month'].map(r=>`<option value="${r}" ${ST.range===r?'selected':''}>${cap(r)}</option>`).join('')}</select></label><label class="field"><span>Around date</span><input type="date" data-stanchor value="${ST.anchor}"/></label></div>
  <p class="note" style="margin:0 0 14px">${s.start} → ${s.end}</p><div class="stats">${stat(s.total,'Bookings')}${stat(s.byStatus.pending,'Pending')}${stat(s.byStatus.confirmed,'Confirmed')}${stat(s.byStatus.completed,'Completed')}${stat(s.byStatus.cancelled,'Cancelled')}${stat(s.people,cafe?'Total guests':'Clients')}${stat('₹'+s.estimatedRevenue.toLocaleString('en-IN'),'Est. revenue')}${stat(s.avgRating?s.avgRating+' ★':'—','Avg rating ('+s.feedbackCount+')')}</div>
  <div class="tablewrap"><table><thead><tr><th>Date</th><th>Bookings</th><th>${cafe?'Guests':'Clients'}</th></tr></thead><tbody>${s.daily.length?s.daily.map(d=>`<tr><td>${fmt(d.date)}</td><td>${d.bookings}</td><td>${d.people}</td></tr>`).join(''):'<tr><td colspan="3" class="empty">No bookings in this range.</td></tr>'}</tbody></table></div><p class="note">${esc(s.note)}</p></div>`},
async catalog(){
  const CAT_BY_AREA={cafe:['mocktails','coffee','food','bowls','pizza','hummus'],salon:['hair','colour','makeup','bridal','grooming','skin']};
  const LABEL={mocktails:'Mocktails & Tea',coffee:'Coffee & Shakes',food:'Food',bowls:'Pasta & Bowls',pizza:'Pizza',hummus:'Hummus',hair:'Hair',colour:'Hair Colour',makeup:'Makeup',bridal:'Bridal',grooming:'Grooming',skin:'Skin & Beauty'};
  const CATS=CAT_BY_AREA[area], l=await api('GET','admin/menu?area='+area);
  const cat=CO.cat&&CATS.includes(CO.cat)?CO.cat:CATS[0];
  const inCat=l.filter(m=>m.cat===cat), onCount=l.filter(m=>m.on).length;
  let head='';
  if(area==='salon'){
    const svcs=await api('GET','admin/services');
    head=`<div class="card"><h3>Services overview (shown on the Services page)</h3><p class="note" style="margin:0 0 12px">These six "From ₹" prices are the category cards on the main Services page — separate from the full item list below.</p>
    <div class="tablewrap"><table><thead><tr><th>Service</th><th>From (₹)</th></tr></thead><tbody>${svcs.map(m=>`<tr><td>${esc(m.name)}</td><td><input type="number" min="0" value="${Number(m.price) || 0}" data-cat="services" data-f="price" data-id="${m.id}"/></td></tr>`).join('')}</tbody></table></div></div>`;
  }
  return `${head}<div class="card"><h3>${area==='salon'?'Full salon menu':'Café menu'}</h3><p class="note" style="margin:0 0 12px">${l.length} items total, ${onCount} showing on the public ${area==='salon'?'service':'menu'} pages. Edits here appear on the website right away.${area==='salon'?' Some prices were read from photographed price lists (OCR) — please check the ones marked "confirm" below.':''}</p>
  <div class="subtabs" style="margin-bottom:16px">${CATS.map(c=>`<button class="sub" data-catpick="${c}" aria-selected="${c===cat}">${LABEL[c]} (${l.filter(m=>m.cat===c).length})</button>`).join('')}</div>
  <div class="tablewrap"><table><thead><tr><th>Item</th><th>Section</th><th>Price (₹)</th><th>Available</th><th></th></tr></thead><tbody>
  ${inCat.length?inCat.map(m=>`<tr><td>${esc(m.name)}${m.description?`<br><small>${esc(m.description)}</small>`:''}</td><td><small>${esc(m.sub||'')}</small></td><td><input type="number" min="0" value="${Number(m.price) || 0}" data-cat="menu" data-f="price" data-id="${m.id}"/></td><td><label class="switch"><input type="checkbox" data-cat="menu" data-f="on" data-id="${m.id}" ${m.on?'checked':''}/><i></i></label></td><td>${delBtn('menu',m.id)}</td></tr>`).join(''):'<tr><td colspan="5" class="empty">No items in this section yet.</td></tr>'}</tbody></table></div>
  <form class="form" data-form="catalog" data-k="menu" style="margin:16px 0 0"><input type="hidden" name="cat" value="${cat}"/><input type="hidden" name="area" value="${area}"/><label class="field"><span>New item in ${LABEL[cat]}</span><input name="name" required/></label><label class="field"><span>Section label</span><input name="sub" placeholder="e.g. ${esc(inCat[0]?.sub||'Specials')}"/></label><label class="field"><span>Price (₹)</span><input name="price" type="number" min="0" required/></label><button class="btn" type="submit">ADD</button></form>
  <p class="note">Available items are published at /api/menu?area=${area}.</p></div>`},

async staff(){const u=await api('GET','admin/users'), subs=await api('GET','admin/subscribers');
  return `<div class="card"><h3>Staff accounts</h3><p class="note" style="margin:0 0 12px">Staff can manage bookings, messages, waitlist, menu and services. Only admins can delete records or manage accounts.</p>
  <div class="tablewrap"><table><thead><tr><th>Name</th><th>Login</th><th>Role</th><th></th></tr></thead><tbody>${u.map(x=>`<tr><td>${esc(x.name)}</td><td>${esc(x.username)}${x.email?'<br><small>'+esc(x.email)+'</small>':''}</td><td><span class="pill">${esc(x.role)}</span></td><td>${x.id===me.id?'<small>you</small>':`<button class="x" data-act="del" data-res="users" data-id="${x.id}">Delete</button>`}</td></tr>`).join('')}</tbody></table></div>
  <form class="form" data-form="user" style="margin:16px 0 0"><label class="field"><span>Name</span><input name="name" required/></label><label class="field"><span>Username</span><input name="username" required/></label><label class="field"><span>Email (optional)</span><input name="email" type="email"/></label><label class="field"><span>Password (8+)</span>${pw('password')}</label><label class="field"><span>Role</span><select name="role"><option value="staff">Staff</option><option value="admin">Admin</option></select></label><button class="btn" type="submit">CREATE</button></form></div>
  <div class="card"><h3>Newsletter subscribers (${subs.length})</h3>${subs.length?`<p style="font-size:.85rem;word-break:break-all">${subs.map(s=>esc(s.email)).join(', ')}</p>`:'<div class="empty">No subscribers yet.</div>'}</div>`},
async account(){return `<div class="card"><h3>Change my password</h3><form class="form" data-form="password"><label class="field"><span>Current password</span>${pw('old')}</label><label class="field"><span>New password (8+)</span>${pw('new')}</label><button class="btn" type="submit">UPDATE</button></form></div>`}
};
async function draw(){
  api('GET','admin/summary?area='+area).then(s=>{counts=s;$('#stats').innerHTML=stat(s.today,'Today')+stat(s.pending,'Pending')+stat(s.newMessages,'New messages')+stat(s.waiting,'Waitlist');drawTabs()}).catch(()=>{});
  try{const key=['staff','account'].includes(tab)?tab:(TABS().some(t=>t[0]===tab)?tab:'bookings');$('#view').innerHTML=await V[key]();
    const sel=$('#svcSel');if(sel){const s=await api('GET','admin/services');sel.innerHTML=s.map(x=>`<option>${esc(x.name)}</option>`).join('')}}
  catch(e){if(e.message!=='auth')$('#view').innerHTML='<div class="card empty">'+esc(e.message)+'</div>'}
}
/* ---- events ---- */
const RES={bookings:'admin/bookings',waitlist:'admin/waitlist',messages:'admin/messages',feedback:'admin/feedback',blackouts:'admin/blackouts',services:'admin/services',menu:'admin/menu',users:'admin/users'};
$('#view').addEventListener('click',guard(async e=>{const cp=e.target.closest('[data-catpick]');if(cp){CO.cat=cp.dataset.catpick;draw();return}
  const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,id=b.dataset.id;
  if(a==='del'){if(!confirm('Delete this entry?'))return;await api('DELETE',RES[b.dataset.res]+'/'+id);toast('Deleted');draw()}
  else if(a==='today'){F.date=today;draw()}else if(a==='clear'){F={status:'',date:''};draw()}else if(a==='print'){window.print()}
  else if(a==='read'){await api('PATCH','admin/messages/'+id,{status:'read'});draw()}
  else if(a==='reply'){const t=$('#r-'+id).value.trim();if(!t)return toast('Write a reply first');const r=await api('POST','admin/messages/'+id+'/reply',{reply:t});toast(r.sent?'Reply emailed ✓':'Reply saved (email not configured — see data/outbox.log)');draw()}
  else if(a==='notify'){const r=await api('POST','admin/waitlist/'+id+'/notify',{});toast(r.sent?'Customer notified ✓':'Marked notified (email logged — SMTP not configured)');draw()}}));
$('#view').addEventListener('change',guard(async e=>{const t=e.target;
  if(t.dataset.filter){F[t.dataset.filter]=t.value;draw()}
  else if(t.dataset.status!==undefined){await api('PATCH',RES[t.dataset.res]+'/'+t.dataset.id,{status:t.value});toast('Status updated'+(t.dataset.res==='bookings'&&['confirmed','cancelled'].includes(t.value)?' — customer emailed':''));draw()}
  else if(t.dataset.pay){await api('PATCH','admin/bookings/'+t.dataset.id,{[t.dataset.pay]:t.dataset.pay==='amount'?Number(t.value):t.value});toast('Payment / invoice updated');draw()}
  else if(t.dataset.email!==undefined){if(!t.value)return;const r=await api('POST','admin/bookings/'+t.dataset.id+'/email',{type:t.value});toast(r.sent?'Email sent ✓':'Email logged (SMTP not configured)');draw()}
  else if(t.dataset.feat!==undefined){await api('PATCH','admin/feedback/'+t.dataset.id,{isFeatured:t.checked});toast(t.checked?'Featured':'Unfeatured')}
  else if(t.dataset.cat){await api('PATCH',RES[t.dataset.cat]+'/'+t.dataset.id,{[t.dataset.f]:t.type==='checkbox'?t.checked:Number(t.value)});toast('Saved');draw()}
  else if(t.dataset.strange!==undefined){ST.range=t.value;draw()}else if(t.dataset.stanchor!==undefined){ST.anchor=t.value||today;draw()}}));
$('#view').addEventListener('submit',guard(async e=>{e.preventDefault();const f=e.target,k=f.dataset.form,d=Object.fromEntries(new FormData(f));
  if(k==='booking'){await api('POST','admin/bookings',{...d,area});toast('Added'+(d.email?' — customer emailed':''))}
  else if(k==='blackout'){await api('POST','admin/blackouts',d);toast('Date blocked')}
  else if(k==='catalog'){await api('POST',RES[f.dataset.k],d);toast('Added')}
  else if(k==='user'){await api('POST','admin/users',d);toast('Account created')}
  else if(k==='password'){const j=await api('POST','admin/password',d);if(j.token)setToken(j.token);toast('Password changed');f.reset();return}
  draw()}));