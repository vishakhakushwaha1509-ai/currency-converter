// Free exchange-rate API, no API key needed (rates refresh once a day).
const API_URL = "https://open.er-api.com/v6/latest/";
const CACHE_MS = 10 * 60 * 1000; // reuse fetched rates for 10 minutes

const amountEl = document.getElementById("amount");
const fromEl = document.getElementById("from");
const toEl = document.getElementById("to");
const swapBtn = document.getElementById("swap");
const resultEl = document.querySelector(".result");
const fromText = document.getElementById("from-text");
const toText = document.getElementById("to-text");
const rateText = document.getElementById("rate-text");
const updatedText = document.getElementById("updated-text");
const errorEl = document.getElementById("error");

const cache = {};      // { USD: { rates, updated, fetchedAt } }
let requestId = 0;     // ignores outdated responses if the user changes inputs quickly

const names = new Intl.DisplayNames(["en"], { type: "currency" });

function showError(message) {
  errorEl.textContent = message;
  errorEl.hidden = false;
}

function clearError() {
  errorEl.hidden = true;
}

// Fetch rates for a base currency (uses cache when fresh).
async function getRates(base) {
  const hit = cache[base];
  if (hit && Date.now() - hit.fetchedAt < CACHE_MS) return hit;

  const response = await fetch(API_URL + base);
  if (!response.ok) throw new Error("Server error " + response.status);

  const data = await response.json();
  if (data.result !== "success") throw new Error("API returned an error");

  cache[base] = {
    rates: data.rates,
    updated: data.time_last_update_utc,
    fetchedAt: Date.now(),
  };
  return cache[base];
}

// Format a number as money; fall back to plain text if the code is unsupported.
function formatMoney(value, code) {
  try {
    return new Intl.NumberFormat(undefined, { style: "currency", currency: code }).format(value);
  } catch {
    return value.toLocaleString(undefined, { maximumFractionDigits: 2 }) + " " + code;
  }
}

function fillSelect(select, codes, selected) {
  select.innerHTML = "";
  codes.forEach((code) => {
    const option = document.createElement("option");
    option.value = code;
    option.textContent = `${code} - ${names.of(code) || code}`;
    select.appendChild(option);
  });
  select.value = selected;
  select.disabled = false;
}

async function convert() {
  const id = ++requestId;
  const amount = parseFloat(amountEl.value);

  if (!Number.isFinite(amount) || amount < 0) {
    showError("Enter an amount of 0 or more.");
    toText.textContent = "–";
    return;
  }

  clearError();
  resultEl.classList.add("loading");

  try {
    const { rates, updated } = await getRates(fromEl.value);
    if (id !== requestId) return; // a newer request replaced this one

    const rate = rates[toEl.value];
    if (rate === undefined) throw new Error("Rate not available");

    fromText.textContent = formatMoney(amount, fromEl.value) + " =";
    toText.textContent = formatMoney(amount * rate, toEl.value);
    rateText.textContent =
      `1 ${fromEl.value} = ${rate.toLocaleString(undefined, { maximumFractionDigits: 4 })} ${toEl.value}`;
    updatedText.textContent = "Rates updated " + new Date(updated).toLocaleString();
  } catch (err) {
    if (id !== requestId) return;
    showError("Could not load exchange rates. Check your internet connection and try again.");
    console.error(err);
  } finally {
    if (id === requestId) resultEl.classList.remove("loading");
  }
}

async function init() {
  try {
    const { rates } = await getRates("USD");
    const codes = Object.keys(rates).sort();
    fillSelect(fromEl, codes, "USD");
    fillSelect(toEl, codes, "INR");
    convert();
  } catch (err) {
    showError("Could not load currencies. Check your internet connection and reload the page.");
    console.error(err);
  }
}

// Convert automatically whenever an input changes.
amountEl.addEventListener("input", convert);
fromEl.addEventListener("change", convert);
toEl.addEventListener("change", convert);

swapBtn.addEventListener("click", () => {
  [fromEl.value, toEl.value] = [toEl.value, fromEl.value];
  convert();
});

init();
