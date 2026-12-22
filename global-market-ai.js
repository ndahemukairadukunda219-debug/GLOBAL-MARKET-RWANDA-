(() => {
  "use strict";
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "gmr-ai-launcher";
  toggle.setAttribute("aria-label", "Fungura GLOBAL MARKET AI");
  toggle.innerHTML = '<span class="gmr-ai-launcher-icon" aria-hidden="true">✦</span><span>GLOBAL MARKET AI</span>';
  const panel = document.createElement("section");
  panel.className = "gmr-ai-panel";
  panel.setAttribute("aria-label", "GLOBAL MARKET AI chat");
  panel.hidden = true;
  panel.innerHTML = `
    <div class="gmr-ai-head">
      <div class="gmr-ai-avatar" aria-hidden="true">✦</div>
      <div class="gmr-ai-head-copy"><strong>GLOBAL MARKET AI</strong><small>Umufasha wa GLOBAL MARKET RWANDA</small></div>
      <button type="button" class="gmr-ai-close" aria-label="Funga ikiganiro">×</button>
    </div>
    <div class="gmr-ai-messages" role="log" aria-live="polite" aria-relevant="additions">
      <div class="gmr-ai-message assistant">Muraho! Ndi GLOBAL MARKET AI. Nabafasha kumenya uko urubuga rukora, kwiyandikisha, gushyira umusaruro ku isoko no gusaba imbuto. Mwambaza ikibazo icyo ari cyo cyose.</div>
    </div>
    <div class="gmr-ai-suggestions">
      <button type="button">Nigute niyandikisha?</button>
      <button type="button">Nigute nakora order?</button>
      <button type="button">Ndasaba nte imbuto?</button>
    </div>
    <form class="gmr-ai-form">
      <input class="gmr-ai-input" type="text" maxlength="1200" placeholder="Andika ikibazo cyawe..." aria-label="Andika ikibazo cyawe" autocomplete="off" required>
      <button type="submit" aria-label="Ohereza ubutumwa">➤</button>
    </form>
    <div class="gmr-ai-foot">Ibisubizo bitangwa na AI. Irinde kohereza ijambo ry'ibanga cyangwa amakuru y'ibanga.</div>
  `;
  document.body.append(toggle, panel);

  const messagesEl = panel.querySelector(".gmr-ai-messages");
  const form = panel.querySelector(".gmr-ai-form");
  const input = panel.querySelector(".gmr-ai-input");
  const close = panel.querySelector(".gmr-ai-close");
  const suggestions = panel.querySelector(".gmr-ai-suggestions");
  const history = [];
  let busy = false;
  let lastSentAt = 0;

  function addMessage(text, who) {
    const node = document.createElement("div");
    node.className = "gmr-ai-message " + who;
    node.textContent = text;
    messagesEl.appendChild(node);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return node;
  }
  function openChat() {
    panel.hidden = false;
    toggle.classList.add("is-open");
    input.focus();
  }
  function closeChat() {
    panel.hidden = true;
    toggle.classList.remove("is-open");
  }
  toggle.addEventListener("click", () => panel.hidden ? openChat() : closeChat());
  close.addEventListener("click", closeChat);
  suggestions.addEventListener("click", event => {
    const btn = event.target.closest("button");
    if (!btn || busy) return;
    input.value = btn.textContent;
    form.requestSubmit();
  });

  form.addEventListener("submit", async event => {
    event.preventDefault();
    const message = input.value.trim();
    if (!message || busy) return;
    const now = Date.now();
    if (now - lastSentAt < 1800) return;
    lastSentAt = now;
    addMessage(message, "user");
    input.value = "";
    busy = true;
    const send = form.querySelector("button");
    send.disabled = true;
    const waiting = addMessage("Ndimo gushaka igisubizo...", "assistant typing");
    try {
      const response = await fetch("/api/ai-chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, history: history.slice(-8) })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Serivisi ya AI ntiyashoboye gusubiza ubu.");
      const answer = String(data.reply || "").trim() || "Mbabarira, sinabonye igisubizo. Mwagerageza kongera kubaza.";
      waiting.textContent = answer;
      waiting.classList.remove("typing");
      history.push({ role: "user", content: message }, { role: "assistant", content: answer });
      if (history.length > 8) history.splice(0, history.length - 8);
    } catch (error) {
      waiting.textContent = error.message + " Mushobora kutwandikira kuri WhatsApp 0786046859.";
      waiting.classList.remove("typing");
    } finally {
      busy = false;
      send.disabled = false;
      input.focus();
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }
  });
})();
