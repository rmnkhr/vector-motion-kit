import { initializeApp } from "firebase/app";
import { getAnalytics } from "firebase/analytics";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyCIFa4lVyQWvB9VYScRrHWyXGhLao23UMU",
  authDomain: "vectormotionkit.firebaseapp.com",
  projectId: "vectormotionkit",
  storageBucket: "vectormotionkit.firebasestorage.app",
  messagingSenderId: "644900109656",
  appId: "1:644900109656:web:922fef5267bd3c81e9b92d",
  measurementId: "G-M0X73KEMGT"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const analytics = getAnalytics(app);

export { app, analytics };
