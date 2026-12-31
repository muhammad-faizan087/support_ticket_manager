const TICKETS_API_BASE_URL = (
  window.TICKETDESK_CONFIG?.API_BASE_URL || ""
).replace(/\/+$/, "");
const TICKETS_API_BASE = `${TICKETS_API_BASE_URL}/api/tickets`;

let tickets = [];
let editingTicketId = null;
let currentPriority = "All";
let currentSort = null;
let isSubmitting = false;

const total_element = document.getElementById("total-count");
const open_element = document.getElementById("open-count");
const in_progress_element = document.getElementById("in-progress-count");
const resolved_element = document.getElementById("resolved-count");

const form_heading = document.querySelector("#form-heading");
const ticket_form = document.querySelector("#ticket-form");
const ticket_title = document.querySelector("#ticket-title");
const ticket_description = document.querySelector("#ticket-description");
const ticket_category = document.querySelector("#ticket-category");
const ticket_priority = document.querySelector("#ticket-priority");
const submit_btn = document.querySelector("#submit-btn");
const cancel_edit_btn = document.querySelector("#cancel-edit-btn");

const tickets_list = document.querySelector("#tickets-list-body");
const tickets_heading = document.getElementById("tickets-list-heading");
const filter_section = document.getElementById("filter-tickets");
const sort_section = document.getElementById("sort-tickets");
const feedback_el = document.getElementById("ticket-feedback");

const resolveMinsInput = document.querySelector("#resolve-mins-input");
const recentMinsInput = document.querySelector("#recent-mins-input");
const timeEl = document.querySelector("#time-to-resolve");
const recentTicketsEl = document.querySelector("#recent-tickets");

let feedbackTimer = null;

const showFeedback = (message, type = "error") => {
  if (!feedback_el) {
    if (type === "error") alert(message);
    return;
  }

  feedback_el.textContent = message;
  feedback_el.className = "mx-5 mt-3 rounded-lg px-3.5 py-2 text-sm border";

  if (type === "success") {
    feedback_el.classList.add(
      "bg-emerald-50",
      "border-emerald-200",
      "text-emerald-700",
    );
  } else {
    feedback_el.classList.add("bg-rose-50", "border-rose-200", "text-rose-700");
  }

  clearTimeout(feedbackTimer);
  feedbackTimer = setTimeout(
    () => {
      feedback_el.classList.add("hidden");
    },
    type === "success" ? 3000 : 6000,
  );
};

const ticketsApiRequest = async (endpoint = "", options = {}) => {
  const response = await fetch(`${TICKETS_API_BASE}${endpoint}`, {
    ...options,
    credentials: "include",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });

  if (response.status === 401) {
    window.location.replace("./login.html");
    throw new Error("Session expired. Redirecting to login.");
  }

  let data = {};
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    const fieldMessage = data.errors ? Object.values(data.errors)[0] : "";
    throw new Error(fieldMessage || data.message || "Request failed.");
  }

  return data;
};

const updateDashboardStats = () => {
  const total = tickets.length;
  const open = tickets.filter((ticket) => ticket.status === "Open").length;
  const in_progress = tickets.filter(
    (ticket) => ticket.status === "In Progress",
  ).length;
  const resolved = tickets.filter(
    (ticket) => ticket.status === "Resolved",
  ).length;

  total_element.textContent = total;
  open_element.textContent = open;
  in_progress_element.textContent = in_progress;
  resolved_element.textContent = resolved;
};

const updateTimeMetrics = () => {
  const minsPerTicket = Math.max(0, Number(resolveMinsInput.value) || 0);
  const totalResolveTime = minsPerTicket * tickets.length;
  timeEl.textContent = `${totalResolveTime} mins`;

  const windowMins = Math.max(1, Number(recentMinsInput.value) || 1);
  const cutoffTime = Date.now() - windowMins * 60 * 1000;

  const recentCount = tickets.filter((ticket) => {
    const ticketTime = new Date(ticket.date || ticket.createdAt).getTime();
    return ticketTime >= cutoffTime;
  }).length;

  recentTicketsEl.textContent = `${recentCount} ${
    recentCount === 1 ? "ticket" : "tickets"
  }`;
};

const renderTickets = () => {
  tickets_list.innerHTML = "";

  const filteredTickets =
    currentPriority === "All"
      ? tickets
      : tickets.filter((ticket) => ticket.priority === currentPriority);

  if (tickets_heading) {
    tickets_heading.textContent =
      currentPriority === "All"
        ? `All Tickets (${filteredTickets.length})`
        : `${currentPriority} Priority Tickets (${filteredTickets.length})`;
  }

  const priorityOrders = {
    Low: { Low: 1, Medium: 2, High: 3 },
    Medium: { Medium: 1, High: 2, Low: 3 },
    High: { High: 1, Medium: 2, Low: 3 },
  };

  const displayTickets = currentSort
    ? [...filteredTickets].sort(
        (a, b) =>
          priorityOrders[currentSort][a.priority] -
          priorityOrders[currentSort][b.priority],
      )
    : filteredTickets;

  if (displayTickets.length === 0) {
    const emptyRow = document.createElement("tr");
    const emptyCell = document.createElement("td");
    emptyCell.colSpan = 8;
    emptyCell.className = "px-4 py-10 text-center text-sm text-slate-500";
    emptyCell.textContent =
      tickets.length === 0
        ? "No tickets yet. Create your first ticket using the form on the left."
        : `No ${currentPriority.toLowerCase()} priority tickets found.`;
    emptyRow.append(emptyCell);
    tickets_list.append(emptyRow);
    return;
  }

  displayTickets.forEach((ticket) => {
    const row = document.createElement("tr");
    row.className = "hover:bg-slate-50 transition";

    const id_el = document.createElement("td");
    const title_el = document.createElement("td");
    const description_el = document.createElement("td");
    const category_el = document.createElement("td");
    const priority_el = document.createElement("td");
    const status_el = document.createElement("td");
    const date_el = document.createElement("td");
    const actions_el = document.createElement("td");

    const displayId = ticket.shortId || String(ticket.id).slice(-8);
    id_el.textContent = displayId;
    id_el.title = ticket.id;

    title_el.textContent = ticket.title;
    description_el.textContent = ticket.description;
    category_el.textContent = ticket.category.replaceAll("_", " ");
    priority_el.textContent = ticket.priority;
    date_el.textContent = new Date(
      ticket.date || ticket.createdAt,
    ).toLocaleDateString();

    const status_select = document.createElement("select");
    status_select.className =
      "px-2 py-1 text-xs border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 disabled:opacity-60 whitespace-nowrap";
    ["Open", "In Progress", "Resolved"].forEach((status) => {
      const option = document.createElement("option");
      option.value = status;
      option.textContent = status;
      if (ticket.status === status) {
        option.selected = true;
      }
      status_select.append(option);
    });

    status_select.addEventListener("change", async (event) => {
      const previousStatus = ticket.status;
      const nextStatus = event.target.value;
      status_select.disabled = true;

      try {
        const result = await ticketsApiRequest(`/${ticket.id}`, {
          method: "PATCH",
          body: JSON.stringify({ status: nextStatus }),
        });

        const index = tickets.findIndex((t) => t.id === ticket.id);
        if (index !== -1) {
          tickets[index] = result.ticket;
        }
        updateDashboardStats();
      } catch (error) {
        status_select.value = previousStatus;
        showFeedback(error.message || "Failed to update ticket status.");
      } finally {
        status_select.disabled = false;
      }
    });
    status_el.append(status_select);

    const edit_bt = document.createElement("button");
    edit_bt.type = "button";
    edit_bt.textContent = "Edit";
    edit_bt.className =
      "px-2.5 py-1 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition cursor-pointer whitespace-nowrap shrink-0";
    edit_bt.addEventListener("click", () => startEditing(ticket.id));

    const dlt_bt = document.createElement("button");
    dlt_bt.type = "button";
    dlt_bt.textContent = "Delete";
    dlt_bt.className =
      "px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md transition cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0";
    dlt_bt.addEventListener("click", () => deleteTicket(ticket.id, dlt_bt));

    const actions_wrap = document.createElement("div");
    actions_wrap.className = "flex items-center gap-2 whitespace-nowrap";
    actions_wrap.append(edit_bt, dlt_bt);
    actions_el.append(actions_wrap);

    const cells = [
      id_el,
      title_el,
      description_el,
      category_el,
      priority_el,
      status_el,
      date_el,
      actions_el,
    ];

    cells.forEach((cell) => {
      cell.className = "px-3 py-3 align-top text-slate-700";
    });

    id_el.classList.add("whitespace-nowrap");
    title_el.classList.add("min-w-[140px]", "break-words");
    description_el.classList.add(
      "min-w-[220px]",
      "max-w-[360px]",
      "break-words",
      "whitespace-normal",
    );
    category_el.classList.add("whitespace-nowrap");
    priority_el.classList.add("whitespace-nowrap");
    status_el.classList.add("whitespace-nowrap");
    date_el.classList.add("whitespace-nowrap");
    actions_el.classList.add("whitespace-nowrap");

    row.append(...cells);
    tickets_list.append(row);
  });
};

const resetFormState = () => {
  editingTicketId = null;
  form_heading.textContent = "Create a ticket";
  submit_btn.textContent = "Create";
  cancel_edit_btn.style.display = "none";
  ticket_form.reset();
};

const startEditing = (ticketId) => {
  const ticket = tickets.find((t) => t.id === ticketId);
  if (!ticket) return;

  ticket_title.value = ticket.title;
  ticket_description.value = ticket.description;
  ticket_category.value = ticket.category;
  ticket_priority.value = ticket.priority;

  const displayId = ticket.shortId || String(ticket.id).slice(-8);
  editingTicketId = ticket.id;
  form_heading.textContent = `Edit Ticket (${displayId})`;
  submit_btn.textContent = "Save Changes";
  cancel_edit_btn.style.display = "inline-block";
  ticket_form.scrollIntoView({ behavior: "smooth" });
};

const deleteTicket = async (ticketId, buttonEl) => {
  const confirmed = confirm("Are you sure you want to delete this ticket?");
  if (!confirmed) return;

  if (buttonEl) buttonEl.disabled = true;

  try {
    await ticketsApiRequest(`/${ticketId}`, { method: "DELETE" });

    tickets = tickets.filter((ticket) => ticket.id !== ticketId);

    if (editingTicketId === ticketId) {
      resetFormState();
    }

    renderTickets();
    updateDashboardStats();
  } catch (error) {
    showFeedback(error.message || "Failed to delete ticket.");
    if (buttonEl) buttonEl.disabled = false;
  }
};

const loadTicketsFromServer = async () => {
  try {
    const result = await ticketsApiRequest("", { method: "GET" });
    tickets = Array.isArray(result.tickets) ? result.tickets : [];
    renderTickets();
    updateDashboardStats();
    updateTimeMetrics();
  } catch (error) {
    showFeedback(error.message || "Failed to load tickets from the server.");
  }
};

cancel_edit_btn.addEventListener("click", resetFormState);

ticket_form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (isSubmitting) return;

  const title = ticket_title.value.trim();
  const description = ticket_description.value.trim();
  const category = ticket_category.value;
  const priority = ticket_priority.value;

  if (!title || !description || !category || !priority) {
    alert("Please provide all fields data.");
    return;
  }

  const isEditing = Boolean(editingTicketId);
  isSubmitting = true;
  submit_btn.disabled = true;
  submit_btn.textContent = isEditing ? "Saving..." : "Creating...";

  try {
    if (isEditing) {
      const result = await ticketsApiRequest(`/${editingTicketId}`, {
        method: "PATCH",
        body: JSON.stringify({ title, description, category, priority }),
      });

      const index = tickets.findIndex((t) => t.id === editingTicketId);
      if (index !== -1) {
        tickets[index] = result.ticket;
      }
    } else {
      const result = await ticketsApiRequest("", {
        method: "POST",
        body: JSON.stringify({ title, description, category, priority }),
      });

      tickets.unshift(result.ticket);
    }

    resetFormState();
    renderTickets();
    updateDashboardStats();
    updateTimeMetrics();
  } catch (error) {
    showFeedback(error.message || "Failed to save ticket.");
  } finally {
    isSubmitting = false;
    submit_btn.disabled = false;
    submit_btn.textContent = editingTicketId ? "Save Changes" : "Create";
  }
});

filter_section.addEventListener("click", (e) => {
  if (e.target.id === "low_bt") {
    currentPriority = "Low";
  } else if (e.target.id === "medium_bt") {
    currentPriority = "Medium";
  } else if (e.target.id === "high_bt") {
    currentPriority = "High";
  } else if (e.target.id === "all_bt") {
    currentPriority = "All";
  } else {
    return;
  }

  renderTickets();
});

sort_section.addEventListener("click", (e) => {
  if (e.target.id === "sort_low_bt") {
    currentSort = "Low";
  } else if (e.target.id === "sort_medium_bt") {
    currentSort = "Medium";
  } else if (e.target.id === "sort_high_bt") {
    currentSort = "High";
  } else {
    return;
  }

  renderTickets();
});

resolveMinsInput.addEventListener("input", updateTimeMetrics);
recentMinsInput.addEventListener("input", updateTimeMetrics);

if (window.ticketDeskUser) {
  loadTicketsFromServer();
} else {
  window.addEventListener("ticketdesk:authenticated", loadTicketsFromServer, {
    once: true,
  });
}
