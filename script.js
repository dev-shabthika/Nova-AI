const input = document.getElementById("userInput");
const chatMessages = document.getElementById("chatMessages");
const sendBtn = document.getElementById("sendBtn");
const statusEl = document.getElementById("status");
let controller = null; // set while a request is in progress

function setStatus(text, type = "") {
  statusEl.textContent = text;
  statusEl.className = `status ${type}`;
}

// Escape HTML first, so neither the user nor the model can inject markup
function formatReply(text) {
  const safe = text.replace(/[&<>]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  return safe.split(/```(?:[\w+-]*\n)?/).map((part, i) =>
    i % 2
      ? `<pre><code>${part}</code></pre>`
      : part.replace(/`([^`\n]+)`/g, "<code>$1</code>")
            .replace(/\*\*([^*\n]+)\*\*/g, "<strong>$1</strong>")
  ).join("");
}

function addMessage(type, text) {
  const message = document.createElement("div");
  message.className = `message ${type}`;
  const bubble = document.createElement("div");
  bubble.className = "bubble";
  if (type === "ai-message") bubble.innerHTML = formatReply(text);
  else bubble.textContent = text;
  const time = document.createElement("time");
  time.className = "time";
  time.textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  message.append(bubble, time);
  chatMessages.appendChild(message);
  chatMessages.scrollTop = chatMessages.scrollHeight;
  return message;
}

function resizeInput() {
  input.style.height = "auto";
  input.style.height = `${input.scrollHeight}px`;
}

async function sendMessage() {
  const message = input.value.trim();
  if (!message || controller) return; // blocks double sends

  chatMessages.querySelector(".welcome")?.remove();
  addMessage("user-message", message);
  input.value = "";
  resizeInput();

  const typing = addMessage("ai-message", "");
  typing.querySelector(".bubble").innerHTML =
    '<div class="typing" aria-label="Nova is typing"><i></i><i></i><i></i></div>';

  const current = new AbortController();
  controller = current;
  const timeout = setTimeout(() => current.abort("timeout"), 60000);
  sendBtn.disabled = true;
  setStatus("Thinking…", "busy");

  try {
    const response = await fetch("/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message }),
      signal: current.signal
    });
    const data = await response.json().catch(() => ({}));
    if (controller !== current) return; // New Chat was pressed
    if (!response.ok || !data.reply) {
      throw new Error(data.error || `The server returned an error (${response.status}).`);
    }
    typing.remove();
    addMessage("ai-message", data.reply);
    setStatus("Ready");
  } catch (error) {
    if (controller !== current) return;
    typing.remove();
    let text = error.message;
    if (current.signal.aborted) text = "Nova took too long to reply. Please try again.";
    else if (error instanceof TypeError) text = "Can't reach the server. Check that app.py is running.";
    addMessage("error-message", text);
    setStatus("Last message failed", "error");
    if (!input.value) { input.value = message; resizeInput(); } // ready to resend
  } finally {
    clearTimeout(timeout);
    if (controller === current) {
      controller = null;
      sendBtn.disabled = false;
    }
  }
}

function newChat() {
  controller?.abort();
  controller = null;
  sendBtn.disabled = false;
  chatMessages.replaceChildren(document.getElementById("welcomeTemplate").content.cloneNode(true));
  input.value = "";
  resizeInput();
  setStatus("Ready");
  input.focus();
}

sendBtn.addEventListener("click", sendMessage);
document.getElementById("newChatBtn").addEventListener("click", newChat);
input.addEventListener("input", resizeInput);
input.addEventListener("keydown", event => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    sendMessage();
  }
});
chatMessages.addEventListener("click", event => {
  const suggestion = event.target.closest(".suggestions button");
  if (suggestion) {
    input.value = suggestion.textContent;
    sendMessage();
  }
});

newChat();
