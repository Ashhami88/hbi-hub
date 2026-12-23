/**
 * A tiny script that runs before the page appears, so there is no flash of
 * the wrong mode and no repeat splash:
 * - applies the saved light/dark choice (dark by default)
 * - marks the page if the splash was already shown in this session
 *   (a "session" ends when the app or browser tab is closed, so a fresh
 *   launch shows the splash again)
 */
export const THEME_KEY = "hbi-theme";
export const SPLASH_KEY = "hbi-splash-seen";

export const bootScript = `(function(){try{
var r=document.documentElement;
var t=localStorage.getItem("${THEME_KEY}");
r.dataset.theme=t==="light"?"light":"dark";
if(sessionStorage.getItem("${SPLASH_KEY}")){r.setAttribute("data-splash-seen","")}
else{sessionStorage.setItem("${SPLASH_KEY}","1")}
}catch(e){}})();`;
