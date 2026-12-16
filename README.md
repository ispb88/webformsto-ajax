# webformsto-ajax

A small script that submits [WebForms](https://webforms.to) forms in the background, so visitors stay on the page and see the result inline.

## Usage

1. Point the form at your WebForms endpoint and add an element with the class `result` where the outcome should appear:

   ```html
   <form action="https://send.webforms.to/wft_YOUR_FORM_ID" method="POST">
       <input name="name" required>
       <input name="email" type="email">
       <textarea name="message"></textarea>
       <button type="submit">Send</button>
       <p class="result" aria-live="polite"></p>
   </form>
   ```

2. Load the script at the end of the page, pinned to a release:

   ```html
   <script src="https://cdn.jsdelivr.net/gh/ispb88/webformsto-ajax@v3.0.0/webforms.js"></script>
   ```

The script attaches to every form whose `action` starts with `https://send.webforms.to/`. There is nothing else to configure.

## What it does

- Sends the form with `fetch` and shows "Your message has been sent." or an error message inside `.result`.
- Disables the fields while sending, and clears the form after a successful send.
- Adds a hidden `_start_time` field, which WebForms uses to spot bots that submit instantly.
- Adds `_page` (the page URL) and, if there is an `email` field, `_replyto`, so replies go to the visitor.
- Remembers where the visitor first came from (`utm_*`, `gclid`, `fbclid` and the referring site) in `localStorage`, and sends it with the form even on a later visit.

## Events

The script fires one of these events on the form after each submission. They bubble, so one listener on `document` covers every form on the page, and `event.target` is the form.

| Event | Meaning |
| --- | --- |
| `webforms_success` | A real, new submission. Count this as a lead. |
| `webforms_spam` | WebForms accepted it, but it was spam, a honeypot drop or a duplicate. |
| `webforms_error` | The submission failed. |

The script does no tracking itself. For example, to report leads to Google Analytics:

```js
document.addEventListener("webforms_success", () => gtag("event", "generate_lead"));
```

## Result classes

The message inside `.result` is a `<span>` whose class tells you what happened:

| Class | Meaning |
| --- | --- |
| `success` | A real, new submission. |
| `spam` | WebForms accepted it, but it was spam, a honeypot drop or a duplicate. The visitor sees the same message. |
| `failure` | The submission failed. The visitor sees the error. |

The span also has the class `ok` or `error` for styling. These are classes rather than ids, so a page can have several forms.
