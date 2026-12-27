import {
  renderDailyMoleAppHtml,
  type AppUiSharedKit,
} from "./apps-ui-daily.ts";
import { renderWeeklyArenaAppHtml } from "./apps-ui-weekly.ts";
import {
  DAILY_MOLE_UI_URI,
  MCP_APP_MIME_TYPE,
  MCP_APPS_PROTOCOL_VERSION,
  SERVER_INFO,
  UI_RESOURCE_META,
  WEEKLY_ARENA_UI_URI,
} from "./protocol-types.ts";

export { MCP_APP_MIME_TYPE, UI_RESOURCE_META };

/**
 * Exact 3-path Concept B BeatAI vector monogram.
 */
export const CONCEPT_B_SVG = `<svg viewBox="0 0 1024 1024" fill="none" aria-hidden="true" width="22" height="22"><path fill="#FFFFFF" fill-rule="evenodd" d="M197 160H611C724 160 807 230 807 325C807 347 803 367 794 384L197 578ZM353 279V443L584 407C619 402 640 381 640 348C640 304 609 279 551 279Z"/><path fill="#FFFFFF" d="M194 770L428 623V761H601C657 761 690 732 690 686C690 641 660 615 606 615H445L611 507H642C761 507 843 577 843 684C843 793 757 871 630 871H151Z"/><path fill="#2E96FF" d="M197 600L782 401L197 733Z"/></svg>`;

/**
 * Frameless Spatial Dark-First design tokens (`#121317`, `#18191d`, `#0e0f12`, `#2e96ff`).
 */
export const BEATAI_DARK_CSS = `:root{
  color-scheme:dark;
  --bg:#121317;--surface:#18191d;--surface-elevated:#1a1b1f;--well:#0e0f12;
  --fg:#ffffff;--fg-2:#cdd4dc;--muted:#b2bbc5;--muted-subtle:#787d8b;
  --border:rgba(255,255,255,.08);--border-strong:rgba(255,255,255,.14);
  --accent:#2e96ff;--blue-ink:#6ab4ff;--blue-soft:rgba(46,150,255,.14);--blue-border:rgba(79,160,255,.34);
  --green-ink:#34d399;--green-soft:rgba(52,211,153,.14);--green-border:rgba(52,211,153,.32);
  --amber-ink:#fbbf24;--amber-soft:rgba(251,188,4,.14);--amber-border:rgba(251,191,36,.32);
  --red-ink:#fb7185;--red-soft:rgba(244,63,94,.14);--red-border:rgba(251,113,133,.34);
  --sans:"Inter",-apple-system,BlinkMacSystemFont,"Segoe UI",ui-sans-serif,system-ui,sans-serif;
  --display:"Inter Tight","Inter",ui-sans-serif,system-ui,sans-serif;
  --mono:"JetBrains Mono",ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;
}
*{box-sizing:border-box}
body{margin:0;padding:14px;background:radial-gradient(960px 420px at 50% -130px,rgba(46,150,255,.06),transparent 70%),var(--bg);color:var(--fg);font-family:var(--sans);font-size:14px;line-height:1.45}
.shell{max-width:720px;margin:0 auto;display:flex;flex-direction:column;gap:12px}
.topbar{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:8px}
.brand-name{font-family:var(--display);font-weight:700;letter-spacing:-.03em;font-size:16px}
.hud,.row{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.row-between{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}
.mono{font-family:var(--mono);font-variant-numeric:tabular-nums}
.muted{color:var(--muted);font-size:13px}
.pill{font-size:11px;padding:3px 8px;border-radius:999px;background:var(--surface);border:1px solid var(--border-strong);color:var(--fg-2)}
.status-line{min-height:20px;font-size:13px;color:var(--blue-ink)}
.btn{min-height:44px;padding:0 14px;border-radius:12px;border:1px solid transparent;font-weight:600;font-size:13px;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.btn-sm{min-height:36px;padding:0 12px;border-radius:10px;font-size:12px}
.btn:disabled{opacity:.45;cursor:not-allowed}
.btn-primary{background:#ffffff;color:#0e0f12}
.btn-primary:hover:not(:disabled){background:#e6eaf0}
.btn-secondary{background:var(--surface-elevated);color:var(--fg);border-color:var(--border-strong)}
.btn-ghost{background:transparent;color:var(--fg-2);border-color:var(--border)}
.btn-win{background:#047857;color:#ffffff}
.btn-danger{background:#c5221f;color:#ffffff}
.btn-amber{background:#fbbf24;color:#0e0f12}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px}
@media(prefers-reduced-motion:reduce){*,*::before,*::after{transition:none!important;animation:none!important}}`;

/**
 * Zero-dependency MCP Apps (`ext-apps` 2026-01-26) JSON-RPC 2.0 `postMessage` bridge.
 * Strict `ev.source === window.parent` check + strict `esc()` HTML entity escaper.
 */
export const EXT_APPS_BRIDGE_JS = `function esc(s){return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#39;");}
var bridge=(function(){
  var nextId=1,pending={},hostCaps={},displayMode="inline",cbs={},ro=null;
  function post(msg){if(window.parent&&window.parent!==window){window.parent.postMessage(msg,"*");}}
  function request(method,params){
    var id=nextId++;
    return new Promise(function(resolve,reject){
      pending[id]={resolve:resolve,reject:reject};
      post({jsonrpc:"2.0",id:id,method:method,params:params||{}});
    });
  }
  function notify(method,params){post({jsonrpc:"2.0",method:method,params:params||{}});}
  function startResize(){
    if(typeof ResizeObserver==="undefined"||ro) return;
    ro=new ResizeObserver(function(){
      var rect=document.documentElement.getBoundingClientRect();
      notify("ui/notifications/size-changed",{width:Math.ceil(rect.width),height:Math.ceil(document.body.scrollHeight)});
    });
    ro.observe(document.body);
  }
  window.addEventListener("message",function(ev){
    if(ev.source!==window.parent) return;
    var d=ev.data;
    if(!d||typeof d!=="object"||d.jsonrpc!=="2.0") return;
    if(d.id!==undefined&&!d.method){
      var p=pending[d.id];
      if(!p) return;
      delete pending[d.id];
      if(d.error) p.reject(d.error);
      else p.resolve(d.result);
      return;
    }
    if(d.method==="ui/notifications/tool-input"){
      if(cbs.onToolInput) cbs.onToolInput(d.params||{});
    }else if(d.method==="ui/notifications/tool-result"){
      if(cbs.onToolResult) cbs.onToolResult(d.params||{});
    }else if(d.method==="ui/notifications/host-context-changed"){
      if(d.params&&d.params.displayMode) displayMode=d.params.displayMode;
      if(cbs.onHostContextChanged) cbs.onHostContextChanged(d.params||{});
    }else if(d.method==="ui/resource-teardown"){
      if(ro){ro.disconnect();ro=null;}
      if(d.id!==undefined) post({jsonrpc:"2.0",id:d.id,result:{}});
    }
  });
  return {
    get displayMode(){return displayMode;},
    canToggleDisplay:function(){return !!(hostCaps&&hostCaps.availableDisplayModes&&hostCaps.availableDisplayModes.length>1);},
    init:function(appName,callbacks){
      cbs=callbacks||{};
      request("ui/initialize",{
        protocolVersion:"${MCP_APPS_PROTOCOL_VERSION}",
        appInfo:{name:appName,version:"${SERVER_INFO.version}"},
        appCapabilities:{availableDisplayModes:["inline","fullscreen"]}
      }).then(function(res){
        if(res&&res.hostCapabilities) hostCaps=res.hostCapabilities;
        if(res&&res.hostContext){
          if(res.hostContext.displayMode) displayMode=res.hostContext.displayMode;
          if(res.hostContext.viewState&&cbs.onRestoreState) cbs.onRestoreState(res.hostContext.viewState);
        }
        notify("ui/notifications/initialized",{});
        startResize();
      }).catch(function(){});
    },
    callTool:function(name,args){return request("tools/call",{name:name,arguments:args||{}});},
    saveViewState:function(state){
      if(hostCaps&&hostCaps.viewState&&!hostCaps.viewState.readOnly){
        request("ui/set-view-state",{state:state}).catch(function(){});
      }
    },
    sendMessage:function(text){return request("ui/message",{role:"user",content:[{type:"text",text:text}]}).catch(function(){});},
    openLink:function(url){var u=String(url||"");if(!/^https:\\/\\//i.test(u)) return Promise.resolve();return request("ui/open-link",{url:u}).catch(function(){});},
    toggleDisplayMode:function(){
      var next=displayMode==="fullscreen"?"inline":"fullscreen";
      return request("ui/request-display-mode",{mode:next}).then(function(r){
        displayMode=(r&&r.mode)||next;
      }).catch(function(){});
    }
  };
})();`;

const SHARED_KIT: AppUiSharedKit = {
  css: BEATAI_DARK_CSS,
  svg: CONCEPT_B_SVG,
  bridgeJs: EXT_APPS_BRIDGE_JS,
};

let cachedDailyHtml: string | null = null;
let cachedWeeklyHtml: string | null = null;

export function readAppUiResource(uri: string): string | null {
  if (uri === DAILY_MOLE_UI_URI) {
    cachedDailyHtml ??= renderDailyMoleAppHtml(SHARED_KIT);
    return cachedDailyHtml;
  }
  if (uri === WEEKLY_ARENA_UI_URI) {
    cachedWeeklyHtml ??= renderWeeklyArenaAppHtml(SHARED_KIT);
    return cachedWeeklyHtml;
  }
  return null;
}
