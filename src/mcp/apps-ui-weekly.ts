import type { AppUiSharedKit } from "./apps-ui-daily.ts";

/**
 * Self-contained dark-first HTML5 MCP App view for Processo Trial + all 7 Weekly Challenges
 * (`ui://beatai/weekly-arena.html`). Zero external CDNs, zero cookies/storage, strict HTML escaping.
 */
export function renderWeeklyArenaAppHtml(shared: AppUiSharedKit): string {
  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>BeatAI — Weekly Arena</title>
<style>
${shared.css}
.card{background:var(--surface);border:1px solid var(--border);border-radius:14px;padding:14px;display:flex;flex-direction:column;gap:12px}
.well{background:var(--well);border:1px solid var(--border);border-radius:12px;padding:10px}
.grid-4{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
.tile{min-height:44px;padding:8px 6px;border-radius:10px;border:1px solid var(--border);background:var(--surface);color:var(--fg);font-weight:600;font-size:12px;cursor:pointer;text-align:center}
.tile.selected{border-color:var(--accent);background:var(--blue-soft);color:var(--blue-ink)}
.tile.solved{border-color:var(--green-border);background:var(--green-soft);color:var(--green-ink)}
.letter{min-height:48px;font-family:var(--mono);font-size:18px;font-weight:700;display:flex;align-items:center;justify-content:center;border-radius:10px;background:var(--surface);border:1px solid var(--border)}
.sudoku-grid{display:grid;grid-template-columns:repeat(9,minmax(0,1fr));gap:2px;background:var(--border-strong);padding:2px;border-radius:10px}
.sdk-cell{min-height:34px;border:0;background:var(--surface);color:var(--fg);font-family:var(--mono);font-size:14px;font-weight:600;cursor:pointer}
.sdk-cell.given{background:var(--well);color:var(--muted);cursor:default}
.sdk-cell.active{outline:2px solid var(--accent);background:var(--blue-soft)}
.circuit-grid{display:grid;gap:4px;background:var(--well);padding:8px;border-radius:12px;border:1px solid var(--border)}
.cir-cell{min-height:38px;border-radius:8px;border:1px solid var(--border);background:var(--surface);color:var(--fg);font-family:var(--mono);font-size:12px;font-weight:700;cursor:pointer}
.cir-cell.wall{background:#090a0d;color:var(--muted-subtle);cursor:default}
.cir-cell.visited{border-color:var(--accent);background:var(--blue-soft);color:var(--blue-ink)}
.input-row{display:flex;gap:8px;flex-wrap:wrap}
.text-in{flex:1;min-width:160px;min-height:44px;padding:8px 12px;border-radius:10px;border:1px solid var(--border-strong);background:var(--well);color:var(--fg);font-family:var(--mono);font-size:14px}
.step-item{padding:10px;border-radius:10px;border:1px solid var(--border);background:var(--well);cursor:pointer;text-align:left;color:var(--fg-2);font-size:13px}
.step-item.selected{border-color:var(--accent);background:var(--blue-soft);color:var(--fg)}
.chip{display:inline-flex;align-items:center;padding:4px 8px;border-radius:8px;background:var(--green-soft);border:1px solid var(--green-border);color:var(--green-ink);font-family:var(--mono);font-size:11px;font-weight:600}
.share-pre{font-family:var(--mono);font-size:12px;line-height:1.45;background:var(--well);border:1px solid var(--border);border-radius:10px;padding:10px;white-space:pre-wrap;color:var(--fg-2);margin:0}
</style>
</head>
<body>
<main class="shell">
  <header class="topbar">
    <div class="brand">
      ${shared.svg}
      <span class="brand-name">BeatAI</span>
      <span id="metaBadge" class="pill mono"></span>
    </div>
    <div class="hud">
      <button id="modeBtn" type="button" class="btn btn-ghost btn-sm" hidden></button>
    </div>
  </header>
  <section id="stage" class="card"></section>
  <section id="feedbackLine" class="status-line" aria-live="polite"></section>
  <section id="finishBar" class="card" hidden></section>
</main>
<script>
(function(){
${shared.bridgeJs}
var I18N={
  it:{waiting:"In attesa di una sfida settimanale o di un caso Processo...",submit:"Invia",check:"Verifica",simulate:"Simula ondate",undo:"Annulla",reset:"Reset",real:"REALE",fake:"FALSO",wager:"Puntata",conclusion:"Conclusione IA",playWeb:"Gioca in classifica su beat-ai.xyz",fullscreen:"Schermo intero",inline:"Compatto",won:"Sfida superata!",lost:"Sfida conclusa"},
  en:{waiting:"Waiting for a weekly challenge or Processo case...",submit:"Submit",check:"Check",simulate:"Simulate Waves",undo:"Undo",reset:"Reset",real:"REAL",fake:"FAKE",wager:"Wager",conclusion:"AI Conclusion",playWeb:"Play ranked on beat-ai.xyz",fullscreen:"Fullscreen",inline:"Inline",won:"Challenge solved!",lost:"Challenge finished"},
  fr:{waiting:"En attente d'un défi hebdomadaire ou d'un cas Processo...",submit:"Envoyer",check:"Vérifier",simulate:"Simuler",undo:"Annuler",reset:"Réinitialiser",real:"VRAI",fake:"FAUX",wager:"Mise",conclusion:"Conclusion IA",playWeb:"Jouer classé sur beat-ai.xyz",fullscreen:"Plein écran",inline:"Compact",won:"Défi réussi !",lost:"Défi terminé"},
  es:{waiting:"Esperando un reto semanal o un caso Processo...",submit:"Enviar",check:"Verificar",simulate:"Simular",undo:"Deshacer",reset:"Reiniciar",real:"REAL",fake:"FALSO",wager:"Apuesta",conclusion:"Conclusión IA",playWeb:"Jugar clasificado en beat-ai.xyz",fullscreen:"Pantalla completa",inline:"Compacto",won:"¡Reto superado!",lost:"Reto finalizado"}
};
var S={data:null,status:"playing",feedback:"",shareCard:null,busy:false,selWords:[],selStep:null,selTrap:null,sdkCells:null,sdkSel:null,cirPath:[],fwTowers:{},wager:1,solvedGroups:[],foundWords:[]};
function loc(){var l=S.data&&S.data.locale;return I18N[l]?l:"it";}
function t(k){return I18N[loc()][k]||I18N.it[k]||k;}
function initCirPath(sc){
  if(!sc||sc.game!=="circuit-path"||!sc.round||!Array.isArray(sc.round.checkpoints)||sc.round.checkpoints.length===0) return [];
  var first=null;
  for(var i=0;i<sc.round.checkpoints.length;i++){
    if(sc.round.checkpoints[i]&&sc.round.checkpoints[i].order===1){first=sc.round.checkpoints[i];break;}
  }
  return [first||sc.round.checkpoints[0]];
}
function persistState(){
  bridge.saveViewState({
    v:1,
    data:S.data,
    status:S.status,
    feedback:S.feedback,
    shareCard:S.shareCard,
    solvedGroups:S.solvedGroups,
    foundWords:S.foundWords,
    sdkCells:S.sdkCells,
    cirPath:S.cirPath,
    fwTowers:S.fwTowers
  });
}

function runAction(action,payload){
  if(S.busy||S.status!=="playing"||!S.data||!S.data.sessionToken) return;
  S.busy=true;
  render();
  bridge.callTool("beatai_app_weekly_action",{sessionToken:S.data.sessionToken,action:action,payload:payload})
    .then(function(res){
      S.busy=false;
      var sc=res&&res.structuredContent;
      if(sc){
        S.data.sessionToken=sc.sessionToken||S.data.sessionToken;
        S.status=sc.status||S.status;
        S.feedback=sc.feedback||"";
        if(sc.shareCard) S.shareCard=sc.shareCard;
        if(sc.state){
          if(S.data.kind==="trial"){
            S.data.stepIndex=sc.state.stepIndex;
            S.data.score=sc.state.score;
            S.data.streak=sc.state.streak;
            if(sc.state.nextStep) S.data.currentStep=sc.state.nextStep;
          }
          if(Array.isArray(sc.state.solvedGroups)){S.solvedGroups=sc.state.solvedGroups;S.selWords=[];}
          if(Array.isArray(sc.state.foundWords)){S.foundWords=sc.state.foundWords;}
          if(Array.isArray(sc.state.cells)){S.sdkCells=sc.state.cells;}
          if(Array.isArray(sc.state.path)){S.cirPath=sc.state.path;}
          if(Array.isArray(sc.state.placedTowers)){
            var map={};
            for(var i=0;i<sc.state.placedTowers.length;i++) map[sc.state.placedTowers[i].slotId]=sc.state.placedTowers[i].towerType;
            S.fwTowers=map;
          }
        }
        persistState();
      }
      render();
    })
    .catch(function(){S.busy=false;render();});
}

function renderTrial(stage,d){
  var st=d.currentStep;
  var totalSteps=d.totalSteps||5;
  var shownStep=Math.min((d.stepIndex||0)+1,totalSteps);
  var html='<div class="row-between"><strong>'+esc(d.code+" · "+d.title)+'</strong><span class="pill mono">'+esc(shownStep+"/"+totalSteps+" · "+(d.score||0)+"pt")+'</span></div>';
  if(!st||S.status!=="playing"){
    html+='<div class="muted">'+esc(d.tagline||"")+'</div>';
    stage.innerHTML=html;
    return;
  }
  var dis=S.busy?" disabled":"";
  if(st.kind==="inspect"){
    html+='<div class="well"><strong>'+esc(st.headline)+'</strong></div>';
    for(var i=0;i<st.lines.length;i++){
      var ln=st.lines[i];
      html+='<button type="button" class="step-item" data-trial-choice="'+esc(ln.id)+'"'+dis+'><strong>'+esc(ln.id)+':</strong> '+esc(ln.text)+'</button>';
    }
  }else{
    html+='<div class="well"><div>'+esc(st.claim)+'</div></div>';
    if(st.kind==="boss-wager"){
      html+='<div class="row"><span class="muted">'+esc(t("wager"))+':</span>';
      [1,2,3].forEach(function(w){
        html+='<button type="button" class="btn btn-sm '+(S.wager===w?"btn-amber":"btn-secondary")+'" data-wager="'+w+'"'+dis+'>'+w+'×</button>';
      });
      html+='</div>';
    }
    html+='<div class="row">'
      +'<button type="button" class="btn btn-win" data-trial-choice="R"'+dis+'>'+esc(t("real"))+'</button>'
      +'<button type="button" class="btn btn-danger" data-trial-choice="F"'+dis+'>'+esc(t("fake"))+'</button>'
      +'</div>';
  }
  stage.innerHTML=html;
  stage.querySelectorAll("[data-wager]").forEach(function(el){
    el.onclick=function(){if(S.busy) return;S.wager=Number(el.getAttribute("data-wager"));render();};
  });
  stage.querySelectorAll("[data-trial-choice]").forEach(function(el){
    el.onclick=function(){runAction("submit_trial_choice",{choiceId:el.getAttribute("data-trial-choice"),wager:S.wager});};
  });
}

function renderWeekly(stage,d){
  var g=d.game;
  var r=d.round||{};
  var locked=S.status!=="playing"||S.busy;
  var dis=locked?" disabled":"";
  if(g==="sequence"){
    var seqItems=r.items||[];
    var seqText=seqItems.join("  →  ")+(seqItems.indexOf("?")<0?"  →  ?":"");
    stage.innerHTML='<div>'+esc(r.prompt||"")+'</div>'
      +'<div class="well mono">'+esc(seqText)+'</div>'
      +'<div class="input-row"><input id="seqIn" class="text-in" placeholder="?"'+dis+' /><button id="seqBtn" type="button" class="btn btn-primary"'+dis+'>'+esc(t("submit"))+'</button></div>';
    document.getElementById("seqBtn").onclick=function(){
      if(locked) return;
      var v=(document.getElementById("seqIn").value||"").trim();
      if(v) runAction("submit_sequence",{answer:v});
    };
    return;
  }
  if(g==="connections"){
    var solvedWords={};
    var html="";
    for(var s=0;s<S.solvedGroups.length;s++){
      var sg=S.solvedGroups[s];
      html+='<div class="well"><strong>'+esc(sg.category)+'</strong>: '+esc((sg.words||[]).join(", "))+'</div>';
      for(var k=0;k<(sg.words||[]).length;k++) solvedWords[sg.words[k].toUpperCase()]=true;
    }
    html+='<div class="grid-4">';
    (r.words||[]).forEach(function(w){
      var up=w.toUpperCase();
      if(solvedWords[up]) return;
      var sel=S.selWords.indexOf(w)>=0;
      html+='<button type="button" class="tile'+(sel?" selected":"")+'" data-word="'+esc(w)+'"'+dis+'>'+esc(w)+'</button>';
    });
    html+='</div><div class="row"><button id="connBtn" type="button" class="btn btn-primary" '+(locked||S.selWords.length!==4?"disabled":"")+'>'+esc(t("submit"))+' ('+S.selWords.length+'/4)</button></div>';
    stage.innerHTML=html;
    stage.querySelectorAll("[data-word]").forEach(function(el){
      el.onclick=function(){
        if(locked) return;
        var w=el.getAttribute("data-word");
        var idx=S.selWords.indexOf(w);
        if(idx>=0) S.selWords.splice(idx,1);
        else if(S.selWords.length<4) S.selWords.push(w);
        render();
      };
    });
    document.getElementById("connBtn").onclick=function(){if(!locked) runAction("submit_connections",{words:S.selWords.slice()});};
    return;
  }
  if(g==="ai-reasoning-error"){
    var html='<strong>'+esc(r.title||"")+'</strong><div class="muted">'+esc(r.scenario||"")+'</div>';
    (r.steps||[]).forEach(function(st,idx){
      var stepNum=Number.isInteger(st.index)&&st.index>=1?st.index:(idx+1);
      html+='<button type="button" class="step-item'+(S.selStep===stepNum?" selected":"")+'" data-step="'+stepNum+'"'+dis+'><strong>'+esc(st.label||("#"+stepNum))+':</strong> '+esc(st.text||"")+'</button>';
    });
    if(r.aiConclusion){
      html+='<div class="well"><strong>'+esc(t("conclusion"))+':</strong> '+esc(r.aiConclusion)+'</div>';
    }
    html+='<div class="row">';
    (r.trapChoices||[]).forEach(function(ch){
      html+='<button type="button" class="btn btn-sm '+(S.selTrap===ch?"btn-amber":"btn-secondary")+'" data-trap="'+esc(ch)+'"'+dis+'>'+esc(ch)+'</button>';
    });
    html+='</div><button id="reasBtn" type="button" class="btn btn-primary" '+(locked||S.selStep===null||!S.selTrap?"disabled":"")+'>'+esc(t("submit"))+'</button>';
    stage.innerHTML=html;
    stage.querySelectorAll("[data-step]").forEach(function(el){el.onclick=function(){if(locked) return;S.selStep=Number(el.getAttribute("data-step"));render();};});
    stage.querySelectorAll("[data-trap]").forEach(function(el){el.onclick=function(){if(locked) return;S.selTrap=el.getAttribute("data-trap");render();};});
    document.getElementById("reasBtn").onclick=function(){if(!locked) runAction("submit_reasoning",{stepIndex:S.selStep,choice:S.selTrap});};
    return;
  }
  if(g==="word-grid"){
    var html='<div class="grid-4 well">';
    (r.grid||[]).forEach(function(row){
      row.forEach(function(ch){html+='<div class="letter">'+esc(ch)+'</div>';});
    });
    html+='</div><div class="input-row"><input id="wgIn" class="text-in" placeholder="WORD"'+dis+' /><button id="wgBtn" type="button" class="btn btn-primary"'+dis+'>'+esc(t("submit"))+'</button></div>';
    if(S.foundWords.length>0){
      html+='<div class="row">'+S.foundWords.map(function(w){return '<span class="chip">'+esc(w)+'</span>';}).join("")+'</div>';
    }
    stage.innerHTML=html;
    document.getElementById("wgBtn").onclick=function(){
      if(locked) return;
      var v=(document.getElementById("wgIn").value||"").trim();
      if(v) runAction("submit_word",{word:v});
    };
    return;
  }
  if(g==="sudoku"){
    var givens=r.givens||[];
    var cells=S.sdkCells||givens.map(function(row){return row.slice();});
    var html='<div class="sudoku-grid">';
    for(var rr=0;rr<9;rr++){
      for(var cc=0;cc<9;cc++){
        var isG=givens[rr]&&givens[rr][cc]!==0;
        var val=cells[rr]&&cells[rr][cc]?String(cells[rr][cc]):"";
        var act=S.sdkSel&&S.sdkSel[0]===rr&&S.sdkSel[1]===cc;
        html+='<button type="button" class="sdk-cell'+(isG?" given":"")+(act?" active":"")+'" data-r="'+rr+'" data-c="'+cc+'" '+(isG||locked?"disabled":"")+'>'+esc(val)+'</button>';
      }
    }
    html+='</div><div class="row">';
    for(var dig=1;dig<=9;dig++){
      html+='<button type="button" class="btn btn-secondary btn-sm" data-dig="'+dig+'"'+dis+'>'+dig+'</button>';
    }
    html+='<button type="button" class="btn btn-ghost btn-sm" data-dig="0"'+dis+'>×</button>';
    html+='<button id="sdkCheck" type="button" class="btn btn-primary btn-sm"'+dis+'>'+esc(t("check"))+'</button></div>';
    stage.innerHTML=html;
    stage.querySelectorAll(".sdk-cell").forEach(function(el){
      el.onclick=function(){if(locked) return;S.sdkSel=[Number(el.getAttribute("data-r")),Number(el.getAttribute("data-c"))];render();};
    });
    stage.querySelectorAll("[data-dig]").forEach(function(el){
      el.onclick=function(){
        if(locked||!S.sdkSel) return;
        runAction("enter_digit",{row:S.sdkSel[0],col:S.sdkSel[1],digit:Number(el.getAttribute("data-dig"))});
      };
    });
    document.getElementById("sdkCheck").onclick=function(){if(!locked) runAction("check_sudoku",{grid:cells});};
    return;
  }
  if(g==="circuit-path"){
    var w=Math.max(1,Math.min(12,Number(r.width)||5));
    var h=Math.max(1,Math.min(12,Number(r.height)||5));
    var wallMap={},cpMap={},visMap={};
    (r.walls||[]).forEach(function(x){wallMap[x.row+","+x.col]=true;});
    (r.checkpoints||[]).forEach(function(x){cpMap[x.row+","+x.col]=x.order;});
    S.cirPath.forEach(function(x){visMap[x.row+","+x.col]=true;});
    var html='<div class="circuit-grid" style="grid-template-columns:repeat('+w+',minmax(0,1fr))">';
    for(var cr=0;cr<h;cr++){
      for(var cc=0;cc<w;cc++){
        var k=cr+","+cc;
        var isW=!!wallMap[k];
        var lbl=isW?"#":(cpMap[k]!==undefined?String(cpMap[k]):"·");
        html+='<button type="button" class="cir-cell'+(isW?" wall":"")+(visMap[k]?" visited":"")+'" data-cr="'+cr+'" data-cc="'+cc+'" '+(isW||locked?"disabled":"")+'>'+esc(lbl)+'</button>';
      }
    }
    html+='</div><div class="row">'
      +'<button id="cirUndo" type="button" class="btn btn-secondary btn-sm"'+dis+'>'+esc(t("undo"))+'</button>'
      +'<button id="cirReset" type="button" class="btn btn-ghost btn-sm"'+dis+'>'+esc(t("reset"))+'</button>'
      +'</div>';
    stage.innerHTML=html;
    stage.querySelectorAll(".cir-cell").forEach(function(el){
      el.onclick=function(){if(!locked) runAction("step_cell",{row:Number(el.getAttribute("data-cr")),col:Number(el.getAttribute("data-cc"))});};
    });
    document.getElementById("cirUndo").onclick=function(){if(!locked) runAction("undo",{});};
    document.getElementById("cirReset").onclick=function(){if(!locked) runAction("reset",{});};
    return;
  }
  if(g==="firewall-defense"){
    var lv=r.level||{};
    var slots=lv.buildSlots||[];
    var allowed=lv.allowedTowers||["laser","slow","emp"];
    var html='<div class="row-between"><strong>'+esc(lv.name||"Firewall Defense")+'</strong><span class="pill mono">Budget: '+esc(String(lv.budget||0))+'</span></div><div class="grid-4">';
    slots.forEach(function(sl){
      var placed=S.fwTowers[sl.id]||"";
      html+='<button type="button" class="tile'+(placed?" selected":"")+'" data-slot="'+esc(sl.id)+'"'+dis+'>'+esc(sl.id+(placed?": "+placed:""))+'</button>';
    });
    html+='</div><div class="row"><button id="fwSim" type="button" class="btn btn-primary"'+dis+'>'+esc(t("simulate"))+'</button><button id="fwClr" type="button" class="btn btn-ghost btn-sm"'+dis+'>'+esc(t("reset"))+'</button></div>';
    stage.innerHTML=html;
    stage.querySelectorAll("[data-slot]").forEach(function(el){
      el.onclick=function(){
        if(locked) return;
        var sid=el.getAttribute("data-slot");
        var cur=S.fwTowers[sid]||"";
        var idx=allowed.indexOf(cur);
        if(idx<0) runAction("place_tower",{slotId:sid,towerType:allowed[0]});
        else if(idx+1<allowed.length) runAction("place_tower",{slotId:sid,towerType:allowed[idx+1]});
        else runAction("remove_tower",{slotId:sid});
      };
    });
    document.getElementById("fwSim").onclick=function(){if(!locked) runAction("simulate_firewall",{});};
    document.getElementById("fwClr").onclick=function(){if(!locked) runAction("clear_towers",{});};
  }
}

function render(){
  var stage=document.getElementById("stage");
  var badge=document.getElementById("metaBadge");
  var fb=document.getElementById("feedbackLine");
  var fin=document.getElementById("finishBar");
  var modeBtn=document.getElementById("modeBtn");

  if(bridge.canToggleDisplay()){
    modeBtn.hidden=false;
    modeBtn.textContent=bridge.displayMode==="fullscreen"?t("inline"):t("fullscreen");
  }
  if(!S.data){
    stage.textContent=t("waiting");
    fin.hidden=true;
    return;
  }
  badge.textContent=S.data.kind==="trial"?("Processo "+S.data.code):(S.data.game+" · "+S.data.level);
  if(S.data.kind==="trial") renderTrial(stage,S.data);
  else renderWeekly(stage,S.data);

  fb.textContent=S.feedback||"";
  if(S.status==="won"||S.status==="lost"){
    fin.hidden=false;
    var outHtml='<strong>'+esc(S.status==="won"?t("won"):t("lost"))+'</strong>';
    if(S.shareCard) outHtml+='<pre class="share-pre">'+esc(S.shareCard)+'</pre>';
    if(S.data.webUrl) outHtml+='<div class="row"><button id="webCta" type="button" class="btn btn-primary btn-sm">'+esc(t("playWeb"))+'</button></div>';
    fin.innerHTML=outHtml;
    var cta=document.getElementById("webCta");
    if(cta) cta.onclick=function(){bridge.openLink(S.data.webUrl);};
  }else{
    fin.hidden=true;
  }
}

document.getElementById("modeBtn").addEventListener("click",function(){
  bridge.toggleDisplayMode().then(render);
});

bridge.init("beatai-weekly-arena",{
  onToolResult:function(res){
    var sc=res&&res.structuredContent;
    if(sc&&(sc.kind==="trial"||sc.kind==="weekly")){
      S.data=sc;
      S.status="playing";
      S.feedback="";
      S.shareCard=null;
      S.selWords=[];S.selStep=null;S.selTrap=null;S.solvedGroups=[];S.foundWords=[];S.fwTowers={};
      S.sdkCells=sc.game==="sudoku"&&sc.round?sc.round.givens.map(function(r){return r.slice();}):null;
      S.cirPath=initCirPath(sc);
      persistState();
      render();
    }
  },
  onRestoreState:function(st){
    if(st&&st.data){
      S.data=st.data;
      S.status=st.status||"playing";
      S.feedback=st.feedback||"";
      S.shareCard=st.shareCard||null;
      S.solvedGroups=Array.isArray(st.solvedGroups)?st.solvedGroups:[];
      S.foundWords=Array.isArray(st.foundWords)?st.foundWords:[];
      S.sdkCells=Array.isArray(st.sdkCells)?st.sdkCells:(st.data.game==="sudoku"&&st.data.round&&st.data.round.givens?st.data.round.givens.map(function(r){return r.slice();}):null);
      S.cirPath=Array.isArray(st.cirPath)?st.cirPath:initCirPath(st.data);
      S.fwTowers=st.fwTowers&&typeof st.fwTowers==="object"&&!Array.isArray(st.fwTowers)?st.fwTowers:{};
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
