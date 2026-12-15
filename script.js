document.addEventListener("DOMContentLoaded", () => {
    const taskForm = document.getElementById("taskForm");
    const taskInput = document.getElementById("taskInput");
    const taskTime = document.getElementById("taskTime");
    const taskPriority = document.getElementById("taskPriority");
    const taskCategory = document.getElementById("taskCategory");
    const plannerDate = document.getElementById("plannerDate");
    const taskFilter = document.getElementById("taskFilter");
    const taskList = document.getElementById("taskList");

    const totalCount = document.getElementById("totalCount");
    const completedCount = document.getElementById("completedCount");
    const remainingCount = document.getElementById("remainingCount");
    const progressPercent = document.getElementById("progressPercent");
    const progressBar = document.getElementById("progressBar");
    const statusMessage = document.getElementById("statusMessage");

    const STORAGE_KEY = "smartDailyPlannerTasks";

    let tasks = [];

    try {
        const savedTasks = localStorage.getItem(STORAGE_KEY);
        tasks = savedTasks ? JSON.parse(savedTasks) : [];

        if (!Array.isArray(tasks)) {
            tasks = [];
        }
    } catch (error) {
        tasks = [];
    }

    const today = new Date();
    const localToday = [
        today.getFullYear(),
        String(today.getMonth() + 1).padStart(2, "0"),
        String(today.getDate()).padStart(2, "0")
    ].join("-");

    plannerDate.value = localToday;

    function saveTasks() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
        } catch (error) {
            statusMessage.textContent =
                "Unable to save tasks in this browser.";
        }
    }

    function escapeHTML(value) {
        return String(value).replace(/[&<>"']/g, character => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        })[character]);
    }

    function renderTasks() {
        const selectedDate = plannerDate.value;
        const selectedFilter = taskFilter.value;

        let visibleTasks = tasks.filter(task => {
            return task.date === selectedDate;
        });

        if (selectedFilter === "Pending") {
            visibleTasks = visibleTasks.filter(task => !task.completed);
        } else if (selectedFilter === "Completed") {
            visibleTasks = visibleTasks.filter(task => task.completed);
        }

        visibleTasks.sort((a, b) => a.time.localeCompare(b.time));

        if (visibleTasks.length === 0) {
            taskList.innerHTML =
                '<p class="empty-message">No tasks to display for this date.</p>';
        } else {
            taskList.innerHTML = visibleTasks.map(task => `
                <article class="task-item ${task.completed ? "completed" : ""}">
                    <input
                        type="checkbox"
                        class="complete-task"
                        data-id="${escapeHTML(task.id)}"
                        aria-label="Mark task complete"
                        ${task.completed ? "checked" : ""}
                    >

                    <div class="task-details">
                        <div class="task-title">${escapeHTML(task.title)}</div>
                        <div class="task-meta">
                            ${escapeHTML(task.time)}
                            · <span class="priority-${escapeHTML(task.priority.toLowerCase())}">
                                ${escapeHTML(task.priority)} priority
                            </span>
                            · ${escapeHTML(task.category)}
                        </div>
                    </div>

                    <button
                        type="button"
                        class="delete-task-button"
                        data-id="${escapeHTML(task.id)}"
                    >Delete</button>
                </article>
            `).join("");
        }

        const dateTasks = tasks.filter(task => task.date === selectedDate);
        const completed = dateTasks.filter(task => task.completed).length;
        const total = dateTasks.length;
        const remaining = total - completed;
        const percentage = total === 0
            ? 0
            : Math.round((completed / total) * 100);

        totalCount.textContent = total;
        completedCount.textContent = completed;
        remainingCount.textContent = remaining;
        progressPercent.textContent = percentage + "%";
        progressBar.style.width = percentage + "%";
        progressBar.setAttribute("aria-valuenow", percentage);
    }

    taskForm.addEventListener("submit", event => {
        event.preventDefault();

        const title = taskInput.value.trim();

        if (!title || !plannerDate.value || !taskTime.value) {
            statusMessage.textContent =
                "Please enter a task, date, and time.";
            return;
        }

        const newTask = {
            id: Date.now().toString() + Math.random().toString(16).slice(2),
            title,
            date: plannerDate.value,
            time: taskTime.value,
            priority: taskPriority.value,
            category: taskCategory.value,
            completed: false
        };

        tasks.push(newTask);
        saveTasks();

        taskInput.value = "";
        statusMessage.textContent = "Task added successfully!";

        renderTasks();
    });

    taskFilter.addEventListener("change", renderTasks);
    plannerDate.addEventListener("change", renderTasks);

    taskList.addEventListener("change", event => {
        if (!event.target.matches(".complete-task")) {
            return;
        }

        const taskId = event.target.dataset.id;
        const task = tasks.find(item => item.id === taskId);

        if (task) {
            task.completed = event.target.checked;
            saveTasks();
            renderTasks();
        }
    });

    taskList.addEventListener("click", event => {
        const deleteButton = event.target.closest(".delete-task-button");

        if (!deleteButton) {
            return;
        }

        const taskId = deleteButton.dataset.id;

        tasks = tasks.filter(task => task.id !== taskId);

        saveTasks();
        statusMessage.textContent = "Task deleted.";
        renderTasks();
    });

    renderTasks();

    // The account and partner features are handled in partner.js.
    const logoutButton = document.getElementById("logoutButton");

    logoutButton.addEventListener("click", async () => {
        logoutButton.disabled = true;

        try {
            const response = await import("./partner.js");
            const { error } = await response.supabase.auth.signOut();

            if (error) {
                throw error;
            }
        } catch (error) {
            statusMessage.textContent =
                "Could not sign out: " + error.message;
        } finally {
            logoutButton.disabled = false;
        }
    });
});