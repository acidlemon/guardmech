import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { apiBase } from './basePath'

import 'bootstrap'
import 'bootstrap/dist/css/bootstrap.min.css'

import Axios from 'axios'

Axios.defaults.baseURL = apiBase

createApp(App).use(router).mount('#app')
