import { mount, tick } from 'svelte';
import App from './App.svelte';

const answer = window.getData('rows');
// The page starts before its data, so the name and layout are up while Tableau answers.
mount(App, { target: document.getElementById('app'), props: { answer } });
// If getData fails it has already told the reader and set data-app-state to "error". index.html starts it at "loading".
answer.then(async () => {
  await tick();
  document.documentElement.dataset.appState = 'ready';
}, () => {});
