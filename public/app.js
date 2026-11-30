const STORAGE_KEY = "bolkhata-demo-v1";

const seedData = {
  customers: [
    { id: "c1", name: "Ramesh Sharma", phone: "9876543210" },
    { id: "c2", name: "Suresh Kumar", phone: "9876501234" },
    { id: "c3", name: "Mahesh Rao", phone: "9876512345" }
  ],
  transactions: [
    { id: "t1", customerId: "c1", items: "Milk and atta", amount: 240, date: new Date().toISOString() },
    { id: "t2", customerId: "c2", items: "Tea and snacks", amount: 150, date: new Date(Date.now() - 3600000).toISOString() },
    { id: "t3", customerId: "c3", items: "Rice and oil", amount: 380, date: new Date(Date.now() - 7200000).toISOString() },
    { id: "t4", customerId: "c1", items: "Vegetables", amount: 300, date: new Date(Date.now() - 86400000).toISOString() }
  ]
};

let state = loadState();
let recognition = null;
let toastTimer = null;

const $ = (id) => document.getElementById(id);

function loadState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved ? JSON.parse(saved) : structuredClone(seedData);
  } catch (error) {
    console.warn("Could not load saved demo data", error);
    return structuredClone(seedData);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0
  }).format(value || 0);
}

function customerById(id) {
  return state.customers.find((customer) => customer.id === id);
}

function balanceFor(customerId) {
  return state.transactions
    .filter((entry) => entry.customerId === customerId)
    .reduce((total, entry) => total + Number(entry.amount), 0);
}

function totalPending() {
  return state.transactions.reduce((total, entry) => total + Number(entry.amount), 0);
}

function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2300);
}

function speak(message) {
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = $("languageSelect").value;
  utterance.rate = 0.95;
  window.speechSynthesis.speak(utterance);
}

function renderStats() {
  $("totalPending").textContent = money(totalPending());
  $("customerCount").textContent = state.customers.length;
  const today = new Date().toDateString();
  const count = state.transactions.filter((entry) =>
    new Date(entry.date).toDateString() === today
  ).length;
  $("todayCount").textContent = count;
}

function renderCustomers(filter = "") {
  const list = $("customerList");
  const query = filter.trim().toLowerCase();
  const filtered = state.customers.filter((customer) =>
    customer.name.toLowerCase().includes(query)
  );

  if (!filtered.length) {
    list.innerHTML = '<p class="empty-state">No customers found. Add someone to get started.</p>';
    return;
  }

  list.innerHTML = filtered.map((customer) => `
    <div class="customer-item">
      <div>
        <div class="customer-name">${escapeHtml(customer.name)}</div>
        <div class="customer-meta">${escapeHtml(customer.phone || "No phone added")}</div>
      </div>
      <div class="balance">${money(balanceFor(customer.id))}</div>
    </div>
  `).join("");
}

function renderTransactions() {
  const rows = $("transactionRows");
  const recent = [...state.transactions]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 8);

  if (!recent.length) {
    rows.innerHTML = '<tr><td colspan="5" class="empty-state">No entries yet.</td></tr>';
    return;
  }

  rows.innerHTML = recent.map((entry) => {
    const customer = customerById(entry.customerId);
    const date = new Date(entry.date);
    return `<tr>
      <td>${escapeHtml(customer ? customer.name : "Unknown")}</td>
      <td>${escapeHtml(entry.items)}</td>
      <td class="amount">${money(entry.amount)}</td>
      <td>${date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</td>
      <td><button class="delete-entry" data-delete="${entry.id}">Undo</button></td>
    </tr>`;
  }).join("");
}

function renderReminderOptions() {
  const select = $("reminderCustomer");
  const current = select.value;
  select.innerHTML = state.customers.map((customer) =>
    `<option value="${customer.id}">${escapeHtml(customer.name)}</option>`
  ).join("");
  if (state.customers.some((customer) => customer.id === current)) {
    select.value = current;
  }
}

function render() {
  renderStats();
  renderCustomers($("customerSearch").value);
  renderTransactions();
  renderReminderOptions();
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[character]));
}

function normalizeWords(value) {
  return value.toLowerCase().replace(/[.,!?]/g, " ").replace(/\s+/g, " ").trim();
}

function findCustomerFromText(text) {
  const normalized = normalizeWords(text);
  return state.customers.find((customer) =>
    normalized.includes(customer.name.toLowerCase()) ||
    normalized.includes(customer.name.split(" ")[0].toLowerCase())
  );
}

function parseAmount(text) {
  const match = text.match(/(?:₹|rs\.?|rupees?)?\s*(\d{1,7})(?:\s*(?:rupees?|rs))?/i);
  return match ? Number(match[1]) : null;
}

function parseItems(text, customer) {
  let cleaned = normalizeWords(text);
  if (customer) {
    cleaned = cleaned.replace(customer.name.toLowerCase(), "");
    cleaned = cleaned.replace(customer.name.split(" ")[0].toLowerCase(), "");
  }
  cleaned = cleaned.replace(/\b(add|added|udhaar|credit|rupees?|rs|rupee|likh|do|karo|kar|balance|show|check|hai|kitna|pending|how|much|is|the|please)\b/g, " ");
  cleaned = cleaned.replace(/\d+/g, " ").replace(/\s+/g, " ").trim();
  return cleaned || "Shop items";
}

function addTransaction(customer, amount, items) {
  const entry = {
    id: `t${Date.now()}`,
    customerId: customer.id,
    items,
    amount,
    date: new Date().toISOString()
  };
  state.transactions.unshift(entry);
  saveState();
  render();
  const newBalance = balanceFor(customer.id);
  const message = `${customer.name}: ${money(amount)} added. Total balance ${money(newBalance)}.`;
  $("voiceStatus").textContent = message;
  speak(message);
  showToast("Entry added to the ledger.");
}

function handleCommand(rawText) {
  const text = rawText.trim();
  if (!text) {
    setStatus("Please say or type a command first.");
    return;
  }

  const normalized = normalizeWords(text);
  if (normalized.includes("pending") || normalized.includes("kitna udhaar") || normalized.includes("how much")) {
    const message = `Total pending udhaar is ${money(totalPending())}.`;
    setStatus(message);
    speak(message);
    return;
  }

  const customer = findCustomerFromText(text);
  if (normalized.includes("balance") && customer) {
    const message = `${customer.name} has a pending balance of ${money(balanceFor(customer.id))}.`;
    setStatus(message);
    speak(message);
    return;
  }

  const amount = parseAmount(text);
  if (!customer) {
    setStatus("I could not identify the customer. Add the customer first, or check the name and try again.");
    speak("Sorry, customer name samajh nahi aaya. Please try again.");
    return;
  }
  if (!amount || amount <= 0) {
    setStatus("I could not understand the amount. Please say the amount clearly.");
    speak("Kitne rupees add karne hain?");
    return;
  }

  const items = parseItems(text, customer);
  addTransaction(customer, amount, items);
  $("commandInput").value = "";
}

function setStatus(message) {
  $("voiceStatus").textContent = message;
}

function startListening() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    setStatus("Voice recognition is not available in this browser. You can type the same command below.");
    showToast("Please use the text command box on this device.");
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = $("languageSelect").value;
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;

  recognition.onstart = () => {
    $("micButton").classList.add("listening");
    $("micLabel").textContent = "Listening...";
    setStatus("Listening. Say the customer's name, amount and items.");
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    $("commandInput").value = transcript;
    setStatus(`Heard: “${transcript}”`);
    handleCommand(transcript);
  };

  recognition.onerror = (event) => {
    setStatus(`Voice input did not work (${event.error}). Please try again or type the entry.`);
  };

  recognition.onend = () => {
    $("micButton").classList.remove("listening");
    $("micLabel").textContent = "Tap to speak";
  };

  try {
    recognition.start();
  } catch (error) {
    setStatus("Microphone could not start. Please try again or type your entry.");
  }
}

function addCustomer() {
  const name = $("newCustomerName").value.trim();
  const phone = $("newCustomerPhone").value.trim();
  if (!name) {
    showToast("Please enter a customer name.");
    return;
  }
  const exists = state.customers.some((customer) =>
    customer.name.toLowerCase() === name.toLowerCase()
  );
  if (exists) {
    showToast("This customer is already in your ledger.");
    return;
  }

  state.customers.push({ id: `c${Date.now()}`, name, phone });
  saveState();
  $("newCustomerName").value = "";
  $("newCustomerPhone").value = "";
  $("addCustomerForm").classList.add("hidden");
  render();
  showToast(`${name} added.`);
}

function createReminder() {
  const customer = customerById($("reminderCustomer").value);
  if (!customer) {
    showToast("Add a customer first.");
    return;
  }
  const balance = balanceFor(customer.id);
  const message = `Namaste ${customer.name}, this is a friendly reminder from your neighbourhood shop. Your pending balance is ${money(balance)}. Please pay whenever convenient. Thank you for your support!`;
  $("reminderText").textContent = message;
  $("reminderPreview").classList.remove("hidden");

  const phone = (customer.phone || "").replace(/\D/g, "");
  const url = phone
    ? `https://wa.me/91${phone}?text=${encodeURIComponent(message)}`
    : `https://wa.me/?text=${encodeURIComponent(message)}`;
  $("whatsappLink").href = url;
}

function deleteTransaction(id) {
  const entry = state.transactions.find((item) => item.id === id);
  if (!entry) return;
  if (!window.confirm("Undo this credit entry? The customer's balance will be reduced.")) return;
  state.transactions = state.transactions.filter((item) => item.id !== id);
  saveState();
  render();
  showToast("Entry removed.");
}

function resetDemo() {
  if (!window.confirm("Reset all demo customers and transactions?")) return;
  state = structuredClone(seedData);
  saveState();
  $("reminderPreview").classList.add("hidden");
  render();
  showToast("Demo data restored.");
}

$("micButton").addEventListener("click", startListening);
$("processCommand").addEventListener("click", () => handleCommand($("commandInput").value));
$("commandInput").addEventListener("keydown", (event) => {
  if (event.key === "Enter") handleCommand(event.target.value);
});
$("customerSearch").addEventListener("input", (event) => renderCustomers(event.target.value));
$("addCustomerToggle").addEventListener("click", () => $("addCustomerForm").classList.toggle("hidden"));
$("saveCustomer").addEventListener("click", addCustomer);
$("makeReminder").addEventListener("click", createReminder);
$("copyReminder").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("reminderText").textContent);
    showToast("Reminder copied.");
  } catch {
    showToast("Please select and copy the reminder text.");
  }
});
$("resetDemo").addEventListener("click", resetDemo);
$("transactionRows").addEventListener("click", (event) => {
  const id = event.target.dataset.delete;
  if (id) deleteTransaction(id);
});
document.querySelectorAll(".chip").forEach((button) => {
  button.addEventListener("click", () => handleCommand(button.dataset.command));
});

render();
