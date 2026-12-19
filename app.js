const KEY = "global_market_rwanda_data";

let data = JSON.parse(localStorage.getItem(KEY) || '{"users":[],"products":[],"orders":[],"seeds":[]}');
let currentUser = JSON.parse(sessionStorage.getItem("gmr_user") || "null");

function save() {
  localStorage.setItem(KEY, JSON.stringify(data));
}

function show() {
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
  if (!currentUser) login();
  else dashboard();
}

function login() {
  document.getElementById("account").innerHTML = `
  <h2>Iyandikishe cyangwa winjire</h2>
  <input id="name" placeholder="Amazina yawe">
  <input id="email" placeholder="Email">
  <input id="password" type="password" placeholder="Ijambo ry'ibanga">
  <select id="role">
    <option value="farmer">Umuhinzi</option>
    <option value="trader">Umucuruzi</option>
    <option value="factory">Uruganda</option>
    <option value="admin">Admin</option>
  </select>
  <button onclick="register()">Iyandikishe</button>
  <button onclick="signin()">Injira</button>`;
}

function register() {
  const name = document.getElementById("name").value.trim();
  const email = document.getElementById("email").value.trim().toLowerCase();
  const password = document.getElementById("password").value;
  const role = document.getElementById("role").value;

  if (!name || !email || !password) return alert("Uzuza imyanya yose.");
  if (data.users.some(u => u.email === email)) return alert("Iyi email isanzwe ikoreshwa.");

  data.users.push({name,email,password,role});
  save();
  alert("Kwiyandikisha byagenze neza. Injira.");
}

function signin() {
  const email = document.getElementById("email").value.trim().toLowerCase();
  const password = document.getElementById("password").value;
  const user = data.users.find(u => u.email === email && u.password === password);

  if (!user) return alert("Email cyangwa ijambo ry'ibanga si byo.");
  currentUser = user;
  sessionStorage.setItem("gmr_user", JSON.stringify(user));
  dashboard();
}

function dashboard() {
  const c = document.getElementById("content");
  document.getElementById("account").innerHTML = `
    <h2>Murakaza neza, ${currentUser.name}</h2>
    <button onclick="logout()">Sohoka</button>`;

  if (currentUser.role === "admin") {
    c.innerHTML = `
      <h2>Admin Dashboard</h2>
      <p>Abiyandikishije: ${data.users.length}</p>
      <p>Abahinzi: ${data.users.filter(u=>u.role==="farmer").length}</p>
      <p>Abacuruzi: ${data.users.filter(u=>u.role==="trader").length}</p>
      <p>Inganda: ${data.users.filter(u=>u.role==="factory").length}</p>
      <p>Ibicuruzwa: ${data.products.length}</p>
      <p>Orders: ${data.orders.length}</p>
      <p>Gusaba imbuto: ${data.seeds.length}</p>
      <h3>Abanyamuryango</h3>
      ${data.users.map(u=>`<p>${u.name} — ${u.email} — ${u.role}</p>`).join("")}`;
    return;
  }

  c.innerHTML = `<h2>Ibikorwa</h2>
    ${currentUser.role==="farmer" ? `
      <h3>Shyiraho umusaruro wawe</h3>
      <input id="crop" placeholder="Izina ry'igihingwa">
      <input id="quantity" placeholder="Ingano (kg)">
      <input id="price" placeholder="Igiciro (RWF)">
      <input id="location" placeholder="Aho uherereye">
      <button onclick="addProduct()">Shyiraho umusaruro</button>
      <h3>Saba imbuto</h3>
      <input id="seed" placeholder="Imbuto ukeneye">
      <button onclick="requestSeed()">Saba imbuto</button>` : ""}
    <h3>Ibihingwa biri ku isoko</h3>
    <div id="products"></div>
    <h3>Amabwiriza y'amasoko</h3>
    <p>Reba umusaruro, igiciro n'aho uherereye mbere yo gutumiza.</p>`;

  listProducts();
}

function addProduct() {
  const crop = document.getElementById("crop").value.trim();
  const quantity = document.getElementById("quantity").value;
  const price = document.getElementById("price").value;
  const location = document.getElementById("location").value.trim();

  if (!crop || !quantity || !price || !location) return alert("Uzuza imyanya yose.");

  data.products.push({crop,quantity,price,location,farmer:currentUser.name});
  save();
  alert("Umusaruro washyizwe ku isoko.");
  dashboard();
}

function listProducts() {
  const p = document.getElementById("products");
  if (!p) return;
  p.innerHTML = data.products.map((item,i)=>`
    <article style="background:white;padding:15px;margin:12px 0;border-radius:10px">
      <h3>${item.crop}</h3>
      <p>Ingano: ${item.quantity} kg</p>
      <p>Igiciro: ${item.price} RWF</p>
      <p>Aho giherereye: ${item.location}</p>
      <p>Umuhinzi: ${item.farmer}</p>
      ${currentUser.role!=="farmer" ? `<button onclick="order(${i})">Tumiza</button>` : ""}
    </article>`).join("") || "<p>Nta musaruro urashyirwaho.</p>";
}

function order(i) {
  data.orders.push({product:data.products[i].crop,buyer:currentUser.name});
  save();
  alert("Ubusabe bwo gutumiza bwakiriwe.");
}

function requestSeed() {
  const seed = document.getElementById("seed").value.trim();
  if (!seed) return alert("Andika imbuto ukeneye.");
  data.seeds.push({seed,farmer:currentUser.name});
  save();
  alert("Ubusabe bw'imbuto bwakiriwe.");
}

function logout() {
  sessionStorage.removeItem("gmr_user");
  currentUser = null;
  show();
}

show();
