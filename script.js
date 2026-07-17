/* Defensive: if this page ended up with leftover duplicate markup from being pasted into
   an editor more than once (common on CodePen when re-pasting over an older version),
   there could be more than one element sharing the same id — including #authScreen
   itself, which is exactly what would make more than one sign-in card show at once.
   This keeps only the first element for any given id and removes the rest. */
(function dedupeDuplicateIds(){
  const seen = new Set();
  document.querySelectorAll('[id]').forEach(el => {
    if(seen.has(el.id)) el.remove();
    else seen.add(el.id);
  });
})();

/* ============================================================
   STATE
============================================================ */
const state = {
  user: { name:'', email:'', provider:'', initials:'N', isAdmin:false, isDeveloper:false, id:null },
  activeTab: 'home',
  balance: { available: 0, pending: 0 },
  stats: { totalSales: 0, totalPurchases: 0, totalEarned: 0 },
  monthly: [ {m:'Feb',v:0},{m:'Mar',v:0},{m:'Apr',v:0},{m:'May',v:0},{m:'Jun',v:0},{m:'Jul',v:0} ],
  currentPlan: 'basic',
  methods: {
    applepay: { connected:false, label:'' },
    cashapp: { connected:false, label:'' },
    card: { connected:false, label:'' },
    bank: { connected:false, label:'' }
  },
  transactions: [],
  offers: [],
  adminSearchQuery: '',
  adminStatusFilter: 'all',
  notifPrefs: { coupons: true, news: true },
  announcements: [],   // developer broadcasts — land in every account's Inbox
  conversations: {},   // per-item chat threads, keyed by "<itemId>::<sellerName>"
  refundRequests: [],  // {id, userEmail, userName, itemTitle, amount, reason, status, at}
  customCoupons: [],   // developer-created coupons — {code, icon, title, desc, discountType, discountValue}
  posts: [],           // {id, authorEmail, authorName, text, media, at, likedBy, views, viewedBy, comments, shares}
  verificationRequests: [], // {id, userEmail, userName, stats, background, status, at}
  shareNotices: [],    // {id, forEmail, sharerName, postId, at} — inbox notice when someone shares your post
  postReports: []      // {id, postId, postAuthorEmail, postTextPreview, reporterEmail, reporterName, reason, status, at}
};

const CATS = [
  { id:'home', label:'Home' },
  { id:'inbox', label:'Inbox' },
  { id:'messages', label:'Messages' },
  { id:'posts', label:'Posts' },
  { id:'games', label:'Games' },
  { id:'shoes', label:'Shoes' },
  { id:'clothing', label:'Clothing' },
  { id:'jewelry', label:'Jewelry' },
  { id:'electronics', label:'Electronics' },
  { id:'furniture', label:'Furniture' },
  { id:'sales', label:'My Sales' },
  { id:'coupons', label:'Coupons' },
  { id:'payments', label:'Payments' },
];

const CAT_EMOJI = { games:'🎮', shoes:'👟', clothing:'🧥', jewelry:'💍', electronics:'📱', furniture:'🛋️' };

const CAT_GRADIENT = {
  games:'linear-gradient(135deg,#312a5e,#1c2540)',
  shoes:'linear-gradient(135deg,#2e2440,#241c38)',
  clothing:'linear-gradient(135deg,#22304a,#1a2338)',
  jewelry:'linear-gradient(135deg,#3a2f1c,#241d14)',
  electronics:'linear-gradient(135deg,#1c3244,#141f2e)',
  furniture:'linear-gradient(135deg,#2a2418,#1e1c14)',
};

// tint used for each category's icon stroke/fill
const CAT_TINT = { games:'#b7a9ff', shoes:'#e0b8ff', clothing:'#9fc4ff', jewelry:'#f3d48a', electronics:'#8fe3ef', furniture:'#d9b98a' };

// hand-drawn line-icon per category (crisper and more "designed" than emoji)
const CAT_ICON = {
  games: `<svg viewBox="0 0 48 48" fill="none" stroke="${CAT_TINT.games}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="17" width="36" height="18" rx="8"/><path d="M16 23v6M13 26h6"/><circle cx="31" cy="24" r="1.6" fill="${CAT_TINT.games}" stroke="none"/><circle cx="35.5" cy="28" r="1.6" fill="${CAT_TINT.games}" stroke="none"/></svg>`,
  shoes: `<svg viewBox="0 0 48 48" fill="none" stroke="${CAT_TINT.shoes}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 33c0-5 3-7 7-9.5C17 21 19 17 20 13c2 2 3 5 7 6.5 5 1.8 15 2 15 9.5 0 2.5-1.5 4-4 4H9c-2 0-3-1.5-3-3z"/><path d="M20 13v7M27 20l4 4"/></svg>`,
  clothing: `<svg viewBox="0 0 48 48" fill="none" stroke="${CAT_TINT.clothing}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8l6 4 6-4 8 6-5 6-3-2v20H16V18l-3 2-5-6z"/></svg>`,
  jewelry: `<svg viewBox="0 0 48 48" fill="none" stroke="${CAT_TINT.jewelry}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M13 16h22l6 8-17 16L7 24z"/><path d="M13 16l6 8-5 0M35 16l-6 8 5 0M19 24l5 16 5-16M13 16h22"/></svg>`,
  electronics: `<svg viewBox="0 0 48 48" fill="none" stroke="${CAT_TINT.electronics}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="10" y="8" width="28" height="32" rx="4"/><path d="M18 8V5h12v3M20 34h8"/><rect x="16" y="14" width="16" height="14" rx="2"/></svg>`,
  furniture: `<svg viewBox="0 0 48 48" fill="none" stroke="${CAT_TINT.furniture}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 24v-6a4 4 0 014-4h20a4 4 0 014 4v6"/><path d="M8 24h32v9a2 2 0 01-2 2H10a2 2 0 01-2-2v-9z"/><path d="M11 35v-3M37 35v-3M8 24v0"/><path d="M8 24a3 3 0 000 6M40 24a3 3 0 010 6"/></svg>`,
};

function catIcon(cat, size){
  size = size || 24;
  return `<div class="cat-ic" style="background:${CAT_GRADIENT[cat]}; width:${size}px; height:${size}px;">${CAT_ICON[cat] || ''}</div>`;
}

/* ============================================================
   PRICE FILTER (category & search pages)
============================================================ */
const PRICE_PRESETS = [
  { min:0,   max:10,   label:'$0 - $10' },
  { min:10,  max:50,   label:'$10 - $50' },
  { min:50,  max:150,  label:'$50 - $150' },
  { min:150, max:300,  label:'$150 - $300' },
  { min:300, max:null, label:'$300+' },
];

state.priceFilter = { min:null, max:null };

function isPriceFilterActive(){
  return state.priceFilter.min !== null || state.priceFilter.max !== null;
}

function isActivePricePreset(p){
  return state.priceFilter.min === p.min && state.priceFilter.max === p.max;
}

function applyPriceFilter(items){
  if(!isPriceFilterActive()) return items;
  return items.filter(i => {
    if(state.priceFilter.min !== null && i.price < state.priceFilter.min) return false;
    if(state.priceFilter.max !== null && i.price > state.priceFilter.max) return false;
    return true;
  });
}

function togglePriceDropdown(){
  document.getElementById('priceDropdown').classList.toggle('hidden');
}

function applyPricePreset(min, max){
  state.priceFilter = { min, max };
  document.getElementById('priceDropdown').classList.add('hidden');
  showPage(state.activeTab);
}

function applyCustomPriceRange(){
  const from = document.getElementById('priceFromInput').value;
  const to = document.getElementById('priceToInput').value;
  state.priceFilter = { min: from !== '' ? Number(from) : null, max: to !== '' ? Number(to) : null };
  document.getElementById('priceDropdown').classList.add('hidden');
  showPage(state.activeTab);
}

function clearPriceFilter(){
  state.priceFilter = { min:null, max:null };
  showPage(state.activeTab);
}

state.sortOrder = 'newest';

function applySorting(items){
  if(state.sortOrder === 'price_asc') return items.slice().sort((a,b)=>a.price-b.price);
  if(state.sortOrder === 'price_desc') return items.slice().sort((a,b)=>b.price-a.price);
  return items; // 'newest' — new listings are unshifted onto LISTINGS, so this is already newest-first
}

function setSortOrder(v){
  state.sortOrder = v;
  showPage(state.activeTab);
}

function renderPriceFilterBar(){
  const active = isPriceFilterActive();
  const rangeLabel = active ? `$${state.priceFilter.min ?? 0}${state.priceFilter.max!==null ? '–$'+state.priceFilter.max : '+'}` : '';
  return `
  <div class="filter-bar">
    <div class="filter-dropdown-wrap">
      <button class="filter-btn ${active?'active':''}" onclick="event.stopPropagation(); togglePriceDropdown();">
        Price${active ? `<span class="filter-active-range">${rangeLabel}</span>` : ''}
        <svg class="chev" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9l6 6 6-6"/></svg>
      </button>
      <div class="filter-dropdown hidden" id="priceDropdown">
        <div class="filter-range-inputs">
          <div class="filter-range-field"><span>$</span><input type="number" id="priceFromInput" placeholder="From" value="${state.priceFilter.min ?? ''}"></div>
          <span class="filter-range-dash">–</span>
          <div class="filter-range-field"><span>$</span><input type="number" id="priceToInput" placeholder="To" value="${state.priceFilter.max ?? ''}"></div>
          <button class="filter-apply-btn" onclick="applyCustomPriceRange()">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
          </button>
        </div>
        <div class="filter-preset-list">
          ${PRICE_PRESETS.map(p => `<button class="filter-preset-row ${isActivePricePreset(p)?'active':''}" onclick="applyPricePreset(${p.min}, ${p.max===null?'null':p.max})">${p.label}</button>`).join('')}
        </div>
      </div>
    </div>
    ${active ? `<button class="filter-clear-link" onclick="clearPriceFilter()">Clear filters</button>` : ''}
    <select class="sort-select" onchange="setSortOrder(this.value)">
      <option value="newest" ${state.sortOrder==='newest'?'selected':''}>Newest first</option>
      <option value="price_asc" ${state.sortOrder==='price_asc'?'selected':''}>Price: Low to High</option>
      <option value="price_desc" ${state.sortOrder==='price_desc'?'selected':''}>Price: High to Low</option>
    </select>
  </div>`;
}

document.addEventListener('click', (e)=>{
  if(!e.target.closest('.filter-dropdown-wrap')) document.getElementById('priceDropdown')?.classList.add('hidden');
});

// Intentionally empty — no seeded/placeholder products. Every category tab stays fully
// functional; listings only appear once real users publish them via "List an item".
const LISTINGS = [];

/* ============================================================
   INBOX: coupons, real holiday detection, developer announcements
============================================================ */
const BASE_COUPONS = [
  { code:'WELCOME10', icon:'🎉', title:'Welcome to NovaCore', desc:"Get 10% off your seller fee on your first sale — it's on us." },
  { code:'LISTMORE5', icon:'📦', title:'List 3, save on fees', desc:'Publish three listings this month and your next sale fee drops by 5%.' },
];

// Real holiday detection off the actual system clock — not hardcoded to any one date.
const HOLIDAYS = [
  { month:1, day:1, name:"New Year's Day", icon:'🎆' },
  { month:2, day:14, name:"Valentine's Day", icon:'💘' },
  { month:7, day:4, name:'Independence Day', icon:'🎆' },
  { month:10, day:31, name:'Halloween', icon:'🎃' },
  { month:11, day:27, name:'Thanksgiving', icon:'🦃' },
  { month:12, day:25, name:'Christmas', icon:'🎄' },
  { month:12, day:31, name:"New Year's Eve", icon:'🎊' },
];

function getUpcomingHoliday(windowDays){
  windowDays = windowDays || 21;
  const now = new Date();
  let nearest = null, nearestDiff = Infinity;
  HOLIDAYS.forEach(h => {
    [now.getFullYear(), now.getFullYear()+1].forEach(y => {
      const d = new Date(y, h.month-1, h.day);
      const diffDays = Math.floor((d - now) / 86400000);
      if(diffDays >= -1 && diffDays <= windowDays && diffDays < nearestDiff){
        nearestDiff = diffDays; nearest = h;
      }
    });
  });
  return nearest;
}

function getHolidayCoupon(){
  const holiday = getUpcomingHoliday();
  if(!holiday) return null;
  const code = 'HOLIDAY' + holiday.name.replace(/[^A-Za-z]/g,'').toUpperCase().slice(0,10);
  return { code, icon: holiday.icon, title: `${holiday.name} sale`, desc: `To celebrate ${holiday.name}, take an extra discount on your seller fee this week.` };
}

// Every coupon that currently exists and can be redeemed by code — including hidden ones,
// which deliberately don't show up in getInboxItems(). Used by the Coupons tab's "enter a
// code" form, so a hidden coupon still works for whoever the developer actually told the code to.
function getAllKnownCoupons(){
  const list = [...BASE_COUPONS, ...state.customCoupons];
  const h = getHolidayCoupon();
  if(h) list.push(h);
  return list;
}

function timeAgo(ts){
  const mins = Math.floor((Date.now() - ts) / 60000);
  if(mins < 1) return 'Just now';
  if(mins < 60) return mins + 'm ago';
  const hrs = Math.floor(mins/60);
  if(hrs < 24) return hrs + 'h ago';
  return Math.floor(hrs/24) + 'd ago';
}

function getInboxItems(){
  const items = [];
  items.push({ id:'sys-welcome', type:'system', icon:'👋', title:'Welcome to NovaCore', body:"Browse listings, list your own items, or ask Nova AI for help anytime — glad you're here.", time:'Just now' });

  const ownRecord = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  if(ownRecord && ownRecord.status === 'warned' && ownRecord.warnings > 0){
    items.push({ id:'sys-warned-'+ownRecord.warnings, type:'system', icon:'⚠️', title:'You have an active warning on your account', body:`Your account received ${ownRecord.warnings > 1 ? ownRecord.warnings+' warnings' : 'a warning'} for a Community Guidelines issue. Further warnings can lead to a suspension or ban — worth a re-read of the guidelines if you're unsure why.`, time:'Active' });
  }

  state.refundRequests
    .filter(r => r.userEmail && r.userEmail.toLowerCase() === state.user.email.toLowerCase() && r.status !== 'pending')
    .forEach(r => {
      items.push({
        id: 'refund-'+r.id,
        type: 'system',
        icon: r.status === 'approved' ? '💸' : '❌',
        title: r.status === 'approved' ? `Refund approved — ${r.itemTitle}` : `Refund request denied — ${r.itemTitle}`,
        body: r.status === 'approved'
          ? `$${r.amount.toLocaleString()} was added back to your balance.`
          : `NovaCore reviewed your refund request for ${r.itemTitle} and wasn't able to approve it this time. Contact support if you'd like to appeal.`,
        time: timeAgo(r.at)
      });
    });

  state.verificationRequests
    .filter(r => r.userEmail && r.userEmail.toLowerCase() === state.user.email.toLowerCase() && r.status !== 'pending')
    .forEach(r => {
      items.push({
        id: 'verify-'+r.id,
        type: 'system',
        icon: r.status === 'approved' ? '✓' : '❌',
        title: r.status === 'approved' ? 'Your verification was approved!' : 'Your verification request was denied',
        body: r.status === 'approved'
          ? 'The verified checkmark now shows next to your name across NovaCore.'
          : `A developer reviewed your application and wasn't able to approve it this time. You can apply again in 24 hours.`,
        time: timeAgo(r.at)
      });
    });

  state.shareNotices
    .filter(n => n.forEmail && n.forEmail.toLowerCase() === state.user.email.toLowerCase())
    .forEach(n => {
      items.push({
        id: 'share-'+n.id,
        type: 'system',
        icon: '🔁',
        title: `${n.sharerName} shared your post`,
        body: `Your post is getting around — ${n.sharerName} just shared it.`,
        time: timeAgo(n.at)
      });
    });

  BASE_COUPONS.forEach(c => items.push({ id:'coupon-'+c.code, type:'coupon', icon:c.icon, title:c.title, body:c.desc, code:c.code, time:'This week' }));

  // Hidden custom coupons are deliberately left out here — they only work if someone
  // enters the exact code in the Coupons tab, via getAllKnownCoupons().
  state.customCoupons.filter(c => !c.hidden).forEach(c => items.push({ id:'coupon-custom-'+c.code, type:'coupon', icon:c.icon || '🏷️', title:c.title, body:c.desc, code:c.code, time:'New' }));

  const holidayCoupon = getHolidayCoupon();
  if(holidayCoupon){
    items.push({ id:'coupon-holiday-'+holidayCoupon.code, type:'coupon', icon:holidayCoupon.icon, title:holidayCoupon.title, body:holidayCoupon.desc, code:holidayCoupon.code, time:'Limited time' });
  }

  state.announcements.slice().reverse().forEach(a => {
    items.push({ id:'ann-'+a.id, type:'announcement', icon:'📣', title:a.title, body:a.body, time:timeAgo(a.at) });
  });

  return items;
}

function getUnreadInboxCount(record){
  if(!record) return 0;
  const seen = record.inboxSeenIds || [];
  return getInboxItems().filter(it => {
    if(seen.includes(it.id)) return false;
    return it.type === 'coupon' ? state.notifPrefs.coupons : state.notifPrefs.news;
  }).length;
}

/* ============================================================
   ADMIN / USER DIRECTORY
============================================================ */
const ADMIN_EMAIL = 'novacoreoff0@gmail.com';
// NOTE: this is a front-end-only prototype with no server, so this "password" is just a
// UI gate stored in plain JS — anyone who opens dev tools can read it. It is NOT real
// account security. A real deployment would check credentials against a backend/auth
// provider instead of a string sitting in the client bundle.
const ADMIN_PASSWORD = 'novacore.novacore005';

/* ============================================================
   ACCOUNT VERIFICATION & BADGES
============================================================ */
function isAccountVerified(record){
  if(!record) return false;
  if(record.revokedVerification) return false; // a developer explicitly revoked it
  if(record.manuallyVerified) return true;      // a developer explicitly granted it
  if(record.email && record.email.toLowerCase() === ADMIN_EMAIL) return true; // developer is always verified
  return record.plan === 'business' && !!record.emailVerified;
}

function accountBadgesHTML(record){
  if(!record) return '';
  const isDev = record.email && record.email.toLowerCase() === ADMIN_EMAIL;
  let html = '';
  if(isDev) html += ' <span class="dev-badge">Developer</span>';
  if(isAccountVerified(record)) html += ' <span class="verified-badge" title="Verified">✓ Verified</span>';
  if(!isDev && record.plan === 'business' && isAccountVerified(record)) html += ' <span class="business-badge">💼 Business</span>';
  return html;
}
const FEE_RATES = { basic:0.08, pro:0.05, business:0.03 };

// Intentionally empty — no fake/seeded accounts. Every user that shows up in the Developer
// menu is a real account that actually signed in, created on the fly in enterApp().
state.users = [];

/* ============================================================
   PERSISTENCE — without this, everything (listings, bans, messages,
   coupons claimed) vanished on every page refresh. Saves to this
   browser's localStorage only; there's still no real server, so
   nothing syncs across different browsers or devices.
============================================================ */
const STORAGE_KEY = 'novacore_prototype_state_v1';

function saveToStorage(){
  try{
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      listings: LISTINGS,
      users: state.users,
      announcements: state.announcements,
      conversations: state.conversations,
      notifPrefs: state.notifPrefs,
      currentPlan: state.currentPlan,
      refundRequests: state.refundRequests,
      customCoupons: state.customCoupons,
      posts: state.posts,
      verificationRequests: state.verificationRequests,
      shareNotices: state.shareNotices,
      postReports: state.postReports
    }));
  }catch(e){ /* storage unavailable (private browsing, quota, etc.) — fail silently */ }
}

function loadFromStorage(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return;
    const data = JSON.parse(raw);
    if(Array.isArray(data.listings)){ LISTINGS.length = 0; data.listings.forEach(l => LISTINGS.push(l)); }
    if(Array.isArray(data.users) && data.users.length){ state.users = data.users; }
    if(Array.isArray(data.announcements)){ state.announcements = data.announcements; }
    if(data.conversations && typeof data.conversations === 'object'){ state.conversations = data.conversations; }
    if(data.notifPrefs){ Object.assign(state.notifPrefs, data.notifPrefs); }
    if(data.currentPlan){ state.currentPlan = data.currentPlan; }
    if(Array.isArray(data.refundRequests)){ state.refundRequests = data.refundRequests; }
    if(Array.isArray(data.customCoupons)){ state.customCoupons = data.customCoupons; }
    if(Array.isArray(data.posts)){ state.posts = data.posts; }
    if(Array.isArray(data.verificationRequests)){ state.verificationRequests = data.verificationRequests; }
    if(Array.isArray(data.shareNotices)){ state.shareNotices = data.shareNotices; }
    if(Array.isArray(data.postReports)){ state.postReports = data.postReports; }
  }catch(e){ /* corrupted or unavailable storage — just start fresh */ }
}

// Keeps you signed in across a page refresh — stores just the email (never a password
// or anything sensitive); everything else about the session gets rebuilt from the
// matching account record in state.users when the page reloads.
const SESSION_KEY = 'novacore_session_v1';

function saveSession(email){
  try{ localStorage.setItem(SESSION_KEY, JSON.stringify({ email })); }catch(e){ /* storage unavailable — session just won't survive a refresh */ }
}

function clearSession(){
  try{ localStorage.removeItem(SESSION_KEY); }catch(e){}
}

function restoreSession(){
  try{
    const raw = localStorage.getItem(SESSION_KEY);
    if(!raw) return;
    const { email } = JSON.parse(raw);
    if(!email) return;
    const record = state.users.find(u => u.email.toLowerCase() === email.toLowerCase());
    if(!record){ clearSession(); return; } // stale session pointing at an account that's gone
    state.user = {
      name: record.name, email: record.email,
      initials: (record.name || 'N').slice(0,1).toUpperCase(),
      provider: 'Email', isAdmin:false, isDeveloper:false, id: record.id,
      avatarImage: record.avatarImage || null
    };
    proceedPastVerification(); // handles banned/suspended screens too, same as a fresh sign-in
  }catch(e){ /* corrupted session data — just show the sign-in screen */ }
}

function genUniqueId(){
  let id;
  do{ id = Math.floor(100000 + Math.random()*900000); } while(state.users.some(u=>u.id===id));
  return id;
}
function findUser(id){ return state.users.find(u=>u.id===Number(id)); }

let pendingProvider = null;
let pendingOauthProvider = null; // set when the person accepted the Google/Apple consent screen
let currentItemId = null;
let pendingAdminEmail = null; // holds the email while the dev-password step is showing
let pendingVerificationCode = null; // freshly generated per sign-in attempt, never shared between users

function isWorkingEmailFormat(email){
  // NovaCore only offers Google and Apple sign-in, so the manual email field is held to the
  // same standard: a properly formatted Gmail or iCloud address. This is a format check only —
  // without a real mail server, this preview has no way to confirm the inbox actually exists.
  return /^[^\s@]+@(gmail\.com|icloud\.com)$/i.test(email.trim());
}

function generateSignInCode(){
  return String(Math.floor(100000 + Math.random()*900000));
}

// Attempts to send a real email with the code, via the backend's /api/send-email (see
// server/server.js). If there's no backend running, or no RESEND_API_KEY configured, this
// just fails quietly — the code shown on screen is always the reliable fallback, so nothing
// breaks either way. Fire-and-forget: the sign-in flow never waits on this.
function tryEmailCode(toEmail, code){
  fetch('/api/send-email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to: toEmail,
      subject: 'Your NovaCore verification code',
      text: `Your NovaCore verification code is: ${code}\n\nIf you didn't request this, you can ignore this email.`
    })
  }).catch(()=>{ /* no backend running, or not configured — the on-screen code still works */ });
}

/* ============================================================
   REAL OTP (server-checked) — requestOTP()/verifyOTP() talk to
   server/server.js, which generates the code with crypto.randomInt
   (not Math.random) and checks it server-side, so the browser never
   even sees the real code once email sending is actually configured.
   Both return null on any network failure (no backend running, e.g.
   the CodePen single-file version) so callers can fall back to the
   old client-only generateSignInCode()+tryEmailCode() behavior.
============================================================ */
async function requestOTP(email, subject){
  try{
    const res = await fetch('/api/request-otp', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, subject })
    });
    if(!res.ok) return null;
    return await res.json(); // { ok, emailed, devCode? }
  }catch(e){ return null; }
}

async function verifyOTP(email, code){
  try{
    const res = await fetch('/api/verify-otp', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, code })
    });
    const data = await res.json().catch(()=>({}));
    if(!res.ok) return { ok:false, error: data.error || 'Incorrect code.', networkOk:true };
    return { ok:true, networkOk:true };
  }catch(e){ return null; } // null = no backend reachable at all
}

// Attempts to send a real text message with the code, via the backend's /api/send-sms
// (see server/server.js, using Twilio). Same fallback logic as email — if there's no
// backend running or Twilio isn't configured, this fails quietly and the on-screen code
// stays the reliable path.
function tryTextCode(toPhone, code){
  fetch('/api/send-sms', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      to: toPhone,
      body: `Your NovaCore verification code is: ${code}`
    })
  }).catch(()=>{ /* no backend running, or Twilio not configured — the on-screen code still works */ });
}

/* ============================================================
   SHARED STATE SYNC — without a real backend, "who's online" and
   "what's been posted" only ever meant "what this one browser's
   localStorage happens to have." These talk to the server added in
   server/server.js so everyone converges on the same picture. Every
   call here fails quietly if there's no backend running (e.g. the
   CodePen single-file version) — localStorage stays the fallback,
   same pattern as tryEmailCode/tryTextCode above.
============================================================ */
let heartbeatTimer = null;
let stateSyncTimer = null;

function sendHeartbeat(){
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  if(!rec) return;
  fetch('/api/heartbeat', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rec)
  }).catch(()=>{ /* no backend running — this browser's own view still works locally */ });
}

// Pulls the shared directory + feed from the server and merges it in. Safe to call often;
// does nothing harmful if the backend isn't there.
async function fetchServerState(){
  try{
    const res = await fetch('/api/state');
    if(!res.ok) return;
    const data = await res.json();
    if(Array.isArray(data.users) && data.users.length){ state.users = data.users; }
    if(Array.isArray(data.posts)){ state.posts = data.posts; }
    if(Array.isArray(data.shareNotices)){ state.shareNotices = data.shareNotices; }
    if(Array.isArray(data.postReports)){ state.postReports = data.postReports; }
    saveToStorage();
    if(state.activeTab === 'posts') document.getElementById('mainArea').innerHTML = renderPostsPage();
    if(state.activeTab === 'admin') document.getElementById('mainArea').innerHTML = renderAdminPage();
    if(state.activeTab === 'inbox') document.getElementById('mainArea').innerHTML = renderInboxPage();
  }catch(e){ /* no backend running — carry on with whatever's in localStorage */ }
}

function startSharedStateSync(){
  sendHeartbeat();
  fetchServerState();
  clearInterval(heartbeatTimer); clearInterval(stateSyncTimer);
  heartbeatTimer = setInterval(sendHeartbeat, 12000);
  stateSyncTimer = setInterval(fetchServerState, 8000);
}

function stopSharedStateSync(){
  clearInterval(heartbeatTimer); clearInterval(stateSyncTimer);
  heartbeatTimer = null; stateSyncTimer = null;
}

// Fire-and-forget upsert of one user record (moderation actions, follows) so other
// browsers see the change on their next poll instead of only this one seeing it.
function syncUserRecord(rec){
  if(!rec) return;
  fetch('/api/users/upsert', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(rec)
  }).catch(()=>{});
}

// Fire-and-forget upsert of one post (new post, like, comment, share) so it shows up in
// everyone else's feed, not just the browser that made the change.
function syncPost(post){
  if(!post) return;
  fetch('/api/posts/upsert', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(post)
  }).catch(()=>{});
}

function syncShareNotice(notice){
  fetch('/api/share-notices', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(notice)
  }).catch(()=>{});
}

function syncReport(report){
  fetch('/api/reports/upsert', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(report)
  }).catch(()=>{});
}

function deletePostOnServer(id){
  fetch('/api/posts/delete', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id })
  }).catch(()=>{});
}

/* ============================================================
   AUTH FLOW
============================================================ */
function goStep(id){
  ['stepWelcome','stepDevPassword','stepSecurityQuestion','stepVerify','stepSuccess','stepBanned','stepSuspended','stepExited'].forEach(s=>document.getElementById(s).classList.add('hidden'));
  document.getElementById(id).classList.remove('hidden');
}

function openChooser(provider){
  pendingProvider = provider;
  const head = document.getElementById('chooserHead');
  const accWrap = document.getElementById('chooserAccounts');
  if(provider === 'google'){
    head.innerHTML = `<svg viewBox="0 0 24 24"><path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"/><path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/><path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/><path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/></svg>
      <h3>Connect your Google Account</h3><p>NovaCore uses Google Sign-In to confirm your email address</p>`;
    accWrap.innerHTML = oauthConsentBody('Google', 'a Gmail address');
  } else {
    head.innerHTML = `<svg viewBox="0 0 384 512" fill="#fff"><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-14.9 0-49.3-19.7-76.4-19.7C63.3 141 0 184.8 0 273.5c0 26.2 4.8 53.3 14.4 81.2 12.8 37 59 127.7 107.2 126.1 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-83.4 102.6-120.5-65.2-30.7-57.7-90-57.7-91.6zM256.8 88.6c26.9-32 24.5-61.2 23.7-71.6-23.8 1.4-51.3 16.4-67 34.9-17.3 19.8-27.5 44.4-25.4 70.8 25.2 2 48.1-10.9 68.7-34.1z"/></svg>
      <h3>Connect your Apple Account</h3><p>NovaCore uses Sign in with Apple to confirm your email address</p>`;
    accWrap.innerHTML = oauthConsentBody('Apple', 'an iCloud address');
  }
  document.getElementById('chooserOverlay').classList.remove('hidden');
}

// A real OAuth consent screen is the honest way to phrase this: no static site can actually
// hand back a real Google/Apple identity without a live OAuth app registered with each of
// them, so instead of faking a picked account, this asks the person outright whether they
// want to connect that account, then hands off to the same real email field either way.
function oauthConsentBody(providerLabel, addressHint){
  return `
  <p style="font-size:13px; color:var(--text-muted); line-height:1.6; margin:2px 0 18px;">
    This will connect NovaCore to your ${providerLabel} account so we can use its email address to sign you in.
    This preview can't complete a live ${providerLabel} OAuth handshake, so once you continue, enter ${addressHint} you actually use — that's what we'll sign you in with.
  </p>
  <button class="btn-primary" style="width:100%;" onclick="acceptOauthConsent()">Continue with ${providerLabel}</button>
  <button class="btn-ghost" style="width:100%; justify-content:center; margin-top:10px;" onclick="closeChooser()">Cancel</button>
  `;
}

function acceptOauthConsent(){
  pendingOauthProvider = pendingProvider; // 'google' or 'apple' — read by continueWithEmail()
  closeChooser();
  document.getElementById('emailInput').focus();
}

function closeChooser(){ document.getElementById('chooserOverlay').classList.add('hidden'); }

let signInOtpServerMode = false; // true once request-otp confirms a real server is handling this code

async function continueWithEmail(){
  const emailField = document.getElementById('emailInput');
  const errEl = document.getElementById('emailFormatError');
  const email = emailField.value.trim();

  if(!isWorkingEmailFormat(email)){
    errEl.classList.remove('hidden');
    shakeField('emailInput');
    return;
  }
  errEl.classList.add('hidden');

  const emailIsAdmin = email.trim().toLowerCase() === ADMIN_EMAIL;
  state.user.email = email;
  state.user.name = emailIsAdmin ? 'NovaCore Admin' : email.split('@')[0].replace(/[._]/g,' ').replace(/\b\w/g, c=>c.toUpperCase());
  state.user.initials = state.user.name.slice(0,1).toUpperCase();
  state.user.provider = pendingOauthProvider === 'google' ? 'Google' : pendingOauthProvider === 'apple' ? 'Apple' : 'Email';
  pendingOauthProvider = null;

  if(emailIsAdmin){
    // developer accounts go through a password gate instead of the emailed code
    pendingAdminEmail = email;
    document.getElementById('devPassSub').innerHTML = `Enter the developer password for <b>${email}</b>.`;
    document.getElementById('devPasswordInput').value = '';
    document.getElementById('devPassError').classList.add('hidden');
    goStep('stepDevPassword');
    document.getElementById('devPasswordInput').focus();
    return;
  }

  document.getElementById('verifySub').innerHTML = `We sent a 6-digit code to <b>${email}</b>`;
  document.getElementById('genCodeDisplay').textContent = '…';
  goStep('stepVerify');
  document.querySelectorAll('.code-row input')[0].focus();

  // Ask the real server for a code — it generates and checks it there, so the code never
  // has to live in this browser at all once email sending is actually configured.
  const result = await requestOTP(email);
  if(result){
    signInOtpServerMode = true;
    pendingVerificationCode = result.devCode || null;
    document.getElementById('genCodeDisplay').textContent = result.emailed
      ? '(check your email — the code is only server-side now)'
      : (result.devCode || '');
  } else {
    // no backend reachable at all (e.g. the CodePen single-file version) — fall back to
    // the old client-only code, same as every other feature that needs this server.
    signInOtpServerMode = false;
    pendingVerificationCode = generateSignInCode();
    tryEmailCode(email, pendingVerificationCode);
    document.getElementById('genCodeDisplay').textContent = pendingVerificationCode;
  }
}

const DEV_SECURITY_ANSWER = 'non';

function checkDevPassword(){
  const input = document.getElementById('devPasswordInput');
  const errEl = document.getElementById('devPassError');
  if(input.value !== ADMIN_PASSWORD){
    errEl.classList.remove('hidden');
    shakeField('devPasswordInput');
    return;
  }
  errEl.classList.add('hidden');
  document.getElementById('securityColorInput').value = '';
  document.getElementById('securityAnswerError').classList.add('hidden');
  goStep('stepSecurityQuestion');
  document.getElementById('securityColorInput').focus();
}

function checkSecurityAnswer(){
  const input = document.getElementById('securityColorInput');
  const errEl = document.getElementById('securityAnswerError');
  if(input.value.trim().toLowerCase() !== DEV_SECURITY_ANSWER.toLowerCase()){
    errEl.classList.remove('hidden');
    shakeField('securityColorInput');
    return;
  }
  errEl.classList.add('hidden');
  goStep('stepSuccess');
  setTimeout(proceedPastVerification, 900);
}

function shakeField(id){
  const el = document.getElementById(id);
  el.style.borderColor = 'var(--red)';
  setTimeout(()=> el.style.borderColor='', 900);
}

// code inputs auto-advance
document.addEventListener('input', (e)=>{
  if(e.target.matches('.code-row input')){
    const inputs = [...document.querySelectorAll('.code-row input')];
    const i = inputs.indexOf(e.target);
    if(e.target.value && i < inputs.length-1) inputs[i+1].focus();
  }
});

function shakeCodeInputs(){
  document.querySelectorAll('.code-row input').forEach(i=>{i.style.borderColor='var(--red)'; setTimeout(()=>i.style.borderColor='',800);});
}

async function verifyCode(){
  const code = [...document.querySelectorAll('.code-row input')].map(i=>i.value).join('');
  if(code.length < 6){ shakeCodeInputs(); return; }

  if(signInOtpServerMode){
    const result = await verifyOTP(state.user.email, code);
    if(result && result.networkOk){
      if(!result.ok){ shakeCodeInputs(); showToast(result.error); return; }
    } else if(!pendingVerificationCode || code !== pendingVerificationCode){
      // server became unreachable mid-flow — fall back to the on-screen dev code, if any
      shakeCodeInputs();
      return;
    }
  } else if(code !== pendingVerificationCode){
    shakeCodeInputs();
    return;
  }

  goStep('stepSuccess');
  setTimeout(proceedPastVerification, 1100);
}

function proceedPastVerification(){
  const record = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());

  if(record && record.status === 'banned'){
    showBanScreen(record);
    return;
  }

  if(record && record.status === 'suspended'){
    const totalMs = (record.suspendDays || 0) * 86400000;
    const elapsed = Date.now() - (record.suspendedAt || Date.now());
    if(record.suspendedAt && elapsed >= totalMs){
      // the suspension period has genuinely passed — really lift it, not just cosmetically
      record.status = 'active';
      record.suspendDays = null;
      record.suspendedAt = null;
      saveToStorage();
    } else {
      showSuspendScreen(record);
      return;
    }
  }

  enterApp();
}

function formatTimeRemaining(record){
  const totalMs = (record.suspendDays || 0) * 86400000;
  const elapsed = Date.now() - (record.suspendedAt || Date.now());
  const remainingMs = Math.max(0, totalMs - elapsed);
  const days = Math.floor(remainingMs / 86400000);
  const hrs = Math.floor((remainingMs % 86400000) / 3600000);
  if(days > 0) return `${days}d ${hrs}h`;
  if(hrs > 0) return `${hrs}h`;
  return 'less than an hour';
}

function showBanScreen(record){
  document.getElementById('bannedSub').textContent = `This NovaCore account (${record.email}) has been permanently banned for violating our Community Guidelines.`;
  goStep('stepBanned');
}

function showSuspendScreen(record){
  const remaining = formatTimeRemaining(record);
  document.getElementById('suspendedSub').textContent = `Your account (${record.email}) is suspended for ${record.suspendDays} day${record.suspendDays>1?'s':''} — about ${remaining} left. It's lifted automatically once that ends, no need to come back and check.`;
  goStep('stepSuspended');
}

function switchToNewAccount(){
  clearSession();
  pendingVerificationCode = null;
  document.getElementById('emailInput').value = '';
  document.querySelectorAll('.code-row input').forEach(i => i.value = '');
  state.user = { name:'', email:'', provider:'', initials:'N', isAdmin:false, isDeveloper:false, id:null, avatarImage:null };
  goStep('stepWelcome');
}

function exitNovaCore(){
  // Browsers block window.close() on tabs they didn't open themselves — this is normal,
  // not a bug — so either way we land on a clear "you've left" screen as a fallback.
  try{ window.close(); }catch(e){ /* expected in most browsers */ }
  setTimeout(()=> goStep('stepExited'), 50);
}

function forceExitToStatusScreen(record){
  document.getElementById('avatarDropdown').classList.add('hidden');
  document.getElementById('app').classList.add('hidden');
  document.getElementById('authScreen').classList.remove('hidden');
  document.getElementById('adminSearchWrap').classList.add('hidden');
  toggleAI(false);
  if(record.status === 'banned') showBanScreen(record);
  else showSuspendScreen(record);
}

function enterApp(){
  document.getElementById('authScreen').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  saveSession(state.user.email);

  const isAdmin = state.user.email.trim().toLowerCase() === ADMIN_EMAIL;
  state.user.isAdmin = isAdmin;
  state.user.isDeveloper = isAdmin;

  // find or create this person's directory record + unique ID
  let record = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  const isNewRecord = !record;
  if(!record){
    record = {
      id: genUniqueId(), name: state.user.name, email: state.user.email,
      role: isAdmin ? 'admin' : 'user', status:'active', warnings:0, suspendDays:null, joined:'Jul 2026'
    };
    state.users.push(record);
  }
  state.user.id = record.id;
  record.isOnline = true;
  if(isAdmin){ record.verified = true; record.emailVerified = true; }
  if(!record.followers) record.followers = [];
  if(!record.following) record.following = [];
  state.currentPlan = record.plan || 'basic';
  saveToStorage();

  // a returning account (within this browser session) keeps its custom name/photo
  if(record.displayName){
    state.user.name = record.displayName;
    state.user.initials = record.displayName.slice(0,1).toUpperCase();
  }
  state.user.recordDisplayName = !!record.displayName;
  state.user.avatarImage = record.avatarImage || null;

  // Balance/stats/transactions live on the account record itself now, so they survive a
  // refresh and carry over correctly if you sign out and back into a different account in
  // the same browser. A genuinely new (non-admin) account starts at zero, same as before —
  // a returning one just picks up wherever its record already was.
  if(!isAdmin){
    if(isNewRecord || !record.balance){
      record.balance = { available:0, pending:0 };
      record.stats = { totalSales:0, totalPurchases:0, totalEarned:0 };
      record.transactions = [];
      record.monthly = [ {m:'Feb',v:0},{m:'Mar',v:0},{m:'Apr',v:0},{m:'May',v:0},{m:'Jun',v:0},{m:'Jul',v:0} ];
    }
    state.balance = record.balance;
    state.stats = record.stats;
    state.transactions = record.transactions;
    state.monthly = record.monthly;

    if(record.pendingRefundCredits && record.pendingRefundCredits.length){
      record.pendingRefundCredits.forEach(c => {
        state.balance.available = +(state.balance.available + c.amount).toFixed(2);
        state.transactions.unshift({ id:'t'+Date.now()+Math.floor(Math.random()*1000), title:`Refund — ${c.itemTitle}`, sub:'approved by NovaCore', amt:c.amount, type:'pos', icon:'💸' });
      });
      record.pendingRefundCredits = [];
      saveToStorage();
    }
  }

  document.getElementById('avatarChip').innerHTML = state.user.avatarImage ? `<img src="${state.user.avatarImage}" alt="">` : state.user.initials;
  document.getElementById('ddName').innerHTML = state.user.name + accountBadgesHTML(record);
  document.getElementById('ddEmail').textContent = state.user.email;
  document.getElementById('ddId').textContent = 'ID #' + state.user.id;
  document.getElementById('adminSearchWrap').classList.toggle('hidden', !isAdmin);

  buildTabs();
  showPage('home');
  seedAIWelcome();
  startSharedStateSync();

  if(!record.agreedToGuidelines){
    document.getElementById('guidelinesCheck').checked = false;
    document.getElementById('guidelinesContinueBtn').disabled = true;
    document.getElementById('guidelinesOverlay').classList.remove('hidden');
  } else if(!record.device){
    document.getElementById('deviceChoiceOverlay').classList.remove('hidden');
  } else {
    state.user.device = record.device;
    applyDeviceView(record.device);
  }
}

function acceptGuidelines(){
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  if(rec) rec.agreedToGuidelines = true;
  document.getElementById('guidelinesOverlay').classList.add('hidden');
  saveToStorage();
  if(rec && !rec.device){
    document.getElementById('deviceChoiceOverlay').classList.remove('hidden');
  }
}

function applyDeviceView(device){
  document.body.classList.remove('force-mobile','force-desktop');
  document.body.classList.add(device === 'phone' ? 'force-mobile' : 'force-desktop');
}

function chooseDevice(device){
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  if(rec) rec.device = device;
  state.user.device = device;
  applyDeviceView(device);
  saveToStorage();
  document.getElementById('deviceChoiceOverlay').classList.add('hidden');
  showToast(`Viewing NovaCore as ${device === 'phone' ? 'a phone' : 'a computer'}`);
  if(state.activeTab === 'settings') showPage('settings');
}

function openSignOutConfirm(){
  document.getElementById('avatarDropdown').classList.add('hidden');
  document.getElementById('signOutConfirmOverlay').classList.remove('hidden');
}

function confirmSignOutYes(){
  document.getElementById('signOutConfirmOverlay').classList.add('hidden');
  signOut();
}

function signOut(){
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  if(rec) rec.isOnline = false;
  fetch('/api/signout', { method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({ email: state.user.email }) }).catch(()=>{});
  stopSharedStateSync();
  clearSession();
  saveToStorage();
  document.getElementById('avatarDropdown').classList.add('hidden');
  document.getElementById('app').classList.add('hidden');
  document.getElementById('authScreen').classList.remove('hidden');
  document.getElementById('adminSearchWrap').classList.add('hidden');
  document.getElementById('guidelinesOverlay').classList.add('hidden');
  document.getElementById('deviceChoiceOverlay').classList.add('hidden');
  document.body.classList.remove('force-mobile','force-desktop');
  goStep('stepWelcome');
  document.getElementById('emailInput').value='';
  document.querySelectorAll('.code-row input').forEach(i=>i.value='');
  toggleAI(false);
  aiHistory = [];
  pendingVerificationCode = null;
  state.user = { name:'', email:'', provider:'', initials:'N', isAdmin:false, isDeveloper:false, id:null };
}

/* ============================================================
   NAV / TABS
============================================================ */
function buildTabs(){
  const nav = document.getElementById('tabNav');
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  let tabs = CATS.map(c=>{
    let label = c.label;
    if(c.id === 'inbox' && rec){
      const unread = getUnreadInboxCount(rec);
      if(unread > 0) label += ` <span class="tab-badge">${unread}</span>`;
    }
    return `<button class="tab-btn" id="tab-${c.id}" onclick="showPage('${c.id}')">${label}</button>`;
  }).join('');
  if(state.user.isAdmin){
    tabs += `<button class="tab-btn admin-tab" id="tab-admin" onclick="showPage('admin')">🛠️ Developer menu</button>`;
  }
  nav.innerHTML = tabs;
}

function setActiveTab(id){
  document.querySelectorAll('.tab-btn').forEach(b=>b.classList.remove('active'));
  const btn = document.getElementById('tab-'+id);
  if(btn) btn.classList.add('active');
}

function showPage(id){
  state.activeTab = id;
  setActiveTab(id);
  const main = document.getElementById('mainArea');
  if(id === 'home') main.innerHTML = renderHomePage();
  else if(id === 'search') main.innerHTML = renderSearchPage();
  else if(id === 'inbox') main.innerHTML = renderInboxPage();
  else if(id === 'messages') main.innerHTML = renderMessagesPage();
  else if(id === 'posts') main.innerHTML = renderPostsPage();
  else if(['games','shoes','clothing','jewelry','electronics','furniture'].includes(id)) main.innerHTML = renderListingsPage(id, CATS.find(c=>c.id===id).label, `Browse ${CATS.find(c=>c.id===id).label.toLowerCase()} listed by other NovaCore sellers.`);
  else if(id === 'sales') main.innerHTML = renderSalesPage();
  else if(id === 'coupons') main.innerHTML = renderCouponsPage();
  else if(id === 'payments') main.innerHTML = renderPaymentsPage();
  else if(id === 'settings') main.innerHTML = renderSettingsPage();
  else if(id === 'admin') main.innerHTML = renderAdminPage();
  document.getElementById('avatarDropdown').classList.add('hidden');
  window.scrollTo({top:0, behavior:'smooth'});
}

/* ---------- home page (hero + category rail + featured listings) ---------- */
function renderHomePage(){
  const first = state.user.name ? state.user.name.split(' ')[0] : '';
  const totalListings = LISTINGS.length;
  const totalSellers = new Set(LISTINGS.map(i=>i.seller)).size;
  const featured = LISTINGS.slice(0, 8);
  const browseCats = ['games','shoes','clothing','jewelry','electronics','furniture'];
  const heroStatListings = totalListings > 0
    ? `<div class="hero-stat"><b>${totalListings}</b><span>Active listings</span></div><div class="hero-stat"><b>${totalSellers}</b><span>Verified sellers</span></div>`
    : `<div class="hero-stat"><b>${browseCats.length}</b><span>Categories open now</span></div>`;

  const orbitIcons = ['games','jewelry','electronics'];

  return `
  <div class="page">
    <div class="home-hero">
      <div class="hero-inner">
        <div class="hero-copy">
          <div class="hero-eyebrow">Verified marketplace</div>
          <h1>${first ? `Welcome back, ${first}.` : 'Welcome to'} <span class="accent-word">Buy and sell,<br>backed by NovaCore.</span></h1>
          <p class="hero-sub">Real people, verified listings, and fair fees — browse games, shoes, clothing, jewelry, electronics, and furniture, or list something in under a minute.</p>
          <div class="hero-actions">
            <button class="btn-primary" style="width:auto; padding:12px 24px;" onclick="openListModal()">+ List an item</button>
            <button class="btn-ghost" onclick="toggleAI(true)">Ask Nova AI for help</button>
          </div>
          <div class="hero-stats">
            ${heroStatListings}
            <div class="hero-stat"><b>8%</b><span>Fee on the free plan</span></div>
          </div>
        </div>
        <div class="hero-visual">
          <svg viewBox="0 0 220 220">
            <defs>
              <radialGradient id="heroGlow" cx="50%" cy="50%" r="55%">
                <stop offset="0%" stop-color="#d8ceff"/>
                <stop offset="45%" stop-color="#7c5cff"/>
                <stop offset="100%" stop-color="#3ddceb"/>
              </radialGradient>
            </defs>
            <circle class="ring" cx="110" cy="110" r="95" fill="none" stroke="#3ddceb" stroke-width="1.4" stroke-dasharray="2 10" opacity="0.55"/>
            <circle class="ring2" cx="110" cy="110" r="72" fill="none" stroke="#9d85ff" stroke-width="1.4" stroke-dasharray="1 8" opacity="0.5"/>
            <circle cx="110" cy="110" r="40" fill="url(#heroGlow)"/>
          </svg>
          <div class="orbit-icon-wrap orbit-a">${catIcon(orbitIcons[0], 34)}</div>
          <div class="orbit-icon-wrap orbit-b">${catIcon(orbitIcons[1], 30)}</div>
          <div class="orbit-icon-wrap orbit-c">${catIcon(orbitIcons[2], 32)}</div>
        </div>
      </div>
    </div>

    <div class="trust-strip">
      <div class="trust-item">
        <div class="trust-ic">🛡️</div>
        <div><b>Verified & safe</b><span>Guidelines every seller agrees to, plus real moderation tools</span></div>
      </div>
      <div class="trust-item">
        <div class="trust-ic">💳</div>
        <div><b>Fair, simple fees</b><span>As low as 3% on Business — no hidden charges</span></div>
      </div>
      <div class="trust-item">
        <div class="trust-ic">✨</div>
        <div><b>Nova AI on demand</b><span>Pricing help, fair offers, and listing tips anytime</span></div>
      </div>
    </div>

    <div class="home-search">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/></svg>
      <input type="text" id="homeSearchInput" placeholder="Search listings by name or model…" onkeydown="if(event.key==='Enter')performSearch(this.value)">
      <button class="btn-primary" style="width:auto; padding:10px 20px;" onclick="performSearch(document.getElementById('homeSearchInput').value)">Search</button>
    </div>

    <div class="section-head">
      <h3>Browse categories</h3>
      <span class="section-sub">Every category is open — jump in or be the first to list</span>
    </div>
    <div class="cat-card-grid">
      ${browseCats.map(c => {
        const count = LISTINGS.filter(i=>i.cat===c).length;
        return `
        <button class="cat-card" onclick="showPage('${c}')">
          ${catIcon(c, 42)}
          <b>${CATS.find(x=>x.id===c).label}</b>
          <span>${count} listing${count===1?'':'s'}</span>
        </button>`;
      }).join('')}
    </div>

    <div class="section-head">
      <h3>Fresh finds</h3>
      <span class="section-sub">Newest listings across every category</span>
    </div>
    ${featured.length ? `<div class="grid">${featured.map(renderCard).join('')}</div>` : renderEmptyListings('listings')}
  </div>`;
}

let currentSearchQuery = '';

function performSearch(q){
  q = (q || '').trim();
  if(!q) return;
  currentSearchQuery = q;
  showPage('search');
}

function renderSearchPage(){
  const q = currentSearchQuery.toLowerCase();
  const results = applySorting(applyPriceFilter(LISTINGS.filter(i =>
    i.title.toLowerCase().includes(q) || i.model.toLowerCase().includes(q) || i.cat.toLowerCase().includes(q)
  )));
  return `
  <div class="page">
    <div class="page-head">
      <div><h2>Search results</h2><p>${results.length} match${results.length===1?'':'es'} for "${currentSearchQuery}"</p></div>
      <button class="btn-ghost" onclick="showPage('home')">← Back to Home</button>
    </div>
    ${renderPriceFilterBar()}
    ${results.length ? `<div class="grid">${results.map(renderCard).join('')}</div>` : `
    <div class="empty-listings">
      <div class="empty-listings-ic"><svg viewBox="0 0 48 48" fill="none" stroke="var(--violet-soft)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="21" cy="21" r="13"/><path d="M30 30l9 9"/></svg></div>
      <h4>No matches for "${currentSearchQuery}"</h4>
      <p>Try a different keyword, or browse by category from the nav above.</p>
    </div>`}
  </div>`;
}

function renderListingsPage(cat, title, sub){
  const items = applySorting(applyPriceFilter(cat==='home' ? LISTINGS : LISTINGS.filter(i=>i.cat===cat)));
  return `
  <div class="page">
    <div class="page-head">
      <div><h2>${title}</h2><p>${sub}</p></div>
      <button class="btn-ghost accent" onclick="openListModal()">+ List an item</button>
    </div>
    ${renderPriceFilterBar()}
    ${items.length ? `<div class="grid">${items.map(renderCard).join('')}</div>` : renderEmptyListings(title)}
  </div>`;
}

function renderEmptyListings(catLabel){
  return `
  <div class="empty-listings">
    <div class="empty-listings-ic">
      <svg viewBox="0 0 48 48" fill="none" stroke="var(--violet-soft)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="14" width="32" height="24" rx="4"/><path d="M8 22h32M16 14v-3a2 2 0 012-2h12a2 2 0 012 2v3"/></svg>
    </div>
    <h4>No ${catLabel.toLowerCase()} listed yet</h4>
    <p>Be the first NovaCore seller in this category — it only takes a minute.</p>
    <button class="btn-primary" style="width:auto; padding:11px 22px;" onclick="openListModal()">+ List an item</button>
  </div>`;
}

/* ---------- Inbox page ---------- */
function renderInboxPage(){
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  const items = getInboxItems();
  if(rec) rec.inboxSeenIds = items.map(i => i.id);
  buildTabs(); // clears the unread badge now that these have been seen

  return `
  <div class="page">
    <div class="page-head"><div><h2>📥 Inbox</h2><p>Coupons, announcements, and updates from the NovaCore team.</p></div></div>
    <div class="inbox-list">
      ${items.map(it => renderInboxItem(it, rec)).join('')}
    </div>
  </div>`;
}

function renderInboxItem(it, rec){
  if(it.type === 'coupon'){
    const claimed = rec && rec.claimedCoupons && rec.claimedCoupons.includes(it.code);
    return `
    <div class="inbox-item coupon">
      <div class="inbox-ic">${it.icon}</div>
      <div class="inbox-body">
        <b>${it.title}</b>
        <span>${it.body}</span>
        <span class="inbox-time">${it.time} · code ${it.code}</span>
      </div>
      ${claimed ? `<span class="connected-tag">✓ Claimed</span>` : `<button class="btn-primary" style="width:auto; padding:9px 16px;" onclick="claimCoupon('${it.code}')">Claim</button>`}
    </div>`;
  }
  return `
  <div class="inbox-item">
    <div class="inbox-ic">${it.icon}</div>
    <div class="inbox-body">
      <b>${it.title}</b>
      <span>${it.body}</span>
      <span class="inbox-time">${it.time}</span>
    </div>
  </div>`;
}

function claimCoupon(code){
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  if(!rec) return;
  rec.claimedCoupons = rec.claimedCoupons || [];
  if(!rec.claimedCoupons.includes(code)) rec.claimedCoupons.push(code);
  saveToStorage();
  syncUserRecord(rec);
  showPage(state.activeTab === 'coupons' ? 'coupons' : 'inbox');
  showToast(`Coupon ${code} claimed`);
}

/* ---------- Coupons tab: redeem a code directly, without it ever showing in the Inbox ---------- */
function renderCouponsPage(){
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  const claimedCodes = (rec && rec.claimedCoupons) ? [...rec.claimedCoupons].reverse() : [];
  const allCoupons = getAllKnownCoupons();
  const claimedDetails = claimedCodes.map(code => allCoupons.find(c => c.code === code) || { code, icon:'🏷️', title:code, desc:'' });
  return `
  <div class="page">
    <div class="page-head"><div><h2>🎟️ Coupons</h2><p>Have a code? Enter it below to redeem it — some coupons never appear anywhere else, so this is the only way to use them.</p></div></div>
    <div class="compose-post-box">
      <div style="display:flex; gap:10px; align-items:flex-end;">
        <div class="field" style="flex:1; margin-bottom:0;"><label>Coupon code</label><input id="couponCodeInput" placeholder="e.g. WELCOME10" onkeydown="if(event.key==='Enter')redeemCouponCode()"></div>
        <button class="btn-primary" style="width:auto; padding:11px 22px;" onclick="redeemCouponCode()">Redeem</button>
      </div>
    </div>
    <h3 style="margin:24px 0 12px;">Your redeemed coupons</h3>
    <div class="inbox-list">
      ${claimedDetails.length ? claimedDetails.map(c => `
        <div class="inbox-item">
          <div class="inbox-ic">${c.icon || '🏷️'}</div>
          <div class="inbox-body">
            <b>${c.title}</b>
            <span>${c.desc || ''}</span>
            <span class="inbox-time">code ${c.code}</span>
          </div>
        </div>`).join('') : `<div class="empty-note">You haven't redeemed any coupons yet.</div>`}
    </div>
  </div>`;
}

function redeemCouponCode(){
  const input = document.getElementById('couponCodeInput');
  const code = input.value.trim().toUpperCase();
  if(!code){ shakeField('couponCodeInput'); return; }
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  if(!rec) return;
  if(rec.claimedCoupons && rec.claimedCoupons.includes(code)){ showToast("You've already redeemed that code."); return; }
  const match = getAllKnownCoupons().find(c => c.code.toUpperCase() === code);
  if(!match){ showToast("That code isn't valid."); shakeField('couponCodeInput'); return; }
  claimCoupon(match.code);
  input.value = '';
}

function toggleNotifPref(key, el){
  state.notifPrefs[key] = !state.notifPrefs[key];
  el.classList.toggle('on');
  saveToStorage();
  buildTabs();
}

/* ---------- Messages page (per-item conversations with sellers) ---------- */
let openConversationId = null;

function convoId(itemId, seller){ return itemId + '::' + seller; }
function nowTimeLabel(){ return new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }); }

function openConversation(itemId){
  const item = LISTINGS.find(i => i.id === itemId);
  if(!item) return;
  const id = convoId(itemId, item.seller);
  if(!state.conversations[id]){
    state.conversations[id] = {
      itemId, itemTitle:item.title, sellerName:item.seller,
      messages:[{ from:'them', text:`Hi! Thanks for your interest in the ${item.title}. Let me know if you have any questions.`, time: nowTimeLabel() }]
    };
    saveToStorage();
  }
  closeItemModal();
  state.activeTab = 'messages';
  setActiveTab('messages');
  viewConversation(id);
  window.scrollTo({top:0, behavior:'smooth'});
}

function viewConversation(id){
  openConversationId = id;
  renderConvoInPlace(id);
}

function backToConvoList(){
  openConversationId = null;
  showPage('messages');
}

function renderConvoInPlace(id){
  document.getElementById('mainArea').innerHTML = renderConversationThread(id);
  const box = document.getElementById('convoMessages');
  if(box) box.scrollTop = box.scrollHeight;
  const input = document.getElementById('convoInputBox');
  if(input) input.focus();
}

function renderMessagesPage(){
  const convos = Object.entries(state.conversations);
  if(!convos.length){
    return `
    <div class="page">
      <div class="page-head">
        <div><h2>💬 Messages</h2><p>Chat with sellers, buyers, or anyone else on NovaCore.</p></div>
        <button class="btn-ghost accent" onclick="openNewChatModal()">+ New chat</button>
      </div>
      <div class="empty-listings">
        <div class="empty-listings-ic"><svg viewBox="0 0 48 48" fill="none" stroke="var(--violet-soft)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 12h32v20H16l-8 8z"/></svg></div>
        <h4>No conversations yet</h4>
        <p>Message a seller from any item's page, or start a new chat with anyone.</p>
      </div>
    </div>`;
  }
  return `
  <div class="page">
    <div class="page-head">
      <div><h2>💬 Messages</h2><p>Chat with sellers, buyers, or anyone else on NovaCore.</p></div>
      <button class="btn-ghost accent" onclick="openNewChatModal()">+ New chat</button>
    </div>
    <div class="convo-list">
      ${convos.map(([id,c])=>{
        const last = c.messages[c.messages.length-1];
        const preview = last.text.length > 46 ? last.text.slice(0,46)+'…' : last.text;
        return `
        <div class="convo-row" onclick="viewConversation('${id}')">
          <div class="admin-avatar">${c.sellerName.slice(0,1).toUpperCase()}</div>
          <div class="convo-info"><b>${c.sellerName}</b><span>${c.itemTitle}</span></div>
          <span class="convo-last">${preview}</span>
        </div>`;
      }).join('')}
    </div>
  </div>`;
}

/* ---------- Posts (community feed) ---------- */
function renderPostsPage(){
  fetchServerState();
  registerPostViews();
  return `
  <div class="page">
    <div class="page-head"><div><h2>📝 Posts</h2><p>Share something with the NovaCore community — text, a photo, or a video.</p></div></div>
    <div class="compose-post-box">
      <textarea id="newPostText" rows="3" placeholder="What's on your mind?"></textarea>
      <div class="post-media-picker">
        <input type="file" accept="image/*,video/*" id="newPostMediaInput" class="hidden-file-input" onchange="previewPostMedia(event)">
        <button type="button" class="photo-picker-btn" id="postMediaPickerLabel" onclick="requestMediaPermission()">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.5"/><path d="M21 16l-5-5-4 4-3-3-5 5"/></svg>
          Add a photo or video (optional)
        </button>
        <div class="photo-preview hidden" id="postMediaPreview">
          <button type="button" class="photo-remove" onclick="clearPostMedia()">&times;</button>
          <button type="button" class="photo-edit-btn" onclick="openPostEditorModal('compose')">✏️ Edit</button>
          <div id="postMediaPreviewInner"></div>
        </div>
      </div>
      <button class="btn-primary" style="width:auto; padding:10px 24px;" onclick="submitPost()">Post</button>
    </div>
    <div class="posts-feed">
      ${state.posts.length ? state.posts.map(renderPostCard).join('') : `<div class="empty-note">No posts yet — be the first to share something.</div>`}
    </div>
  </div>`;
}

// Counts a "view" the first time a viewer's feed load renders a given post — like an
// impression count. Doesn't count the author's own views of their own post.
function registerPostViews(){
  let changed = false;
  const me = state.user.email.toLowerCase();
  state.posts.forEach(p => {
    if(!p.viewedBy) p.viewedBy = [];
    if(p.authorEmail && p.authorEmail.toLowerCase() === me) return;
    if(p.viewedBy.includes(me)) return;
    p.viewedBy.push(me);
    p.views = (p.views || 0) + 1;
    changed = true;
    syncPost(p);
  });
  if(changed) saveToStorage();
}

let mediaPermissionGranted = false;

function requestMediaPermission(){
  if(mediaPermissionGranted){
    document.getElementById('newPostMediaInput').click();
    return;
  }
  document.getElementById('mediaPermissionOverlay').classList.remove('hidden');
}

function allowMediaPermission(){
  mediaPermissionGranted = true;
  document.getElementById('mediaPermissionOverlay').classList.add('hidden');
  document.getElementById('newPostMediaInput').click();
}

function denyMediaPermission(){
  document.getElementById('mediaPermissionOverlay').classList.add('hidden');
}

let pendingPostMedia = null; // { type: 'image'|'video', data: dataURL }
let pendingPostFilter = 'none';
let pendingPostOverlayText = '';
let pendingPostOverlayX = 50; // percent, left/right
let pendingPostOverlayY = 85; // percent, top/bottom — starts bottom-center, like a caption
const MAX_IMAGE_BYTES = 4 * 1024 * 1024; // ~4MB
const MAX_VIDEO_BYTES = 3 * 1024 * 1024; // ~3MB — kept small since this all lives in browser storage, not a real media server

function previewPostMedia(e){
  const file = e.target.files && e.target.files[0];
  if(!file) return;
  const isVideo = file.type.startsWith('video/');
  const limit = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if(file.size > limit){
    showToast(`That ${isVideo ? 'video' : 'photo'} is too big for this preview — try something under ${Math.round(limit/1024/1024)}MB. There's no real media server here, so everything has to fit in the browser's own storage.`);
    e.target.value = '';
    return;
  }
  const reader = new FileReader();
  reader.onload = function(ev){
    pendingPostMedia = { type: isVideo ? 'video' : 'image', data: ev.target.result };
    pendingPostFilter = 'none';
    pendingPostOverlayText = '';
    pendingPostOverlayX = 50; pendingPostOverlayY = 85;
    renderPendingMediaPreview();
    document.getElementById('postMediaPreview').classList.remove('hidden');
    document.getElementById('postMediaPickerLabel').classList.add('hidden');
  };
  reader.readAsDataURL(file);
}

function renderPendingMediaPreview(){
  const inner = document.getElementById('postMediaPreviewInner');
  if(!inner || !pendingPostMedia) return;
  const mediaTag = pendingPostMedia.type === 'video'
    ? `<video src="${pendingPostMedia.data}" controls style="filter:${filterCSS(pendingPostFilter)};"></video>`
    : `<img src="${pendingPostMedia.data}" alt="" style="filter:${filterCSS(pendingPostFilter)};">`;
  inner.innerHTML = pendingPostOverlayText
    ? `<div class="media-overlay-wrap">${mediaTag}<div class="media-overlay-text" style="left:${pendingPostOverlayX}%; top:${pendingPostOverlayY}%;">${pendingPostOverlayText}</div></div>`
    : mediaTag;
}

function clearPostMedia(){
  pendingPostMedia = null;
  pendingPostFilter = 'none';
  pendingPostOverlayText = '';
  pendingPostOverlayX = 50; pendingPostOverlayY = 85;
  const input = document.getElementById('newPostMediaInput');
  if(input) input.value = '';
  document.getElementById('postMediaPreview').classList.add('hidden');
  document.getElementById('postMediaPickerLabel').classList.remove('hidden');
}

function filterCSS(name){
  switch(name){
    case 'mono': return 'grayscale(1) contrast(1.05)';
    case 'warm': return 'sepia(0.35) saturate(1.3) brightness(1.05)';
    case 'cool': return 'saturate(1.15) hue-rotate(-15deg) brightness(1.03)';
    case 'vivid': return 'saturate(1.6) contrast(1.15)';
    default: return 'none';
  }
}

// Overlay text position: newer posts store free x/y percentages (from dragging in the
// editor); older posts only have a top/center/bottom preset, so fall back to that.
function overlayXYFor(obj){
  if(typeof obj.overlayX === 'number' && typeof obj.overlayY === 'number') return { x: obj.overlayX, y: obj.overlayY };
  const presets = { top:{x:50,y:15}, center:{x:50,y:50}, bottom:{x:50,y:85} };
  return presets[obj.overlayPosition] || { x:50, y:85 };
}

function renderPostCard(p){
  const authorRecord = state.users.find(u => u.email.toLowerCase() === p.authorEmail.toLowerCase());
  const isOwnPost = p.authorEmail && p.authorEmail.toLowerCase() === state.user.email.toLowerCase();
  const isFollowing = authorRecord && authorRecord.followers && authorRecord.followers.some(e => e.toLowerCase() === state.user.email.toLowerCase());
  const likedBy = p.likedBy || [];
  const isLiked = likedBy.some(e => e.toLowerCase() === state.user.email.toLowerCase());
  const mediaTag = p.media
    ? (p.media.type === 'video'
        ? `<video src="${p.media.data}" controls playsinline style="filter:${filterCSS(p.filter)};"></video>`
        : `<img src="${p.media.data}" alt="" style="filter:${filterCSS(p.filter)};">`)
    : '';
  let mediaHTML = '';
  if(p.media){
    let overlayDiv = '';
    if(p.overlayText){
      const { x, y } = overlayXYFor(p);
      overlayDiv = `<div class="media-overlay-text" style="left:${x}%; top:${y}%;">${p.overlayText}</div>`;
    }
    mediaHTML = `<div class="post-media"><div class="media-overlay-wrap">${mediaTag}${overlayDiv}</div></div>`;
  }
  const comments = p.comments || [];
  const commentsHTML = comments.length ? `
    <div class="post-comments">
      ${comments.map(c => `<div class="post-comment-row"><b>${c.authorName}</b><span>${c.text}</span></div>`).join('')}
    </div>` : '';
  return `
  <div class="post-card">
    <div class="post-head">
      <div class="admin-avatar" style="cursor:pointer;" onclick="openProfileModal('${p.authorEmail}')">${p.authorName.slice(0,1).toUpperCase()}</div>
      <div class="post-author-info">
        <b style="cursor:pointer;" onclick="openProfileModal('${p.authorEmail}')">${p.authorName}${accountBadgesHTML(authorRecord)}</b>
        <span>${timeAgo(p.at)} · 👁 ${p.views || 0} views</span>
      </div>
      ${!isOwnPost ? `<button class="btn-ghost follow-btn-mini ${isFollowing?'is-following':''}" onclick="toggleFollow('${p.authorEmail}')">${isFollowing ? 'Following' : '+ Follow'}</button>` : ''}
      <button class="post-menu-btn" onclick="openPostMenu(${p.id})" title="More">⋯</button>
    </div>
    ${p.text ? `<p class="post-text">${p.text}</p>` : ''}
    ${mediaHTML}
    <div class="post-actions">
      <button class="post-like-btn ${isLiked?'liked':''}" onclick="togglePostLike(${p.id})">❤ ${likedBy.length}</button>
      <button class="post-comment-btn" onclick="toggleCommentBox(${p.id})">💬 ${comments.length}</button>
      <button class="post-share-btn" onclick="openShareMenu(${p.id})">🔁 ${p.shares || 0}</button>
    </div>
    <div class="post-comment-compose hidden" id="postCommentBox-${p.id}">
      <input id="postCommentInput-${p.id}" placeholder="Add a comment…" onkeydown="if(event.key==='Enter')submitComment(${p.id})">
      <button class="btn-ghost" onclick="submitComment(${p.id})">Send</button>
    </div>
    ${commentsHTML}
  </div>`;
}

function submitPost(){
  const input = document.getElementById('newPostText');
  const text = input.value.trim();
  if(!text && !pendingPostMedia){ shakeField('newPostText'); return; }
  const post = {
    id:Date.now(), authorEmail:state.user.email, authorName:state.user.name,
    text, media: pendingPostMedia, at:Date.now(), likedBy:[],
    views:0, viewedBy:[], comments:[], shares:0,
    filter: pendingPostMedia ? pendingPostFilter : 'none',
    overlayText: pendingPostMedia ? pendingPostOverlayText : '',
    overlayX: pendingPostOverlayX, overlayY: pendingPostOverlayY
  };
  state.posts.unshift(post);
  pendingPostMedia = null;
  pendingPostFilter = 'none';
  pendingPostOverlayText = '';
  pendingPostOverlayX = 50; pendingPostOverlayY = 85;
  saveToStorage();
  syncPost(post);
  showPage('posts');
  showToast('Posted!');
}

function togglePostLike(id){
  const p = state.posts.find(x => x.id === id);
  if(!p) return;
  if(!p.likedBy) p.likedBy = [];
  const already = p.likedBy.some(e => e.toLowerCase() === state.user.email.toLowerCase());
  if(already) p.likedBy = p.likedBy.filter(e => e.toLowerCase() !== state.user.email.toLowerCase());
  else p.likedBy.push(state.user.email);
  saveToStorage();
  syncPost(p);
  showPage('posts');
}

function toggleCommentBox(id){
  const box = document.getElementById('postCommentBox-'+id);
  if(box) box.classList.toggle('hidden');
}

function submitComment(id){
  const input = document.getElementById('postCommentInput-'+id);
  const text = input && input.value.trim();
  if(!text) return;
  const p = state.posts.find(x => x.id === id);
  if(!p) return;
  if(!p.comments) p.comments = [];
  p.comments.push({ authorEmail: state.user.email, authorName: state.user.name, text, at: Date.now() });
  saveToStorage();
  syncPost(p);
  showPage('posts');
}

/* ---------- post menu: edit/delete for your own posts, report for anyone else's ---------- */
function openPostMenu(id){
  const p = state.posts.find(x => x.id === id);
  if(!p) return;
  const isOwnPost = p.authorEmail && p.authorEmail.toLowerCase() === state.user.email.toLowerCase();
  const card = document.getElementById('postMenuCard');
  card.innerHTML = `
    <button class="close-x" onclick="document.getElementById('postMenuOverlay').classList.add('hidden')">&times;</button>
    <h3 style="margin-bottom:14px;">Post options</h3>
    ${isOwnPost ? `
      <button class="btn-ghost" style="width:100%; justify-content:center; margin-bottom:10px;" onclick="document.getElementById('postMenuOverlay').classList.add('hidden'); openEditPostModal(${p.id});">✏️ Edit post</button>
      <button class="btn-ghost ban-btn" style="width:100%; justify-content:center;" onclick="deletePost(${p.id})">🗑 Delete post</button>
    ` : `
      <button class="btn-ghost ban-btn" style="width:100%; justify-content:center;" onclick="document.getElementById('postMenuOverlay').classList.add('hidden'); openReportPostModal(${p.id});">🚩 Report post</button>
    `}
  `;
  document.getElementById('postMenuOverlay').classList.remove('hidden');
}

function deletePost(id){
  const p = state.posts.find(x => x.id === id);
  if(!p) return;
  if(!confirm('Delete this post? This can\'t be undone.')) return;
  state.posts = state.posts.filter(x => x.id !== id);
  saveToStorage();
  deletePostOnServer(id);
  document.getElementById('postMenuOverlay').classList.add('hidden');
  showPage('posts');
  showToast('Post deleted');
}

/* ---------- post editor: caption text overlay + filter presets, CapCut-style ---------- */
function openPostEditorModal(mode, postId){
  let media, filter, overlayText, x, y;
  if(mode === 'edit'){
    const p = state.posts.find(z => z.id === postId);
    if(!p || !p.media) return;
    media = p.media; filter = p.filter || 'none'; overlayText = p.overlayText || '';
    ({ x, y } = overlayXYFor(p));
  } else {
    if(!pendingPostMedia) return;
    media = pendingPostMedia; filter = pendingPostFilter; overlayText = pendingPostOverlayText;
    x = pendingPostOverlayX; y = pendingPostOverlayY;
  }
  renderPostEditorBody(mode, postId, media, filter, overlayText, x, y);
  document.getElementById('postEditorOverlay').classList.remove('hidden');
}

function renderPostEditorBody(mode, postId, media, filter, overlayText, x, y){
  const card = document.getElementById('postEditorCard');
  const mediaTag = media.type === 'video'
    ? `<video src="${media.data}" controls style="filter:${filterCSS(filter)};"></video>`
    : `<img src="${media.data}" alt="" style="filter:${filterCSS(filter)};">`;
  const filters = [['none','None'],['mono','B&W'],['warm','Warm'],['cool','Cool'],['vivid','Vivid']];
  card.innerHTML = `
    <button class="close-x" onclick="document.getElementById('postEditorOverlay').classList.add('hidden')">&times;</button>
    <h3 style="margin-bottom:6px;">Edit ${media.type === 'video' ? 'video' : 'photo'}</h3>
    <p class="field-hint" style="margin-bottom:12px;">Drag the text right on the preview to place it.</p>
    <div class="editor-preview-wrap">
      <div class="media-overlay-wrap">${mediaTag}${overlayText ? `<div class="media-overlay-text draggable" style="left:${x}%; top:${y}%;" onpointerdown="beginDragOverlay(event,'${mode}',${postId})">${overlayText}</div>` : ''}</div>
    </div>
    <div class="field"><label>Text on the ${media.type}</label><input id="editorOverlayText" value="${overlayText.replace(/"/g,'&quot;')}" placeholder="Add a caption over it…" oninput="updateEditorPreview('${mode}',${postId})"></div>
    <div class="editor-filter-row">
      ${filters.map(([key,label]) => `<button class="editor-filter-btn ${filter===key?'active':''}" data-filter="${key}" onclick="setEditorFilter('${mode}',${postId},'${key}')">${label}</button>`).join('')}
    </div>
    <button class="btn-primary" style="margin-top:16px;" onclick="saveEditorChanges('${mode}',${postId})">Done</button>
  `;
}

function setEditorFilter(mode, postId, key){
  if(mode === 'edit'){
    const p = state.posts.find(z => z.id === postId); if(!p) return;
    p.filter = key;
    const { x, y } = overlayXYFor(p);
    renderPostEditorBody(mode, postId, p.media, p.filter, p.overlayText||'', x, y);
  } else {
    pendingPostFilter = key;
    renderPostEditorBody(mode, postId, pendingPostMedia, pendingPostFilter, pendingPostOverlayText, pendingPostOverlayX, pendingPostOverlayY);
  }
}

// Dragging the overlay text: pointer events cover mouse + touch uniformly. Position is
// tracked live in dragState and only committed to the post/pending vars on release.
let dragState = null;

function beginDragOverlay(e, mode, postId){
  e.preventDefault();
  const el = e.currentTarget;
  const wrap = el.parentElement;
  dragState = { mode, postId, el, wrapRect: wrap.getBoundingClientRect(), x:null, y:null };
  el.setPointerCapture(e.pointerId);
  el.classList.add('dragging');
  el.onpointermove = dragOverlayMove;
  el.onpointerup = endDragOverlay;
  el.onpointercancel = endDragOverlay;
}

function dragOverlayMove(e){
  if(!dragState) return;
  const { wrapRect, el } = dragState;
  let x = ((e.clientX - wrapRect.left) / wrapRect.width) * 100;
  let y = ((e.clientY - wrapRect.top) / wrapRect.height) * 100;
  x = Math.max(4, Math.min(96, x));
  y = Math.max(6, Math.min(94, y));
  el.style.left = x + '%';
  el.style.top = y + '%';
  dragState.x = x; dragState.y = y;
}

function endDragOverlay(e){
  if(!dragState) return;
  const { mode, postId, el, x, y } = dragState;
  el.classList.remove('dragging');
  el.onpointermove = null; el.onpointerup = null; el.onpointercancel = null;
  if(typeof x === 'number' && typeof y === 'number'){
    if(mode === 'edit'){
      const p = state.posts.find(z => z.id === postId);
      if(p){ p.overlayX = x; p.overlayY = y; saveToStorage(); syncPost(p); }
    } else {
      pendingPostOverlayX = x; pendingPostOverlayY = y;
    }
  }
  dragState = null;
}

function updateEditorPreview(mode, postId){
  const text = document.getElementById('editorOverlayText').value;
  const wrap = document.querySelector('.editor-preview-wrap .media-overlay-wrap');
  if(!wrap) return;
  let overlayDiv = wrap.querySelector('.media-overlay-text');
  if(mode === 'edit'){
    const p = state.posts.find(z => z.id === postId); if(!p) return;
    p.overlayText = text;
    const { x, y } = overlayXYFor(p);
    if(text && !overlayDiv){
      overlayDiv = document.createElement('div');
      overlayDiv.className = 'media-overlay-text draggable';
      overlayDiv.style.left = x + '%'; overlayDiv.style.top = y + '%';
      overlayDiv.onpointerdown = (e) => beginDragOverlay(e, mode, postId);
      wrap.appendChild(overlayDiv);
    }
  } else {
    pendingPostOverlayText = text;
    if(text && !overlayDiv){
      overlayDiv = document.createElement('div');
      overlayDiv.className = 'media-overlay-text draggable';
      overlayDiv.style.left = pendingPostOverlayX + '%'; overlayDiv.style.top = pendingPostOverlayY + '%';
      overlayDiv.onpointerdown = (e) => beginDragOverlay(e, mode, postId);
      wrap.appendChild(overlayDiv);
    }
  }
  if(text && overlayDiv){
    overlayDiv.textContent = text;
  } else if(!text && overlayDiv){
    overlayDiv.remove();
  }
}

function saveEditorChanges(mode, postId){
  if(mode === 'edit'){
    const p = state.posts.find(z => z.id === postId); if(!p) return;
    p.overlayText = document.getElementById('editorOverlayText').value.trim();
    saveToStorage();
    syncPost(p);
  } else {
    pendingPostOverlayText = document.getElementById('editorOverlayText').value.trim();
    renderPendingMediaPreview();
  }
  document.getElementById('postEditorOverlay').classList.add('hidden');
  if(mode === 'edit') showPage('posts');
}

/* ---------- edit an already-published post's caption ---------- */
function openEditPostModal(id){
  const p = state.posts.find(x => x.id === id);
  if(!p) return;
  const card = document.getElementById('postEditorCard');
  card.innerHTML = `
    <button class="close-x" onclick="document.getElementById('postEditorOverlay').classList.add('hidden')">&times;</button>
    <h3 style="margin-bottom:14px;">Edit post</h3>
    <div class="field"><label>Caption</label><textarea id="editPostText" rows="3" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text); outline:none; font-size:13.5px; resize:vertical;">${p.text || ''}</textarea></div>
    ${p.media ? `<button class="btn-ghost" style="width:100%; justify-content:center; margin-bottom:10px;" onclick="openPostEditorModal('edit', ${p.id})">✏️ Edit ${p.media.type === 'video' ? 'video' : 'photo'} (text overlay &amp; filter)</button>` : ''}
    <button class="btn-primary" onclick="saveEditedCaption(${p.id})">Save changes</button>
  `;
  document.getElementById('postEditorOverlay').classList.remove('hidden');
}

function saveEditedCaption(id){
  const p = state.posts.find(x => x.id === id);
  if(!p) return;
  p.text = document.getElementById('editPostText').value.trim();
  saveToStorage();
  syncPost(p);
  document.getElementById('postEditorOverlay').classList.add('hidden');
  showPage('posts');
  showToast('Post updated');
}

/* ---------- report a post ---------- */
function openReportPostModal(id){
  const card = document.getElementById('reportPostCard');
  card.innerHTML = `
    <button class="close-x" onclick="document.getElementById('reportPostOverlay').classList.add('hidden')">&times;</button>
    <h3 style="margin-bottom:14px;">Report this post</h3>
    <div class="field"><label>What's wrong with it?</label><textarea id="reportReasonText" rows="3" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text); outline:none; font-size:13.5px; resize:vertical;" placeholder="Tell us what's going on…"></textarea></div>
    <button class="btn-primary" onclick="submitPostReport(${id})">Submit report</button>
  `;
  document.getElementById('reportPostOverlay').classList.remove('hidden');
}

function submitPostReport(id){
  const reason = document.getElementById('reportReasonText').value.trim();
  if(!reason){ shakeField('reportReasonText'); return; }
  const p = state.posts.find(x => x.id === id);
  if(!p) return;
  const report = {
    id: Date.now(), postId: id, postAuthorEmail: p.authorEmail, postAuthorName: p.authorName,
    postTextPreview: (p.text || '(media post, no caption)').slice(0,120),
    reporterEmail: state.user.email, reporterName: state.user.name,
    reason, status: 'pending', at: Date.now()
  };
  state.postReports.push(report);
  saveToStorage();
  syncReport(report);
  document.getElementById('reportPostOverlay').classList.add('hidden');
  showToast('Report sent — a developer will take a look');
}

/* ---------- share: a quick share, or send the post to someone as a message ---------- */
function openShareMenu(id){
  const card = document.getElementById('shareMenuCard');
  card.innerHTML = `
    <button class="close-x" onclick="document.getElementById('shareMenuOverlay').classList.add('hidden')">&times;</button>
    <h3 style="margin-bottom:14px;">Share this post</h3>
    <button class="btn-primary" style="margin-bottom:10px;" onclick="sharePost(${id})">🔁 Quick share</button>
    <button class="btn-ghost" style="width:100%; justify-content:center;" onclick="openSharePersonForm(${id})">✉️ Send to someone</button>
  `;
  document.getElementById('shareMenuOverlay').classList.remove('hidden');
}

// Sharing doesn't send a chat message — it just increments the post's share count and
// drops a one-line notice in the original author's Inbox letting them know it happened.
function sharePost(id){
  const p = state.posts.find(x => x.id === id);
  if(!p) return;
  p.shares = (p.shares || 0) + 1;
  saveToStorage();
  syncPost(p);
  if(p.authorEmail && p.authorEmail.toLowerCase() !== state.user.email.toLowerCase()){
    const notice = { id: Date.now(), forEmail: p.authorEmail, sharerName: state.user.name, postId: p.id, at: Date.now() };
    state.shareNotices.push(notice);
    saveToStorage();
    syncShareNotice(notice);
  }
  document.getElementById('shareMenuOverlay').classList.add('hidden');
  showPage('posts');
  showToast('Post shared!');
}

function openSharePersonForm(id){
  const card = document.getElementById('shareMenuCard');
  card.innerHTML = `
    <button class="close-x" onclick="document.getElementById('shareMenuOverlay').classList.add('hidden')">&times;</button>
    <h3 style="margin-bottom:14px;">Send this post to someone</h3>
    <div class="field"><label>Who do you want to send it to?</label><input id="sharePersonName" placeholder="e.g. Jordan"></div>
    <button class="btn-primary" onclick="sharePostToPerson(${id})">Send</button>
  `;
}

function sharePostToPerson(postId){
  const name = document.getElementById('sharePersonName').value.trim();
  if(!name){ shakeField('sharePersonName'); return; }
  const p = state.posts.find(x => x.id === postId);
  if(!p) return;
  const preview = p.text ? `"${p.text.slice(0,80)}${p.text.length>80?'…':''}"` : '(a post with a photo/video)';
  const msg = `Check out this post from ${p.authorName}: ${preview}`;
  const convoId = 'general::' + name;
  if(!state.conversations[convoId]){
    state.conversations[convoId] = { itemId:null, itemTitle:'General chat', sellerName:name, messages:[] };
  }
  state.conversations[convoId].messages.push({ from:'me', text:msg, time: nowTimeLabel() });
  saveToStorage();
  p.shares = (p.shares || 0) + 1;
  saveToStorage();
  syncPost(p);
  document.getElementById('shareMenuOverlay').classList.add('hidden');
  state.activeTab = 'messages';
  setActiveTab('messages');
  viewConversation(convoId);
  showToast(`Sent to ${name}`);
}


function toggleFollow(targetEmail){
  if(targetEmail.toLowerCase() === state.user.email.toLowerCase()){ showToast("That's you!"); return; }
  const target = state.users.find(u => u.email.toLowerCase() === targetEmail.toLowerCase());
  const me = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  if(!target || !me) return;
  if(!target.followers) target.followers = [];
  if(!me.following) me.following = [];
  const already = target.followers.some(e => e.toLowerCase() === state.user.email.toLowerCase());
  if(already){
    target.followers = target.followers.filter(e => e.toLowerCase() !== state.user.email.toLowerCase());
    me.following = me.following.filter(e => e.toLowerCase() !== targetEmail.toLowerCase());
  } else {
    target.followers.push(state.user.email);
    me.following.push(targetEmail);
    showToast(`Following ${target.name}`);
  }
  saveToStorage();
  syncUserRecord(target);
  syncUserRecord(me);
  // re-render whichever view is open so the button/count updates in place
  if(document.getElementById('profileModalOverlay') && !document.getElementById('profileModalOverlay').classList.contains('hidden')){
    renderProfileModalBody();
  } else {
    showPage(state.activeTab || 'posts');
  }
}

let profileModalEmail = null;
let profileModalTab = 'posts';

function openProfileModal(email){
  profileModalEmail = email;
  profileModalTab = 'posts';
  renderProfileModalBody();
  document.getElementById('profileModalOverlay').classList.remove('hidden');
}

function switchProfileTab(tab){
  profileModalTab = tab;
  renderProfileModalBody();
}

function renderPersonRow(u, opts){
  opts = opts || {};
  const isOwn = u.email.toLowerCase() === state.user.email.toLowerCase();
  const isFollowing = u.followers && u.followers.some(e => e.toLowerCase() === state.user.email.toLowerCase());
  return `
  <div class="person-row">
    <div class="admin-avatar" style="cursor:pointer;" onclick="openProfileModal('${u.email}')">${u.name.slice(0,1).toUpperCase()}</div>
    <div class="person-row-info" style="cursor:pointer;" onclick="openProfileModal('${u.email}')">
      <b>${u.name}${accountBadgesHTML(u)}</b>
      <span>${(u.followers||[]).length} followers</span>
    </div>
    ${!isOwn ? `<button class="btn-ghost follow-btn-mini ${isFollowing?'is-following':''}" onclick="toggleFollow('${u.email}')">${isFollowing ? 'Following' : '+ Follow'}</button>` : ''}
  </div>`;
}

function renderProfileModalBody(){
  const email = profileModalEmail;
  const rec = state.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  const isOwn = email.toLowerCase() === state.user.email.toLowerCase();
  const displayName = rec ? rec.name : email;
  const stats = getCreatorStats(email);
  const followers = rec && rec.followers ? rec.followers : [];
  const following = rec && rec.following ? rec.following : [];
  const isFollowing = followers.some(e => e.toLowerCase() === state.user.email.toLowerCase());
  const theirPosts = state.posts.filter(p => p.authorEmail && p.authorEmail.toLowerCase() === email.toLowerCase());
  const followerUsers = followers.map(e => state.users.find(u => u.email.toLowerCase() === e.toLowerCase())).filter(Boolean);
  const followingUsers = following.map(e => state.users.find(u => u.email.toLowerCase() === e.toLowerCase())).filter(Boolean);

  let tabContent;
  if(profileModalTab === 'followers'){
    tabContent = followerUsers.length ? `<div class="person-list">${followerUsers.map(u => renderPersonRow(u)).join('')}</div>` : `<div class="empty-note">No followers yet.</div>`;
  } else if(profileModalTab === 'following'){
    tabContent = followingUsers.length ? `<div class="person-list">${followingUsers.map(u => renderPersonRow(u)).join('')}</div>` : `<div class="empty-note">Not following anyone yet.</div>`;
  } else {
    tabContent = `<div class="profile-posts-list">${theirPosts.length ? theirPosts.map(renderPostCard).join('') : `<div class="empty-note">No posts yet.</div>`}</div>`;
  }

  const card = document.getElementById('profileModalCard');
  card.innerHTML = `
    <button class="close-x" onclick="document.getElementById('profileModalOverlay').classList.add('hidden')">&times;</button>
    <div class="profile-header">
      <div class="admin-avatar profile-avatar">${displayName.slice(0,1).toUpperCase()}</div>
      <div>
        <h3 style="margin:0;">${displayName}${accountBadgesHTML(rec)}</h3>
        ${!isOwn ? `<button class="btn-primary follow-btn-mini ${isFollowing?'is-following':''}" style="margin-top:8px; width:auto; padding:8px 18px;" onclick="toggleFollow('${email}')">${isFollowing ? 'Following' : '+ Follow'}</button>` : `<p class="field-hint" style="margin-top:6px;">This is you</p>`}
      </div>
    </div>
    <div class="creator-stats-grid profile-stats-grid">
      <div><b>${theirPosts.length}</b><span>Posts</span></div>
      <div><b>${stats.likes}</b><span>Likes</span></div>
      <div><b>${stats.views}</b><span>Views</span></div>
      <div><b>${stats.shares}</b><span>Shares</span></div>
    </div>
    <div class="profile-tabs">
      <button class="profile-tab-btn ${profileModalTab==='posts'?'active':''}" onclick="switchProfileTab('posts')">Posts</button>
      <button class="profile-tab-btn ${profileModalTab==='followers'?'active':''}" onclick="switchProfileTab('followers')">Followers · ${followers.length}</button>
      <button class="profile-tab-btn ${profileModalTab==='following'?'active':''}" onclick="switchProfileTab('following')">Following · ${following.length}</button>
    </div>
    ${tabContent}
  `;
}

function openNewChatModal(){
  document.getElementById('newChatCard').innerHTML = `
    <button class="close-x" onclick="document.getElementById('newChatOverlay').classList.add('hidden')">&times;</button>
    <h3>Start a new chat</h3>
    <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:16px;">Message anyone on NovaCore — doesn't need to be about a specific item.</p>
    <div class="field"><label>Who do you want to message?</label><input id="newChatName" placeholder="e.g. Jordan"></div>
    <div class="field"><label>Message</label><textarea id="newChatMsg" rows="3" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text); outline:none; font-size:13.5px; resize:vertical;" placeholder="Say hi…"></textarea></div>
    <button class="btn-primary" onclick="startNewChat()">Send</button>
  `;
  document.getElementById('newChatOverlay').classList.remove('hidden');
}

function startNewChat(){
  const name = document.getElementById('newChatName').value.trim();
  const msg = document.getElementById('newChatMsg').value.trim();
  if(!name){ shakeField('newChatName'); return; }
  if(!msg){ shakeField('newChatMsg'); return; }
  const id = 'general::' + name;
  if(!state.conversations[id]){
    state.conversations[id] = { itemId:null, itemTitle:'General chat', sellerName:name, messages:[] };
  }
  state.conversations[id].messages.push({ from:'me', text:msg, time: nowTimeLabel() });
  saveToStorage();
  document.getElementById('newChatOverlay').classList.add('hidden');
  state.activeTab = 'messages';
  setActiveTab('messages');
  viewConversation(id);
  setTimeout(()=>{
    const reply = CANNED_SELLER_REPLIES[Math.floor(Math.random()*CANNED_SELLER_REPLIES.length)];
    state.conversations[id].messages.push({ from:'them', text:reply, time: nowTimeLabel() });
    saveToStorage();
    if(openConversationId === id) renderConvoInPlace(id);
  }, 1100);
}

function renderConversationThread(id){
  const c = state.conversations[id];
  return `
  <div class="page">
    <button class="btn-ghost" style="margin-bottom:14px;" onclick="backToConvoList()">◀ All conversations</button>
    <div class="panel convo-thread-panel">
      <div class="convo-thread-head">
        <div class="admin-avatar">${c.sellerName.slice(0,1).toUpperCase()}</div>
        <div><b>${c.sellerName}</b><span>${c.itemTitle}</span></div>
        <button class="btn-ghost convo-done-btn" onclick="endConversation('${id}')">✓ Done chatting</button>
      </div>
      <div class="convo-thread-messages" id="convoMessages">
        ${c.messages.map(m=>`
          <div class="msg-row ${m.from==='me'?'user':'assistant'}">
            <div class="msg-col">
              <div class="msg ${m.from==='me'?'user':'assistant'}">${m.text}</div>
              <div class="msg-time">${m.time}</div>
            </div>
          </div>`).join('')}
      </div>
      <div class="ai-input convo-input-row">
        <input type="text" id="convoInputBox" placeholder="Message ${c.sellerName}…" onkeydown="if(event.key==='Enter')sendThreadMessage('${id}')">
        <button class="send-btn" onclick="sendThreadMessage('${id}')">
          <svg viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="2"><path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"/></svg>
        </button>
      </div>
    </div>
  </div>`;
}

function endConversation(id){
  const c = state.conversations[id];
  if(!c) return;
  c.messages.push({ from:'them', text:'Thanks for chatting with me! Let me know if anything else comes up.', time: nowTimeLabel() });
  saveToStorage();
  renderConvoInPlace(id);
  showToast('💬 Thanks for chatting with me!');
}

const CANNED_SELLER_REPLIES = [
  "Thanks for reaching out — happy to answer anything about it.",
  "Sure, that works for me!",
  "Yep, it's still available.",
  "I can do that — just let me know what works best for you.",
  "Good question — it's exactly as described in the listing.",
];

function sendThreadMessage(id){
  const input = document.getElementById('convoInputBox');
  const text = input.value.trim();
  if(!text) return;
  input.value = '';
  const c = state.conversations[id];
  c.messages.push({ from:'me', text, time: nowTimeLabel() });
  saveToStorage();
  renderConvoInPlace(id);
  setTimeout(()=>{
    const reply = CANNED_SELLER_REPLIES[Math.floor(Math.random()*CANNED_SELLER_REPLIES.length)];
    c.messages.push({ from:'them', text:reply, time: nowTimeLabel() });
    saveToStorage();
    if(openConversationId === id) renderConvoInPlace(id);
  }, 1100);
}

function renderCard(item){
  const isOwn = item.seller === (state.user.name || 'You');
  return `
  <div class="card" onclick="openItemModal(${item.id})">
    <div class="card-media" style="background:${item.image ? '#0d1120' : CAT_GRADIENT[item.cat]}">
      <span class="cat-tag">${item.cat}</span>${item.image ? `<img src="${item.image}" alt="${item.title}">` : CAT_ICON[item.cat]}
      ${item.sellerPlan === 'business' ? `<span class="featured-tag">⭐ Featured</span>` : ''}
    </div>
    <div class="card-body">
      <h4>${item.title}</h4>
      <div class="model">Model ${item.model} · ${item.seller}${isOwn ? ' <span class="you-tag">(you)</span>' : ''}</div>
      <div class="card-foot"><span class="price">$${item.price.toLocaleString()}</span><span class="cond-pill">${item.cond}</span></div>
      <div class="card-actions">
        ${isOwn
          ? `<button class="buy-btn" style="flex:1;" onclick="event.stopPropagation(); quickBuy(${item.id})">Mark as sold</button>
             ${state.currentPlan==='business' ? `<button class="offer-btn" onclick="event.stopPropagation(); openEditListingModal(${item.id})">✏️ Edit</button>` : ''}`
          : `<button class="buy-btn" onclick="event.stopPropagation(); quickBuy(${item.id})">Buy now</button>
             <button class="offer-btn" onclick="event.stopPropagation(); openItemModal(${item.id}, true)">Make offer</button>`}
      </div>
    </div>
  </div>`;
}

/* ---------- item modal ---------- */
function openItemModal(id, focusOffer){
  currentItemId = id;
  const item = LISTINGS.find(i=>i.id===id);
  const isOwn = item.seller === (state.user.name || 'You');
  document.getElementById('itemModalCard').innerHTML = `
    <button class="close-x" onclick="closeItemModal()">&times;</button>
    <h3>${item.title}</h3>
    <div class="modal-media" style="background:${item.image ? '#0d1120' : CAT_GRADIENT[item.cat]}">${item.image ? `<img src="${item.image}" alt="${item.title}">` : CAT_ICON[item.cat]}</div>
    <div class="detail-row"><span>Model / SKU</span><span>${item.model}</span></div>
    <div class="detail-row"><span>Category</span><span style="text-transform:capitalize;">${item.cat}</span></div>
    <div class="detail-row"><span>Condition</span><span>${item.cond}</span></div>
    <div class="detail-row"><span>Seller</span><span>${item.seller}${isOwn ? ' (you)' : ''}</span></div>
    <div class="detail-row"><span>Asking price</span><span style="color:var(--green);">$${item.price.toLocaleString()}</span></div>
    <p style="font-size:13px; color:var(--text-muted); margin:14px 0; line-height:1.6;">${item.desc}</p>
    ${isOwn ? `
      <p class="field-hint" style="margin-bottom:14px;">This is your own listing, so there's no one to offer or message — buying it yourself simulates completing the sale.</p>
      <button class="btn-primary" onclick="confirmBuy(${item.id})">Mark as sold (simulates a completed sale)</button>
      ${state.currentPlan==='business' ? `<button class="btn-ghost" style="width:100%; justify-content:center; margin-top:10px;" onclick="closeItemModal(); openEditListingModal(${item.id});">✏️ Edit listing</button>` : ''}
    ` : `
      <div class="seg-toggle">
        <button id="segBuy" class="active" onclick="setModalMode('buy')">Buy now</button>
        <button id="segOffer" onclick="setModalMode('offer')">Make an offer</button>
      </div>
      <div id="modeBuy">
        <button class="btn-primary" onclick="confirmBuy(${item.id})">Confirm purchase — $${item.price.toLocaleString()}</button>
      </div>
      <div id="modeOffer" class="hidden">
        <div class="field"><label>Your offer amount ($)</label><input type="number" id="offerAmount" placeholder="e.g. ${Math.round(item.price*0.85)}"></div>
        <div class="field"><label>Message to seller (mention the item & model)</label><textarea id="offerMsg" rows="3" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text); outline:none; font-size:13.5px; resize:vertical;" placeholder="Hi, I'm interested in the ${item.title} (model ${item.model}). Would you accept...">Hi, I'm interested in the ${item.title} (model ${item.model}). Would you accept</textarea></div>
        <button class="btn-primary" onclick="submitOffer(${item.id})">Send offer to ${item.seller}</button>
      </div>
      <button class="btn-ghost" style="width:100%; justify-content:center; margin-top:10px;" onclick="openConversation(${item.id})">💬 Message ${item.seller}</button>
    `}
  `;
  document.getElementById('itemModalOverlay').classList.remove('hidden');
  if(focusOffer && !isOwn) setModalMode('offer');
}

function setModalMode(mode){
  document.getElementById('segBuy').classList.toggle('active', mode==='buy');
  document.getElementById('segOffer').classList.toggle('active', mode==='offer');
  document.getElementById('modeBuy').classList.toggle('hidden', mode!=='buy');
  document.getElementById('modeOffer').classList.toggle('hidden', mode!=='offer');
}

function closeItemModal(){ document.getElementById('itemModalOverlay').classList.add('hidden'); }
function quickBuy(id){ openItemModal(id); confirmBuy(id); }

// Buying or selling now actually moves the needle on your balance/earnings/purchases.
function confirmBuy(id){
  const idx = LISTINGS.findIndex(i=>i.id===id);
  if(idx === -1) return; // already sold/removed — nothing to do
  const item = LISTINGS[idx];
  const youAreSeller = item.seller === (state.user.name || 'You');
  if(youAreSeller){
    const feeRate = FEE_RATES[state.currentPlan] ?? FEE_RATES.basic;
    const earned = +(item.price * (1 - feeRate)).toFixed(2);
    state.stats.totalSales += 1;
    state.stats.totalEarned = +(state.stats.totalEarned + earned).toFixed(2);
    state.balance.available = +(state.balance.available + earned).toFixed(2);
    state.monthly[state.monthly.length - 1].v = +(state.monthly[state.monthly.length - 1].v + earned).toFixed(2);
    state.transactions.unshift({ id:'t'+Date.now()+Math.floor(Math.random()*1000), title:`Sold — ${item.title}`, sub:`to a NovaCore buyer · just now`, amt:earned, type:'pos', icon:CAT_EMOJI[item.cat] || '🛍️' });
    closeItemModal();
    showToast(`Sold ${item.title} for $${earned.toLocaleString()} after fees`);
  } else {
    state.stats.totalPurchases += 1;
    state.balance.available = +(state.balance.available - item.price).toFixed(2);
    state.transactions.unshift({ id:'t'+Date.now()+Math.floor(Math.random()*1000), title:`Bought — ${item.title}`, sub:`from ${item.seller} · just now`, amt:-item.price, type:'neg', icon:CAT_EMOJI[item.cat] || '🛍️', itemTitle:item.title });
    closeItemModal();
    showToast(`Purchase confirmed — ${item.title} for $${item.price.toLocaleString()}`);
  }
  LISTINGS.splice(idx, 1); // sold — remove so it can't be bought again
  saveToStorage();
  showPage(state.activeTab); // refresh whatever page was actually open, not just Sales/Payments
}

function submitOffer(id){
  const item = LISTINGS.find(i=>i.id===id);
  const amt = document.getElementById('offerAmount').value;
  if(!amt || Number(amt) <= 0){ shakeField('offerAmount'); return; }
  state.offers.push({ itemId:id, amount:Number(amt), msg:document.getElementById('offerMsg').value });
  closeItemModal();
  showToast(`Offer of $${Number(amt).toLocaleString()} sent to ${item.seller}`);
}

let pendingListingImage = null;

function openListModal(){
  pendingListingImage = null;
  document.getElementById('listModalCard').innerHTML = `
    <button class="close-x" onclick="document.getElementById('listModalOverlay').classList.add('hidden')">&times;</button>
    <h3>List a new item</h3>
    <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:14px;">Tell buyers exactly what it is — the item name, model/SKU, and condition help you sell faster.</p>
    <div class="field">
      <label>Photo</label>
      <div class="photo-picker">
        <input type="file" accept="image/*" id="newImageInput" onchange="previewNewImage(event)">
        <label for="newImageInput" class="photo-picker-btn" id="photoPickerLabel">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.5"/><path d="M21 16l-5-5-4 4-3-3-5 5"/></svg>
          Choose a photo from your device
        </label>
        <div class="photo-preview hidden" id="newImagePreview">
          <img id="newImagePreviewImg" alt="Listing preview">
          <button type="button" class="photo-remove" onclick="clearNewImage()">&times;</button>
        </div>
      </div>
    </div>
    <div class="field"><label>Item title</label><input id="newTitle" placeholder="e.g. Sony PS5 console"></div>
    <div class="field"><label>Model / SKU</label><input id="newModel" placeholder="e.g. CFI-2000A"></div>
    <div class="field"><label>Category</label>
      <select id="newCat" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text);">
        <option value="games">Games</option><option value="shoes">Shoes</option><option value="clothing">Clothing</option>
        <option value="jewelry">Jewelry</option><option value="electronics">Electronics</option><option value="furniture">Furniture</option>
      </select>
    </div>
    <div class="field"><label>Price ($)</label><input id="newPrice" type="number" placeholder="e.g. 250"></div>
    <div class="field"><label>Condition</label>
      <select id="newCond" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text);">
        <option>New</option><option>Like New</option><option>Good</option><option>Fair</option>
      </select>
    </div>
    <button class="btn-primary" onclick="submitListing()">Publish listing</button>
  `;
  document.getElementById('listModalOverlay').classList.remove('hidden');
}

function previewNewImage(e){
  const file = e.target.files && e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = function(ev){
    pendingListingImage = ev.target.result;
    document.getElementById('newImagePreviewImg').src = pendingListingImage;
    document.getElementById('newImagePreview').classList.remove('hidden');
    document.getElementById('photoPickerLabel').classList.add('hidden');
  };
  reader.readAsDataURL(file);
}

function clearNewImage(){
  pendingListingImage = null;
  const input = document.getElementById('newImageInput');
  if(input) input.value = '';
  document.getElementById('newImagePreview').classList.add('hidden');
  document.getElementById('photoPickerLabel').classList.remove('hidden');
}

function submitListing(){
  const title = document.getElementById('newTitle').value.trim();
  const price = Number(document.getElementById('newPrice').value);
  if(!title || !price){ showToast('Add a title and price to publish.'); return; }
  const cat = document.getElementById('newCat').value;
  LISTINGS.unshift({
    id: Date.now(), cat, title,
    model: document.getElementById('newModel').value || 'N/A',
    price, cond: document.getElementById('newCond').value,
    seller: state.user.name || 'You', desc: 'Listed by you just now.',
    image: pendingListingImage || null,
    sellerPlan: state.currentPlan
  });
  pendingListingImage = null;
  saveToStorage();
  document.getElementById('listModalOverlay').classList.add('hidden');
  showToast('Listing published to NovaCore');
  showPage(cat);
}

/* ---------- edit an existing listing (Business plan tool) ---------- */
function openEditListingModal(id){
  const item = LISTINGS.find(i => i.id === id);
  if(!item) return;
  const escAttr = s => (s || '').replace(/"/g,'&quot;');
  document.getElementById('listModalCard').innerHTML = `
    <button class="close-x" onclick="document.getElementById('listModalOverlay').classList.add('hidden')">&times;</button>
    <h3>Edit listing <span class="business-badge">Business tool</span></h3>
    <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:14px;">The photo stays the same as when you first listed it — remove and relist if you need a new one.</p>
    <div class="field"><label>Item title</label><input id="editTitle" value="${escAttr(item.title)}"></div>
    <div class="field"><label>Model / SKU</label><input id="editModel" value="${escAttr(item.model)}"></div>
    <div class="field"><label>Category</label>
      <select id="editCat" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text);">
        ${['games','shoes','clothing','jewelry','electronics','furniture'].map(c => `<option value="${c}" ${item.cat===c?'selected':''}>${CATS.find(x=>x.id===c).label}</option>`).join('')}
      </select>
    </div>
    <div class="field"><label>Price ($)</label><input id="editPrice" type="number" value="${item.price}"></div>
    <div class="field"><label>Condition</label>
      <select id="editCond" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text);">
        ${['New','Like New','Good','Fair'].map(c => `<option ${item.cond===c?'selected':''}>${c}</option>`).join('')}
      </select>
    </div>
    <div class="field"><label>Description</label><textarea id="editDesc" rows="3" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text); outline:none; font-size:13.5px; resize:vertical;">${item.desc || ''}</textarea></div>
    <button class="btn-primary" onclick="submitEditListing(${item.id})">Save changes</button>
  `;
  document.getElementById('listModalOverlay').classList.remove('hidden');
}

function submitEditListing(id){
  const item = LISTINGS.find(i => i.id === id);
  if(!item) return;
  const title = document.getElementById('editTitle').value.trim();
  const price = Number(document.getElementById('editPrice').value);
  if(!title || !price){ showToast('Add a title and price.'); return; }
  item.title = title;
  item.model = document.getElementById('editModel').value.trim() || 'N/A';
  item.cat = document.getElementById('editCat').value;
  item.price = price;
  item.cond = document.getElementById('editCond').value;
  item.desc = document.getElementById('editDesc').value.trim();
  saveToStorage();
  document.getElementById('listModalOverlay').classList.add('hidden');
  showToast('Listing updated');
  showPage(state.activeTab);
}

/* ============================================================
   SALES / DASHBOARD PAGE
============================================================ */
function renderSalesPage(){
  const maxV = Math.max(1, ...state.monthly.map(m=>m.v));
  return `
  <div class="page">
    <div class="page-head"><div><h2>My sales</h2><p>How your NovaCore store is performing.</p></div></div>
    <div class="stat-row">
      <div class="stat-card"><div class="label">📦 Total sales</div><div class="value">${state.stats.totalSales}</div><div class="delta">Lifetime items sold</div></div>
      <div class="stat-card"><div class="label">🛒 Total purchases</div><div class="value">${state.stats.totalPurchases}</div><div class="delta">Items you've bought</div></div>
      <div class="stat-card"><div class="label">💰 Total earned</div><div class="value">$${state.stats.totalEarned.toLocaleString(undefined,{minimumFractionDigits:2})}</div><div class="delta">Lifetime revenue</div></div>
    </div>
    <div class="settings-grid">
      <div class="panel">
        <h3>Earnings — last 6 months</h3>
        <div class="bars">
          ${state.monthly.map(m=>`<div class="bar-col"><div class="bar" style="height:${(m.v/maxV*100)}%"></div><span>${m.m}</span></div>`).join('')}
        </div>
      </div>
      <div class="panel">
        <h3>Recent activity</h3>
        <div class="tx-list">
          ${state.transactions.length ? state.transactions.slice(0,5).map(t=>`
            <div class="tx-row">
              <div class="tx-left"><div class="tx-icon">${t.icon}</div><div><div class="tx-title">${t.title}</div><div class="tx-sub">${t.sub}</div></div></div>
              <div class="tx-right">
                <div class="tx-amt ${t.type}">${t.type==='pos'?'+':'-'}$${Math.abs(t.amt).toLocaleString()}</div>
                ${renderRefundLink(t)}
              </div>
            </div>`).join('') : `<div class="empty-note">No activity yet — buy or list something to get started.</div>`}
        </div>
      </div>
    </div>
  </div>`;
}

/* ============================================================
   REFUND REQUESTS
============================================================ */
function renderRefundLink(t){
  if(t.type !== 'neg' || !t.title.startsWith('Bought')) return '';
  const existing = state.refundRequests.find(r => r.txId === t.id);
  if(existing){
    const label = existing.status === 'pending' ? 'Refund pending' : existing.status === 'approved' ? '✓ Refunded' : 'Refund denied';
    return `<span class="refund-status-tag ${existing.status}">${label}</span>`;
  }
  return `<button class="refund-link" onclick="openRefundModal('${t.id}')">Request refund</button>`;
}

function openRefundModal(txId){
  const t = state.transactions.find(x => x.id === txId);
  if(!t) return;
  document.getElementById('refundModalCard').innerHTML = `
    <button class="close-x" onclick="document.getElementById('refundModalOverlay').classList.add('hidden')">&times;</button>
    <h3>Request a refund</h3>
    <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:16px;">For "${t.itemTitle || t.title.replace('Bought — ','')}" — $${Math.abs(t.amt).toLocaleString()}. NovaCore's team reviews every request; we'll follow up in your Inbox.</p>
    <div class="field"><label>Why are you requesting a refund?</label><textarea id="refundReason" rows="3" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text); outline:none; font-size:13.5px; resize:vertical;" placeholder="e.g. Item never arrived, not as described..."></textarea></div>
    <button class="btn-primary" onclick="submitRefundRequest('${txId}')">Submit request</button>
  `;
  document.getElementById('refundModalOverlay').classList.remove('hidden');
}

function submitRefundRequest(txId){
  const reason = document.getElementById('refundReason').value.trim();
  if(!reason){ shakeField('refundReason'); return; }
  const t = state.transactions.find(x => x.id === txId);
  if(!t) return;
  state.refundRequests.push({
    id: Date.now(),
    txId,
    userEmail: state.user.email,
    userName: state.user.name,
    itemTitle: t.itemTitle || t.title.replace('Bought — ',''),
    amount: Math.abs(t.amt),
    reason,
    status: 'pending',
    at: Date.now()
  });
  saveToStorage();
  document.getElementById('refundModalOverlay').classList.add('hidden');
  showToast('Refund requested — we\'ll follow up in your Inbox');
  showPage('sales');
}

function resolveRefund(id, status){
  const r = state.refundRequests.find(x => x.id === id);
  if(!r) return;
  r.status = status;
  if(status === 'approved'){
    if(r.userEmail.toLowerCase() === state.user.email.toLowerCase()){
      // the requester is the person currently signed in — credit them right now
      state.balance.available = +(state.balance.available + r.amount).toFixed(2);
      state.transactions.unshift({ id:'t'+Date.now()+Math.floor(Math.random()*1000), title:`Refund — ${r.itemTitle}`, sub:'approved by NovaCore · just now', amt:r.amount, type:'pos', icon:'💸' });
    } else {
      // not currently signed in — queue the credit so it lands next time they sign in
      const rec = state.users.find(u => u.email.toLowerCase() === r.userEmail.toLowerCase());
      if(rec){
        rec.pendingRefundCredits = rec.pendingRefundCredits || [];
        rec.pendingRefundCredits.push({ amount:r.amount, itemTitle:r.itemTitle });
      }
    }
  }
  saveToStorage();
  showPage('admin');
  showToast(`Refund ${status === 'approved' ? 'approved' : 'denied'} for ${r.userName}`);
}

/* ============================================================
   PAYMENTS PAGE
============================================================ */
const METHOD_META = {
  applepay: { name:'Apple Pay', icon:'', svg:true, desc:'Fast checkout & instant payouts' },
  cashapp: { name:'Cash App', icon:'💵', desc:'Send payouts to your $cashtag' },
  card: { name:'Debit / Credit Card', icon:'💳', desc:'Visa, Mastercard, Amex & more' },
  bank: { name:'Bank account', icon:'🏦', desc:'Direct deposit via routing & account #' },
};

function renderSellerToolsPanel(){
  if(state.currentPlan === 'basic') return '';
  const isBusiness = state.currentPlan === 'business';
  return `
  <div class="panel seller-tools-panel">
    <h3>🛠️ ${isBusiness ? 'Business' : 'Pro'} seller tools</h3>
    <div class="seller-tool-row">
      <div><b>Export your sales</b><span>Download every transaction as a CSV file</span></div>
      <button class="btn-ghost" onclick="exportSalesCSV()">Export CSV</button>
    </div>
    ${isBusiness ? `
    <div class="seller-tool-row">
      <div><b>Bulk price adjustment</b><span>Change the price on all your active listings at once</span></div>
      <div class="bulk-reprice-controls">
        <input type="number" id="bulkRepricePct" placeholder="e.g. -10 or 15" style="width:90px;">
        <span style="color:var(--text-dim); font-size:12.5px;">%</span>
        <button class="btn-ghost" onclick="applyBulkReprice()">Apply</button>
      </div>
    </div>
    <div class="seller-tool-row">
      <div><b>Featured seller badge</b><span>Your listings show a ⭐ Featured tag automatically</span></div>
      <span class="connected-tag">Active</span>
    </div>` : ''}
  </div>`;
}

function exportSalesCSV(){
  if(!state.transactions.length){ showToast('No transactions to export yet.'); return; }
  const header = 'Date,Title,Type,Amount\n';
  const rows = state.transactions.map(t => {
    const date = new Date().toISOString().split('T')[0];
    const safeTitle = `"${(t.title||'').replace(/"/g,'""')}"`;
    return `${date},${safeTitle},${t.type==='pos'?'Credit':'Debit'},${t.type==='pos'?'':'-'}${Math.abs(t.amt).toFixed(2)}`;
  }).join('\n');
  const blob = new Blob([header + rows], { type:'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'novacore-sales-export.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Sales exported as CSV');
}

function applyBulkReprice(){
  const pct = Number(document.getElementById('bulkRepricePct').value);
  if(!pct){ shakeField('bulkRepricePct'); return; }
  const mine = LISTINGS.filter(i => i.seller === (state.user.name || 'You'));
  if(!mine.length){ showToast('You don\'t have any active listings to reprice.'); return; }
  mine.forEach(i => { i.price = Math.max(1, Math.round(i.price * (1 + pct/100))); });
  saveToStorage();
  showPage('payments');
  showToast(`Adjusted ${mine.length} listing${mine.length===1?'':'s'} by ${pct>0?'+':''}${pct}%`);
}

function renderPaymentsPage(){
  return `
  <div class="page">
    <div class="page-head"><div><h2>Payments & payouts</h2><p>Connect a payout method, manage your balance, and pick a seller plan.</p></div></div>
    <div class="balance-banner">
      <div><div class="lbl">Available balance</div><div class="amt">$${state.balance.available.toLocaleString(undefined,{minimumFractionDigits:2})}</div></div>
      <div><div class="lbl">Pending clearance</div><div class="amt" style="font-size:20px; color:var(--text-muted);">$${state.balance.pending.toLocaleString(undefined,{minimumFractionDigits:2})}</div></div>
      <button class="btn-primary" style="width:auto; padding:12px 22px;" onclick="requestPayout()">Request payout</button>
    </div>
    ${renderSellerToolsPanel()}
    <h3 style="font-family:var(--font-display); font-size:16px; margin-bottom:14px;">Payout methods</h3>
    <div class="pay-grid">
      ${Object.keys(METHOD_META).map(k=>renderMethodCard(k)).join('')}
    </div>
    <h3 style="font-family:var(--font-display); font-size:16px; margin:28px 0 4px;">Seller plans</h3>
    <p style="font-size:13px; color:var(--text-muted); margin-bottom:4px;">Lower fees and faster payouts as you grow. <b style="color:var(--text);">Nova AI is included free on every plan, including Basic</b> — no upgrade needed to use it.</p>
    <div class="plans-grid">
      ${renderPlanCard('basic','Basic','$0/mo','8% selling fee',['Nova AI shopping & listing assistant','Unlimited listings','Standard 3–5 day payouts','Community support'])}
      ${renderPlanCard('pro','Pro','$9.99/mo','5% selling fee',['Nova AI shopping & listing assistant','Priority placement','1–2 day payouts','Export your sales as CSV'])}
      ${renderPlanCard('business','Business','$29.99/mo','3% selling fee',['Nova AI shopping & listing assistant','Instant payouts','Bulk price adjustment tool','Export your sales as CSV','Featured seller badge','Dedicated support line'])}
    </div>
  </div>`;
}

function renderMethodCard(key){
  const m = state.methods[key];
  const meta = METHOD_META[key];
  return `
  <div class="method-card">
    <div class="method-head">
      <div class="method-title">
        <div class="m-icon">${meta.svg ? appleIcon() : meta.icon}</div>
        <div><b>${meta.name}</b><span>${meta.desc}</span></div>
      </div>
      ${m.connected ? `<span class="connected-tag">${m.label}</span>` : `<button class="btn-ghost" onclick="toggleMethodForm('${key}')">Connect</button>`}
    </div>
    <div class="method-connect-form" id="form-${key}">
      ${renderMethodForm(key)}
    </div>
  </div>`;
}

function appleIcon(){ return `<svg width="18" height="18" viewBox="0 0 384 512" fill="#fff"><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-14.9 0-49.3-19.7-76.4-19.7C63.3 141 0 184.8 0 273.5c0 26.2 4.8 53.3 14.4 81.2 12.8 37 59 127.7 107.2 126.1 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-83.4 102.6-120.5-65.2-30.7-57.7-90-57.7-91.6zM256.8 88.6c26.9-32 24.5-61.2 23.7-71.6-23.8 1.4-51.3 16.4-67 34.9-17.3 19.8-27.5 44.4-25.4 70.8 25.2 2 48.1-10.9 68.7-34.1z"/></svg>`; }

function renderMethodForm(key){
  if(key==='cashapp') return `<div class="field"><label>$Cashtag</label><input id="input-${key}" placeholder="$yourtag"></div><button class="btn-primary" onclick="connectMethod('${key}')">Connect Cash App</button>`;
  if(key==='card') return `<div class="field"><label>Card number</label><input id="input-${key}" placeholder="4242 4242 4242 4242" maxlength="19"></div><button class="btn-primary" onclick="connectMethod('${key}')">Connect card</button>`;
  if(key==='bank') return `<div class="field"><label>Routing & account number</label><input id="input-${key}" placeholder="021000021 / 000123456789"></div><button class="btn-primary" onclick="connectMethod('${key}')">Connect bank</button>`;
  return `<div class="field"><label>Apple ID email</label><input id="input-${key}" placeholder="you@icloud.com"></div><button class="btn-primary" onclick="connectMethod('${key}')">Connect Apple Pay</button>`;
}

function toggleMethodForm(key){
  const el = document.getElementById('form-'+key);
  document.querySelectorAll('.method-connect-form').forEach(f=>{ if(f.id!=='form-'+key) f.classList.remove('show'); });
  el.classList.toggle('show');
}

function connectMethod(key){
  const val = document.getElementById('input-'+key).value.trim();
  if(!val){ shakeField('input-'+key); return; }
  let label = '';
  if(key==='card') label = 'Visa •••• ' + val.replace(/\s/g,'').slice(-4).padStart(4,'0');
  else if(key==='cashapp') label = val.startsWith('$') ? val : '$'+val;
  else if(key==='bank') label = 'Bank •••• ' + val.slice(-4);
  else label = 'Connected';
  state.methods[key] = { connected:true, label };
  showPage('payments');
  showToast(`${METHOD_META[key].name} connected`);
}

function requestPayout(){
  const anyConnected = Object.values(state.methods).some(m=>m.connected);
  if(!anyConnected){ showToast('Connect a payout method first'); return; }
  if(state.balance.available <= 0){ showToast('No available balance to pay out'); return; }
  const amt = state.balance.available;
  const method = Object.entries(state.methods).find(([k,m])=>m.connected);
  state.transactions.unshift({ id:'t'+Date.now()+Math.floor(Math.random()*1000), title:`Payout to ${method[1].label}`, sub:'just now', amt:-amt, type:'neg', icon:'💸' });
  state.balance.available = 0;
  showPage('payments');
  showToast(`$${amt.toLocaleString(undefined,{minimumFractionDigits:2})} payout on its way`);
}

function renderPlanCard(id,name,price,fee,features){
  const current = state.currentPlan === id;
  const isFree = id === 'basic';
  let actionBtn;
  if(current){
    actionBtn = `<button class="btn-ghost" style="width:100%; justify-content:center;" disabled>Selected</button>`;
  } else if(isFree){
    actionBtn = `<button class="btn-primary" onclick="selectPlan('${id}','${name}')">Select plan</button>`;
  } else {
    actionBtn = `<button class="btn-primary" onclick="openPlanPaymentModal('${id}','${name}','${price}')">Pay ${price} to unlock</button>`;
  }
  return `
  <div class="plan-card ${current?'current':''}">
    ${current? '<div class="tag-current">Current plan</div>':''}
    <h4>${name}</h4>
    <div class="p-price">${price}</div>
    <div class="p-fee">${fee}</div>
    <ul>${features.map(f=>`<li>${f}</li>`).join('')}</ul>
    ${actionBtn}
  </div>`;
}

function selectPlan(id,name){
  state.currentPlan = id;
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  if(rec) rec.plan = id;
  saveToStorage();
  showPage('payments');
  showToast(`Switched to the ${name} plan`);
}

/* ---------- paid plan checkout (Pro / Business) ---------- */
function openPlanPaymentModal(id, name, priceLabel){
  document.getElementById('planPaymentCard').innerHTML = `
    <button class="close-x" onclick="document.getElementById('planPaymentOverlay').classList.add('hidden')">&times;</button>
    <h3>Upgrade to ${name}</h3>
    <p class="field-hint" style="margin:0 0 16px;">You're paying ${priceLabel}. Your card number, expiry, and CVC are checked for a valid format (a real card-number checksum, a real unexpired date) before this goes through — but this preview still isn't connected to a real payment processor, so no actual charge happens and nothing is stored beyond a masked reference (like •••• 4242).</p>
    <div class="field"><label>Card number</label><input id="planCardNumber" placeholder="4242 4242 4242 4242" maxlength="19"></div>
    <div style="display:flex; gap:10px;">
      <div class="field" style="flex:1;"><label>Expiry</label><input id="planCardExpiry" placeholder="MM/YY" maxlength="5"></div>
      <div class="field" style="flex:1;"><label>CVC</label><input id="planCardCvc" placeholder="123" maxlength="4"></div>
    </div>
    <p class="field-error hidden" id="planCardError"></p>
    <button class="btn-primary" onclick="payForPlan('${id}','${name}','${priceLabel}')">Pay ${priceLabel.split('/')[0]} & activate ${name}</button>
  `;
  document.getElementById('planPaymentOverlay').classList.remove('hidden');
}

// Real Luhn checksum — the same algorithm every real card number (Visa, Mastercard, etc.)
// actually has to satisfy. This rejects obviously fake numbers like "1234" or "0000 0000
// 0000 0000" — it's still not a real payment processor, so no money actually moves and no
// bank is contacted, but the number itself now has to be shaped like a real card number.
function isValidCardNumber(raw){
  const digits = raw.replace(/\D/g,'');
  if(digits.length < 13 || digits.length > 19) return false;
  let sum = 0, alt = false;
  for(let i = digits.length - 1; i >= 0; i--){
    let d = parseInt(digits[i], 10);
    if(alt){ d *= 2; if(d > 9) d -= 9; }
    sum += d;
    alt = !alt;
  }
  return sum % 10 === 0;
}

function isValidExpiry(raw){
  const m = raw.match(/^(\d{2})\/(\d{2})$/);
  if(!m) return false;
  const month = parseInt(m[1], 10);
  const year = 2000 + parseInt(m[2], 10);
  if(month < 1 || month > 12) return false;
  const now = new Date();
  const expiryEnd = new Date(year, month, 0, 23, 59, 59); // last moment of the expiry month
  return expiryEnd >= now;
}

function payForPlan(id, name, priceLabel){
  const num = document.getElementById('planCardNumber').value.trim();
  const exp = document.getElementById('planCardExpiry').value.trim();
  const cvc = document.getElementById('planCardCvc').value.trim();
  const errEl = document.getElementById('planCardError');

  const showCardError = msg => { errEl.textContent = msg; errEl.classList.remove('hidden'); shakeField('planCardNumber'); };

  if(!num || !exp || !cvc){ showCardError('Fill in all three fields to continue.'); return; }
  if(!isValidCardNumber(num)){ showCardError("That card number isn't valid — double-check the digits."); return; }
  if(!isValidExpiry(exp)){ showCardError('Enter a valid, unexpired date as MM/YY.'); return; }
  if(!/^\d{3,4}$/.test(cvc)){ showCardError('CVC should be 3 or 4 digits.'); return; }
  errEl.classList.add('hidden');

  document.getElementById('planPaymentOverlay').classList.add('hidden');
  state.currentPlan = id;
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  if(rec) rec.plan = id;
  saveToStorage();
  showThankYouScreen(name, priceLabel);
}

function showThankYouScreen(planName, priceLabel){
  const overlay = document.getElementById('thankYouOverlay');
  overlay.innerHTML = `
    <div class="confetti-field" id="confettiField"></div>
    <div class="thankyou-card">
      <div class="thankyou-icon">🎉</div>
      <h2>Thank you!</h2>
      <p>You're upgraded to the <b>${planName}</b> plan (${priceLabel}). Enjoy the lower fees and faster payouts.</p>
      <button class="btn-primary" style="width:auto; padding:12px 28px;" onclick="closeThankYouScreen()">Nice, let's go</button>
    </div>
  `;
  overlay.classList.remove('hidden');
  spawnConfetti();
}

function spawnConfetti(){
  const field = document.getElementById('confettiField');
  if(!field) return;
  field.innerHTML = '';
  const colors = ['#7c5cff','#3ddceb','#34d399','#fbbf24','#f87171','#9d85ff'];
  for(let i=0;i<60;i++){
    const p = document.createElement('span');
    p.className = 'confetti-piece';
    p.style.left = Math.random()*100 + '%';
    p.style.background = colors[Math.floor(Math.random()*colors.length)];
    p.style.animationDuration = (2.2 + Math.random()*1.8) + 's';
    p.style.animationDelay = (Math.random()*0.5) + 's';
    p.style.setProperty('--rot', Math.floor(Math.random()*360) + 'deg');
    field.appendChild(p);
  }
}

function closeThankYouScreen(){
  document.getElementById('thankYouOverlay').classList.add('hidden');
  document.getElementById('thankYouOverlay').innerHTML = '';
  showPage('payments');
}

/* ============================================================
   SETTINGS PAGE
============================================================ */
function previewAvatarImage(e){
  const file = e.target.files && e.target.files[0];
  if(!file) return;
  const reader = new FileReader();
  reader.onload = function(ev){
    const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
    if(rec) rec.avatarImage = ev.target.result;
    state.user.avatarImage = ev.target.result;
    saveToStorage();
    refreshAvatarUI();
    if(state.activeTab === 'settings') showPage('settings');
    showToast('Profile photo updated');
  };
  reader.readAsDataURL(file);
}

function refreshAvatarUI(){
  const chip = document.getElementById('avatarChip');
  if(!chip) return;
  chip.innerHTML = state.user.avatarImage ? `<img src="${state.user.avatarImage}" alt="">` : state.user.initials;
}

const NAME_CHANGE_COOLDOWN_MS = 2 * 24 * 60 * 60 * 1000; // 2 days

function saveDisplayName(){
  const input = document.getElementById('setName');
  const newName = input.value.trim();
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  if(!rec) return;
  if(!newName){ shakeField('setName'); return; }

  if(rec.nameLastChanged){
    const elapsed = Date.now() - rec.nameLastChanged;
    if(elapsed < NAME_CHANGE_COOLDOWN_MS){
      const hrsLeft = Math.ceil((NAME_CHANGE_COOLDOWN_MS - elapsed) / (60*60*1000));
      showToast(`You can change your name again in about ${hrsLeft}h — names can only change once every 2 days.`);
      return;
    }
  }

  rec.displayName = newName;
  rec.nameLastChanged = Date.now();
  state.user.name = newName;
  state.user.initials = newName.slice(0,1).toUpperCase();
  state.user.recordDisplayName = true;
  saveToStorage();
  refreshIdentityUI();
  showPage('settings');
  showToast('Display name updated');
}

function refreshIdentityUI(){
  const ddName = document.getElementById('ddName');
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  if(ddName) ddName.innerHTML = state.user.name + accountBadgesHTML(rec);
  refreshAvatarUI();
}

/* ============================================================
   GET VERIFIED — open to any account. Verifies email + phone, then
   asks a short survey about the applicant, which a developer reviews
   and approves/denies from the Developer menu.
============================================================ */
let verifyStep = 1;
let verifyEmailCode = null;
let verifyEmailOtpServerMode = false;
const VERIFY_REAPPLY_COOLDOWN_MS = 24 * 60 * 60 * 1000; // 24h after a denial
const VERIFY_LIKES_REQUIRED = 1000;
const VERIFY_FOLLOWERS_REQUIRED = 150;

function isVerifyEligible(stats){
  return stats.likes >= VERIFY_LIKES_REQUIRED && stats.followers >= VERIFY_FOLLOWERS_REQUIRED;
}

// Aggregates one user's content performance across all their posts — shown to them
// on the verification survey and to developers reviewing the application, since an
// account's post views/likes/comments/shares are part of what makes it "established."
function getCreatorStats(email){
  const mine = state.posts.filter(p => p.authorEmail && p.authorEmail.toLowerCase() === email.toLowerCase());
  const rec = state.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  return {
    posts: mine.length,
    views: mine.reduce((s,p) => s + (p.views || 0), 0),
    likes: mine.reduce((s,p) => s + (p.likedBy ? p.likedBy.length : 0), 0),
    comments: mine.reduce((s,p) => s + (p.comments ? p.comments.length : 0), 0),
    shares: mine.reduce((s,p) => s + (p.shares || 0), 0),
    followers: rec && rec.followers ? rec.followers.length : 0
  };
}

function openVerifyModal(){
  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  const stats = getCreatorStats(state.user.email);
  if(!isVerifyEligible(stats)){
    showToast(`Not quite yet — you need ${VERIFY_LIKES_REQUIRED.toLocaleString()} likes and ${VERIFY_FOLLOWERS_REQUIRED} followers before you can apply.`);
    return;
  }
  const pending = rec && state.verificationRequests.find(r => r.userEmail.toLowerCase() === rec.email.toLowerCase() && r.status === 'pending');
  if(pending){ showToast('Your verification request is already pending review.'); return; }
  const lastDenied = rec && state.verificationRequests.filter(r => r.userEmail.toLowerCase() === rec.email.toLowerCase() && r.status === 'denied').sort((a,b)=>b.at-a.at)[0];
  if(lastDenied && (Date.now() - lastDenied.at) < VERIFY_REAPPLY_COOLDOWN_MS){
    const hrsLeft = Math.ceil((VERIFY_REAPPLY_COOLDOWN_MS - (Date.now() - lastDenied.at)) / (60*60*1000));
    showToast(`You can apply again in about ${hrsLeft}h.`);
    return;
  }
  verifyStep = 1;
  verifyEmailCode = null;
  verifyEmailOtpServerMode = false;
  renderVerifyStep();
  document.getElementById('verifyAccountOverlay').classList.remove('hidden');

  requestOTP(state.user.email, 'Your NovaCore verification code').then(result => {
    if(result){
      verifyEmailOtpServerMode = true;
      verifyEmailCode = result.devCode || null;
    } else {
      verifyEmailOtpServerMode = false;
      verifyEmailCode = generateSignInCode();
      tryEmailCode(state.user.email, verifyEmailCode);
    }
    if(verifyStep === 1) renderVerifyStep(); // only refresh if they haven't already moved on
  });
}

function renderVerifyStep(){
  const card = document.getElementById('verifyAccountCard');
  if(verifyStep === 1){
    const codeHint = verifyEmailOtpServerMode
      ? (verifyEmailCode
          ? `NovaCore couldn't email this one, so here's the code that would have gone to ${state.user.email}: <b>${verifyEmailCode}</b>`
          : `We've sent a 6-digit code to <b>${state.user.email}</b> — check your inbox.`)
      : (verifyEmailCode
          ? `NovaCore can't send real emails in this preview, so here's the code we'd have sent to ${state.user.email}: <b>${verifyEmailCode}</b>`
          : `Sending your code to <b>${state.user.email}</b>…`);
    card.innerHTML = `
      <button class="close-x" onclick="document.getElementById('verifyAccountOverlay').classList.add('hidden')">&times;</button>
      <h3>Step 1 of 3 — Verify your email</h3>
      <p class="field-hint" style="margin-bottom:14px;">${codeHint}</p>
      <div class="field"><label>Enter the code</label><input id="verifyEmailInput" maxlength="6" placeholder="6-digit code" onkeydown="if(event.key==='Enter')confirmEmailVerify()"></div>
      <button class="btn-primary" onclick="confirmEmailVerify()">Verify email</button>
    `;
  } else if(verifyStep === 2){
    const stats = getCreatorStats(state.user.email);
    card.innerHTML = `
      <button class="close-x" onclick="document.getElementById('verifyAccountOverlay').classList.add('hidden')">&times;</button>
      <h3>Step 2 of 3 — Verification survey</h3>
      <p class="field-hint" style="margin-bottom:14px;">A developer at novacoreoff0@gmail.com reviews every application by hand — your email is already confirmed, so this is background. Be specific; vague answers are the most common reason for a denial.</p>
      <div class="creator-stats-box">
        <div class="s-label" style="margin-bottom:8px;">Your content on NovaCore</div>
        <div class="creator-stats-grid">
          <div><b>${stats.posts}</b><span>Posts</span></div>
          <div><b>${stats.views}</b><span>Views</span></div>
          <div><b>${stats.likes}</b><span>Likes</span></div>
          <div><b>${stats.comments}</b><span>Comments</span></div>
          <div><b>${stats.shares}</b><span>Shares</span></div>
          <div><b>${stats.followers}</b><span>Followers</span></div>
        </div>
        <p class="field-hint" style="margin:8px 0 0;">Reviewers weigh real engagement — good views, likes, comments, and shares on your posts — alongside your answers below.</p>
      </div>
      <div class="field"><label>What name or business should the checkmark represent?</label><input id="verifyQName" placeholder="e.g. your real name, or your store name"></div>
      <div class="field"><label>What do you sell or do on NovaCore?</label><input id="verifyQWhat" placeholder="e.g. vintage sneakers, home electronics..."></div>
      <div class="field"><label>How long have you been active here, roughly?</label><input id="verifyQHowLong" placeholder="e.g. 3 months, since last year..."></div>
      <div class="field"><label>Why should you be verified?</label><textarea id="verifyQWhy" rows="3" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text); outline:none; font-size:13.5px; resize:vertical;" placeholder="What makes you an established, trustworthy member of NovaCore?"></textarea></div>
      <div class="field"><label>Anything else? Links, proof, context (optional)</label><input id="verifyQLinks" placeholder="e.g. a website, social profile, etc."></div>
      <button class="btn-primary" onclick="proceedToVerifyConfirm()">Continue</button>
    `;
  } else {
    card.innerHTML = `
      <button class="close-x" onclick="document.getElementById('verifyAccountOverlay').classList.add('hidden')">&times;</button>
      <h3>Step 3 of 3 — Ready to send?</h3>
      <p class="field-hint" style="margin-bottom:18px;">To get verified, send this application to <b>novacoreoff0@gmail.com</b>?</p>
      <button class="btn-primary" onclick="confirmSendVerification(true)">Yes, send it</button>
      <button class="btn-ghost" style="width:100%; justify-content:center; margin-top:10px;" onclick="confirmSendVerification(false)">No, don't send</button>
    `;
  }
}

async function confirmEmailVerify(){
  const input = document.getElementById('verifyEmailInput');
  const typed = input.value.trim();

  if(verifyEmailOtpServerMode){
    const result = await verifyOTP(state.user.email, typed);
    if(result && result.networkOk){
      if(!result.ok){ shakeField('verifyEmailInput'); showToast(result.error); return; }
    } else if(!verifyEmailCode || typed !== verifyEmailCode){
      shakeField('verifyEmailInput');
      return;
    }
  } else if(typed !== verifyEmailCode){
    shakeField('verifyEmailInput');
    return;
  }

  const rec = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  if(rec) rec.emailVerified = true;
  saveToStorage();
  verifyStep = 2;
  renderVerifyStep();
}

let verifyPendingAnswers = null;

function proceedToVerifyConfirm(){
  const qName = document.getElementById('verifyQName').value.trim();
  const qWhat = document.getElementById('verifyQWhat').value.trim();
  const qHowLong = document.getElementById('verifyQHowLong').value.trim();
  const qWhy = document.getElementById('verifyQWhy').value.trim();
  const qLinks = document.getElementById('verifyQLinks').value.trim();

  if(!qName || !qWhat || !qHowLong || !qWhy){ showToast('Please answer every required question.'); return; }

  verifyPendingAnswers = { qName, qWhat, qHowLong, qWhy, qLinks };
  verifyStep = 3;
  renderVerifyStep();
}

function confirmSendVerification(sendIt){
  document.getElementById('verifyAccountOverlay').classList.add('hidden');

  if(!sendIt){
    verifyPendingAnswers = null;
    showToast("No problem — you can apply anytime from Settings.");
    return;
  }

  const { qName, qWhat, qHowLong, qWhy, qLinks } = verifyPendingAnswers;
  const stats = getCreatorStats(state.user.email);
  const background = `Name/business: ${qName}\nWhat they do: ${qWhat}\nActive since: ${qHowLong}\nWhy verified: ${qWhy}${qLinks ? '\nLinks/other: ' + qLinks : ''}\n\nContent stats — Posts: ${stats.posts}, Views: ${stats.views}, Likes: ${stats.likes}, Comments: ${stats.comments}, Shares: ${stats.shares}, Followers: ${stats.followers}`;

  state.verificationRequests.push({
    id: Date.now(),
    userEmail: state.user.email,
    userName: state.user.name,
    stats,
    background,
    status: 'pending',
    at: Date.now()
  });
  saveToStorage();
  verifyPendingAnswers = null;
  showPage('settings');
  showToast('Application sent — a developer will review it soon');

  // Opens a real, pre-filled email draft addressed to novacoreoff0@gmail.com — the applicant
  // still has to hit send themselves, since a static site can't actually send email on its own.
  const subject = `Verification request from ${state.user.name}`;
  const body = `Email: ${state.user.email}\n\n${background}`;
  window.open(`mailto:${ADMIN_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`, '_blank');
}

function renderSettingsPage(){
  const ownRecord = state.users.find(u => u.email.toLowerCase() === state.user.email.toLowerCase());
  const verified = isAccountVerified(ownRecord);
  const myEmail = state.user.email.toLowerCase();
  const pendingReq = state.verificationRequests.find(r => r.userEmail.toLowerCase() === myEmail && r.status === 'pending');
  const lastDenied = state.verificationRequests.filter(r => r.userEmail.toLowerCase() === myEmail && r.status === 'denied').sort((a,b)=>b.at-a.at)[0];
  const deniedRecently = lastDenied && (Date.now() - lastDenied.at) < VERIFY_REAPPLY_COOLDOWN_MS;
  const myStats = getCreatorStats(state.user.email);
  const eligible = isVerifyEligible(myStats);

  let verifyBannerBody;
  if(verified){
    verifyBannerBody = `<h3>✓ You're verified</h3><p style="font-size:13px; color:var(--text-muted); line-height:1.6;">Your verified checkmark (and Business badge, if you're on that plan) now show wherever your name appears on NovaCore.</p>`;
  } else if(pendingReq){
    verifyBannerBody = `<h3>Verification pending</h3><p style="font-size:13px; color:var(--text-muted); line-height:1.6;">Your application is in with a developer for review — you'll see a notice in your Inbox once it's decided.</p>`;
  } else if(deniedRecently){
    const hrsLeft = Math.ceil((VERIFY_REAPPLY_COOLDOWN_MS - (Date.now() - lastDenied.at)) / (60*60*1000));
    verifyBannerBody = `<h3>Get verified</h3><p style="font-size:13px; color:var(--text-muted); line-height:1.6;">Your last application wasn't approved. You can apply again in about ${hrsLeft}h.</p>`;
  } else if(!eligible){
    const likesPct = Math.min(100, Math.round((myStats.likes / VERIFY_LIKES_REQUIRED) * 100));
    const followersPct = Math.min(100, Math.round((myStats.followers / VERIFY_FOLLOWERS_REQUIRED) * 100));
    verifyBannerBody = `
      <h3>🔒 Get verified</h3>
      <p style="font-size:13px; color:var(--text-muted); line-height:1.6; margin-bottom:14px;">Verification unlocks once your posts have earned <b>${VERIFY_LIKES_REQUIRED.toLocaleString()} likes</b> and you have <b>${VERIFY_FOLLOWERS_REQUIRED} followers</b> — it's how NovaCore keeps the checkmark meaning something.</p>
      <div class="verify-req-row">
        <div class="verify-req-label"><span>❤ Likes</span><span>${myStats.likes.toLocaleString()} / ${VERIFY_LIKES_REQUIRED.toLocaleString()}</span></div>
        <div class="verify-req-bar"><div class="verify-req-fill" style="width:${likesPct}%"></div></div>
      </div>
      <div class="verify-req-row">
        <div class="verify-req-label"><span>👥 Followers</span><span>${myStats.followers} / ${VERIFY_FOLLOWERS_REQUIRED}</span></div>
        <div class="verify-req-bar"><div class="verify-req-fill" style="width:${followersPct}%"></div></div>
      </div>
      <button class="btn-ghost" style="width:auto; padding:11px 22px; margin-top:6px;" disabled>🔒 Locked</button>
    `;
  } else {
    verifyBannerBody = `<h3>Get verified</h3><p style="font-size:13px; color:var(--text-muted); line-height:1.6; margin-bottom:14px;">You've hit ${VERIFY_LIKES_REQUIRED.toLocaleString()} likes and ${VERIFY_FOLLOWERS_REQUIRED} followers — verify your email, tell us a bit about yourself, and a developer will personally review your application.</p><button class="btn-primary" style="width:auto; padding:11px 22px;" onclick="openVerifyModal()">Get verified</button>`;
  }
  const verifyBanner = `<div class="panel verify-prompt-panel ${verified ? 'is-verified' : ''}" style="margin-bottom:20px;">${verifyBannerBody}</div>`;

  return `
  <div class="page">
    <div class="page-head"><div><h2>Settings</h2><p>Your account, Nova AI, and support.</p></div></div>
    ${verifyBanner}
    <div class="settings-grid">
      <div class="panel">
        <h3>Profile</h3>
        <div class="field">
          <label>Profile photo</label>
          <div class="photo-picker">
            <input type="file" accept="image/*" id="avatarInput" onchange="previewAvatarImage(event)">
            <label for="avatarInput" class="photo-picker-btn">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.5"/><path d="M21 16l-5-5-4 4-3-3-5 5"/></svg>
              ${state.user.avatarImage ? 'Change photo' : 'Choose a photo from your device'}
            </label>
          </div>
        </div>
        <div class="field">
          <label>Display name</label>
          <input value="${state.user.name}" id="setName">
          <p class="field-hint">${state.user.recordDisplayName ? "This replaces your Gmail-based name. Names can be changed once every 2 days." : "Shown as your Gmail-based name until you set a custom one — after that, it can be changed once every 2 days."}</p>
        </div>
        <button class="btn-ghost" style="margin:-6px 0 14px;" onclick="saveDisplayName()">Save name</button>
        <div class="field"><label>Email</label><input value="${state.user.email}" id="setEmail" disabled></div>
        <div class="settings-row"><div><div class="s-label">Your NovaCore ID ${state.user.isDeveloper ? '<span class="dev-badge">Developer</span>' : ''}</div><div class="s-sub">Unique to your account — used for support & search</div></div><span class="id-chip">#${state.user.id}</span></div>
        <div class="settings-row"><div><div class="s-label">Signed in with ${state.user.provider}</div><div class="s-sub">Manage how you access NovaCore</div></div></div>
        <div class="settings-row">
          <div><div class="s-label">Sign out</div><div class="s-sub">End your current NovaCore session</div></div>
          <button class="btn-ghost" onclick="openSignOutConfirm()">Sign out</button>
        </div>
      </div>
      <div class="panel">
        <h3>Preferences</h3>
        <div class="settings-row"><div><div class="s-label">Coupon alerts</div><div class="s-sub">Get notified in your Inbox when new coupons drop</div></div><div class="toggle ${state.notifPrefs.coupons?'on':''}" onclick="toggleNotifPref('coupons', this)"></div></div>
        <div class="settings-row"><div><div class="s-label">App news & updates</div><div class="s-sub">Announcements from the NovaCore team, in your Inbox</div></div><div class="toggle ${state.notifPrefs.news?'on':''}" onclick="toggleNotifPref('news', this)"></div></div>
        <div class="settings-row"><div><div class="s-label">Email receipts</div><div class="s-sub">Get a receipt after every sale</div></div><div class="toggle on" onclick="this.classList.toggle('on')"></div></div>
        <div class="settings-row"><div><div class="s-label">Show my listings publicly</div><div class="s-sub">Let anyone browse your store</div></div><div class="toggle on" onclick="this.classList.toggle('on')"></div></div>
        <div class="settings-row">
          <div><div class="s-label">Viewing NovaCore as</div><div class="s-sub">Switch between the phone and computer layout</div></div>
          <div class="device-toggle-row">
            <button class="device-toggle-btn ${state.user.device==='phone'?'active':''}" onclick="chooseDevice('phone')">📱 Phone</button>
            <button class="device-toggle-btn ${state.user.device==='computer'?'active':''}" onclick="chooseDevice('computer')">💻 Computer</button>
          </div>
        </div>
      </div>
    </div>
    <div class="settings-grid" style="margin-top:20px;">
      <div class="panel">
        <h3><span class="nova-mark small" style="display:inline-block; vertical-align:-5px; margin-right:8px;"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="9" fill="url(#novaCoreGlow)"/></svg></span>Nova AI assistant</h3>
        <p style="font-size:13px; color:var(--text-muted); line-height:1.6; margin-bottom:14px;">Nova can help you price listings, negotiate offers, understand payouts, or find items — right from any page.</p>
        <button class="btn-primary" onclick="toggleAI(true)">Open Nova AI</button>
        <button class="btn-ghost" style="width:100%; justify-content:center; margin-top:10px;" onclick="openTutorialModal()">▶ Watch the quick tour</button>
      </div>
      <div class="panel">
        <h3>NovaCore support</h3>
        <p style="font-size:13px; color:var(--text-muted); line-height:1.6; margin-bottom:14px;">Have an issue with an order, payout, or your account? Reach the NovaCore team directly.</p>
        <button class="btn-primary" onclick="openSupportModal()">Contact NovaCore support</button>
      </div>
    </div>
    ${state.user.isDeveloper ? renderDevCouponPanel() : ''}
  </div>`;
}

function renderDevCouponPanel(){
  return `
  <div class="panel dev-coupon-panel" style="margin-top:20px;">
    <h3>🎟️ Coupon management <span class="dev-badge">Developer</span></h3>
    <p class="field-hint" style="margin-bottom:14px;">Create a coupon and choose who finds out about it — announce it to everyone's Inbox, or keep it hidden so it only works for whoever you personally give the code to.</p>
    <div class="field"><label>Title</label><input id="newCouponTitle" placeholder="e.g. Flash sale this weekend"></div>
    <div class="field"><label>Description (optional)</label><input id="newCouponDesc" placeholder="Leave blank to auto-generate one"></div>
    <div style="display:flex; gap:10px;">
      <div class="field" style="flex:1;">
        <label>Discount type</label>
        <select id="newCouponType" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text);">
          <option value="percent">% off</option>
          <option value="flat">$ off</option>
        </select>
      </div>
      <div class="field" style="flex:1;"><label>Amount</label><input id="newCouponValue" type="number" placeholder="e.g. 15"></div>
    </div>
    <div class="field"><label>Coupon code (optional)</label><input id="newCouponCode" placeholder="Auto-generated if left blank"></div>
    <div class="field">
      <label>Who should know about this?</label>
      <select id="newCouponVisibility" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text);">
        <option value="inbox">📥 Announce it — send to everyone's Inbox</option>
        <option value="hidden">🔒 Keep it hidden — only works if I share the code myself</option>
      </select>
    </div>
    <button class="btn-primary" style="width:auto; padding:11px 22px;" onclick="createCustomCoupon()">Create coupon</button>
    ${state.customCoupons.length ? `
    <div class="announce-log">
      ${state.customCoupons.map(c => `<div class="announce-log-row"><b>${c.code} — ${c.title}</b><span>${c.hidden ? '🔒 Hidden' : '📥 Inbox'} <button class="btn-ghost" style="padding:4px 10px; font-size:11px;" onclick="removeCustomCoupon('${c.code}')">Remove</button></span></div>`).join('')}
    </div>` : ''}
  </div>`;
}

function createCustomCoupon(){
  const title = document.getElementById('newCouponTitle').value.trim();
  const desc = document.getElementById('newCouponDesc').value.trim();
  const discountType = document.getElementById('newCouponType').value;
  const discountValue = Number(document.getElementById('newCouponValue').value);
  const hidden = document.getElementById('newCouponVisibility').value === 'hidden';
  let code = document.getElementById('newCouponCode').value.trim().toUpperCase();
  if(!title || !discountValue || discountValue <= 0){ showToast('Add a title and a discount amount.'); return; }
  if(!code) code = 'NOVA' + Math.floor(1000 + Math.random()*9000);
  if(state.customCoupons.some(c => c.code === code)){ showToast('That coupon code is already in use.'); return; }
  state.customCoupons.push({
    code, icon:'🏷️', title,
    desc: desc || (discountType === 'percent' ? `${discountValue}% off your next purchase.` : `$${discountValue} off your next purchase.`),
    discountType, discountValue, hidden
  });
  saveToStorage();
  showPage('settings');
  showToast(hidden ? `Coupon ${code} created — kept hidden` : `Coupon ${code} created and sent to everyone's Inbox`);
}

function removeCustomCoupon(code){
  state.customCoupons = state.customCoupons.filter(c => c.code !== code);
  saveToStorage();
  showPage('settings');
  showToast('Coupon removed');
}

function openSupportModal(prefillSubject, prefillMsg){
  document.getElementById('supportModalCard').innerHTML = `
    <button class="close-x" onclick="document.getElementById('supportModalOverlay').classList.add('hidden')">&times;</button>
    <h3>Contact NovaCore support</h3>
    <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:16px;">Sent to novacoreoff0@gmail.com — our team typically replies within 1–2 days. If this is about a scam, fraud, or an order that went wrong, tell us what happened — we will do the best we can to help you get your money back or your item back.</p>
    <div class="field"><label>Subject</label><input id="supSubject" placeholder="e.g. Payout hasn't arrived" value="${prefillSubject ? prefillSubject.replace(/"/g,'&quot;') : ''}"></div>
    <div class="field"><label>Message</label><textarea id="supMsg" rows="4" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text); outline:none; font-size:13.5px; resize:vertical;" placeholder="Tell us what's going on...">${prefillMsg || ''}</textarea></div>
    <button class="btn-primary" onclick="sendSupportMessage()">Send to NovaCore support</button>
  `;
  document.getElementById('supportModalOverlay').classList.remove('hidden');
}

function sendSupportMessage(){
  const subject = document.getElementById('supSubject').value.trim() || 'NovaCore support request';
  const msg = document.getElementById('supMsg').value.trim();
  if(!msg){ shakeField('supMsg'); return; }
  const body = encodeURIComponent(`${msg}\n\n— sent from NovaCore (${state.user.name}, ${state.user.email})`);
  window.open(`mailto:novacoreoff0@gmail.com?subject=${encodeURIComponent(subject)}&body=${body}`, '_blank');
  document.getElementById('supportModalOverlay').classList.add('hidden');
  showToast("Message sent — we'll do our best to help make this right, and reply within 1–2 days");
}

/* ============================================================
   ADMIN PANEL (only visible when signed in as novacoreoff0@gmail.com)
============================================================ */
function renderRefundRequestsPanel(){
  const pending = state.refundRequests.filter(r => r.status === 'pending');
  const resolved = state.refundRequests.filter(r => r.status !== 'pending').slice(-4).reverse();
  return `
  <div class="panel refund-panel">
    <h3>💸 Refund requests</h3>
    ${pending.length ? pending.map(r => `
      <div class="refund-row">
        <div class="refund-info">
          <b>${r.userName}</b>
          <span>${r.itemTitle} · $${r.amount.toLocaleString()}</span>
          <span class="refund-reason">"${r.reason}"</span>
        </div>
        <div class="refund-actions">
          <button class="btn-ghost reinstate-btn" onclick="resolveRefund(${r.id}, 'approved')">✓ Approve</button>
          <button class="btn-ghost ban-btn" onclick="resolveRefund(${r.id}, 'denied')">✕ Deny</button>
        </div>
      </div>`).join('') : `<div class="empty-note">No pending refund requests.</div>`}
    ${resolved.length ? `
    <div class="announce-log">
      ${resolved.map(r => `<div class="announce-log-row"><b>${r.userName} — ${r.itemTitle}</b><span>${r.status==='approved' ? '✓ Approved' : '✕ Denied'}</span></div>`).join('')}
    </div>` : ''}
  </div>`;
}

function renderVerificationRequestsPanel(){
  const pending = state.verificationRequests.filter(r => r.status === 'pending');
  const resolved = state.verificationRequests.filter(r => r.status !== 'pending').slice(-4).reverse();
  return `
  <div class="panel refund-panel">
    <h3>🪪 Verified — review requests</h3>
    ${pending.length ? pending.map(r => `
      <div class="refund-row">
        <div class="refund-info">
          <b>${r.userName}</b>
          <span>${r.userEmail} · email confirmed${r.stats ? ` · ${r.stats.posts} posts · ${r.stats.views} views · ${r.stats.likes} likes · ${r.stats.comments} comments · ${r.stats.shares} shares · ${r.stats.followers} followers` : ''}</span>
          <span class="refund-reason">"${r.background}"</span>
        </div>
        <div class="refund-actions">
          <button class="btn-ghost reinstate-btn" onclick="resolveVerification(${r.id}, 'approved')">✓ Approve</button>
          <button class="btn-ghost ban-btn" onclick="resolveVerification(${r.id}, 'denied')">✕ Deny</button>
        </div>
      </div>`).join('') : `<div class="empty-note">No pending verification requests.</div>`}
    ${resolved.length ? `
    <div class="announce-log">
      ${resolved.map(r => `<div class="announce-log-row"><b>${r.userName}</b><span>${r.status==='approved' ? '✓ Approved' : '✕ Denied'}</span></div>`).join('')}
    </div>` : ''}
  </div>`;
}

function renderPostReportsPanel(){
  const pending = state.postReports.filter(r => r.status === 'pending');
  const resolved = state.postReports.filter(r => r.status !== 'pending').slice(-4).reverse();
  return `
  <div class="panel refund-panel">
    <h3>🚩 Reported posts</h3>
    ${pending.length ? pending.map(r => `
      <div class="refund-row">
        <div class="refund-info">
          <b>${r.postAuthorName}</b>
          <span>reported by ${r.reporterName} (${r.reporterEmail})</span>
          <span class="refund-reason">Post: "${r.postTextPreview}"<br>Reason: "${r.reason}"</span>
        </div>
        <div class="refund-actions">
          <button class="btn-ghost ban-btn" onclick="resolvePostReport(${r.id}, 'removed')">🗑 Remove post</button>
          <button class="btn-ghost reinstate-btn" onclick="resolvePostReport(${r.id}, 'dismissed')">✕ Dismiss</button>
        </div>
      </div>`).join('') : `<div class="empty-note">No pending post reports.</div>`}
    ${resolved.length ? `
    <div class="announce-log">
      ${resolved.map(r => `<div class="announce-log-row"><b>${r.postAuthorName}</b><span>${r.status==='removed' ? '🗑 Removed' : '✕ Dismissed'}</span></div>`).join('')}
    </div>` : ''}
  </div>`;
}

function resolvePostReport(id, status){
  const r = state.postReports.find(x => x.id === id);
  if(!r) return;
  r.status = status;
  saveToStorage();
  syncReport(r);
  if(status === 'removed'){
    state.posts = state.posts.filter(p => p.id !== r.postId);
    saveToStorage();
    deletePostOnServer(r.postId);
  }
  showPage('admin');
  showToast(status === 'removed' ? 'Post removed' : 'Report dismissed');
}

function resolveVerification(id, status){
  const r = state.verificationRequests.find(x => x.id === id);
  if(!r) return;
  r.status = status;
  const rec = state.users.find(u => u.email.toLowerCase() === r.userEmail.toLowerCase());
  if(rec){
    if(status === 'approved'){
      rec.manuallyVerified = true;
      rec.revokedVerification = false;
    }
    syncUserRecord(rec);
  }
  saveToStorage();
  showPage('admin');
  showToast(`Verification ${status === 'approved' ? 'approved' : 'denied'} for ${r.userName}`);
}

const ADMIN_FILTERS = [
  { id:'all', label:'All' },
  { id:'active', label:'Active' },
  { id:'warned', label:'Warned' },
  { id:'suspended', label:'Suspended' },
  { id:'banned', label:'Banned' },
  { id:'verified', label:'Verified' },
];

function computeAdminStats(){
  const s = { total: state.users.length, active:0, warned:0, suspended:0, banned:0 };
  state.users.forEach(u => { if(s[u.status] !== undefined) s[u.status]++; });
  // Backed by the shared server directory (see server/server.js /api/state) so this
  // reflects everyone signed in anywhere, not just this one browser.
  s.onlineNow = state.users.filter(u => u.isOnline).length;
  return s;
}

function getFilteredUsers(){
  const q = (state.adminSearchQuery || '').trim().toLowerCase();
  const filter = state.adminStatusFilter || 'all';
  return state.users.filter(u => {
    const matchesQ = !q || String(u.id).includes(q) || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q);
    let matchesFilter;
    if(filter === 'all') matchesFilter = true;
    else if(filter === 'verified') matchesFilter = isAccountVerified(u);
    else matchesFilter = u.status === filter;
    return matchesQ && matchesFilter;
  });
}

function renderAdminPage(){
  fetchServerState();
  const results = getFilteredUsers();
  const stats = computeAdminStats();
  return `
  <div class="page">
    <div class="page-head"><div><h2>🛠️ Developer menu</h2><p>Search NovaCore users, review account status, and moderate the platform.</p></div></div>
    <div class="stat-row">
      <div class="stat-card"><div class="label">👥 Total users</div><div class="value">${stats.total}</div><div class="delta" style="color:var(--text-muted);">Registered NovaCore accounts</div></div>
      <div class="stat-card"><div class="label">🟢 Online now</div><div class="value">${stats.onlineNow}</div><div class="delta" style="color:var(--text-muted);">Signed in anywhere, synced across devices</div></div>
      <div class="stat-card"><div class="label">⚠️ Warned</div><div class="value">${stats.warned}</div><div class="delta" style="color:var(--amber);">Received at least one warning</div></div>
      <div class="stat-card"><div class="label">⏳ Suspended</div><div class="value">${stats.suspended}</div><div class="delta" style="color:var(--cyan);">Temporarily locked out</div></div>
      <div class="stat-card"><div class="label">⛔ Banned</div><div class="value">${stats.banned}</div><div class="delta" style="color:var(--red);">Removed from NovaCore</div></div>
    </div>
    ${renderVerificationRequestsPanel()}
    ${renderPostReportsPanel()}
    <div class="panel announce-panel">
      <h3>📣 Send an announcement</h3>
      <p style="font-size:12.5px; color:var(--text-muted); margin-bottom:14px;">Publishes straight to every account's Inbox (if they have app news notifications on).</p>
      <div class="field"><label>Title</label><input id="annTitle" placeholder="e.g. New holiday coupons are live"></div>
      <div class="field"><label>Message</label><textarea id="annBody" rows="3" style="width:100%; padding:11px 13px; border-radius:10px; border:1px solid var(--border); background:var(--surface-2); color:var(--text); outline:none; font-size:13.5px; resize:vertical;" placeholder="What do you want users to know?"></textarea></div>
      <button class="btn-primary" style="width:auto; padding:11px 22px;" onclick="publishAnnouncement()">Publish to Inbox</button>
      ${state.announcements.length ? `
      <div class="announce-log">
        ${state.announcements.slice().reverse().slice(0,4).map(a => `<div class="announce-log-row"><b>${a.title}</b><span>${timeAgo(a.at)}</span></div>`).join('')}
      </div>` : ''}
    </div>
    ${renderRefundRequestsPanel()}
    <div class="admin-searchbar-inline">
      <input type="text" id="adminInlineSearch" value="${state.adminSearchQuery || ''}" placeholder="Search by ID, name, or email…" oninput="filterAdminLive(this.value)">
    </div>
    <div class="admin-filter-row">
      ${ADMIN_FILTERS.map(f => `<button class="admin-filter-chip ${state.adminStatusFilter===f.id?'active':''}" onclick="setAdminFilter('${f.id}')">${f.label}</button>`).join('')}
    </div>
    <div class="admin-results" id="adminResults">
      ${results.length ? results.map(renderAdminUserCard).join('') : `<div class="empty-note">No users match this search or filter.</div>`}
    </div>
  </div>`;
}

function renderAdminUserCard(u){
  const statusClass = { active:'st-active', warned:'st-warned', suspended:'st-suspended', banned:'st-banned' }[u.status] || 'st-active';
  const statusLabel = { active:'Active', warned:'Warned', suspended:`Suspended${u.suspendDays ? ' · ' + u.suspendDays + 'd' : ''}`, banned:'Banned' }[u.status] || 'Active';
  const isDev = u.email.toLowerCase() === ADMIN_EMAIL;
  return `
  <div class="admin-card" id="admin-card-${u.id}">
    <div class="admin-card-top">
      <div class="admin-avatar">${u.name.slice(0,1).toUpperCase()}</div>
      <div class="admin-who">
        <b>${u.name}${accountBadgesHTML(u)}</b>
        <span>${u.email} · ID #${u.id} · joined ${u.joined}${u.warnings ? ' · ' + u.warnings + ' warning' + (u.warnings>1?'s':'') : ''}${u.isOnline ? ' · <span style="color:var(--green);">● online now</span>' : ''} · ${u.device === 'phone' ? '📱 Phone' : u.device === 'computer' ? '💻 Computer' : 'device not set'} · 👥 ${(u.followers||[]).length} followers</span>
      </div>
      <span class="status-pill ${statusClass}">${statusLabel}</span>
    </div>
    <div class="admin-actions">
      <button class="btn-ghost warn-btn" onclick="warnUser(${u.id})">⚠️ Warn</button>
      <div class="suspend-inline">
        <input type="number" min="1" placeholder="Days" id="susp-${u.id}">
        <button onclick="suspendUser(${u.id})">⏳ Suspend</button>
      </div>
      <button class="btn-ghost ban-btn" onclick="banUser(${u.id})">⛔ Ban</button>
      <button class="btn-ghost kick-btn" onclick="kickUser(${u.id})">👢 Kick</button>
      ${u.status !== 'active' ? `<button class="btn-ghost reinstate-btn" onclick="reinstateUser(${u.id})">↩ Reinstate</button>` : ''}
      ${!isDev ? `<button class="btn-ghost verify-btn" onclick="toggleManualVerify(${u.id})">${isAccountVerified(u) ? '✕ Revoke verified' : '✓ Verify'}</button>` : ''}
    </div>
  </div>`;
}

function toggleManualVerify(id){
  const u = findUser(id); if(!u) return;
  const currentlyVerified = isAccountVerified(u);
  if(currentlyVerified){
    u.manuallyVerified = false;
    u.revokedVerification = true;
  } else {
    u.manuallyVerified = true;
    u.revokedVerification = false;
  }
  saveToStorage();
  syncUserRecord(u);
  refreshAdminResults();
  showToast(currentlyVerified ? `${u.name}'s verified status was removed` : `✓ ${u.name} is now verified`);
}

function publishAnnouncement(){
  const title = document.getElementById('annTitle').value.trim();
  const body = document.getElementById('annBody').value.trim();
  if(!title || !body){ showToast('Add a title and message to publish.'); return; }
  state.announcements.push({ id: Date.now(), title, body, at: Date.now() });
  saveToStorage();
  showToast('Announcement published to every Inbox');
  showPage('admin');
  buildTabs();
}

function runAdminSearch(v){ state.adminSearchQuery = v; showPage('admin'); }

function filterAdminLive(v){
  state.adminSearchQuery = v;
  const results = getFilteredUsers();
  document.getElementById('adminResults').innerHTML = results.length ? results.map(renderAdminUserCard).join('') : `<div class="empty-note">No users match this search or filter.</div>`;
}

function setAdminFilter(filterId){
  state.adminStatusFilter = filterId;
  showPage('admin');
}

function refreshAdminResults(){
  showPage('admin'); // re-render so the stat counts and filter chips stay accurate too
}

function warnUser(id){
  const u = findUser(id); if(!u) return;
  u.warnings = (u.warnings || 0) + 1;
  if(u.status === 'active') u.status = 'warned';
  saveToStorage();
  syncUserRecord(u);
  refreshAdminResults();
  showToast(`⚠️ ${u.name} has been warned`);
}

function suspendUser(id){
  const days = Number(document.getElementById('susp-'+id).value);
  if(!days || days <= 0){ shakeField('susp-'+id); return; }
  const u = findUser(id); if(!u) return;
  u.status = 'suspended'; u.suspendDays = days; u.suspendedAt = Date.now();
  saveToStorage();
  syncUserRecord(u);
  refreshAdminResults();
  showToast(`⏳ ${u.name} suspended for ${days} day${days>1?'s':''}`);
  if(u.email.toLowerCase() === state.user.email.toLowerCase()){
    u.isOnline = false; saveToStorage();
    setTimeout(()=>forceExitToStatusScreen(u), 700);
  }
}

function banUser(id){
  const u = findUser(id); if(!u) return;
  u.status = 'banned';
  saveToStorage();
  syncUserRecord(u);
  refreshAdminResults();
  showToast(`⛔ ${u.name} has been banned`);
  if(u.email.toLowerCase() === state.user.email.toLowerCase()){
    u.isOnline = false; saveToStorage();
    setTimeout(()=>forceExitToStatusScreen(u), 700);
  }
}

function kickUser(id){
  const u = findUser(id); if(!u) return;
  refreshAdminResults();
  showToast(`👢 ${u.name} was kicked from their session`);
  if(u.email.toLowerCase() === state.user.email.toLowerCase()) setTimeout(signOut, 400);
}

function reinstateUser(id){
  const u = findUser(id); if(!u) return;
  u.status = 'active'; u.suspendDays = null; u.suspendedAt = null; u.warnings = 0;
  saveToStorage();
  syncUserRecord(u);
  refreshAdminResults();
  showToast(`↩ ${u.name} has been reinstated to active`);
}

/* ============================================================
   AVATAR MENU / TOAST
============================================================ */
function toggleAvatarMenu(){ document.getElementById('avatarDropdown').classList.toggle('hidden'); }
document.addEventListener('click', (e)=>{ if(!e.target.closest('.avatar-menu')) document.getElementById('avatarDropdown')?.classList.add('hidden'); });

function showToast(text){
  const t = document.getElementById('toast');
  document.getElementById('toastText').textContent = text;
  t.classList.add('show');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(()=>t.classList.remove('show'), 3200);
}

/* ============================================================
   NOVA AI — tries a live Claude call, and always has a useful
   local fallback so Nova never just dead-ends with an error.
   (See the code comment further down for why the live call can fail.)
============================================================ */
/* ============================================================
   NOVA QUICK TOUR — an interactive step-through walkthrough with
   video-player-style controls (progress bar, play/pause). It is
   NOT a recorded video file — there's no way to generate one here —
   so it's labeled plainly as an interactive walkthrough.
============================================================ */
const TUTORIAL_STEPS = [
  { icon:'🛍️', title:'Browse & buy', body:"Explore listings by category from the top nav, or check Home for fresh finds. Tap Buy now for an instant purchase, or Make an offer to negotiate." },
  { icon:'📦', title:'List an item', body:'Hit "+ List an item" anywhere. Add a title, model/SKU, price, condition, and a photo — it publishes straight to that category.' },
  { icon:'💳', title:'Fees & payouts', body:"NovaCore takes a small fee per sale — 8% on Basic, down to 3% on Business. Connect a payout method under Payments to cash out." },
  { icon:'📝', title:'Posts', body:"Share text, a photo, or a video in Posts. Like, comment, and share what others post — every post shows real view, like, comment, and share counts." },
  { icon:'🎬', title:'Edit your posts', body:"Tap ✏️ Edit on a photo or video — before or after posting — to drop a caption right onto it and drag it wherever you want, plus pick a filter (B&W, Warm, Cool, Vivid)." },
  { icon:'👥', title:'Profiles & followers', body:"Tap anyone's name or photo to open their profile — their posts, followers, and following. Follow the creators you want to see more from." },
  { icon:'✓', title:'Get verified', body:"Verification unlocks once your posts hit 1,000 likes and you have 150 followers. Once it's unlocked, confirm your email and fill out a short survey — a developer reviews every application by hand." },
  { icon:'🎟️', title:'Coupons', body:'Got a code? Enter it in the Coupons tab to redeem it. Some coupons are announced in your Inbox — others only work if someone shares the code with you directly.' },
  { icon:'💬', title:'Message & ask Nova', body:'Message a seller directly about an item, or send someone a post you liked. Open Nova AI anytime for pricing help or a fair-offer suggestion.' },
  { icon:'🛡️', title:'Stay safe', body:"Keep payments on NovaCore. Report anything that breaks the rules right from its ⋯ menu, and contact support from Settings if something goes wrong — we'll do our best to help make it right." },
];

let tutorialStep = 0;
let tutorialPlaying = false;
let tutorialTimer = null;

function openTutorialModal(){
  tutorialStep = 0;
  tutorialPlaying = false;
  clearInterval(tutorialTimer);
  renderTutorialStep();
  document.getElementById('tutorialModalOverlay').classList.remove('hidden');
}

function closeTutorial(){
  clearInterval(tutorialTimer);
  tutorialPlaying = false;
  document.getElementById('tutorialModalOverlay').classList.add('hidden');
}

function renderTutorialStep(){
  const s = TUTORIAL_STEPS[tutorialStep];
  const pct = Math.round(((tutorialStep+1) / TUTORIAL_STEPS.length) * 100);
  document.getElementById('tutorialModalCard').innerHTML = `
    <button class="close-x" onclick="closeTutorial()">&times;</button>
    <div class="tutorial-eyebrow">NOVACORE QUICK TOUR · interactive walkthrough</div>
    <div class="tutorial-stage">
      <div class="tutorial-ic">${s.icon}</div>
      <h3>${s.title}</h3>
      <p>${s.body}</p>
    </div>
    <div class="tutorial-progress"><div class="tutorial-progress-fill" style="width:${pct}%"></div></div>
    <div class="tutorial-controls">
      <button class="btn-ghost" onclick="tutorialPrev()" ${tutorialStep===0 ? 'disabled' : ''}>◀ Back</button>
      <button class="tutorial-play-btn" onclick="toggleTutorialPlay()" title="${tutorialPlaying ? 'Pause' : 'Play'}">${tutorialPlaying ? '⏸' : '▶'}</button>
      <button class="btn-ghost" onclick="tutorialNext()">${tutorialStep === TUTORIAL_STEPS.length-1 ? 'Done' : 'Next ▶'}</button>
    </div>
    <div class="tutorial-dots">${TUTORIAL_STEPS.map((_,i)=>`<span class="tutorial-dot ${i===tutorialStep?'active':''}"></span>`).join('')}</div>
  `;
}

function tutorialNext(){
  if(tutorialStep < TUTORIAL_STEPS.length - 1){ tutorialStep++; renderTutorialStep(); }
  else closeTutorial();
}
function tutorialPrev(){
  if(tutorialStep > 0){ tutorialStep--; renderTutorialStep(); }
}
function toggleTutorialPlay(){
  tutorialPlaying = !tutorialPlaying;
  clearInterval(tutorialTimer);
  if(tutorialPlaying){
    tutorialTimer = setInterval(()=>{
      if(tutorialStep < TUTORIAL_STEPS.length - 1){ tutorialStep++; renderTutorialStep(); }
      else { tutorialPlaying = false; clearInterval(tutorialTimer); renderTutorialStep(); }
    }, 4000);
  }
  renderTutorialStep();
}

let aiHistory = [];

function toggleAI(open){ document.getElementById('aiPanel').classList.toggle('open', open); }

function seedAIWelcome(){
  const box = document.getElementById('aiMessages');
  box.innerHTML = '';
  addAIBubble('assistant', `Hey ${state.user.name.split(' ')[0] || 'there'}! I'm Nova, your NovaCore shopping assistant. I can help you price a listing, decide on an offer, understand payouts and fees, or just find something good to buy. What's on your mind?`);
}

function addAIBubble(role, text, opts){
  opts = opts || {};
  const box = document.getElementById('aiMessages');
  const time = new Date().toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
  const row = document.createElement('div');
  row.className = 'msg-row ' + role;
  row.innerHTML = `
    ${role === 'assistant' ? '<div class="msg-avatar bot"><div class="nova-mark"><svg viewBox="0 0 44 44"><circle cx="22" cy="22" r="9" fill="url(#novaCoreGlow)"/></svg></div></div>' : ''}
    <div class="msg-col">
      <div class="msg ${role}"><span class="msg-text"></span></div>
      <div class="msg-time">${time}</div>
    </div>
    ${role === 'user' ? `<div class="msg-avatar user">${(state.user.initials || 'U')}</div>` : ''}
  `;
  box.appendChild(row);
  box.scrollTop = box.scrollHeight;
  const textEl = row.querySelector('.msg-text');
  if(role === 'assistant' && !opts.instant){
    typewriterText(textEl, text, box);
  } else {
    textEl.textContent = text;
  }
  return row;
}

function typewriterText(el, text, scrollBox){
  let i = 0;
  const speed = text.length > 240 ? 4 : 13;
  (function step(){
    el.textContent = text.slice(0, i);
    if(scrollBox) scrollBox.scrollTop = scrollBox.scrollHeight;
    i++;
    if(i <= text.length) setTimeout(step, speed);
  })();
}

function sendQuickPrompt(text){
  toggleAI(true);
  document.getElementById('aiInputBox').value = text;
  sendAIMessage();
}

// A small rule-based Nova that always has something useful to say, grounded in the
// app's real state (current plan, fee rates, listings). Used whenever the live API
// call isn't reachable — see note in sendAIMessage().
function generateLocalNovaReply(text){
  const t = text.toLowerCase();
  const feePct = Math.round((FEE_RATES[state.currentPlan] ?? FEE_RATES.basic) * 100);
  const CATS_LIST = 'Games, Shoes, Clothing, Jewelry, Electronics, and Furniture';

  // scam / fraud / order-gone-wrong reports — handle this before anything else
  if(t.includes('scam') || t.includes('fraud') || t.includes('ripped off') || t.includes('rip off') || t.includes('stolen') || t.includes('never showed up') || t.includes('never arrived') || t.includes("didn't get") || t.includes('did not get') || t.includes("didn't receive") || t.includes('did not receive') || t.includes('not receive') || t.includes('never received') || t.includes('never paid') || t.includes("wasn't paid") || t.includes('was not paid')){
    return `I'm sorry that happened. Go to Settings → Contact NovaCore support and give us your order details — the item, the other person involved, and what happened. We will do the best we can to help you get your money back or your item back. We can't promise every case can be fully resolved, but we'll work hard on it.`;
  }

  // your own balance / earnings / stats — grounded in real current state, not made up
  if(t.includes('balance') || t.includes('how much have i') || t.includes('how much did i') || t.includes('my earnings') || t.includes('how am i doing') || t.includes('my sales') || t.includes('my stats')){
    return `Right now you've got $${state.balance.available.toLocaleString(undefined,{minimumFractionDigits:2})} available, ${state.stats.totalSales} sale${state.stats.totalSales===1?'':'s'} and ${state.stats.totalPurchases} purchase${state.stats.totalPurchases===1?'':'s'} lifetime, and $${state.stats.totalEarned.toLocaleString(undefined,{minimumFractionDigits:2})} earned total. Full breakdown's on the My Sales page if you want the month-by-month chart too.`;
  }

  // pricing / fair offer questions, optionally about a specific listing
  const mentioned = LISTINGS.find(i => t.includes(i.title.toLowerCase().split(' ')[0].toLowerCase()) && t.includes(i.title.toLowerCase().split(' ').slice(-1)[0]));
  if(t.includes('offer') || t.includes('fair') || t.includes('negotiat') || t.includes('counter')){
    if(mentioned){
      const low = Math.round(mentioned.price * 0.85);
      const high = Math.round(mentioned.price * 0.93);
      return `For the ${mentioned.title} (listed at $${mentioned.price.toLocaleString()}, condition: ${mentioned.cond}), a reasonable opening offer is usually $${low.toLocaleString()}–$${high.toLocaleString()} — enough of a discount to be worth the seller's time, but not so low it reads as a lowball. Mention the model number and condition in your message, and be ready to meet closer to asking if they counter.`;
    }
    return `For any listing, a fair opening offer is typically 7–15% below the asking price — closer to 15% if the condition listing is "Good" or "Fair," closer to 7% for "Like New" or "New." Reference the model/SKU in your message so the seller knows you've actually looked at the details, and expect one round of back-and-forth before landing somewhere in the middle.`;
  }

  // which plan should I pick
  if(t.includes('which plan') || t.includes('what plan') || t.includes('should i upgrade') || t.includes('worth upgrading') || t.includes('worth it')){
    return `Depends on your volume. Basic ($0/mo, 8% fee) makes sense if you're only selling occasionally — no monthly cost, you just keep a bit less per sale. Pro ($9.99/mo, 5% fee, 1–2 day payouts) usually pays for itself once you're selling more than about $200–250/month, since the fee savings cover the subscription. Business ($29.99/mo, 3% fee, instant payouts) is for people selling regularly at higher volume where the instant payouts and bulk tools actually matter. You're currently on ${state.currentPlan[0].toUpperCase()+state.currentPlan.slice(1)}.`;
  }

  // fees / payouts / plans
  if(t.includes('fee') || t.includes('payout') || t.includes('plan') || t.includes('earn')){
    return `You're currently on the ${state.currentPlan[0].toUpperCase()+state.currentPlan.slice(1)} plan, so NovaCore takes a ${feePct}% fee on each sale — sell something for $100 and you'd keep $${(100*(1-feePct/100)).toFixed(2)}. Basic is $0/mo at 8%, Pro is $9.99/mo at 5% with 1–2 day payouts, and Business is $29.99/mo at 3% with instant payouts. Payouts go to whichever method you've connected under Payments — Apple Pay, Cash App, card, or bank.`;
  }

  // photo tips
  if(t.includes('photo') || t.includes('picture') || t.includes('image')){
    return `Good listing photos: natural light (near a window beats overhead lighting), a plain background so the item is the focus, and one shot showing any flaws up front — buyers trust that more than a suspiciously perfect photo. Multiple angles help too, though this version of NovaCore takes one photo per listing.`;
  }

  // category-specific pricing guidance
  const CAT_PRICE_TIPS = {
    games: "For consoles and games, condition and completeness drive price a lot — sealed/new can go for well above a loose cartridge or disc, and a working original box adds real value for collectible titles.",
    shoes: "For shoes, size and deadstock status matter most — never-worn with tags/original box holds close to retail for hyped releases, while worn condition (even lightly) drops the price noticeably.",
    clothing: "For clothing, brand, size, and fabric condition are the big factors — check for stains, stretching, or fading, and mention them upfront since buyers will notice in photos anyway.",
    jewelry: "For jewelry, be specific about material (14K vs 18K gold, carat weight for stones) and whether you have an authentication card or appraisal — that documentation meaningfully increases buyer trust and price.",
    electronics: "For electronics, battery health/cycle count, storage size, and whether it's unlocked/carrier-free all move the price — always mention those specifics.",
    furniture: "For furniture, mention exact dimensions and whether it's assembled or flat-pack, plus any structural wear (not just cosmetic) — buyers factor in the hassle of moving it, so local pickup vs shipping matters too.",
  };
  const catMentioned = Object.keys(CAT_PRICE_TIPS).find(c => t.includes(c) || t.includes(c.slice(0,-1)));
  if(catMentioned && (t.includes('price') || t.includes('worth') || t.includes('how much'))){
    return CAT_PRICE_TIPS[catMentioned];
  }

  // listing description help
  if(t.includes('listing') || t.includes('description') || t.includes('write') || t.includes('sneaker') || t.includes('sell my')){
    return `A good listing description covers four things fast: exact item name + model/SKU, condition and any flaws (be specific — buyers trust honesty), what's included (box, cables, accessories), and why you're selling. For example: "Nike Air Max 97, size 11, deadstock — never worn, tags still attached. Selling because I ordered the wrong size." Want me to draft one for a specific item? Tell me the item, size/model, and condition.`;
  }

  // staying safe / guidelines
  if(t.includes('safe') || t.includes('guideline') || t.includes('avoid getting scammed') || t.includes('is it safe')){
    return `The main things: keep all payment on NovaCore instead of moving to cash/outside apps (that's what actually protects a transaction), get specifics in writing before paying for anything expensive, and trust your gut if a deal or a buyer/seller feels off. Full details are in the Community Guidelines you agreed to when you signed up.`;
  }

  // coupons / inbox
  if(t.includes('coupon') || t.includes('discount') || t.includes('promo') || t.includes('inbox')){
    return `Check your Inbox tab — that's where coupons show up, including a holiday one automatically if a real holiday's coming up soon. Tap Claim on any you want, and you can turn coupon/news alerts on or off in Settings if you don't want the badge notification.`;
  }

  // messages feature
  if(t.includes('message') || t.includes('chat with') || t.includes('contact the seller') || t.includes('contact seller')){
    return `You can message a seller directly from any item's page — there's a "Message [seller]" button on the item details. All your conversations live under the Messages tab.`;
  }

  // account / display name
  if(t.includes('change my name') || t.includes('display name') || t.includes('username')){
    return `Settings → Profile has a Display name field — set it once and it replaces your Gmail-based name everywhere. One catch: once you set it, you can only change it again after 2 real days, so pick something you'll want to keep for a bit.`;
  }

  // finding items / browsing
  if(t.includes('find') || t.includes('recommend') || t.includes('looking for') || t.includes('buy')){
    if(LISTINGS.length === 0){
      return `NovaCore doesn't have any listings yet in this session — nobody's published anything so far. Categories are open across ${CATS_LIST}, so if you're looking to buy, check back once sellers start listing, or be the first to list something yourself.`;
    }
    const cheapest = LISTINGS.reduce((a,b)=> a.price < b.price ? a : b);
    const priciest = LISTINGS.reduce((a,b)=> a.price > b.price ? a : b);
    return `Tell me a category or budget and I can point you in the right direction — right now NovaCore has ${LISTINGS.length} listing${LISTINGS.length===1?'':'s'} across ${CATS_LIST}, ranging from $${cheapest.price.toLocaleString()} (${cheapest.title}) to $${priciest.price.toLocaleString()} (${priciest.title}). What are you in the market for?`;
  }

  // thanks / gratitude
  if(t.includes('thank') || t.includes('thanks') || t.includes('appreciate')){
    return `Anytime! Let me know if anything else comes up — pricing, offers, fees, or a listing you want help writing.`;
  }

  // greeting / smalltalk
  if(t.includes('hi') || t.includes('hello') || t.includes('hey')){
    return `Hey! I can help you price a listing, evaluate an offer, understand fees and payouts, or write a listing description. What do you want to tackle first?`;
  }

  return `I can help with pricing a listing, deciding on a fair offer, understanding NovaCore's fees and payouts, writing a listing description, or navigating coupons and messages — try asking about one of those, or tell me the specific item you're buying or selling and I'll dig in.`;
}

async function sendAIMessage(){
  const input = document.getElementById('aiInputBox');
  const text = input.value.trim();
  if(!text) return;
  input.value = '';
  addAIBubble('user', text, { instant:true });
  aiHistory.push({ role:'user', content:text });

  const box = document.getElementById('aiMessages');
  const typing = document.createElement('div');
  typing.className = 'msg assistant typing';
  typing.innerHTML = '<span class="think-label">Nova is thinking</span><div class="dot"></div><div class="dot"></div><div class="dot"></div>';
  box.appendChild(typing);
  box.scrollTop = box.scrollHeight;

  // WHY THIS SOMETIMES USES THE BASIC LOCAL REPLY INSTEAD OF REAL CLAUDE:
  // Nova now calls this site's own backend at /api/chat (see server/server.js), which holds
  // a real Anthropic API key server-side and forwards the request — that's what actually
  // lets Nova give genuinely smart, real-model answers instead of pattern matching. If you're
  // opening index.html directly as a file, or hosting it somewhere without running that
  // server (or without an API key configured in server/.env), there's nothing at /api/chat to
  // answer, so this falls back to generateLocalNovaReply() below so Nova never just dead-ends.
  // See server/README in the project for setup steps.
  let replyText = null;
  try{
    const systemPrompt = `You are Nova, the built-in AI shopping assistant for NovaCore, an online marketplace where people buy and sell items like games, shoes, clothing, jewelry, electronics, and furniture. You help users: price their listings fairly, decide on fair counter-offers, understand seller fees/payouts/plans (Basic $0/mo 8% fee, Pro $9.99/mo 5% fee, Business $29.99/mo 3% fee), write good listing descriptions, and navigate buying/selling safely. If a user says they've been scammed, ripped off, or an order went wrong (never received an item, never got paid, etc.), respond with empathy, tell them to go to Settings → Contact NovaCore support with their order details, and say NovaCore will do the best it can to help them get their money back or their item back — while being honest that this can't be guaranteed in every case. Be warm, sharp, and concise — a few short sentences or a tight list, not an essay. Never invent fake order numbers or make promises about real money movement.`;

    const response = await fetch("/api/chat", {
      method:"POST",
      headers:{ "Content-Type":"application/json" },
      body: JSON.stringify({
        system: systemPrompt,
        messages: aiHistory
      })
    });

    if(response.ok){
      const data = await response.json();
      if(data && data.content){
        const parsed = data.content.filter(b=>b.type==='text').map(b=>b.text).join('\n').trim();
        if(parsed) replyText = parsed;
      }
    }
  }catch(err){
    // network/CORS/auth failure — expected outside the Claude.ai artifact preview, fall through to local reply
  }

  if(!replyText) replyText = generateLocalNovaReply(text);

  typing.remove();
  addAIBubble('assistant', replyText);
  aiHistory.push({ role:'assistant', content:replyText });
}

document.addEventListener('keydown', (e)=>{
  if(e.key !== 'Escape') return;
  ['itemModalOverlay','listModalOverlay','supportModalOverlay','tutorialModalOverlay','chooserOverlay'].forEach(id=>{
    const el = document.getElementById(id);
    if(el && !el.classList.contains('hidden')) el.classList.add('hidden');
  });
  const dropdown = document.getElementById('avatarDropdown');
  if(dropdown) dropdown.classList.add('hidden');
  if(document.getElementById('aiPanel').classList.contains('open')) toggleAI(false);
});

// Restore anything saved from a previous visit to this browser (listings, accounts,
// moderation status, messages, announcements). Runs once the whole file has loaded.
loadFromStorage();
restoreSession();// NovaCore backend — serves the site AND proxies Nova AI chat requests to the
// real Anthropic API using YOUR OWN API key (kept server-side, never sent to
// the browser). This is what actually makes Nova smart — the old in-browser
// fetch() could never work outside Claude.ai's own preview, no matter how the
// prompt was worded, because there's no API key available in a plain static
// site. Requires Node.js 18+ (for built-in fetch).

require('dotenv').config();
const express = require('express');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');

const app = express();
app.use(express.json({ limit: '2mb' })); // generous limit since chat history can include long messages

// Serve index.html / styles.css / app.js from the parent folder, so the whole
// site works from this one server — just visit http://localhost:3001
app.use(express.static(path.join(__dirname, '..')));

/* ============================================================
   SHARED STATE — users + posts, persisted to a JSON file on this
   server so every visitor sees the same directory and feed, instead
   of each browser only ever seeing its own localStorage copy. This
   is what makes "who's online" and "who posted what" actually mean
   something across different people/devices.
============================================================ */
const DATA_FILE = path.join(__dirname, 'data.json');
const ONLINE_WINDOW_MS = 30 * 1000; // a user counts as online if we heard from them in the last 30s

function loadDB(){
  try{
    const raw = fs.readFileSync(DATA_FILE, 'utf8');
    const parsed = JSON.parse(raw);
    return { users: parsed.users || {}, posts: parsed.posts || [], shareNotices: parsed.shareNotices || [], postReports: parsed.postReports || [] };
  }catch(e){
    return { users: {}, posts: [], shareNotices: [], postReports: [] };
  }
}

let db = loadDB();
let saveTimer = null;
function saveDB(){
  // debounce writes so a burst of requests (likes, heartbeats) doesn't hammer the disk
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    fs.writeFile(DATA_FILE, JSON.stringify(db), (err) => {
      if(err) console.error('Failed to save data.json:', err);
    });
  }, 250);
}

function publicUsers(){
  const now = Date.now();
  return Object.values(db.users).map(u => ({ ...u, isOnline: (now - (u.lastSeen || 0)) < ONLINE_WINDOW_MS }));
}

// GET the full shared directory + feed. The frontend polls this while the app is open so
// everyone's browser converges on the same picture of who's online and what's been posted.
app.get('/api/state', (req, res) => {
  res.json({ users: publicUsers(), posts: db.posts, shareNotices: db.shareNotices, postReports: db.postReports });
});

// Called on sign-in and then every ~12s while signed in, so "online now" reflects reality
// instead of just whatever this one browser happened to see.
app.post('/api/heartbeat', (req, res) => {
  const { email } = req.body || {};
  if(!email) return res.status(400).json({ error: 'Request body must include "email".' });
  const key = email.toLowerCase();
  db.users[key] = { ...(db.users[key] || {}), ...req.body, email, lastSeen: Date.now() };
  saveDB();
  res.json({ ok: true });
});

// Called on sign-out so the person disappears from "online now" immediately, rather than
// waiting out the heartbeat window.
app.post('/api/signout', (req, res) => {
  const { email } = req.body || {};
  if(!email) return res.status(400).json({ error: 'Request body must include "email".' });
  const key = email.toLowerCase();
  if(db.users[key]){ db.users[key].lastSeen = 0; saveDB(); }
  res.json({ ok: true });
});

// Upserts a full user record — used for moderation actions (warn/suspend/ban/verify) and
// follow/unfollow, which change fields beyond what a heartbeat carries.
app.post('/api/users/upsert', (req, res) => {
  const { email } = req.body || {};
  if(!email) return res.status(400).json({ error: 'Request body must include "email".' });
  const key = email.toLowerCase();
  const existingLastSeen = db.users[key] ? db.users[key].lastSeen : 0;
  db.users[key] = { ...(db.users[key] || {}), ...req.body, email, lastSeen: req.body.lastSeen || existingLastSeen };
  saveDB();
  res.json({ ok: true });
});

// Upserts a full post — used for new posts, likes, comments, and shares. The whole object
// is sent each time (small, and simplest to keep consistent with the moderation upsert above).
app.post('/api/posts/upsert', (req, res) => {
  const post = req.body;
  if(!post || !post.id) return res.status(400).json({ error: 'Request body must include an "id".' });
  const idx = db.posts.findIndex(p => p.id === post.id);
  if(idx >= 0) db.posts[idx] = post; else db.posts.unshift(post);
  saveDB();
  res.json({ ok: true });
});

// A share doesn't send a chat message — it just logs a notice for the original author's
// Inbox. Kept server-side too, so it shows up no matter which device the author is on.
app.post('/api/share-notices', (req, res) => {
  const notice = req.body;
  if(!notice || !notice.forEmail) return res.status(400).json({ error: 'Request body must include "forEmail".' });
  db.shareNotices.push(notice);
  saveDB();
  res.json({ ok: true });
});

// Removes a post entirely — used both when someone deletes their own post, and when a
// developer removes a reported one.
app.post('/api/posts/delete', (req, res) => {
  const { id } = req.body || {};
  if(id === undefined) return res.status(400).json({ error: 'Request body must include "id".' });
  db.posts = db.posts.filter(p => p.id !== id);
  saveDB();
  res.json({ ok: true });
});

// Upserts a post report so every developer session sees the same moderation queue,
// regardless of which device reported or which device is reviewing.
app.post('/api/reports/upsert', (req, res) => {
  const report = req.body;
  if(!report || !report.id) return res.status(400).json({ error: 'Request body must include an "id".' });
  const idx = db.postReports.findIndex(r => r.id === report.id);
  if(idx >= 0) db.postReports[idx] = report; else db.postReports.push(report);
  saveDB();
  res.json({ ok: true });
});

app.post('/api/chat', async (req, res) => {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'Missing ANTHROPIC_API_KEY. Copy .env.example to .env and add your real key from console.anthropic.com.'
    });
  }

  const { messages, system } = req.body || {};
  if (!Array.isArray(messages)) {
    return res.status(400).json({ error: 'Request body must include a "messages" array.' });
  }

  try {
    const response = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
        max_tokens: 1000,
        system: system || undefined,
        messages
      })
    });

    const data = await response.json();
    if (!response.ok) {
      console.error('Anthropic API error:', data);
      return res.status(response.status).json(data);
    }
    res.json(data);
  } catch (err) {
    console.error('Server error reaching Anthropic:', err);
    res.status(502).json({ error: 'Could not reach the Anthropic API from the server.' });
  }
});

const PORT = process.env.PORT || 3001;

// Real email sending, using Resend (https://resend.com) — a transactional email API with
// a generous free tier and no SMTP setup. This is what actually lets NovaCore deliver a
// verification code to a real inbox instead of just showing it on screen. Just like the
// Anthropic key above, this API key stays server-side and is never sent to the browser.
// Shared by /api/send-email and /api/request-otp below — returns true/false rather than
// throwing, since callers need to keep working (with an on-screen fallback) even when
// Resend isn't configured or the request fails.
async function sendEmailViaResend(to, subject, text){
  const apiKey = process.env.RESEND_API_KEY;
  if(!apiKey) return false;
  try{
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${apiKey}` },
      body: JSON.stringify({
        from: process.env.RESEND_FROM || 'NovaCore <onboarding@resend.dev>',
        to: [to], subject, text
      })
    });
    if(!response.ok){
      const data = await response.json().catch(()=>({}));
      console.error('Resend API error:', data);
      return false;
    }
    return true;
  }catch(err){
    console.error('Server error reaching Resend:', err);
    return false;
  }
}

app.post('/api/send-email', async (req, res) => {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    return res.status(500).json({
      error: 'Missing RESEND_API_KEY. Sign up free at resend.com, verify a sending domain (or use their onboarding@resend.dev test address), and add the key to .env.'
    });
  }

  const { to, subject, text } = req.body || {};
  if (!to || !subject || !text) {
    return res.status(400).json({ error: 'Request body must include "to", "subject", and "text".' });
  }

  const sent = await sendEmailViaResend(to, subject, text);
  if(!sent) return res.status(502).json({ error: 'Could not send the email via Resend.' });
  res.json({ ok: true });
});

/* ============================================================
   REAL ONE-TIME PASSWORDS (OTP) — the code is generated and checked
   here on the server, not in the browser. The frontend never sees
   the code at all when email sending actually works; it only falls
   back to showing the code on-screen when there's no way to email
   it (no RESEND_API_KEY configured), so the demo still works.
============================================================ */
const otpStore = {};       // { [email]: { code, expires, attempts } } — swap for a real DB in production
const otpRequestLog = {};  // { [email]: [timestamps] } — basic per-email rate limiting
const OTP_EXPIRY_MS = 5 * 60 * 1000;            // codes are only good for 5 minutes
const OTP_MAX_ATTEMPTS = 5;                      // wrong guesses allowed before the code is burned
const OTP_MAX_REQUESTS_PER_WINDOW = 5;           // new codes allowed per email...
const OTP_REQUEST_WINDOW_MS = 10 * 60 * 1000;    // ...per this many minutes

function generateOTP(){
  return crypto.randomInt(100000, 999999).toString(); // crypto-secure, unlike Math.random()
}

app.post('/api/request-otp', async (req, res) => {
  const { email, subject } = req.body || {};
  if(!email) return res.status(400).json({ error: 'Request body must include "email".' });
  const key = email.toLowerCase();
  const now = Date.now();

  otpRequestLog[key] = (otpRequestLog[key] || []).filter(t => now - t < OTP_REQUEST_WINDOW_MS);
  if(otpRequestLog[key].length >= OTP_MAX_REQUESTS_PER_WINDOW){
    return res.status(429).json({ error: 'Too many codes requested for this email — wait a bit and try again.' });
  }
  otpRequestLog[key].push(now);

  const code = generateOTP();
  otpStore[key] = { code, expires: now + OTP_EXPIRY_MS, attempts: 0 };

  const emailed = await sendEmailViaResend(
    email,
    subject || 'Your NovaCore verification code',
    `Your NovaCore verification code is: ${code}\n\nThis code expires in 5 minutes.`
  );

  // Only hand the code back to the browser when it truly couldn't be emailed — with
  // Resend configured, this branch never fires and the code stays server-side only.
  res.json({ ok: true, emailed, devCode: emailed ? undefined : code });
});

app.post('/api/verify-otp', (req, res) => {
  const { email, code } = req.body || {};
  if(!email || !code) return res.status(400).json({ error: 'Request body must include "email" and "code".' });
  const key = email.toLowerCase();
  const entry = otpStore[key];

  if(!entry) return res.status(400).json({ ok:false, error: 'No code was requested for this email — request a new one.' });
  if(Date.now() > entry.expires){ delete otpStore[key]; return res.status(400).json({ ok:false, error: 'That code expired — request a new one.' }); }

  entry.attempts++;
  if(entry.attempts > OTP_MAX_ATTEMPTS){ delete otpStore[key]; return res.status(429).json({ ok:false, error: 'Too many incorrect attempts — request a new code.' }); }

  if(entry.code !== String(code).trim()){
    return res.status(400).json({ ok:false, error: 'Incorrect code.' });
  }
  delete otpStore[key]; // one-time use — can't be replayed
  res.json({ ok: true });
});

// Real SMS sending, using Twilio (https://twilio.com) — unlike email, this is NOT free
// (roughly $0.0079/text in the US, plus a small monthly fee to rent the sending number).
// The Account SID and Auth Token stay server-side, same reasoning as the keys above.
app.post('/api/send-sms', async (req, res) => {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  const fromNumber = process.env.TWILIO_FROM_NUMBER;
  if (!sid || !token || !fromNumber) {
    return res.status(500).json({
      error: 'Missing TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, or TWILIO_FROM_NUMBER. Sign up at twilio.com, buy a number, and add all three to .env.'
    });
  }

  const { to, body } = req.body || {};
  if (!to || !body) {
    return res.status(400).json({ error: 'Request body must include "to" and "body".' });
  }

  try {
    const params = new URLSearchParams({ To: to, From: fromNumber, Body: body });
    const response = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Authorization': 'Basic ' + Buffer.from(`${sid}:${token}`).toString('base64')
      },
      body: params
    });

    const data = await response.json();
    if (!response.ok) {
      console.error('Twilio API error:', data);
      return res.status(response.status).json(data);
    }
    res.json(data);
  } catch (err) {
    console.error('Server error reaching Twilio:', err);
    res.status(502).json({ error: 'Could not reach Twilio from the server.' });
  }
});

app.listen(PORT, () => {
  console.log(`NovaCore is running at http://localhost:${PORT}`);
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn('⚠️  No ANTHROPIC_API_KEY set — Nova AI will fall back to its basic local replies. See .env.example.');
  }
  if (!process.env.RESEND_API_KEY) {
    console.warn('⚠️  No RESEND_API_KEY set — verification codes will only show on screen, not send to a real inbox. See .env.example.');
  }
  if (!process.env.TWILIO_ACCOUNT_SID || !process.env.TWILIO_AUTH_TOKEN || !process.env.TWILIO_FROM_NUMBER) {
    console.warn('⚠️  Twilio not fully configured — phone verification codes will only show on screen, not send as a real text. See .env.example.');
  }
});