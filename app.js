// Bump the saved-progress namespace to intentionally reset all prior review states.
const storageKey = "study-review-progress-v2";
const topicStatuses = {
  NOT_STARTED: "not_started",
  IN_PROGRESS: "in_progress",
  REVIEWED: "reviewed"
};
const appState = {
  childId: window.STUDY_DATA.children[0].id,
  search: "",
  subject: "All",
  showCompleted: false,
  progress: loadProgress()
};

function loadProgress() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(storageKey) || "{}");
    return normalizeProgress(saved);
  } catch {
    return {};
  }
}

function normalizeProgress(progress) {
  return Object.fromEntries(
    Object.entries(progress).map(([topicId, value]) => {
      if (value === true) {
        return [topicId, topicStatuses.REVIEWED];
      }

      if (value === false || value == null) {
        return [topicId, topicStatuses.NOT_STARTED];
      }

      return [topicId, value];
    })
  );
}

function saveProgress() {
  window.localStorage.setItem(storageKey, JSON.stringify(appState.progress));
}

function currentChild() {
  return window.STUDY_DATA.children.find((child) => child.id === appState.childId);
}

function topicStatus(topicId) {
  return appState.progress[topicId] || topicStatuses.NOT_STARTED;
}

function topicDone(topicId) {
  return topicStatus(topicId) === topicStatuses.REVIEWED;
}

function setTopicStatus(topicId, status) {
  appState.progress[topicId] = status;
  saveProgress();
  render();
}

function uniqueSubjects(child) {
  return ["All", ...new Set(child.topics.map((topic) => topic.subject))];
}

function filteredTopics(child) {
  const search = appState.search.trim().toLowerCase();

  return child.topics.filter((topic) => {
    const matchesSubject = appState.subject === "All" || topic.subject === appState.subject;
    const matchesSearch =
      search.length === 0 ||
      [
        topic.subject,
        topic.title,
        topic.description,
        topic.span,
        ...topic.checkpoints,
        ...topic.prompts
      ]
        .join(" ")
        .toLowerCase()
        .includes(search);
    const matchesCompletion = appState.showCompleted || !topicDone(topic.id);

    return matchesSubject && matchesSearch && matchesCompletion;
  });
}

function createTabs() {
  const container = document.getElementById("child-tabs");
  container.innerHTML = "";

  window.STUDY_DATA.children.forEach((child) => {
    const button = document.createElement("button");
    button.className = `segment${child.id === appState.childId ? " active" : ""}`;
    button.textContent = `${child.name} · ${child.grade}`;
    button.addEventListener("click", () => {
      appState.childId = child.id;
      appState.subject = "All";
      render();
    });
    container.appendChild(button);
  });
}

function createSubjectFilters(child) {
  const container = document.getElementById("subject-filters");
  container.innerHTML = "";

  uniqueSubjects(child).forEach((subject) => {
    const button = document.createElement("button");
    button.className = `chip${subject === appState.subject ? " active" : ""}`;
    button.textContent = subject;
    button.addEventListener("click", () => {
      appState.subject = subject;
      render();
    });
    container.appendChild(button);
  });
}

function renderHeroStats() {
  const container = document.getElementById("hero-stats");
  const children = window.STUDY_DATA.children;
  const totalTopics = children.reduce((sum, child) => sum + child.topics.length, 0);
  const completed = Object.values(appState.progress).filter(
    (status) => status === topicStatuses.REVIEWED
  ).length;
  const subjects = new Set(children.flatMap((child) => child.topics.map((topic) => topic.subject)));

  container.innerHTML = `
    <div class="stat"><strong>${totalTopics}</strong><span>review topics</span></div>
    <div class="stat"><strong>${subjects.size}</strong><span>subject lanes</span></div>
    <div class="stat"><strong>${completed}</strong><span>topics marked done</span></div>
  `;
}

function renderNextReview(child) {
  const container = document.getElementById("next-review");
  const nextTopic = child.topics.find((topic) => !topicDone(topic.id));

  if (!nextTopic) {
    container.innerHTML = `
      <div class="session-card">
        <h3>Everything is checked off</h3>
        <p>${child.name}'s current list is complete. Turn on completed topics to revisit favorites.</p>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <div class="session-card">
      <div class="subject-pill">${nextTopic.subject}</div>
      <h3>${nextTopic.title}</h3>
      <p>${nextTopic.description}</p>
      <ul>
        ${nextTopic.prompts.slice(0, 2).map((prompt) => `<li>${prompt}</li>`).join("")}
      </ul>
      <button class="btn btn-primary" data-jump="${nextTopic.id}">Jump to topic</button>
    </div>
  `;

  const jumpButton = container.querySelector("[data-jump]");
  jumpButton.addEventListener("click", () => {
    const target = document.getElementById(nextTopic.id);
    if (target) {
      target.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  });
}

function renderTopics(child) {
  const grid = document.getElementById("topic-grid");
  const title = document.getElementById("content-title");
  const summary = document.getElementById("content-summary");
  const emptyState = document.getElementById("empty-state");
  const topics = filteredTopics(child);

  title.textContent = `${child.name} · ${child.grade}`;
  summary.textContent = child.tagline;
  grid.innerHTML = "";

  if (topics.length === 0) {
    emptyState.classList.remove("hidden");
    return;
  }

  emptyState.classList.add("hidden");

  topics.forEach((topic, index) => {
    const article = document.createElement("article");
    const status = topicStatus(topic.id);
    article.className = `topic-card${topicDone(topic.id) ? " completed" : ""}`;
    article.id = topic.id;
    article.style.animationDelay = `${index * 50}ms`;
    article.innerHTML = `
      <div class="topic-top">
        <div>
          <div class="subject-pill">${topic.subject}</div>
          <h3>${topic.title}</h3>
        </div>
        <div class="topic-meta">
          <strong>${topic.span}</strong>
        </div>
      </div>
      <p class="topic-description">${topic.description}</p>
      <div>
        <p class="block-title">Review Checkpoints</p>
        <ul class="checkpoint-list">
          ${topic.checkpoints.map((item) => `<li>${item}</li>`).join("")}
        </ul>
      </div>
      <div>
        <p class="block-title">Conversation Prompts</p>
        <ul class="prompt-list">
          ${topic.prompts.map((item) => `<li>${item}</li>`).join("")}
        </ul>
      </div>
      <div>
        <p class="block-title">Teacher Email Sources</p>
        <ul class="source-list">
          ${topic.sources
            .map((source) => `<li><a href="${source.url}" target="_blank" rel="noreferrer">${source.label}</a></li>`)
            .join("")}
        </ul>
      </div>
      <div class="card-actions">
        <label class="status-control">
          <span>Status</span>
          <select class="status-select" data-status="${topic.id}">
            <option value="${topicStatuses.NOT_STARTED}"${
              status === topicStatuses.NOT_STARTED ? " selected" : ""
            }>Not started</option>
            <option value="${topicStatuses.IN_PROGRESS}"${
              status === topicStatuses.IN_PROGRESS ? " selected" : ""
            }>In progress</option>
            <option value="${topicStatuses.REVIEWED}"${
              status === topicStatuses.REVIEWED ? " selected" : ""
            }>Reviewed</option>
          </select>
        </label>
      </div>
    `;

    grid.appendChild(article);
  });

  grid.querySelectorAll("[data-status]").forEach((select) => {
    select.addEventListener("change", () => {
      setTopicStatus(select.dataset.status, select.value);
    });
  });
}

function bindInputs() {
  document.getElementById("search-input").addEventListener("input", (event) => {
    appState.search = event.target.value;
    render();
  });

  document.getElementById("completed-toggle").addEventListener("change", (event) => {
    appState.showCompleted = event.target.checked;
    render();
  });
}

function syncInputs() {
  document.getElementById("search-input").value = appState.search;
  document.getElementById("completed-toggle").checked = appState.showCompleted;
}

function render() {
  const child = currentChild();
  createTabs();
  createSubjectFilters(child);
  renderHeroStats();
  renderNextReview(child);
  renderTopics(child);
  syncInputs();
}

bindInputs();
render();
