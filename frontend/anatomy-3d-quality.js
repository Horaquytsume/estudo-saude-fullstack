(function(w){
  'use strict';
  var THREE=w.THREE;if(!THREE)return;
  function smoothSTLGeometry(source){
    var p=source&&source.attributes&&source.attributes.position;
    if(!p||p.count>450000){if(source&&!source.attributes.normal)source.computeVertexNormals();return source;}
    var vertices=[],indices=[],map=Object.create(null),precision=100000;
    for(var i=0;i<p.count;i++){
      var x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      var key=Math.round(x*precision)+','+Math.round(y*precision)+','+Math.round(z*precision);
      var index=map[key];
      if(index===undefined){index=vertices.length/3;map[key]=index;vertices.push(x,y,z);}
      indices.push(index);
    }
    var geometry=new THREE.BufferGeometry();
    geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setIndex(indices);geometry.computeVertexNormals();geometry.computeBoundingSphere();
    if(source.dispose)source.dispose();
    return geometry;
  }
  function configureRenderer(renderer){
    renderer.setPixelRatio(Math.min(w.devicePixelRatio||1,1.5));
    if(THREE.ACESFilmicToneMapping!==undefined){renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;}
    if(THREE.sRGBEncoding!==undefined)renderer.outputEncoding=THREE.sRGBEncoding;
  }
  function addStudioLighting(scene){
    scene.add(new THREE.HemisphereLight(0xf4f8ff,0x33485a,1.12));
    var key=new THREE.DirectionalLight(0xfff4e8,1.65);key.position.set(4,6,8);scene.add(key);
    var fill=new THREE.DirectionalLight(0x8bcbd8,.72);fill.position.set(-5,1,3);scene.add(fill);
    var rim=new THREE.DirectionalLight(0xc6dfff,.65);rim.position.set(0,3,-6);scene.add(rim);
  }
  function organMaterial(color){return new THREE.MeshPhysicalMaterial({color:color,roughness:.56,metalness:0,clearcoat:.1,clearcoatRoughness:.8,side:THREE.DoubleSide});}
  function bodyMaterial(){return new THREE.MeshPhysicalMaterial({color:0xc58c7e,transparent:true,opacity:.1,depthWrite:false,roughness:.78,side:THREE.DoubleSide});}
  w.JWB3DQuality={smoothSTLGeometry:smoothSTLGeometry,configureRenderer:configureRenderer,addStudioLighting:addStudioLighting,organMaterial:organMaterial,bodyMaterial:bodyMaterial};
})(window);