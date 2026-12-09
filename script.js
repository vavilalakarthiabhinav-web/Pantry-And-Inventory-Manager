const STORAGE_KEY = "pantry_items";

// Built-in recipe list (add more anytime)
const RECIPES = [
  {
    name: "Jeera Rice",
    ingredients: ["rice", "cumin seeds", "ghee", "salt"],
    instructions: "Sauté cumin seeds in ghee, add washed rice, water, and salt. Cook until fluffy."
  },
  {
    name: "Aloo Jeera",
    ingredients: ["potato", "cumin seeds", "turmeric", "red chili powder", "oil", "salt"],
    instructions: "Temper cumin seeds in oil, toss in cubed potatoes with spices, and pan-fry until crisp."
  },
  {
    name: "Masala Omelette",
    ingredients: ["eggs", "onion", "green chili", "turmeric", "salt", "oil"],
    instructions: "Whisk eggs with chopped onion, chili, turmeric, and salt. Cook on a hot greased pan."
  },
  {
    name: "Garlic Tadka Dal",
    ingredients: ["toor dal", "garlic", "cumin seeds", "turmeric", "red chili powder", "ghee", "salt"],
    instructions: "Boil dal with turmeric and salt. Top with hot ghee tempered with garlic, cumin, and chili."
  },
  {
    name: "Masala Chai",
    ingredients: ["tea leaves", "milk", "sugar", "ginger", "cardamom"],
    instructions: "Simmer crushed ginger, cardamom, and tea leaves in water. Add milk and sugar, then boil."
  }
];

// Load saved items from localStorage
let items = JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function getExpiryInfo(expiryDate) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const exp = new Date(expiryDate + "T00:00:00");
  const daysLeft = Math.round((exp - today) / (1000 * 60 * 60 * 24));

  if (daysLeft < 0) return { daysLeft, status: "Expired", badge: "bg-danger" };
  if (daysLeft <= 7) return { daysLeft, status: "Expiring Soon", badge: "bg-warning text-dark" };
  return { daysLeft, status: "Fresh", badge: "bg-success" };
}

function renderInventory() {
  const tbody = document.getElementById("inventoryBody");
  tbody.innerHTML = "";

  // Sort by soonest expiry first
  const sorted = [...items].sort((a, b) => a.expiry.localeCompare(b.expiry));

  let soonCount = 0;
  let expiredCount = 0;

  if (sorted.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" class="text-center text-secondary py-3">No items added yet.</td></tr>`;
  } else {
    sorted.forEach(item => {
      const info = getExpiryInfo(item.expiry);
      if (info.status === "Expiring Soon") soonCount++;
      if (info.status === "Expired") expiredCount++;

      const daysText =
        info.daysLeft < 0 ? `${Math.abs(info.daysLeft)}d ago` :
        info.daysLeft === 0 ? "Today" : `${info.daysLeft}d left`;

      const row = document.createElement("tr");
      row.innerHTML = `
        <td class="fw-semibold">${item.name}</td>
        <td><span class="badge bg-secondary">${item.category}</span></td>
        <td>
          <button class="btn btn-sm btn-outline-light py-0 px-2" onclick="updateQty(${item.id}, -1)">-</button>
          <span class="mx-2">${item.quantity} ${item.unit}</span>
          <button class="btn btn-sm btn-outline-light py-0 px-2" onclick="updateQty(${item.id}, 1)">+</button>
        </td>
        <td>${item.expiry} <small class="text-secondary">(${daysText})</small></td>
        <td><span class="badge ${info.badge}">${info.status}</span></td>
        <td>
          <button class="btn btn-sm btn-outline-danger" onclick="deleteItem(${item.id})">Delete</button>
        </td>
      `;
      tbody.appendChild(row);
    });
  }

  document.getElementById("totalCount").textContent = items.length;
  document.getElementById("soonCount").textContent = soonCount;
  document.getElementById("expiredCount").textContent = expiredCount;
}

function renderRecipes() {
  const container = document.getElementById("recipesContainer");
  container.innerHTML = "";

  // Only count items that are in stock and NOT expired
  const available = new Set(
    items
      .filter(item => item.quantity > 0 && getExpiryInfo(item.expiry).daysLeft >= 0)
      .map(item => item.name.trim().toLowerCase())
  );

  const matches = RECIPES.map(recipe => {
    const matched = recipe.ingredients.filter(ing => available.has(ing));
    const missing = recipe.ingredients.filter(ing => !available.has(ing));
    const matchPct = Math.round((matched.length / recipe.ingredients.length) * 100);
    return { ...recipe, matched, missing, matchPct };
  })
    .filter(r => r.matchPct > 0)
    .sort((a, b) => b.matchPct - a.matchPct);

  if (matches.length === 0) {
    container.innerHTML = `<p class="text-secondary mb-0">Add fresh items (like rice, cumin seeds, potato, or eggs) to see matching recipes.</p>`;
    return;
  }

  matches.forEach(r => {
    const col = document.createElement("div");
    col.className = "col-md-6";
    col.innerHTML = `
      <div class="recipe-card">
        <div class="d-flex justify-content-between align-items-center mb-2">
          <h6 class="fw-bold mb-0">${r.name}</h6>
          <span class="badge ${r.matchPct === 100 ? "bg-success" : "bg-info text-dark"}">${r.matchPct}% Match</span>
        </div>
        <p class="small text-secondary mb-2">${r.instructions}</p>
        <div class="small">
          <span class="text-success fw-semibold">Have:</span> ${r.matched.join(", ")}<br />
          <span class="text-warning fw-semibold">Missing:</span> ${r.missing.length ? r.missing.join(", ") : "Nothing — ready to cook!"}
        </div>
      </div>
    `;
    container.appendChild(col);
  });
}

function renderAll() {
  renderInventory();
  renderRecipes();
}

document.getElementById("itemForm").addEventListener("submit", function (e) {
  e.preventDefault();

  const expiry = document.getElementById("expiry").value;
  const year = Number(expiry.split("-")[0]);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry) || year < 2024 || year > 2099) {
    alert("Please enter a valid 4-digit year between 2024 and 2099.");
    return;
  }

  items.push({
    id: Date.now(),
    name: document.getElementById("name").value.trim(),
    category: document.getElementById("category").value,
    quantity: parseFloat(document.getElementById("quantity").value),
    unit: document.getElementById("unit").value,
    expiry: expiry
  });

  saveItems();
  this.reset();
  renderAll();
});

function updateQty(id, change) {
  const item = items.find(i => i.id === id);
  if (!item) return;
  item.quantity = Math.max(0, Number((item.quantity + change).toFixed(1)));
  saveItems();
  renderAll();
}

function deleteItem(id) {
  items = items.filter(i => i.id !== id);
  saveItems();
  renderAll();
}

// Initial render on page load
renderAll();