(function(){
  'use strict';
  var input=document.getElementById('module-search');
  if(!input)return;
  var clear=document.getElementById('clear-module-search');
  var status=document.getElementById('module-search-status');
  var empty=document.getElementById('module-empty');
  var cards=Array.prototype.slice.call(document.querySelectorAll('#explore .menu-tile'));
  var groups=Array.prototype.slice.call(document.querySelectorAll('#explore .menu-group'));
  var recent=document.getElementById('recent-modules');
  var recentGrid=document.getElementById('recent-grid');
  var key='jwb-learning-body-recent-v2';
  function norm(s){return String(s||'').toLocaleLowerCase('pt-BR').normalize('NFD').replace(/[\u0300-\u036f]/g,'');}
  function read(){try{var x=JSON.parse(localStorage.getItem(key)||'[]');return Array.isArray(x)?x.slice(0,5):[]}catch(_){return[]}}
  function save(item){if(!item||typeof item.href!=='string'||!item.href)return;try{var x=read().filter(function(v){return v.href!==item.href});x.unshift(item);localStorage.setItem(key,JSON.stringify(x.slice(0,5)))}catch(_){}}
  function renderRecent(){
    if(!recent||!recentGrid)return;
    var list=read();recent.hidden=!list.length;recentGrid.textContent='';
    list.forEach(function(item){var a=document.createElement('a');a.href=item.href;a.textContent=item.title;a.addEventListener('click',function(){save(item)});recentGrid.appendChild(a)});
  }
  function apply(){
    var q=norm(input.value.trim()),shown=0;
    cards.forEach(function(card){var match=!q||norm(card.textContent).indexOf(q)!==-1;card.hidden=!match;if(match)shown++});
    groups.forEach(function(group){group.hidden=!!q&&!Array.prototype.some.call(group.querySelectorAll('.menu-tile'),function(card){return !card.hidden})});
    if(status)status.textContent=q?(shown+' conteúdo(s) encontrado(s).'):'Dica: use Ctrl + K ou / para buscar um módulo.';
    if(clear)clear.hidden=!q;
    if(empty)empty.classList.toggle('visible',!!q&&!shown);
  }
  cards.forEach(function(card){card.addEventListener('click',function(){var title=card.querySelector('strong');save({title:title?title.textContent.trim():card.textContent.trim(),href:card.getAttribute('href')});})});
  input.addEventListener('input',apply);
  if(clear)clear.addEventListener('click',function(){input.value='';apply();input.focus()});
  document.addEventListener('keydown',function(e){var target=e.target,typing=target&&/INPUT|TEXTAREA|SELECT/.test(target.tagName);if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'||e.key==='/'&&!typing){e.preventDefault();input.focus()}else if(e.key==='Escape'&&document.activeElement===input){input.value='';apply();input.blur()}});
  renderRecent();apply();
})();