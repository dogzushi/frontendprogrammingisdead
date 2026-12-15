import { initializeApp } from "https://www.gstatic.com/firebasejs/VERSION/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/VERSION/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/VERSION/firebase-firestore.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";

const firebaseConfig = {
 
    apiKey: "AIzaSyCCHtx1ibuGaFdMea6CPInY-uBNoNjEDmU",
    authDomain: "itu-lms.firebaseapp.com",
    projectId: "itu-lms",
    storageBucket: "itu-lms.firebasestorage.app",
    messagingSenderId: "243676425581",
    appId: "1:243676425581:web:dab457e2379463401b3e64"
  };



const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);