from pathlib import Path
import unittest

ROOT = Path(__file__).resolve().parents[1]


class MedicineEducationUiTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.index = (ROOT / "frontend" / "index.html").read_text(encoding="utf-8")
        cls.css = (ROOT / "frontend" / "guide.css").read_text(encoding="utf-8")
        cls.service_worker = (ROOT / "frontend" / "sw.js").read_text(encoding="utf-8")

    def test_medication_education_catalogue_and_quiz_cover_adhd_and_autism_safely(self):
        self.assertIn("Venvanse® (dimesilato de lisdexanfetamina)", self.index)
        self.assertIn("não é indicado para tratar tea", self.index.lower())
        self.assertIn("irritabilidade associada ao transtorno autista", self.index)
        self.assertIn("não significa tratar ou eliminar as características centrais do TEA", self.index)
        self.assertIn("function answerMedicineQuiz(choice)", self.index)
        self.assertIn("function resetMedicineQuiz()", self.index)
        self.assertIn("nunca compartilhe, inicie ou altere", self.index.lower())
        self.assertNotIn("dose recomendada", self.index.lower())

    def test_medical_source_links_include_anvisa_and_bula_version_context(self):
        self.assertIn("https://consultas.anvisa.gov.br/#/bulario/", self.index)
        self.assertIn("VEN_1123_1223_VPS", self.index)
        self.assertIn("gov.br/conitec", self.index)
        self.assertIn("bula-padrão aprovada pela Anvisa", self.index)

    def test_buttons_get_theme_aware_outlines_and_keyboard_focus_without_canvas_rules(self):
        self.assertIn("button{border:1px solid var(--bd,var(--line,#4a5058))", self.css)
        self.assertIn("button:focus-visible{outline:3px solid", self.css)
        self.assertIn("button:hover:not(:disabled){border-color:", self.css)
        self.assertIn("button.chip{border:1px solid", self.css)
        self.assertNotIn("canvas{border", self.css)

    def test_service_worker_revision_changes_to_refresh_offline_shell(self):
        self.assertRegex(self.service_worker, r"estudo-saude-pwa-v\d+")
        self.assertNotIn("estudo-saude-pwa-v14", self.service_worker)


if __name__ == "__main__":
    unittest.main()
