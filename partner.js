import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

// SMART DAILY PLANNER — SUPABASE CONNECTION

const SUPABASE_URL =
    "https://gcwtgjlmmnllcaqndfqc.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_VTchHb_nItD-hScm2hcctA_H8bMciUD";

export const supabase = createClient(
    SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY
);

// ACCOUNT SCREEN ELEMENTS

const accountScreen = document.getElementById("accountScreen");
const appContent = document.getElementById("appContent");
const accountForm = document.getElementById("accountForm");
const accountSubmit = document.getElementById("accountSubmit");
const accountSwitch = document.getElementById("accountSwitch");
const authEmail = document.getElementById("authEmail");
const authPassword = document.getElementById("authPassword");
const authStatus = document.getElementById("authStatus");

// PARTNER PLANNER ELEMENTS

const partnerPlanForm = document.getElementById("partnerPlanForm");
const partnerPlanTitle = document.getElementById("partnerPlanTitle");
const partnerPlanDate = document.getElementById("partnerPlanDate");
const partnerPlanTime = document.getElementById("partnerPlanTime");
const partnerPlanLocation = document.getElementById("partnerPlanLocation");
const partnerPlanAssigned = document.getElementById("partnerPlanAssigned");
const partnerPlanNotes = document.getElementById("partnerPlanNotes");
const partnerPlanStatus = document.getElementById("partnerPlanStatus");
const sharedPlansList = document.getElementById("sharedPlansList");
const logoutButton = document.getElementById("logoutButton");

let isSignInMode = true;
let currentUser = null;

// DISPLAY ACCOUNT OR PLANNER

function showSignedInApp(signedIn) {
    accountScreen.hidden = signedIn;
    appContent.hidden = !signedIn;
}

// SWITCH BETWEEN SIGN IN AND CREATE ACCOUNT

function updateAccountMode() {
    accountSubmit.textContent = isSignInMode
        ? "Sign In"
        : "Create Account";

    authPassword.autocomplete = isSignInMode
        ? "current-password"
        : "new-password";

    accountSwitch.innerHTML = isSignInMode
        ? 'Need an account? <a href="#" id="switchAccount">Create Account</a>'
        : 'Already have an account? <a href="#" id="switchAccount">Sign In</a>';

    authStatus.textContent = "";
}

accountSwitch.addEventListener("click", function (event) {
    if (event.target.closest("#switchAccount")) {
        event.preventDefault();
        isSignInMode = !isSignInMode;
        updateAccountMode();
    }
});

// CREATE ACCOUNT OR SIGN IN

accountForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    const email = authEmail.value.trim();
    const password = authPassword.value;

    accountSubmit.disabled = true;
    authStatus.textContent = "Connecting securely...";

    try {
        if (isSignInMode) {
            const { data, error } = await supabase.auth.signInWithPassword({
                email,
                password
            });

            if (error) throw error;

            currentUser = data.user;
            showSignedInApp(true);
            authStatus.textContent = "Signed in successfully!";
            await loadSharedPlans();
        } else {
            const { data, error } = await supabase.auth.signUp({
                email,
                password
            });

            if (error) throw error;

            if (!data.session) {
                authStatus.textContent =
                    "Account created! Check your email for a confirmation link. After confirming, return and sign in.";
            } else {
                currentUser = data.user;
                showSignedInApp(true);
                authStatus.textContent = "Account created successfully!";
                await loadSharedPlans();
            }
        }
    } catch (error) {
        authStatus.textContent =
            error.message || "Something went wrong. Please try again.";
    } finally {
        accountSubmit.disabled = false;
    }
});

// CHECK WHETHER THE USER IS ALREADY SIGNED IN

async function checkExistingSession() {
    showSignedInApp(false);

    try {
        const { data, error } = await supabase.auth.getSession();

        if (error) throw error;

        currentUser = data.session?.user || null;
        showSignedInApp(Boolean(currentUser));

        if (currentUser) {
            await loadSharedPlans();
        }
    } catch (error) {
        authStatus.textContent =
            "Could not check your session: " + error.message;
    }
}

// UPDATE THE SCREEN WHEN AUTHENTICATION CHANGES

supabase.auth.onAuthStateChange((event, session) => {
    currentUser = session?.user || null;
    showSignedInApp(Boolean(currentUser));

    if (currentUser) {
        // Run after the authentication callback has finished.
        Promise.resolve().then(() => loadSharedPlans());
    } else {
        sharedPlansList.innerHTML =
            '<p class="empty-message">Sign in to view your shared plans.</p>';
    }
});

// SAFELY DISPLAY TEXT

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;"
    })[character]);
}

// LOAD SHARED PLANS FROM SUPABASE

async function loadSharedPlans() {
    if (!currentUser) return;

    partnerPlanStatus.textContent = "Loading shared plans...";

    const { data, error } = await supabase
        .from("shared_plans")
        .select("*")
        .order("plan_date", { ascending: true })
        .order("plan_time", { ascending: true });

    if (error) {
        partnerPlanStatus.textContent =
            "Could not load plans: " + error.message;

        sharedPlansList.innerHTML =
            '<p class="empty-message">Unable to load shared plans.</p>';
        return;
    }

    // Display only plans returned by the database's access policies.
    if (!data || data.length === 0) {
        sharedPlansList.innerHTML =
            '<p class="empty-message">No shared plans yet. Create your first plan above.</p>';

        partnerPlanStatus.textContent = "";
        return;
    }

    sharedPlansList.innerHTML = data.map(plan => `
        <article class="shared-plan-item">
            <strong>${escapeHTML(plan.title)}</strong>

            <div class="shared-plan-meta">
                Date: ${escapeHTML(plan.plan_date || "Not set")}
                ${plan.plan_time
                    ? " · Time: " + escapeHTML(plan.plan_time.slice(0, 5))
                    : ""}
            </div>

            ${plan.location
                ? `<div class="shared-plan-meta">Location: ${escapeHTML(plan.location)}</div>`
                : ""}

            <div class="shared-plan-meta">
                For: ${escapeHTML(plan.assigned_to || "Both")}
            </div>

            ${plan.notes
                ? `<p>${escapeHTML(plan.notes)}</p>`
                : ""}

            ${plan.user_id === currentUser.id
                ? `<button type="button" class="delete-plan-button" data-id="${escapeHTML(plan.id)}">Delete Plan</button>`
                : ""}
        </article>
    `).join("");

    partnerPlanStatus.textContent = "";
}

// CREATE A SHARED PLAN

partnerPlanForm.addEventListener("submit", async function (event) {
    event.preventDefault();

    if (!currentUser) {
        partnerPlanStatus.textContent = "Please sign in first.";
        return;
    }

    const title = partnerPlanTitle.value.trim();

    if (!title || !partnerPlanDate.value) {
        partnerPlanStatus.textContent =
            "Please enter a plan title and date.";
        return;
    }

    const submitButton = partnerPlanForm.querySelector(
        'button[type="submit"]'
    );

    submitButton.disabled = true;
    partnerPlanStatus.textContent = "Saving your shared plan...";

    try {
        const { error } = await supabase
            .from("shared_plans")
            .insert({
                user_id: currentUser.id,
                title: title,
                plan_date: partnerPlanDate.value,
                plan_time: partnerPlanTime.value || null,
                location: partnerPlanLocation.value.trim() || null,
                assigned_to: partnerPlanAssigned.value,
                notes: partnerPlanNotes.value.trim() || null
            });

        if (error) throw error;

        partnerPlanForm.reset();
        partnerPlanStatus.textContent = "Shared plan saved successfully!";

        await loadSharedPlans();
    } catch (error) {
        partnerPlanStatus.textContent =
            "Could not save plan: " + error.message;
    } finally {
        submitButton.disabled = false;
    }
});

// DELETE A PLAN CREATED BY THIS USER

sharedPlansList.addEventListener("click", async function (event) {
    const button = event.target.closest(".delete-plan-button");

    if (!button || !currentUser) return;

    const planId = button.dataset.id;

    if (!confirm("Are you sure you want to delete this plan?")) {
        return;
    }

    button.disabled = true;
    partnerPlanStatus.textContent = "Deleting plan...";

    try {
        const { error } = await supabase
            .from("shared_plans")
            .delete()
            .eq("id", planId)
            .eq("user_id", currentUser.id);

        if (error) throw error;

        partnerPlanStatus.textContent = "Plan deleted.";
        await loadSharedPlans();
    } catch (error) {
        partnerPlanStatus.textContent =
            "Could not delete plan: " + error.message;
        button.disabled = false;
    }
});

// SIGN OUT

logoutButton.addEventListener("click", async function () {
    logoutButton.disabled = true;

    try {
        const { error } = await supabase.auth.signOut();

        if (error) throw error;

        currentUser = null;
        showSignedInApp(false);
        authPassword.value = "";
        authStatus.textContent = "You have signed out.";
    } catch (error) {
        partnerPlanStatus.textContent =
            "Could not sign out: " + error.message;
    } finally {
        logoutButton.disabled = false;
    }
});

// START THE APP

updateAccountMode();
checkExistingSession();