# LedgerDesk

LedgerDesk handles the accounts of several companies in one place. You and your team can use it to:

- make GST invoices, quotations, bills and purchase bills
- download PDFs and send them on WhatsApp
- track money in and out (credit & debit)
- see GST reports

It's a plain website (HTML, CSS and JavaScript, no build step), so it runs on **GitHub Pages** for free.

**Live site:** <https://adonmevix-001.github.io/Ledger-Desk/>. The canonical app is served from the repository root.

---

## Source layout\n\nThe root-level files are the canonical app served by GitHub Pages. Older uploaded copies are retained in their original folders for reference; edit and deploy the root-level files only.\n\n## What's in this repo

| File | What it is |
|---|---|
| `index.html` | The page |
| `css/styles.css` | The design (light and dark) |
| `js/core.js` | Helpers, app state and the GST calculation |
| `js/views.js` | Side menu, dashboard, documents list, invoice editor, the invoice/PDF sheet |
| `js/screens.js` | Document view, customers and vendors, statements, Credit & Debit, reports, companies & team |
| `js/forms.js` | Pop-up forms, buttons and actions |
| `js/main.js` | Start-up: sign-in, roles and live data |
| `js/store.js` | Saving data: Firebase (online, with sign-in) or this browser only |
| `config.js` | **Your settings**: Firebase keys and the owner's email |
| `firestore.rules` | **Security rules** that decide who can read and change what |

---

## 1. Repository layout\n\nKeep `index.html`, `config.js`, `firestore.rules`, `css/` and `js/` at the repository root. GitHub Pages must publish the root folder, not an uploaded subfolder.\n\n## 2. Turn on GitHub Pages

1. Open the repo and go to **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**. Pick branch `main` and folder `/ (root)`, then click **Save**. The root `index.html` is the Pages entry point.
3. Wait a minute. Your site is at `https://adonmevix-001.github.io/Ledger-Desk/`.

It works straight away in **local mode**: there's no sign-in, and everything is saved in the browser you use. That's good for trying it out. Use **Companies & team → Download backup** to keep a copy.

## 3. Connect Firebase (online saving and your team)

Firebase is Google's free backend. It gives LedgerDesk Google (Gmail) sign-in and a cloud database.

1. Go to <https://console.firebase.google.com> and click **Create a project**. You can turn Google Analytics off.
2. **Sign-in:**
   1. Go to **Build → Authentication → Get started → Sign-in method → Google → Enable → Save**.
   2. Under **Authentication → Settings → Authorized domains**, click **Add domain** and enter `adonmevix-001.github.io`.
3. **Database:** go to **Build → Firestore Database → Create database**. Choose **production mode** and a location near you (for India, `asia-south1` (Mumbai)).
4. **Security rules:**
   1. Open `firestore.rules` in this repo.
   2. Replace `owner@example.com` with **your** Gmail address, in lower case.
   3. In Firebase, go to **Firestore Database → Rules**. Paste the whole file and click **Publish**.
5. **Web app keys:**
   1. Go to **Project settings** (the gear icon) **→ General → Your apps** and click the **`</>`** (Web) icon.
   2. Give it a name and click **Register app**. You'll see a `firebaseConfig` block.
   3. Copy those six values into `config.js`.
   4. Put your Gmail address in `ownerEmail`. It must be the same address you used in `firestore.rules`.
6. Commit `config.js` and `firestore.rules`. Open your site and click **Sign in with Google**. You're the **Owner**.

> The values in `config.js` are not secret. Every Firebase website shows them to the browser. Your data is protected by `firestore.rules`, so always publish the rules.

Anything you made in local mode stays in that browser. Firebase starts empty.

## 4. Add your team

Go to **Companies & team**. Enter each person's Google email and pick a role:

| Role | Give it to | Can do |
|---|---|---|
| **Owner** | You | Everything, including managing the team |
| **Editor** | Accountant or partner | All the books: Credit & Debit, bank balances, company settings, reports |
| **Contributor** | Sales staff | Invoices, quotations, bills, purchase bills, customers and vendors. Can't see Credit & Debit or bank balances. |

They open your site, click **Sign in with Google** and pick that email. Firestore rules enforce the roles: Contributors can create documents and update drafts, but cannot edit issued documents or access payment records. Editors can manage documents and payments; only the Owner can manage team membership.

---

## Good to know

- **Firebase limits and pricing can change.** Check the current Firebase plan limits before relying on a free project for business use.
- **PDFs** are made in the browser. WhatsApp can't attach files from a link, so download the PDF first and then attach it in the chat.
- **The UPI QR code** on invoices uses the UPI ID in the company settings.
- **GST figures in Reports are an estimate.** Check them with your CA before filing GSTR-1 or GSTR-3B.
- **Backups:** use **Companies & team → Download backup** to save a JSON copy of companies, parties, documents and payments. Keep dated copies outside the browser.
- **Testing on your computer:** open `index.html` directly to use local mode. Firebase sign-in needs an authorised web address such as your GitHub Pages domain or `localhost`.

## Changing things

- **Colours and fonts** are the variables at the top of `css/styles.css`.
- **Invoice numbering, terms, logo and brand colour** are set per company under **Companies & team → Edit details**.
- **The invoice PDF layout** is the `paperHTML()` function in `js/views.js`.


## Data integrity notes

- Linked payments are checked against the document's remaining balance and update the paid amount atomically in Firebase.
- Document numbers are reserved transactionally per company and document type in Firebase. Local mode reserves numbers in this browser only and is not designed for concurrent multi-device use.
- Contributors can create documents and update drafts. Once a document is issued, only an Owner or Editor can change it.
- Configure your own Firebase project and owner email before using cloud mode. The repository intentionally does not contain a real project's Firebase settings.
