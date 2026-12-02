import { elaborateMotionDisabledQuery } from "./motion-preferences";

export const themeScript = `(function(){var r=document.documentElement;var t;var seen=matchMedia('${elaborateMotionDisabledQuery}').matches||location.pathname==='/'&&location.hash&&location.hash!=='#home';try{t=localStorage.getItem('gavin:professional-theme')}catch{}r.dataset.professionalTheme=t==='light'||t==='dark'?t:matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';try{seen=seen||sessionStorage.getItem('gavin:opening-seen')==='1'}catch{}r.dataset.folioIntro=seen?'done':'pending'})()`;
