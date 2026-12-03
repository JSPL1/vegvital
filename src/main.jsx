import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import PoseLab from './components/PoseLab.jsx';
import { loadState } from './lib/store.js';
import { initTheme } from './lib/theme.js';
import './styles.css';

initTheme();
loadState().then(() => {
  createRoot(document.getElementById('root')).render(location.hash === '#poses' ? <PoseLab /> : <App />);
  const splash = document.getElementById('splash');
  if (splash) { splash.classList.add('hide'); setTimeout(() => splash.remove(), 600); }
});
