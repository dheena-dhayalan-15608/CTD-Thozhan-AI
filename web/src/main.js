import { createApp } from "vue";
import { createPinia } from "pinia";
import App from "./App.vue";
import { radios } from "./lib/radios.js";
import { keepUpToDate } from "./update.js";
import "./styles/main.css";

createApp(App).use(createPinia()).directive("radios", radios).mount("#app");
keepUpToDate();
