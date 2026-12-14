import HomePage from './pages/HomePage.vue';
import TasksPage from './pages/TasksPage.vue';
import AboutPage from './pages/AboutPage.vue';
import ServerDataPage from './pages/ServerDataPage.vue';

const routes = [
  { path: '/', component: HomePage },
  { path: '/tasks/', component: TasksPage },
  { path: '/server-data/', component: ServerDataPage },
  { path: '/about/', component: AboutPage },
];
export default routes;
