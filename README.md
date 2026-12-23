# ONCASE UPDATE

A static storefront built with HTML, CSS, and JavaScript. Firebase provides authentication and Firestore-backed product, account, and order data.

## Run locally

Serve this directory with a local HTTP server. Opening `index.html` directly with a `file://` URL may prevent the JavaScript modules from loading.

## GitHub Pages

Publish the `main` branch from the repository root in the repository's **Pages** settings. This project uses relative asset paths and can be served from the repository Pages URL.

## Firebase

The browser app uses the Firebase web configuration in `JS/firebase.js`. Firestore access rules are in `firestore.rules`; these rules are security-critical and should be reviewed before changing or deploying them.
