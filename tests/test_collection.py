"""Offline collection/tool tests; never invoke imported skill scripts."""
import json
from pathlib import Path
import subprocess
import tempfile
import unittest
import sys

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))
from catalog_data import catalog, profiles


def run(*args, check=True):
    return subprocess.run(args, cwd=ROOT, capture_output=True, text=True, check=check)


class CollectionTests(unittest.TestCase):
    def test_index_matches_source_and_embedded_html(self):
        expected = catalog()
        index = json.loads((ROOT / "docs/skills-index.json").read_text())
        self.assertEqual(index, expected)
        text = (ROOT / "docs/skill-browser.html").read_text()
        start = text.index('<script id="index-data" type="application/json">') + len('<script id="index-data" type="application/json">')
        end = text.index('</script>', start)
        self.assertEqual(json.loads(text[start:end]), expected)
        rows = expected['skills']; names = [r[0] for r in rows]
        self.assertEqual(len(names), len(set(names)))
        self.assertNotIn('shared', names)
        self.assertEqual(len(names), sum(1 for p in (ROOT / 'skills').iterdir() if (p/'SKILL.md').is_file()))

    def test_profiles_only_existing_and_unique(self):
        folders = {r[0] for r in catalog()['skills']}
        for name, p in profiles().items():
            with self.subTest(profile=name):
                self.assertTrue(p['skills'])
                self.assertEqual(len(p['skills']), len(set(p['skills'])))
                self.assertTrue(set(p['skills']) <= folders)
                self.assertEqual(run('python3','scripts/skill_catalog.py','profile',name,'--names').stdout.splitlines(), p['skills'])

    def test_search_filters(self):
        result = json.loads(run('python3','scripts/skill_catalog.py','search','kubernetes','--kind','curated','--limit','50','--json').stdout)
        self.assertGreater(result['total_matches'], 0)
        self.assertTrue(all(x['kind']=='curated' for x in result['skills']))
        integration = json.loads(run('python3','scripts/skill_catalog.py','search','--kind','integration','--limit','5','--json').stdout)
        self.assertTrue(integration['skills'])
        self.assertTrue(all(x['kind']=='integration' for x in integration['skills']))

    def test_installer_dry_run_and_profile(self):
        with tempfile.TemporaryDirectory() as d:
            dest=Path(d)/'installed'
            args=('bash','scripts/install.sh','--dest',str(dest),'--profile','documents')
            self.assertIn('would install:',run(*args,'--dry-run').stdout)
            self.assertFalse(dest.exists())
            expected=set(profiles()['documents']['skills'])
            run(*args,'docx')
            self.assertEqual({p.name for p in dest.iterdir()},expected)
            self.assertIn('skipped (already present): 6',run(*args).stdout)
            self.assertTrue((dest/'docx/LICENSE.txt').exists())

    def test_invalid_selection_does_not_copy(self):
        with tempfile.TemporaryDirectory() as d:
            dest=Path(d)/'installed'
            bad=run('bash','scripts/install.sh','--dest',str(dest),'pdf','../docs',check=False)
            self.assertNotEqual(bad.returncode,0)
            self.assertFalse(dest.exists())
            bad=run('bash','scripts/install.sh','--dest',str(dest),'--profile','not-a-profile',check=False)
            self.assertNotEqual(bad.returncode,0)
            self.assertFalse(dest.exists())

    def test_accessibility_support_folder_and_force(self):
        with tempfile.TemporaryDirectory() as d:
            dest=Path(d)/'installed'
            args=('bash','scripts/install.sh','--dest',str(dest),'accessibility-audit')
            run(*args)
            self.assertTrue((dest/'shared').is_dir())
            sentinel=dest/'accessibility-audit'/'temporary-test-file'
            sentinel.write_text('leave me alone')
            run(*args)
            self.assertTrue(sentinel.exists())
            run(*args,'--force')
            self.assertFalse(sentinel.exists())


if __name__ == '__main__':
    unittest.main()
