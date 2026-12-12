from pathlib import Path
from html.parser import HTMLParser
import unittest
ROOT=Path(__file__).resolve().parents[1]
class MenuParser(HTMLParser):
 def __init__(self): super().__init__();self.procedures=[];self.ids=[]
 def handle_starttag(self,tag,attrs):
  d=dict(attrs)
  if 'id' in d:self.ids.append(d['id'])
  if 'data-procedure' in d:self.procedures.append(d['data-procedure'])
class FullMenuTests(unittest.TestCase):
 def test_all_existing_procedures_and_medicine_openers(self):
  s=(ROOT/'frontend/index.html').read_text(encoding='utf-8');p=MenuParser();p.feed(s)
  self.assertEqual(p.procedures,[str(i) for i in range(6)])
  self.assertIn('open-medicines',p.ids);self.assertIn('tab="sim";nav();draw()',s)
  self.assertIn('uma API externa configurada',s)
 def test_sw_navigation_refresh_and_same_page_offline_fallback(self):
  s=(ROOT/'frontend/sw.js').read_text(encoding='utf-8')
  self.assertRegex(s, r"estudo-saude-pwa-v\d+")
  self.assertIn("request.mode === 'navigate'",s)
  self.assertIn('cache.match(request, {ignoreSearch: true})',s)
  self.assertLess(s.index('if (url.origin === APP_BASE.origin && request.mode'),s.index('const cached = await cache.match(request);'))
 def test_local_clinic_background_asset_and_theme_overlays(self):
  asset=ROOT/'frontend/clinic-background.webp'
  self.assertTrue(asset.is_file())
  self.assertLess(asset.stat().st_size,100_000)
  css=(ROOT/'frontend/guide.css').read_text(encoding='utf-8')
  self.assertIn('url("./clinic-background.webp")',css)
  self.assertIn('rgba(8,9,11,.88)',css)
  self.assertIn('rgba(241,242,244,.90)',css)
  self.assertIn("'./clinic-background.webp'",(ROOT/'frontend/sw.js').read_text(encoding='utf-8'))
