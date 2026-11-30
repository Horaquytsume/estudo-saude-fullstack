(function(){
  "use strict";
  var widget, toggle, panel, title, copy, lastSection="";
  var nurse='<svg viewBox="0 0 48 48" aria-hidden="true" focusable="false"><circle cx="24" cy="24" r="23" fill="#d9dde3"/><path d="M13 18c0-7 5-12 11-12s11 5 11 12v3H13z" fill="#fff" stroke="#30343a" stroke-width="1.5"/><path d="M20 13h8m-4-4v8" stroke="#30343a" stroke-width="2.2" stroke-linecap="round"/><path d="M15 22c0-5 4-9 9-9s9 4 9 9v5a9 9 0 0 1-18 0z" fill="#e6c6b6" stroke="#30343a" stroke-width="1.5"/><path d="M13 43c0-8 5-12 11-12s11 4 11 12" fill="#fff" stroke="#30343a" stroke-width="1.8"/><path d="M24 34v8m-4-4h8" stroke="#626872" stroke-width="1.5"/></svg>';
  function pageKey(){return (location.pathname.split("/").pop()||"index.html").toLowerCase()}
  function context(){
    var file=pageKey(), section=(typeof window.tab==="string"?window.tab:"");
    if(file==="atlas.html")return {key:"atlas",title:"Atlas de órgãos 3D",text:"Gire o modelo com o mouse ou o toque e selecione uma estrutura para ver detalhes. Use a lista de estruturas quando precisar de uma alternativa ao modelo. A representação é esquemática e educativa."};
    if(file==="atlas-ossos.html")return {key:"bones",title:"Atlas ósseo",text:"Explore os grupos ósseos pelo modelo e pelos controles/lista disponíveis; a visualização é aproximada. Se o controle de rotação estiver ativo, arraste com cuidado para girar. O desenho não serve para avaliar lesões."};
    if(file==="atlas-ossos-detalhado.html")return {key:"bones-detailed",title:"Malha óssea detalhada",text:"Aguarde o carregamento do modelo e use os controles da própria página para girar ou aproximar. A malha é uma referência visual e não identifica cada osso nem substitui avaliação clínica."};
    if(file==="atlas-animado-3d.html")return {key:"organs-3d",title:"Órgãos em movimento 3D",text:"Use os controles desta tela para selecionar estruturas, girar e pausar ou ajustar a animação. Os movimentos são ilustrações simplificadas, não representam medições nem fisiologia clínica em tempo real."};
    if(file==="atlas-cardiorrespiratorio.html")return {key:"simulation",title:"Simulações didáticas",text:"Ajuste os controles da simulação e observe como o diagrama muda. As animações ajudam a estudar conceitos; não monitoram uma pessoa, não diagnosticam e não orientam tratamento."};
    if(section==="ana")return {key:"body",title:"Corpo interativo",text:"Alterne entre órgãos e esqueleto, gire o modelo e escolha uma estrutura na lista. Toque/clique duas vezes em uma estrutura selecionada para ver sua função. O corpo é um esquema aproximado."};
    if(section==="bones")return {key:"bones-menu",title:"Esqueletos",text:"Escolha entre o atlas esquemático e o modelo detalhado. As opções abrem páginas separadas; os modelos são referências de estudo e não ferramentas de avaliação."};
    if(section==="sims")return {key:"sim-menu",title:"Simulações",text:"Abra uma simulação por vez e teste seus controles. Observe o que muda no desenho; os cenários são fictícios e não medem nem predizem o estado de pacientes."};
    if(section==="med")return {key:"medicines",title:"Guia de medicamentos",text:"Pesquise pelo nome ou princípio ativo e confira as fontes oficiais atuais. O guia é resumido e educativo: não informa o que você deve tomar, nem substitui bula, prescrição ou profissional habilitado."};
    if(section==="sim")return {key:"procedures",title:"Exercícios de procedimentos",text:"Escolha um exercício e organize a sequência de passos para estudar. É uma atividade didática, não treinamento prático nem autorização para executar procedimentos; siga orientação e protocolos vigentes."};
    if(section==="ai")return {key:"ai",title:"Assistente IA",text:"O assistente depende de um backend Node publicado e configurado nesta tela. Sem um backend disponível, ele não responde. Evite enviar dados pessoais ou de pacientes; as respostas podem conter erros e não são orientação clínica."};
    return {key:"menu",title:"Como usar o app",text:"Escolha um módulo nos botões ou nos cartões. Corpo e atlas permitem explorar modelos; simulações e procedimentos são exercícios educativos; o guia de medicamentos é apenas informativo."};
  }
  function paint(){if(!title||!copy)return;var c=context();title.textContent=c.title;copy.textContent=c.text;}
  function close(){if(!panel||panel.hidden)return;panel.hidden=true;toggle.setAttribute("aria-expanded","false");toggle.focus({preventScroll:true});}
  function mount(){
    if(document.getElementById("study-guide"))return;
    if(/^atlas/.test(pageKey()))document.body.classList.add("guide-fullscreen");
    widget=document.createElement("aside");widget.id="study-guide";widget.innerHTML='<button id="study-guide-toggle" type="button" aria-expanded="false" aria-controls="study-guide-panel" aria-label="Abrir guia ilustrado de uso">'+nurse+'<span>Dicas</span></button><section id="study-guide-panel" aria-labelledby="study-guide-title" hidden><button id="study-guide-close" type="button" aria-label="Fechar dicas">×</button><h2 id="study-guide-title">Guia de uso</h2><p id="study-guide-copy" aria-live="polite"></p><p class="guide-disclaimer">Personagem ilustrativa, não profissional de saúde. Material para estudo.</p></section>';
    document.body.appendChild(widget);toggle=widget.querySelector("#study-guide-toggle");panel=widget.querySelector("#study-guide-panel");title=widget.querySelector("#study-guide-title");copy=widget.querySelector("#study-guide-copy");paint();
    toggle.addEventListener("click",function(){var open=panel.hidden;panel.hidden=!open;toggle.setAttribute("aria-expanded",String(open));if(open){paint();document.getElementById("study-guide-close").focus()}});
    document.getElementById("study-guide-close").addEventListener("click",close);
    document.addEventListener("keydown",function(e){if(e.key==="Escape"&&!panel.hidden){e.preventDefault();close()}});
    var nav=document.getElementById("nav");if(nav&&window.MutationObserver){new MutationObserver(function(){var c=context();if(c.key!==lastSection){lastSection=c.key;if(!panel.hidden){panel.hidden=true;toggle.setAttribute("aria-expanded","false")}paint()}}).observe(nav,{childList:true,subtree:true,attributes:true,attributeFilter:["class"]});}
    document.addEventListener("click",function(e){if(e.target.closest&&e.target.closest("#nav button")){window.setTimeout(function(){var c=context();if(c.key!==lastSection){lastSection=c.key;if(!panel.hidden){panel.hidden=true;toggle.setAttribute("aria-expanded","false")}paint()}},0)}});
    if(window.matchMedia){var reduce=window.matchMedia("(prefers-reduced-motion: reduce)");if(reduce.matches)document.documentElement.classList.add("guide-reduced-motion");}
  }
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",mount,{once:true});else mount();
})();
