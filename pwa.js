let pendingInstall = null;
const installed = () => window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
function updateInstallStatus() {
  document.documentElement.classList.toggle('standalone', installed());
}
window.addEventListener('beforeinstallprompt', event => {
  event.preventDefault();
  pendingInstall = event;
  updateInstallStatus();
});
window.addEventListener('appinstalled', () => {
  pendingInstall = null;
  document.documentElement.classList.add('standalone');
});
window.matchMedia('(display-mode: standalone)').addEventListener?.('change', updateInstallStatus);
async function installSkillStep() {
  if (installed()) return;
  if (pendingInstall) {
    const prompt = pendingInstall;
    pendingInstall = null;
    try { await prompt.prompt(); await prompt.userChoice; }
    catch (err) { showInstallInstructions(); }
  } else showInstallInstructions();
}
function showInstallInstructions() {
  const root = document.querySelector('#modal');
  root.innerHTML = `<div class="modal" onclick="if(event.target===this)closeModal()"><div class="card pwa-modal">
  <div class="row between"><h2>${T('ثبّت SkillStep على جهازك','Install SkillStep on your device')}</h2><button type="button" aria-label="${T('إغلاق','Close')}" onclick="closeModal()">${icon('close')}</button></div>
  <img src="/icons/icon-192.png" alt="SkillStep" width="72" height="72" style="border-radius:18px;">
  <h3>iPhone / iPad</h3><p>${T('افتح الموقع في Safari، ثم مشاركة، ثم إضافة إلى الشاشة الرئيسية، وفَعِّل فتح كتطبيق ويب عند ظهوره.','Open in Safari, tap Share, Add to Home Screen, then enable Open as Web App if shown.')}</p>
  <h3>Android / Chrome</h3><p>${T('افتح قائمة المتصفح، واختر تثبيت التطبيق أو إضافة إلى الشاشة الرئيسية.','Open the browser menu and choose Install app or Add to Home screen.')}</p>
  <p class="muted">${T('على الحاسوب، قد يظهر رمز التثبيت في شريط عنوان المتصفح. يتوفر التثبيت حسب المتصفح والجهاز.','On desktop, look for the install icon in the address bar. Availability depends on your browser and device.')}</p>
  <button class="primary" onclick="closeModal()">${T('فهمت','Got it')}</button></div></div>`;
}
updateInstallStatus();
if ('serviceWorker' in navigator && window.isSecureContext) window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(err => console.warn('Offline caching unavailable', err)));
