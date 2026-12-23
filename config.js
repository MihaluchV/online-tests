/* Онлайн-тести · налаштування. Той самий Firebase-проєкт, що й Клас-код та Групова робота. */
const CFG = {
  apiKey: "AIzaSyDyoGjeqo7Q3VItwQboWxg7oL7hmNLoyv4",
  authDomain: "school-3-online-edu.firebaseapp.com",
  databaseURL: "https://school-3-online-edu-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "school-3-online-edu",
  storageBucket: "school-3-online-edu.firebasestorage.app",
  messagingSenderId: "964051753329",
  appId: "1:964051753329:web:f73e7e8fcc07c80f137ed0"
};
/* Репозиторій, куди кабінет завантажує зображення до питань (токен береться з кабінету сайту-хаба) */
const IMG_REPO = { repo: "online-tests", branch: "main", dir: "img" };
/* Адреса веб-застосунку Apps Script (журнал у таблиці, Telegram, оцінювання «Вікна часу») — та сама, що й для оцінюваних завдань */
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycby5JuoBDhkyMaeFKb3bjrhbHsIZIhM4f741IKFEZzoxtfYlNnycEXdbmtxjUtl1QQYyRw/exec";
/* Адреса Клас-коду — для посилання «Списки класів» */
const KLASKOD_URL = "https://mihaluchv.github.io/online-education/#teacher";
const APP_VER = "5.14.1";
