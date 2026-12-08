import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (import.meta.env.PROD) {
  registerSW({
    immediate: false,
    onNeedRefresh() {
      // Wait for the user's next natural navigation/reload instead of interrupting an active 3D session.
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
