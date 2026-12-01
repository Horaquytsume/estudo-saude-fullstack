from html.parser import HTMLParser
from pathlib import Path
import unittest

PAGE = Path(__file__).resolve().parents[1] / 'frontend' / 'atlas-cardiorrespiratorio.html'

class Document(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.scripts = []
        self.links = []
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            self.ids.append(attrs['id'])
        if tag == 'script':
            self.scripts.append(attrs.get('src'))
        if tag == 'a':
            self.links.append(attrs.get('href'))

class AtlasCardiorrespiratorioTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.html = PAGE.read_text(encoding='utf-8')
        cls.doc = Document()
        cls.doc.feed(cls.html)

    def test_unique_ids_and_local_canvas_modules(self):
        self.assertEqual(len(self.doc.ids), len(set(self.doc.ids)))
        for element_id in ('heartCanvas', 'lungsCanvas', 'tab-heart', 'tab-lungs', 'view-heart', 'view-lungs'):
            self.assertIn(element_id, self.doc.ids)
        self.assertEqual(self.doc.scripts, ['./speech.js', None], 'A página usa apenas o helper local de voz e nenhum CDN obrigatório.')

    def test_visualizacao_3d_and_2d_cross_links(self):
        animated = PAGE.with_name('atlas-animado-3d.html').read_text(encoding='utf-8')
        for token in ('animToggle', 'animSlow', 'pulseRate', 'breathRate', 'animações ilustrativas', 'models/FMA7163.stl'):
            self.assertIn(token, animated)
        self.assertIn('./atlas-animado-3d.html', self.doc.links)
        self.assertIn('./atlas-cardiorrespiratorio.html', animated)

    def test_cenario_zero_e_aviso_de_escopo(self):
        for token in ('zeroAlert', 'zeroHeart', 'resetHeart', 'zeroScenario()', 'min="0" max="180"', 'parada cardíaca simulada', '192 (SAMU)', 'Isto não diagnostica uma pessoa'):
            self.assertIn(token, self.html)
        self.assertIn("$('stepHeart').disabled=z", self.html)
        self.assertIn("if(zeroScenario()){line(ctx", self.html)

    def test_interactions_and_scientific_scope_are_explicit(self):
        for text in ('Avançar passo', 'condução elétrica', 'zoom didático dos alvéolos', '4D” aqui significa desenho esquemático'):
            self.assertIn(text, self.html)
        for url in ('https://www.ncbi.nlm.nih.gov/books/NBK459327/', 'https://www.ncbi.nlm.nih.gov/books/NBK539907/'):
            self.assertIn(url, self.doc.links)
        self.assertIn('não um ECG real', self.html)
        self.assertIn('não calcula volumes ou pressões', self.html)
        self.assertIn('Planejado', self.html)

if __name__ == '__main__':
    unittest.main()
