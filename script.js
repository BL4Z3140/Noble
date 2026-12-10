
const $ = id => document.getElementById(id);

const BACKEND_URL = "https://noble-ai-13ol.onrender.com";

const sidebar = $("sidebar");
const messages = $("messages");
const welcome = $("welcome");
const input = $("userInput");
const modal = $("settingsModal");

let chats = [];

try {
  const saved = JSON.parse(localStorage.getItem("noble_chats") || "[]");
  chats = Array.isArray(saved) ? saved : [];
} catch {
  chats = [];
}

let activeChat = [];
let currentChat = null;
let controller = null;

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

function renderHistory() {
  const box = $("chatHistory");
  box.replaceChildren();

  if (!chats.length) {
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

    btn.addEventListener("click", () => loadChat(index));

    box.appendChild(btn);
  });
}

function loadChat(index) {
  const chat = chats[index];
  if (!chat) return;

  currentChat = chat;
  activeChat = chat.messages || [];

  messages.replaceChildren();

  activeChat.forEach(item => {
    addMessage(
      item.content,
      item.role === "user" ? "user" : "ai"
    );
  });

  sidebar.classList.remove("active");
}

function newChat() {
  if (controller) controller.abort();

  controller = null;
  currentChat = null;
  activeChat = [];

  showWelcome();
  input.value = "";

  $("sendBtn").disabled = false;
  sidebar.classList.remove("active");
}

$("newChatBtn").addEventListener("click", newChat);

$("menuBtn").addEventListener("click", () => {
  sidebar.classList.add("active");
});

$("closeSidebarBtn").addEventListener("click", () => {
  sidebar.classList.remove("active");
});

// Settings: API key is managed securely on Render.
$("settingsBtn").addEventListener("click", () => {
  $("apiKeyInput").value = "";
  $("apiKeyInput").placeholder = "Stored securely on backend";
  $("apiKeyInput").disabled = true;

  $("modelInput").value = "Nemotron 3.5 Super VL";
  $("modelInput").readOnly = true;

  modal.classList.add("show");
  sidebar.classList.remove("active");
});

$("closeSettingsBtn").addEventListener("click", () => {
  modal.classList.remove("show");
});

modal.addEventListener("click", event => {
  if (event.target === modal) {
    modal.classList.remove("show");
  }
});

$("saveSettingsBtn").addEventListener("click", () => {
  modal.classList.remove("show");
  alert("Your AI settings are managed by Noble AI backend!");
});

// Remove old browser-stored API keys.
localStorage.removeItem("noble_api_key");
localStorage.removeItem("noble_ai_api_key_v1");

document.querySelectorAll(".suggestion").forEach(button => {
  button.addEventListener("click", () => {
    input.value = button.dataset.prompt;
    input.focus();
  });
});

$("helpBtn").addEventListener("click", () => {
  alert("Noble AI — Your AI companion.");
});

$("upgradeBtn").addEventListener("click", () => {
  alert("Noble AI Pro features are coming soon!");
});

$("moreBtn").addEventListener("click", () => {
  alert("More Noble AI features coming soon!");
});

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

  const loading = addMessage("Noble AI is thinking...", "ai");

  controller = new AbortController();
  $("sendBtn").disabled = true;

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
    $("sendBtn").disabled = false;
  }
}

$("sendBtn").addEventListener("click", sendMessage);

input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    sendMessage();
  }
});

$("stopBtn").addEventListener("click", () => {
  if (controller) controller.abort();
});

renderHistory();
    
