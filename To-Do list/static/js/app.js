(function () {
  "use strict";

  const cardGrid = document.getElementById("cardGrid");
  const emptyState = document.getElementById("emptyState");
  const ledgerCount = document.getElementById("ledgerCount");
  const searchInput = document.getElementById("searchInput");
  const sortSelect = document.getElementById("sortSelect");
  const tabs = Array.from(document.querySelectorAll(".tab"));

  const overlay = document.getElementById("overlay");
  const overlayBackdrop = document.getElementById("overlayBackdrop");
  const detailCard = document.getElementById("detailCard");
  const closeDetailBtn = document.getElementById("closeDetailBtn");

  const detailView = document.getElementById("detailView");
  const detailForm = document.getElementById("detailForm");

  const detailStamp = document.getElementById("detailStamp");
  const detailTitle = document.getElementById("detailTitle");
  const detailStatus = document.getElementById("detailStatus");
  const detailDue = document.getElementById("detailDue");
  const detailCreated = document.getElementById("detailCreated");
  const detailDesc = document.getElementById("detailDesc");

  const markDoneBtn = document.getElementById("markDoneBtn");
  const editBtn = document.getElementById("editBtn");
  const deleteBtn = document.getElementById("deleteBtn");

  const formTitle = document.getElementById("formTitle");
  const formPriority = document.getElementById("formPriority");
  const formStatus = document.getElementById("formStatus");
  const formDue = document.getElementById("formDue");
  const formDesc = document.getElementById("formDesc");
  const formError = document.getElementById("formError");
  const cancelFormBtn = document.getElementById("cancelFormBtn");

  const newTaskBtn = document.getElementById("newTaskBtn");

  // Guard against missing DOM nodes: if a lookup fails, null .addEventListener
  // would throw and break ALL button wiring.
  function mustExist(el, name) {
    if (!el) {
      console.error(`[FieldLog] Missing element: ${name}`);
      return false;
    }
    return true;
  }

  // Required for basic interactivity.
  const canBoot =
    mustExist(cardGrid, "#cardGrid") &&
    mustExist(emptyState, "#emptyState") &&
    mustExist(ledgerCount, "#ledgerCount") &&
    mustExist(searchInput, "#searchInput") &&
    mustExist(sortSelect, "#sortSelect") &&
    mustExist(overlay, "#overlay") &&
    mustExist(overlayBackdrop, "#overlayBackdrop") &&
    mustExist(detailCard, "#detailCard") &&
    mustExist(closeDetailBtn, "#closeDetailBtn") &&
    mustExist(detailView, "#detailView") &&
    mustExist(detailForm, "#detailForm") &&
    mustExist(detailStamp, "#detailStamp") &&
    mustExist(detailTitle, "#detailTitle") &&
    mustExist(detailStatus, "#detailStatus") &&
    mustExist(detailDue, "#detailDue") &&
    mustExist(detailCreated, "#detailCreated") &&
    mustExist(detailDesc, "#detailDesc") &&
    mustExist(markDoneBtn, "#markDoneBtn") &&
    mustExist(editBtn, "#editBtn") &&
    mustExist(deleteBtn, "#deleteBtn") &&
    mustExist(formTitle, "#formTitle") &&
    mustExist(formPriority, "#formPriority") &&
    mustExist(formStatus, "#formStatus") &&
    mustExist(formDue, "#formDue") &&
    mustExist(formDesc, "#formDesc") &&
    mustExist(formError, "#formError") &&
    mustExist(cancelFormBtn, "#cancelFormBtn") &&
    mustExist(newTaskBtn, "#newTaskBtn");

  if (!canBoot) {
    // Stop execution early so we don't throw on other missing nodes.
    return;
  }


  const ROTATIONS = ["rot-a", "rot-b", "rot-c", "rot-d"];

  let state = {
    filter: "all",
    sort: "priority_due",
    query: "",
    today: document.getElementById("todayStamp")?.textContent.trim() || "",
    activeId: null,
    mode: "view", // "view" | "create" | "edit"
  };

  // ---------------------------------------------------------
  // Data fetching
  // ---------------------------------------------------------
  async function fetchTasks() {
    const params = new URLSearchParams({
      filter: state.filter,
      sort: state.sort,
      q: state.query,
    });
    const res = await fetch(`/api/tasks?${params.toString()}`);
    const data = await res.json();
    state.today = data.today;
    renderCards(data.tasks);
    ledgerCount.textContent = `${data.tasks.length} of ${data.total} entries`;
  }

  async function fetchTask(id) {
    const res = await fetch(`/api/tasks/${id}`);
    if (!res.ok) return null;
    return res.json();
  }

  // ---------------------------------------------------------
  // Rendering
  // ---------------------------------------------------------
  function renderCards(tasks) {
    cardGrid.innerHTML = "";
    emptyState.hidden = tasks.length > 0;

    tasks.forEach((task) => {
      const card = document.createElement("article");
      card.className = `task-card ${ROTATIONS[task.id % ROTATIONS.length]}`;
      card.tabIndex = 0;
      card.setAttribute("role", "button");
      card.setAttribute("aria-label", `Open entry: ${task.title}`);

      const overdue =
        task.due && task.status !== "done" && task.due < state.today;

      card.innerHTML = `
        <span class="pin-head"></span>
        <div class="card-id">ENTRY №${String(task.id).padStart(3, "0")}</div>
        <div class="card-title">${escapeHtml(task.title)}</div>
        <div class="card-meta">
          <span class="status-chip status-${task.status}">${statusLabel(task.status)}</span>
          ${task.due ? `<span class="due-tag ${overdue ? "overdue" : ""}">${overdue ? "overdue · " : "due "}${task.due}</span>` : `<span class="due-tag">no due date</span>`}
        </div>
        <div style="margin-top:10px;">
          <span class="stamp stamp-${task.priority}">${task.priority}</span>
        </div>
      `;

      card.addEventListener("click", () => openDetail(task.id));
      card.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          openDetail(task.id);
        }
      });

      cardGrid.appendChild(card);
    });
  }

  function statusLabel(status) {
    return { todo: "To Do", "in-progress": "In Progress", done: "Closed" }[status] || status;
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str ?? "";
    return div.innerHTML;
  }

  // ---------------------------------------------------------
  // Overlay / detail
  // ---------------------------------------------------------
  async function openDetail(id) {
    const task = await fetchTask(id);
    if (!task) return;
    state.activeId = id;
    state.mode = "view";
    fillDetailView(task);
    showOverlay();
  }

  function fillDetailView(task) {
    detailStamp.textContent = task.priority;
    detailStamp.className = `stamp stamp-${task.priority}`;
    detailTitle.textContent = task.title;
    detailStatus.textContent = statusLabel(task.status);
    detailDue.textContent = task.due || "—";
    detailCreated.textContent = task.created || "—";
    detailDesc.textContent = task.description || "No description on file.";
    markDoneBtn.hidden = task.status === "done";
    detailView.hidden = false;
    detailForm.hidden = true;
  }

  function openCreateForm() {
    state.activeId = null;
    state.mode = "create";
    formTitle.value = "";
    formPriority.value = "medium";
    formStatus.value = "todo";
    formDue.value = "";
    formDesc.value = "";
    formError.hidden = true;
    detailView.hidden = true;
    detailForm.hidden = false;
    showOverlay();
    setTimeout(() => formTitle.focus(), 50);
  }

  async function openEditForm() {
    const task = await fetchTask(state.activeId);
    if (!task) return;
    state.mode = "edit";
    formTitle.value = task.title;
    formPriority.value = task.priority;
    formStatus.value = task.status;
    formDue.value = task.due || "";
    formDesc.value = task.description || "";
    formError.hidden = true;
    detailView.hidden = true;
    detailForm.hidden = false;
    setTimeout(() => formTitle.focus(), 50);
  }

  function showOverlay() {
    overlay.hidden = false;
  }

  function hideOverlay() {
    overlay.hidden = true;
    state.activeId = null;
    state.mode = "view";
    formError.hidden = true;
  }

  // ---------------------------------------------------------
  // CRUD actions
  // ---------------------------------------------------------
  async function submitForm(e) {
    e.preventDefault();
    formError.hidden = true;

    const payload = {
      title: formTitle.value.trim(),
      priority: formPriority.value,
      status: formStatus.value,
      due: formDue.value.trim(),
      description: formDesc.value.trim(),
    };

    const url = state.mode === "edit" ? `/api/tasks/${state.activeId}` : "/api/tasks";
    const method = state.mode === "edit" ? "PUT" : "POST";

    const res = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      formError.textContent = err.error || "Could not save this entry.";
      formError.hidden = false;
      return;
    }

    hideOverlay();
    fetchTasks();
  }

  async function markDone() {
    if (!state.activeId) return;
    await fetch(`/api/tasks/${state.activeId}/done`, { method: "POST" });
    hideOverlay();
    fetchTasks();
  }

  async function deleteTask() {
    if (!state.activeId) return;
    if (!confirm("Remove this entry from the log? This cannot be undone.")) return;
    await fetch(`/api/tasks/${state.activeId}`, { method: "DELETE" });
    hideOverlay();
    fetchTasks();
  }

  // ---------------------------------------------------------
  // Event wiring
  // ---------------------------------------------------------
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.remove("active"));
      tab.classList.add("active");
      state.filter = tab.dataset.filter;
      fetchTasks();
    });
  });

  sortSelect.addEventListener("change", () => {
    state.sort = sortSelect.value;
    fetchTasks();
  });

  let searchTimer;
  searchInput.addEventListener("input", () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.query = searchInput.value.trim();
      fetchTasks();
    }, 220);
  });

  newTaskBtn.addEventListener("click", openCreateForm);

  closeDetailBtn.addEventListener("click", (e) => {
    e.preventDefault();
    hideOverlay();
  });

  overlayBackdrop.addEventListener("click", (e) => {
    e.preventDefault();
    hideOverlay();
  });

  cancelFormBtn.addEventListener("click", (e) => {
    e.preventDefault();
    const wasEditing = state.mode === "edit" && state.activeId;
    const editId = state.activeId;
    if (wasEditing) {
      state.mode = "view";
      openDetail(editId);
    } else {
      hideOverlay();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !overlay.hidden) hideOverlay();
  });

  markDoneBtn.addEventListener("click", markDone);
  editBtn.addEventListener("click", openEditForm);
  deleteBtn.addEventListener("click", deleteTask);
  detailForm.addEventListener("submit", submitForm);

  // ---------------------------------------------------------
  // Init
  // ---------------------------------------------------------
  fetchTasks();
})();