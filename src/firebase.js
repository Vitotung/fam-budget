import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyAS3ms_PXDrpQR0IRoWn4fsW1AQXGmZlYE",
  authDomain: "fam-budget-66994.firebaseapp.com",
  projectId: "fam-budget-66994",
  storageBucket: "fam-budget-66994.firebasestorage.app",
  messagingSenderId: "174177530678",
  appId: "1:174177530678:web:9eb7bc15acef66aa46f997"
};

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app);
