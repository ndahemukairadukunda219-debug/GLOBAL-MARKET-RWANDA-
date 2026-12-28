
const SUPABASE_URL = "https://qdcwqngzjsthykvqhzvf.supabase.co";
const SUPABASE_KEY = "sb_publishable_4-AtXVLFryTjT6rAn1X4tw_F8jocL4w";

let db;
let currentUser = null;
let products = [];
let notificationRefreshTimer = null;
// Preserve the original public login/register forms before the account panel is replaced by the dashboard.
let initialAccountMarkup = document.getElementById("account")?.innerHTML || "";

// Record anonymous page visits without collecting names, emails, or phone numbers.
function recordWebsiteVisit() {
  try {
    let visitorKey = localStorage.getItem('gmr_visitor_key');
    if (!visitorKey) {
      visitorKey = window.crypto?.randomUUID ? window.crypto.randomUUID() : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === 'x' ? r : (r & 3 | 8)).toString(16); });
      localStorage.setItem('gmr_visitor_key', visitorKey);
    }
    db.from('gmr_website_visits').insert({ visitor_key: visitorKey, page_path: location.pathname || '/' }).then(({ error }) => { if (error) console.warn('Website analytics:', error.message); });
  } catch (error) { console.warn('Website analytics unavailable:', error.message); }
}

async function getWebsiteAnalytics() {
  const visits = [];
  let from = 0;
  while (true) {
    const { data, error } = await db.from('gmr_website_visits')
      .select('visitor_key,visited_at')
      .range(from, from + 999);
    if (error) return { error };
    visits.push(...(data || []));
    if (!data || data.length < 1000) break;
    from += 1000;
  }
  const now = new Date();
  const key = d => [d.getFullYear(), String(d.getMonth()+1).padStart(2,'0'), String(d.getDate()).padStart(2,'0')].join('-');
  const unique = rows => new Set(rows.map(row => row.visitor_key)).size;
  const todayKey = key(now);
  const todayVisitors = unique(visits.filter(row => key(new Date(row.visited_at)) === todayKey));
  const daily = Array.from({length:7}, (_,i) => { const d = new Date(now); d.setDate(now.getDate()-(6-i)); const rows = visits.filter(row => key(new Date(row.visited_at)) === key(d)); return {label:d.toLocaleDateString('rw-RW',{weekday:'short'}),count:unique(rows)}; });
  return {totalVisitors:unique(visits),todayVisitors,pageViews:visits.length,daily};
}
function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;",
    '"': "&quot;", "'": "&#39;"
  })[c]);
}

function loadSupabase() {
  const script = document.createElement("script");
  script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";

  script.onload = async () => {
    try {
      db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
      recordWebsiteVisit();
      // Restore authentication immediately; public market loading must not delay login.
      const { data, error } = await db.auth.getSession();
      if (error) throw error;
      if (data.session?.user) await loadUser(data.session.user);
      else showLogin();
      // Load public products in the background so a slow products query cannot block sign-in.
      loadPublicProducts().catch(err => {
        console.error("Public products loading failed:", err);
      });
    } catch (err) {
      alert("Ikosa rya Supabase: " + err.message);
    }
  };

  script.onerror = () => alert("Supabase ntishoboye gufunguka. Reba internet.");
  document.head.appendChild(script);
}

function layout() {
  let account = document.getElementById("account");
  let content = document.getElementById("content");

  if (!account || !content) {
    let main = document.createElement("main");
    main.style.cssText = "max-width:1000px;margin:20px auto;padding:15px";

    if (!account) {
      account = document.createElement("section");
      account.id = "account";
      main.appendChild(account);
    }

    if (!content) {
      content = document.createElement("section");
      content.id = "content";
      main.appendChild(content);
    }

    document.body.appendChild(main);
  }
}

function showLogin() {
  layout();
  const account = document.getElementById("account");
  const content = document.getElementById("content");
  if (account) {
    account.style.display = "";
    if (initialAccountMarkup) account.innerHTML = initialAccountMarkup;
  }
  if (content) content.innerHTML = "";
  const workspace = document.getElementById("workspace");
  if (workspace) workspace.classList.add("hidden");
  const dashboard = document.getElementById("dashboard");
  if (dashboard) dashboard.style.display = "";
  document.getElementById("register")?.reset();
  document.getElementById("login")?.reset();
}

async function register() {
  if (!db?.auth) return alert("Serivisi yo kwinjira iracyafunguka. Tegereza akanya wongere ugerageze.");
  const form = document.getElementById("register");
  if (!form) return alert("Form yo kwiyandikisha ntibonetse.");
  const values = new FormData(form);
  const name = String(values.get("name") || "").trim();
  const phone = String(values.get("phone") || "").trim();
  const email = String(values.get("email") || "").trim().toLowerCase();
  const password = String(values.get("password") || "");
  const roleMap = { umuhinzi: "farmer", umucuruzi: "trader", uruganda: "factory", umuguzi: "buyer" };
  const role = roleMap[String(values.get("role") || "")];

  if (!name || !phone || !email || !password || !role) {
    return alert("Uzuza amazina, numero ya telefone, email, ijambo ry'ibanga n'ubwoko bwa konti.");
  }
  if (!/^[0-9+()\s-]{9,20}$/.test(phone)) {
    return alert("Andika numero ya telefone yemewe (nibura imibare 9).");
  }
  if (password.length < 6) {
    return alert("Ijambo ry'ibanga rigomba kugira nibura inyuguti 6.");
  }

  const button = form.querySelector('button[type="submit"],button:not([type])');
  if (button) { button.disabled = true; button.textContent = "Turimo gukora konti..."; }

  try {
    const { data, error } = await db.auth.signUp({
      email,
      password,
      options: { data: { full_name: name, phone, role } }
    });
    if (error) throw error;

    if (data.user && data.session) {
      const { error: profileError } = await db.from("profiles").upsert({
        id: data.user.id, full_name: name, phone, email, role
      }, { onConflict: "id" });
      if (profileError) throw profileError;
      alert("Kwiyandikisha byagenze neza. Konti yawe yarafunguwe.");
      await loadUser();
    } else {
      alert("Konti yakozwe. Reba email yawe wemeze konti, hanyuma ukoreshe form ya Injira.");
      form.reset();
      document.getElementById("login")?.querySelector('[name="email"]')?.focus();
    }
  } catch (err) {
    alert("Kwiyandikisha byanze: " + (err.message || "Gerageza nanone."));
  } finally {
    if (button) { button.disabled = false; button.textContent = "Fungura konti"; }
  }
}

async function signin() {
  const form = document.getElementById("login");
  const msg = document.getElementById("loginmsg");
  const say = value => { if (msg) msg.textContent = value; };
  if (!db?.auth) {
    say("Serivisi yo kwinjira ntirafunguka. Ongera ufungure urubuga nyuma y'akanya.");
    return;
  }
  if (!form) { say("Form yo kwinjira ntibonetse."); return; }
  const values = new FormData(form);
  const email = String(values.get("email") || "").trim().toLowerCase();
  const password = String(values.get("password") || "");
  if (!email || !password) { say("Shyiramo email na password."); return; }
  const button = form.querySelector("button");
  if (button) { button.disabled = true; button.textContent = "Turimo kukwinjiza..."; }
  say("Turimo kugenzura email na password...");
  try {
    const { data, error } = await db.auth.signInWithPassword({ email, password });
    if (error) throw error;
    say("Kwinjira byemewe. Turimo gufungura konti yawe...");
    await loadUser(data?.user || data?.session?.user || null);
  } catch (err) {
    console.error("GLOBAL MARKET RWANDA sign-in failed:", err);
    say("Kwinjira byanze: " + (err?.message || "Hari ikibazo kitazwi. Ongera ugerageze."));
  } finally {
    if (button) { button.disabled = false; button.textContent = "Injira"; }
  }
}
let publicProducts = [];

function renderPublicProducts() {
  const container = document.getElementById("products");
  if (!container) return;

  const search = (document.getElementById("marketSearch")?.value || "").trim().toLowerCase();
  const location = (document.getElementById("marketLocation")?.value || "").trim().toLowerCase();
  const category = document.getElementById("marketCategory")?.value || "";
  const sort = document.getElementById("marketSort")?.value || "newest";

  let items = publicProducts.filter(item => {
    const searchable = [item.name, item.description, item.location].join(" ").toLowerCase();
    return searchable.includes(search) && String(item.location || "").toLowerCase().includes(location) && (!category || (item.category || "Ibindi bicuruzwa") === category);
  });

  if (sort === "low") items.sort((a, b) => Number(a.price || 0) - Number(b.price || 0));
  else if (sort === "high") items.sort((a, b) => Number(b.price || 0) - Number(a.price || 0));
  else items.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const count = document.getElementById("marketResultCount");
  if (count) count.textContent = `Habonetse ibicuruzwa ${items.length} muri ${publicProducts.length}.`;

  container.innerHTML = items.length ? items.map(item => `
    <article class="product-card" style="background:#fff;padding:14px;border-radius:14px;box-shadow:0 3px 14px #102b4a18">
      ${item.image_urls?.length
        ? `<img src="${safe(item.image_urls[0])}" alt="${safe(item.name)}" loading="lazy" style="width:100%;height:190px;object-fit:cover;border-radius:10px">`
        : ""}
      <h3>${safe(item.name)}</h3>
      <p><strong>Uwashyizeho:</strong> ${safe(({ farmer: "Umuhinzi", trader: "Umucuruzi", factory: "Uruganda" })[item.owner_role] || "Ntibizwi")}</p>\n      <p><strong>Icyiciro:</strong> ${safe(item.category || "Ibindi bicuruzwa")}</p>
      <p><strong>Ingano:</strong> ${safe(item.quantity)} ${safe(item.unit)}</p>
      <p><strong>Igiciro:</strong> ${safe(item.price)} RWF / ${safe(item.price_unit || "kg")}</p>
      <p><strong>Aho giherereye:</strong> ${safe(item.location)}</p>
      <p>${safe(item.description || "")}</p>
      <button type="button" onclick="goToAccount()">Injira kugira ngo utumize</button>
    </article>
  `).join("") : "<p>Nta musaruro uhuye n'ibyo washakishije.</p>";
}

async function loadPublicProducts() {
  const container = document.getElementById("products");
  if (!container || !db) return;

  container.innerHTML = "<p>Turimo gushaka umusaruro uri ku isoko...</p>";

  const { data, error } = await db.from("products")
    .select("id,farmer_id,name,category,quantity,unit,price,price_unit,location,description,image_urls,created_at")
    .order("created_at", { ascending: false });

  if (error) {
    container.innerHTML = `<p style="color:#b42318">Umusaruro ntushoboye kugaragara: ${safe(error.message)}</p><p>Ohereza ubu butumwa kugira ngo dukosore ikibazo.</p>`;
    console.error("Public products:", error.message);
    return;
  }

  publicProducts = data || [];
  if (publicProducts.length) {
    const { data: owners, error: ownerError } = await db.rpc("get_product_owner_roles", {
      product_ids: publicProducts.map(item => item.id)
    });
    if (ownerError) console.error("Product owner roles:", ownerError.message);
    const roleByProduct = new Map((owners || []).map(row => [String(row.product_id), row.owner_role]));
    publicProducts = publicProducts.map(item => ({ ...item, owner_role: roleByProduct.get(String(item.id)) || null }));
  }
  renderPublicProducts();
}

document.addEventListener("DOMContentLoaded", () => {
  // Delegated handler keeps login/register working even after showLogin() restores their HTML.
  document.addEventListener("submit", event => {
    if (event.target?.id === "register") {
      event.preventDefault();
      register();
    } else if (event.target?.id === "login") {
      event.preventDefault();
      signin();
    }
  });

  ["marketSearch", "marketLocation", "marketCategory", "marketSort"].forEach(id => {
    const control = document.getElementById(id);
    if (control) control.addEventListener("input", renderPublicProducts);
    if (control && control.tagName === "SELECT") control.addEventListener("change", renderPublicProducts);
  });
  const clear = document.getElementById("clearMarketFilters");
  if (clear) clear.addEventListener("click", () => {
    document.getElementById("marketSearch").value = "";
    document.getElementById("marketLocation").value = "";
    document.getElementById("marketCategory").value = "";
    document.getElementById("marketSort").value = "newest";
    renderPublicProducts();
  });
});

function goToAccount() {
  const account = document.getElementById("account");
  if (account) account.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function loadUser(authUser = null) {
  // Reuse the authenticated user returned by sign-in/session to avoid an extra auth request.
  let user = authUser;
  if (!user) {
    const { data: authData, error: authError } = await db.auth.getUser();
    if (authError || !authData.user) return showLogin();
    user = authData.user;
  }

  const normalizedRoles = {
    umuhinzi: "farmer",
    umucuruzi: "trader",
    uruganda: "factory",
    umuguzi: "buyer"
  };
  const metadata = user.user_metadata || {};
  const metadataRole = normalizedRoles[String(metadata.role || "").toLowerCase()] || String(metadata.role || "").toLowerCase();

  let { data, error } = await db.from("profiles")
    .select("id,full_name,role,avatar_url,phone,email")
    .eq("id", user.id)
    .maybeSingle();

  // Some older factory accounts were created in Auth but never got a profiles row
  // (for example, when email confirmation was enabled during registration).
  // Rebuild that row from the account metadata so the user can still enter.
  if (!error && !data && ["farmer", "trader", "factory", "buyer", "admin"].includes(metadataRole)) {
    const restoredProfile = {
      id: user.id,
      full_name: metadata.full_name || user.email?.split("@")[0] || "Umukoresha",
      phone: metadata.phone || "",
      email: user.email || "",
      role: metadataRole
    };
    const restored = await db.from("profiles")
      .upsert(restoredProfile, { onConflict: "id" })
      .select("id,full_name,role,avatar_url,phone,email")
      .single();
    data = restored.data;
    error = restored.error;
  }

  if (error || !data) {
    console.error("Profile loading failed:", error);
    alert("Konti yafunguye ariko umwirondoro ntushoboye kuboneka. " + (error?.message || "Reba uburenganzira bwa konti muri Supabase."));
    return;
  }

  data.role = normalizedRoles[String(data.role || "").toLowerCase()] || String(data.role || "").toLowerCase();
  currentUser = data;
  await dashboard();
}

async function dashboard() {
  layout();

  document.getElementById("account").innerHTML = "";
  document.getElementById("content").innerHTML = "";

  document.getElementById("account").innerHTML = `
    <div style="text-align:center;background:white;padding:15px;border-radius:12px">
      <img src="${safe(currentUser.avatar_url || "https://placehold.co/120x120?text=Profile")}"
        style="width:110px;height:110px;border-radius:50%;object-fit:cover">
      ${currentUser.role === "admin" ? `<h2>GLOBAL MARKET RWANDA ADMIN</h2>` : `<h2>Murakaza neza, ${safe(currentUser.full_name)}</h2>`}
      <p>Role: ${safe(currentUser.role)}</p>
      <p>Telefone: ${safe(currentUser.phone || "Nta nimero irashyirwaho")}</p>
      <p>Email: ${safe(currentUser.email || "")}</p>
      <div style="margin:12px 0">
        <button onclick="toggleNotifications()" style="background:#173f67;color:white;padding:10px 18px;border:0;border-radius:10px">🔔 Notifications <span id="notificationCount" style="display:none;background:#dc2626;color:white;border-radius:50%;padding:3px 8px;font-weight:bold"></span></button>
        <div id="notificationPanel" style="display:none;text-align:left;background:#f8fafc;border:1px solid #d8e2ec;border-radius:10px;padding:10px;margin-top:10px"></div>
      </div>
      <input type="file" id="profileImage" accept="image/*">
      <button onclick="uploadProfilePicture()">Hindura ifoto</button>
      <button onclick="logout()">Sohoka</button>
    </div>`;

  // Notifications should refresh in parallel, not hold the dashboard rendering path.
  loadNotifications().catch(err => console.warn("Notifications unavailable:", err));

  if (currentUser.role === "admin" && !notificationRefreshTimer) {
    notificationRefreshTimer = setInterval(() => {
      if (currentUser?.role === "admin") loadNotifications();
      else {
        clearInterval(notificationRefreshTimer);
        notificationRefreshTimer = null;
      }
    }, 15000);
  }

  if (currentUser.role === "admin") {
    await adminDashboard();
    return;
  }

  const { data, error } = await db.from("products")
    .select("id,farmer_id,name,category,quantity,unit,price,price_unit,location,description,image_urls,created_at")
    .order("created_at", { ascending: false });

  if (error) return alert("Ntibishobotse kubona ibicuruzwa: " + error.message);

  products = data || [];
  if (products.length) {
    const { data: owners, error: ownerError } = await db.rpc("get_product_owner_roles", {
      product_ids: products.map(item => item.id)
    });
    if (ownerError) console.error("Product owner roles:", ownerError.message);
    const roleByProduct = new Map((owners || []).map(row => [String(row.product_id), row.owner_role]));
    products = products.map(item => ({ ...item, owner_role: roleByProduct.get(String(item.id)) || null }));
  }

  let html = `<h2>Ibikorwa</h2>`;

  if (["farmer", "trader", "factory"].includes(currentUser.role)) {
    html += `
      <div style="background:white;padding:15px;border-radius:12px">
        <h3>Shyiraho igicuruzwa cyawe</h3>
        <input id="crop" placeholder="Izina ry'igihingwa">
        <select id="category" aria-label="Icyiciro cy'umusaruro">
          <option value="Ibinyampeke">Ibinyampeke</option>
          <option value="Imboga">Imboga</option>
          <option value="Imbuto">Imbuto</option>
          <option value="Ibishyimbo n'ibinyamisogwe">Ibishyimbo n'ibinyamisogwe</option>
          <option value="Imbuto zo gutera">Imbuto zo gutera</option>
          <option value="Ibindi bicuruzwa">Ibindi bicuruzwa</option>
        </select>
        <input id="quantity" type="number" placeholder="Ingano">
        <input id="unit" placeholder="Urugero: kg, toni">
        <label for="price">Igiciro (RWF)</label>
        <input id="price" type="number" min="1" placeholder="Urugero: 800">
        <label for="priceUnit">Iki giciro ni icy'igipimo ki?</label>
        <select id="priceUnit">
          <option value="kg">Kuri kg (ikiro)</option>
          <option value="toni">Kuri toni</option>
          <option value="umufuka">Ku mufuka</option>
          <option value="litiro">Kuri litiro</option>
          <option value="garama">Kuri garama</option>
          <option value="igitebo">Ku gitebo</option>
          <option value="igice">Ku gice / piece</option>
          <option value="agasanduku">Ku gasanduku</option>
          <option value="ibindi">Ikindi gipimo</option>
        </select>
        <input id="location" placeholder="Aho uherereye">
        <textarea id="description" placeholder="Ibisobanuro"></textarea>
        <input id="productImage" type="file" accept="image/*">
        <button onclick="addProduct()">Shyiraho umusaruro</button>
      </div>
`;
  }

  if (currentUser.role === "farmer") {
    html += `
      <section class="farmer-challenge-form">
        <h3>Raporo y'imbogamizi n'ibikenewe mu mahugurwa</h3>
        <p>Amakuru wohereje asomwa n'ubuyobozi (Admin) gusa.</p>
        <form id="farmerChallengeForm" onsubmit="submitFarmerChallenge(event)">
          <label>Amazina yose</label><input name="full_name" value="${safe(currentUser.full_name || "")}" required maxlength="150">
          <label>Indangamuntu (NID)</label><input name="national_id" inputmode="numeric" autocomplete="off" minlength="16" maxlength="16" pattern="[0-9]{16}" placeholder="Imibare 16" required>
          <label class="privacy-consent"><input type="checkbox" name="privacy_consent" required> Nemeye ko aya makuru akoreshwa mu gusuzuma imbogamizi n'ibikenewe mu buhinzi.</label>
          <p><a href="/privacy-policy.html" target="_blank" rel="noopener">Soma Politiki y'Ibanga</a></p>
          <label>Numero ya telefone</label><input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="Urugero: 078xxxxxxx" required maxlength="20">
          <label>Akarere</label><input name="district" required maxlength="100">
          <label>Umurenge</label><input name="sector" required maxlength="100">
          <label>Akagari</label><input name="cell" required maxlength="100">
          <label>Umudugudu</label><input name="village" required maxlength="100">
          <label>Uri umuhinzi ku giti cyawe cyangwa muri koperative?</label>
          <select name="farmer_type" required onchange="toggleFarmerChallengeFields()">
            <option value="">Hitamo</option><option value="individual">Ndi umuhinzi ku giti cyanjye</option><option value="cooperative">Ndi muri koperative</option>
          </select>
          <div id="cooperativeNameWrap" hidden><label>Izina rya koperative</label><input name="cooperative_name" maxlength="180"></div>
          <label>Imbogamizi uhura na zo mu buhinzi</label><textarea name="challenges" required minlength="10" maxlength="5000" placeholder="Sobanura ibibazo uhura na byo..."></textarea>
          <label>Ukeneye amahugurwa?</label>
          <select name="needs_training" required onchange="toggleFarmerChallengeFields()">
            <option value="">Hitamo</option><option value="true">Yego</option><option value="false">Oya</option>
          </select>
          <div id="trainingTopicsWrap" hidden><label>Amahugurwa ukeneye</label><textarea name="training_topics" maxlength="3000" placeholder="Urugero: kuhira, kurwanya indwara, kubika umusaruro..."></textarea></div>
          <button type="submit">Ohereza amakuru ku buyobozi</button>
          <p id="farmerChallengeMessage" class="msg" aria-live="polite"></p>
        </form>
      </section>
      <div style="background:white;padding:15px;margin-top:15px;border-radius:12px">
        <h3>Saba imbuto (Abahinzi gusa)</h3>
        <input id="seed" placeholder="Imbuto ukeneye">
        <input id="seedquantity" placeholder="Ingano ukeneye">
        <input id="seedlocation" placeholder="Aho uherereye">
        <label for="seedphone">Numero ya telefone</label>
        <input id="seedphone" type="tel" inputmode="tel" autocomplete="tel" placeholder="Urugero: 078xxxxxxx" value="${safe(currentUser.phone || "")}" required>
        <button onclick="requestSeed()">Saba imbuto</button>
      </div>`;
  }

  html += `
    <h3>Ibihingwa biri ku isoko</h3>
    <div id="dashboardProducts"></div>`;

  if (["trader", "factory", "buyer"].includes(currentUser.role)) {
    html += `
      <section style="background:white;padding:15px;margin-top:18px;border-radius:12px">
        <h3>Orders nakoze - Kurikirana ubusabe bwawe</h3>
        <button onclick="loadMyOrders()">Vugurura status</button>
        <div id="myOrders">Turimo gushaka orders zawe...</div>
      </section>`;
  }
  html += `<div id="support"></div>`;

  document.getElementById("content").innerHTML = html;
  listProducts();
  if (["trader", "factory", "buyer"].includes(currentUser.role)) {
    await loadMyOrders();
  }
  await userSupport();
}

function toggleNotifications() {
  const panel = document.getElementById("notificationPanel");
  if (!panel) return;
  panel.style.display = panel.style.display === "none" ? "block" : "none";
  loadNotifications();
}

async function loadNotifications() {
  if (!db || !currentUser) return;
  const panel = document.getElementById("notificationPanel");
  const count = document.getElementById("notificationCount");
  const { data, error } = await db.from("notifications")
    .select("id,title,body,type,is_read,created_at,reference_id")
    .eq("recipient_id", currentUser.id)
    .order("created_at", { ascending: false })
    .limit(50);
  if (error) {
    if (panel) panel.innerHTML = '<p style="color:#b42318">Notification ntizibashije gufunguka: ' + safe(error.message) + '</p>';
    return;
  }
  const items = data || [];
  const unread = items.filter(n => !n.is_read).length;
  if (count) { count.textContent = unread; count.style.display = unread ? "inline-block" : "none"; }
  if (panel) {
    panel.innerHTML = items.length ? items.map(n =>
      '<button onclick="openNotification(\'' + safe(n.id) + '\')" style="display:block;width:100%;text-align:left;margin:6px 0;padding:11px;border:1px solid ' + (n.is_read ? "#d8e2ec" : "#dc2626") + ';border-left:5px solid ' + (n.is_read ? "#94a3b8" : "#dc2626") + ';border-radius:8px;background:' + (n.is_read ? "#fff" : "#fee2e2") + ';color:#172b4d"><strong>' + safe(n.title) + '</strong><div>' + safe(n.body || "") + '</div><small>' + new Date(n.created_at).toLocaleString() + " · " + (n.is_read ? "Byasomwe" : "Ntibirakorwa") + '</small></button>'
    ).join("") : "<p>Nta notification urabona.</p>";
  }
}

async function openNotification(id) {
  const { error } = await db.from("notifications").update({ is_read: true }).eq("id", id).eq("recipient_id", currentUser.id);
  if (error) return alert("Ntibyashobotse gufungura notification: " + error.message);
  await loadNotifications();
}

async function uploadProfilePicture() {
  const file = document.getElementById("profileImage").files[0];

  if (!file) return alert("Hitamo ifoto.");
  if (!file.type.startsWith("image/")) return alert("Hitamo ifoto gusa.");
  if (file.size > 5 * 1024 * 1024) return alert("Ifoto ntigomba kurenza 5MB.");

  const path = `${currentUser.id}/${Date.now()}-${file.name}`;

  const { error: uploadError } = await db.storage
    .from("profile-pictures").upload(path, file);

  if (uploadError) return alert(uploadError.message);

  const { data } = db.storage.from("profile-pictures").getPublicUrl(path);

  const { error } = await db.from("profiles")
    .update({ avatar_url: data.publicUrl })
    .eq("id", currentUser.id);

  if (error) return alert("Kubika ifoto byanze: " + error.message);

  currentUser.avatar_url = data.publicUrl;
  alert("Ifoto yabitswe neza.");
  await dashboard();
}

async function addProduct() {
  const name = document.getElementById("crop").value.trim();
  const category = document.getElementById("category").value;
  const quantity = Number(document.getElementById("quantity").value);
  const unit = document.getElementById("unit").value.trim();
  const price = Number(document.getElementById("price").value);
  const price_unit = document.getElementById("priceUnit").value;
  const location = document.getElementById("location").value.trim();
  const description = document.getElementById("description").value.trim();
  const file = document.getElementById("productImage").files[0];

  if (!name || quantity <= 0 || !unit || price <= 0 || !location) {
    return alert("Uzuza amakuru neza.");
  }

  if (!file) return alert("Hitamo ifoto y'igicuruzwa.");
  if (!file.type.startsWith("image/")) return alert("Hitamo ifoto gusa.");
  if (file.size > 5 * 1024 * 1024) return alert("Ifoto irengeje 5MB.");

  const path = `${currentUser.id}/${Date.now()}-${file.name}`;

  const { error: uploadError } = await db.storage
    .from("product-images").upload(path, file);

  if (uploadError) return alert(uploadError.message);

  const { data: imageData } = db.storage.from("product-images").getPublicUrl(path);

  const { error } = await db.from("products").insert({
    farmer_id: currentUser.id,
    name, category, quantity, unit, price, price_unit, location, description,
    image_urls: [imageData.publicUrl]
  });

  if (error) {
    await db.storage.from("product-images").remove([path]);
    return alert("Ntibyakoze: " + error.message);
  }

  alert("Umusaruro washyizwe ku isoko.");
  await dashboard();
}

function listProducts() {
  const container = document.getElementById("dashboardProducts");
  if (!container) return;

  container.innerHTML = products.map(item => `
    <article style="background:white;padding:15px;margin:12px 0;border-radius:12px">
      ${item.image_urls?.length
        ? `<img src="${safe(item.image_urls[0])}" style="width:100%;height:200px;object-fit:cover">`
        : "<p>Nta foto ihari</p>"}
      <h3>${safe(item.name)}</h3>
      <p><strong>Uwashyizeho:</strong> ${safe(({ farmer: "Umuhinzi", trader: "Umucuruzi", factory: "Uruganda" })[item.owner_role] || "Ntibizwi")}</p>\n      <p>Icyiciro: ${safe(item.category || "Ibindi bicuruzwa")}</p>
      <p>Ingano: ${safe(item.quantity)} ${safe(item.unit)}</p>
      <p>Igiciro: ${safe(item.price)} RWF / ${safe(item.price_unit || "kg")}</p>
      <p>Aho giherereye: ${safe(item.location)}</p>
      <p>${safe(item.description || "")}</p>
      ${["trader", "factory", "buyer"].includes(currentUser.role) && item.farmer_id !== currentUser.id ? `
        <div style="margin-top:12px;display:grid;gap:8px">
          <label for="qty-${safe(item.id)}">Ingano ukeneye</label>
          <input type="number" min="0.01" step="any" id="qty-${safe(item.id)}" placeholder="Urugero: 500">
          <label for="unit-${safe(item.id)}">Igipimo</label>
          <select id="unit-${safe(item.id)}">
            <option value="kg">Ibiro (kg)</option>
            <option value="toni">Toni</option>
            <option value="litiro">Litiro</option>
            <option value="garama">Garama</option>
            <option value="umufuka">Imifuka</option>
            <option value="igitebo">Ibitebo</option>
            <option value="ibindi">Ibindi</option>
          </select>
          <label for="phone-${safe(item.id)}">Numero ya telefone</label>
          <input type="tel" inputmode="tel" id="phone-${safe(item.id)}" placeholder="Urugero: 078xxxxxxx" value="${safe(currentUser.phone || "")}" required>
          <textarea id="details-${safe(item.id)}" placeholder="Sobanura ibyo ukeneye: ubwiza, aho bigomba kugezwa, igihe, n'ibindi..."></textarea>
          <button onclick="order('${safe(item.id)}')">Ohereza ubusabe</button>
        </div>` : ""}
    </article>
  `).join("") || "<p>Nta musaruro urashyirwaho.</p>";
}

async function order(productId) {
  if (!currentUser || !["trader", "factory", "buyer"].includes(currentUser.role)) {
    return alert("Gutumiza ibicuruzwa byemerewe abacuruzi n'inganda gusa.");
  }

  const selectedProduct = products.find(item => String(item.id) === String(productId));
  if (!selectedProduct) return alert("Iki gicuruzwa nticyabonetse. Ongera ufungure konti.");
  if (selectedProduct.farmer_id === currentUser.id) {
    return alert("Ntushobora gukora order ku gicuruzwa washyize ku isoko. Ushobora gutumiza ibicuruzwa by'abandi gusa.");
  }

  const quantity = Number(document.getElementById("qty-" + productId)?.value);
  const unit = document.getElementById("unit-" + productId)?.value;
  const buyer_details = document.getElementById("details-" + productId)?.value.trim();
  const buyer_phone = document.getElementById("phone-" + productId)?.value.trim();

  if (!buyer_phone || !/^[0-9+()\\s-]{9,20}$/.test(buyer_phone)) return alert("Andika numero ya telefone yemewe.");
  if (!Number.isFinite(quantity) || quantity <= 0) return alert("Andika ingano irenze zeru.");
  if (!unit) return alert("Hitamo igipimo cy'ingano.");
  if (!buyer_details) return alert("Sobanura ibyo ukeneye mbere yo kohereza ubusabe.");

  const orderButton = Array.from(document.querySelectorAll("button")).find(button => button.getAttribute("onclick") === "order('" + productId + "')");
  if (orderButton) { orderButton.disabled = true; orderButton.textContent = "Turimo kohereza order..."; }
  try {
    const { error } = await db.from("orders").insert({
      product_id: productId,
      buyer_id: currentUser.id,
      quantity,
      unit,
      buyer_details: "Telefone: " + buyer_phone + "\n" + buyer_details,
      status: "pending"
    });
    if (error) throw error;
    alert("Ubusabe bwawe bwoherejwe neza.");
    await dashboard();
  } catch (err) {
    console.error("Order submission failed:", err);
    const message = err?.message || String(err) || "Reba internet wongere ugerageze.";
    alert("Order ntiyoherejwe: " + message + (message.toLowerCase().includes("fetch") ? "\\nReba internet yawe. Niba internet ikora, hashobora kuba hari ikibazo cy'itumanaho rya Supabase." : ""));
  } finally {
    if (orderButton) { orderButton.disabled = false; orderButton.textContent = "Ohereza ubusabe"; }
  }
}

function orderStatusLabel(status) {
  const labels = {
    pending: "Pending - Irategereje kwemezwa",
    confirmed: "Confirmed - Yemejwe",
    processing: "Processing - Irimo gutegurwa",
    completed: "Completed - Yarangijwe",
    cancelled: "Cancelled - Yahagaritswe",
    approved: "Confirmed - Yemejwe",
    rejected: "Cancelled - Yanzwe"
  };
  return labels[status] || status || "Ntabwo izwi";
}

async function loadMyOrders() {
  const area = document.getElementById("myOrders");
  if (!area || !currentUser) return;
  area.innerHTML = "<p>Turimo kuvugurura amakuru ya order...</p>";

  const { data, error } = await db.from("orders")
    .select("*")
    .eq("buyer_id", currentUser.id)
    .order("created_at", { ascending: false });

  if (error) {
    area.innerHTML = "<p>Ntibyashobotse kubona orders: " + safe(error.message) + "</p>";
    return;
  }

  const rows = data || [];
  area.innerHTML = rows.length ? rows.map(o => {
    const product = products.find(p => p.id === o.product_id) ||
      publicProducts.find(p => p.id === o.product_id);
    return `
      <article style="border:1px solid #d8e2ec;padding:12px;margin:10px 0;border-radius:10px">
        <h4>${safe(product?.name || "Igicuruzwa")}</h4>
        <p><b>Ingano watumije:</b> ${safe(o.quantity)} ${safe(o.unit || "kg")}</p>
        <p><b>Status:</b> <strong>${safe(orderStatusLabel(o.status))}</strong></p>
        <p><b>Itariki:</b> ${new Date(o.created_at).toLocaleString()}</p>
        <p><b>Ibisobanuro:</b> ${safe(o.buyer_details || "Nta bisobanuro")}</p>
      </article>`;
  }).join("") : "<p>Nta order urakora.</p>";
}

async function setOrderStatus(id, status) {
  if (currentUser?.role !== "admin") return alert("Admin wenyine ni we wemerewe guhindura status ya order.");
  const allowed = ["pending", "confirmed", "processing", "completed", "cancelled"];
  if (!allowed.includes(status)) return alert("Status wahisemo ntiyemewe.");

  const { error } = await db.from("orders").update({ status }).eq("id", id);
  if (error) return alert("Guhindura status byanze: " + error.message);
  alert("Status ya order yahinduwe neza.");
  await adminDashboard();
}

async function requestSeed() {
  if (!currentUser || currentUser.role !== "farmer") {
    return alert("Gusaba imbuto byemerewe konti y'umuhinzi gusa.");
  }

  const seed_name = document.getElementById("seed").value.trim();
  const quantity = document.getElementById("seedquantity").value.trim();
  const location = document.getElementById("seedlocation").value.trim();
  const phone = document.getElementById("seedphone").value.trim();

  if (!seed_name || !quantity || !location || !phone) return alert("Uzuza imyanya yose harimo na numero ya telefone.");
  if (!/^[0-9+()\\s-]{9,20}$/.test(phone)) return alert("Andika numero ya telefone yemewe.");

  const { error } = await db.from("seed_requests").insert({
    farmer_id: currentUser.id,
    seed_name, quantity, location, phone, status: "pending"
  });

  if (error) return alert(error.message);
  alert("Ubusabe bw'imbuto bwakiriwe.");
}

async function userSupport() {
  const area = document.getElementById("support");
  if (!area) return;

  area.innerHTML = `
    <div style="background:white;padding:15px;margin-top:20px;border-radius:12px">
      <h3>Andikira Admin</h3>
      <textarea id="supportMessage" placeholder="Andika ubutumwa bwawe..."></textarea>
      <button onclick="sendSupport()">Ohereza ubutumwa</button>
      <h3>Ibisubizo bya Admin</h3>
      <div id="myMessages">Turimo gushaka ubutumwa...</div>
    </div>`;

  const { data, error } = await db.from("support_messages")
    .select("*")
    .eq("user_id", currentUser.id)
    .order("created_at", { ascending: true });

  if (error) {
    document.getElementById("myMessages").innerText = error.message;
    return;
  }

  document.getElementById("myMessages").innerHTML =
    (data || []).map(m => `
      <div style="padding:10px;margin:8px 0;background:#f1f5f2;border-radius:8px">
        <strong>${m.sender_id === currentUser.id ? "Wowe" : "Admin"}</strong>
        <p>${safe(m.message)}</p>
        <small>${new Date(m.created_at).toLocaleString()}</small>
      </div>
    `).join("") || "<p>Nta butumwa burimo.</p>";
}

async function sendSupport() {
  const input = document.getElementById("supportMessage");
  const message = input.value.trim();

  if (!message) return alert("Andika ubutumwa mbere.");

  const { error } = await db.from("support_messages").insert({
    user_id: currentUser.id,
    sender_id: currentUser.id,
    message
  });

  if (error) return alert("Ubutumwa ntibwoherejwe: " + error.message);

  alert("Ubutumwa bwoherejwe kuri Admin.");
  await userSupport();
}

async function adminDashboard() {
  const c = document.getElementById("content");
  c.innerHTML = "<p>Turimo gufungura Admin Dashboard...</p>";

  const [users, orders, seeds, productList, messages, farmerChallenges] = await Promise.all([
    db.from("profiles").select("*").order("created_at", { ascending: false }),
    db.from("orders").select("*").order("created_at", { ascending: false }),
    db.from("seed_requests").select("*").order("created_at", { ascending: false }),
    db.from("products").select("*").order("created_at", { ascending: false }),
    db.from("support_messages").select("*").order("created_at", { ascending: true }),
    db.from("farmer_challenges").select("*").order("created_at", { ascending: false })
  ]);

  const failedEntry = [
    ["Abakoresha", users], ["Orders", orders], ["Ubusabe bw'imbuto", seeds],
    ["Ibicuruzwa", productList], ["Ubutumwa", messages], ["Imbogamizi z'abahinzi", farmerChallenges]
  ].find(([, result]) => result.error);

  if (failedEntry) {
    c.innerHTML = "<h2>Admin Dashboard</h2><p>Ntibishobotse gufungura igice cya " + safe(failedEntry[0]) + ": " + safe(failedEntry[1].error.message) + "</p><p>Andi makuru ntiyahinduwe. Ongera ugerageze nyuma yo kugenzura uburenganzira bwa Supabase.</p>";
    return;
  }

  const analytics = await getWebsiteAnalytics();
  const U = users.data || [];
  const O = orders.data || [];
  const S = seeds.data || [];
  const P = productList.data || [];
  const M = messages.data || [];
  const FC = farmerChallenges.data || [];

  const userName = id => {
    const u = U.find(x => x.id === id);
    return u ? u.full_name : id;
  };

  const productName = id => {
    const p = P.find(x => x.id === id);
    return p ? p.name : id;
  };

  const conversations = [...new Set(M.map(m => m.user_id))];

  c.innerHTML = `
    <h2>GLOBAL MARKET RWANDA - ADMIN</h2>

    <section style="background:#f1f7fc;border:1px solid #cbddec;border-radius:12px;padding:14px;margin:12px 0">
      <h3 style="margin:0 0 10px;color:#173f67">Abasuye urubuga (Website Analytics)</h3>
      ${analytics.error ? `<p style="margin:0;color:#9a3412">Imibare ntiraboneka. Reba niba SQL ya Website Analytics yarashyizwe muri Supabase.</p>` : `
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:10px">
          <div style="background:white;padding:12px;border-radius:10px;text-align:center"><h2>${analytics.totalVisitors}</h2>Abasuye bose</div>
          <div style="background:white;padding:12px;border-radius:10px;text-align:center"><h2>${analytics.todayVisitors}</h2>Abasuye uyu munsi</div>
          <div style="background:white;padding:12px;border-radius:10px;text-align:center"><h2>${analytics.pageViews}</h2>Page views</div>
        </div>
        <p style="font-weight:600;margin:14px 0 6px">Abasuye mu minsi 7 ishize</p>
        <div style="display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:5px;align-items:end">
          ${analytics.daily.map(day => `<div style="text-align:center;font-size:11px"><div style="background:#1769aa;border-radius:5px 5px 0 0;height:${Math.max(5, Math.min(90, day.count * 8))}px;margin:0 auto 4px;width:70%"></div><b>${day.count}</b><br>${safe(day.label)}</div>`).join("")}
        </div>
      `}
      <p style="font-size:11px;color:#536273;margin:10px 0 0">Imibare ivugururwa iyo Admin yongeye gufungura dashboard. Umuntu umwe ugarutse abarwa nk’umushyitsi umwe, ariko page views zikiyongera.</p>
    </section>

    <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(125px,1fr));gap:10px">
      ${[
        ["Abakoresha", U.length],
        ["Abahinzi", U.filter(x => x.role === "farmer").length],
        ["Abacuruzi", U.filter(x => x.role === "trader").length],
        ["Abaguzi", U.filter(x => x.role === "buyer").length],
        ["Inganda", U.filter(x => x.role === "factory").length],
        ["Ibicuruzwa", P.length],
        ["Orders", O.length],
        ["Ubusabe bw'imbuto", S.length],
        ["Ubutumwa", M.length]
      ].map(([label, number]) => `
        <div style="background:white;padding:12px;border-radius:10px;text-align:center">
          <h2>${number}</h2>${label}
        </div>`).join("")}
    </div>

    <h3>Imbogamizi n'amahugurwa by'abahinzi (Admin gusa)</h3>
    <div class="farmer-challenge-admin">
      ${FC.map(f => `
        <article>
          <h4>${safe(f.full_name)} — ${safe(f.farmer_type === "cooperative" ? "Koperative" : "Umuhinzi ku giti cye")}</h4>
          <p><b>Indangamuntu:</b> ${safe(f.national_id)}</p>
          <p><b>Telefone:</b> ${safe(f.phone || "-")}</p>
          <p><b>Aho atuye:</b> ${safe(f.district)}, Umurenge wa ${safe(f.sector)}, Akagari ka ${safe(f.cell)}, Umudugudu wa ${safe(f.village)}</p>
          ${f.cooperative_name ? `<p><b>Koperative:</b> ${safe(f.cooperative_name)}</p>` : ""}
          <p><b>Imbogamizi:</b> ${safe(f.challenges)}</p>
          <p><b>Amahugurwa:</b> ${f.needs_training ? safe(f.training_topics || "Yego") : "Ntayo akeneye ubu"}</p>
          <small>Raporo yakiriwe: ${new Date(f.created_at).toLocaleString()}</small>
          <p><b>Kwemera Politiki y'Ibanga:</b> ${f.privacy_consent ? "Yego" : "Ntabwo byanditswe"} </p>
          <small>Itariki yo kwemera: ${f.privacy_consent_at ? new Date(f.privacy_consent_at).toLocaleString() : "-" } · Verisiyo: ${safe(f.privacy_policy_version || "-")}</small>
          <button style="background:#dc2626;color:#fff;border:0;padding:8px 12px;border-radius:7px;margin-top:10px" onclick="deleteFarmerChallenge('${safe(f.id)}')">Siba imbogamizi</button>
        </article>`).join("") || "<p>Nta raporo y'abahinzi iraboneka.</p>"}
    </div>

    <h3>Abakoresha - Users</h3>
    <div style="overflow-x:auto;background:white;padding:10px">
      <table style="width:100%;border-collapse:collapse">
        <tr><th>Izina</th><th>Telefone</th><th>Email</th><th>Role</th><th>Guhindura</th></tr>
        ${U.map(u => `
          <tr>
            <td>${safe(u.full_name)}</td>
            <td>${safe(u.phone || "-")}</td>
            <td>${safe(u.email || "-")}</td>
            <td>${safe(({ farmer: "Umuhinzi", trader: "Umucuruzi", factory: "Uruganda", buyer: "Umuguzi", admin: "Admin" })[u.role] || u.role)}</td>
            <td><button onclick="viewUserAccount('${safe(u.id)}')">Reba konti</button> <button style="background:#dc2626;color:#fff;border:0;padding:8px 12px;border-radius:7px" onclick="editUser('${safe(u.id)}')">Edit</button> <button onclick="deleteAccount('${safe(u.id)}')">Siba konti</button></td>
          </tr>`).join("")}
      </table>
    </div>

    
<h3>Ibicuruzwa - Products</h3>
${P.map(p => `
  <div style="background:white;padding:12px;margin:8px 0;border-radius:8px">
    ${Array.isArray(p.image_urls) && p.image_urls.length
      ? p.image_urls.map(url => `
        <img src="${safe(url)}"
          alt="${safe(p.name)}"
          style="width:100%;max-width:400px;height:230px;object-fit:cover;border-radius:10px;margin:5px 0">
      `).join("")
      : "<p>Nta foto y'igicuruzwa ihari.</p>"}
    <strong>${safe(p.name)}</strong>
    <p>Ingano ihari: ${safe(p.quantity)} ${safe(p.unit)}</p>
    <p>Igiciro: ${safe(p.price)} RWF / ${safe(p.price_unit || "kg")}</p>
    <p>Aho: ${safe(p.location)}</p>
    <button onclick="editProduct('${safe(p.id)}')">Edit</button>
    <button style="background:#dc2626;color:#fff;border:0;padding:8px 12px;border-radius:7px" onclick="deleteProduct('${safe(p.id)}')">Delete</button>
  </div>
`).join("") || "<p>Nta bicuruzwa.</p>"}

<h3>Orders</h3>
${O.map(o => `
  <div style="background:white;padding:12px;margin:8px 0;border-radius:8px">
    <p><b>Product:</b> ${safe(productName(o.product_id))}</p>
    <p><b>Buyer:</b> ${safe(userName(o.buyer_id))}</p>
    <p><b>Telefone:</b> ${safe(o.buyer_phone || (String(o.buyer_details || "").match(/Telefone:\s*([^\\n]+)/)?.[1]) || "-")}</p>
    <p><b>Ingano:</b> ${safe(o.quantity)} ${safe(o.unit || "kg")}</p>
    <p><b>Ibisobanuro by'ibyo akeneye:</b> ${safe(o.buyer_details || "Nta bisobanuro yatanze.")}</p>
     <p><b>Status:</b> ${safe(orderStatusLabel(o.status))}</p>
    <label for="order-status-${safe(o.id)}"><b>Hindura status:</b></label>
    <select id="order-status-${safe(o.id)}">
      <option value="pending" ${o.status === "pending" ? "selected" : ""}>Pending</option>
      <option value="confirmed" ${o.status === "confirmed" || o.status === "approved" ? "selected" : ""}>Confirmed</option>
      <option value="processing" ${o.status === "processing" ? "selected" : ""}>Processing</option>
      <option value="completed" ${o.status === "completed" ? "selected" : ""}>Completed</option>
      <option value="cancelled" ${o.status === "cancelled" || o.status === "rejected" ? "selected" : ""}>Cancelled</option>
    </select>
    <button onclick="setOrderStatus('${safe(o.id)}',document.getElementById('order-status-${safe(o.id)}').value)">Bika status</button>
    <button onclick="editOrder('${safe(o.id)}')">Hindura ingano</button>
    <button style="background:#dc2626;color:#fff;border:0;padding:8px 12px;border-radius:7px" onclick="deleteOrder('${safe(o.id)}')">Delete Order</button>
  </div>
`).join("") || "<p>Nta Orders.</p>"}


    <h3>Ubusabe bw'imbuto</h3>
    ${S.map(s => `
      <div style="background:white;padding:12px;margin:8px 0;border-radius:8px">
        <b>${safe(s.seed_name)}</b>
        <p>Umuhinzi: ${safe(userName(s.farmer_id))}</p>
        <p>Ingano: ${safe(s.quantity)} | Aho: ${safe(s.location)}</p>
        <p>Telefone: ${safe(s.phone || "-")}</p>
        <p>Status: ${safe(s.status)}</p>
        <button onclick="editSeed('${safe(s.id)}')">Edit</button>
        <button style="background:#dc2626;color:white" onclick="deleteSeedRequest('${safe(s.id)}')">Siba ubusabe</button>
        <button onclick="updateSeedStatus('${safe(s.id)}','approved')">Emeza</button>
        <button onclick="updateSeedStatus('${safe(s.id)}','rejected')">Anga</button>
      </div>`).join("") || "<p>Nta busabe.</p>"}

    <h3>Ubutumwa bw'abakoresha - Messages</h3>
    ${conversations.map(uid => {
      const person = U.find(x => x.id === uid);
      const conversation = M.filter(m => m.user_id === uid);

      return `
        <div style="background:white;padding:12px;margin:10px 0;border-radius:10px">
          <h4>${safe(person?.full_name || uid)}</h4>
          <p>Telefone: ${safe(person?.phone || "-")}</p>
          <p>Email: ${safe(person?.email || "-")}</p>
          ${conversation.map(m => `
            <div style="background:#f1f5f2;padding:10px;margin:6px 0;border-radius:8px">
              <b>${m.sender_id === uid ? "Umukoresha" : "Admin"}</b>
              <p>${safe(m.message)}</p>
              <small>${new Date(m.created_at).toLocaleString()}</small><br>
              <button style="background:#dc2626;color:#fff;border:0;padding:8px 12px;border-radius:7px" onclick="deleteSupportMessage('${safe(m.id)}')">Siba ubu butumwa</button>
            </div>`).join("")}
          <textarea id="reply-${safe(uid)}" placeholder="Subiza uyu mukoresha"></textarea>
          <button onclick="replySupport('${safe(uid)}')">Ohereza igisubizo</button>
        </div>`;
    }).join("") || "<p>Nta butumwa burimo.</p>"}
  `;
}

async function deleteAccount(id) {
  if (currentUser?.role !== "admin") return alert("Admin gusa ni we wemerewe gusiba konti.");
  if (id === currentUser.id) return alert("Ntushobora gusiba konti ya Admin uri gukoresha.");
  if (!confirm("Ugiye gusiba konti n'amakuru yayo ajyanye na orders, ibicuruzwa, imbuto n'ubutumwa. Urabyemeza?")) return;
  const { error } = await db.rpc("admin_delete_user", { target_user_id: id });
  if (error) return alert("Gusiba konti byanze: " + error.message);
  alert("Konti n'amakuru yayo byasibwe neza.");
  await adminDashboard();
}

async function deleteFarmerChallenge(id) {
  if (currentUser?.role !== "admin") return alert("Admin gusa ni we wemerewe gusiba imbogamizi.");
  if (!confirm("Urashaka gusiba iyi raporo burundu?")) return;
  const { error } = await db.from("farmer_challenges").delete().eq("id", id);
  if (error) return alert("Gusiba imbogamizi byanze: " + error.message);
  alert("Imbogamizi yasibwe neza.");
  await adminDashboard();
}

async function deleteSupportMessage(id) {
  if (currentUser?.role !== "admin") return alert("Admin gusa ni we wemerewe gusiba ubutumwa.");
  if (!confirm("Urashaka gusiba ubu butumwa burundu?")) return;
  const { error } = await db.from("support_messages").delete().eq("id", id);
  if (error) return alert("Gusiba ubutumwa byanze: " + error.message);
  alert("Ubutumwa busibwe neza.");
  await adminDashboard();
}
async function viewUserAccount(id) {
  if (currentUser?.role !== 'admin') return alert('Admin gusa ni we wemerewe kureba konti.');
  const c = document.getElementById('content'); c.innerHTML = '<p>Turimo gufungura konti...</p>';
  const results = await Promise.all([db.from('profiles').select('*').eq('id',id).single(),db.from('products').select('*').eq('farmer_id',id).order('created_at',{ascending:false}),db.from('orders').select('*').eq('buyer_id',id).order('created_at',{ascending:false})]);
  const failed=results.find(x=>x.error); if(failed){c.innerHTML='<p>Ntibyashobotse kubona amakuru: '+safe(failed.error.message)+'</p><button onclick="adminDashboard()">Subira kuri Admin</button>';return;}
  const u=results[0].data, ps=results[1].data||[], os=results[2].data||[];
  const roles={farmer:'Umuhinzi',trader:'Umucuruzi',factory:'Uruganda',buyer:'Umuguzi',admin:'Admin'};
  const productHtml=ps.map(p=>'<article style="background:white;padding:12px;margin:10px 0;border-radius:10px">'+(Array.isArray(p.image_urls)&&p.image_urls.length?p.image_urls.map(url=>'<img src="'+safe(url)+'" alt="'+safe(p.name)+'" loading="lazy" style="width:100%;max-width:280px;height:180px;object-fit:cover;border-radius:8px;margin:4px">').join(''):'<p>Nta foto y’igicuruzwa.</p>')+'<h4>'+safe(p.name)+'</h4><p>'+safe(p.category||'-')+' · '+safe(p.quantity)+' '+safe(p.unit||'')+'</p><p>Igiciro: '+safe(p.price)+' RWF / '+safe(p.price_unit||'kg')+'</p><p>Aho giherereye: '+safe(p.location||'-')+'</p><p>'+safe(p.description||'')+'</p></article>').join('')||'<p>Nta bicuruzwa yashyize ku isoko.</p>';
  const orderHtml=os.map(o=>'<article style="background:white;padding:12px;margin:10px 0;border-radius:10px"><p><b>Product ID:</b> '+safe(o.product_id)+'</p><p><b>Ingano:</b> '+safe(o.quantity)+' '+safe(o.unit||'')+'</p><p><b>Telefone:</b> '+safe(o.buyer_phone||'-')+'</p><p><b>Ibisobanuro:</b> '+safe(o.buyer_details||'-')+'</p><p><b>Status:</b> '+safe(orderStatusLabel(o.status))+'</p></article>').join('')||'<p>Nta order yakoze.</p>';
  c.innerHTML='<button onclick="adminDashboard()">← Subira kuri Admin Dashboard</button><h2>Konti y’umukoresha</h2><section style="background:white;padding:18px;border-radius:12px;margin:12px 0">'+(u.avatar_url?'<img src="'+safe(u.avatar_url)+'" alt="Ifoto ya konti" style="width:140px;height:140px;object-fit:cover;border-radius:50%">':'<p>Nta foto ya konti yashyizwemo.</p>')+'<p><b>Amazina:</b> '+safe(u.full_name||'-')+'</p><p><b>Email:</b> '+safe(u.email||'-')+'</p><p><b>Telefone:</b> '+safe(u.phone||'-')+'</p><p><b>Ubwoko bwa konti:</b> '+safe(roles[u.role]||u.role||'-')+'</p><p><b>Konti yafunguwe:</b> '+(u.created_at?new Date(u.created_at).toLocaleString():'-')+'</p></section><h3>Ibicuruzwa yashyize ku isoko ('+ps.length+')</h3>'+productHtml+'<h3>Orders yakoze ('+os.length+')</h3>'+orderHtml;
}
async function editUser(id) {
  if (currentUser?.role !== "admin") return alert("Admin gusa ni we wemerewe guhindura abakoresha.");
  if (id === currentUser.id) {
    return alert("Ntuhindure role ya Admin uri gukoresha.");
  }

  const { data: u, error } = await db.from("profiles")
    .select("*").eq("id", id).single();

  if (error) return alert(error.message);

  const name = prompt("Amazina:", u.full_name || "");
  if (name === null) return;

  const phone = prompt("Telefone:", u.phone || "");
  if (phone === null) return;

  const email = prompt("Email:", u.email || "");
  if (email === null) return;

  const role = prompt("Role: farmer, trader, factory, buyer, admin", u.role);
  if (role === null) return;

  if (!["farmer", "trader", "factory", "buyer", "admin"].includes(role)) {
    return alert("Role ntiyemewe.");
  }

  if (role === "admin" && u.role !== "admin") {
    return alert("Ntitwongeramo abandi Admin muri ubu buryo.");
  }

  const { error: updateError } = await db.from("profiles")
    .update({ full_name: name, phone, email, role })
    .eq("id", id);

  if (updateError) return alert(updateError.message);

  alert("Umukoresha yahinduwe neza.");
  await adminDashboard();
}


async function editProduct(id) {
  const { data: p, error } = await db.from("products")
    .select("*").eq("id", id).single();

  if (error || !p) return alert("Igicuruzwa nticyabonetse.");

  const name = prompt("Izina:", p.name);
  if (name === null) return;

  const quantity = Number(prompt("Ingano:", p.quantity));
  const unit = prompt("Unit:", p.unit);
  const price = Number(prompt("Igiciro RWF:", p.price));
  const price_unit = prompt("Igiciro ni icy'igipimo ki? (kg, toni, umufuka, litiro, igitebo...)", p.price_unit || "kg");
  const location = prompt("Aho giherereye:", p.location);
  const description = prompt("Ibisobanuro:", p.description || "");

  if (!name.trim() || quantity <= 0 || !unit || price < 0 || !location) {
    return alert("Amakuru winjije si yo.");
  }

  const { error: updateError } = await db.from("products")
    .update({ name, quantity, unit, price, price_unit, location, description })
    .eq("id", id);

  if (updateError) return alert(updateError.message);

  alert("Igicuruzwa cyahinduwe neza.");
  await adminDashboard();
}

async function deleteProduct(id) {
  if (currentUser?.role !== "admin") return alert("Admin gusa ni we wemerewe gusiba ibicuruzwa.");
  if (!confirm("Urashaka gusiba iki gicuruzwa?")) return;

  const { error } = await db.from("products").delete().eq("id", id);

  if (error) return alert(error.message);

  alert("Igicuruzwa cyasibwe.");
  await adminDashboard();
}

async function editOrder(id) {
  if (currentUser?.role !== "admin") return alert("Admin gusa ni we wemerewe guhindura order.");
  const { data: o, error } = await db.from("orders")
    .select("*").eq("id", id).single();

  if (error || !o) return alert("Order ntibonetse.");

  const quantity = Number(prompt("Ingano:", o.quantity));
  if (quantity <= 0) return alert("Ingano si yo.");

  const { error: updateError } = await db.from("orders")
    .update({ quantity }).eq("id", id);

  if (updateError) return alert(updateError.message);

  alert("Order yahinduwe neza.");
  await adminDashboard();
}

async function deleteOrder(id) {
  if (currentUser?.role !== "admin") return alert("Admin gusa ni we wemerewe gusiba order.");
  if (!confirm("Urashaka gusiba iyi Order?")) return;

  const { error } = await db.from("orders").delete().eq("id", id);

  if (error) return alert(error.message);

  alert("Order yasibwe.");
  await adminDashboard();
}

async function deleteSeedRequest(id) {
  if (currentUser?.role !== "admin") return alert("Admin gusa ni we wemerewe gusiba ubusabe bw'imbuto.");
  if (!confirm("Urashaka gusiba ubu busabe bw'imbuto burundu?")) return;
  const { error } = await db.from("seed_requests").delete().eq("id", id);
  if (error) return alert("Gusiba ubusabe byanze: " + error.message);
  alert("Ubusabe bw'imbuto busibwe neza.");
  await adminDashboard();
}

async function editSeed(id) {
  if (currentUser?.role !== "admin") return alert("Admin gusa ni we wemerewe guhindura ubusabe bw'imbuto.");
  const { data: s, error } = await db.from("seed_requests")
    .select("*").eq("id", id).single();

  if (error || !s) return alert("Ubusabe ntibubonetse.");

  const seed_name = prompt("Izina ry'imbuto:", s.seed_name);
  if (seed_name === null) return;

  const quantity = prompt("Ingano:", s.quantity);
  if (quantity === null) return;

  const location = prompt("Aho giherereye:", s.location);
  if (location === null) return;

  const { error: updateError } = await db.from("seed_requests")
    .update({ seed_name, quantity, location }).eq("id", id);

  if (updateError) return alert(updateError.message);

  alert("Ubusabe bwahinduwe neza.");
  await adminDashboard();
}

async function updateSeedStatus(id, status) {
  if (currentUser?.role !== "admin") return alert("Admin gusa ni we wemerewe guhindura status y'ubusabe.");
  const { error } = await db.from("seed_requests")
    .update({ status }).eq("id", id);

  if (error) return alert(error.message);

  alert("Status yahinduwe neza.");
  await adminDashboard();
}

async function replySupport(userId) {
  const input = document.getElementById("reply-" + userId);
  const message = input.value.trim();

  if (!message) return alert("Andika igisubizo.");

  const { error } = await db.from("support_messages").insert({
    user_id: userId,
    sender_id: currentUser.id,
    message
  });

  if (error) return alert(error.message);

  alert("Igisubizo cyoherejwe.");
  await adminDashboard();
}

async function logout() {
  if (!db) return;
  try {
    const { error } = await db.auth.signOut();
    if (error) throw error;
    if (notificationRefreshTimer) {
      clearInterval(notificationRefreshTimer);
      notificationRefreshTimer = null;
    }
    currentUser = null;
    products = [];
    showLogin();
    if (window.history && window.history.replaceState) {
      window.history.replaceState(null, "", window.location.pathname + window.location.search + "#home");
    }
    document.getElementById("home")?.scrollIntoView({ behavior: "smooth", block: "start" });
  } catch (error) {
    alert("Gusohoka byanze: " + (error.message || "Ongera ugerageze."));
  }
}

loadSupabase();




function toggleFarmerChallengeFields() {
  const form = document.getElementById("farmerChallengeForm");
  if (!form) return;
  const type = form.elements.farmer_type.value;
  const training = form.elements.needs_training.value;
  const coop = document.getElementById("cooperativeNameWrap");
  const topics = document.getElementById("trainingTopicsWrap");
  if (coop) coop.hidden = type !== "cooperative";
  if (topics) topics.hidden = training !== "true";
}

async function submitFarmerChallenge(event) {
  event.preventDefault();
  if (!currentUser || currentUser.role !== "farmer") return alert("Iyi serivisi igenewe konti z'abahinzi gusa.");
  const form = document.getElementById("farmerChallengeForm");
  const message = document.getElementById("farmerChallengeMessage");
  if (!form) return;
  const values = new FormData(form);
  const farmerType = String(values.get("farmer_type") || "");
  const needsTraining = String(values.get("needs_training") || "");
  const payload = {
    farmer_id: currentUser.id,
    full_name: String(values.get("full_name") || "").trim(),
    national_id: String(values.get("national_id") || "").trim(),
    phone: String(values.get("phone") || "").trim(),
    privacy_consent: true,
    privacy_consent_at: new Date().toISOString(),
    privacy_policy_version: "2026-12-22",
    district: String(values.get("district") || "").trim(),
    sector: String(values.get("sector") || "").trim(),
    cell: String(values.get("cell") || "").trim(),
    village: String(values.get("village") || "").trim(),
    farmer_type: farmerType,
    cooperative_name: farmerType === "cooperative" ? String(values.get("cooperative_name") || "").trim() : null,
    challenges: String(values.get("challenges") || "").trim(),
    needs_training: needsTraining === "true",
    training_topics: needsTraining === "true" ? String(values.get("training_topics") || "").trim() : null
  };
  if (!form.elements.privacy_consent?.checked) return alert("Banza wemere uburyo amakuru yawe akoreshwa.");
  if (!/^[0-9]{16}$/.test(payload.national_id)) return alert("Indangamuntu igomba kuba igizwe n'imibare 16.");
  if (farmerType === "cooperative" && !payload.cooperative_name) return alert("Andika izina rya koperative.");
  if (needsTraining === "true" && !payload.training_topics) return alert("Sobanura amahugurwa ukeneye.");
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true; button.textContent = "Turimo kohereza...";
  try {
    const { error } = await db.from("farmer_challenges").insert(payload);
    if (error) throw error;
    form.reset();
    message.textContent = "Amakuru yawe yoherejwe neza ku buyobozi. Asomwa na Admin gusa.";
  } catch (error) {
    message.textContent = "Kohereza byanze: " + (error.message || "Gerageza nyuma.");
  } finally {
    button.disabled = false; button.textContent = "Ohereza amakuru ku buyobozi";
  }
}
