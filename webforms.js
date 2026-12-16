// Submits forms that post to WebForms (https://webforms.to) with fetch instead of leaving the page.
// Applies to any <form action="https://send.webforms.to/wft_..."> and shows the outcome in the
// form's .result element (.success, .spam or .failure).

// Remembers where the visitor originally came from: the ad tracking parameters and referring site
// of their first visit that had any. Sent with the form even if they submit on a later visit.
const SOURCE_KEY = "original_source";
let originalSource = null;
try {
    originalSource = JSON.parse(localStorage.getItem(SOURCE_KEY));
    if (!originalSource) {
        const source = {};
        for (const [key, value] of new URLSearchParams(window.location.search)) {
            if (key.startsWith("utm_") || key === "gclid" || key === "fbclid") source[key] = value;
        }
        const referrer = document.referrer && new URL(document.referrer);
        if (referrer && referrer.hostname !== window.location.hostname) source.referrer = referrer.href;
        if (Object.keys(source).length) {
            source.first_visit = new Date().toISOString().slice(0, 10);
            localStorage.setItem(SOURCE_KEY, JSON.stringify(source));
            originalSource = source;
        }
    }
} catch {}

// Reports a lead to whichever of these the page has loaded: Google Analytics (gtag) and the
// Facebook pixel (fbq). Errors are ignored so that tracking can't make a sent form look like it failed.
const reportLead = () => {
    try {
        window.gtag?.("event", "generate_lead");
    } catch {}
    try {
        window.fbq?.("track", "Lead");
    } catch {}
};

for (const form of document.querySelectorAll('form[action^="https://send.webforms.to/"]')) {
    const result = form.querySelector(".result");

    // Time trap: WebForms treats submissions made too soon after the form rendered as bots.
    const startTime = document.createElement("input");
    startTime.type = "hidden";
    startTime.name = "_start_time";
    form.append(startTime);
    const stamp = () => (startTime.value = String(Date.now()));
    stamp();

    const show = (text, className) => {
        result?.replaceChildren();
        if (!text) return;
        const span = document.createElement("span");
        span.className = className;
        span.textContent = text;
        result?.append(span);
    };

    form.addEventListener("submit", async (e) => {
        e.preventDefault();
        // Read the data before disabling the fields, since disabled fields are left out.
        const data = new FormData(form);
        data.set("_page", window.location.href);
        for (const [key, value] of Object.entries(originalSource ?? {})) data.set(key, value);
        const email = data.get("email");
        if (email && !data.has("_replyto")) data.set("_replyto", email);

        show("");
        const elements = [...form.elements];
        const wasDisabled = elements.map((element) => element.disabled);
        elements.forEach((element) => (element.disabled = true));
        try {
            const res = await fetch(form.action, {
                method: "POST",
                headers: { accept: "application/json" },
                body: data,
            });
            const json = await res.json().catch(() => ({}));
            if (!res.ok || json.ok === false) {
                throw new Error(json.message ?? `Request failed with status ${res.status}.`);
            }
            form.reset();
            stamp();
            // WebForms replies with success even to spam. Only a real, new submission gets
            // .success and is reported as a lead. Spam (quarantined, or a honeypot drop with
            // no id) and duplicates get the same message with .spam.
            // A submission held because the monthly limit was reached is still a real lead.
            const isLead = (json.id || json.held) && !json.quarantined && !json.duplicate;
            show("Your message has been sent.", isLead ? "ok success" : "ok spam");
            if (isLead) reportLead();
        } catch (err) {
            const message = err instanceof TypeError ? "Could not reach the server. Please try again." : err.message;
            show(message, "error failure");
        } finally {
            elements.forEach((element, i) => (element.disabled = wasDisabled[i]));
        }
    });
}
