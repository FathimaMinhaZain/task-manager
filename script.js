(() => {
  "use strict";

  const STORAGE_KEY = "daylight-planner-v1";
  const dayMs = 24 * 60 * 60 * 1000;
  const today = new Date();
  const dateKey = (date) => {
    const localDate = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
    return localDate.toISOString().slice(0, 10);
  };
  const todayKey = dateKey(today);
  const offsetDate = (offset) => {
    const date = new Date();
    date.setDate(date.getDate() + offset);
    return dateKey(date);
  };
  const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);

  const starterData = {
    tasks: [
      { id: "starter-1", subject: "BIOLOGY", title: "Review chapter 4 notes", date: offsetDate(0), priority: "high", reminder: "", completed: false },
      { id: "starter-2", subject: "MATHEMATICS", title: "Finish problem set 6", date: offsetDate(1), priority: "normal", reminder: "", completed: false },
      { id: "starter-3", subject: "HISTORY", title: "Read pages 82–96", date: offsetDate(2), priority: "low", reminder: "", completed: false },
      { id: "starter-4", subject: "ENGLISH", title: "Draft literature response", date: offsetDate(4), priority: "normal", reminder: "", completed: false },
      { id: "starter-5", subject: "BIOLOGY", title: "Submit lab worksheet", date: offsetDate(-1), priority: "high", reminder: "", completed: true }
    ],
    notes: [
      { id: "note-1", title: "Biology", body: "Cell membrane: selectively permeable layer that controls what enters and leaves the cell.", updated: todayKey },
      { id: "note-2", title: "Study ideas", body: "Try active recall for the history dates. Make a tiny timeline after class.", updated: todayKey },
      { id: "note-3", title: "Remember", body: "Ask Maya to share the chemistry diagrams before Thursday.", updated: todayKey }
    ]
  };

  function loadData() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return structuredClone(starterData);
      const saved = JSON.parse(raw);
      if (!saved || !Array.isArray(saved.tasks) || !Array.isArray(saved.notes)) throw new Error("Saved planner data has an invalid shape.");
      return saved;
    } catch (error) {
      console.error("Could not read saved planner data; starting with the sample planner.", error);
      return structuredClone(starterData);
    }
  }

  let data = loadData();
  let activeFilter = "all";
  let activeMinutes = 25;
  let secondsRemaining = activeMinutes * 60;
  let timerInterval = null;
  let toastTimeout = null;
  let toastElement;

  function saveData() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      window.DueFirebase?.savePlanner(data).catch((error) => {
        console.error("Could not save planner data to Firestore.", error);
      });
    } catch (error) {
      console.error("Could not save planner data.", error);
      showToast("Couldn’t save your changes in this browser.", true);
    }
  }

  function showToast(message, isError = false) {
    if (!toastElement) return;
    toastElement.textContent = message;
    toastElement.classList.toggle("error", isError);
    toastElement.classList.add("visible");
    window.clearTimeout(toastTimeout);
    toastTimeout = window.setTimeout(() => toastElement.classList.remove("visible"), 2800);
  }

  function formatDate(value, options = { month: "short", day: "numeric" }) {
    const date = new Date(`${value}T12:00:00`);
    return new Intl.DateTimeFormat(undefined, options).format(date);
  }

  function dueLabel(value) {
    if (value === todayKey) return { text: "Today", className: "due-today" };
    if (value < todayKey) return { text: "Overdue", className: "due-today" };
    const daysAway = Math.round((new Date(`${value}T12:00:00`) - new Date(`${todayKey}T12:00:00`)) / dayMs);
    if (daysAway === 1) return { text: "Tomorrow", className: "" };
    return { text: formatDate(value), className: "" };
  }

  function renderWeek() {
    const weekDays = document.querySelector("#week-days");
    if (!weekDays) return;
    const start = new Date();
    const mondayOffset = (start.getDay() + 6) % 7;
    start.setDate(start.getDate() - mondayOffset);
    const labels = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
    weekDays.innerHTML = labels.map((label, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      const key = dateKey(date);
      return `<div class="day${key === todayKey ? " today" : ""}"><span>${label}</span><b>${date.getDate()}</b></div>`;
    }).join("");
  }

  function renderProgress() {
    const percentElement = document.querySelector("#week-percent");
    if (!percentElement) return;
    const weekStart = new Date();
    weekStart.setDate(weekStart.getDate() - ((weekStart.getDay() + 6) % 7));
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekEnd.getDate() + 7);
    const startKey = dateKey(weekStart);
    const endKey = dateKey(weekEnd);
    const weekTasks = data.tasks.filter((task) => task.date >= startKey && task.date < endKey);
    const done = weekTasks.filter((task) => task.completed).length;
    const percent = weekTasks.length ? Math.round((done / weekTasks.length) * 100) : 0;
    percentElement.textContent = `${percent}%`;
    document.querySelector("#week-progress").style.width = `${percent}%`;
    document.querySelector("#week-completed").textContent = `${done} ${done === 1 ? "task" : "tasks"} completed`;
    document.querySelector("#week-total").textContent = `${weekTasks.length} ${weekTasks.length === 1 ? "task" : "tasks"} this week`;
  }

  function taskMarkup(task, completedView = false) {
    const due = dueLabel(task.date);
    return `<article class="task-item${task.completed ? " completed" : ""}" data-task-id="${escapeHTML(task.id)}">
      <button class="task-check" data-action="toggle-task" aria-label="${task.completed ? "Mark incomplete" : "Complete task"}">${task.completed ? "✓" : ""}</button>
      <div class="task-copy"><p class="task-title">${escapeHTML(task.title)}</p><p class="task-subject">${escapeHTML(task.subject || "PERSONAL")}${task.reminder ? ` · ${escapeHTML(task.reminder)}` : ""}</p></div>
      <div class="task-meta">${!completedView ? `<span class="priority ${escapeHTML(task.priority || "normal")}" title="${escapeHTML(task.priority || "normal")} priority"></span>` : ""}<span class="${due.className}">${completedView ? `Done · ${formatDate(task.completedAt || task.date)}` : due.text}</span><button class="task-delete" data-action="delete-task" aria-label="Delete task">×</button></div>
    </article>`;
  }

  function visibleTasks() {
    return data.tasks.filter((task) => !task.completed).filter((task) => {
      if (activeFilter === "today") return task.date === todayKey;
      if (activeFilter === "upcoming") return task.date > todayKey;
      return true;
    }).sort((a, b) => a.date.localeCompare(b.date) || ({ high: 0, normal: 1, low: 2 }[a.priority] ?? 1) - ({ high: 0, normal: 1, low: 2 }[b.priority] ?? 1));
  }

  function renderTasks() {
    const tasks = visibleTasks();
    const taskList = document.querySelector("#home-task-list");
    if (taskList) {
      taskList.innerHTML = tasks.map((task) => taskMarkup(task)).join("");
      document.querySelector("#home-empty").classList.toggle("hidden", tasks.length > 0);
    }

    const completed = data.tasks.filter((task) => task.completed).sort((a, b) => (b.completedAt || b.date).localeCompare(a.completedAt || a.date));
    const completedList = document.querySelector("#completed-list");
    if (completedList) {
      completedList.innerHTML = completed.map((task) => taskMarkup(task, true)).join("");
      document.querySelector("#completed-empty").classList.toggle("hidden", completed.length > 0);
      document.querySelector("#completed-total").textContent = `${completed.length} ${completed.length === 1 ? "task" : "tasks"} done`;
    }
    renderProgress();
  }

  function noteMarkup(note) {
    return `<article class="note-card" data-note-id="${escapeHTML(note.id)}">
      <button class="note-delete" data-action="delete-note" aria-label="Delete note">×</button>
      <a class="note-open" href="notes.html" data-action="edit-note"><h3>${escapeHTML(note.title)}</h3><p>${escapeHTML(note.body)}</p><span class="note-date">${formatDate(note.updated, { month: "long", day: "numeric" })}</span></a>
    </article>`;
  }

  function renderNotes() {
    const notes = [...data.notes].sort((a, b) => b.updated.localeCompare(a.updated));
    const homeNotes = document.querySelector("#home-notes");
    const completedNotes = document.querySelector("#completed-notes");
    const allNotes = document.querySelector("#all-notes");
    if (homeNotes) {
      homeNotes.innerHTML = notes.slice(0, 3).map(noteMarkup).join("");
      homeNotes.classList.toggle("hidden", notes.length === 0);
      document.querySelector("#home-notes-empty")?.classList.toggle("hidden", notes.length > 0);
    }
    if (completedNotes) {
      completedNotes.innerHTML = notes.slice(0, 3).map(noteMarkup).join("");
      completedNotes.classList.toggle("hidden", notes.length === 0);
    }
    if (allNotes) {
      allNotes.innerHTML = notes.map(noteMarkup).join("");
      allNotes.classList.toggle("hidden", notes.length === 0);
      document.querySelector("#notes-empty").classList.toggle("hidden", notes.length > 0);
    }
  }

  function renderAll() {
    renderWeek();
    renderTasks();
    renderNotes();
  }

  function toggleTask(id) {
    const task = data.tasks.find((item) => item.id === id);
    if (!task) return;
    task.completed = !task.completed;
    if (task.completed) task.completedAt = todayKey;
    else delete task.completedAt;
    saveData();
    renderAll();
    showToast(task.completed ? "Task completed." : "Task moved back to your list.");
  }

  function deleteTask(id) {
    data.tasks = data.tasks.filter((task) => task.id !== id);
    saveData();
    renderAll();
    showToast("Task removed.");
  }

  function deleteNote(id) {
    data.notes = data.notes.filter((note) => note.id !== id);
    saveData();
    renderNotes();
    showToast("Note removed.");
  }

  function openNote(note) {
    const form = document.querySelector("#note-form");
    if (!form) {
      window.location.href = "notes.html";
      return;
    }
    form.classList.remove("hidden");
    form.elements.id.value = note?.id || "";
    form.elements.title.value = note?.title || "";
    form.elements.body.value = note?.body || "";
    form.elements.title.focus();
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function formatTimer() {
    const display = document.querySelector("#timer-display");
    if (!display) return;
    const minutes = Math.floor(secondsRemaining / 60);
    const seconds = secondsRemaining % 60;
    display.textContent = `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
  }

  function setTimerMode(minutes) {
    window.clearInterval(timerInterval);
    timerInterval = null;
    activeMinutes = minutes;
    secondsRemaining = minutes * 60;
    document.querySelector("#timer-toggle").textContent = "Start focus";
    document.querySelector("#timer-status").textContent = "READY";
    document.querySelectorAll(".mode-button").forEach((button) => button.classList.toggle("selected", Number(button.dataset.minutes) === minutes));
    formatTimer();
  }

  function toggleTimer() {
    const toggleButton = document.querySelector("#timer-toggle");
    if (timerInterval) {
      window.clearInterval(timerInterval);
      timerInterval = null;
      toggleButton.textContent = "Keep going";
      document.querySelector("#timer-status").textContent = "PAUSED";
      return;
    }
    if (secondsRemaining <= 0) {
      secondsRemaining = activeMinutes * 60;
      formatTimer();
    }
    toggleButton.textContent = "Pause";
    document.querySelector("#timer-status").textContent = "FOCUSING";
    timerInterval = window.setInterval(() => {
      secondsRemaining -= 1;
      formatTimer();
      if (secondsRemaining <= 0) {
        window.clearInterval(timerInterval);
        timerInterval = null;
        secondsRemaining = 0;
        formatTimer();
        toggleButton.textContent = "Start again";
        document.querySelector("#timer-status").textContent = "COMPLETE";
        showToast("Focus session complete. Take a little break.");
      }
    }, 1000);
  }

  async function setup() {
    toastElement = document.querySelector("#toast");

    if (window.DueFirebase?.configured) {
      await window.DueFirebase.ready;
      const firebaseUser = await window.DueFirebase.getCurrentUser();
      if (firebaseUser) {
        localStorage.setItem("due-session", JSON.stringify({
          name: firebaseUser.displayName || firebaseUser.email || "Student",
          email: firebaseUser.email || ""
        }));
        const remoteData = await window.DueFirebase.loadPlanner();
        if (remoteData?.tasks && remoteData?.notes) {
          data = remoteData;
        } else {
          data = { tasks: [], notes: [] };
        }
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      }
    }

    const todayLabel = document.querySelector("#today-label");
    if (todayLabel) todayLabel.textContent = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(today);
    const taskDate = document.querySelector("#task-date");
    if (taskDate) taskDate.value = todayKey;

    document.querySelectorAll(".filter-chip").forEach((button) => button.addEventListener("click", () => {
      activeFilter = button.dataset.filter;
      document.querySelectorAll(".filter-chip").forEach((chip) => chip.classList.toggle("selected", chip === button));
      renderTasks();
    }));

    document.querySelector("#task-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const formData = new FormData(form);
      const title = String(formData.get("title")).trim();
      if (!title) {
        document.querySelector("#task-title").focus();
        return;
      }
      data.tasks.push({
        id: crypto.randomUUID(),
        subject: String(formData.get("subject")).trim(),
        title,
        date: String(formData.get("date")),
        priority: String(formData.get("priority")),
        reminder: String(formData.get("reminder")).trim(),
        completed: false
      });
      saveData();
      form.reset();
      window.location.href = "dashboard.html";
    });

    document.addEventListener("click", (event) => {
      const actionButton = event.target.closest("[data-action]");
      if (actionButton) {
        const taskItem = actionButton.closest("[data-task-id]");
        const noteCard = actionButton.closest("[data-note-id]");
        if (actionButton.dataset.action === "edit-note" && noteCard) {
          event.preventDefault();
          const note = data.notes.find((item) => item.id === noteCard.dataset.noteId);
          if (note) openNote(note);
          return;
        }
        if (actionButton.dataset.action === "toggle-task" && taskItem) toggleTask(taskItem.dataset.taskId);
        if (actionButton.dataset.action === "delete-task" && taskItem) deleteTask(taskItem.dataset.taskId);
        if (actionButton.dataset.action === "delete-note" && noteCard) deleteNote(noteCard.dataset.noteId);
        return;
      }
      const noteCard = event.target.closest(".note-card");
      if (noteCard) {
        const note = data.notes.find((item) => item.id === noteCard.dataset.noteId);
        if (note && document.querySelector("#note-form")) openNote(note);
      }
    });

    document.querySelector("#new-note-button")?.addEventListener("click", () => openNote());
    document.querySelector("#cancel-note")?.addEventListener("click", () => {
      document.querySelector("#note-form").reset();
      document.querySelector("#note-form").classList.add("hidden");
    });
    document.querySelector("#note-form")?.addEventListener("submit", (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const id = form.elements.id.value;
      const existing = data.notes.find((note) => note.id === id);
      const note = {
        id: existing?.id || crypto.randomUUID(),
        title: form.elements.title.value.trim(),
        body: form.elements.body.value.trim(),
        updated: todayKey
      };
      if (existing) Object.assign(existing, note);
      else data.notes.unshift(note);
      saveData();
      form.reset();
      form.classList.add("hidden");
      renderNotes();
      showToast(existing ? "Note updated." : "Note saved.");
    });

    const loginForm = document.querySelector("#login-form");
    if (loginForm) {
      loginForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const email = form.elements.email.value.trim();
        const password = form.elements.password.value;
        const loginError = document.querySelector("#login-error");

        if (window.DueFirebase?.configured) {
          try {
            const user = await window.DueFirebase.signIn({ email, password });
            localStorage.setItem("due-session", JSON.stringify({ name: user.displayName || "Student", email: user.email || email }));
            window.location.href = "dashboard.html";
          } catch (error) {
            loginError.textContent = error.code === "auth/invalid-credential"
              ? "That email and password don’t match."
              : "Couldn’t log in. Check your connection and try again.";
          }
          return;
        }

        const savedUser = JSON.parse(localStorage.getItem("due-account") || "null");
        if (!savedUser) {
          loginError.textContent = "No account found here. Create one first.";
          return;
        }
        if (savedUser.email !== email || savedUser.password !== password) {
          loginError.textContent = "That email and password don’t match.";
          return;
        }
        localStorage.setItem("due-session", JSON.stringify({ name: savedUser.name, email: savedUser.email }));
        window.location.href = "dashboard.html";
      });
    }

    const signupForm = document.querySelector("#signup-form");
    if (signupForm) {
      signupForm.addEventListener("submit", async (event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const name = form.elements.name.value.trim();
        const email = form.elements.email.value.trim().toLowerCase();
        const password = form.elements.password.value;
        const confirm = form.elements.confirm.value;
        const signupError = document.querySelector("#signup-error");
        if (password !== confirm) {
          signupError.textContent = "Your passwords don’t match.";
          return;
        }
        if (!name) {
          signupError.textContent = "Please enter your name.";
          return;
        }
        if (window.DueFirebase?.configured) {
          try {
            const user = await window.DueFirebase.signUp({ name, email, password });
            localStorage.setItem("due-session", JSON.stringify({ name: user.displayName || name, email: user.email || email }));
            window.location.href = "dashboard.html";
          } catch (error) {
            signupError.textContent = error.code === "auth/email-already-in-use"
              ? "That email already has an account."
              : "Couldn’t create your account. Check your connection and try again.";
          }
          return;
        }

        const user = { name, email, password };
        localStorage.setItem("due-account", JSON.stringify(user));
        localStorage.setItem("due-session", JSON.stringify({ name, email }));
        window.location.href = "dashboard.html";
      });
    }

    const session = JSON.parse(localStorage.getItem("due-session") || "null");
    if (session) {
      document.querySelectorAll(".profile-mini strong").forEach((element) => element.textContent = session.name);
      const welcomeTitle = document.querySelector("#welcome-title");
      if (welcomeTitle) {
        const firstName = session.name.trim().split(/\s+/)[0] || session.name;
        welcomeTitle.innerHTML = `Good day, ${escapeHTML(firstName)}<span class="heading-period">.</span>`;
      }
      const accountName = document.querySelector(".account-card h2");
      if (accountName) accountName.textContent = session.name;
      const avatarText = session.name.trim().charAt(0).toUpperCase() || "J";
      document.querySelectorAll(".avatar").forEach((element) => element.textContent = avatarText);
    }

    document.querySelector("#sign-out")?.addEventListener("click", async () => {
      if (window.DueFirebase?.configured) await window.DueFirebase.signOut();
      localStorage.removeItem("due-session");
      window.location.href = "login.html";
    });

    document.querySelectorAll(".mode-button").forEach((button) => button.addEventListener("click", () => setTimerMode(Number(button.dataset.minutes))));
    document.querySelector("#timer-toggle")?.addEventListener("click", toggleTimer);
    document.querySelector("#timer-reset")?.addEventListener("click", () => setTimerMode(activeMinutes));
    document.querySelector("#timer-settings")?.addEventListener("click", () => showToast("Choose a session length above to switch modes."));
    document.querySelector("#timer-fullscreen")?.addEventListener("click", () => {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch((error) => {
          console.error("Could not enter fullscreen.", error);
          showToast("Fullscreen isn’t available in this browser.", true);
        });
      } else if (document.exitFullscreen) {
        document.exitFullscreen();
      }
    });
    document.querySelector(".notification-button")?.addEventListener("click", () => {
      const due = data.tasks.filter((task) => !task.completed && task.date <= todayKey).length;
      showToast(due ? `You have ${due} task${due === 1 ? "" : "s"} to focus on today.` : "You’re all clear for today!");
    });
    const editAccountForm = document.querySelector("#edit-account-form");
    if (editAccountForm) {
      const session = JSON.parse(localStorage.getItem("due-session") || "null");
      editAccountForm.elements.name.value = session?.name || "Jane Doe";
      editAccountForm.elements.email.value = session?.email || "";
      editAccountForm.addEventListener("submit", (event) => {
        event.preventDefault();
        const name = editAccountForm.elements.name.value.trim();
        const email = editAccountForm.elements.email.value.trim().toLowerCase();
        if (!name) return;
        const updatedSession = { name, email };
        localStorage.setItem("due-session", JSON.stringify(updatedSession));
        const account = JSON.parse(localStorage.getItem("due-account") || "null");
        if (account) localStorage.setItem("due-account", JSON.stringify({ ...account, name, email }));
        showToast("Account details updated.");
        window.setTimeout(() => window.location.href = "account.html", 450);
      });
    }

    const notificationKeys = ["task-notifications", "daily-notifications", "focus-notifications"];
    notificationKeys.forEach((id) => {
      const toggle = document.querySelector(`#${id}`);
      if (!toggle) return;
      const saved = localStorage.getItem(`due-${id}`);
      toggle.checked = saved === null ? id === "task-notifications" : saved === "true";
      toggle.addEventListener("change", () => {
        localStorage.setItem(`due-${id}`, String(toggle.checked));
        showToast(`${toggle.checked ? "Enabled" : "Disabled"} notification setting.`);
      });
    });

    document.querySelector("#clear-data")?.addEventListener("click", async () => {
      if (!window.confirm("Clear all saved tasks and notes from this account?")) return;
      data = { tasks: [], notes: [] };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      if (window.DueFirebase?.configured) {
        await window.DueFirebase.clearPlanner();
      }
      saveData();
      renderAll();
      window.location.href = "dashboard.html";
    });

    renderAll();
    formatTimer();
  }

  setup();
})();