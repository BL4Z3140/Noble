
const $ = (id) => document.getElementById(id);

const BACKEND_URL = "https://noble-ai-13ol.onrender.com";

const sidebar = $("sidebar");
const messages = $("messages");
const welcome = $("welcome");
const input = $("userInput");
const modal = $("settingsModal");

let chats = [];
let activeChat = [];
let currentChat = null;
let controller = null;

// Load saved chats
try {
  const saved = JSON.parse(
    localStorage.getItem("noble_chats") || "[]"
  );

  chats = Array.isArray(saved) ? saved : [];
} catch {
  chats = [];
}

function saveChats() {
  localStorage.setItem("noble_chats", JSON.stringify(chats));
}

function showWelcome() {
  messages.replaceChildren(welcome);
}

function addMessage(text, type) {
  welcome.remove();

  const div = document.createElement("div");
  div.className = "message " + type;
  div.textContent = text;

  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;

  return div;
}

// Chat history
function renderHistory() {
  const box = $("chatHistory");

  if (!box) return;

  box.replaceChildren();

  if (chats.length === 0) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = "Your chats will appear here";
    box.appendChild(empty);
    return;
  }

  chats.forEach((chat, index) => {
    const btn = document.createElement("button");

    btn.className = "history-item";
    btn.textContent = chat.title || "New Chat";

    btn.addEventListener("click", () => {
      loadChat(index);
    });

    box.appendChild(btn);
  });
}

function loadChat(index) {
  const chat = chats[index];

  if (!chat) return;

  if (controller) controller.abort();

  controller = null;
  currentChat = chat;
  activeChat = chat.messages || [];

  messages.replaceChildren();

  activeChat.forEach((item) => {
    addMessage(
      item.content,
      item.role === "user" ? "user" : "ai"
    );
  });

  if (sidebar) sidebar.classList.remove("active");
}

function newChat() {
  if (controller) controller.abort();

  controller = null;
  currentChat = null;
  activeChat = [];

  showWelcome();

  input.value = "";

  if ($("sendBtn")) {
    $("sendBtn").disabled = false;
  }

  if (sidebar) sidebar.classList.remove("active");
}

// New chat button
if ($("newChatBtn")) {
  $("newChatBtn").addEventListener("click", newChat);
}

// Mobile menu
if ($("menuBtn")) {
  $("menuBtn").addEventListener("click", () => {
    sidebar.classList.add("active");
  });
}

if ($("closeSidebarBtn")) {
  $("closeSidebarBtn").addEventListener("click", () => {
    sidebar.classList.remove("active");
  });
}

// Settings
if ($("settingsBtn")) {
  $("settingsBtn").addEventListener("click", () => {
    if ($("apiKeyInput")) {
      $("apiKeyInput").value = "";
      $("apiKeyInput").placeholder = "Stored securely on backend";
      $("apiKeyInput").disabled = true;
    }

    if ($("modelInput")) {
      $("modelInput").value = "Nemotron 3.5 Super VL";
      $("modelInput").readOnly = true;
    }

    modal.classList.add("show");

    if (sidebar) sidebar.classList.remove("active");
  });
}

if ($("closeSettingsBtn")) {
  $("closeSettingsBtn").addEventListener("click", () => {
    modal.classList.remove("show");
  });
}

if (modal) {
  modal.addEventListener("click", (event) => {
    if (event.target === modal) {
      modal.classList.remove("show");
    }
  });
}

if ($("saveSettingsBtn")) {
  $("saveSettingsBtn").addEventListener("click", () => {
    modal.classList.remove("show");
    alert("Your settings are managed by Noble AI!");
  });
}

// Remove old browser-stored API keys
localStorage.removeItem("noble_api_key");
localStorage.removeItem("noble_ai_api_key_v1");

// Suggestion buttons
document.querySelectorAll(".suggestion").forEach((button) => {
  button.addEventListener("click", () => {
    input.value = button.dataset.prompt || "";
    input.focus();
  });
});

// Help
if ($("helpBtn")) {
  $("helpBtn").addEventListener("click", () => {
    alert("Noble AI — Helping You, Roasting You. 🔥");
  });
}

// Upgrade
if ($("upgradeBtn")) {
  $("upgradeBtn").addEventListener("click", () => {
    alert("Noble AI Pro features are coming soon!");
  });
}

// More
if ($("moreBtn")) {
  $("moreBtn").addEventListener("click", () => {
    alert("More Noble AI features coming soon!");
  });
}

// Send message
async function sendMessage() {
  const text = input.value.trim();

  if (!text || controller) return;

  input.value = "";

  addMessage(text, "user");

  activeChat.push({
    role: "user",
    content: text
  });

  if (!currentChat) {
    currentChat = {
      title: text.slice(0, 35),
      messages: activeChat
    };

    chats.push(currentChat);
  }

  const loading = addMessage(
    "Noble AI is thinking...",
    "ai"
  );

  controller = new AbortController();

  if ($("sendBtn")) {
    $("sendBtn").disabled = true;
  }

  try {
    const response = await fetch(`${BACKEND_URL}/chat`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        messages: activeChat
      }),
      signal: controller.signal
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "AI request failed.");
    }

    const reply = data.reply || "No response received.";

    loading.textContent = reply;

    activeChat.push({
      role: "assistant",
      content: reply
    });

    saveChats();
    renderHistory();

  } catch (error) {
    loading.textContent =
      error.name === "AbortError"
        ? "Generation stopped."
        : "Error: " + error.message;

  } finally {
    controller = null;

    if ($("sendBtn")) {
      $("sendBtn").disabled = false;
    }
  }
}

if ($("sendBtn")) {
  $("sendBtn").addEventListener("click", sendMessage);
}

// Enter to send
if (input) {
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });
}

// Stop generation
if ($("stopBtn")) {
  $("stopBtn").addEventListener("click", () => {
    if (controller) controller.abort();
  });
}

// Initial setup
renderHistory();
  
