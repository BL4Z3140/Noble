
const $ = (id) => document.getElementById(id);

const BACKEND_URL = "https://noble-ai-13ol.onrender.com";

const sidebar = $("sidebar");
const messages = $("messages");
const welcome = $("welcome");
const input = $("userInput");
const modal = $("settingsModal");
const historyBox = $("chatHistory");
const historySearch = $("historySearch");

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
  try {
    localStorage.setItem(
      "noble_chats",
      JSON.stringify(chats)
    );
  } catch (error) {
    console.error("Could not save chats:", error);
    alert("Chat storage is full or unavailable.");
  }
}

// Show welcome screen
function showWelcome() {
  messages.replaceChildren(welcome);
}

// Add message to screen
function addMessage(text, type) {
  welcome.remove();

  const div = document.createElement("div");
  div.className = "message " + type;
  div.textContent = text;

  messages.appendChild(div);
  messages.scrollTop = messages.scrollHeight;

  return div;
}

// Render chat history
function renderHistory() {
  if (!historyBox) return;

  historyBox.replaceChildren();

  const query = historySearch
    ? historySearch.value.trim().toLowerCase()
    : "";

  const filtered = chats
    .map((chat, index) => ({ chat, index }))
    .filter(({ chat }) => {
      const title = (chat.title || "New Chat").toLowerCase();

      const content = (chat.messages || [])
        .map(message => message.content || "")
        .join(" ")
        .toLowerCase();

      return title.includes(query) || content.includes(query);
    });

  if (filtered.length === 0) {
    const empty = document.createElement("p");
    empty.className = "history-empty";
    empty.textContent = query
      ? "No matching conversations found."
      : "Your chats will appear here";

    historyBox.appendChild(empty);
    return;
  }

  filtered.forEach(({ chat, index }) => {
    const row = document.createElement("div");
    row.className = "history-row";

    const openBtn = document.createElement("button");
    openBtn.className = "history-item";
    openBtn.textContent = chat.title || "New Chat";
    openBtn.title = "Open chat";

    openBtn.addEventListener("click", () => {
      loadChat(index);
    });

    const renameBtn = document.createElement("button");
    renameBtn.className = "history-action";
    renameBtn.textContent = "✎";
    renameBtn.title = "Rename chat";

    renameBtn.addEventListener("click", () => {
      const newTitle = prompt(
        "Enter new chat name:",
        chat.title || "New Chat"
      );

      if (newTitle === null) return;

      const cleanTitle = newTitle.trim();

      if (!cleanTitle) {
        alert("Chat name cannot be empty.");
        return;
      }

      chat.title = cleanTitle.slice(0, 60);

      saveChats();
      renderHistory();
    });

    const deleteBtn = document.createElement("button");
    deleteBtn.className = "history-action";
    deleteBtn.textContent = "×";
    deleteBtn.title = "Delete chat";

    deleteBtn.addEventListener("click", () => {
      if (!confirm(`Delete "${chat.title || "New Chat"}"?`)) {
        return;
      }

      const wasActive = currentChat === chat;

      chats.splice(index, 1);

      if (wasActive) {
        currentChat = null;
        activeChat = [];
        showWelcome();
      }

      saveChats();
      renderHistory();
    });

    row.appendChild(openBtn);
    row.appendChild(renameBtn);
    row.appendChild(deleteBtn);

    historyBox.appendChild(row);
  });
}

// Search conversations
if (historySearch) {
  historySearch.addEventListener("input", renderHistory);
}

// Open a saved chat
function loadChat(index) {
  const chat = chats[index];

  if (!chat) return;

  if (controller) controller.abort();

  controller = null;
  currentChat = chat;
  activeChat = chat.messages || [];

  messages.replaceChildren();

  if (activeChat.length === 0) {
    showWelcome();
  } else {
    activeChat.forEach(message => {
      addMessage(
        message.content,
        message.role === "user" ? "user" : "ai"
      );
    });
  }

  if (sidebar) sidebar.classList.remove("active");
}

// Create new chat
function newChat() {
  if (controller) controller.abort();

  controller = null;
  currentChat = null;
  activeChat = [];

  showWelcome();

  input.value = "";

  if (sidebar) sidebar.classList.remove("active");
}

if ($("newChatBtn")) {
  $("newChatBtn").addEventListener("click", newChat);
}

// Mobile sidebar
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

    if (modal) modal.classList.add("show");

    if (sidebar) sidebar.classList.remove("active");
  });
}

if ($("closeSettingsBtn")) {
  $("closeSettingsBtn").addEventListener("click", () => {
    if (modal) modal.classList.remove("show");
  });
}

if (modal) {
  modal.addEventListener("click", event => {
    if (event.target === modal) {
      modal.classList.remove("show");
    }
  });
}

if ($("saveSettingsBtn")) {
  $("saveSettingsBtn").addEventListener("click", () => {
    if (modal) modal.classList.remove("show");
    alert("Your settings are managed by Noble AI!");
  });
}

// Remove old browser-stored API keys
localStorage.removeItem("noble_api_key");
localStorage.removeItem("noble_ai_api_key_v1");

// Suggestion buttons
document.querySelectorAll(".suggestion").forEach(button => {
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

  saveChats();
  renderHistory();

  const loading = addMessage(
    "Noble AI is thinking...",
    "ai"
  );

  const requestController = new AbortController();
  controller = requestController;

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
      signal: requestController.signal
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
    if (controller === requestController) {
      controller = null;

      if ($("sendBtn")) {
        $("sendBtn").disabled = false;
      }
    }
  }
}

// Send button
if ($("sendBtn")) {
  $("sendBtn").addEventListener("click", sendMessage);
}

// Enter to send
if (input) {
  input.addEventListener("keydown", event => {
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
                          
