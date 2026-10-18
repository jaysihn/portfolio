const data = window.SCHOLAR_DATA;
const portfolioData = window.PORTFOLIO_DATA || { products: [], media: [] };

const state = {
  query: "",
  type: "All",
  theme: "All",
  sort: "citations",
};

const formatter = new Intl.NumberFormat("en-US");

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function metricValue(key, period = "all") {
  return data.metrics?.[key]?.[period] ?? 0;
}

function setText(id, value) {
  document.getElementById(id).textContent = value;
}

function renderProfile() {
  setText("profile-name", data.profile.name);
  setText("profile-title", portfolioData.profile?.title || data.profile.title);
  setText("metric-citations", formatter.format(metricValue("citations")));
  setText(
    "metric-citations-recent",
    `${formatter.format(metricValue("citations", "since2019"))} since 2019`,
  );
  setText("metric-h", formatter.format(metricValue("hIndex")));
  setText("metric-h-recent", `${formatter.format(metricValue("hIndex", "since2019"))} since 2019`);
  setText("metric-i10", formatter.format(metricValue("i10Index")));
  setText(
    "metric-i10-recent",
    `${formatter.format(metricValue("i10Index", "since2019"))} since 2019`,
  );
  setText("metric-patents", formatter.format(data.derived.patents));

  const years = data.publications.filter((entry) => entry.type === "Patent").map((entry) => entry.year).filter(Boolean);
  setText("metric-years", years.length ? `${Math.min(...years)}-${Math.max(...years)}` : "No patents listed");
  setText("updated-at", `Updated from Scholar on ${new Date(data.profile.updatedAt).toLocaleDateString()}`);
  document.getElementById("scholar-link").href = data.profile.sourceUrl;
}

function renderImpactCanvas() {
  const canvas = document.getElementById("impact-canvas");
  const context = canvas.getContext("2d");
  const width = canvas.width;
  const height = canvas.height;
  const centerX = width * 0.52;
  const centerY = height * 0.52;
  const publications = data.publications.slice(0, 56);
  const maxCitations = Math.max(...publications.map((publication) => publication.citations), 1);

  context.clearRect(0, 0, width, height);
  context.fillStyle = "rgba(3, 4, 10, 0)";
  context.fillRect(0, 0, width, height);

  context.strokeStyle = "rgba(145, 130, 255, 0.42)";
  context.lineWidth = 1;
  [70, 120, 170].forEach((radius) => {
    context.beginPath();
    context.arc(centerX, centerY, radius, 0, Math.PI * 2);
    context.stroke();
  });

  publications.forEach((publication, index) => {
    const angle = (index / publications.length) * Math.PI * 2 - Math.PI / 2;
    const radius = 62 + (publication.rank % 5) * 26;
    const x = centerX + Math.cos(angle) * radius;
    const y = centerY + Math.sin(angle) * radius;
    const size = 3 + Math.sqrt(publication.citations / maxCitations) * 15;

    context.beginPath();
    context.moveTo(centerX, centerY);
    context.lineTo(x, y);
    context.strokeStyle = "rgba(109, 125, 255, 0.2)";
    context.stroke();

    context.beginPath();
    context.arc(x, y, size, 0, Math.PI * 2);
    context.fillStyle = publication.type.startsWith("Patent") ? "#8b5cf6" : "#72d4ff";
    context.globalAlpha = 0.88;
    context.fill();
    context.globalAlpha = 1;
  });

  context.beginPath();
  context.arc(centerX, centerY, 34, 0, Math.PI * 2);
  context.fillStyle = "#101522";
  context.fill();
  context.fillStyle = "#ffffff";
  context.font = "700 16px Inter, sans-serif";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.fillText("JM", centerX, centerY);
}

function renderTimeline() {
  const chart = document.getElementById("timeline-chart");
  const maxPublications = Math.max(...data.derived.byYear.map((entry) => entry.publications), 1);
  const maxCitations = Math.max(...data.derived.byYear.map((entry) => entry.citations), 1);
  chart.style.gridTemplateColumns = `repeat(${data.derived.byYear.length}, minmax(0, 1fr))`;

  chart.innerHTML = data.derived.byYear
    .map(
      (entry) => `
        <button class="year-column" type="button" data-year="${entry.year}" aria-label="${entry.year}: ${entry.publications} works, ${entry.citations} citations">
          <div class="year-bars">
            <span class="bar publications" style="height: ${(entry.publications / maxPublications) * 100}%"></span>
            <span class="bar citations" style="height: ${(entry.citations / maxCitations) * 100}%"></span>
          </div>
          <span class="year-label">${entry.year}</span>
        </button>
      `,
    )
    .join("");

  chart.querySelectorAll(".year-column").forEach((column) => {
    const year = Number.parseInt(column.dataset.year, 10);
    column.addEventListener("mouseenter", () => renderTimelineDetail(year));
    column.addEventListener("focus", () => renderTimelineDetail(year));
    column.addEventListener("mousemove", () => renderTimelineDetail(year));
  });

  renderTimelineDetail();
}

function renderTimelineDetail(year) {
  const panel = document.getElementById("timeline-detail");
  if (!panel) return;

  if (!year) {
    panel.innerHTML = `
      <span class="card-kicker">Timeline detail</span>
      <h3>Hover over bars to learn more</h3>
      <p>Move across a year to see its publications and citation totals.</p>
    `;
    return;
  }

  const yearSummary = data.derived.byYear.find((entry) => entry.year === year);
  const publications = data.publications
    .filter((publication) => publication.year === year)
    .sort((a, b) => b.citations - a.citations || a.title.localeCompare(b.title));
  const totalCitations = yearSummary?.citations ?? publications.reduce((sum, item) => sum + item.citations, 0);
  const publicationLabel = publications.length === 1 ? "work" : "works";
  const citationLabel = totalCitations === 1 ? "citation" : "citations";

  panel.innerHTML = `
    <span class="card-kicker">${year}</span>
    <h3>${publications.length} ${publicationLabel}, ${formatter.format(totalCitations)} ${citationLabel}</h3>
    <ul class="timeline-publications">
      ${publications
        .map(
          (publication) => `
            <li>
              <a href="${escapeHtml(publication.url)}" rel="noreferrer">${escapeHtml(publication.title)}</a>
              <span>${formatter.format(publication.citations)} cites</span>
            </li>
          `,
        )
        .join("")}
    </ul>
  `;
}

function renderProducts() {
  const grid = document.getElementById("product-grid");
  if (!grid) return;

  grid.innerHTML = portfolioData.products
    .map((product) => {
      const tags = (product.tags || [])
        .map((tag) => `<span class="tag-chip static-chip">${escapeHtml(tag)}</span>`)
        .join("");

      return `
        <a class="product-card" href="${escapeHtml(product.url)}" rel="noreferrer">
          <div class="product-copy">
            <span class="card-kicker">${escapeHtml(product.role)}</span>
            <h3>${escapeHtml(product.name)}</h3>
            <p>${escapeHtml(product.summary)}</p>
            <div class="tag-list">${tags}</div>
          </div>
          <div class="product-visual" aria-hidden="true">
            <span class="product-cube"></span>
            <span class="product-gridline"></span>
          </div>
          <div class="project-arrow" aria-hidden="true">-&gt;</div>
        </a>
      `;
    })
    .join("");
}

function mediaInitials(item) {
  return item.organization
    .split(/\s|\/|-/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function handleMediaImageError(event) {
  const image = event.currentTarget;
  const fallback = image.dataset.fallback || "";
  image.replaceWith(Object.assign(document.createElement("span"), { textContent: fallback }));
}

function renderMedia() {
  const grid = document.getElementById("media-grid");
  if (!grid) return;

  grid.innerHTML = portfolioData.media
    .map((item) => {
      const tags = (item.tags || [])
        .map((tag) => `<span class="tag-chip static-chip">${escapeHtml(tag)}</span>`)
        .join("");
      const mediaVisual = item.imageUrl
        ? `<img src="${escapeHtml(item.imageUrl)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-fallback="${escapeHtml(mediaInitials(item))}" />`
        : `<span>${escapeHtml(mediaInitials(item))}</span>`;

      return `
        <a class="media-card" href="${escapeHtml(item.url)}" rel="noreferrer">
          <div class="media-visual" aria-hidden="true">${mediaVisual}</div>
          <div class="media-copy">
            <span class="card-kicker">${escapeHtml(item.source)}</span>
            <h3>${escapeHtml(item.title)}</h3>
            <p>${escapeHtml(item.summary)}</p>
            <div class="publication-meta">
              <span>${escapeHtml(item.organization)}</span>
              <span>Public link</span>
            </div>
            <div class="tag-list">${tags}</div>
          </div>
        </a>
      `;
    })
    .join("");

  grid.querySelectorAll(".media-visual img").forEach((image) => {
    image.addEventListener("error", handleMediaImageError, { once: true });
  });
}

function publicationMatches(publication) {
  const query = state.query.toLowerCase();
  const haystack = [
    publication.title,
    publication.authors,
    publication.venue,
    publication.type,
    ...(publication.tags || []),
  ]
    .join(" ")
    .toLowerCase();
  const typeMatch = state.type === "All" || publication.type === state.type;
  const themeMatch = state.theme === "All" || publication.tags?.includes(state.theme);
  return typeMatch && themeMatch && (!query || haystack.includes(query));
}

function sortedPublications() {
  return data.publications
    .filter(publicationMatches)
    .sort((a, b) => {
      if (state.sort === "year") return b.year - a.year || b.citations - a.citations;
      if (state.sort === "title") return a.title.localeCompare(b.title);
      return b.citations - a.citations || b.year - a.year;
    });
}

function renderFilters() {
  const typeFilter = document.getElementById("type-filter");
  const themeFilter = document.getElementById("theme-filter");
  const types = ["All", ...new Set(data.publications.map((publication) => publication.type))];
  const themes = ["All", ...data.derived.byTheme.map((entry) => entry.theme)];
  typeFilter.innerHTML = types.map((type) => `<option value="${type}">${type}</option>`).join("");
  themeFilter.innerHTML = themes.map((theme) => `<option value="${theme}">${theme}</option>`).join("");

  document.getElementById("search-input").addEventListener("input", (event) => {
    state.query = event.target.value;
    renderPublications();
  });

  typeFilter.addEventListener("change", (event) => {
    state.type = event.target.value;
    renderPublications();
  });

  themeFilter.addEventListener("change", (event) => {
    state.theme = event.target.value;
    renderThemeBoard();
    renderPublications();
  });

  document.querySelectorAll(".segment").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".segment").forEach((segment) => segment.classList.remove("active"));
      button.classList.add("active");
      state.sort = button.dataset.sort;
      renderPublications();
    });
  });
}

function selectTheme(theme) {
  state.theme = theme;
  document.getElementById("theme-filter").value = theme;
  document.getElementById("work").scrollIntoView({ behavior: "smooth", block: "start" });
  renderThemeBoard();
  renderPublications();
}

function renderThemeBoard() {
  const board = document.getElementById("theme-board");
  const maxCount = Math.max(...data.derived.byTheme.map((entry) => entry.publications), 1);
  board.innerHTML = data.derived.byTheme
    .map((entry) => {
      const active = state.theme === entry.theme ? " active" : "";
      return `
        <button class="theme-card${active}" type="button" data-theme="${escapeHtml(entry.theme)}">
          <span>${escapeHtml(entry.theme)}</span>
          <strong>${entry.publications}</strong>
          <em>${formatter.format(entry.citations)} citations</em>
          <i style="width: ${(entry.publications / maxCount) * 100}%"></i>
        </button>
      `;
    })
    .join("");

  board.querySelectorAll(".theme-card").forEach((button) => {
    button.addEventListener("click", () => selectTheme(button.dataset.theme));
  });
}

function renderPublications() {
  const grid = document.getElementById("publication-grid");
  const publications = sortedPublications();

  grid.innerHTML = publications
    .map(
      (publication) => {
        const tags = (publication.tags || [])
          .map(
            (tag) =>
              `<button class="tag-chip" type="button" data-theme="${escapeHtml(tag)}">${escapeHtml(tag)}</button>`,
          )
          .join("");

        return `
        <article class="publication">
          <div class="publication-top">
            <span class="tag">${escapeHtml(publication.type)}</span>
            <span class="cite-count">${formatter.format(publication.citations)} cites</span>
          </div>
          <h3><a href="${escapeHtml(publication.url)}" rel="noreferrer">${escapeHtml(publication.title)}</a></h3>
          <p>${escapeHtml(publication.authors)}</p>
          <div class="tag-list">${tags}</div>
          <div class="publication-meta">
            <span>${publication.year || "Undated"}</span>
            <span>${escapeHtml(publication.venue || "Scholar entry")}</span>
          </div>
        </article>
      `;
      },
    )
    .join("");

  grid.querySelectorAll(".tag-chip").forEach((button) => {
    button.addEventListener("click", () => selectTheme(button.dataset.theme));
  });
}

function renderNetwork() {
  const typeChart = document.getElementById("type-chart");
  const maxTypeCount = Math.max(...data.derived.byType.map((entry) => entry.publications), 1);
  typeChart.innerHTML = data.derived.byType
    .map(
      (entry) => `
        <div class="type-row">
          <div class="type-label">
            <strong>${escapeHtml(entry.type)}</strong>
            <span>${entry.publications} works</span>
          </div>
          <div class="track"><div class="fill" style="width: ${(entry.publications / maxTypeCount) * 100}%"></div></div>
        </div>
      `,
    )
    .join("");

  const collaborators = document.getElementById("collaborators");
  const maxCollaborations = Math.max(...data.derived.topCollaborators.map((entry) => entry.count), 1);
  collaborators.innerHTML = data.derived.topCollaborators
    .map(
      (entry) => `
        <div class="collaborator">
          <div class="collaborator-label">
            <strong>${escapeHtml(entry.name)}</strong>
            <span>${entry.count}</span>
          </div>
          <div class="track"><div class="fill" style="width: ${(entry.count / maxCollaborations) * 100}%"></div></div>
        </div>
      `,
    )
    .join("");
}

renderProfile();
renderImpactCanvas();
renderProducts();
renderMedia();
renderTimeline();
renderFilters();
renderThemeBoard();
renderPublications();
renderNetwork();

window.addEventListener("resize", renderImpactCanvas);
