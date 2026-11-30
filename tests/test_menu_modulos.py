from pathlib import Path
from html.parser import HTMLParser
import unittest
ROOT = Path(__file__).resolve().parents[1]
class Page(HTMLParser):
    def __init__(self): super().__init__(); self.ids=[]; self.links=[]
    def handle_starttag(self,tag,attrs):
        d=dict(attrs)
        if 'id' in d:self.ids.append(d['id'])
        if tag=='a':self.links.append(d.get('href'))
class MenuTest(unittest.TestCase):
    def test_links_and_modules(self):
        s=(ROOT/'frontend/index.html').read_text(encoding='utf-8');p=Page();p.feed(s)
        self.assertEqual(len(p.ids),len(set(p.ids)))
        for link in ('./atlas.html','./atlas-ossos.html','./atlas-ossos-detalhado.html','./atlas-cardiorrespiratorio.html?sistema=coracao','./atlas-cardiorrespiratorio.html?sistema=respiracao','./atlas-animado-3d.html'):self.assertIn(link,p.links)
        for item in ('"home","Menu"','"bones","Esqueletos"','"sims","Simulações"','"med","Remédios"','"sim","Procedimentos"'):self.assertIn(item,s)
    def test_respiration_deep_link(self):
        s=(ROOT/'frontend/atlas-cardiorrespiratorio.html').read_text(encoding='utf-8')
        self.assertIn("get('sistema')==='respiracao'",s)
        self.assertIn("$('tab-lungs').click()",s)
        self.assertIn('zeroAlert',s)
