/* Visualizador Sketchfab com API (camadas, câmera). Se a API falhar, o iframe continua funcionando. */
(function(){
const UID='c322935b52674bc2b35a0a1ce0d925f7';
const frame=document.getElementById('sk'),st=document.getElementById('skStatus');
const bReset=document.getElementById('camReset'),bLayers=document.getElementById('layersBtn'),bAll=document.getElementById('showAll'),box=document.getElementById('layers');
function fallback(msg){frame.src='https://sketchfab.com/models/'+UID+'/embed?autostart=1&ui_theme=dark';st.textContent=msg}
function load(){
 const s=document.createElement('script');
 s.src='https://static.sketchfab.com/api/sketchfab-viewer-1.12.1.js';
 s.onerror=()=>fallback('Visualizador básico carregado (a API de camadas não está disponível agora).');
 s.onload=start;document.head.appendChild(s);
 setTimeout(()=>{if(!window.Sketchfab&&!frame.src)fallback('Conexão lenta: usando o visualizador básico.')},8000);
}
function start(){
 const client=new Sketchfab(frame);
 client.init(UID,{
  autostart:1,ui_theme:'dark',ui_infos:0,ui_watermark:0,ui_stop:0,preload:1,
  error:()=>fallback('Não foi possível iniciar a API; usando o visualizador básico. Verifique a internet.'),
  success:function(api){
   api.start();
   api.addEventListener('viewerready',function(){
    st.textContent='Modelo pronto. Arraste para girar.';
    bReset.disabled=bLayers.disabled=bAll.disabled=false;
    let home=null;api.getCameraLookAt((e,c)=>{if(!e)home=c});
    bReset.onclick=()=>{if(home)api.setCameraLookAt(home.position,home.target,1.2);else api.recenterCamera&&api.recenterCamera()};
    api.getNodeMap(function(err,nodes){
     if(err){st.textContent='Modelo pronto (lista de camadas indisponível).';bLayers.disabled=bAll.disabled=true;return}
     const items=[],seen={};
     Object.keys(nodes).forEach(k=>{const n=nodes[k];if(n.type==='Geometry'&&n.name&&!seen[n.name]){seen[n.name]=1;items.push({id:n.instanceID,name:n.name})}});
     items.sort((a,b)=>a.name.localeCompare(b.name,'pt'));
     if(!items.length){bLayers.disabled=bAll.disabled=true;return}
     items.slice(0,60).forEach(it=>{
      const l=document.createElement('label'),c=document.createElement('input');
      c.type='checkbox';c.checked=true;
      c.onchange=()=>c.checked?api.show(it.id):api.hide(it.id);
      l.appendChild(c);l.appendChild(document.createTextNode(it.name));box.appendChild(l);
     });
     bLayers.onclick=()=>{const o=box.style.display==='block';box.style.display=o?'none':'block';bLayers.setAttribute('aria-expanded',String(!o))};
     bAll.onclick=()=>{box.querySelectorAll('input').forEach((c,i)=>{c.checked=true;api.show(items[i].id)})};
    });
   });
  }
 });
}
load();
})();
