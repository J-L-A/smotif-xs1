// Import the functions you need from the SDKs you need
import { initializeApp, getApps, getApp } from "firebase/app";

// Your web app's Firebase configuration
export const firebaseConfig = {
  apiKey: "AIzaSyBiAbineNjwkvrYrjWdQ50iYFoI-bffz0k",
  authDomain: "smotif.firebaseapp.com",
  projectId: "smotif",
  storageBucket: "smotif.firebasestorage.app",
  messagingSenderId: "918997030714",
  appId: "1:918997030714:web:9d1b58c0648ca6e727e203"
};

// Initialize Firebase
export const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();
