const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
let token = localStorage.getItem('pb_token'), me = null, socket = null, room = null, signup = false, typingTimer;

async function api(path, method = 'GET', body) {
  const res = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.message || 'Request failed');
  return data;
}

/* ---------- gate (login / signup) ---------- */
function mode(up) {
  signup = up; $('segIn').classList.toggle('on', !up); $('segUp').classList.toggle('on', up);
  $('username').classList.toggle('hidden', !up); $('gateGo').textContent = up ? 'Create account' : 'Log in'; $('gateMsg').textContent = '';
}
$('segIn').onclick = () => mode(false); $('segUp').onclick = () => mode(true);
$('gateGo').onclick = async () => {
  const msg = $('gateMsg'); msg.className = 'msg';
  try {
    if (signup) {
      await api('/auth/signup', 'POST', { username: $('username').value, email: $('email').value, password: $('password').value });
      mode(false); msg.className = 'msg ok'; msg.textContent = 'Account created. Log in now.'; return;
    }
    const d = await api('/auth/login', 'POST', { email: $('email').value, password: $('password').value });
    token = d.token; localStorage.setItem('pb_token', token); boot();
  } catch (e) { msg.textContent = e.message; }
};
document.addEventListener('keydown', (e) => e.key === 'Enter' && !$('gate').classList.contains('hidden') && $('gateGo').click());
$('logout').onclick = async () => { try { await api('/auth/logout', 'POST'); } catch {} localStorage.removeItem('pb_token'); location.reload(); };

async function boot() {
  try { me = await api('/auth/me'); } catch { localStorage.removeItem('pb_token'); token = null; return; }
  $('gate').classList.add('hidden'); $('app').classList.remove('hidden');
  $('meName').textContent = me.username; $('meRole').textContent = me.role;
  if (me.role === 'admin') $('adminTab').classList.remove('hidden');
  loadNotes(); connectSocket();
}

/* ---------- navigation ---------- */
document.querySelectorAll('[data-view]').forEach((b) => (b.onclick = () => {
  document.querySelectorAll('[data-view]').forEach((x) => x.classList.toggle('on', x === b));
  ['notes', 'chat', 'admin'].forEach((v) => $('v-' + v).classList.toggle('hidden', v !== b.dataset.view));
  if (b.dataset.view === 'admin') loadAdmin();
}));

/* ---------- notes ---------- */
async function loadNotes() {
  const q = new URLSearchParams();
  if ($('search').value.trim()) q.set('q', $('search').value.trim());
  if ($('tagFilter').value.trim()) q.set('tag', $('tagFilter').value.trim());
  const notes = await api('/notes?' + q);
  $('notes').innerHTML = notes.length ? notes.map((n) => `
    <div class="note ${n.pinned ? 'pinned' : ''}">
      <h3>${n.pinned ? 'Pinned: ' : ''}${esc(n.title)}</h3><div>${esc(n.content)}</div>
      <div>${n.tags.map((t) => `<span class="chip" data-tag="${esc(t)}">${esc(t)}</span>`).join('')}</div>
      <div class="acts"><button data-pin="${n._id}">${n.pinned ? 'Unpin' : 'Pin'}</button><button class="danger" data-del="${n._id}">Delete</button></div>
    </div>`).join('') : '<p class="tiny">No notes found.</p>';
  document.querySelectorAll('[data-pin]').forEach((b) => (b.onclick = async () => { await api(`/notes/${b.dataset.pin}/pin`, 'PATCH'); loadNotes(); }));
  document.querySelectorAll('[data-del]').forEach((b) => (b.onclick = async () => { await api('/notes/' + b.dataset.del, 'DELETE'); loadNotes(); }));
  document.querySelectorAll('[data-tag]').forEach((c) => (c.onclick = () => { $('tagFilter').value = c.dataset.tag; loadNotes(); }));
}
$('addNote').onclick = async () => {
  try { await api('/notes', 'POST', { title: $('nTitle').value, content: $('nContent').value, tags: $('nTags').value }); ['nTitle', 'nContent', 'nTags'].forEach((i) => ($(i).value = '')); loadNotes(); }
  catch (e) { alert(e.message); }
};
let st; ['search', 'tagFilter'].forEach((i) => ($(i).oninput = () => { clearTimeout(st); st = setTimeout(loadNotes, 250); }));

/* ---------- chat ---------- */
const line = (html, cls = '') => { const d = document.createElement('div'); d.className = cls; d.innerHTML = html; $('log').appendChild(d); $('log').scrollTop = 1e9; };
function connectSocket() {
  socket = io({ auth: { token } });
  socket.on('connect_error', (e) => line(esc(e.message), 'sys'));
  socket.on('chat:history', (h) => { $('log').innerHTML = ''; h.messages.forEach((m) => line(`<b>${esc(m.username)}:</b> ${esc(m.text)}`)); line(`You joined #${esc(h.room)}`, 'sys'); });
  socket.on('chat:message', (m) => line(`<b>${esc(m.username)}:</b> ${esc(m.text)}`));
  socket.on('chat:system', (s) => line(esc(s.text), 'sys'));
  socket.on('chat:typing', (t) => ($('typing').textContent = t.typing ? `${t.username} is typing...` : ''));
  socket.on('presence', (p) => { if (p.room === room) $('online').innerHTML = p.users.map((u) => `<li>${esc(u)}</li>`).join(''); });
}
$('join').onclick = () => { if (room) socket.emit('room:leave', room); room = $('room').value.trim() || 'general'; socket.emit('room:join', room); };
function send() { const t = $('text').value.trim(); if (!t || !room) return; socket.emit('chat:send', { room, text: t }); socket.emit('chat:typing', { room, typing: false }); $('text').value = ''; }
$('send').onclick = send;
$('text').onkeydown = (e) => e.key === 'Enter' && send();
$('text').oninput = () => { if (!room) return; socket.emit('chat:typing', { room, typing: true }); clearTimeout(typingTimer); typingTimer = setTimeout(() => socket.emit('chat:typing', { room, typing: false }), 1500); };

/* ---------- admin ---------- */
async function loadAdmin() {
  const [users, feed] = await Promise.all([api('/admin/users'), api('/admin/activity')]);
  $('users').innerHTML = users.map((u) => `
    <div class="row"><div><b>${esc(u.username)}</b> <span class="tiny">${esc(u.email)}</span></div>
      <div class="inline">${u._id === me.id ? '<span class="tiny">you</span>' : `
        <select data-role="${u._id}"><option ${u.role === 'member' ? 'selected' : ''}>member</option><option ${u.role === 'admin' ? 'selected' : ''}>admin</option></select>
        <button class="danger" data-rm="${u._id}">Delete</button>`}</div></div>`).join('');
  $('feed').innerHTML = feed.map((f) => `<div><b>${esc(f.type)}</b> ${esc(f.text)}</div>`).join('');
  document.querySelectorAll('[data-role]').forEach((s) => (s.onchange = async () => { try { await api(`/admin/users/${s.dataset.role}/role`, 'PATCH', { role: s.value }); loadAdmin(); } catch (e) { alert(e.message); } }));
  document.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = async () => { if (confirm('Delete this user and their notes?')) { await api('/admin/users/' + b.dataset.rm, 'DELETE'); loadAdmin(); } }));
}

if (token) boot();
