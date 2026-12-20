
const SUPABASE_URL = "https://qdcwqngzjsthykvqhzvf.supabase.co";
const SUPABASE_KEY = "sb_publishable_4-AtXVLFryTjT6rAn1X4tw_F8jocL4w";

let db;
let currentUser = null;
let products = [];

function loadSupabase() {
  const script = document.createElement("script");
  script.src = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";
  script.onload = async () => {
    db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
    const { data } = await db.auth.getSession();
    if (data.session) await loadUser();
    else showLogin();
  };
  script.onerror = () => alert("Supabase ntishoboye gufunguka. Reba internet.");
  document.head.appendChild(script);
}

function safe(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[c]);
}

function layout() {
  document.body.innerHTML = `
  <div style="font-family:Arial;background:#f4f7f5;min-height:100vh;color:#18352b">
    <header style="background:#087b50;color:white;padding:22px;text-align:center">
      <h1>GLOBAL MARKET RWANDA</h1>
      <p>Isoko rihuza abahinzi, abacuruzi n'inganda</p>
    </header>
    <main style="max-width:850px;margin:20px auto;padding:15px">
      <section id="account"></section>
      <section id="content"></section>
    </main>
  </div>`;
}

function showLogin() {
  layout();
  document.getElementById("account").innerHTML = `
    <h2>Iyandikishe cyangwa winjire</h2>
    <input id="name" placeholder="Amazina yawe">
    <input id="email" type="email" placeholder="Email">
    <input id="password" type="password" placeholder="Ijambo ry'ibanga">
    <select id="role">
      <option value="farmer">Umuhinzi</option>
      <option value="trader">Umucuruzi</option>
      <option value="factory">Uruganda</option>
    </select>
    <button onclick="register()">Iyandikishe</button>
    <button onclick="alert('Buto irakora'); signin()">Injira</button>
}
window.signin = signin;
window.register = register;
window.showLogin = showLogin;
async function register() {
  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim().toLowerCase();
  const password = document.getElementById("password").value;
  const role = document.getElementById("role").value;

  if (!name || !email || !password)
    return alert("Uzuza imyanya yose.");
  if (password.length < 6)
    return alert("Ijambo ry'ibanga rigomba kugira inyuguti nibura 6.");

  const { data, error } = await db.auth.signUp({
    email,
    password
  });

  if (error) return alert(error.message);

  if (data.user) {
    const { error: profileError } = await db
      .from("profiles")
      .insert({
  id: data.user.id,
  full_name: name,
  role: role
});

    if (profileError) return alert("Konti yakozwe ariko profile yanze: " + profileError.message);
  }

  alert("Kwiyandikisha byagenze neza. Niba usabwe kwemeza email, banza uyemeze hanyuma winjire.");
  showLogin();
}

async function signin() {
  try {
    if (!db) {
      alert("Supabase ntirafunguka. Ongera ufungure urubuga.");
      return;
    }

    const email = document.getElementById("email").value.trim().toLowerCase();
    const password = document.getElementById("password").value;

    if (!email || !password) {
      alert("Shyiramo email n'ijambo ry'ibanga.");
      return;
    }

    const { error } = await db.auth.signInWithPassword({
      email,
      password
    });

    if (error) {
      alert("Login error: " + error.message);
      return;
    }

    await loadUser();

  } catch (err) {
    alert("Ikibazo: " + err.message);
  }
}

async function loadUser() {
  const { data: authData } = await db.auth.getUser();
  if (!authData.user) return showLogin();

  const { data, error } = await db
    .from("profiles")
    .select("id, full_name, role, avatar_url")
    .eq("id", authData.user.id)
    .single();

  if (error || !data) {
    alert("Umwirondoro wawe ntubonetse. Reba profiles muri Supabase.");
    return;
  }

  currentUser = data;
  await dashboard();
}

async function dashboard() {
  layout();

document.getElementById("account").innerHTML = `
    <div style="text-align:center;padding:15px;">
      <img
        src="${safe(currentUser.avatar_url || 'https://placehold.co/120x120?text=Profile')}"
        alt="Profile picture"
        style="width:120px;height:120px;border-radius:50%;object-fit:cover;"
      >

      <h2>Murakaza neza, ${safe(currentUser.full_name)}</h2>

      <input
  type="file"
  id="profileImage"
  accept="image/*"
  onchange="alert(this.files.length ? 'Ifoto wahisemo: ' + this.files[0].name : 'Nta foto wahisemo')"
>

      <button onclick="uploadProfilePicture()">
        Hindura ifoto ya Profile
      </button>

      <button onclick="logout()">Sohoka</button>
    </div>`;

  const { data, error } = await db
    .from("products")
    .select("id, farmer_id, name, quantity, unit, price, location, description, image_urls, created_at")
    .order("created_at", { ascending: false });

  if (error) return alert("Ntibishobotse kubona imyaka: " + error.message);
  products = data || [];

  if (currentUser.role === "admin") {
    await adminDashboard();
    return;
  }
async function uploadProfilePicture() {
  alert("Button ya Profile irakora!");
  const file = document.getElementById("profileImage").files[0];
alert("Ifoto yatoranyijwe: " + (file ? file.name : "Nta foto wahisemo"));
  if (!file) {
    return alert("Hitamo ifoto yawe.");
  }

  if (!file.type.startsWith("image/")) {
    return alert("Hitamo ifoto gusa.");
  }

  if (file.size > 5 * 1024 * 1024) {
    return alert("Ifoto ntigomba kurenza 5MB.");
  }

  const path = `${currentUser.id}/${Date.now()}-${file.name}`;
alert("Tugiye kohereza ifoto muri Supabase.");
  const { error: uploadError } = await db.storage
    .from("profile-pictures")
    .upload(path, file);

  if (uploadError) {
    return alert("Ifoto yanze kujyaho: " + uploadError.message);
  }

  const { data } = db.storage
    .from("profile-pictures")
    .getPublicUrl(path);

  const { error } = await db
    .from("profiles")
    .update({ avatar_url: data.publicUrl })
    .eq("id", currentUser.id);

  if (error) {
    return alert("Ntibyashobotse kubika ifoto: " + error.message);
  }
currentUser.avatar_url = data.publicUrl;
  alert("Ifoto ya profile yabitswe neza!");
  await dashboard();
}
  let html = `<h2>Ibikorwa</h2>`;

  if (currentUser.role === "farmer") {
    html += `
      <h3>Shyiraho umusaruro wawe</h3>
      <input id="crop" placeholder="Izina ry'igihingwa">

<input id="quantity" type="number" placeholder="Ingano">

<input id="unit" placeholder="Urugero: kg, toni">

<input id="price" type="number" placeholder="Igiciro (RWF)">

<input id="location" placeholder="Aho uherereye">

<textarea id="description" placeholder="Andika ibisobanuro"></textarea>

<label>Hitamo ifoto y'igicuruzwa:</label>

<input id="productImage" type="file" accept="image/*">

<button onclick="addProduct()">Shyiraho umusaruro</button>

      <h3>Saba imbuto</h3>
      <input id="seed" placeholder="Imbuto ukeneye">
      <input id="seedquantity" placeholder="Ingano ukeneye">
      <input id="seedlocation" placeholder="Aho uherereye">
      <button onclick="requestSeed()">Saba imbuto</button>`;
  }

  html += `
    <h3>Ibihingwa biri ku isoko</h3>
    <div id="products"></div>`;

  document.getElementById("content").innerHTML = html;
  listProducts();
}

async function addProduct() {
  const name = document.getElementById("crop").value.trim();
  const quantity = Number(document.getElementById("quantity").value);
  const unit = document.getElementById("unit").value.trim();
  const price = Number(document.getElementById("price").value);
  const location = document.getElementById("location").value.trim();
  const description = document.getElementById("description").value.trim();
  const file = document.getElementById("productImage").files[0];

  if (!name || !quantity || !unit || !price || !location)
    return alert("Uzuza imyanya yose.");

  if (!file) return alert("Hitamo ifoto y'igicuruzwa.");

  if (!file.type.startsWith("image/"))
    return alert("Hitamo ifoto gusa.");

  if (file.size > 5 * 1024 * 1024)
    return alert("Ifoto ntigomba kurenza 5MB.");

  const path = `${currentUser.id}/${Date.now()}-${file.name}`;

  const { error: uploadError } = await db.storage
    .from("product-images")
    .upload(path, file);

  if (uploadError)
    return alert("Ifoto yanze kujyaho: " + uploadError.message);

  const { data: imageData } = db.storage
    .from("product-images")
    .getPublicUrl(path);

  const { error } = await db.from("products").insert({
    farmer_id: currentUser.id,
    name,
    quantity,
    unit,
    price,
    location,
    description,
    image_urls: [imageData.publicUrl]
  });

  if (error) {
    await db.storage.from("product-images").remove([path]);
    return alert("Ntibyakoze: " + error.message);
  }

  alert("Umusaruro n'ifoto byashyizwe ku isoko!");
  await dashboard();
}
function listProducts() {
  const container = document.getElementById("products");
  if (!container) return;

  container.innerHTML = products.map(item => `
    <article style="
      background:white;
      padding:15px;
      margin:12px 0;
      border-radius:12px;
      box-shadow:0 2px 8px rgba(0,0,0,0.12);
    ">

      ${
        item.image_urls && item.image_urls.length > 0
        ? `
          <img
            src="${safe(item.image_urls[0])}"
            alt="${safe(item.name)}"
            style="
              width:100%;
              height:220px;
              object-fit:cover;
              border-radius:10px;
            "
          >
        `
        : `
          <div style="
            background:#eeeeee;
            height:150px;
            display:flex;
            align-items:center;
            justify-content:center;
            border-radius:10px;
          ">
            Nta foto ihari
          </div>
        `
      }

      <h3>${safe(item.name)}</h3>

      <p>Ingano: ${safe(item.quantity)} ${safe(item.unit)}</p>

      <p>Igiciro: ${safe(item.price)} RWF</p>

      <p>Aho giherereye: ${safe(item.location)}</p>

      <p>${safe(item.description || "")}</p>

      ${currentUser.role !== "farmer" ?
        `<input
          type="number"
          id="qty-${safe(item.id)}"
          placeholder="Ingano ushaka"
        >
        <button onclick="order('${safe(item.id)}')">
          Tumiza
        </button>` : ""}

    </article>
  `).join("") || "<p>Nta musaruro urashyirwaho.</p>";
}

async function order(productId) {
  const quantity = Number(document.getElementById("qty-" + productId).value);
  if (!quantity || quantity <= 0) return alert("Andika ingano ushaka.");

  const { error } = await db.from("orders").insert({
    product_id: productId,
    buyer_id: currentUser.id,
    quantity: quantity,
    status: "pending"
  });

  if (error) return alert("Gutumiza byanze: " + error.message);
  alert("Ubusabe bwo gutumiza bwakiriwe!");
}

async function requestSeed() {
  const seed_name = document.getElementById("seed").value.trim();
  const quantity = document.getElementById("seedquantity").value.trim();
  const location = document.getElementById("seedlocation").value.trim();

  if (!seed_name || !quantity || !location)
    return alert("Uzuza imyanya yose.");

  const { error } = await db.from("seed_requests").insert({
    farmer_id: currentUser.id,
    seed_name,
    quantity,
    location,
    status: "pending"
  });

  if (error) return alert("Gusaba imbuto byanze: " + error.message);
  alert("Ubusabe bw'imbuto bwakiriwe!");
}

async function adminDashboard() {
  const c = document.getElementById("content");

  c.innerHTML = "<p>Turimo gufungura Admin Dashboard...</p>";

  const [users, orders, seeds, productList] = await Promise.all([
    db.from("profiles").select("id, full_name, role, created_at"),
    db.from("orders").select("id"),
    db.from("seed_requests").select("id, status"),
    db.from("products").select("id, name, quantity, unit, price, location")
  ]);

  if (users.error || orders.error || seeds.error || productList.error) {
    c.innerHTML = "<h2>Admin Dashboard</h2><p>Ikosa: Reba RLS muri Supabase.</p>";
    return;
  }

  const allUsers = users.data || [];
  const allOrders = orders.data || [];
  const allSeeds = seeds.data || [];
  const allProducts = productList.data || [];

  c.innerHTML = `
    <div style="padding:15px;background:#f4f7f6;border-radius:12px;">

      <h2 style="color:#126b45;">GLOBAL MARKET RWANDA</h2>
      <h3>Admin Dashboard</h3>

      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:12px;">

        <div style="background:white;padding:15px;border-radius:10px;">
          <h3>${allUsers.length}</h3>
          <p>Abakoresha bose</p>
        </div>

        <div style="background:white;padding:15px;border-radius:10px;">
          <h3>${allUsers.filter(u => u.role === "farmer").length}</h3>
          <p>Abahinzi</p>
        </div>

        <div style="background:white;padding:15px;border-radius:10px;">
          <h3>${allUsers.filter(u => u.role === "trader").length}</h3>
          <p>Abacuruzi</p>
        </div>

        <div style="background:white;padding:15px;border-radius:10px;">
          <h3>${allUsers.filter(u => u.role === "factory").length}</h3>
          <p>Inganda</p>
        </div>

        <div style="background:white;padding:15px;border-radius:10px;">
          <h3>${allProducts.length}</h3>
          <p>Ibicuruzwa</p>
        </div>

        <div style="background:white;padding:15px;border-radius:10px;">
          <h3>${allOrders.length}</h3>
          <p>Orders</p>
        </div>

        <div style="background:white;padding:15px;border-radius:10px;">
          <h3>${allSeeds.length}</h3>
          <p>Gusaba imbuto</p>
        </div>

      </div>

      <h3>Abakoresha biyandikishije</h3>

      <div style="overflow-x:auto;background:white;padding:10px;border-radius:10px;">
        <table style="width:100%;border-collapse:collapse;">
          <tr>
            <th>Izina</th>
            <th>Role</th>
            <th>Itariki</th>
          </tr>

          ${allUsers.map(u => `
            <tr>
              <td>${safe(u.full_name || "Nta zina")}</td>
              <td>${safe(u.role)}</td>
              <td>${u.created_at ? new Date(u.created_at).toLocaleDateString() : "-"}</td>
            </tr>
          `).join("")}
        </table>
      </div>

      <h3>Ibicuruzwa biri ku isoko</h3>

      ${allProducts.map(p => `
        <div style="background:white;padding:12px;margin:8px 0;border-radius:8px;">
          <strong>${safe(p.name)}</strong>
          <p>${safe(p.quantity)} ${safe(p.unit)} - ${safe(p.price)} RWF</p>
          <p>${safe(p.location)}</p>
        </div>
      `).join("") || "<p>Nta bicuruzwa birimo.</p>"}

    </div>
  `;
}

  const allUsers = users.data || [];

  c.innerHTML = `
    <h2>Admin Dashboard</h2>
    <p>Abiyandikishije: ${allUsers.length}</p>
    <p>Abahinzi: ${allUsers.filter(u => u.role === "farmer").length}</p>
    <p>Abacuruzi: ${allUsers.filter(u => u.role === "trader").length}</p>
    <p>Inganda: ${allUsers.filter(u => u.role === "factory").length}</p>
    <p>Ibicuruzwa: ${products.length}</p>
    <p>Orders: ${orders.data.length}</p>
    <p>Gusaba imbuto: ${seeds.data.length}</p>`;
}

async function logout() {
  await db.auth.signOut();
  currentUser = null;
  showLogin();
}

loadSupabase();
