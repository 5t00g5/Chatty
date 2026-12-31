// AI chat widget: host this on GitHub Pages
(function () {
  function init() {
    if (document.getElementById("ai-chat-btn")) return;

    var style = document.createElement("style");
    style.textContent = `
#ai-chat-btn {
    position: fixed; bottom: 24px; right: 24px; width: 56px; height: 56px;
    border-radius: 50%; background: #ABA1DD; color: #fff; border: none;
    font-size: 26px; cursor: pointer; box-shadow: 0 4px 12px rgba(0,0,0,0.25);
    z-index: 99999; display: flex; align-items: center; justify-content: center;
    transition: transform 0.2s;
  }
  #ai-chat-btn:hover { transform: scale(1.08); }
  #ai-chat-panel {
    display: none; position: fixed; bottom: 92px; right: 24px;
    width: 370px; max-width: calc(100vw - 48px);
    max-height: min(520px, calc(100vh - 116px));
    background: #fff; border-radius: 14px; box-shadow: 0 8px 30px rgba(0,0,0,0.22);
    z-index: 99999; flex-direction: column; overflow: hidden;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
  }
  #ai-chat-header {
    background: #ABA1DD; color: #fff; padding: 14px 16px; display: flex;
    justify-content: space-between; align-items: center; font-size: 15px; font-weight: 600;
  }
  #ai-chat-header button {
    background: none; border: none; color: #fff; font-size: 20px; cursor: pointer; line-height: 1;
  }
  #ai-chat-messages {
    flex: 1; min-height: 0; padding: 14px; overflow-y: auto;
    display: flex; flex-direction: column; gap: 10px;
  }
  .ai-msg {
    max-width: 82%; padding: 10px 14px; border-radius: 18px; font-size: 14px;
    line-height: 1.5; white-space: pre-wrap; overflow-wrap: anywhere;
  }
  .ai-msg.bot { align-self: flex-start; background: #f0f0f0; color: #222; border-bottom-left-radius: 4px; }
  .ai-msg.user { align-self: flex-end; background: #ABA1DD; color: #fff; border-bottom-right-radius: 4px; }
  .ai-typing { align-self: flex-start; display: flex; gap: 4px; padding: 10px 14px; }
  .ai-typing span {
    width: 7px; height: 7px; background: #999; border-radius: 50%;
    animation: ai-bounce 1.4s infinite ease-in-out;
  }
  .ai-typing span:nth-child(1) { animation-delay: -0.32s; }
  .ai-typing span:nth-child(2) { animation-delay: -0.16s; }
  @keyframes ai-bounce { 0%, 80%, 100% { transform: scale(0); } 40% { transform: scale(1); } }
  #ai-chat-input-row { display: flex; padding: 10px 12px; border-top: 1px solid #e8e8e8; gap: 8px; }
  #ai-chat-input {
    flex: 1; min-width: 0; padding: 10px 14px; border: 1px solid #d0d0d0; border-radius: 24px;
    font-size: 16px; outline: none; font-family: inherit; background: #fff; color: #222;
  }
  #ai-chat-input:focus { border-color: #ABA1DD; }
  #ai-chat-send {
    width: 40px; height: 40px; border-radius: 50%; background: #5c4da7; color: #fff;
    border: none; cursor: pointer; font-size: 16px; flex-shrink: 0; align-self: center;
  }
  #ai-chat-send:disabled { background: #b0c4de; cursor: default; }
`;
    document.head.appendChild(style);

    var wrap = document.createElement("div");
    wrap.innerHTML = `
<button type="button" id="ai-chat-btn" onclick="window._toggleAIChat()" title="Chat with us">💬</button>

<div id="ai-chat-panel">
  <div id="ai-chat-header">
    <span>Assistant</span>
    <button type="button" onclick="window._toggleAIChat()" title="Close">✕</button>
  </div>
  <div id="ai-chat-messages">
    <div class="ai-msg bot">Hi! 👋 How can I help you today?</div>
  </div>
  <div id="ai-chat-input-row">
    <input id="ai-chat-input" type="text" placeholder="Type your question..."
           onkeydown="if(event.key==='Enter'){event.preventDefault();window._sendAIChat();}" />
    <button type="button" id="ai-chat-send" onclick="window._sendAIChat()">➤</button>
  </div>
</div>
`;
    document.body.appendChild(wrap);

(function () {
  var WORKER_URL = "https://chatty.ryann-185.workers.dev";
  var history = [];
  var chatOpen = false;

  window._toggleAIChat = function () {
    chatOpen = !chatOpen;
    document.getElementById("ai-chat-panel").style.display = chatOpen ? "flex" : "none";
    if (chatOpen) document.getElementById("ai-chat-input").focus();
  };

  function addEl(className, text) {
    var box = document.getElementById("ai-chat-messages");
    var div = document.createElement("div");
    div.className = className;
    // Turn https addresses into clickable links
    (text || "").split(/(https:\/\/[^\s<>()\[\]]*[^\s<>()\[\].,!?;:'"*])/).forEach(function (part, i) {
      if (i % 2) {
        var a = document.createElement("a");
        a.href = part;
        a.textContent = part;
        a.style.color = "#5c4da7";
        if (className.indexOf("user") > -1) a.style.color = "#fff";
        div.appendChild(a);
      } else {
        div.appendChild(document.createTextNode(part));
      }
    });
    box.appendChild(div);
    box.scrollTop = box.scrollHeight;
    return div;
  }

  window._sendAIChat = async function () {
    var input = document.getElementById("ai-chat-input");
    var sendBtn = document.getElementById("ai-chat-send");
    var text = input.value.trim();
    if (!text || sendBtn.disabled) return;

    addEl("ai-msg user", text);
    input.value = "";
    sendBtn.disabled = true;
    var typing = addEl("ai-typing");
    typing.innerHTML = "<span></span><span></span><span></span>";

    try {
      var resp = await fetch(WORKER_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.concat({ role: "user", text: text }) })
      });
      var data = await resp.json();
      if (!resp.ok || !data.reply) throw new Error(data.error || resp.status);

      addEl("ai-msg bot", data.reply);
      history.push({ role: "user", text: text }, { role: "model", text: data.reply });
      history = history.slice(-20);
    } catch (err) {
      addEl("ai-msg bot", "Something went wrong. Please try again.");
      console.error("Chat error:", err);
    } finally {
      typing.remove();
      sendBtn.disabled = false;
      input.focus();
    }
  };
})();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
