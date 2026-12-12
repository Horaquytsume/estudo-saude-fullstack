from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]

class SpeechControlTests(unittest.TestCase):
    def test_voice_utility_uses_local_pt_br_synthesis_and_user_action(self):
        source = (ROOT / 'frontend' / 'speech.js').read_text(encoding='utf-8')
        self.assertIn("new global.SpeechSynthesisUtterance(text)", source)
        self.assertIn("utterance.lang = 'pt-BR'", source)
        self.assertIn('utterance.rate = 0.9', source)
        self.assertIn("listen.addEventListener('click'", source)
        self.assertIn('global.speechSynthesis.cancel()', source)
        self.assertIn('global.speechSynthesis.pause()', source)
        self.assertIn('global.speechSynthesis.resume()', source)
        self.assertIn('Reprodução de voz indisponível neste navegador.', source)
        self.assertNotIn('autoplay', source.lower())

    def test_all_selectable_anatomy_modules_load_voice_helper(self):
        for page in ('index.html', 'atlas.html', 'atlas-ossos.html', 'atlas-animado-3d.html', 'atlas-cardiorrespiratorio.html'):
            source = (ROOT / 'frontend' / page).read_text(encoding='utf-8')
            self.assertIn('./speech.js', source, page)
        index = (ROOT / 'frontend' / 'index.html').read_text(encoding='utf-8')
        self.assertIn('appendControls($("info"),o.n)', index)
        bones = (ROOT / 'frontend' / 'atlas-ossos.html').read_text(encoding='utf-8')
        self.assertIn('appendControls(detailCard, bone.name)', bones)
        atlas = (ROOT / 'frontend' / 'atlas.html').read_text(encoding='utf-8')
        self.assertIn('appendControls(details,s.name)', atlas)
        cardio = (ROOT / 'frontend' / 'atlas-cardiorrespiratorio.html').read_text(encoding='utf-8')
        self.assertIn('showHeartSelection(itm[0])', cardio)
        self.assertIn("showRespSelection('Pulmão direito')", cardio)

    def test_helper_is_in_pwa_offline_cache_and_cache_revision_changes(self):
        sw = (ROOT / 'frontend' / 'sw.js').read_text(encoding='utf-8')
        self.assertIn("'./speech.js'", sw)
        self.assertRegex(sw, r"estudo-saude-pwa-v\d+")
if __name__ == '__main__':
    unittest.main()
