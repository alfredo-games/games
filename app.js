// Alfredo Games frontend. Configure Supabase in CONFIG below before publishing.
const CONFIG = {
  SUPABASE_URL: "PASTE_YOUR_SUPABASE_PROJECT_URL_HERE",
  SUPABASE_ANON_KEY: "PASTE_YOUR_SUPABASE_ANON_KEY_HERE"
};
const configured = CONFIG.SUPABASE_URL.startsWith("https://") && !CONFIG.SUPABASE_URL.includes("PASTE_") && !CONFIG.SUPABASE_ANON_KEY.includes("PASTE_");
const db = configured ? window.supabase.createClient(CONFIG.SUPABASE_URL, CONFIG.SUPABASE_ANON_KEY) : null;
let currentUser = null, currentProfile = null, games = [], authMode = "signin", activeGame = null, chatChannel = null;
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const toast = msg => { $("toast").textContent=msg; $("toast").classList.add("show"); setTimeout(()=>$("toast").classList.remove("show"),2600); };
const canManage = () => ["owner","admin"].includes(currentProfile?.role);
const canModerate = () => ["owner","admin","moderator"].includes(currentProfile?.role);
function showView(view){
  ["home","games","popular","recent","chat","staff"].forEach(v=>{const el=$(v+"-section"); if(el) el.hidden = v!==view;});
  $("hero").hidden = view!=="home";
  $("home-section").hidden = view!=="home";
  $("page-label").textContent=view.toUpperCase();
  document.querySelectorAll(".nav-link").forEach(b=>b.classList.toggle("active",b.dataset.view===view));
  if(view==="staff" && !canManage()) showView("home");
}
document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>showView(b.dataset.view)));
$("theme-button").onclick=()=>document.body.classList.toggle("light");
document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>$(b.dataset.close).close());
$("auth-open").onclick=()=>{ $("auth-dialog").showModal(); };
$("auth-toggle").onclick=()=>{authMode=authMode==="signin"?"signup":"signin";$("auth-title").textContent=authMode==="signin"?"Sign in":"Create account";$("auth-submit").textContent=authMode==="signin"?"Sign in":"Create account";$("auth-toggle").textContent=authMode==="signin"?"Need an account? Sign up":"Already registered? Sign in";};
$("staff-link").onclick=()=>showView("staff");
function gameCard(g){
 const rating=g.rating_average ? `★ ${Number(g.rating_average).toFixed(1)}` : "☆ New";
 return `<article class="game-card" data-game="${esc(g.id)}"><div class="game-cover" style="--c1:${g.color1||"#293c57"};--c2:${g.color2||"#18243b"}">${esc(g.emoji||"🎮")}</div><div class="game-info"><h3>${esc(g.title)}</h3><div class="game-meta"><span>${esc(g.category)}</span><span>${rating}</span></div><span class="tag">${esc(g.tag||"COMMUNITY PICK")}</span></div></article>`;
}
function renderGrid(target, list){$(target).innerHTML=list.length?list.map(gameCard).join(""):'<div class="empty-state">No games match that filter.</div>';$(target).querySelectorAll("[data-game]").forEach(card=>card.onclick=()=>openGame(card.dataset.game));}
function localCatalog(){return window.GAME_CATALOG.map(g=>({...g, id:String(g.id), source:"local"}));}
async function loadGames(){
 games=localCatalog();
 if(db){const {data,error}=await db.from("games").select("*").eq("is_active",true).order("created_at",{ascending:false});if(!error&&data?.length)games=data.map(g=>({...g,source:"db"}));}
 $("game-count").textContent=`${games.length} games in the library`;
 const categories=[...new Set(games.map(g=>g.category))].sort();
 $("category-filter").innerHTML='<option value="all">All categories</option>'+categories.map(c=>`<option>${esc(c)}</option>`).join("");
 renderGrid("featured-grid",games.filter(g=>g.featured).slice(0,8));
 renderGrid("all-grid",games);
 renderGrid("popular-grid",[...games].sort((a,b)=>(b.rating_average||0)-(a.rating_average||0)).slice(0,12));
 renderGrid("recent-grid",games.slice(0,12));
}
function filterGames(){
 const q=$("search-input").value.toLowerCase(),cat=$("category-filter").value,sort=$("sort-filter").value;
 let list=games.filter(g=>(g.title+" "+g.category+" "+(g.description||"")).toLowerCase().includes(q)&&(cat==="all"||g.category===cat));
 if(sort==="name")list.sort((a,b)=>a.title.localeCompare(b.title));
 if(sort==="rating")list.sort((a,b)=>(b.rating_average||0)-(a.rating_average||0));
 if(sort==="newest")list.sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
 renderGrid("all-grid",list);
}
["search-input","category-filter","sort-filter"].forEach(id=>$(id).addEventListener(id==="search-input"?"input":"change",filterGames));
async function openGame(id){
 activeGame=games.find(g=>String(g.id)===String(id));if(!activeGame)return;
 const url=activeGame.url||"";
 $("game-detail").innerHTML=`<div class="eyebrow">${esc(activeGame.category||"GAME")}</div><div class="game-detail-cover" style="background:linear-gradient(135deg,${activeGame.color1||"#293c57"},${activeGame.color2||"#18243b"})">${esc(activeGame.emoji||"🎮")}</div><h2>${esc(activeGame.title)}</h2><p class="muted">${esc(activeGame.description||"Community game listing.")}</p><div class="vote-row"><button class="vote-button" id="upvote">▲ Like</button><button class="vote-button" id="downvote">▼ Dislike</button><span class="muted" id="vote-count"></span></div>${url?`<a class="primary-button" href="${esc(url)}" target="_blank" rel="noopener noreferrer">Open game ↗</a>`:'<p class="tiny muted">This starter listing needs a verified playable URL. An administrator can add one in the staff dashboard.</p>'}<h3>Comments</h3><div id="comments" class="comment-list"><div class="empty-state">Loading comments…</div></div><form id="comment-form" class="comment-form"><input id="comment-input" maxlength="1000" placeholder="Add a comment…" required><button class="primary-button">Post</button></form>`;
 $("game-dialog").showModal();
 $("upvote").onclick=()=>vote(1);$("downvote").onclick=()=>vote(-1);
 $("comment-form").onsubmit=postComment;
 await loadComments();
}
async function vote(value){
 if(!currentUser)return toast("Sign in to vote.");
 if(!activeGame||activeGame.source!=="db")return toast("Voting is enabled for database game listings. Add this game in the staff dashboard first.");
 const {error}=await db.from("game_votes").upsert({game_id:activeGame.id,user_id:currentUser.id,value},{onConflict:"game_id,user_id"});
 if(error)toast(error.message);else toast("Vote saved.");
}
async function loadComments(){
 const box=$("comments");if(!db||activeGame.source!=="db"){box.innerHTML='<div class="empty-state">Comments become available when this game is added to your database.</div>';return;}
 const {data,error}=await db.from("game_comments").select("id,body,created_at,profiles(username,tag,role)").eq("game_id",activeGame.id).eq("is_hidden",false).order("created_at",{ascending:false}).limit(50);
 if(error){box.innerHTML='<div class="empty-state">Could not load comments.</div>';return;}
 box.innerHTML=data.length?data.map(c=>`<div class="comment"><small>${esc(c.profiles?.tag||c.profiles?.role||"MEMBER")} · ${esc(c.profiles?.username||"Player")}</small>${esc(c.body)}${canModerate()?` <button class="text-button" data-hide="${c.id}">Hide</button>`:""}</div>`).join(""):'<div class="empty-state">Be the first to comment.</div>';
 box.querySelectorAll("[data-hide]").forEach(b=>b.onclick=async()=>{const {error}=await db.from("game_comments").update({is_hidden:true}).eq("id",b.dataset.hide);if(error)toast(error.message);else loadComments();});
}
async function postComment(e){e.preventDefault();if(!currentUser)return toast("Sign in to comment.");if(!db||activeGame.source!=="db")return toast("Comments require a database game listing.");const body=$("comment-input").value.trim();if(!body)return;const {error}=await db.from("game_comments").insert({game_id:activeGame.id,user_id:currentUser.id,body});if(error)toast(error.message);else{$("comment-input").value="";loadComments();}}
async function refreshProfile(){
 if(!db||!currentUser){currentProfile=null;updateAuthUI();return;}
 const {data}=await db.from("profiles").select("*").eq("id",currentUser.id).single();currentProfile=data;updateAuthUI();
}
function updateAuthUI(){
 $("auth-open").textContent=currentUser?(currentProfile?.username||currentUser.email.split("@")[0]):"Sign in";
 $("staff-link").hidden=!canManage();
}
$("auth-form").onsubmit=async e=>{
 e.preventDefault();if(!db)return toast("Set up Supabase first — see README.md.");
 const email=$("auth-email").value,password=$("auth-password").value;
 const result=authMode==="signin"?await db.auth.signInWithPassword({email,password}):await db.auth.signUp({email,password});
 if(result.error)toast(result.error.message);else{toast(authMode==="signin"?"Signed in.":"Account created. Check your email if confirmation is enabled.");if(authMode==="signin")$("auth-dialog").close();}
};
async function initAuth(){
 if(!db){$("connection-label").textContent="Demo mode · setup needed";$("auth-open").onclick=()=>toast("Connect Supabase using README.md to enable accounts.");return;}
 $("connection-label").textContent="Connected";
 const {data}=await db.auth.getSession();currentUser=data.session?.user||null;await refreshProfile();
 db.auth.onAuthStateChange(async(_event,session)=>{currentUser=session?.user||null;await refreshProfile();});
}
$("chat-form").onsubmit=async e=>{
 e.preventDefault();if(!currentUser)return toast("Sign in to chat.");const body=$("chat-input").value.trim();if(!body)return;
 const {error}=await db.from("chat_messages").insert({user_id:currentUser.id,body});if(error)toast(error.message);else $("chat-input").value="";
};
async function loadChat(){
 if(!db){$("chat-messages").innerHTML='<div class="empty-state">Connect Supabase to enable community chat.</div>';return;}
 const {data,error}=await db.from("chat_messages").select("id,body,created_at,profiles(username,tag,role)").eq("is_hidden",false).order("created_at",{ascending:true}).limit(100);
 if(error){$("chat-messages").innerHTML='<div class="empty-state">Chat could not load.</div>';return;}
 $("chat-messages").innerHTML=data.map(m=>`<div class="chat-message"><div class="who">${esc(m.profiles?.tag||m.profiles?.role||"MEMBER")} · ${esc(m.profiles?.username||"Player")}</div><p>${esc(m.body)}</p></div>`).join("")||'<div class="empty-state">No messages yet. Start the conversation.</div>';
 $("chat-messages").scrollTop=$("chat-messages").scrollHeight;
}
$("role-form").onsubmit=async e=>{
 e.preventDefault();if(!canManage())return toast("Not authorized.");
 const {error}=await db.rpc("owner_set_member_role",{target_user_id:$("role-user-id").value.trim(),new_role:$("role-select").value,new_tag:$("role-tag").value.trim()||null});
 if(error)toast(error.message);else toast("Member role and tag updated.");
};
$("game-form").onsubmit=async e=>{
 e.preventDefault();if(!canManage())return toast("Not authorized.");
 const {error}=await db.from("games").insert({title:$("new-title").value.trim(),category:$("new-category").value.trim(),url:$("new-url").value.trim(),description:$("new-description").value.trim(),created_by:currentUser.id});
 if(error)toast(error.message);else{toast("Game added.");e.target.reset();await loadGames();}
};
$("staff-link").hidden=true;
(async()=>{await initAuth();await loadGames();await loadChat();if(db){db.channel("public-chat").on("postgres_changes",{event:"INSERT",schema:"public",table:"chat_messages"},()=>loadChat()).subscribe();}})();
