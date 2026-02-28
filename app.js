/**
 * CONFIGURACIÓN Y ESTADO
 */
const API_KEY = "RDRZlLbHxWdXnPL4x0fJPq1mL8MAeRO1yPFbZy0K";
const BASE_URL = "https://api.nasa.gov/planetary/apod";
const gallery = document.getElementById("gallery");
const statusContainer = document.getElementById("statusContainer");

// Restringir fecha máxima a hoy
const todayStr = new Date().toISOString().split("T")[0];
document.getElementById("start").max = todayStr;
document.getElementById("end").max = todayStr;

/**
 * SERVICIOS (LÓGICA DE DATOS)
 */
async function apiCall(params = "") {
    showLoading(true);
    try {
        const response = await fetch(`${BASE_URL}?api_key=${API_KEY}${params}`);
        if (!response.ok) throw new Error("Error en la respuesta de la NASA");
        const data = await response.json();
        return Array.isArray(data) ? data : [data];
    } catch (error) {
        showToast("🚀 Error de conexión");
        console.error(error);
        return [];
    } finally {
        showLoading(false);
    }
}

/**
 * UI HELPERS
 */
function showToast(msg) {
    const t = document.getElementById("toast");
    t.innerText = msg;
    t.classList.add("show");
    setTimeout(() => t.classList.remove("show"), 3000);
}

function showLoading(isLoading) {
    statusContainer.innerHTML = isLoading ? '<div class="loader">Sincronizando con satélites...</div>' : '';
}

function renderGallery(items, storeItems = true) {
    if (storeItems) currentItems = items;
    gallery.innerHTML = "";
    if (items.length === 0) {
        gallery.innerHTML = "<p style='text-align:center; grid-column: 1/-1;'>No se encontraron imágenes en este sector.</p>";
        return;
    }
    items.filter(item => item.media_type === "image").forEach(createCard);
}

/**
 * COMPONENTES
 */
function createCard(data) {
    const card = document.createElement("div");
    card.className = "card";
    card.innerHTML = `
        <div class="card-img-container">
            <img src="${data.url}" alt="${data.title}" loading="lazy">
        </div>
        <div class="card-content">
            <small>${data.date}</small>
            <h3>${data.title}</h3>
        </div>
    `;
    card.onclick = () => openModal(data);
    gallery.appendChild(card);
}

function openModal(data) {
    const isFavorite = checkIfFavorite(data.date);
    document.getElementById("modalBody").innerHTML = `
        <small style="color:var(--primary)">${data.date}</small>
        <h2 style="margin:10px 0">${data.title}</h2>
        <img src="${data.hdurl || data.url}">
        <p style="line-height:1.6; color:#cbd5e1; margin-bottom:20px">${data.explanation}</p>
        
        <div style="display:flex; gap:10px">
            <button class="btn" style="background:${isFavorite ? '#ef4444':'#22c55e'}; color:white" 
                onclick='toggleFavorite(${JSON.stringify(data).replace(/'/g, "&apos;")})'>
                ${isFavorite ? '🗑️ Eliminar de Favoritos' : '❤️ Guardar en Favoritos'}
            </button>
            <a href="${data.hdurl || data.url}" target="_blank" class="btn" style="background:#334155; color:white; text-decoration:none">
                📥 Descargar HD
            </a>
        </div>
    `;
    document.getElementById("modal").classList.add("active");
}

function closeModal() {
    document.getElementById("modal").classList.remove("active");
}

/**
 * GESTIÓN DE FAVORITOS (LOCALSTORAGE)
 */
function getFavorites() {
    return JSON.parse(localStorage.getItem("nasa_favs")) || [];
}

function checkIfFavorite(date) {
    return getFavorites().some(f => f.date === date);
}

function toggleFavorite(data) {
    let favs = getFavorites();
    const index = favs.findIndex(f => f.date === data.date);

    if (index === -1) {
        favs.push(data);
        showToast("Guardado en favoritos 🚀");
    } else {
        favs.splice(index, 1);
        showToast("Eliminado de favoritos");
    }

    localStorage.setItem("nasa_favs", JSON.stringify(favs));
    closeModal();
    // Si estábamos viendo favoritos, refrescar la vista
    if (gallery.dataset.view === "favorites") showFavorites();
}

function showFavorites() {
    gallery.dataset.view = "favorites";
    const favs = getFavorites();
    renderGallery(favs, false);
}

/**
 * ACCIONES PRINCIPALES
 */
async function loadToday() {
    gallery.dataset.view = "all";
    const data = await apiCall();
    currentItems = data;
    applyFilter();
}

async function loadRange() {
    const start = document.getElementById("start").value;
    const end = document.getElementById("end").value;
    
    if (!start || !end) return showToast("Faltan fechas");
    if (start > end) return showToast("Fecha inicio mayor a fin");

    gallery.dataset.view = "all";
    const data = await apiCall(`&start_date=${start}&end_date=${end}`);
    currentItems = data.reverse();
    applyFilter();
}

/**
 * FILTRO POR CATEGORÍA
 */
const CATEGORY_KEYWORDS = {
    stars:    ["star", "nebula", "supernova", "pulsar", "nova", "stellar", "neutron", "estrell", "nebulosa", "supernova", "white dwarf", "red giant", "protostar", "starburst", "cluster"],
    planets:  ["planet", "mars", "jupiter", "saturn", "venus", "mercury", "uranus", "neptune", "earth", "moon", "lunar", "asteroid", "comet", "orbit", "solar system", "marte", "planeta", "lunar", "eclipse", "meteor", "pluto"],
    galaxies: ["galaxy", "galaxies", "milky way", "andromeda", "quasar", "black hole", "dark matter", "cosmic", "universe", "extragalactic", "hubble deep", "galaxia", "agujero negro", "dark energy", "cosmolog", "large-scale"]
};

let currentItems = [];
let activeCategory = "all";

function filterCategory(category) {
    activeCategory = category;

    // Update active button
    document.querySelectorAll(".btn-category").forEach(btn => btn.classList.remove("active"));
    document.getElementById(`cat-${category}`).classList.add("active");

    applyFilter();
}

function applyFilter() {
    if (activeCategory === "all") {
        renderGallery(currentItems);
        return;
    }

    const keywords = CATEGORY_KEYWORDS[activeCategory];
    const filtered = currentItems.filter(item => {
        const text = ((item.title || "") + " " + (item.explanation || "")).toLowerCase();
        return keywords.some(kw => text.includes(kw));
    });

    gallery.innerHTML = "";
    if (filtered.length === 0) {
        gallery.innerHTML = "<p style='text-align:center; grid-column: 1/-1; color:#9ca3af;'>No se encontraron imágenes en esta categoría para el rango seleccionado.</p>";
        return;
    }
    filtered.filter(item => item.media_type === "image").forEach(createCard);
}

// Carga inicial
loadToday();