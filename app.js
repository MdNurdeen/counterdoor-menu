"use strict";
/* CounterDoor customer ordering.
   Data layer: MENU below is the local seed. TODO seam: replace loadMenu()
   with a Supabase fetch once schema.sql is applied and the anon key exists.
   Supabase project ref: rdvoqnplljmwikmqquuw
   (https://rdvoqnplljmwikmqquuw.supabase.co). No keys are invented here.
   Payments: Stripe seam in checkout — Apple Pay + card element mount once
   Stripe keys exist. Card details never touch our servers.
   Phone codes: SMS provider seam — sendCode()/verifyCode() are stubs that
   say plainly they are not connected yet. No silent failures. */

const RESTAURANT = {
  id: "punjabi-kitchen",
  name: "Punjabi Kitchen",
  cuisine: "North Indian",
  city: "Halifax",
  open: true,
  pickupMinutes: 20,
  deliveryMinutes: [35, 45],
  deliveryFeeCents: 399,
  minimumDeliveryCents: 2000,
  taxRate: 0.15, // Nova Scotia HST
  scheduleMaxDays: 3,
};

const MENU = [
  { id: "rec", title: "Recommended", note: "Most ordered at Punjabi Kitchen.", items: [
    { id: "butter-chicken", image: "images/butter-chicken.jpg", name: "Butter Chicken", desc: "Tandoor-roasted chicken simmered in tomato and butter sauce.", priceCents: 1899, badge: "Most ordered", options: spiceOptions() },
    { id: "garlic-naan", image: "images/garlic-naan.jpg", name: "Garlic Naan", desc: "Fresh from the tandoor, brushed with garlic butter.", priceCents: 449, options: [] },
    { id: "biryani", image: "images/biryani.jpg", name: "Chicken Biryani", desc: "Layered basmati rice, saffron, crispy onions, raita on the side.", priceCents: 1749, options: spiceOptions() },
  ]},
  { id: "deals", title: "Deals", note: "Set by the restaurant.", items: [
    { id: "family", image: "images/family.jpg", name: "Family Dinner for Four", desc: "Butter chicken, chana masala, four naan, basmati rice, and four drinks.", priceCents: 5499, badge: "Deal", options: spiceOptions() },
    { id: "lunch", image: "images/lunch.jpg", name: "Lunch Special", desc: "Any curry, rice, and naan. Weekdays until 3 p.m.", priceCents: 1299, badge: "Deal", options: spiceOptions() },
  ]},
  { id: "mains", title: "Mains", items: [
    { id: "tikka", image: "images/tikka.jpg", name: "Chicken Tikka Masala", desc: "Charred chicken in a spiced tomato-cream sauce.", priceCents: 1849, options: spiceOptions() },
    { id: "palak", image: "images/palak.jpg", name: "Palak Paneer", desc: "Spinach curry with house-made paneer. Vegetarian.", priceCents: 1649, options: spiceOptions() },
    { id: "chana", image: "images/chana.jpg", name: "Chana Masala", desc: "Chickpeas in a tangy tomato and onion masala. Vegan.", priceCents: 1549, options: spiceOptions() },
    { id: "lamb", image: "images/lamb.jpg", name: "Lamb Rogan Josh", desc: "Slow-cooked lamb in a rich Kashmiri chilli sauce.", priceCents: 2149, soldOut: true, options: spiceOptions() },
  ]},
  { id: "breads", title: "Breads and Rice", items: [
    { id: "plain-naan", image: "images/plain-naan.jpg", name: "Plain Naan", desc: "Soft tandoor flatbread.", priceCents: 349, options: [] },
    { id: "rice", image: "images/rice.jpg", name: "Basmati Rice", desc: "Steamed long-grain basmati.", priceCents: 449, options: [] },
    { id: "raita", image: "images/raita.jpg", name: "Raita", desc: "Cooling yogurt with cucumber and mint.", priceCents: 299, options: [] },
  ]},
  { id: "drinks", title: "Drinks and Extras", items: [
    { id: "mango-lassi", image: "images/mango-lassi.jpg", name: "Mango Lassi", desc: "Mango and yogurt, lightly sweetened.", priceCents: 549, upsell: true, options: [] },
    { id: "pop", image: "images/pop.jpg", name: "Canned Pop", desc: "Coke, Diet Coke, Sprite, or ginger ale.", priceCents: 199, upsell: true, options: [
      { id: "pop-choice", label: "Choose one", type: "single", required: true, choices: [
        { id: "coke", label: "Coke", priceCents: 0 }, { id: "diet", label: "Diet Coke", priceCents: 0 },
        { id: "sprite", label: "Sprite", priceCents: 0 }, { id: "ginger", label: "Ginger ale", priceCents: 0 },
      ]},
    ]},
    { id: "papad", image: "images/papad.jpg", name: "Papadum (2)", desc: "Crisp lentil wafers with tamarind chutney.", priceCents: 349, upsell: true, options: [] },
  ]},
];

function spiceOptions() {
  return [{ id: "spice", label: "Spice level", type: "single", required: true, choices: [
    { id: "mild", label: "Mild", priceCents: 0 },
    { id: "medium", label: "Medium", priceCents: 0 },
    { id: "hot", label: "Hot", priceCents: 0 },
    { id: "extra-hot", label: "Extra hot", priceCents: 0 },
  ]}, { id: "extras", label: "Extras", type: "multi", required: false, choices: [
    { id: "extra-sauce", label: "Extra sauce", priceCents: 150 },
    { id: "extra-chicken", label: "Extra chicken", priceCents: 500 },
  ]}];
}

/* ---------- state ---------- */
const state = {
  fulfilment: "delivery",
  cart: [], // {key, itemId, name, unitCents, qty, detail}
  tipPercent: 15,
  view: "menu",
  phoneVerified: false,
  search: "",
};
const $ = (id) => document.getElementById(id);
const money = (cents) => "$" + (cents / 100).toFixed(2);
const allItems = () => MENU.flatMap((s) => s.items.map((i) => ({ ...i, section: s.id })));
const findItem = (id) => allItems().find((i) => i.id === id);

/* ---------- menu rendering ---------- */
function renderCategories() {
  $("categoryNav").innerHTML = MENU.map((s) =>
    `<a class="category-link" href="#section-${s.id}" data-section="${s.id}">${s.title}</a>`).join("");
}
function itemCard(item) {

  const badge = item.soldOut
    ? `<span class="badge badge-soldout">Sold out</span>`
    : item.badge ? `<span class="badge${item.badge === "Deal" ? " badge-deal" : ""}">${item.badge}</span>` : "";
  return `<article class="menu-item${item.soldOut ? " sold-out" : ""}" data-item="${item.id}">
    <div class="item-body">
      <p class="item-name">${item.name} ${badge}</p>
      <p class="item-desc">${item.desc}</p>
      <span class="item-price">${money(item.priceCents)}</span>
    </div>
    <div class="item-photo"><img src="${item.image}" alt="${item.name}" loading="lazy" width="640" height="480"></div>
    <button type="button" class="add-button" data-add="${item.id}" ${item.soldOut ? "disabled" : ""}
      aria-label="Add ${item.name} to cart">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg><span>Add</span>
    </button>
  </article>`;
}
function renderMenu() {
  const q = state.search.trim().toLowerCase();
  let visible = 0;
  $("menuSections").innerHTML = MENU.map((section) => {
    const items = section.items.filter((i) =>
      !q || (i.name + " " + i.desc).toLowerCase().includes(q));
    visible += items.length;
    if (!items.length) return "";
    return `<section class="menu-section" id="section-${section.id}">
      <h2>${section.title}</h2>
      ${section.note ? `<p class="section-note">${section.note}</p>` : ""}
      <div class="menu-grid">${items.map(itemCard).join("")}</div>
    </section>`;
  }).join("");
  $("searchEmpty").hidden = visible > 0;
}

/* ---------- cart ---------- */
function cartTotals() {
  const subtotal = state.cart.reduce((sum, l) => sum + l.unitCents * l.qty, 0);
  const deliveryFee = state.fulfilment === "delivery" && subtotal > 0 ? RESTAURANT.deliveryFeeCents : 0;
  const tax = Math.round((subtotal + deliveryFee) * RESTAURANT.taxRate);
  const tip = state.fulfilment === "delivery" ? Math.round(subtotal * state.tipPercent / 100) : 0;
  return { subtotal, deliveryFee, tax, tip, total: subtotal + deliveryFee + tax + tip,
           count: state.cart.reduce((n, l) => n + l.qty, 0) };
}
function addLine(item, qty, detail, unitCents) {
  const key = item.id + "|" + detail;
  const existing = state.cart.find((l) => l.key === key);
  if (existing) existing.qty += qty;
  else state.cart.push({ key, itemId: item.id, name: item.name, unitCents, qty, detail });
  renderCart();
}
function renderCart() {
  const t = cartTotals();
  $("cartCount").hidden = t.count === 0;
  $("cartCount").textContent = t.count;
  $("cartBar").hidden = t.count === 0 || state.view !== "menu";
  $("cartBarLabel").textContent = `View cart (${t.count})`;
  $("cartBarTotal").textContent = money(t.total);
  $("cartEmpty").hidden = t.count > 0;
  $("cartTotals").hidden = t.count === 0;
  $("checkoutButton").disabled = t.count === 0;

  const lineHtml = (l) => `<li class="cart-line">
      <div class="cart-line-body">
        <div class="cart-line-name">${l.name}</div>
        ${l.detail ? `<div class="cart-line-detail">${l.detail}</div>` : ""}
        <span class="line-qty">
          <button type="button" data-dec="${l.key}" aria-label="Remove one ${l.name}">&minus;</button>
          <span>${l.qty}</span>
          <button type="button" data-inc="${l.key}" aria-label="Add one ${l.name}">+</button>
        </span>
      </div>
      <span class="cart-line-price">${money(l.unitCents * l.qty)}</span>
    </li>`;
  $("cartLines").innerHTML = state.cart.map(lineHtml).join("");
  $("summaryLines").innerHTML = state.cart.map((l) =>
    `<li class="cart-line"><div class="cart-line-body">
       <div class="cart-line-name">${l.qty} &times; ${l.name}</div>
       ${l.detail ? `<div class="cart-line-detail">${l.detail}</div>` : ""}
     </div><span class="cart-line-price">${money(l.unitCents * l.qty)}</span></li>`).join("");

  $("subtotalValue").textContent = money(t.subtotal);
  $("deliveryFeeRow").hidden = state.fulfilment !== "delivery";
  $("deliveryFeeValue").textContent = money(t.deliveryFee);
  $("taxValue").textContent = money(t.tax);
  $("tipRow").hidden = state.fulfilment !== "delivery";
  $("tipValue").textContent = money(t.tip);
  $("grandTotalValue").textContent = money(t.total);

  const belowMin = state.fulfilment === "delivery" && t.subtotal > 0 &&
    t.subtotal < RESTAURANT.minimumDeliveryCents;
  $("minimumWarning").hidden = !belowMin;
  if (belowMin) $("minimumWarning").textContent =
    `Add ${money(RESTAURANT.minimumDeliveryCents - t.subtotal)} more to reach the ${money(RESTAURANT.minimumDeliveryCents)} delivery minimum. Pickup has no minimum.`;
  $("checkoutButton").disabled = t.count === 0 || belowMin;

  // Upsells: drinks/extras not already in cart
  const upsells = allItems().filter((i) => i.upsell && !state.cart.some((l) => l.itemId === i.id));
  $("upsellBlock").hidden = t.count === 0 || upsells.length === 0;
  $("upsellItems").innerHTML = upsells.slice(0, 3).map((i) =>
    `<div class="upsell-item"><span>${i.name} <span class="muted">${money(i.priceCents)}</span></span>
     <button type="button" class="btn btn-secondary" data-upsell="${i.id}">Add</button></div>`).join("");

  // Checkout summary mirrors the cart — full price early, no surprises.
  $("sumSubtotal").textContent = money(t.subtotal);
  $("sumDeliveryRow").hidden = state.fulfilment !== "delivery";
  $("sumDelivery").textContent = money(t.deliveryFee);
  $("sumTax").textContent = money(t.tax);
  $("sumTipRow").hidden = state.fulfilment !== "delivery";
  $("sumTip").textContent = money(t.tip);
  $("sumTotal").textContent = money(t.total);
  updatePlaceOrderButton();
}

/* ---------- item modal ---------- */
let modalItem = null, modalQty = 1;
function openItem(item) {
  if (item.soldOut) return;
  if (!item.options || item.options.length === 0) { addLine(item, 1, "", item.priceCents); flashAdded(item.id); return; }
  modalItem = item; modalQty = 1;
  $("itemModalTitle").textContent = item.name;
  $("qtyValue").textContent = "1";
  $("itemModalBody").innerHTML =
    `<img class="modal-photo" src="${item.image}" alt="${item.name}" width="640" height="480"><p class="muted">${item.desc}</p>` + item.options.map((group) => `
    <fieldset class="option-group" data-group="${group.id}">
      <legend>${group.label}${group.required ? "" : " (optional)"}</legend>
      ${group.choices.map((c, idx) => `
        <label class="option-row">
          <span class="option-left">
            <input type="${group.type === "single" ? "radio" : "checkbox"}"
              name="opt-${group.id}" value="${c.id}" data-price="${c.priceCents}" data-label="${c.label}"
              ${group.type === "single" && idx === (group.id === "spice" ? 1 : 0) ? "checked" : ""}>
            ${c.label}
          </span>
          <span class="muted">${c.priceCents ? "+" + money(c.priceCents) : ""}</span>
        </label>`).join("")}
    </fieldset>`).join("") +
    `<label class="field"><span>Note for the kitchen (optional)</span>
       <input type="text" id="itemNote" placeholder="No cilantro, please"></label>`;
  updateModalButton();
  $("itemBackdrop").hidden = false;
}
function modalSelection() {
  const chosen = [...document.querySelectorAll("#itemModalBody input:checked")];
  const extra = chosen.reduce((s, el) => s + Number(el.dataset.price || 0), 0);
  const labels = chosen.map((el) => el.dataset.label);
  const note = ($("itemNote") && $("itemNote").value.trim()) || "";
  if (note) labels.push("Note: " + note);
  return { unitCents: modalItem.priceCents + extra, detail: labels.join(", ") };
}
function updateModalButton() {
  const sel = modalSelection();
  $("addToCartButton").textContent = `Add to cart — ${money(sel.unitCents * modalQty)}`;
}
function flashAdded(itemId) {
  const btn = document.querySelector(`[data-add="${itemId}"]`);
  if (!btn) return;
  const original = btn.innerHTML;
  btn.innerHTML = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m4 12.5 5 5L20 6.5"/></svg>`;
  setTimeout(() => { btn.innerHTML = original; }, 1100);
}

/* ---------- drawer / views ---------- */
function openDrawer() {
  $("drawerBackdrop").hidden = false;
  $("cartDrawer").classList.add("is-open");
  $("cartDrawer").setAttribute("aria-hidden", "false");
}
function closeDrawer() {
  $("drawerBackdrop").hidden = true;
  $("cartDrawer").classList.remove("is-open");
  $("cartDrawer").setAttribute("aria-hidden", "true");
}
function showView(name) {
  state.view = name;
  document.querySelector("main").hidden = name !== "menu";
  renderCart();
  $("checkoutView").hidden = name !== "checkout";
  $("trackingView").hidden = name !== "tracking";
  window.scrollTo({ top: 0 });
}
function setFulfilment(value) {
  state.fulfilment = value;
  document.querySelectorAll("[data-fulfilment]").forEach((b) => {
    const active = b.dataset.fulfilment === value;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll('input[name="fulfilment"]').forEach((r) => { r.checked = r.value === value; });
  $("deliveryPanel").hidden = value !== "delivery";
  renderCart();
}

/* ---------- phone verification (SMS seam) ---------- */
function sendCode() {
  const phone = $("phoneInput").value.trim();
  if (phone.replace(/\D/g, "").length < 10) {
    $("codeStatus").textContent = "Enter a valid mobile number first.";
    return;
  }
  /* TODO: call SMS provider (Twilio or similar) via a server function.
     Until that account exists, say so plainly — never fake a code. */
  $("codeRow").hidden = false;
  $("codeStatus").textContent = "Text codes are not connected yet in this build. This step goes live with the SMS account.";
}
function verifyCode() {
  $("codeStatus").textContent = "Verification is not connected yet in this build.";
}
function updatePlaceOrderButton() {
  const btn = $("placeOrderButton");
  if (!btn) return;
  /* Payment + phone verification seams are not connected yet, so ordering
     stays honestly disabled instead of failing silently. */
  btn.disabled = true;
  btn.textContent = state.phoneVerified ? "Payment not connected yet" : "Verify phone to continue";
  $("placeOrderNote").textContent =
    "This build is the real ordering site with payment and text codes still to connect. No order can be placed yet.";
}

/* ---------- tracking ---------- */
const TRACKING_STEPS = [
  "Order placed", "Accepted by the restaurant", "Being prepared",
  "Driver assigned", "Driver going to the restaurant", "Driver waiting for the food",
  "Picked up", "On the way", "Nearby", "Delivered",
];
function renderTracking(currentStep) {
  $("trackingTimeline").innerHTML = TRACKING_STEPS.map((label, i) =>
    `<li class="${i < currentStep ? "done" : i === currentStep ? "current" : ""}">${label}</li>`).join("");
  $("ratingPanel").hidden = currentStep < TRACKING_STEPS.length - 1;
}
function renderStars(selected) {
  $("starRow").innerHTML = [1, 2, 3, 4, 5].map((n) =>
    `<button type="button" class="star-btn${n <= selected ? " is-on" : ""}" data-star="${n}"
       role="radio" aria-checked="${n === selected}" aria-label="${n} star${n > 1 ? "s" : ""}">
       <svg viewBox="0 0 24 24" width="30" height="30" fill="${n <= selected ? "currentColor" : "none"}"
         stroke="currentColor" stroke-width="1.6" stroke-linejoin="round">
         <path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6.1L12 17l-5.4 2.8 1.1-6.1L3.2 9.4l6.1-.8z"/></svg>
     </button>`).join("");
}

/* ---------- order again (remembered device) ---------- */
function renderOrderAgain() {
  try {
    const saved = JSON.parse(localStorage.getItem("counterdoor-last-order") || "null");
    if (!saved || !saved.lines || !saved.lines.length) return;
    $("orderAgain").hidden = false;
    $("orderAgainSummary").textContent = saved.summary;
    $("orderAgainButton").onclick = () => {
      saved.lines.forEach((l) => {
        const item = findItem(l.itemId);
        if (item && !item.soldOut) addLine(item, l.qty, l.detail, l.unitCents);
      });
      openDrawer();
    };
    $("notYouButton").onclick = () => {
      localStorage.removeItem("counterdoor-last-order");
      $("orderAgain").hidden = true;
    };
  } catch (e) { /* remembered device is optional; menu still works */ }
}

/* ---------- wiring ---------- */
document.addEventListener("click", (e) => {
  const add = e.target.closest("[data-add]");
  if (add) { openItem(findItem(add.dataset.add)); return; }
  const card = e.target.closest(".menu-item");
  if (card && !e.target.closest("button")) { openItem(findItem(card.dataset.item)); return; }
  const upsell = e.target.closest("[data-upsell]");
  if (upsell) { const item = findItem(upsell.dataset.upsell); openItem(item); return; }
  const inc = e.target.closest("[data-inc]"), dec = e.target.closest("[data-dec]");
  if (inc || dec) {
    const key = (inc || dec).dataset.inc || (inc || dec).dataset.dec;
    const line = state.cart.find((l) => l.key === key);
    if (line) { line.qty += inc ? 1 : -1; if (line.qty <= 0) state.cart = state.cart.filter((l) => l !== line); renderCart(); }
    return;
  }
  const toggle = e.target.closest("[data-fulfilment]");
  if (toggle) { setFulfilment(toggle.dataset.fulfilment); return; }
  const tip = e.target.closest("[data-tip]");
  if (tip) {
    state.tipPercent = Number(tip.dataset.tip);
    document.querySelectorAll("[data-tip]").forEach((b) => b.classList.toggle("is-active", b === tip));
    renderCart(); return;
  }
  const star = e.target.closest("[data-star]");
  if (star) { renderStars(Number(star.dataset.star)); return; }
});
$("searchInput").addEventListener("input", (e) => { state.search = e.target.value; renderMenu(); });
$("cartButton").addEventListener("click", openDrawer);
$("cartBar").addEventListener("click", openDrawer);
$("closeDrawer").addEventListener("click", closeDrawer);
$("drawerBackdrop").addEventListener("click", closeDrawer);
$("closeItemModal").addEventListener("click", () => { $("itemBackdrop").hidden = true; });
$("itemBackdrop").addEventListener("click", (e) => { if (e.target === e.currentTarget) e.currentTarget.hidden = true; });
$("itemModalBody").addEventListener("change", updateModalButton);
$("itemModalBody").addEventListener("input", updateModalButton);
$("qtyMinus").addEventListener("click", () => { modalQty = Math.max(1, modalQty - 1); $("qtyValue").textContent = modalQty; updateModalButton(); });
$("qtyPlus").addEventListener("click", () => { modalQty += 1; $("qtyValue").textContent = modalQty; updateModalButton(); });
$("addToCartButton").addEventListener("click", () => {
  const sel = modalSelection();
  addLine(modalItem, modalQty, sel.detail, sel.unitCents);
  $("itemBackdrop").hidden = true;
  openDrawer();
});
$("checkoutButton").addEventListener("click", () => { closeDrawer(); showView("checkout"); renderCart(); });
$("backToMenu").addEventListener("click", () => showView("menu"));
document.querySelectorAll('input[name="fulfilment"]').forEach((r) =>
  r.addEventListener("change", () => setFulfilment(r.value)));
$("whenSelect").addEventListener("change", (e) => {
  $("scheduleField").hidden = e.target.value !== "scheduled";
  if (e.target.value === "scheduled") {
    const input = $("scheduleInput");
    const now = new Date(), max = new Date(Date.now() + RESTAURANT.scheduleMaxDays * 864e5);
    const fmt = (d) => d.toISOString().slice(0, 16);
    input.min = fmt(now); input.max = fmt(max);
  }
});
$("sendCodeButton").addEventListener("click", sendCode);
$("verifyCodeButton").addEventListener("click", verifyCode);
$("submitRatingButton").addEventListener("click", () => {
  $("ratingStatus").textContent = "Thanks. Ratings connect with the live order system.";
});
$("messageRestaurantButton").addEventListener("click", () => {
  $("trackingMeta").textContent = "Messaging connects with the live order system and text messages.";
});
$("messageDriverButton").addEventListener("click", () => {
  $("trackingMeta").textContent = "Driver messaging starts once a driver is assigned.";
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { closeDrawer(); $("itemBackdrop").hidden = true; }
});

/* ---------- init ---------- */
function init() {
  $("restaurantName").textContent = RESTAURANT.name;
  $("restaurantTitle").textContent = RESTAURANT.name;
  $("restaurantMeta").textContent = `${RESTAURANT.cuisine} · ${RESTAURANT.city}`;
  $("statusText").textContent = RESTAURANT.open ? "Open now" : "Closed";
  $("statusDot").classList.toggle("closed", !RESTAURANT.open);
  $("timePromise").textContent =
    `Pickup in ${RESTAURANT.pickupMinutes} min · Delivery in ${RESTAURANT.deliveryMinutes[0]}–${RESTAURANT.deliveryMinutes[1]} min`;
  $("minimumNote").textContent = `Minimum delivery order ${money(RESTAURANT.minimumDeliveryCents)}.`;
  renderCategories();
  renderMenu();
  renderCart();
  renderOrderAgain();
  renderTracking(0);
  renderStars(0);
  setFulfilment("delivery");
}
init();
