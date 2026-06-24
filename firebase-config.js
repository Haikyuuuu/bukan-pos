// Import the functions you need from the SDKs you need
import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";
// TODO: Add SDKs for Firebase products that you want to use
// https://firebase.google.com/docs/web/setup#available-libraries

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyBSfGKahlMUgS71G4iEX-PYZVIKA3Uy6cc",
  authDomain: "pos-v5-47f6e.firebaseapp.com",
  projectId: "pos-v5-47f6e",
  storageBucket: "pos-v5-47f6e.firebasestorage.app",
  messagingSenderId: "420424453458",
  appId: "1:420424453458:web:9da2407345aea64c8d3e8b",
  measurementId: "G-16GC3D1QJR"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);
