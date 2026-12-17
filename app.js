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

/* TODO: remove TEST_CODE when real SMS verification is connected.
   Temporary so the full flow can be reviewed before SMS setup. */
const TEST_CODE = "123456";

const RESTAURANT = {
  id: "punjabi-kitchen",
  name: "Punjabi Kitchen",
  cuisine: "North Indian",
  city: "Halifax",
  open: true,
  pickupMinutes: 20,
  deliveryMinutes: [35, 45],
  /* Delivery fee (owner-set in restaurant app, behind owner access):
     base fee covers up to includedKm, then perKmCents per extra km
     (started km). Sample values only. */
  deliveryBaseFeeCents: 500,
  deliveryIncludedKm: 3,
  deliveryPerKmCents: 100,
  deliveryMaxKm: 20,
  lat: 44.6425, lon: -63.5780, /* sample restaurant location */
  minimumDeliveryCents: 2000,
  taxRate: 0.15, // Nova Scotia HST
  scheduleMaxDays: 3,
  /* Sample seed details — replaced by each restaurant's real details. */
  address: "1234 Spring Garden Road, Halifax, NS",
  phoneDisplay: "(902) 555-0142",
  phoneHref: "tel:+19025550142",
  hoursToday: "11 a.m. – 10 p.m.",
  closesAt: "10 p.m.",
  deliveryArea: "Halifax peninsula and nearby",
};

const MENU = [
  { id: "deals", title: "Deals", note: "Save when you order direct.", items: [
    { id: "family", tags:["Spicy option"], image: "images/family.jpg", name: "Family Dinner for Four", desc: "Butter chicken, chana masala, four naan, basmati rice, and four drinks.", priceCents: 5499, badge: "Deal", meta: "Serves 4 · $13.75 per person", options: spiceOptions() },
    { id: "lunch", tags:["Spicy option"], image: "images/lunch.jpg", name: "Lunch Special", desc: "Any curry, rice, and naan. Weekdays until 3 p.m.", priceCents: 1299, badge: "Deal", meta: "Curry + rice + naan in one price", options: spiceOptions() },
  ]},
  { id: "rec", title: "Recommended", note: "Most ordered at Punjabi Kitchen.", items: [
    { id: "butter-chicken", tags:["Spicy option"], image: "images/butter-chicken.jpg", name: "Butter Chicken", desc: "Tandoor-roasted chicken simmered in tomato and butter sauce.", priceCents: 1899, badge: "Most ordered", options: spiceOptions() },
    { id: "garlic-naan", tags:["Vegetarian"], image: "images/garlic-naan.jpg", name: "Garlic Naan", desc: "Fresh from the tandoor, brushed with garlic butter.", priceCents: 449, options: [] },
    { id: "biryani", tags:["Spicy option"], image: "images/biryani.jpg", name: "Chicken Biryani", desc: "Layered basmati rice, saffron, crispy onions, raita on the side.", priceCents: 1749, options: spiceOptions() },
  ]},
  { id: "mains", title: "Mains", note: "Curries made to order — pick your spice level.", items: [
    { id: "tikka", tags:["Spicy option"], image: "images/tikka.jpg", name: "Chicken Tikka Masala", desc: "Charred chicken in a spiced tomato-cream sauce.", priceCents: 1849, options: spiceOptions() },
    { id: "palak", tags:["Vegetarian","Spicy option"], image: "images/palak.jpg", name: "Palak Paneer", desc: "Spinach curry with house-made paneer. Vegetarian.", priceCents: 1649, options: spiceOptions() },
    { id: "chana", tags:["Vegan","Spicy option"], image: "images/chana.jpg", name: "Chana Masala", desc: "Chickpeas in a tangy tomato and onion masala. Vegan.", priceCents: 1549, options: spiceOptions() },
    { id: "lamb", tags:["Spicy"], image: "images/lamb.jpg", name: "Lamb Rogan Josh", desc: "Slow-cooked lamb in a rich Kashmiri chilli sauce.", priceCents: 2149, soldOut: true, options: spiceOptions() },
  ]},
  { id: "breads", title: "Breads and Rice", note: "Fresh from the tandoor, ready to soak up the sauce.", items: [
    { id: "plain-naan", tags:["Vegan"], image: "images/plain-naan.jpg", name: "Plain Naan", desc: "Soft tandoor flatbread.", priceCents: 349, options: [] },
    { id: "rice", tags:["Vegan"], image: "images/rice.jpg", name: "Basmati Rice", desc: "Steamed long-grain basmati.", priceCents: 449, options: [] },
    { id: "raita", tags:["Vegetarian"], image: "images/raita.jpg", name: "Raita", desc: "Cooling yogurt with cucumber and mint.", priceCents: 299, options: [] },
  ]},
  { id: "drinks", title: "Drinks and Extras", note: "The finishing touches.", items: [
    { id: "mango-lassi", tags:["Vegetarian"], image: "images/mango-lassi.jpg", name: "Mango Lassi", desc: "Mango and yogurt, lightly sweetened.", priceCents: 549, upsell: true, options: [] },
    { id: "pop", image: "images/pop.jpg", name: "Canned Pop", desc: "Coke, Diet Coke, Sprite, or ginger ale.", priceCents: 199, upsell: true, options: [
      { id: "pop-choice", label: "Choose one", type: "single", required: true, choices: [
        { id: "coke", label: "Coke", priceCents: 0 }, { id: "diet", label: "Diet Coke", priceCents: 0 },
        { id: "sprite", label: "Sprite", priceCents: 0 }, { id: "ginger", label: "Ginger ale", priceCents: 0 },
      ]},
    ]},
    { id: "papad", tags:["Vegan"], image: "images/papad.jpg", name: "Papadum (2)", desc: "Crisp lentil wafers with tamarind chutney.", priceCents: 349, upsell: true, options: [] },
  ]},
];

function spiceOptions() {
  return [{ id: "spice", label: "Spice level", type: "single", required: true, defaultChoiceId: "medium", choices: [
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
  verifiedPhoneDigits: "",
  when: "asap",
  justAddedUpsell: null,
  search: "",
  deliveryDistanceKm: null, // set from address suggestion / location
  deliveryDistanceEstimated: false,
};
const $ = (id) => document.getElementById(id);
const money = (cents) => "$" + (cents / 100).toFixed(2);
/* Escape ALL text rendered via innerHTML — kitchen notes, names, API labels.
   A note like <img onerror=...> must show as text, never run. */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (ch) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
const allItems = () => MENU.flatMap((s) => s.items.map((i) => ({ ...i, section: s.id })));
const findItem = (id) => allItems().find((i) => i.id === id);
const MAX_QTY = 20; // per line; larger orders should call the restaurant

/* ---------- menu rendering ---------- */
function renderCategories() {
  const short = { breads: "Breads", drinks: "Drinks", rec: "Recommended" };
  $("categoryNav").innerHTML = MENU.map((s, i) =>
    `<a class="category-link${i === 0 ? " is-active" : ""}" href="#section-${esc(s.id)}" data-section="${esc(s.id)}"${i === 0 ? ' aria-current="true"' : ""}>${esc(short[s.id] || s.title)}</a>`).join("");
}
let sectionObserver = null;
function setActiveSection(id) {
  const nav = $("categoryNav");
  document.querySelectorAll(".category-link").forEach((link) => {
    const active = link.dataset.section === id;
    link.classList.toggle("is-active", active);
    if (active) {
      link.setAttribute("aria-current", "true");
      /* Scroll ONLY the tab bar horizontally. scrollIntoView here could drag
         the whole page vertically and made the bar feel unsteady (Noor). */
      const left = link.offsetLeft, right = left + link.offsetWidth;
      if (left < nav.scrollLeft + 12) nav.scrollTo({ left: Math.max(0, left - 12), behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      else if (right > nav.scrollLeft + nav.clientWidth - 12)
        nav.scrollTo({ left: right - nav.clientWidth + 12, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    } else link.removeAttribute("aria-current");
  });
}
function observeSections() {
  if (sectionObserver) sectionObserver.disconnect();
  if (!("IntersectionObserver" in window)) return;
  sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => { if (entry.isIntersecting) setActiveSection(entry.target.id.replace("section-", "")); });
  }, { rootMargin: "-118px 0px -62% 0px", threshold: 0 });
  document.querySelectorAll(".menu-section").forEach((s) => sectionObserver.observe(s));
}
function announce(message) { const el = $("liveStatus"); if (el) el.textContent = message; }
let toastTimer = null;
function showToast(message) {
  const toast = $("addedToast"); if (!toast) return;
  $("addedToastText").textContent = message;
  toast.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { toast.hidden = true; }, 3200);
}
function highlight(text) {
  const q = state.search.trim();
  if (!q) return esc(text);
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return esc(text);
  return esc(text.slice(0, i)) + "<mark>" + esc(text.slice(i, i + q.length)) + "</mark>" + esc(text.slice(i + q.length));
}
function itemQty(itemId) {
  return state.cart.filter((l) => l.itemId === itemId).reduce((n, l) => n + l.qty, 0);
}
function addControl(item) {
  if (item.soldOut) return `<button type="button" class="add-button" data-add="${esc(item.id)}" disabled aria-label="${esc(item.name)} is sold out"><span>Sold out</span></button>`;
  if (!RESTAURANT.open) return `<button type="button" class="add-button" data-add="${esc(item.id)}" disabled aria-label="Restaurant is closed"><span>Closed</span></button>`;
  const qty = itemQty(item.id);
  if (qty > 0) return `<span class="row-stepper" role="group" aria-label="${esc(item.name)} quantity in cart">
      <button type="button" data-row-dec="${item.id}" aria-label="Remove one ${esc(item.name)}">&minus;</button>
      <span aria-live="polite">${qty}</span>
      <button type="button" data-row-inc="${item.id}" aria-label="Add one more ${esc(item.name)}">+</button>
    </span>`;
  return `<button type="button" class="add-button" data-add="${esc(item.id)}" aria-label="Add ${esc(item.name)} to cart">
      <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg><span>Add</span>
    </button>`;
}
function renderAddControls() {
  document.querySelectorAll("[data-add-wrap]").forEach((wrap) => {
    const item = findItem(wrap.dataset.addWrap);
    if (item) wrap.innerHTML = addControl(item);
  });
}
function itemCard(item, eager) {
  const badge = item.soldOut
    ? `<span class="badge badge-soldout">Sold out</span>`
    : item.badge ? `<span class="badge${item.badge === "Deal" ? " badge-deal" : ""}">${esc(item.badge)}</span>` : "";
  const tagHtml = (item.tags || []).map((t) =>
    `<span class="tag${t === "Vegan" || t === "Vegetarian" ? " tag-veg" : ""}">${esc(t)}</span>`).join("");
  return `<article class="menu-item${item.soldOut ? " sold-out" : ""}" data-item="${esc(item.id)}">
    <div class="item-body">
      <h3 class="item-name">${highlight(item.name)} ${badge}</h3>
      <p class="item-desc">${highlight(item.desc)}</p>
      ${item.meta ? `<p class="item-meta">${esc(item.meta)}</p>` : ""}
      ${tagHtml ? `<p class="item-tags">${tagHtml}</p>` : ""}
      <span class="item-price">${money(item.priceCents)}</span>
    </div>
    <div class="item-photo"><img src="${esc(item.image)}" alt="${esc(item.name)}" loading="${eager ? "eager" : "lazy"}" decoding="async" width="640" height="480"></div>
    <div class="add-wrap" data-add-wrap="${esc(item.id)}">${addControl(item)}</div>
  </article>`;
}
function renderMenu() {
  const q = state.search.trim().toLowerCase();
  let visible = 0;
  $("menuSections").innerHTML = MENU.map((section) => {
    const items = section.items.filter((i) =>
      !q || (i.name + " " + i.desc + " " + (i.tags || []).join(" ")).toLowerCase().includes(q));
    visible += items.length;
    if (!items.length) return "";
    return `<section class="menu-section" id="section-${esc(section.id)}">
      <h2>${esc(section.title)}</h2>
      <div class="menu-grid${section.id === "deals" && !q ? " deals-row" : ""}">${items.map((i) => itemCard(i, section.id === "deals" && !q)).join("")}</div>
    </section>`;
  }).join("");
  $("searchEmpty").hidden = visible > 0;
  $("searchClear").hidden = !q;
  const status = $("searchStatus");
  status.hidden = !q;
  if (q) status.textContent = visible === 1 ? "1 item found" : `${visible} items found`;
  observeSections();
}

/* ---------- cart ---------- */
function deliveryFeeForKm(km) {
  if (km == null || !isFinite(km)) return null;
  const extraKm = Math.max(0, Math.ceil(km - RESTAURANT.deliveryIncludedKm));
  return RESTAURANT.deliveryBaseFeeCents + extraKm * RESTAURANT.deliveryPerKmCents;
}
function distanceKm(lat1, lon1, lat2, lon2) {
  const R = 6371, rad = (d) => d * Math.PI / 180;
  const a = Math.sin(rad(lat2-lat1)/2)**2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lon2-lon1)/2)**2;
  return 2 * R * Math.asin(Math.sqrt(a));
}
function setDeliveryDistance(km, estimated) {
  state.deliveryDistanceKm = km == null ? null : Math.round(km * 10) / 10;
  state.deliveryDistanceEstimated = !!estimated;
  const note = $("areaNote");
  if (note) {
    if (state.deliveryDistanceKm == null)
      note.textContent = `Delivery fee depends on distance: ${money(RESTAURANT.deliveryBaseFeeCents)} covers the first ${RESTAURANT.deliveryIncludedKm} km, then ${money(RESTAURANT.deliveryPerKmCents)} per extra km. Enter your address to see your exact fee before you pay.`;
    else if (state.deliveryDistanceKm > RESTAURANT.deliveryMaxKm)
      note.textContent = `That address is about ${state.deliveryDistanceKm.toFixed(1)} km away, outside our delivery area. Choose pickup, or call us and we will see what we can do.`;
    else
      note.textContent = `About ${state.deliveryDistanceKm.toFixed(1)} km away${estimated ? " (estimated from postal code)" : ""} — delivery fee ${money(deliveryFeeForKm(state.deliveryDistanceKm))}, shown in your total before you pay.`;
  }
  renderCart();
}
/* Sample postal-area distances (km) when no exact coordinates are known.
   Real system geocodes the address server-side. */
const POSTAL_KM = { B3H:2, B3J:1, B3K:3, B3L:4, B3M:6, B3N:8, B3P:5, B3S:10, B3T:12, B3V:14, B3W:9, B3X:11, B3Y:13, B3Z:15, B4A:9, B4B:11, B4C:13, B4E:16, B4G:18, B4H:17 };
function estimateFromPostal() {
  if (state.deliveryDistanceKm != null && !state.deliveryDistanceEstimated) return;
  const postal = ($("postalInput").value || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const addr = ($("addressInput").value || "").trim();
  const km = POSTAL_KM[postal.slice(0,3)];
  if (addr && km != null) setDeliveryDistance(km, true);
  else if (state.deliveryDistanceEstimated) setDeliveryDistance(null, false);
}
function cartTotals() {
  const subtotal = state.cart.reduce((sum, l) => sum + l.unitCents * l.qty, 0);
  const feeKnown = state.fulfilment === "delivery" && state.deliveryDistanceKm != null &&
    state.deliveryDistanceKm <= RESTAURANT.deliveryMaxKm;
  const deliveryFee = state.fulfilment === "delivery" && subtotal > 0 && feeKnown
    ? deliveryFeeForKm(state.deliveryDistanceKm) : 0;
  const tax = Math.round((subtotal + deliveryFee) * RESTAURANT.taxRate);
  const tip = state.fulfilment === "delivery" ? Math.round(subtotal * state.tipPercent / 100) : 0;
  return { subtotal, deliveryFee, deliveryFeeKnown: feeKnown, tax, tip, total: subtotal + deliveryFee + tax + tip,
           count: state.cart.reduce((n, l) => n + l.qty, 0) };
}
function addLine(item, qty, detail, unitCents) {
  const key = item.id + "|" + detail;
  const existing = state.cart.find((l) => l.key === key);
  if (existing) existing.qty = Math.min(MAX_QTY, existing.qty + qty);
  else state.cart.push({ key, itemId: item.id, name: item.name, unitCents, qty: Math.min(MAX_QTY, qty), detail });
  announce(`${item.name} added to cart.`);
  renderCart();
  if (state.view === "menu" && $("itemBackdrop").hidden && !$("cartDrawer").classList.contains("is-open"))
    showToast(`${item.name} added to your order.`);
}
function renderCart() {
  const t = cartTotals();
  $("cartCount").hidden = t.count === 0;
  $("cartCount").textContent = t.count;
  $("cartBar").hidden = t.count === 0 || state.view !== "menu";
  document.body.classList.toggle("has-cart-bar", t.count > 0 && state.view === "menu");
  $("cartBarLabel").textContent = `View cart · ${t.count} item${t.count === 1 ? "" : "s"}`;
  $("cartBarTotal").textContent = money(t.total);
  $("cartEmpty").hidden = t.count > 0;
  $("cartTotals").hidden = t.count === 0;
  $("checkoutButton").disabled = t.count === 0;

  const lineHtml = (l) => `<li class="cart-line">
      <div class="cart-line-body">
        <div class="cart-line-name">${esc(l.name)}</div>
        ${l.detail ? `<div class="cart-line-detail">${esc(l.detail)}</div>` : ""}
        <span class="line-qty">
          <button type="button" data-dec="${esc(l.key)}" aria-label="Remove one ${esc(l.name)}">&minus;</button>
          <span>${l.qty}</span>
          <button type="button" data-inc="${esc(l.key)}" aria-label="Add one ${esc(l.name)}">+</button>
        </span>
      </div>
      <span class="cart-line-price">${money(l.unitCents * l.qty)}</span>
    </li>`;
  $("cartLines").innerHTML = state.cart.map(lineHtml).join("");
  /* Quantity steppers live in the checkout summary too, so changing a
     quantity never needs an Edit-cart trip into the drawer. */
  $("summaryLines").innerHTML = state.cart.map(lineHtml).join("");

  $("subtotalValue").textContent = money(t.subtotal);
  $("deliveryFeeRow").hidden = state.fulfilment !== "delivery";
  const feeLabel = t.deliveryFeeKnown
    ? `Delivery (${state.deliveryDistanceKm.toFixed(1)} km${state.deliveryDistanceEstimated ? ", est." : ""})`
    : "Delivery fee";
  $("deliveryFeeLabel").textContent = feeLabel;
  $("deliveryFeeValue").textContent = t.deliveryFeeKnown ? money(t.deliveryFee) : "By distance at checkout";
  const feeNote = $("deliveryFeeNote");
  if (feeNote) feeNote.textContent = state.fulfilment === "delivery" && !t.deliveryFeeKnown && t.count > 0
    ? `Delivery fee is based on distance (${money(RESTAURANT.deliveryBaseFeeCents)} for the first ${RESTAURANT.deliveryIncludedKm} km, then ${money(RESTAURANT.deliveryPerKmCents)}/km) and is added once you enter your address at checkout. Total above does not include it yet.`
    : "";
  $("taxValue").textContent = money(t.tax);
  $("tipRow").hidden = state.fulfilment !== "delivery";
  $("tipValue").textContent = money(t.tip);
  $("grandTotalValue").textContent = money(t.total);

  const belowMin = state.fulfilment === "delivery" && t.subtotal > 0 &&
    t.subtotal < RESTAURANT.minimumDeliveryCents;
  $("minimumWarning").hidden = !belowMin;
  if (belowMin) $("minimumWarning").textContent =
    `Add ${money(RESTAURANT.minimumDeliveryCents - t.subtotal)} more to reach the ${money(RESTAURANT.minimumDeliveryCents)} delivery minimum. Pickup has no minimum.`;
  const prog = $("minimumProgress");
  if (prog) {
    prog.hidden = !belowMin;
    if (belowMin) $("minimumProgressFill").style.width =
      Math.min(100, Math.round(t.subtotal / RESTAURANT.minimumDeliveryCents * 100)) + "%";
  }
  if ($("stickyTotal")) $("stickyTotal").textContent = money(t.total);
  const checkoutWarn = $("checkoutMinimumWarning");
  if (checkoutWarn) {
    checkoutWarn.hidden = !belowMin;
    if (belowMin) checkoutWarn.textContent =
      `Delivery minimum is ${money(RESTAURANT.minimumDeliveryCents)}. Add ${money(RESTAURANT.minimumDeliveryCents - t.subtotal)} more, or switch to pickup (no minimum).`;
  }

  // Upsells: drinks/extras not already in cart
  const upsells = allItems().filter((i) => i.upsell &&
    (!state.cart.some((l) => l.itemId === i.id) || i.id === state.justAddedUpsell));
  /* Once a drink/extra is in the cart the meal is covered: hide the whole
     upsell block instead of pushing more (less scroll, fewer decisions).
     It stays briefly after an upsell add so "Added" is seen. */
  const mealCovered = state.cart.some((l) => { const it = findItem(l.itemId); return it && it.upsell; });
  $("upsellBlock").hidden = t.count === 0 || upsells.length === 0 ||
    (mealCovered && !state.justAddedUpsell);
  $("upsellItems").innerHTML = upsells.slice(0, 3).map((i) => {
    const added = i.id === state.justAddedUpsell;
    return `<div class="upsell-item"><img class="upsell-thumb" src="${esc(i.image)}" alt="" width="44" height="44" loading="lazy" decoding="async"><span class="upsell-name">${esc(i.name)} <span class="muted">${money(i.priceCents)}</span></span>
     <button type="button" class="btn ${added ? "btn-primary" : "btn-secondary"}" data-upsell="${esc(i.id)}" ${added ? "disabled" : ""}>${added ? "Added" : "Add"}</button></div>`;
  }).join("");

  // Checkout summary mirrors the cart — full price early, no surprises.
  $("sumSubtotal").textContent = money(t.subtotal);
  $("sumDeliveryRow").hidden = state.fulfilment !== "delivery";
  $("sumDeliveryLabel").textContent = feeLabel;
  $("sumDelivery").textContent = t.deliveryFeeKnown ? money(t.deliveryFee) : "Enter address";
  $("sumTax").textContent = money(t.tax);
  $("sumTipRow").hidden = state.fulfilment !== "delivery";
  $("sumTip").textContent = money(t.tip);
  $("sumTotal").textContent = money(t.total);
  updatePlaceOrderButton();
  renderAddControls();
  saveCart();
}

/* ---------- item modal ---------- */
let modalItem = null, modalQty = 1, lastFocus = null, modalReturnToDrawer = false;
/* One-tap Add: dishes whose required choices all have a sensible default
   (spice = Medium) add straight from the menu row. Tapping the dish itself
   still opens options to change spice/extras. Items with a real required
   choice and no default (pop flavour) still open the dialog. */
function quickAddSelection(item) {
  if (!item.options || !item.options.length) return { detail: "", unitCents: item.priceCents };
  const labels = []; let extra = 0;
  for (const group of item.options) {
    if (!group.required) continue;
    const choice = group.choices.find((c) => c.id === group.defaultChoiceId);
    if (!choice) return null;
    labels.push(choice.label); extra += choice.priceCents;
  }
  return { detail: labels.join(", "), unitCents: item.priceCents + extra };
}
function quickAdd(item) {
  const sel = quickAddSelection(item);
  if (!sel) { openItem(item); return false; }
  addLine(item, 1, sel.detail, sel.unitCents);
  if (sel.detail) showToast(`${item.name} (${sel.detail}) added. Tap the dish to change it.`);
  return true;
}
function closeItemModal() {
  $("itemBackdrop").hidden = true;
  if (!$("cartDrawer").classList.contains("is-open")) document.body.classList.remove("no-scroll");
  if (lastFocus && lastFocus.focus) lastFocus.focus();
}
function openItem(item) {
  if (item.soldOut) { showToast(`${item.name} is sold out today.`); announce(`${item.name} is sold out today.`); return; }
  if (!RESTAURANT.open) { showToast("We are closed right now. You can still browse the menu."); return; }
  if (!item.options || item.options.length === 0) { addLine(item, 1, "", item.priceCents); return; }
  modalItem = item; modalQty = 1;
  modalReturnToDrawer = $("cartDrawer").classList.contains("is-open");
  $("itemModalTitle").textContent = item.name;
  $("qtyValue").textContent = "1";
  $("itemModalBody").innerHTML =
    `<img class="modal-photo" src="${esc(item.image)}" alt="${esc(item.name)}" width="640" height="480"><p class="muted" id="itemModalDesc">${esc(item.desc)}</p>` + item.options.map((group) => `
    <fieldset class="option-group" data-group="${esc(group.id)}">
      <legend>${esc(group.label)}${group.required ? "" : " (optional)"}</legend>
      ${group.choices.map((c, idx) => `
        <label class="option-row">
          <span class="option-left">
            <input type="${group.type === "single" ? "radio" : "checkbox"}"
              name="opt-${esc(group.id)}" value="${esc(c.id)}" data-price="${c.priceCents}" data-label="${esc(c.label)}"
              ${group.type === "single" && idx === (group.id === "spice" ? 1 : 0) ? "checked" : ""}>
            ${esc(c.label)}
          </span>
          <span class="muted">${c.priceCents ? "+" + money(c.priceCents) : ""}</span>
        </label>`).join("")}
    </fieldset>`).join("") +
    `<label class="field"><span>Note for the kitchen (optional)</span>
       <input type="text" id="itemNote" maxlength="120" placeholder="No cilantro, please"></label>`;
  updateModalButton();
  lastFocus = document.activeElement;
  $("itemBackdrop").hidden = false;
  document.body.classList.add("no-scroll");
  $("itemModal").focus({ preventScroll: true });
}
function modalSelection() {
  const chosen = [...document.querySelectorAll("#itemModalBody input:checked")];
  const extra = chosen.reduce((s, el) => s + Number(el.dataset.price || 0), 0);
  const labels = chosen.map((el) => el.dataset.label);
  const note = (($("itemNote") && $("itemNote").value.trim()) || "").slice(0, 120);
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
  $("addedToast").hidden = true; clearTimeout(toastTimer);
  lastFocus = document.activeElement;
  $("drawerBackdrop").hidden = false;
  $("cartDrawer").classList.add("is-open");
  $("cartDrawer").setAttribute("aria-hidden", "false");
  $("cartDrawer").inert = false;
  document.body.classList.add("no-scroll");
  $("cartDrawer").focus({ preventScroll: true });
}
function closeDrawer() {
  const wasOpen = $("cartDrawer").classList.contains("is-open");
  $("drawerBackdrop").hidden = true;
  $("cartDrawer").classList.remove("is-open");
  $("cartDrawer").setAttribute("aria-hidden", "true");
  $("cartDrawer").inert = true;
  if ($("itemBackdrop").hidden) document.body.classList.remove("no-scroll");
  if (wasOpen && lastFocus && lastFocus.focus && document.contains(lastFocus)) lastFocus.focus();
}
function showView(name) {
  $("addedToast").hidden = true; clearTimeout(toastTimer);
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
    b.setAttribute("aria-pressed", String(active));
  });
  document.querySelectorAll('input[name="fulfilment"]').forEach((r) => { r.checked = r.value === value; });
  $("deliveryPanel").hidden = value !== "delivery";
  $("tipPanel").hidden = value !== "delivery";
  renderCart();
}

/* ---------- phone verification (SMS seam) ---------- */
let codeCooldownUntil = 0, codeAttempts = 0, codeLockUntil = 0;
const phoneDigits = () => $("phoneInput").value.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
function setVerifiedUI() {
  $("codeStatus").classList.remove("is-error");
  $("codeStatus").textContent = "Phone verified.";
  $("sendCodeButton").textContent = "Verified";
  $("sendCodeButton").disabled = true;
  $("verifyCodeButton").textContent = "Verified";
  $("verifyCodeButton").disabled = true;
  $("codeInput").readOnly = true;
  delete $("placeOrderNote").dataset.error;
}
function clearVerifiedUI() {
  state.phoneVerified = false; state.verifiedPhoneDigits = "";
  $("sendCodeButton").textContent = "Send text code";
  $("sendCodeButton").disabled = false;
  $("verifyCodeButton").textContent = "Verify";
  $("verifyCodeButton").disabled = false;
  $("codeInput").readOnly = false;
  $("codeInput").value = "";
  $("codeRow").hidden = true;
  $("codeStatus").textContent = "";
  updatePlaceOrderButton();
}
function sendCode() {
  if (state.phoneVerified) return;
  if (Date.now() < codeLockUntil) {
    $("codeStatus").textContent = "Too many wrong tries. Wait a minute, then send a new code.";
    $("codeStatus").classList.add("is-error");
    return;
  }
  if (Date.now() < codeCooldownUntil) {
    $("codeStatus").textContent = "Code already sent — type it in, it verifies by itself.";
    if (!$("codeRow").hidden) $("codeInput").focus();
    return;
  }
  if (phoneDigits().length < 10) {
    $("codeStatus").textContent = "Enter a valid mobile number first.";
    $("codeStatus").classList.add("is-error");
    $("phoneInput").focus();
    return;
  }
  $("codeStatus").classList.remove("is-error");
  /* TODO: call SMS provider via a server function and remove TEST_CODE.
     Real version: code check + attempt limits MUST be server-side
     rate-limited; the client counter here is only UX. */
  if (Date.now() >= codeLockUntil) codeAttempts = 0;
  $("codeRow").hidden = false;
  $("codeInput").value = "";
  $("codeStatus").textContent = `Temporary test code: ${TEST_CODE} — type it in and it verifies by itself. Real text codes coming with SMS setup.`;
  codeCooldownUntil = Date.now() + 30000;
  $("sendCodeButton").textContent = "Send code again";
  $("codeInput").focus();
}
function focusAfterVerify() {
  /* Move straight to the next thing needed, no extra tap or scroll hunt. */
  const missing = !$("nameInput").value.trim() ? $("nameInput")
    : state.fulfilment === "delivery" && !$("addressInput").value.trim() ? $("addressInput")
    : state.fulfilment === "delivery" && !$("postalInput").value.trim() ? $("postalInput")
    : $("placeOrderButton");
  missing.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  setTimeout(() => missing.focus({ preventScroll: true }), 300);
}
function verifyCode() {
  if (state.phoneVerified) return;
  $("codeInput").value = $("codeInput").value.replace(/\D/g, "").slice(0, 6);
  if ($("codeInput").value.length < 6) {
    $("codeStatus").textContent = "Enter the 6-digit code from the text message.";
    $("codeStatus").classList.add("is-error");
    $("codeInput").focus();
    return;
  }
  if ($("codeInput").value !== TEST_CODE) {
    codeAttempts += 1;
    $("codeStatus").classList.add("is-error");
    if (codeAttempts >= 5) {
      $("codeStatus").textContent = "Too many wrong tries. Wait a minute, then send a new code.";
      codeLockUntil = Date.now() + 60000;
      codeCooldownUntil = Math.max(codeCooldownUntil, codeLockUntil);
    } else {
      $("codeStatus").textContent = `That code is not right. Temporary test code: ${TEST_CODE}.`;
    }
    $("codeInput").select();
    return;
  }
  state.phoneVerified = true;
  state.verifiedPhoneDigits = phoneDigits();
  /* Remember this device as verified for this number, so a returning
     customer never re-verifies the same phone (planned: verify once). */
  try { localStorage.setItem("counterdoor-details", JSON.stringify({
    name: $("nameInput").value.trim(), phone: $("phoneInput").value.trim(),
    address: $("addressInput").value.trim(), unit: $("unitInput").value.trim(),
    postal: $("postalInput").value.trim(), verifiedPhone: state.verifiedPhoneDigits })); } catch (e) { /* optional */ }
  setVerifiedUI();
  updatePlaceOrderButton();
  announce("Phone verified.");
  focusAfterVerify();
}
function updatePlaceOrderButton() {
  const btn = $("placeOrderButton");
  if (!btn) return;
  const t = cartTotals();
  const belowMin = state.fulfilment === "delivery" && t.subtotal > 0 &&
    t.subtotal < RESTAURANT.minimumDeliveryCents;
  btn.disabled = false; /* never a dead button: click explains what is missing */
  btn.classList.toggle("is-blocked", !state.phoneVerified || t.count === 0 || belowMin);
  btn.textContent = !state.phoneVerified ? "Verify phone to continue"
    : belowMin ? `Add ${money(RESTAURANT.minimumDeliveryCents - t.subtotal)} more for delivery`
    : "Place test order";
  const sticky = $("stickyPlaceButton");
  if (sticky) { sticky.textContent = btn.textContent; sticky.classList.toggle("is-blocked", btn.classList.contains("is-blocked")); }
  if (!$("placeOrderNote").dataset.error)
    $("placeOrderNote").textContent = state.phoneVerified
      ? "Test mode: placing this order takes no payment and sends nothing to the restaurant."
      : "Use the temporary test code above to unlock the test order flow.";
}

/* ---------- tracking ---------- */
const TRACKING_STEPS = [
  "Order placed", "Accepted by the restaurant", "Being prepared",
  "Driver assigned", "Driver going to the restaurant", "Driver waiting for the food",
  "Picked up", "On the way", "Nearby", "Delivered",
];
const PICKUP_STEPS = [
  "Order placed", "Accepted by the restaurant", "Being prepared",
  "Ready for pickup", "Picked up",
];
function trackingSteps() { return state.fulfilment === "pickup" ? PICKUP_STEPS : TRACKING_STEPS; }
function renderTracking(currentStep) {
  const steps = trackingSteps();
  $("trackingTimeline").innerHTML = steps.map((label, i) =>
    `<li class="${i < currentStep ? "done" : i === currentStep ? "current" : ""}">${label}</li>`).join("");
  $("ratingPanel").hidden = currentStep < steps.length - 1;
  $("messageDriverButton").hidden = state.fulfilment === "pickup";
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
    const when = saved.orderedAt ? new Date(saved.orderedAt) : null;
    const days = when ? Math.floor((new Date().setHours(0,0,0,0) - new Date(when).setHours(0,0,0,0)) / 864e5) : null;
    const whenText = days === null ? "" : days <= 0 ? " · Ordered today"
      : days === 1 ? " · Ordered yesterday"
      : " · Ordered " + when.toLocaleDateString("en-CA", { month: "short", day: "numeric" });
    $("orderAgainSummary").textContent = saved.summary + whenText;
    const refill = () => {
      if (saved.fulfilment) setFulfilment(saved.fulfilment);
      if (typeof saved.tipPercent === "number") {
        state.tipPercent = saved.tipPercent;
        document.querySelectorAll("[data-tip]").forEach((b) => {
          const on = Number(b.dataset.tip) === state.tipPercent;
          b.classList.toggle("is-active", on); b.setAttribute("aria-pressed", String(on));
        });
      }
      saved.lines.forEach((l) => {
        const item = findItem(l.itemId);
        if (item && !item.soldOut) {
          const extra = Math.min(2000, Math.max(0, (Number(l.unitCents) || item.priceCents) - item.priceCents));
          addLine(item, l.qty, String(l.detail || "").slice(0, 160), item.priceCents + extra);
        }
      });
    };
    $("orderAgainButton").onclick = () => { refill(); openDrawer(); };
    $("orderAgainCheckoutButton").onclick = () => { refill(); showView("checkout"); renderCart(); };
    $("notYouButton").onclick = () => {
      localStorage.removeItem("counterdoor-last-order");
      localStorage.removeItem("counterdoor-details");
      $("orderAgain").hidden = true;
    };
  } catch (e) { /* remembered device is optional; menu still works */ }
}

/* ---------- wiring ---------- */
document.addEventListener("click", (e) => {
  const add = e.target.closest("[data-add]");
  if (add) { quickAdd(findItem(add.dataset.add)); return; }
  const rowInc = e.target.closest("[data-row-inc]"), rowDec = e.target.closest("[data-row-dec]");
  if (rowInc) {
    const item = findItem(rowInc.dataset.rowInc);
    const lines = state.cart.filter((l) => l.itemId === item.id);
    const last = lines[lines.length - 1];
    if (last) addLine(item, 1, last.detail, last.unitCents); // same spice/extras, no dialog
    else quickAdd(item);
    return;
  }
  if (rowDec) {
    const lines = state.cart.filter((l) => l.itemId === rowDec.dataset.rowDec);
    const line = lines[lines.length - 1];
    if (line) { line.qty -= 1; if (line.qty <= 0) state.cart = state.cart.filter((l) => l !== line); renderCart(); }
    return;
  }
  const card = e.target.closest(".menu-item");
  if (card && !e.target.closest("button")) { openItem(findItem(card.dataset.item)); return; }
  const upsell = e.target.closest("[data-upsell]");
  if (upsell) {
    const item = findItem(upsell.dataset.upsell);
    if (!item.options || item.options.length === 0) {
      // Simple upsell: add directly, button confirms "Added", total updates.
      state.justAddedUpsell = item.id;
      addLine(item, 1, "", item.priceCents);
      setTimeout(() => { state.justAddedUpsell = null; renderCart(); }, 1300);
    } else {
      // Needs a choice (e.g. pop flavour): dialog opens ABOVE the drawer
      // (.modal-backdrop z-index 60 > .drawer 51).
      openItem(item);
    }
    return;
  }
  const inc = e.target.closest("[data-inc]"), dec = e.target.closest("[data-dec]");
  if (inc || dec) {
    const key = (inc || dec).dataset.inc || (inc || dec).dataset.dec;
    const line = state.cart.find((l) => l.key === key);
    if (line) { line.qty = Math.min(MAX_QTY, line.qty + (inc ? 1 : -1)); if (line.qty <= 0) state.cart = state.cart.filter((l) => l !== line); renderCart(); }
    return;
  }
  const toggle = e.target.closest("[data-fulfilment]");
  if (toggle) { setFulfilment(toggle.dataset.fulfilment); return; }
  const tip = e.target.closest("[data-tip]");
  if (tip) {
    state.tipPercent = Number(tip.dataset.tip);
    document.querySelectorAll("[data-tip]").forEach((b) => { b.classList.toggle("is-active", b === tip); b.setAttribute("aria-pressed", String(b === tip)); });
    renderCart(); return;
  }
  const star = e.target.closest("[data-star]");
  if (star) { renderStars(Number(star.dataset.star)); return; }
});
let searchTimer = null;
$("searchInput").addEventListener("input", (e) => {
  state.search = e.target.value;
  clearTimeout(searchTimer);
  searchTimer = setTimeout(renderMenu, 120);
});
function clearSearch() { state.search = ""; $("searchInput").value = ""; renderMenu(); $("searchInput").focus(); }
$("searchClear").addEventListener("click", clearSearch);
$("clearSearchButton").addEventListener("click", clearSearch);
document.querySelectorAll("[data-suggest]").forEach((b) => b.addEventListener("click", () => {
  state.search = b.dataset.suggest; $("searchInput").value = state.search; renderMenu();
}));
$("browseMenuButton").addEventListener("click", () => { closeDrawer(); showView("menu"); });
document.querySelectorAll("[data-nav]").forEach((link) => link.addEventListener("click", (e) => {
  e.preventDefault();
  if (state.view !== "menu") showView("menu");
  const target = link.dataset.nav === "top" ? document.body : $(link.dataset.nav);
  if (target === document.body) window.scrollTo({ top: 0, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  else if (target) target.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}));
$("categoryNav").addEventListener("click", (e) => {
  const link = e.target.closest(".category-link");
  if (!link) return;
  e.preventDefault();
  if (state.search) { state.search = ""; $("searchInput").value = ""; renderMenu(); }
  setActiveSection(link.dataset.section);
  const section = $("section-" + link.dataset.section);
  if (section) section.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
});
$("addedToastView").addEventListener("click", () => { $("addedToast").hidden = true; openDrawer(); });
$("cartButton").addEventListener("click", openDrawer);
$("cartBar").addEventListener("click", openDrawer);
$("closeDrawer").addEventListener("click", closeDrawer);
$("drawerBackdrop").addEventListener("click", closeDrawer);
$("closeItemModal").addEventListener("click", closeItemModal);
$("itemBackdrop").addEventListener("click", (e) => { if (e.target === e.currentTarget) closeItemModal(); });
$("itemModalBody").addEventListener("change", updateModalButton);
$("itemModalBody").addEventListener("input", updateModalButton);
$("qtyMinus").addEventListener("click", () => { modalQty = Math.max(1, modalQty - 1); $("qtyValue").textContent = modalQty; updateModalButton(); });
$("qtyPlus").addEventListener("click", () => { modalQty = Math.min(MAX_QTY, modalQty + 1); $("qtyValue").textContent = modalQty; updateModalButton(); });
$("addToCartButton").addEventListener("click", () => {
  const sel = modalSelection(), item = modalItem, qty = modalQty;
  const backToDrawer = modalReturnToDrawer;
  closeItemModal();
  addLine(item, qty, sel.detail, sel.unitCents);
  /* From the menu: stay on the menu (toast + cart bar) so adding the next
     dish needs no drawer-close tap. From the drawer (upsell): go back. */
  if (backToDrawer) openDrawer();
});
$("checkoutButton").addEventListener("click", () => {
  if (cartTotals().count === 0) { announce("Your cart is empty. Add something from the menu first."); $("browseMenuButton").focus(); return; }
  closeDrawer(); showView("checkout"); renderCart();
});
$("backToMenu").addEventListener("click", () => showView("menu"));
document.querySelectorAll('input[name="fulfilment"]').forEach((r) =>
  r.addEventListener("change", () => setFulfilment(r.value)));
function setWhen(value) {
  state.when = value;
  document.querySelectorAll("[data-when]").forEach((b) => {
    const active = b.dataset.when === value;
    b.classList.toggle("is-active", active);
    b.setAttribute("aria-pressed", String(active));
  });
  $("scheduleField").hidden = value !== "scheduled";
  if (value === "scheduled") {
    const input = $("scheduleInput");
    const fmt = (d) => { const pad = (n) => String(n).padStart(2, "0");
      return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`; };
    const now = new Date(), max = new Date(Date.now() + RESTAURANT.scheduleMaxDays * 864e5);
    input.min = fmt(now); input.max = fmt(max);
    /* Prefill a sensible slot (45 min out, rounded up to :00/:15/:30/:45)
       so most people never open the picker at all. */
    if (!input.value || new Date(input.value) < now) {
      const slot = new Date(Date.now() + 45 * 60000);
      slot.setMinutes(Math.ceil(slot.getMinutes() / 15) * 15, 0, 0);
      input.value = fmt(slot);
    }
  }
}
document.querySelectorAll("[data-when]").forEach((b) =>
  b.addEventListener("click", () => setWhen(b.dataset.when)));
$("sendCodeButton").addEventListener("click", sendCode);
$("phoneInput").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); sendCode(); } });
$("codeInput").addEventListener("keydown", (e) => { if (e.key === "Enter") { e.preventDefault(); verifyCode(); } });
/* Auto-verify: the moment the full correct code is in — typed, pasted, or
   autofilled — it verifies itself. No Verify tap needed (button stays as
   a fallback). Wrong full code shows an error and can be corrected. */
$("codeInput").addEventListener("input", (e) => {
  e.target.value = e.target.value.replace(/\D/g, "").slice(0, 6);
  if (e.target.value.length === 6 && !state.phoneVerified) verifyCode();
  else if (e.target.value.length < 6 && $("codeStatus").classList.contains("is-error")) {
    $("codeStatus").classList.remove("is-error");
    $("codeStatus").textContent = "Type the 6-digit code — it verifies by itself.";
  }
});
$("phoneInput").addEventListener("input", () => {
  if (state.phoneVerified && phoneDigits() !== state.verifiedPhoneDigits) clearVerifiedUI();
});
/* Enter moves to the next field instead of doing nothing / submitting. */
const ENTER_NEXT = { addressInput: "postalInput", unitInput: "postalInput",
  postalInput: "nameInput", notesInput: "nameInput", nameInput: "phoneInput" };
Object.entries(ENTER_NEXT).forEach(([from, to]) => {
  $(from).addEventListener("keydown", (e) => {
    if (e.key !== "Enter") return;
    if (from === "addressInput" && !$("addressSuggestions").hidden) return; // suggestion pick handles Enter
    e.preventDefault(); $(to).focus();
  });
});
$("postalInput").addEventListener("input", (e) => {
  const raw = e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  e.target.value = raw.length > 3 ? raw.slice(0, 3) + " " + raw.slice(3) : raw;
});
let trackingStep = 0;
function setFieldError(input, errorEl, message) {
  input.setAttribute("aria-invalid", message ? "true" : "false");
  if (errorEl) { errorEl.hidden = !message; errorEl.textContent = message || ""; }
  return !message;
}
function validateCheckout() {
  let ok = true, firstBad = null;
  const check = (input, errorEl, message) => {
    if (!setFieldError(input, errorEl, message)) { ok = false; if (!firstBad) firstBad = input; }
  };
  check($("nameInput"), $("detailsError"), $("nameInput").value.trim() ? "" : "Add your name so the restaurant knows whose order it is.");
  if (state.fulfilment === "delivery") {
    check($("addressInput"), $("addressError"), $("addressInput").value.trim() ? "" : "Add your delivery address, or switch to pickup.");
    $("postalInput").value = $("postalInput").value.trim().toUpperCase();
    const postal = $("postalInput").value;
    if (!postal)
      check($("postalInput"), $("addressError"), "Add your postal code so we can check the delivery area.");
    else if (!/^[A-Za-z]\d[A-Za-z][ -]?\d[A-Za-z]\d$/.test(postal))
      check($("postalInput"), $("addressError"), "That postal code does not look right. Example: B3K 1A1.");
    else if (!postal.startsWith("B"))
      check($("postalInput"), $("addressError"), "That postal code is outside our delivery area. Choose pickup, or call us and we will see what we can do.");
    else if (state.deliveryDistanceKm != null && state.deliveryDistanceKm > RESTAURANT.deliveryMaxKm)
      check($("addressInput"), $("addressError"), `That address is about ${state.deliveryDistanceKm.toFixed(1)} km away, outside our delivery area. Choose pickup, or call us and we will see what we can do.`);
    else $("postalInput").removeAttribute("aria-invalid");
  }
  if (state.when === "scheduled") {
    const v = $("scheduleInput").value;
    const when = v ? new Date(v) : null;
    if (!when || when < new Date() || when > new Date(Date.now() + RESTAURANT.scheduleMaxDays * 864e5))
      check($("scheduleInput"), $("detailsError"), `Pick a time within the next ${RESTAURANT.scheduleMaxDays} days.`);
  }
  if (firstBad) { firstBad.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" }); setTimeout(() => firstBad.focus({ preventScroll: true }), 350); }
  return ok;
}
["nameInput","addressInput","postalInput","scheduleInput"].forEach((id) =>
  $(id).addEventListener("input", () => $(id).removeAttribute("aria-invalid")));
$("postalInput").addEventListener("input", estimateFromPostal);
$("addressInput").addEventListener("blur", estimateFromPostal);
$("phoneInput").addEventListener("blur", () => {
  const digits = $("phoneInput").value.replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  if (digits.length === 10)
    $("phoneInput").value = `(${digits.slice(0,3)}) ${digits.slice(3,6)}-${digits.slice(6)}`;
});
let placingOrder = false;
window.__resetPlacing = () => { placingOrder = false; };
$("placeOrderButton").addEventListener("click", () => {
  if (placingOrder) return;
  if (cartTotals().count === 0) { $("placeOrderNote").textContent = "Your cart is empty — add something from the menu first."; return; }
  if (state.fulfilment === "delivery" && cartTotals().subtotal < RESTAURANT.minimumDeliveryCents) {
    $("placeOrderNote").textContent = `Delivery minimum is ${money(RESTAURANT.minimumDeliveryCents)} — add ${money(RESTAURANT.minimumDeliveryCents - cartTotals().subtotal)} more, or switch to pickup.`;
    openDrawer(); return;
  }
  if (!state.phoneVerified) {
    /* One tap does the next step: if the number is ready, send the code
       right here instead of just pointing at the phone field. */
    $("placeOrderNote").textContent = "One quick step: we sent a code to your phone — type it in and it verifies by itself.";
    $("phoneInput").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    setTimeout(() => { if (phoneDigits().length >= 10) sendCode(); else $("phoneInput").focus({ preventScroll: true }); }, 350);
    return;
  }
  if (!validateCheckout()) {
    $("placeOrderNote").dataset.error = "1"; $("placeOrderNote").textContent = "Check the highlighted fields above.";
    return;
  }
  if (!RESTAURANT.open && state.when !== "scheduled") {
    $("placeOrderNote").textContent = "We are closed right now. Schedule your order for later, or call us.";
    return;
  }
  if (!validateCardIfUsed()) {
    $("placeOrderNote").dataset.error = "1"; $("placeOrderNote").textContent = "Check the card details, or clear them to use a wallet.";
    $("cardNumberInput").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    return;
  }
  const t = cartTotals();
  try {
    localStorage.setItem("counterdoor-details", JSON.stringify({
      name: $("nameInput").value.trim(), phone: $("phoneInput").value.trim(),
      address: $("addressInput").value.trim(), unit: $("unitInput").value.trim(),
      postal: $("postalInput").value.trim(), verifiedPhone: state.verifiedPhoneDigits,
    }));
    localStorage.setItem("counterdoor-last-order", JSON.stringify({
      summary: state.cart.map((l) => `${l.qty} × ${l.name}${l.detail ? " (" + l.detail + ")" : ""}`).join(", ") +
        ` · ${money(t.subtotal)}`,
      orderedAt: Date.now(), fulfilment: state.fulfilment, tipPercent: state.tipPercent,
      lines: state.cart.map((l) => ({ itemId: l.itemId, qty: l.qty, detail: l.detail, unitCents: l.unitCents })),
    }));
  } catch (e) { /* remembered device is optional */ }
  const schedNote = state.when === "scheduled" && $("scheduleInput").value
    ? " · Scheduled for " + new Date($("scheduleInput").value).toLocaleString("en-CA",
        { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })
    : "";
  placingOrder = true;
  trackingStep = 1;
  $("trackingMeta").textContent =
    `Test order #${1000 + Math.floor(Math.random() * 9000)} — no payment taken · ${state.fulfilment === "delivery" ? "Delivery" : "Pickup"}${schedNote} · Total ${money(t.total)}`;
  $("trackingStatus").textContent = "";
  const recap = $("trackingRecap");
  recap.hidden = false;
  recap.innerHTML = "<h2>Order summary</h2>" + state.cart.map((l) =>
    `<div class="total-row"><span>${l.qty} &times; ${esc(l.name)}${l.detail ? " (" + esc(l.detail) + ")" : ""}</span><span>${money(l.unitCents * l.qty)}</span></div>`).join("") +
    `<div class="total-row total-grand"><span>Total</span><span>${money(t.total)}</span></div>`;
  $("simulateStepButton").hidden = false;
  renderTracking(trackingStep);
  state.cart = []; saveCart();
  showView("tracking");
});
$("simulateStepButton").addEventListener("click", () => {
  trackingStep = Math.min(trackingSteps().length - 1, trackingStep + 1);
  renderTracking(trackingStep);
  if (trackingStep >= trackingSteps().length - 1) $("simulateStepButton").hidden = true;
});
$("verifyCodeButton").addEventListener("click", verifyCode);
let selectedStars = 0;
let ratingSent = false;
$("starRow").addEventListener("click", (e) => {
  const star = e.target.closest("[data-star]");
  if (star && !ratingSent) { selectedStars = Number(star.dataset.star); renderStars(selectedStars); }
});
$("starRow").addEventListener("keydown", (e) => {
  if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
  e.preventDefault();
  selectedStars = Math.min(5, Math.max(1, (selectedStars || 0) + (e.key === "ArrowRight" ? 1 : -1)));
  renderStars(selectedStars);
  const btn = document.querySelector(`[data-star="${selectedStars}"]`);
  if (btn) btn.focus();
});
$("submitRatingButton").addEventListener("click", () => {
  if (!selectedStars) { $("ratingStatus").textContent = "Tap a star first, then send your rating."; return; }
  ratingSent = true;
  document.querySelectorAll("[data-star]").forEach((b) => { b.disabled = true; });
  $("ratingStatus").textContent = "Thanks. Ratings connect with the live order system.";
  $("submitRatingButton").disabled = true;
  $("submitRatingButton").textContent = "Rating sent";
});
$("messageRestaurantButton").addEventListener("click", () => {
  $("trackingStatus").textContent = "Messaging connects with the live order system and text messages.";
});
$("messageDriverButton").addEventListener("click", () => {
  $("trackingStatus").textContent = "Driver messaging starts once a driver is assigned.";
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") { if (!$("itemBackdrop").hidden) closeItemModal(); else closeDrawer(); }
});

/* ---------- smart address autocomplete ----------
   Photon (OpenStreetMap data, no API key), debounced, Halifax-biased.
   Production at scale may need paid geocoding (Google/Mapbox) — Photon is
   a free community service with fair-use limits, so we debounce, cache,
   cap results, and never call it per keystroke. Manual typing always works. */
const HALIFAX = { lat: 44.6488, lon: -63.5752 };
let addressTimer = null, addressAbort = null, addressCache = {}, addressActive = -1, addressResults = [];
function addressLabel(p) {
  const street = [p.housenumber, p.street || p.name].filter(Boolean).join(" ");
  return [street, p.city || p.town || p.village, p.state, p.postcode].filter(Boolean).join(", ");
}
function closeSuggestions() {
  $("addressSuggestions").hidden = true;
  $("addressInput").setAttribute("aria-expanded", "false");
  $("addressInput").removeAttribute("aria-activedescendant");
  addressActive = -1;
}
function showSuggestions(features) {
  addressResults = features;
  const list = $("addressSuggestions");
  if (!features.length) { closeSuggestions(); return; }
  list.innerHTML = features.map((f, i) =>
    `<li role="option" id="addr-opt-${i}" data-addr="${i}" aria-selected="false">${esc(addressLabel(f.properties))}</li>`).join("");
  list.hidden = false;
  $("addressInput").setAttribute("aria-expanded", "true");
  addressActive = -1;
}
function pickSuggestion(i) {
  const f = addressResults[i]; if (!f) return;
  const p = f.properties;
  $("addressInput").value = [p.housenumber, p.street || p.name].filter(Boolean).join(" ") || addressLabel(p);
  if (p.postcode) $("postalInput").value = p.postcode;
  $("addressInput").removeAttribute("aria-invalid");
  $("addressStatus").textContent = p.city ? `${p.city}${p.postcode ? " · " + p.postcode : ""}` : "";
  const coords = f.geometry && f.geometry.coordinates;
  if (coords && coords.length === 2)
    setDeliveryDistance(distanceKm(RESTAURANT.lat, RESTAURANT.lon, coords[1], coords[0]), false);
  else estimateFromPostal();
  closeSuggestions();
  /* Unit is optional: jump to the next field actually needed. */
  const next = !$("nameInput").value.trim() ? $("nameInput")
    : !$("phoneInput").value.trim() ? $("phoneInput") : $("sendCodeButton");
  next.focus();
}
async function fetchSuggestions(q) {
  if (addressCache[q]) { showSuggestions(addressCache[q]); return; }
  if (addressAbort) addressAbort.abort();
  addressAbort = new AbortController();
  try {
    const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${HALIFAX.lat}&lon=${HALIFAX.lon}&limit=6&lang=en`;
    const res = await fetch(url, { signal: addressAbort.signal });
    if (!res.ok) throw new Error("geocode " + res.status);
    const data = await res.json();
    let features = (data.features || []).filter((f) => f.properties && (f.properties.street || f.properties.name));
    // Prefer Nova Scotia / Canada results, keep others after.
    features.sort((a, b) => {
      const score = (f) => (f.properties.state === "Nova Scotia" ? 0 : f.properties.country === "Canada" ? 1 : 2);
      return score(a) - score(b);
    });
    features = features.slice(0, 5);
    addressCache[q] = features;
    $("addressStatus").textContent = features.length ? "" : "No matches — keep typing or enter it manually.";
    showSuggestions(features);
  } catch (err) {
    if (err.name === "AbortError") return;
    closeSuggestions();
    $("addressStatus").textContent = "Suggestions unavailable right now — type your address manually.";
  }
}
$("addressInput").addEventListener("input", (e) => {
  if (state.deliveryDistanceKm != null && !state.deliveryDistanceEstimated) setDeliveryDistance(null, false);
  const q = e.target.value.trim();
  clearTimeout(addressTimer);
  if (q.length < 3) { closeSuggestions(); return; }
  addressTimer = setTimeout(() => fetchSuggestions(q), 350);
});
$("addressInput").addEventListener("keydown", (e) => {
  const list = $("addressSuggestions");
  if (list.hidden) return;
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    addressActive = e.key === "ArrowDown"
      ? Math.min(addressResults.length - 1, addressActive + 1)
      : Math.max(0, addressActive - 1);
    [...list.children].forEach((li, i) => {
      li.classList.toggle("is-active", i === addressActive);
      li.setAttribute("aria-selected", String(i === addressActive));
    });
    $("addressInput").setAttribute("aria-activedescendant", "addr-opt-" + addressActive);
  } else if (e.key === "Enter" && addressActive >= 0) {
    e.preventDefault(); pickSuggestion(addressActive);
  } else if (e.key === "Escape") closeSuggestions();
});
$("addressSuggestions").addEventListener("click", (e) => {
  const li = e.target.closest("[data-addr]");
  if (li) pickSuggestion(Number(li.dataset.addr));
});
document.addEventListener("click", (e) => {
  if (!e.target.closest(".address-wrap")) closeSuggestions();
});
$("useLocationButton").addEventListener("click", () => {
  if (!navigator.geolocation) {
    $("addressStatus").textContent = "Location is not available on this device — type your address.";
    return;
  }
  $("addressStatus").textContent = "Finding your location…";
  navigator.geolocation.getCurrentPosition(async (pos) => {
    try {
      const { latitude, longitude } = pos.coords;
      const res = await fetch(`https://photon.komoot.io/reverse?lat=${latitude}&lon=${longitude}&lang=en`);
      if (!res.ok) throw new Error("reverse " + res.status);
      const data = await res.json();
      const f = (data.features || [])[0];
      if (!f) throw new Error("no result");
      addressResults = [f]; pickSuggestion(0);
      $("addressStatus").textContent = "Location added — check the address is right.";
    } catch (err) {
      $("addressStatus").textContent = "Could not turn your location into an address — type it manually.";
    }
  }, () => {
    $("addressStatus").textContent = "Location permission was not given — type your address manually.";
  }, { timeout: 10000, maximumAge: 60000 });
});

/* Focus trap: Tab stays inside the open modal / drawer. */
document.addEventListener("keydown", (e) => {
  if (e.key !== "Tab") return;
  const container = !$("itemBackdrop").hidden ? $("itemModal")
    : $("cartDrawer").classList.contains("is-open") ? $("cartDrawer") : null;
  if (!container) return;
  const focusables = [...container.querySelectorAll(
    'button:not([disabled]), input:not([disabled]), select, a[href], [tabindex]:not([tabindex="-1"])')]
    .filter((el) => el.offsetParent !== null || el === document.activeElement);
  if (!focusables.length) return;
  const first = focusables[0], last = focusables[focusables.length - 1];
  if (e.shiftKey && (document.activeElement === first || document.activeElement === container)) {
    e.preventDefault(); last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault(); first.focus();
  }
});
$("stickyPlaceButton").addEventListener("click", () => $("placeOrderButton").click());
if ($("editCartButton")) $("editCartButton").addEventListener("click", openDrawer);
function walletPay(name) {
  const note = $("paymentNote");
  if (cartTotals().count === 0) { note.textContent = "Your cart is empty — add something from the menu first."; return; }
  if (!state.phoneVerified) {
    note.textContent = `One quick step: type the code we sent, then ${name} can complete the order.`;
    $("phoneInput").scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
    setTimeout(() => { if (phoneDigits().length >= 10) sendCode(); else $("phoneInput").focus({ preventScroll: true }); }, 350);
    return;
  }
  /* Real wallets need Stripe + domain verification. Test build: clear
     inline feedback and the test order path — never a fake charge. */
  note.textContent = `Test mode — ${name} connects with Stripe setup, no payment taken. Placing your test order.`;
  setTimeout(() => $("placeOrderButton").click(), 450);
}
$("applePayButton").addEventListener("click", () => walletPay("Apple Pay"));
$("googlePayButton").addEventListener("click", () => walletPay("Google Pay"));
/* Show the device's own wallet first; both stay available. */
(function orderWallets() {
  const ua = navigator.userAgent || "";
  const apple = /iPhone|iPad|iPod|Macintosh/.test(ua);
  const wrap = $("walletButtons");
  if (!apple && wrap) wrap.appendChild($("applePayButton")); // Google Pay first elsewhere
})();
/* Card format validation only (test). Production: Stripe Elements hosts
   these fields; numbers never enter our code, storage, or logs. */
function validateCardIfUsed() {
  const num = $("cardNumberInput").value.replace(/\D/g, "");
  const exp = $("cardExpiryInput").value.replace(/\D/g, "");
  const cvc = $("cardCvcInput").value.replace(/\D/g, "");
  if (!num && !exp && !cvc) { $("cardError").hidden = true; return true; }
  let msg = "";
  const luhn = (s) => { let sum = 0; [...s].reverse().forEach((d, i) => { let n = Number(d); if (i % 2) { n *= 2; if (n > 9) n -= 9; } sum += n; }); return sum % 10 === 0; };
  if (num.length < 15 || num.length > 19 || !luhn(num)) msg = "That card number does not look right — check it and try again.";
  else if (exp.length !== 4 || Number(exp.slice(0,2)) < 1 || Number(exp.slice(0,2)) > 12) msg = "Enter expiry as MM / YY.";
  else if (new Date(2000 + Number(exp.slice(2)), Number(exp.slice(0,2))) <= new Date()) msg = "That card has expired — use a different card.";
  else if (cvc.length < 3) msg = "Enter the 3-digit CVC.";
  $("cardError").hidden = !msg;
  $("cardError").textContent = msg;
  return !msg;
}
$("cardNumberInput").addEventListener("input", (e) => {
  const digits = e.target.value.replace(/\D/g, "").slice(0, 19);
  e.target.value = digits.replace(/(\d{4})(?=\d)/g, "$1 ");
  const complete = digits.length === 16 || (digits.length === 15 && /^3[47]/.test(digits));
  if (complete) $("cardExpiryInput").focus(); // no tap to the next field
});
$("cardExpiryInput").addEventListener("input", (e) => {
  const digits = e.target.value.replace(/\D/g, "").slice(0, 4);
  e.target.value = digits.length > 2 ? digits.slice(0,2) + " / " + digits.slice(2) : digits;
  if (digits.length === 4) $("cardCvcInput").focus();
});
$("cardCvcInput").addEventListener("input", (e) => {
  e.target.value = e.target.value.replace(/\D/g, "").slice(0, 4);
  if (e.target.value.length === 3) $("placeOrderButton").focus();
});
["cardNumberInput","cardExpiryInput","cardCvcInput"].forEach((id) =>
  $(id).addEventListener("blur", validateCardIfUsed));
$("printReceiptButton").addEventListener("click", () => window.print());


/* ---------- cart persistence / offline / back button ---------- */
function saveCart() {
  try { localStorage.setItem("counterdoor-cart", JSON.stringify(
    { cart: state.cart, fulfilment: state.fulfilment, tipPercent: state.tipPercent })); }
  catch (e) { /* storage optional */ }
}
function restoreCart() {
  try {
    const saved = JSON.parse(localStorage.getItem("counterdoor-cart") || "null");
    if (!saved || !Array.isArray(saved.cart)) return;
    /* Never trust stored prices/names: rebuild from the menu, cap detail. */
    state.cart = saved.cart.filter((l) => findItem(l.itemId) && l.qty > 0)
      .map((l) => { const item = findItem(l.itemId);
        const extra = Math.min(2000, Math.max(0, (Number(l.unitCents) || item.priceCents) - item.priceCents));
        const detail = String(l.detail || "").slice(0, 160);
        return { key: item.id + "|" + detail, itemId: item.id, name: item.name,
          unitCents: item.priceCents + extra,
          qty: Math.min(MAX_QTY, Math.max(1, Math.floor(l.qty) || 1)),
          detail }; });
    if (saved.fulfilment === "delivery" || saved.fulfilment === "pickup") state.fulfilment = saved.fulfilment;
    if ([0, 10, 15, 20].includes(saved.tipPercent)) state.tipPercent = saved.tipPercent;
  } catch (e) { /* fresh cart */ }
}
function updateOnlineBanner() {
  const banner = $("offlineBanner");
  if (banner) banner.hidden = navigator.onLine;
}
window.addEventListener("online", updateOnlineBanner);
window.addEventListener("offline", updateOnlineBanner);
/* Browser back: checkout/tracking -> menu instead of leaving the page. */
window.addEventListener("popstate", () => {
  if (state.view !== "menu") showView("menu");
});
const _showView = showView;
showView = function (name) {
  if (name === "menu" && window.__resetPlacing) window.__resetPlacing();
  _showView(name);
  if (name !== "menu") history.pushState({ view: name }, "");
};


function fillRestaurantInfo() {
  /* Header stays clean: delivery fee + minimum appear only in
     cart/checkout, where the customer needs them before paying. */
  const set = (id, text) => { const el = $(id); if (el) el.textContent = text; };
  set("infoAddress", RESTAURANT.address);
  set("infoHours", `Open today ${RESTAURANT.hoursToday}`);
  set("infoArea", `Delivery: ${RESTAURANT.deliveryArea}. Area is checked before payment.`);
  const call = $("callRestaurantLink");
  if (call) { call.href = RESTAURANT.phoneHref; call.setAttribute("aria-label", `Call ${RESTAURANT.name} at ${RESTAURANT.phoneDisplay}`); }
  const callText = $("callRestaurantText");
  if (callText) callText.textContent = `Call ${RESTAURANT.phoneDisplay}`;
  const dir = $("directionsLink");
  if (dir) dir.href = "https://www.google.com/maps/search/?api=1&query=" +
    encodeURIComponent(RESTAURANT.name + " " + RESTAURANT.address);
  if (!RESTAURANT.open) set("statusText", "Closed");
  else set("statusText", `Open now · until ${RESTAURANT.closesAt}`);
}

/* ---------- init ---------- */
function init() {
  $("restaurantName").textContent = RESTAURANT.name;
  $("restaurantTitle").textContent = RESTAURANT.name;
  $("restaurantMeta").textContent = `${RESTAURANT.cuisine} · ${RESTAURANT.city}`;
  $("statusText").textContent = RESTAURANT.open ? "Open now" : "Closed";
  $("statusDot").classList.toggle("closed", !RESTAURANT.open);
  $("openBadge").classList.toggle("is-closed", !RESTAURANT.open);
  fillRestaurantInfo();
  restoreCart();
  renderCategories();
  renderMenu();
  renderCart();
  renderOrderAgain();
  try {
    const d = JSON.parse(localStorage.getItem("counterdoor-details") || "null");
    if (d && (d.name || d.phone)) { $("savedDetailsNote").hidden = false; $("nameInput").value = d.name || ""; $("phoneInput").value = d.phone || "";
      $("addressInput").value = d.address || ""; $("unitInput").value = d.unit || "";
      $("postalInput").value = d.postal || "";
      /* Same number verified before on this device: skip verification. */
      if (d.verifiedPhone && phoneDigits() === d.verifiedPhone) {
        state.phoneVerified = true; state.verifiedPhoneDigits = d.verifiedPhone;
        setVerifiedUI();
        $("codeStatus").textContent = "Phone verified on this device.";
      } }
  } catch (e) { /* saved details are optional */ }
  renderTracking(0);
  renderStars(0);
  $("cartDrawer").inert = true;
  setFulfilment(state.fulfilment || "delivery");
  updateOnlineBanner();
}
init();

/* Image retry (delegated; no inline handlers, CSP-safe). */
document.addEventListener("error", (e) => {
  const t = e.target;
  if (t && t.tagName === "IMG" && !t.dataset.retried && t.src.includes("/images/")) {
    t.dataset.retried = "1";
    t.src = t.src.split("?")[0] + "?retry=1";
  }
}, true);

/* Save checkout details as typed (same on-device store used after
   verification) so a refresh mid-checkout loses nothing. "Not you?"
   clears it. Card fields are never saved. */
(function () {
  let draftTimer = null;
  const saveDraft = () => {
    clearTimeout(draftTimer);
    draftTimer = setTimeout(() => {
      try {
        const prev = JSON.parse(localStorage.getItem("counterdoor-details") || "{}");
        localStorage.setItem("counterdoor-details", JSON.stringify({
          name: $("nameInput").value.trim(), phone: $("phoneInput").value.trim(),
          address: $("addressInput").value.trim(), unit: $("unitInput").value.trim(),
          postal: $("postalInput").value.trim(),
          verifiedPhone: state.verifiedPhoneDigits || prev.verifiedPhone || "",
        }));
      } catch (e) { /* storage optional */ }
    }, 400);
  };
  ["nameInput", "phoneInput", "addressInput", "unitInput", "postalInput"]
    .forEach((id) => { const el = $(id); if (el) el.addEventListener("input", saveDraft); });
})();

$("backToMenuButton").addEventListener("click", () => showView("menu"));
