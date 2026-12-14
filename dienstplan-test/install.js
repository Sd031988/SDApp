if('serviceWorker' in navigator){window.addEventListener('load',()=>{navigator.serviceWorker.register('./sw.js').catch(()=>{});});}if (window.matchMedia('(max-width:600px)').matches) {
 const preferList = () => {
    const group = document.querySelector('[aria-label="Kalenderansicht"],[aria-label="Calendar view"]');
    if (!group || group.dataset.mobileLayout) return;
    group.dataset.mobileLayout='set';
    const list=Array.from(group.querySelectorAll('button')).find(b=>['Liste','List'].includes(b.textContent.trim()));
    if(list&&list.getAttribute('aria-pressed')!=='true') list.click();
 };
 const start=()=>{new MutationObserver(preferList).observe(document.querySelector('#root'),{childList:true,subtree:true});preferList();};
 if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',start,{once:true});else start();
}

;(() => {
  const standalone = matchMedia('(display-mode: standalone)')
  const alreadyInstalled = () => standalone.matches || navigator.standalone === true
  let offer, banner, installationAccepted = false
  function clearBanner() {
    banner?.remove()
    banner = null
  }
  function renderBanner() {
    if (alreadyInstalled() || installationAccepted || !offer) {
      clearBanner()
      return
    }
    const root = document.querySelector('#root')
    if (!root || banner) return
    banner = document.createElement('aside')
    banner.className = 'pilot-install'
    banner.setAttribute('aria-label', 'App-Installation')
    const action = document.createElement('button')
    action.type = 'button'
    action.textContent = 'App installieren'
    action.onclick = async () => {
      if (!offer || alreadyInstalled()) { clearBanner(); return }
      const available = offer
      offer = null
      clearBanner()
      try {
        await available.prompt()
        installationAccepted = (await available.userChoice).outcome === 'accepted'
      } catch {
        // The browser may withdraw an installation offer.
      }
    }
    banner.append(action)
    root.before(banner)
  }
  addEventListener('beforeinstallprompt', event => {
    event.preventDefault()
    if (!alreadyInstalled() && !installationAccepted) {
      offer = event
      renderBanner()
    }
  })
  addEventListener('appinstalled', () => {
    installationAccepted = true
    offer = null
    clearBanner()
  })
  standalone.addEventListener?.('change', () => {
    if (standalone.matches) offer = null
    renderBanner()
  })
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', renderBanner, { once: true })
  } else {
    renderBanner()
  }
})()
