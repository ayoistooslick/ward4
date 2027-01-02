import './style.css';
import { Controller } from './game/controller.ts';

function boot(): void {
  try {
    new Controller();
  } catch (err) {
    console.error('[ward4] boot failed', err);
    const msg = document.getElementById('boot-msg');
    if (msg) msg.textContent = 'Ward 4 could not start. Reload the page to try again.';
  }
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
