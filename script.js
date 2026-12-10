// =====================================
// NOBLE AI - UPGRADED JAVASCRIPT
// =====================================


const $ = id => document.getElementById(id);

const sidebar = $("sidebar");
const messages = $("messages");
const welcome = $("welcome");
const input = $("userInput");
const modal = $("settingsModal");

let chats = JSON.parse(localStorage.getItem("noble_chats") || "[]");
let activeChat = [];
let controller = null;

function saveChats() {
  localStorage.setItem("noble_chats", JSON.stringify(chats));
}

function showWelcome() {
  messages.replaceChildren(welcome);
  welcome.style.display = "block";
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

  chats.slice().reverse().forEach((chat, index) => {
    const btn = document.createElement("button");
    btn.className = "history-item";
    btn.textContent = chat.title || "New Chat";
    btn.addEventListener("click", () => loadChat(chats.length - 1 - index));
    box.appendChild(btn);
  });
}

function loadChat(index) {
  const chat = chats[index];
  if (!chat) return;

  activeChat = chat.messages || [];
  messages.replaceChildren();

  activeChat.forEach(item => addMessage(item.content, item.role === "user" ? "user" : "ai"));
  sidebar.classList.remove("active");
}

function newChat() {
  activeChat = [];
  showWelcome();
  input.value = "";
  sidebar.classList.remove("active");
}

$("newChatBtn").addEventListener("click", newChat);
$("menuBtn").addEventListener("click", () => sidebar.classList.add("active"));
$("closeSidebarBtn").addEventListener("click", () => sidebar.classList.remove("active"));

$("settingsBtn").addEventListener("click", () => {
  $("apiKeyInput").value = localStorage.getItem("noble_api_key") || "";
  $("modelInput").value = localStorage.getItem("noble_model") || "openrouter/free";
  modal.classList.add("show");
  sidebar.classList.remove("active");
});

$("closeSettingsBtn").addEventListener("click", () => modal.classList.remove("show"));

modal.addEventListener("click", event => {
  if (event.target === modal) modal.classList.remove("show");
});

$("saveSettingsBtn").addEventListener("click", () => {
  localStorage.setItem("noble_api_key", $("apiKeyInput").value.trim());
  localStorage.setItem("noble_model", $("modelInput").value.trim() || "openrouter/free");
  modal.classList.remove("show");
  alert("Settings saved!");
});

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
  if (!text) return;

  const apiKey = localStorage.getItem("noble_api_key");
  const model = localStorage.getItem("noble_model") || "openrouter/free";

  if (!apiKey) {
    alert("Please add your API key in Settings first.");
    return;
  }

  input.value = "";
  addMessage(text, "user");

  activeChat.push({ role: "user", content: text });

  const loading = addMessage("Noble AI is thinking...", "ai");
  controller = new AbortController();
  $("sendBtn").disabled = true;

  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        messages: activeChat
      }),
      signal: controller.signal
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || "Request failed");

    const reply = data.choices?.[0]?.message?.content || "I couldn't generate a response.";
    loading.textContent = reply;
    activeChat.push({ role: "assistant", content: reply });

    if (!chats.length || chats[chats.length - 1].messages !== activeChat) {
      chats.push({
        title: text.slice(0, 35),
        messages: activeChat
      });
    }

    saveChats();
    renderHistory();

  } catch (error) {
    loading.textContent = error.name === "AbortError"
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

    
        
