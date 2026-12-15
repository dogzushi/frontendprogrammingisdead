
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {  getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword,
  signOut, onAuthStateChanged} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, doc, setDoc, getDoc, collection, addDoc, getDocs,
  query, where, orderBy, updateDoc, deleteDoc, serverTimestamp} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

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
export {
  createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, onAuthStateChanged,
  doc, setDoc, getDoc, collection, addDoc, getDocs, query, where, orderBy,
  updateDoc, deleteDoc, serverTimestamp
};