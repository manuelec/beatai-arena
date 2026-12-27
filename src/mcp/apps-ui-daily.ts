export type AppUiSharedKit = {
  readonly css: string;
  readonly svg: string;
  readonly bridgeJs: string;
};

/**
 * Self-contained dark-first HTML5 MCP App view for La Talpa (`ui://beatai/daily-mole.html`).
 * Zero external CDNs, zero cookies/storage, strict HTML escaping, Laws #1-#5 compliant.
 */
export function renderDailyMoleAppHtml(shared: AppUiSharedKit): string {
  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>BeatAI — La Talpa</title>
<style>
${shared.css}
.mole-grid{display:grid;gap:8px;padding:10px;background:var(--well);border-radius:14px;border:1px solid var(--border)}
.mole-grid.cols-3{grid-template-columns:repeat(3,minmax(0,1fr))}
.mole-grid.cols-4{grid-template-columns:repeat(4,minmax(0,1fr))}
.cell{min-height:84px;padding:10px 8px;border-radius:12px;border:1px solid var(--border);background:var(--surface);color:var(--fg);text-align:left;cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;gap:4px;transition:border-color .15s,background-color .15s}
.cell:hover{border-color:var(--border-strong);background:var(--surface-elevated)}
.cell.selected{border-color:var(--accent);background:var(--blue-soft)}
.cell.agent{border-color:var(--green-border);background:var(--green-soft)}
.cell.mole{border-color:var(--red-border);background:var(--red-soft)}
.cell.scoped{box-shadow:inset 0 0 0 1.5px var(--accent)}
.cell.hinted{border-color:var(--amber-ink);background:var(--amber-soft);box-shadow:inset 0 0 0 1.5px var(--amber-ink)}
.cell.exhausted{opacity:.62}
.cell-top{display:flex;justify-content:space-between;align-items:center;font-family:var(--mono);font-size:11px;color:var(--muted)}
.cell-name{font-weight:600;font-size:13px;letter-spacing:-.01em}
.cell-clue{font-size:11px;line-height:1.3;color:var(--fg-2)}
.tag{font-family:var(--mono);font-size:10px;font-weight:700;padding:1px 5px;border-radius:5px;text-transform:uppercase}
.tag.agent{color:var(--green-ink);background:rgba(52,211,153,.16)}
.tag.mole{color:var(--red-ink);background:rgba(244,63,94,.16)}
.lens{background:var(--surface);border:1px solid var(--border-strong);border-radius:12px;padding:10px 12px;font-size:13px;line-height:1.45;color:var(--fg-2)}
.lens strong{color:var(--fg)}
.confirm-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:10px 12px;background:var(--surface-elevated);border:1px solid var(--blue-border);border-radius:12px}
.hearts{font-family:var(--mono);font-size:15px;letter-spacing:2px;color:var(--red-ink)}
.outcome-box{background:var(--surface);border:1px solid var(--border-strong);border-radius:12px;padding:12px;display:flex;flex-direction:column;gap:10px}
.share-pre{font-family:var(--mono);font-size:12px;line-height:1.45;background:var(--well);border:1px solid var(--border);border-radius:10px;padding:10px;white-space:pre-wrap;color:var(--fg-2);margin:0}
</style>
</head>
<body>
<main class="shell">
  <header class="topbar">
    <div class="brand">
      ${shared.svg}
      <span class="brand-name">BeatAI</span>
      <span id="issueBadge" class="pill mono"></span>
    </div>
    <div class="hud">
      <span id="hearts" class="hearts" aria-label="Lives">♥♥♥</span>
      <button id="hintBtn" type="button" class="btn btn-amber btn-sm"></button>
      <button id="modeBtn" type="button" class="btn btn-ghost btn-sm" hidden></button>
    </div>
  </header>
  <section id="lens" class="lens" aria-live="polite"></section>
  <section id="grid" class="mole-grid cols-3" role="grid" aria-label="La Talpa"></section>
  <section id="confirmBar" class="confirm-bar" hidden></section>
  <section id="statusLine" class="status-line" aria-live="polite"></section>
  <section id="outcomeBox" class="outcome-box" hidden></section>
</main>
<script>
(function(){
${shared.bridgeJs}
var I18N={
  it:{title:"La Talpa",hint:"Indizio",agent:"Agente",mole:"Talpa",classify:"Classifica",waiting:"In attesa del dossier giornaliero...",bluff:"Doppio Gioco: gli Agenti dicono il vero, le Talpe mentono.",standard:"Ogni scheda aperta dice la verità. 3 vite reali.",unforced:"Ipotesi non ancora forzata dagli indizi: -1 vita.",wrong:"Deduzione errata: -1 vita.",correct:"Deduzione confermata.",won:"Dossier risolto!",lost:"Copertura bruciata.",challengeAi:"Sfida la tua IA",copyShare:"Copia riepilogo",copied:"Copiato",playWeb:"Gioca su beat-ai.xyz",fullscreen:"Schermo intero",inline:"Compatto",sparPrompt:"Ho finito il dossier giornaliero di BeatAI La Talpa. Chiama beatai_spar_start con questo commitToken e risolvi il dossier con 3 vite:"},
  en:{title:"The Mole",hint:"Hint",agent:"Agent",mole:"Mole",classify:"Classify",waiting:"Waiting for today's daily dossier...",bluff:"Double Agents: Agents always tell the truth, Moles always lie.",standard:"Every revealed card tells the truth. 3 real lives.",unforced:"Not logically forced yet: -1 life.",wrong:"Wrong deduction: -1 life.",correct:"Deduction confirmed.",won:"Dossier solved!",lost:"Cover blown.",challengeAi:"Challenge My AI",copyShare:"Copy Share Card",copied:"Copied",playWeb:"Play ranked on beat-ai.xyz",fullscreen:"Fullscreen",inline:"Inline",sparPrompt:"I finished today's BeatAI daily dossier. Call beatai_spar_start with this commitToken and solve it under 3-lives rules:"},
  fr:{title:"La Taupe",hint:"Indice",agent:"Agent",mole:"Taupe",classify:"Classer",waiting:"En attente du dossier quotidien...",bluff:"Double Jeu : les Agents disent vrai, les Taupes mentent.",standard:"Chaque fiche ouverte dit la vérité. 3 vies réelles.",unforced:"Hypothèse non forcée : -1 vie.",wrong:"Déduction erronée : -1 vie.",correct:"Déduction confirmée.",won:"Dossier résolu !",lost:"Couverture grillée.",challengeAi:"Défier mon IA",copyShare:"Copier le résumé",copied:"Copié",playWeb:"Jouer sur beat-ai.xyz",fullscreen:"Plein écran",inline:"Compact",sparPrompt:"J'ai terminé le dossier quotidien BeatAI. Appelle beatai_spar_start avec ce commitToken et résous-le en 3 vies :"},
  es:{title:"El Topo",hint:"Pista",agent:"Agente",mole:"Topo",classify:"Clasificar",waiting:"Esperando el dossier diario...",bluff:"Doble Juego: los Agentes dicen la verdad, los Topos mienten.",standard:"Cada ficha abierta dice la verdad. 3 vidas reales.",unforced:"Conjetura no forzada: -1 vida.",wrong:"Deducción errónea: -1 vida.",correct:"Deducción confirmada.",won:"¡Dossier resuelto!",lost:"Cobertura perdida.",challengeAi:"Retar a mi IA",copyShare:"Copiar resumen",copied:"Copiado",playWeb:"Jugar en beat-ai.xyz",fullscreen:"Pantalla completa",inline:"Compacto",sparPrompt:"Terminé el dossier diario de BeatAI. Llama a beatai_spar_start con este commitToken y resuélvelo con 3 vidas:"}
};
var S={data:null,selected:null,activeClue:null,hintCells:[],busy:false,msg:""};
function loc(){var l=S.data&&S.data.locale;return I18N[l]?l:"it";}
function t(k){return I18N[loc()][k]||I18N.it[k]||k;}
function heartsStr(n){var c=Math.max(0,Math.min(3,n|0));return "♥".repeat(c)+"♡".repeat(3-c);}

function render(){
  var d=S.data;
  var gridEl=document.getElementById("grid");
  var lensEl=document.getElementById("lens");
  var badgeEl=document.getElementById("issueBadge");
  var heartsEl=document.getElementById("hearts");
  var hintBtn=document.getElementById("hintBtn");
  var modeBtn=document.getElementById("modeBtn");
  var confirmEl=document.getElementById("confirmBar");
  var statusEl=document.getElementById("statusLine");
  var outcomeEl=document.getElementById("outcomeBox");

  hintBtn.textContent=t("hint");
  if(bridge.canToggleDisplay()){
    modeBtn.hidden=false;
    modeBtn.textContent=bridge.displayMode==="fullscreen"?t("inline"):t("fullscreen");
  }
  if(!d||!d.board){
    lensEl.textContent=t("waiting");
    gridEl.innerHTML="";
    confirmEl.hidden=true;
    outcomeEl.hidden=true;
    return;
  }
  badgeEl.textContent=(d.issueCode||"")+" · "+t("title");
  heartsEl.textContent=heartsStr(d.livesRemaining);
  hintBtn.disabled=S.busy||d.status!=="playing";

  var board=d.board;
  gridEl.className="mole-grid "+(board.cols===4?"cols-4":"cols-3");
  var activeCell=S.activeClue!==null?board.cells[S.activeClue]:null;
  var scopeSet={};
  if(activeCell&&activeCell.revealed&&activeCell.clue){
    var sc=activeCell.clue.scopeCells||[];
    for(var i=0;i<sc.length;i++) scopeSet[sc[i]]=true;
    lensEl.innerHTML="<strong>"+esc(activeCell.coord+" "+activeCell.callsign)+":</strong> "+esc(activeCell.clue.fullText);
  }else{
    lensEl.textContent=board.truthRule==="mole-lies"?t("bluff"):t("standard");
  }

  var hintSet={};
  for(var h=0;h<S.hintCells.length;h++) hintSet[S.hintCells[h]]=true;

  var html="";
  for(var idx=0;idx<board.cells.length;idx++){
    var c=board.cells[idx];
    var parsedIdx=(typeof c.index==="number"||(typeof c.index==="string"&&c.index.trim()!==""))?Number(c.index):NaN;
    var safeIdx=Number.isInteger(parsedIdx)&&parsedIdx>=0?parsedIdx:idx;
    var idCls=c.identity==="agent"?"agent":"mole";
    var cls="cell";
    if(c.revealed) cls+=" "+idCls;
    if(c.revealed&&c.exhausted) cls+=" exhausted";
    if(S.selected===safeIdx) cls+=" selected";
    if(scopeSet[safeIdx]) cls+=" scoped";
    if(hintSet[safeIdx]) cls+=" hinted";
    html+='<button type="button" class="'+cls+'" role="gridcell" data-idx="'+esc(String(safeIdx))+'" aria-label="'+esc(c.coord+" "+c.callsign)+'">';
    html+='<div class="cell-top"><span>'+esc(c.coord)+'</span>';
    if(c.revealed){
      html+='<span class="tag '+idCls+'">'+esc(idCls==="agent"?t("agent"):t("mole"))+'</span>';
    }else{
      html+='<span>?</span>';
    }
    html+='</div><div class="cell-name">'+esc(c.callsign)+'</div>';
    if(c.revealed&&c.clue){
      html+='<div class="cell-clue">'+esc(c.clue.shortText)+'</div>';
    }
    html+='</button>';
  }
  gridEl.innerHTML=html;

  if(d.status==="playing"&&S.selected!==null){
    var target=board.cells[S.selected];
    if(target&&!target.revealed){
      confirmEl.hidden=false;
      confirmEl.innerHTML='<span>'+esc(t("classify")+": "+target.coord+" "+target.callsign)+'</span>'
        +'<div class="row">'
        +'<button type="button" class="btn btn-win btn-sm" data-guess="agent" '+(S.busy?"disabled":"")+'>'+esc(t("agent"))+'</button>'
        +'<button type="button" class="btn btn-danger btn-sm" data-guess="mole" '+(S.busy?"disabled":"")+'>'+esc(t("mole"))+'</button>'
        +'</div>';
    }else{
      confirmEl.hidden=true;
    }
  }else{
    confirmEl.hidden=true;
  }

  statusEl.textContent=S.msg||"";

  if(d.status==="won"||d.status==="lost"){
    outcomeEl.hidden=false;
    var title=d.status==="won"?t("won"):t("lost");
    var outHtml='<div class="row-between"><strong>'+esc(title)+' · '+esc(heartsStr(d.livesRemaining))+'</strong></div>';
    if(d.shareCard){
      outHtml+='<pre class="share-pre">'+esc(d.shareCard)+'</pre>';
    }
    outHtml+='<div class="row">';
    if(d.sparringCommitToken){
      outHtml+='<button type="button" class="btn btn-primary btn-sm" id="sparBtn">'+esc(t("challengeAi"))+'</button>';
    }
    if(d.shareCard){
      outHtml+='<button type="button" class="btn btn-secondary btn-sm" id="copyBtn">'+esc(t("copyShare"))+'</button>';
    }
    if(d.webUrl){
      outHtml+='<button type="button" class="btn btn-ghost btn-sm" id="webBtn">'+esc(t("playWeb"))+'</button>';
    }
    outHtml+='</div>';
    outcomeEl.innerHTML=outHtml;
    var sparBtn=document.getElementById("sparBtn");
    if(sparBtn) sparBtn.onclick=function(){
      bridge.sendMessage(t("sparPrompt")+" "+d.sparringCommitToken);
    };
    var copyBtn=document.getElementById("copyBtn");
    if(copyBtn) copyBtn.onclick=function(){
      if(navigator.clipboard&&navigator.clipboard.writeText){
        navigator.clipboard.writeText(d.shareCard).catch(function(){});
      }
      copyBtn.textContent=t("copied");
    };
    var webBtn=document.getElementById("webBtn");
    if(webBtn) webBtn.onclick=function(){bridge.openLink(d.webUrl);};
  }else{
    outcomeEl.hidden=true;
  }
}

document.getElementById("grid").addEventListener("click",function(ev){
  var btn=ev.target.closest("button[data-idx]");
  if(!btn||!S.data||!S.data.board) return;
  var idx=Number(btn.getAttribute("data-idx"));
  var cell=S.data.board.cells[idx];
  if(!cell) return;
  if(cell.revealed){
    S.activeClue=S.activeClue===idx?null:idx;
    if(S.hintCells.indexOf(idx)===-1) S.hintCells=[];
  }else if(S.data.status==="playing"){
    S.selected=S.selected===idx?null:idx;
  }
  render();
});

document.getElementById("grid").addEventListener("keydown",function(ev){
  if(!S.data||!S.data.board) return;
  var btn=ev.target.closest("button[data-idx]");
  if(!btn) return;
  var idx=Number(btn.getAttribute("data-idx"));
  var cols=S.data.board.cols;
  var total=S.data.board.cells.length;
  var next=null;
  if(ev.key==="ArrowRight") next=(idx+1)%total;
  else if(ev.key==="ArrowLeft") next=(idx-1+total)%total;
  else if(ev.key==="ArrowDown") next=(idx+cols)%total;
  else if(ev.key==="ArrowUp") next=(idx-cols+total)%total;
  if(next!==null){
    ev.preventDefault();
    var target=document.querySelector('button[data-idx="'+next+'"]');
    if(target) target.focus();
  }
});

document.getElementById("confirmBar").addEventListener("click",function(ev){
  var btn=ev.target.closest("button[data-guess]");
  if(!btn||S.busy||!S.data||S.selected===null) return;
  var guess=btn.getAttribute("data-guess");
  S.busy=true;
  render();
  bridge.callTool("beatai_app_daily_move",{sessionToken:S.data.sessionToken,cellIndex:S.selected,guess:guess})
    .then(function(res){
      S.busy=false;
      var sc=res&&res.structuredContent;
      if(sc){
        S.data=Object.assign({},S.data,sc);
        S.selected=null;
        S.hintCells=[];
        if(sc.activeClueCell!==undefined) S.activeClue=sc.activeClueCell;
        S.msg=sc.outcome==="correct"?t("correct"):sc.outcome==="unforced"?t("unforced"):t("wrong");
        bridge.saveViewState({v:1,data:S.data});
      }
      render();
    })
    .catch(function(){S.busy=false;render();});
});

document.getElementById("hintBtn").addEventListener("click",function(){
  if(S.busy||!S.data||S.data.status!=="playing") return;
  S.busy=true;
  render();
  bridge.callTool("beatai_app_daily_hint",{sessionToken:S.data.sessionToken})
    .then(function(res){
      S.busy=false;
      var sc=res&&res.structuredContent;
      if(sc){
        S.data=Object.assign({},S.data,{sessionToken:sc.sessionToken,hintsUsed:sc.hintsUsed});
        if(sc.hint&&Array.isArray(sc.hint.hintClueCells)){
          S.hintCells=sc.hint.hintClueCells;
          S.activeClue=sc.hint.hintClueCells[0]!==undefined?sc.hint.hintClueCells[0]:S.activeClue;
          S.msg=sc.hint.message||"";
        }
        bridge.saveViewState({v:1,data:S.data});
      }
      render();
    })
    .catch(function(){S.busy=false;render();});
});

document.getElementById("modeBtn").addEventListener("click",function(){
  bridge.toggleDisplayMode().then(render);
});

bridge.init("beatai-daily-mole",{
  onToolResult:function(res){
    var sc=res&&res.structuredContent;
    if(sc&&sc.board){
      S.data=sc;
      S.selected=null;
      S.hintCells=[];
      S.activeClue=sc.activeClueCell!==undefined?sc.activeClueCell:null;
      S.msg="";
      bridge.saveViewState({v:1,data:S.data});
      render();
    }
  },
  onRestoreState:function(st){
    if(st&&st.data&&st.data.board){
      S.data=st.data;
      S.activeClue=st.data.activeClueCell!==undefined?st.data.activeClueCell:null;
      render();
    }
  },
  onHostContextChanged:function(){render();}
});
render();
})();
</script>
</body>
</html>`;
}
