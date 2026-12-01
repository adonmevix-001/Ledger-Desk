/*
  LedgerDesk settings.

  1) Leave "apiKey" empty to run in LOCAL MODE: no sign-in, everything is saved
     in the browser you use it in (handy for trying it out).

  2) To sync online and add your team, create a free Firebase project and paste
     your web app's config below (README.md, step 3). These values are not secret:
     every Firebase web app shows them to the browser. Your data is protected by
     the rules in firestore.rules.

  3) Put YOUR Google (Gmail) address in ownerEmail. Use the same address in
     firestore.rules. That account becomes the Owner.
*/
window.LEDGERDESK_CONFIG = {
  ownerEmail: "",

  firebase: {
    apiKey: "",
    authDomain: "",
    projectId: "",
    storageBucket: "",
    messagingSenderId: "",
    appId: ""
  }
};
