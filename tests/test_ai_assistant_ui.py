from pathlib import Path
from html.parser import HTMLParser
import unittest
ROOT=Path(__file__).resolve().parents[1]
class IdParser(HTMLParser):
    def __init__(self): super().__init__(); self.ids=[]
    def handle_starttag(self,tag,attrs):
        d=dict(attrs)
        if 'id' in d:self.ids.append(d['id'])
class AiUiTests(unittest.TestCase):
    def test_assistant_is_in_menu_and_uses_backend_not_browser_key(self):
        page=(ROOT/'frontend/index.html').read_text(encoding='utf-8');p=IdParser();p.feed(page)
        self.assertEqual(len(p.ids),len(set(p.ids)))
        self.assertIn('id="open-ai"',page)
        self.assertIn('"ai","Assistente IA"',page)
        self.assertIn('/api/ai/chat',page)
        self.assertNotIn('OPENAI_API_KEY',page)
        self.assertIn('evite nomes, sintomas identificáveis ou dados pessoais',page)
    def test_env_sample_has_empty_server_only_key_and_cors(self):
        env=(ROOT/'backend/.env.example').read_text(encoding='utf-8')
        self.assertIn('OPENAI_API_KEY=\n',env)
        self.assertIn('OPENAI_MODEL=gpt-4.1-mini',env)
        self.assertIn('https://horaquytsume.github.io',env)
    def test_cache_bumped(self):
        sw=(ROOT/'frontend/sw.js').read_text(encoding='utf-8')
        self.assertRegex(sw, r"estudo-saude-pwa-v\d+")
