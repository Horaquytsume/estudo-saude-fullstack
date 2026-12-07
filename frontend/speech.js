/* Nome das estruturas por síntese de voz local do navegador. Não baixa nem grava áudio. */
(function (global) {
  'use strict';

  var supported = typeof global.speechSynthesis !== 'undefined' &&
    typeof global.SpeechSynthesisUtterance === 'function';
  var status;
  var currentUtterance = null;

  function liveStatus() {
    if (status) return status;
    status = document.createElement('span');
    status.className = 'speech-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.style.position = 'absolute';
    status.style.width = '1px';
    status.style.height = '1px';
    status.style.padding = '0';
    status.style.margin = '-1px';
    status.style.overflow = 'hidden';
    status.style.clip = 'rect(0, 0, 0, 0)';
    status.style.whiteSpace = 'nowrap';
    status.style.border = '0';
    document.body.appendChild(status);
    return status;
  }

  function stop() {
    if (supported) global.speechSynthesis.cancel();
    currentUtterance = null;
  }

  function speak(name) {
    var text = String(name || '').trim();
    if (!text) return false;
    if (!supported) {
      liveStatus().textContent = 'A síntese de voz não está disponível neste navegador.';
      return false;
    }
    stop();
    var utterance = new global.SpeechSynthesisUtterance(text);
    utterance.lang = 'pt-BR';
    utterance.rate = 0.9;
    utterance.pitch = 1;
    var voices = global.speechSynthesis.getVoices();
    var voice = voices.find(function (candidate) {
      return /^pt[-_]BR$/i.test(candidate.lang || '');
    }) || voices.find(function (candidate) {
      return /^pt([-_]|$)/i.test(candidate.lang || '');
    });
    if (voice) utterance.voice = voice;
    currentUtterance = utterance;
    utterance.onstart = function () { liveStatus().textContent = 'Reproduzindo o nome: ' + text; };
    utterance.onend = function () {
      if (currentUtterance === utterance) currentUtterance = null;
      liveStatus().textContent = 'Reprodução concluída: ' + text;
    };
    utterance.onerror = function () {
      if (currentUtterance === utterance) currentUtterance = null;
      liveStatus().textContent = 'Não foi possível reproduzir o nome neste navegador.';
    };
    global.speechSynthesis.speak(utterance);
    return true;
  }

  function appendControls(container, name) {
    if (!container) return null;
    var label = String(name || '').trim();
    if (!label) return null;
    var group = document.createElement('div');
    group.className = 'speech-controls';
    group.setAttribute('aria-label', 'Áudio do nome ' + label);

    var listen = document.createElement('button');
    listen.type = 'button';
    listen.className = 'speech-action';
    listen.textContent = '🔊 Ouvir nome';
    listen.setAttribute('aria-label', 'Ouvir o nome: ' + label);
    listen.disabled = !supported;
    listen.title = supported ? 'Reproduzir ou repetir o nome em português do Brasil' : 'Síntese de voz indisponível neste navegador';
    listen.addEventListener('click', function () { pause.textContent = '⏸ Pausar'; speak(label); });

    var pause = document.createElement('button');
    pause.type = 'button';
    pause.className = 'speech-action';
    pause.textContent = '⏸ Pausar';
    pause.disabled = !supported;
    pause.setAttribute('aria-label', 'Pausar ou continuar a pronúncia');
    pause.addEventListener('click', function () {
      if (!supported || !currentUtterance) return;
      if (global.speechSynthesis.paused) {
        global.speechSynthesis.resume();
        pause.textContent = '⏸ Pausar';
        liveStatus().textContent = 'Pronúncia retomada.';
      } else {
        global.speechSynthesis.pause();
        pause.textContent = '▶ Continuar';
        liveStatus().textContent = 'Pronúncia pausada.';
      }
    });

    var stopButton = document.createElement('button');
    stopButton.type = 'button';
    stopButton.className = 'speech-action';
    stopButton.textContent = '⏹ Parar';
    stopButton.disabled = !supported;
    stopButton.setAttribute('aria-label', 'Parar a pronúncia');
    stopButton.addEventListener('click', function () {
      stop();
      pause.textContent = '⏸ Pausar';
      liveStatus().textContent = 'Pronúncia parada.';
    });

    group.append(listen, pause, stopButton);
    if (!supported) {
      var fallback = document.createElement('span');
      fallback.className = 'speech-fallback';
      fallback.textContent = 'Reprodução de voz indisponível neste navegador.';
      group.appendChild(fallback);
    }
    container.appendChild(group);
    if (!supported) liveStatus().textContent = 'A síntese de voz não está disponível neste navegador.';
    return group;
  }

  global.BodyPartSpeech = {
    supported: supported,
    speak: speak,
    stop: stop,
    appendControls: appendControls
  };
})(window);

// Adiciona o explorador cerebral ao menu de simulações, quando ele existir.
(function () {
  var grid = document.querySelector('[data-group="sims"] .menu-grid');
  if (!grid || grid.querySelector('a[href="./explorador-cerebro/index.html"]')) return;
  var tile = document.createElement('a');
  tile.className = 'menu-tile';
  tile.href = './explorador-cerebro/index.html';
  var icon = document.createElement('span'); icon.className = 'menu-icon'; icon.textContent = '🧠';
  var title = document.createElement('strong'); title.textContent = 'Explorador do cérebro 3D + 4D';
  var description = document.createElement('small'); description.textContent = 'Explore estruturas, fluxo sanguíneo e atividade em um esquema didático.';
  var action = document.createElement('span'); action.className = 'menu-open'; action.textContent = 'Abrir explorador →';
  tile.append(icon, title, description, action); grid.appendChild(tile);
})();
