// ==========================================
// EXPENSE TRACKER SYSTEM - FRONTEND LOGIC
// ==========================================

const API_URL = "https://script.google.com/macros/s/AKfycbwHoH7pcp586K_XXLl3Hy7GPFqnyOsa1fvaXg656brgQ6UheS0P_l7mSUymFUIdcfFpfA/exec";

let allTransactions = [];

// DOM Elements
const form = document.getElementById("transactionForm");
const formTitle = document.getElementById("formTitle");
const submitBtn = document.getElementById("submitBtn");
const cancelEditBtn = document.getElementById("cancelEditBtn");
const refreshBtn = document.getElementById("refreshBtn");
const themeToggle = document.getElementById("themeToggle");
const themeIcon = themeToggle.querySelector(".theme-icon");
const themeLabel = themeToggle.querySelector(".theme-label");

const txnIdInput = document.getElementById("txnId");
const txnTypeInput = document.getElementById("txnType");
const txnDateInput = document.getElementById("txnDate");
const txnCategoryInput = document.getElementById("txnCategory");
const txnAmountInput = document.getElementById("txnAmount");
const txnPaymentInput = document.getElementById("txnPayment");
const txnDescriptionInput = document.getElementById("txnDescription");

const totalIncomeEl = document.getElementById("totalIncome");
const totalExpenseEl = document.getElementById("totalExpense");
const remainingBalanceEl = document.getElementById("remainingBalance");

const transactionsBody = document.getElementById("transactionsBody");
const searchInput = document.getElementById("searchInput");
const filterTypeSelect = document.getElementById("filterType");
const filterDateFromInput = document.getElementById("filterDateFrom");
const filterDateToInput = document.getElementById("filterDateTo");
const loader = document.getElementById("loader");
const emptyState = document.getElementById("emptyState");
const toast = document.getElementById("toast");

// Initialize App
document.addEventListener("DOMContentLoaded", () => {
  initializeTheme();
  setDefaultDate();
  fetchTransactions();
});

function initializeTheme() {
  const savedTheme = localStorage.getItem("theme");
  const preferredTheme = window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  setTheme(savedTheme || preferredTheme);
}

function setTheme(theme) {
  const isDark = theme === "dark";
  document.documentElement.setAttribute("data-theme", isDark ? "dark" : "light");
  themeIcon.textContent = isDark ? "\u2600" : "\u263E";
  themeLabel.textContent = isDark ? "Light Mode" : "Night Mode";
  themeToggle.setAttribute("aria-label", isDark ? "Switch to light mode" : "Switch to dark mode");
  themeToggle.setAttribute("title", isDark ? "Switch to light mode" : "Switch to dark mode");
}

themeToggle.addEventListener("click", () => {
  const currentTheme = document.documentElement.getAttribute("data-theme");
  const nextTheme = currentTheme === "dark" ? "light" : "dark";
  setTheme(nextTheme);
  localStorage.setItem("theme", nextTheme);
});

function setDefaultDate() {
  const today = new Date().toISOString().split("T")[0];
  txnDateInput.value = today;
}

function formatCurrency(amount) {
  return "₹" + Number(amount).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.remove("hidden");
  setTimeout(() => {
    toast.classList.add("hidden");
  }, 3000);
}

// ------------------------------------------
// 1. FETCH ALL TRANSACTIONS (GET)
// ------------------------------------------
async function fetchTransactions() {
  loader.classList.remove("hidden");
  emptyState.classList.add("hidden");

  try {
    const response = await fetch(API_URL);
    const result = await response.json();

    if (result.status === "success") {
      allTransactions = result.transactions || [];
      updateSummaryCards(result.summary);
      renderTransactions();
    } else {
      showToast("Error loading data: " + result.message);
    }
  } catch (error) {
    console.error("Fetch Error:", error);
    showToast("Failed to connect to Google Sheets.");
  } finally {
    loader.classList.add("hidden");
  }
}

function updateSummaryCards(summary) {
  totalIncomeEl.textContent = formatCurrency(summary.totalIncome || 0);
  totalExpenseEl.textContent = formatCurrency(summary.totalExpense || 0);
  remainingBalanceEl.textContent = formatCurrency(summary.balance || 0);
}

// ------------------------------------------
// 2. RENDER & FILTER TABLE
// ------------------------------------------
function renderTransactions() {
  const searchTerm = searchInput.value.toLowerCase().trim();
  const typeFilter = filterTypeSelect.value;
  const dateFrom = filterDateFromInput.value;
  const dateTo = filterDateToInput.value;

  const filtered = allTransactions.filter((txn) => {
    const matchesType = typeFilter === "All" || txn.type === typeFilter;
    const transactionDate = txn.date.slice(0, 10);
    const matchesDate =
      (!dateFrom || transactionDate >= dateFrom) &&
      (!dateTo || transactionDate <= dateTo);
    const matchesSearch =
      txn.category.toLowerCase().includes(searchTerm) ||
      txn.description.toLowerCase().includes(searchTerm) ||
      txn.paymentMethod.toLowerCase().includes(searchTerm) ||
      txn.date.includes(searchTerm);

    return matchesType && matchesDate && matchesSearch;
  });

  transactionsBody.innerHTML = "";

  if (filtered.length === 0) {
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");

  filtered.forEach((txn) => {
    const isIncome = txn.type.toLowerCase() === "income";
    const row = document.createElement("tr");

    row.innerHTML = `
      <td>${txn.date}</td>
      <td><span class="badge ${isIncome ? "badge-income" : "badge-expense"}">${txn.type}</span></td>
      <td>${txn.category}</td>
      <td>${txn.paymentMethod}</td>
      <td>${txn.description || "-"}</td>
      <td class="${isIncome ? "amount-income" : "amount-expense"}">
        ${isIncome ? "+" : "-"}${formatCurrency(txn.amount)}
      </td>
      <td>
        <button class="btn btn-sm btn-edit" onclick="startEdit('${txn.id}')">Edit</button>
        <button class="btn btn-sm btn-delete" onclick="deleteTransaction('${txn.id}')">Delete</button>
      </td>
    `;

    transactionsBody.appendChild(row);
  });
}

// ------------------------------------------
// 3. ADD OR UPDATE TRANSACTION (POST)
// ------------------------------------------
form.addEventListener("submit", async (e) => {
  e.preventDefault();

  const id = txnIdInput.value;
  const isEditing = Boolean(id);

  const payload = {
    action: isEditing ? "update" : "add",
    id: id,
    date: txnDateInput.value,
    type: txnTypeInput.value,
    category: txnCategoryInput.value,
    amount: parseFloat(txnAmountInput.value),
    paymentMethod: txnPaymentInput.value,
    description: txnDescriptionInput.value.trim()
  };

  submitBtn.disabled = true;
  submitBtn.textContent = isEditing ? "Updating..." : "Saving...";

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (result.status === "success") {
      showToast(result.message);
      resetForm();
      await fetchTransactions();
    } else {
      showToast("Error: " + result.message);
    }
  } catch (error) {
    console.error("Submit Error:", error);
    showToast("Failed to save transaction.");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Save Transaction";
  }
});

// ------------------------------------------
// 4. EDIT & DELETE HANDLERS
// ------------------------------------------
function startEdit(id) {
  const txn = allTransactions.find((item) => item.id === id);
  if (!txn) return;

  txnIdInput.value = txn.id;
  txnTypeInput.value = txn.type;
  txnDateInput.value = txn.date;
  txnCategoryInput.value = txn.category;
  txnAmountInput.value = txn.amount;
  txnPaymentInput.value = txn.paymentMethod;
  txnDescriptionInput.value = txn.description;

  formTitle.textContent = "Update Transaction";
  submitBtn.textContent = "Update Transaction";
  cancelEditBtn.classList.remove("hidden");
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function resetForm() {
  form.reset();
  txnIdInput.value = "";
  setDefaultDate();
  formTitle.textContent = "Add New Transaction";
  submitBtn.textContent = "Save Transaction";
  cancelEditBtn.classList.add("hidden");
}

async function deleteTransaction(id) {
  if (!confirm("Are you sure you want to delete this transaction?")) return;

  showToast("Deleting transaction...");

  try {
    const response = await fetch(API_URL, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({ action: "delete", id: id })
    });

    const result = await response.json();

    if (result.status === "success") {
      showToast("Transaction deleted.");
      await fetchTransactions();
    } else {
      showToast("Error: " + result.message);
    }
  } catch (error) {
    console.error("Delete Error:", error);
    showToast("Failed to delete transaction.");
  }
}

// Event Listeners for Live Search, Filter & Refresh
searchInput.addEventListener("input", renderTransactions);
filterTypeSelect.addEventListener("change", renderTransactions);
filterDateFromInput.addEventListener("change", renderTransactions);
filterDateToInput.addEventListener("change", renderTransactions);
cancelEditBtn.addEventListener("click", resetForm);
refreshBtn.addEventListener("click", fetchTransactions);